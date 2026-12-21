/*!
 * @name 无损聚合音源 v1.0 (2026-12-21)
 * @description 无损优先 / 自校验 / 每日自动更新 - 版本 v1.0 更新于 2026-12-21（社区公益源，仅学习研究）
 * @version v1.0
 * @author WorkBuddy
 * @homepage https://github.com/xiaocheng1993/xiaocheng_YSC
 */
;(function () {
  var lx = globalThis.lx
  var E = lx.EVENT_NAMES
  var request = lx.request
  var on = lx.on
  var send = lx.send
  var U = lx.utils || {}
  var ENV = lx.env
  var VER = lx.version

  var MANIFEST_URLS = [
  "https://raw.githubusercontent.com/xiaocheng1993/xiaocheng_YSC/main/lx-lossless/manifest.json",
  "https://fastly.jsdelivr.net/gh/xiaocheng1993/xiaocheng_YSC@main/lx-lossless/manifest.json",
  "https://gcore.jsdelivr.net/gh/xiaocheng1993/xiaocheng_YSC@main/lx-lossless/manifest.json",
  "https://ghproxy.net/https://raw.githubusercontent.com/xiaocheng1993/xiaocheng_YSC/main/lx-lossless/manifest.json"
]
  var EMBEDDED = {
  "generated_at": 1797823931913,
  "version": "v1.0",
  "buildDate": "2026-12-21",
  "members": [
    {
      "id": "gdstudio",
      "name": "gdstudio音乐源",
      "version": "1.0.1",
      "md5": "36d89e3995490fa4c4f9bf6d937280a7",
      "lossless_ok": true,
      "bestQuality": "flac24bit",
      "code": "/**\n * @name gdstudio音乐源\n * @description 通过 music-api.gdstudio.xyz 提供音乐播放链接\n * @version 1.0.1\n * @author lx-music\n * @homepage https://github.com/lyswhut/lx-music-desktop\n */\n\n/* =========================== 配置 =========================== */\nvar DEV_ENABLE = false\nvar API_BASE = 'https://music-api.gdstudio.xyz/api.php'\nvar SEARCH_COUNT = 5\nvar CACHE_TTL = 30 * 60 * 1000\nvar REQUEST_TIMEOUT = 15000\n\n/* ======================= 音质映射 =========================== */\nvar QUALITY_MAP = {\n  '128k': 128,\n  '320k': 320,\n  flac: 740,\n  flac24bit: 999,\n}\nvar QUALITY_FALLBACKS = {\n  999: [740, 320, 128],\n  740: [320, 128],\n  320: [128],\n  128: [],\n}\n\n/* ======================= 音源映射 =========================== */\nvar SOURCE_MAP = {\n  wy: 'netease',\n  kw: 'kuwo',\n  tx: 'tencent',\n  kg: 'netease',\n  mg: 'netease',\n}\n\nvar SUPPORTED_SOURCES = ['wy', 'kw', 'tx', 'kg', 'mg']\nvar MUSIC_QUALITY = {\n  wy: ['128k', '320k', 'flac', 'flac24bit'],\n  kw: ['128k', '320k', 'flac', 'flac24bit'],\n  tx: ['128k', '320k', 'flac', 'flac24bit'],\n  kg: ['128k', '320k', 'flac', 'flac24bit'],\n  mg: ['128k', '320k', 'flac', 'flac24bit'],\n}\n\n/* ===================== LX 环境变量 ========================== */\nvar EVENT_NAMES = globalThis.lx.EVENT_NAMES\nvar request = globalThis.lx.request\nvar on = globalThis.lx.on\nvar send = globalThis.lx.send\nvar env = globalThis.lx.env\nvar version = globalThis.lx.version\n\n/* ======================= 工具函数 =========================== */\n\nvar httpFetch = function (url, options) {\n  options = options || { method: 'GET' }\n  return new Promise(function (resolve, reject) {\n    var timer = setTimeout(function () {\n      reject(new Error('Request timeout'))\n    }, REQUEST_TIMEOUT)\n    request(url, options, function (err, resp) {\n      clearTimeout(timer)\n      if (err) return reject(err)\n      resolve(resp)\n    })\n  })\n}\n\nvar buildSearchUrl = function (source, keyword) {\n  return API_BASE + '?types=search&source=' + source + '&name=' + encodeURIComponent(keyword) + '&count=' + SEARCH_COUNT\n}\n\nvar buildUrlApi = function (source, trackId, br) {\n  return API_BASE + '?types=url&source=' + source + '&id=' + trackId + '&br=' + br\n}\n\n/* ======================= 歌手名拆分 ========================= */\n\n// 分隔符：、 & ; / , | （半角和全角）\nvar SINGER_SPLIT_RXP = /、|&|;|；|\\/|,|，|\\|/\n\n// 将 artist 字段转为字符串（gdstudio 返回的是数组）\nvar normalizeArtist = function (artist) {\n  if (!artist) return ''\n  if (Array.isArray(artist)) {\n    // 清理每个歌手名末尾的 - . 等符号，再拼接\n    var cleaned = artist.map(function (a) {\n      return String(a).replace(/[-.]+$/g, '').trim()\n    })\n    return cleaned.join('、')\n  }\n  return String(artist)\n}\n\nvar getFirstSinger = function (artist) {\n  if (!artist) return ''\n  var str = normalizeArtist(artist)\n  return str.split(SINGER_SPLIT_RXP)[0].toLowerCase()\n}\n\n/* ======================= 相似度匹配 ========================= */\n\nvar calcSimilarity = function (a, b) {\n  if (!a || !b) return 0\n  var sa = a.toLowerCase().replace(/\\s+/g, '')\n  var sb = b.toLowerCase().replace(/\\s+/g, '')\n  if (sa === sb) return 100\n  if (sa.includes(sb) || sb.includes(sa)) return 80\n  var minLen = Math.min(sa.length, sb.length)\n  var match = 0\n  for (var i = 0; i < minLen; i++) {\n    if (sa[i] === sb[i]) match++\n    else break\n  }\n  return (match / Math.max(sa.length, sb.length)) * 60\n}\n\nvar selectBestMatch = function (list, targetName, targetSinger) {\n  if (!list || !list.length) return null\n  if (list.length === 1) return list[0]\n\n  var tName = (targetName || '').toLowerCase().trim()\n  var tSinger = getFirstSinger(targetSinger)\n\n  var scored = list.map(function (item) {\n    var iName = (item.name || '').toLowerCase().trim()\n    var iArtistStr = normalizeArtist(item.artist).toLowerCase()\n    var iArtistFirst = getFirstSinger(item.artist)\n\n    var score = 0\n    if (iName === tName) {\n      score += 50\n    } else if (iName.includes(tName) || tName.includes(iName)) {\n      score += 35\n    } else {\n      score += calcSimilarity(tName, iName) * 0.3\n    }\n\n    if (tSinger && (iArtistStr.indexOf(tSinger) >= 0 || iArtistFirst === tSinger)) {\n      score += 40\n    } else if (tSinger) {\n      score += calcSimilarity(tSinger, iArtistFirst) * 0.2\n    }\n\n    return { item: item, score: score }\n  })\n\n  scored.sort(function (a, b) { return b.score - a.score })\n  if (scored[0].score < 20) return null\n  return scored[0].item\n}\n\n/* ======================= 缓存系统 =========================== */\n\nvar pendingCache = {}\nvar resultCache = {}\n\nvar makeCacheKey = function (lxSource, name, singer) {\n  var sname = (name || '').toLowerCase().replace(/\\s+/g, '')\n  var ssinger = getFirstSinger(singer || '')\n  return lxSource + ':' + sname + ':' + ssinger\n}\n\nvar cacheGet = function (key) {\n  var entry = resultCache[key]\n  if (!entry) return null\n  if (Date.now() > entry.expireTime) {\n    delete resultCache[key]\n    return null\n  }\n  return entry.data\n}\n\nvar cacheSet = function (key, data) {\n  var keys = Object.keys(resultCache)\n  if (keys.length > 500) {\n    delete resultCache[keys[0]]\n  }\n  resultCache[key] = {\n    data: data,\n    expireTime: Date.now() + CACHE_TTL,\n  }\n}\n\n/* ====================== API 封装 =========================== */\n\nvar searchSong = async function (lxSource, targetSource, name, singer) {\n  var cacheKey = makeCacheKey(lxSource, name, singer)\n\n  var cached = cacheGet(cacheKey)\n  if (cached) return cached\n\n  if (pendingCache[cacheKey]) return pendingCache[cacheKey]\n\n  var keyword = (name || '') + ' ' + (singer || '')\n  keyword = keyword.trim()\n  if (!keyword) throw new Error('Search keyword is empty')\n\n  var promise = (async function () {\n    try {\n      var resp = await httpFetch(buildSearchUrl(targetSource, keyword))\n      var body = resp.body\n      if (!body || !Array.isArray(body)) {\n        throw new Error('Invalid search response')\n      }\n      if (!body.length) {\n        throw new Error('No search results')\n      }\n\n      var matched = selectBestMatch(body, name, singer)\n      if (!matched) {\n        throw new Error('No matching song found')\n      }\n\n      var result = {\n        trackId: matched.id,\n        lyricId: matched.lyric_id || matched.id,\n        picId: matched.pic_id || '',\n        matchedName: matched.name,\n        matchedArtist: matched.artist,\n        gdSource: matched.source || targetSource,\n      }\n      cacheSet(cacheKey, result)\n      return result\n    } finally {\n      delete pendingCache[cacheKey]\n    }\n  })()\n\n  pendingCache[cacheKey] = promise\n  return promise\n}\n\n/* ====================== Action 处理 ========================= */\n\nvar handleMusicUrl = async function (lxSource, musicInfo, quality) {\n  var targetSource = SOURCE_MAP[lxSource]\n  if (!targetSource) throw new Error('Unsupported source: ' + lxSource)\n\n  var requestedBr = QUALITY_MAP[quality] || 320\n  var fallbacks = QUALITY_FALLBACKS[requestedBr] || [320, 128]\n  var brsToTry = [requestedBr].concat(fallbacks)\n\n  var searchResult = await searchSong(lxSource, targetSource, musicInfo.name, musicInfo.singer)\n\n  for (var i = 0; i < brsToTry.length; i++) {\n    var br = brsToTry[i]\n    try {\n      var resp = await httpFetch(buildUrlApi(searchResult.gdSource, searchResult.trackId, br))\n      var body = resp.body\n      if (body && body.url) {\n        if (br !== requestedBr) {\n          console.log('[gdstudio] quality fallback: ' + quality + '(' + requestedBr + ') -> br=' + br)\n        }\n        return body.url\n      }\n    } catch (_) {}\n  }\n\n  throw new Error('Failed to get audio URL at all quality levels')\n}\n\n/* ====================== 事件注册 =========================== */\n\non(EVENT_NAMES.request, function (data) {\n  var action = data.action\n  var source = data.source\n  var info = data.info\n\n  switch (action) {\n    case 'musicUrl':\n      if (env !== 'mobile') {\n        console.group('[gdstudio] musicUrl')\n        console.log('source:', source)\n        console.log('quality:', info.type)\n        console.log('name:', info.musicInfo && info.musicInfo.name)\n        console.log('singer:', info.musicInfo && info.musicInfo.singer)\n        console.groupEnd()\n      }\n      return handleMusicUrl(source, info.musicInfo, info.type)\n    default:\n      return Promise.reject(new Error('Unsupported action: ' + action))\n  }\n})\n\n/* ====================== 初始化 =========================== */\n\nvar musicSources = {}\nSUPPORTED_SOURCES.forEach(function (s) {\n  musicSources[s] = {\n    name: s,\n    type: 'music',\n    actions: ['musicUrl'],\n    qualitys: MUSIC_QUALITY[s],\n  }\n})\n\nsend(EVENT_NAMES.inited, {\n  openDevTools: DEV_ENABLE,\n  sources: musicSources,\n})\n"
    }
  ]
}

  var handlers = {}
  var inited = {}
  var active = []
  var alertSent = false

  function __mkLx(id) {
    return {
      EVENT_NAMES: E,
      request: request,
      on: function (name, handler) { if (name === E.request) handlers[id] = handler },
      send: function (name, data) { if (name === E.inited) inited[id] = (data && data.sources) || {} },
      utils: U,
      env: ENV,
      version: VER
    }
  }


  // ===== member: gdstudio (gdstudio音乐源) =====
  ;(function () {
    var __lx = __mkLx("gdstudio")
/**
 * @name gdstudio音乐源
 * @description 通过 music-api.gdstudio.xyz 提供音乐播放链接
 * @version 1.0.1
 * @author lx-music
 * @homepage https://github.com/lyswhut/lx-music-desktop
 */

/* =========================== 配置 =========================== */
var DEV_ENABLE = false
var API_BASE = 'https://music-api.gdstudio.xyz/api.php'
var SEARCH_COUNT = 5
var CACHE_TTL = 30 * 60 * 1000
var REQUEST_TIMEOUT = 15000

/* ======================= 音质映射 =========================== */
var QUALITY_MAP = {
  '128k': 128,
  '320k': 320,
  flac: 740,
  flac24bit: 999,
}
var QUALITY_FALLBACKS = {
  999: [740, 320, 128],
  740: [320, 128],
  320: [128],
  128: [],
}

/* ======================= 音源映射 =========================== */
var SOURCE_MAP = {
  wy: 'netease',
  kw: 'kuwo',
  tx: 'tencent',
  kg: 'netease',
  mg: 'netease',
}

var SUPPORTED_SOURCES = ['wy', 'kw', 'tx', 'kg', 'mg']
var MUSIC_QUALITY = {
  wy: ['128k', '320k', 'flac', 'flac24bit'],
  kw: ['128k', '320k', 'flac', 'flac24bit'],
  tx: ['128k', '320k', 'flac', 'flac24bit'],
  kg: ['128k', '320k', 'flac', 'flac24bit'],
  mg: ['128k', '320k', 'flac', 'flac24bit'],
}

/* ===================== LX 环境变量 ========================== */
var EVENT_NAMES = __lx.EVENT_NAMES
var request = __lx.request
var on = __lx.on
var send = __lx.send
var env = __lx.env
var version = __lx.version

/* ======================= 工具函数 =========================== */

var httpFetch = function (url, options) {
  options = options || { method: 'GET' }
  return new Promise(function (resolve, reject) {
    var timer = setTimeout(function () {
      reject(new Error('Request timeout'))
    }, REQUEST_TIMEOUT)
    request(url, options, function (err, resp) {
      clearTimeout(timer)
      if (err) return reject(err)
      resolve(resp)
    })
  })
}

var buildSearchUrl = function (source, keyword) {
  return API_BASE + '?types=search&source=' + source + '&name=' + encodeURIComponent(keyword) + '&count=' + SEARCH_COUNT
}

var buildUrlApi = function (source, trackId, br) {
  return API_BASE + '?types=url&source=' + source + '&id=' + trackId + '&br=' + br
}

/* ======================= 歌手名拆分 ========================= */

// 分隔符：、 & ; / , | （半角和全角）
var SINGER_SPLIT_RXP = /、|&|;|；|\/|,|，|\|/

// 将 artist 字段转为字符串（gdstudio 返回的是数组）
var normalizeArtist = function (artist) {
  if (!artist) return ''
  if (Array.isArray(artist)) {
    // 清理每个歌手名末尾的 - . 等符号，再拼接
    var cleaned = artist.map(function (a) {
      return String(a).replace(/[-.]+$/g, '').trim()
    })
    return cleaned.join('、')
  }
  return String(artist)
}

var getFirstSinger = function (artist) {
  if (!artist) return ''
  var str = normalizeArtist(artist)
  return str.split(SINGER_SPLIT_RXP)[0].toLowerCase()
}

/* ======================= 相似度匹配 ========================= */

var calcSimilarity = function (a, b) {
  if (!a || !b) return 0
  var sa = a.toLowerCase().replace(/\s+/g, '')
  var sb = b.toLowerCase().replace(/\s+/g, '')
  if (sa === sb) return 100
  if (sa.includes(sb) || sb.includes(sa)) return 80
  var minLen = Math.min(sa.length, sb.length)
  var match = 0
  for (var i = 0; i < minLen; i++) {
    if (sa[i] === sb[i]) match++
    else break
  }
  return (match / Math.max(sa.length, sb.length)) * 60
}

var selectBestMatch = function (list, targetName, targetSinger) {
  if (!list || !list.length) return null
  if (list.length === 1) return list[0]

  var tName = (targetName || '').toLowerCase().trim()
  var tSinger = getFirstSinger(targetSinger)

  var scored = list.map(function (item) {
    var iName = (item.name || '').toLowerCase().trim()
    var iArtistStr = normalizeArtist(item.artist).toLowerCase()
    var iArtistFirst = getFirstSinger(item.artist)

    var score = 0
    if (iName === tName) {
      score += 50
    } else if (iName.includes(tName) || tName.includes(iName)) {
      score += 35
    } else {
      score += calcSimilarity(tName, iName) * 0.3
    }

    if (tSinger && (iArtistStr.indexOf(tSinger) >= 0 || iArtistFirst === tSinger)) {
      score += 40
    } else if (tSinger) {
      score += calcSimilarity(tSinger, iArtistFirst) * 0.2
    }

    return { item: item, score: score }
  })

  scored.sort(function (a, b) { return b.score - a.score })
  if (scored[0].score < 20) return null
  return scored[0].item
}

/* ======================= 缓存系统 =========================== */

var pendingCache = {}
var resultCache = {}

var makeCacheKey = function (lxSource, name, singer) {
  var sname = (name || '').toLowerCase().replace(/\s+/g, '')
  var ssinger = getFirstSinger(singer || '')
  return lxSource + ':' + sname + ':' + ssinger
}

var cacheGet = function (key) {
  var entry = resultCache[key]
  if (!entry) return null
  if (Date.now() > entry.expireTime) {
    delete resultCache[key]
    return null
  }
  return entry.data
}

var cacheSet = function (key, data) {
  var keys = Object.keys(resultCache)
  if (keys.length > 500) {
    delete resultCache[keys[0]]
  }
  resultCache[key] = {
    data: data,
    expireTime: Date.now() + CACHE_TTL,
  }
}

/* ====================== API 封装 =========================== */

var searchSong = async function (lxSource, targetSource, name, singer) {
  var cacheKey = makeCacheKey(lxSource, name, singer)

  var cached = cacheGet(cacheKey)
  if (cached) return cached

  if (pendingCache[cacheKey]) return pendingCache[cacheKey]

  var keyword = (name || '') + ' ' + (singer || '')
  keyword = keyword.trim()
  if (!keyword) throw new Error('Search keyword is empty')

  var promise = (async function () {
    try {
      var resp = await httpFetch(buildSearchUrl(targetSource, keyword))
      var body = resp.body
      if (!body || !Array.isArray(body)) {
        throw new Error('Invalid search response')
      }
      if (!body.length) {
        throw new Error('No search results')
      }

      var matched = selectBestMatch(body, name, singer)
      if (!matched) {
        throw new Error('No matching song found')
      }

      var result = {
        trackId: matched.id,
        lyricId: matched.lyric_id || matched.id,
        picId: matched.pic_id || '',
        matchedName: matched.name,
        matchedArtist: matched.artist,
        gdSource: matched.source || targetSource,
      }
      cacheSet(cacheKey, result)
      return result
    } finally {
      delete pendingCache[cacheKey]
    }
  })()

  pendingCache[cacheKey] = promise
  return promise
}

/* ====================== Action 处理 ========================= */

var handleMusicUrl = async function (lxSource, musicInfo, quality) {
  var targetSource = SOURCE_MAP[lxSource]
  if (!targetSource) throw new Error('Unsupported source: ' + lxSource)

  var requestedBr = QUALITY_MAP[quality] || 320
  var fallbacks = QUALITY_FALLBACKS[requestedBr] || [320, 128]
  var brsToTry = [requestedBr].concat(fallbacks)

  var searchResult = await searchSong(lxSource, targetSource, musicInfo.name, musicInfo.singer)

  for (var i = 0; i < brsToTry.length; i++) {
    var br = brsToTry[i]
    try {
      var resp = await httpFetch(buildUrlApi(searchResult.gdSource, searchResult.trackId, br))
      var body = resp.body
      if (body && body.url) {
        if (br !== requestedBr) {
          console.log('[gdstudio] quality fallback: ' + quality + '(' + requestedBr + ') -> br=' + br)
        }
        return body.url
      }
    } catch (_) {}
  }

  throw new Error('Failed to get audio URL at all quality levels')
}

/* ====================== 事件注册 =========================== */

on(EVENT_NAMES.request, function (data) {
  var action = data.action
  var source = data.source
  var info = data.info

  switch (action) {
    case 'musicUrl':
      if (env !== 'mobile') {
        console.group('[gdstudio] musicUrl')
        console.log('source:', source)
        console.log('quality:', info.type)
        console.log('name:', info.musicInfo && info.musicInfo.name)
        console.log('singer:', info.musicInfo && info.musicInfo.singer)
        console.groupEnd()
      }
      return handleMusicUrl(source, info.musicInfo, info.type)
    default:
      return Promise.reject(new Error('Unsupported action: ' + action))
  }
})

/* ====================== 初始化 =========================== */

var musicSources = {}
SUPPORTED_SOURCES.forEach(function (s) {
  musicSources[s] = {
    name: s,
    type: 'music',
    actions: ['musicUrl'],
    qualitys: MUSIC_QUALITY[s],
  }
})

send(EVENT_NAMES.inited, {
  openDevTools: DEV_ENABLE,
  sources: musicSources,
})

  })()
  // ===== end member: gdstudio =====


  function md5(s) {
    if (!U.crypto || typeof U.crypto.md5 !== 'function') return null
    try { return U.crypto.md5(s) } catch (e) { return null }
  }

  function selfCheck() {
    for (var i = 0; i < EMBEDDED.members.length; i++) {
      var m = EMBEDDED.members[i]
      var h = m.code ? md5(m.code) : null
      if (h && h !== m.md5) return false
    }
    return true
  }

  function registerSources() {
    var sources = {}
    var platforms = ['wy', 'kw', 'tx', 'kg', 'mg']
    for (var i = 0; i < platforms.length; i++) {
      var k = platforms[i]
      sources[k] = {
        name: '无损·' + k,
        type: 'music',
        actions: ['musicUrl'],
        qualitys: ['flac24bit', 'flac']
      }
    }
    send(E.inited, { sources: sources })
  }

  function fetchFirst(cb) {
    var i = 0
    function next() {
      if (i >= MANIFEST_URLS.length) return cb(null)
      var url = MANIFEST_URLS[i++]
      try {
        request(url, { method: 'GET' }, function (err, resp) {
          if (!err && resp && resp.body) {
            try {
              var m = typeof resp.body === 'string' ? JSON.parse(resp.body) : resp.body
              if (m && m.members) return cb(m)
            } catch (e) {}
          }
          next()
        })
      } catch (e) { next() }
    }
    next()
  }

  function start() {
    active = (EMBEDDED.members || [])
      .filter(function (m) { return m.lossless_ok !== false })
      .map(function (m) { return m.id })

    if (!selfCheck()) {
      active = []
      try { send(E.updateAlert, { version: '校验失败', description: '本地音源完整性校验未通过，已停用全部成员' }) } catch (e) {}
    }

    registerSources()

    fetchFirst(function (m) {
      if (!m) return
      try {
        var ids = (m.members || []).filter(function (x) { return x.lossless_ok }).map(function (x) { return x.id })
        if (ids.length) active = ids
        if (m.version && m.version !== EMBEDDED.version && !alertSent) {
          alertSent = true
          var vd = m.buildDate || ''
          try { send(E.updateAlert, { version: m.version, description: '音源已更新到 ' + m.version + (vd ? ' (' + vd + ')' : '') + '，请重新导入本链接以启用最新版本' }) } catch (e) {}
        }
      } catch (e) {}
    })
  }

  on(E.request, function (data) {
    if (data.action !== 'musicUrl') return Promise.reject(new Error('unsupported action'))
    var order = active.slice()
    function attempt(i) {
      if (i >= order.length) return Promise.reject(new Error('暂无可用无损音源'))
      var h = handlers[order[i]]
      if (!h) return attempt(i + 1)
      try {
        return Promise.resolve(h(data)).then(function (r) {
          if (typeof r === 'string' && /^https?:\/\//.test(r)) return r
          return attempt(i + 1)
        }).catch(function () { return attempt(i + 1) })
      } catch (e) { return attempt(i + 1) }
    }
    return attempt(0)
  })

  start()
})()
