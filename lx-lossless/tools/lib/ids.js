'use strict'
// 探测前从各平台公开搜索接口实时解析真实歌曲 ID。
// 洛雪真实场景：搜索结果里带 songmid/songId/hash，音源据此取链。
// 这些 ID 会过期或通过代理访问，所以每次运行现取，不写死在配置里。
const { lxFetch } = require('./probe')

const TIMEOUT = 10000

async function query(kw, timeoutMs) {
  try {
    const r = await lxFetch('https://c.y.qq.com/soso/fcgi-bin/client_search_cp?w='
      + encodeURIComponent(kw) + '&format=json&n=1', { method: 'GET' }, timeoutMs || TIMEOUT)
    let body = r.body
    if (typeof body === 'string') { try { body = JSON.parse(body) } catch (_) { return null } }
    const s = body && body.data && body.data.song && body.data.song.list && body.data.song.list[0]
    if (!s) return null
    return {
      name: s.songname,
      songmid: s.songmid,
      mediaMid: s.media_mid || s.strMediaMid || '',
      songId: String(s.songid || ''),
      album: s.albumname || ''
    }
  } catch (_) { return null }
}

// 从网易云公开接口拿真实 songId（用于 wy 平台探测）
async function queryWy(kw, timeoutMs) {
  try {
    const r = await lxFetch('https://music.163.com/api/search/get/web?s='
      + encodeURIComponent(kw) + '&type=1&offset=0&limit=1', { method: 'GET' }, timeoutMs || TIMEOUT)
    let body = r.body
    if (typeof body === 'string') { try { body = JSON.parse(body) } catch (_) { return null } }
    const s = body && body.result && body.result.songs && body.result.songs[0]
    if (!s) return null
    return { name: s.name, songId: String(s.id), album: (s.album && s.album.name) || '' }
  } catch (_) { return null }
}

// 给每个样本补充各平台真实 ID：ids.tx / ids.wy
async function resolveSamples(samples, platforms, timeoutMs) {
  const out = []
  for (const s of samples) {
    const kw = s.name + ' ' + s.singer
    const ids = {}
    if (platforms.includes('tx')) {
      const qq = await query(kw, timeoutMs)
      if (qq) ids.tx = {
        songmid: qq.songmid, mid: qq.songmid, songId: qq.songId, id: qq.songId,
        mediaMid: qq.mediaMid, strMediaMid: qq.mediaMid, media_mid: qq.mediaMid
      }
    }
    if (platforms.includes('wy')) {
      const wy = await queryWy(kw, timeoutMs)
      if (wy) ids.wy = { songId: wy.songId, id: wy.songId, name: wy.name }
    }
    out.push(Object.assign({}, s, { ids }))
  }
  return out
}

module.exports = { resolveSamples, query, queryWy }
