'use strict'
// 每日维护 v3.1：同步三个经实测可用的社区音源，各自独立导入、互为备用。
// 只有结构校验通过的新版本才会覆盖本地文件；任一源失败不影响其他源。
const fs = require('fs')
const path = require('path')
const cp = require('child_process')
const crypto = require('crypto')
const os = require('os')

const ROOT = path.resolve(__dirname, '..')
const DANGER = /shutdown|process\.exit|child_process|require\(['"]fs['"]\)|new Function|eval\(/

const TARGETS = [
  {
    file: 'lossless.js',
    key: 'jiexiang',
    name: '杰翔聚合音源',
    min: 20000,
    marker: '杰翔聚合音源',
    urls: [
      'https://gitee.com/yygitee118/jiexiang-Music-Source/raw/main/%E6%9D%B0%E7%BF%94%E9%9F%B3%E4%B9%90%E6%BA%90.js'
    ]
  },
  {
    file: 'fish.js',
    key: 'fish',
    name: 'fish_music',
    min: 100000,
    marker: 'fish_music',
    urls: [
      'https://cdn.jsdelivr.net/gh/pdone/lx-music-source@main/fish/latest.js',
      'https://music.126413.xyz/fish/latest.js',
      'https://raw.githubusercontent.com/pdone/lx-music-source/main/fish/latest.js'
    ]
  },
  {
    file: 'xinglan.js',
    key: 'xinglan',
    name: '星澜聚合音源',
    min: 20000,
    marker: '星澜聚合音源',
    urls: [
      'https://music.126413.xyz/xinglan/latest.js',
      'https://cdn.jsdelivr.net/gh/pdone/lx-music-source@main/xinglan/latest.js',
      'https://raw.githubusercontent.com/pdone/lx-music-source/main/xinglan/latest.js'
    ]
  }
]

function curl(url, out, timeout) {
  return new Promise(resolve => {
    cp.execFile('curl', ['-sS', '-f', '-L', '-m', String(timeout || 30), '-o', out, url],
      { maxBuffer: 1024 * 1024 }, e => resolve(!e))
  })
}

function validate(code, t) {
  if (!code || code.length < t.min || code.length > 1200000) return '文件大小异常'
  if (!/EVENT_NAMES/.test(code)) return '缺少 EVENT_NAMES'
  if (!/inited/.test(code)) return '缺少 inited 事件'
  if (!/request/.test(code)) return '缺少 request 事件'
  if (t.marker && code.indexOf(t.marker) < 0) return '缺少标识 ' + t.marker
  if (DANGER.test(code)) return '安全扫描发现危险调用'
  return null
}

async function fetchOne(t) {
  const tmp = path.join(os.tmpdir(), 'lx_' + t.key + '_' + Date.now() + '.js')
  for (const url of t.urls) {
    if (await curl(url, tmp, 40)) {
      try {
        const code = fs.readFileSync(tmp, 'utf8')
        const err = validate(code, t)
        if (!err) { fs.unlinkSync(tmp); return { ok: true, code, url } }
        fs.unlinkSync(tmp)
        return { ok: false, err: err, url }
      } catch (e) {
        try { fs.unlinkSync(tmp) } catch (_) {}
        return { ok: false, err: e.message, url }
      }
    }
  }
  try { fs.unlinkSync(tmp) } catch (_) {}
  return { ok: false, err: '所有上游均不可达' }
}

async function main() {
  const health = {
    checked_at: Date.now(),
    checked_date: new Date().toISOString().slice(0, 10),
    source: 'v3.1-multi-source',
    sources: {},
    all_ok: true,
    note: ''
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'))
  manifest.upstreams = {}

  for (const t of TARGETS) {
    const got = await fetchOne(t)
    if (!got.ok) {
      health.sources[t.key] = { ok: false, file: t.file, error: got.err }
      health.all_ok = false
      console.log(t.name + ' 同步失败：' + got.err + '（保留当前文件）')
      continue
    }
    const hash = crypto.createHash('sha256').update(got.code).digest('hex')
    const localPath = path.join(ROOT, t.file)
    const old = fs.existsSync(localPath) ? fs.readFileSync(localPath, 'utf8') : ''
    const changed = old !== got.code
    if (changed) fs.writeFileSync(localPath, got.code)
    const vm = got.code.match(/@version\s+v?([\d.]+)/)
    health.sources[t.key] = {
      ok: true,
      file: t.file,
      changed,
      version: vm ? vm[1] : '',
      size: got.code.length,
      sha256: hash,
      upstream: got.url
    }
    manifest.upstreams[t.key] = {
      file: t.file,
      name: t.name,
      version: vm ? vm[1] : '',
      sha256: hash,
      source: got.url
    }
    console.log(t.name + ' ' + (changed ? '已更新' : '无变化') + ' sha256=' + hash.slice(0, 12))
  }

  manifest.version = 'v3.1'
  manifest.generated_at = Date.now()
  manifest.buildDate = new Date().toISOString().slice(0, 10)
  fs.writeFileSync(path.join(ROOT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
  health.note = health.all_ok ? '三个音源均已同步' : '部分音源同步失败，已保留上一版可用文件'
  fs.writeFileSync(path.join(ROOT, 'health.json'), JSON.stringify(health, null, 2) + '\n')
  return health
}

main().then(h => {
  console.log('RESULT ' + JSON.stringify({ all_ok: h.all_ok }))
  process.exit(0)
}).catch(e => {
  console.error('FATAL ' + (e && e.stack || e))
  process.exit(1)
})
