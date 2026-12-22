'use strict'
// 每日维护 v3.x：
// 1) 从上游 Gitee 拉取社区维护的杰翔聚合音源（MIT，实测可用）
// 2) 结构校验 + 安全扫描，通过后才覆盖本地 lossless.js
// 3) 更新 manifest.json / health.json，由 workflow 自动提交
// 与 v2.x 不同：不再使用自写直连脚本，也不再依赖已失效的 vkeys geturl 接口。
const fs = require('fs')
const path = require('path')
const cp = require('child_process')
const crypto = require('crypto')
const os = require('os')

const ROOT = path.resolve(__dirname, '..')
const UPSTREAM = 'https://gitee.com/yygitee118/jiexiang-Music-Source/raw/main/%E6%9D%B0%E7%BF%94%E9%9F%B3%E4%B9%90%E6%BA%90.js'
const DANGER = /shutdown|process\.exit|child_process|require\(['"]fs['"]\)|new Function|eval\(/

function curl(url, args, timeout) {
  return new Promise(resolve => {
    const a = ['-sS', '-f', '-L', '-m', String(timeout || 30)].concat(args || []).concat([url])
    cp.execFile('curl', a, { maxBuffer: 2 * 1024 * 1024 }, (e, out) => resolve({ ok: !e, out: String(out || '') }))
  })
}

function validate(code) {
  if (!code || code.length < 20000 || code.length > 800000) return '文件大小异常'
  if (!/EVENT_NAMES/.test(code)) return '缺少 EVENT_NAMES'
  if (!/inited/.test(code)) return '缺少 inited 事件'
  if (!/request/.test(code)) return '缺少 request 事件'
  if (!/@version\s+[\d.]+/.test(code)) return '缺少版本声明'
  if (DANGER.test(code)) return '安全扫描发现危险调用'
  return null
}

async function main() {
  const started = new Date()
  console.log('== 每日音源同步 ' + started.toISOString() + ' ==')

  const tmp = path.join(os.tmpdir(), 'lx_jiexiang_' + Date.now() + '.js')
  const got = await curl(UPSTREAM, ['-o', tmp], 30)
  const health = {
    checked_at: Date.now(),
    checked_date: new Date().toISOString().slice(0, 10),
    source: 'v3.x-mirrored-jiexiang',
    checks: {
      upstream_reachable: { ok: got.ok, http: got.ok ? 200 : 0 }
    },
    all_ok: false,
    note: ''
  }

  if (!got.ok) {
    health.note = '上游不可达，保留当前 lossless.js 不覆盖'
    fs.writeFileSync(path.join(ROOT, 'health.json'), JSON.stringify(health, null, 2) + '\n')
    console.log('上游拉取失败，跳过覆盖')
    return health
  }

  const code = fs.readFileSync(tmp, 'utf8')
  fs.unlinkSync(tmp)
  const err = validate(code)
  if (err) {
    health.checks.structure = { ok: false, detail: err }
    health.note = '上游文件校验失败（' + err + '），保留当前版本'
    fs.writeFileSync(path.join(ROOT, 'health.json'), JSON.stringify(health, null, 2) + '\n')
    console.log('校验失败：' + err)
    return health
  }

  health.checks.structure = { ok: true }
  const hash = crypto.createHash('sha256').update(code).digest('hex')
  const localPath = path.join(ROOT, 'lossless.js')
  const old = fs.existsSync(localPath) ? fs.readFileSync(localPath, 'utf8') : ''
  const changed = old !== code

  if (changed) {
    fs.writeFileSync(localPath, code)
    const vMatch = code.match(/@version\s+([\d.]+)/)
    const uMatch = code.match(/@update\s+([\d-]+)/)
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'))
    manifest.version = 'v3.0'
    manifest.generated_at = Date.now()
    manifest.buildDate = new Date().toISOString().slice(0, 10)
    manifest.sha256 = hash
    if (manifest.upstream) {
      if (vMatch) manifest.upstream.version = vMatch[1]
      if (uMatch) manifest.upstream.update = uMatch[1]
    }
    fs.writeFileSync(path.join(ROOT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
    console.log('已同步上游新版本 ' + (vMatch ? vMatch[1] : '?') + ' sha256=' + hash.slice(0, 12))
  } else {
    console.log('上游无变化，保持当前版本 sha256=' + hash.slice(0, 12))
  }

  health.checks.synced = { ok: true, changed, sha256: hash }
  health.all_ok = true
  health.note = changed ? '已同步上游最新版本' : '上游无变化，当前版本可用'
  fs.writeFileSync(path.join(ROOT, 'health.json'), JSON.stringify(health, null, 2) + '\n')
  return health
}

main().then(h => {
  console.log('RESULT ' + JSON.stringify({ all_ok: h.all_ok, note: h.note }))
  process.exit(0)
}).catch(e => {
  console.error('FATAL ' + (e && e.stack || e))
  process.exit(1)
})
