'use strict'
// 每日维护「三日不绝」（版本 V.+6位日期+abc，如 V.261227a）：同步 allinone 主力 + 四条最稳备份到 sources/，再合并生成单一 lossless.js。
// 只有结构校验通过的新版本才会覆盖；任一源失败不影响其他源，合并器沿用上一版原件。
const fs = require('fs')
const path = require('path')
const cp = require('child_process')
const crypto = require('crypto')
const os = require('os')

const ROOT = path.resolve(__dirname, '..')
const DANGER = /shutdown|process\.exit|child_process|require\(['"]fs['"]\)|new Function|eval\(/

const TARGETS = [
  {
    file: 'sources/allinone.js', key: 'allinone', name: '仓库音源整合', min: 20000, marker: '仓库音源整合',
    urls: [
      'https://cdn.jsdelivr.net/gh/pdone/lx-music-source@main/allinone/latest.js',
      'https://raw.githubusercontent.com/pdone/lx-music-source/main/allinone/latest.js'
    ]
  },
  {
    file: 'sources/xinglan.js', key: 'xinglan', name: '星澜聚合音源', min: 20000, marker: '星澜聚合音源',
    urls: [
      'https://music.126413.xyz/xinglan/latest.js',
      'https://cdn.jsdelivr.net/gh/pdone/lx-music-source@main/xinglan/latest.js',
      'https://raw.githubusercontent.com/pdone/lx-music-source/main/xinglan/latest.js'
    ]
  },
  {
    file: 'sources/jiexiang.js', key: 'jiexiang', name: '杰翔聚合音源', min: 20000, marker: '杰翔聚合音源',
    urls: [
      'https://gitee.com/yygitee118/jiexiang-Music-Source/raw/main/%E6%9D%B0%E7%BF%94%E9%9F%B3%E4%B9%90%E6%BA%90.js',
      'https://cdn.jsdelivr.net/gh/pdone/lx-music-source@main/jiexiang/latest.js'
    ]
  },
  {
    file: 'sources/fish.js', key: 'fish', name: 'fish_music', min: 100000, marker: 'fish_music',
    urls: [
      'https://cdn.jsdelivr.net/gh/pdone/lx-music-source@main/fish/latest.js',
      'https://music.126413.xyz/fish/latest.js',
      'https://raw.githubusercontent.com/pdone/lx-music-source/main/fish/latest.js'
    ]
  },
  {
    file: 'sources/qdy.js', key: 'qdy', name: '全豆要', min: 10000, marker: '全豆要',
    urls: [
      'https://cdn.jsdelivr.net/gh/pdone/lx-music-source@main/qdy/latest.js',
      'https://raw.githubusercontent.com/pdone/lx-music-source/main/qdy/latest.js'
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
        fs.unlinkSync(tmp)
        if (!err) return { ok: true, code, url }
        // 校验不过继续试下一个镜像，不要首个地址返回坏内容就放弃
        console.log(t.name + ' 校验失败：' + err + '，试下一个镜像')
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
    source: 'V.261227a-merged',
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
      console.log(t.name + ' 同步失败：' + got.err + '（保留当前原件）')
      continue
    }
    const hash = crypto.createHash('sha256').update(got.code).digest('hex')
    const localPath = path.join(ROOT, t.file)
    const old = fs.existsSync(localPath) ? fs.readFileSync(localPath, 'utf8') : ''
    const changed = old !== got.code
    if (changed) fs.writeFileSync(localPath, got.code)
    const vm = got.code.match(/@version\s+v?([\d.]+)/)
    health.sources[t.key] = {
      ok: true, file: t.file, changed,
      version: vm ? vm[1] : '', size: got.code.length, sha256: hash, upstream: got.url
    }
    manifest.upstreams[t.key] = {
      file: t.file, name: t.name, version: vm ? vm[1] : '', sha256: hash, source: got.url
    }
    console.log(t.name + ' ' + (changed ? '已更新' : '无变化') + ' sha256=' + hash.slice(0, 12))
  }

  // 重新合并（无论上游是否变化，保证产物与原件一致）
  try {
    cp.execFileSync(process.execPath, [path.join(__dirname, 'merge.js')], { cwd: ROOT, encoding: 'utf8' })
    const merged = fs.readFileSync(path.join(ROOT, 'lossless.js'), 'utf8')
    if (!/三日不绝/.test(merged) || merged.length < 100000) throw new Error('合并产物校验失败')
    health.merged = { ok: true, size: Buffer.byteLength(merged), sha256: crypto.createHash('sha256').update(merged).digest('hex') }
    // manifest 入口信息与产物同步（旧版只更新 upstreams，entry 的 sha/size 一直是旧的）
    const vm = merged.match(/@version\s+(V\.\d{6}[a-z]|v?[\d.]+)/)
    const nm = merged.match(/@name\s+(.+)/)
    manifest.entry = Object.assign({}, manifest.entry, {
      file: 'lossless.js',
      name: nm ? nm[1].trim() : manifest.entry.name,
      version: vm ? vm[1] : manifest.entry.version,
      sha256: health.merged.sha256,
      size: health.merged.size
    })
    // 根目录单源副本与 sources/ 原件同步，避免导入旧 fish.js/xinglan.js 的人拿到过期版
    for (const t of TARGETS) {
      const dst = path.join(ROOT, path.basename(t.file))
      if (fs.existsSync(dst)) fs.copyFileSync(path.join(ROOT, t.file), dst)
    }
    console.log('合并完成 sha256=' + health.merged.sha256.slice(0, 12))
  } catch (e) {
    health.merged = { ok: false, error: e.message }
    health.all_ok = false
    console.log('合并失败：' + e.message + '（保留上一版 lossless.js）')
  }

  manifest.version = 'V.261227a'
  manifest.description = '三日不绝：allinone 主力 + 星澜、杰翔、fish_music、全豆要四条最稳备份，五条并行竞速按最高音质取链。'
  manifest.routing = { mode: 'parallel-race', note: '五条同时请求，链接按 24bit>无损>320k>128k 打分，达到请求档立即采用，低档保底宽限 7 秒' }
  manifest.generated_at = Date.now()
  manifest.buildDate = new Date().toISOString().slice(0, 10)
  fs.writeFileSync(path.join(ROOT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
  health.note = health.all_ok ? '五条音源（allinone 主力+四备份）已同步并合并为三日不绝' : '部分环节失败，已保留上一版可用文件'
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
