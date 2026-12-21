'use strict'
// 每日主流程：拉取候选源 → 安全扫描 → 无损实测 → 生成 manifest / lossless.js / README
// 用法: node tools/update.js [--owner xxx] [--repo xxx]
const fs = require('fs')
const path = require('path')
const { scan } = require('./lib/scan')
const { loadSource, probeQuality, lxFetch } = require('./lib/probe')
const { resolveSamples } = require('./lib/ids')
const { buildLoader, buildReadme, md5, sha256 } = require('./lib/build')

const ROOT = path.resolve(__dirname, '..')
const cfgPath = path.join(ROOT, 'sources.json')
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'))

const argv = process.argv.slice(2)
function arg(name, fallback) {
  const i = argv.indexOf('--' + name)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback
}
if (arg('owner', null)) cfg.repo.owner = arg('owner')
else if (process.env.GITHUB_REPOSITORY) cfg.repo.owner = process.env.GITHUB_REPOSITORY.split('/')[0]
if (arg('repo', null)) cfg.repo.name = arg('repo')
else if (process.env.GITHUB_REPOSITORY) cfg.repo.name = process.env.GITHUB_REPOSITORY.split('/')[1]

const TIMEOUT = cfg.probe.timeoutMs || 8000

function writeIfChanged(file, content) {
  try {
    if (fs.readFileSync(file, 'utf8') === content) return false
  } catch (_) {}
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, content)
  return true
}

async function fetchCode(src) {
  const urls = [src.url].concat(src.mirrors || [])
  let last
  for (const u of urls) {
    try {
      const r = await lxFetch(u, { method: 'GET' }, Math.max(TIMEOUT * 2, 15000))
      if (!r || (r.status && r.status !== 200)) throw new Error('HTTP ' + (r && r.status))
      const code = typeof r.body === 'string' ? r.body : JSON.stringify(r.body)
      if (!code || code.length < 200) throw new Error('内容过短')
      if (Buffer.byteLength(code, 'utf8') > 2 * 1024 * 1024) throw new Error('内容超过 2MB')
      return { code, from: u }
    } catch (e) { last = e }
  }
  throw new Error('拉取失败: ' + (last && last.message || last))
}

