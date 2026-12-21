'use strict'
// 每日维护：健康检查 v2.0 音源依赖的接口是否仍可用，写入 health.json。
// 重要：不再重新生成 lossless.js —— v2.0 是逐行验证过的干净直连源，
// 之前的“拉聚合源→探测→重建”会把可靠性差的聚合源重新内联进来，导致全平台失效。
const fs = require('fs')
const path = require('path')
const cp = require('child_process')

const ROOT = path.resolve(__dirname, '..')
const MID = '003aAYrm3GE0Ac' // 稻香，作为腾讯健康探针
const NID = '3381542797'     // 网易探针 id

function curl(url, timeout) {
  return new Promise(resolve => {
    cp.execFile('curl', ['-sS', '-m', String(timeout || 10), '-o', '/dev/null', '-w', '%{http_code}', url],
      { maxBuffer: 1024 * 100 }, (e, out) => resolve(String(out || '').trim()))
  })
}

async function main() {
  const started = new Date()
  console.log('== 音源每日健康检查 ' + started.toISOString() + ' ==')

  // 腾讯：vkeys 取链接口
  const txCode = await curl('https://api.vkeys.cn/v2/music/tencent?word=' +
    encodeURIComponent('稻香') + '&quality=2&mid=' + MID, 12)
  const txOk = txCode === '200'

  // 网易：官方 outer/url 接口（302 或 200 都算可用）
  const wyCode = await curl('https://music.163.com/song/media/outer/url?id=' + NID + '.mp3', 12)
  const wyOk = wyCode === '302' || wyCode === '200'

  const health = {
    checked_at: Date.now(),
    source: 'v2.0-direct',
    checks: {
      tx_vkeys: { ok: txOk, http: txCode },
      wy_outer: { ok: wyOk, http: wyCode }
    },
    all_ok: txOk && wyOk,
    note: txOk && wyOk ? '全部接口正常' : '部分接口异常，请检查 health.json'
  }
  fs.writeFileSync(path.join(ROOT, 'health.json'), JSON.stringify(health, null, 2) + '\n')
  console.log('TX:', txOk ? '正常' : '异常(' + txCode + ')', '| 网易:', wyOk ? '正常' : '异常(' + wyCode + ')')

  // 即使接口异常也不改 lossless.js：避免自动更新把可用源改坏。
  // 异常只体现在 health.json，供人工查看决定是否需要更换接口。
  return health
}

main().then(h => {
  console.log('RESULT ' + JSON.stringify({ all_ok: h.all_ok }))
  process.exit(0)
}).catch(e => {
  console.error('FATAL ' + (e && e.stack || e))
  process.exit(1)
})
