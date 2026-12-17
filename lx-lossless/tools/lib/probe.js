'use strict'
// 在 Node 中模拟洛雪脚本宿主，加载候选源并实测能否取到无损音频流。
// 判定不依赖平台字段：只看返回的 URL 是否真的是 flac/wav/ape 等无损流。
const vm = require('vm')

const LOSSLESS_EXT = /\.(flac|mflac|wav|ape|alac|dsf|dff|tta|wv)(\?|#|$)/i
const LOSSY_EXT = /\.(mp3|m4a|aac|ogg|opus|wma|mp4)(\?|#|$)/i

async function lxFetch(url, options, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const resp = await fetch(url, {
      method: (options && options.method) || 'GET',
      headers: options && options.headers,
      signal: controller.signal
    })
    const text = await resp.text()
    let body = text
    const ct = resp.headers.get('content-type') || ''
    if (/json/i.test(ct) || /^\s*[\[{]/.test(text)) {
      try { body = JSON.parse(text) } catch (_) {}
    }
    return { body, status: resp.status, headers: resp.headers }
  } finally {
    clearTimeout(timer)
  }
}

function makeSandbox(lxObj) {
  return {
    __lx: lxObj,
    console: { log(){}, info(){}, warn(){}, error(){}, debug(){}, group(){}, groupEnd(){} },
    setTimeout: (fn, ms, ...args) => { const t = setTimeout(fn, ms, ...args); if (t && t.unref) t.unref(); return t },
    clearTimeout,
    setInterval: () => 0,
    clearInterval: () => {},
    Promise, Date, Math, JSON, URL, Array, Object, String, Number, Boolean,
    RegExp, Error, TypeError, RangeError, encodeURIComponent, decodeURIComponent,
    parseInt, parseFloat, isNaN, Map, Set
  }
}

// 用 vm 加载源脚本；把 globalThis.lx 文本替换成局部代理变量，无需 eval/Function。
function loadSource(code, id, timeoutMs) {
  const handlers = {}
  const captured = {}
  const EVENT_NAMES = {
    inited: 'inited', request: 'request', updateAlert: 'updateAlert',
    openDevTools: 'openDevTools', sourceListUpdated: 'sourceListUpdated',
    lyric: 'lyric', pic: 'pic', musicUrl: 'musicUrl'
  }
  const lx = {
    EVENT_NAMES,
    on: (name, handler) => { if (name === EVENT_NAMES.request) handlers[id] = handler },
    send: (name, data) => { if (name === EVENT_NAMES.inited) captured[id] = data },
    request: (url, options, cb) => {
      lxFetch(url, options || {}, timeoutMs)
        .then(resp => cb(null, resp))
        .catch(err => cb(err, null))
    },
    utils: { crypto: { md5: s => require('node:crypto').createHash('md5').update(String(s)).digest('hex') } },
    env: 'node', version: '1.0.0'
  }
  const transformed = String(code)
    .replace(/globalThis\s*\.\s*lx/g, '__lx')
    .replace(/globalThis\s*\[\s*['"]lx['"]\s*\]/g, '__lx')
  const wrapped = '(function(){\n' + transformed + '\n})()'
  vm.runInNewContext(wrapped, makeSandbox(lx), { timeout: timeoutMs, filename: id + '.js' })
  return { handler: handlers[id] || null, inited: captured[id] || null }
}

async function classifyAudio(url, timeoutMs) {
  let pathname = ''
  try { pathname = new URL(url).pathname.toLowerCase() } catch (_) {}
  if (/\.(flac|mflac|wav|ape|alac|dsf|dff|tta|wv)$/.test(pathname)) {
    return { lossless: true, how: 'ext:' + pathname.split('.').pop() }
  }
  if (/\.(mp3|m4a|aac|ogg|opus|wma)$/.test(pathname)) {
    return { lossless: false, how: 'ext-lossy:' + pathname.split('.').pop() }
  }
  // HEAD 探测 Content-Type
  try {
    const r = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(timeoutMs) })
    const ct = (r.headers.get('content-type') || '').toLowerCase()
    if (/flac|x-flac|wave|x-wav|lossless/.test(ct)) return { lossless: true, how: 'content-type:' + ct }
    if (/mpeg|mp3|aac|m4a|ogg|opus/.test(ct)) return { lossless: false, how: 'content-type:' + ct }
  } catch (_) {}
  // Range 读前 4 字节看音频 magic
  try {
    const r = await fetch(url, { headers: { Range: 'bytes=0-3' }, signal: AbortSignal.timeout(timeoutMs) })
    if (r.ok || r.status === 206) {
      const reader = r.body && r.body.getReader ? r.body.getReader() : null
      let buf
      if (reader) {
        const chunk = await reader.read()
        await reader.cancel()
        buf = Buffer.from((chunk.value || []).slice(0, 4))
      } else {
        buf = Buffer.from(await r.arrayBuffer()).slice(0, 4)
      }
      const s = buf.toString('latin1')
      if (s === 'fLaC') return { lossless: true, how: 'magic:fLaC' }
      if (s.startsWith('ID3')) return { lossless: false, how: 'magic:ID3(mp3)' }
      if (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return { lossless: false, how: 'magic:MP3-frame' }
      if (s.startsWith('RIFF')) return { lossless: true, how: 'magic:RIFF(wav)' }
    }
  } catch (_) {}
  return { lossless: false, how: 'unknown' }
}

// 模拟洛雪真实流程：先 musicSearch 拿到带 songmid/songId 的 musicInfo，再取 musicUrl。
async function searchMusicInfo(handler, sample, timeoutMs) {
  const base = {
    name: sample.name, singer: sample.singer,
    songmid: sample.songmid || '', songId: sample.songId || '', id: sample.id || '',
    hash: '', albumId: '', album: ''
  }
  if (!handler) return base
  try {
    const res = await withTimeout(Promise.resolve(handler({
      source: 'wy', action: 'musicSearch',
      keyword: sample.name + ' ' + sample.singer, page: 1, limit: 10
    })), Math.min(timeoutMs, 6000), 'musicSearch')
    let list = Array.isArray(res) ? res
      : (res && Array.isArray(res.list)) ? res.list
      : (res && Array.isArray(res.songs)) ? res.songs
      : (res && res.data && Array.isArray(res.data.list)) ? res.data.list : null
    if (list && list.length) {
      const hit = list.find(x => x && (x.name || '').indexOf(sample.name) >= 0) || list[0]
      return Object.assign({}, hit, base, {
        songmid: hit.songmid || hit.mid || base.songmid,
        songId: hit.songId || hit.songid || hit.id || base.songId,
        id: hit.id || hit.songId || base.id,
        hash: hit.hash || base.hash,
        albumId: hit.albumId || base.albumId
      })
    }
  } catch (e) {}
  return base
}

async function probeQuality(handler, samples, quality, timeoutMs) {
  const notes = []
  for (const sample of samples) {
    if (!handler) return { ok: false, note: 'no-handler' }
    const musicInfo = await searchMusicInfo(handler, sample, timeoutMs)
    const data = {
      source: 'wy',
      action: 'musicUrl',
      info: { type: quality, musicInfo }
    }
    try {
      const result = await withTimeout(Promise.resolve(handler(data)), timeoutMs)
      if (typeof result === 'string' && /^https?:\/\//.test(result)) {
        const cls = await classifyAudio(result, timeoutMs)
        notes.push(quality + ':' + cls.how + ' ' + shortUrl(result))
        if (cls.lossless) return { ok: true, note: notes.join(' | '), url: result, how: cls.how }
      } else {
        notes.push(quality + ':no-url:' + String(result).slice(0, 40))
      }
    } catch (e) {
      notes.push(quality + ':err:' + String(e && e.message || e).slice(0, 60))
    }
  }
  return { ok: false, note: notes.join(' | ') || 'no-sample' }
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout ' + ms + 'ms')), ms)
    promise.then(v => { clearTimeout(t); resolve(v) }, e => { clearTimeout(t); reject(e) })
  })
}

function shortUrl(u) { try { return new URL(u).host } catch (_) { return String(u).slice(0, 40) } }

module.exports = { loadSource, classifyAudio, probeQuality, withTimeout, lxFetch }