async function main() {
  const started = new Date()
  console.log('== 无损音源更新 ' + started.toISOString() + ' ==')
  const results = []
  const approved = []

  // 实时解析各平台真实歌曲 ID（用于按平台探测无损）
  const platforms = cfg.probe.qualityPlatforms || ['wy']
  let samples = cfg.probe.samples
  try {
    samples = await resolveSamples(cfg.probe.samples, platforms, TIMEOUT)
    console.log('已解析探测样本 ID：' + JSON.stringify(samples.map(s => ({ name: s.name, platforms: Object.keys(s.ids || {}) }))))
  } catch (e) {
    console.log('WARN: 实时解析 ID 失败，使用原始样本（部分源可能无法探测）: ' + e.message)
  }

  for (const src of cfg.sources) {
    const rec = {
      id: src.id, name: src.name, url: src.url,
      attribution: src.attribution || '', note: src.note || '',
      lossless_ok: false
    }
    try {
      const { code, from } = await fetchCode(src)
      rec.url = from
      rec.md5 = md5(code)
      rec.sha256 = sha256(code)

      const s = scan(code)
      if (!s.ok) {
        throw new Error('安全扫描未通过 [' + s.hits.join(',') + '] 头部缺失 [' + s.missingHeader.join(',') + ']')
      }
      rec.version = s.header.version || '0'
      rec.author = s.header.author || ''
      rec.headerName = s.header.name || ''
      writeIfChanged(path.join(ROOT, 'members', src.id, rec.version + '.js'), code)
      rec.code = code

      const { handler } = loadSource(code, src.id, TIMEOUT)
      if (!handler) throw new Error('未注册 musicUrl handler')

      // 按 平台×档位 探测，得到该源真正能取到无损的能力矩阵
      const notes = []
      const caps = {}          // { wy: ['flac24bit','flac'], tx: ['flac'] }
      const bestByPlatform = {} // { wy: {quality,url,how}, tx: {...} }
      for (const p of platforms) {
        for (const q of ['flac24bit', 'flac']) {
          const r = await probeQuality(handler, samples, q, TIMEOUT, p)
          if (r.note) notes.push(r.note)
          if (r.ok) {
            if (!caps[p]) caps[p] = []
            if (caps[p].indexOf(q) < 0) caps[p].push(q)
            if (!bestByPlatform[p]) bestByPlatform[p] = { quality: q, url: r.url, how: r.how, note: r.note }
          }
        }
      }
      rec.probeNote = notes.filter(Boolean).slice(0, 12).join(' | ')
      rec.caps = caps
      rec.bestByPlatform = bestByPlatform
      const okPlatforms = Object.keys(caps)
      if (!okPlatforms.length) throw new Error('无损探测失败（所有平台）: ' + rec.probeNote)

      rec.lossless_ok = true
      rec.platforms = okPlatforms
      rec.bestQuality = (bestByPlatform.wy || bestByPlatform.tx || {}).quality || ''
      rec.probeHost = ((bestByPlatform.wy || bestByPlatform.tx || {}).url && new URL((bestByPlatform.wy || bestByPlatform.tx).url).host) || ''
      approved.push(rec)
      console.log('[通过] ' + src.name + ' → ' + okPlatforms.map(p => p + ':' + caps[p].join('/')).join(', '))
    } catch (e) {
      rec.rejectReason = String(e && e.message || e).slice(0, 240)
      console.log('[未通过] ' + src.name + ' → ' + rec.rejectReason)
    }
    results.push(rec)
  }

  // 加载器模板本身的哈希也纳入指纹：修复加载器逻辑（如音质校验）后必须触发重建与版本递增
  const loaderHash = md5(fs.readFileSync(path.join(ROOT, 'tools', 'lib', 'build.js'), 'utf8'))
  const core = {
    quality: cfg.qualities,
    deny: cfg.deny,
    loaderHash,
    members: results.map(m => ({
      id: m.id, name: m.name, version: m.version || '',
      md5: m.md5 || '', sha256: m.sha256 || '',
      lossless_ok: m.lossless_ok, bestQuality: m.bestQuality || '',
      platforms: m.platforms || [], caps: m.caps || {},
      bestByPlatform: m.bestByPlatform || {},
      rejectReason: m.rejectReason || '', attribution: m.attribution,
      url: m.url, probeNote: m.probeNote || '', author: m.author || ''
    }))
  }
  const fingerprint = sha256(JSON.stringify(core))
  let old = null
  try { old = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8')) } catch (_) {}

  // 语义化版本号：内容有实质变化才递增。旧 manifest 的 version 是哈希串，首次迁移为 v1.0。
  function nextVersion(prev) {
    const m = /^v(\d+)\.(\d+)$/.exec(String(prev || ''))
    if (!m) return 'v1.0'
    let major = parseInt(m[1], 10)
    let minor = parseInt(m[2], 10) + 1
    if (minor >= 10) { major += 1; minor = 0 }
    return 'v' + major + '.' + minor
  }

  const isSemver = v => /^v\d+\.\d+$/.test(String(v || ''))
  const needMigrate = old && !isSemver(old.version)
  if (old && old.fingerprint === fingerprint && !needMigrate) {
    console.log('成员状态与哈希无变化，跳过写入（不产生提交）。')
    fs.writeFileSync(path.join(ROOT, 'health.json'), JSON.stringify({
      checked_at: Date.now(), fingerprint, changed: false,
      results: core.members.map(m => ({ id: m.id, lossless_ok: m.lossless_ok, bestQuality: m.bestQuality, note: m.probeNote || m.rejectReason }))
    }, null, 2) + '\n')
    return { changed: false, approved: approved.length, total: results.length }
  }

  const manifest = Object.assign({
    version: nextVersion(old && old.version),
    generated_at: Date.now(),
    buildDate: new Date().toISOString().slice(0, 10),
    fingerprint
  }, core)

  const loader = buildLoader(cfg, manifest, approved)
  const readme = buildReadme(cfg, manifest)
  writeIfChanged(path.join(ROOT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
  writeIfChanged(path.join(ROOT, 'lossless.js'), loader)
  writeIfChanged(path.join(ROOT, 'README.md'), readme)
  writeIfChanged(path.join(ROOT, 'health.json'), JSON.stringify({
    checked_at: Date.now(), fingerprint, changed: true,
    results: core.members.map(m => ({ id: m.id, lossless_ok: m.lossless_ok, bestQuality: m.bestQuality, note: m.probeNote || m.rejectReason }))
  }, null, 2) + '\n')

  console.log('完成：通过 ' + approved.length + '/' + results.length + '，版本 ' + manifest.version)
  if (approved.length === 0) console.log('WARN: 本次没有成员通过无损探测，请检查 health.json')
  return { changed: true, approved: approved.length, total: results.length, version: manifest.version }
}

main().then(r => {
  console.log('RESULT ' + JSON.stringify(r))
  process.exit(!r || r.total === 0 ? 2 : 0)
}).catch(e => {
  console.error('FATAL ' + (e && e.stack || e))
  process.exit(1)
})
