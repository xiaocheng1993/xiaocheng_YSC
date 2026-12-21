/*!
 * @name 无损聚合音源 v1.1 (2026-12-21)
 * @description 无损优先 / 自校验 / 每日自动更新 - 版本 v1.1 更新于 2026-12-21（社区公益源，仅学习研究）
 * @version v1.1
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
  "generated_at": 1797834826704,
  "version": "v1.1",
  "buildDate": "2026-12-21",
  "members": [
    {
      "id": "gdstudio",
      "name": "gdstudio音乐源",
      "version": "1.0.1",
      "md5": "36d89e3995490fa4c4f9bf6d937280a7",
      "lossless_ok": true,
      "bestQuality": "flac24bit",
      "caps": {
        "wy": [
          "flac24bit",
          "flac"
        ]
      },
      "platforms": [
        "wy"
      ],
      "code": "/**\n * @name gdstudio音乐源\n * @description 通过 music-api.gdstudio.xyz 提供音乐播放链接\n * @version 1.0.1\n * @author lx-music\n * @homepage https://github.com/lyswhut/lx-music-desktop\n */\n\n/* =========================== 配置 =========================== */\nvar DEV_ENABLE = false\nvar API_BASE = 'https://music-api.gdstudio.xyz/api.php'\nvar SEARCH_COUNT = 5\nvar CACHE_TTL = 30 * 60 * 1000\nvar REQUEST_TIMEOUT = 15000\n\n/* ======================= 音质映射 =========================== */\nvar QUALITY_MAP = {\n  '128k': 128,\n  '320k': 320,\n  flac: 740,\n  flac24bit: 999,\n}\nvar QUALITY_FALLBACKS = {\n  999: [740, 320, 128],\n  740: [320, 128],\n  320: [128],\n  128: [],\n}\n\n/* ======================= 音源映射 =========================== */\nvar SOURCE_MAP = {\n  wy: 'netease',\n  kw: 'kuwo',\n  tx: 'tencent',\n  kg: 'netease',\n  mg: 'netease',\n}\n\nvar SUPPORTED_SOURCES = ['wy', 'kw', 'tx', 'kg', 'mg']\nvar MUSIC_QUALITY = {\n  wy: ['128k', '320k', 'flac', 'flac24bit'],\n  kw: ['128k', '320k', 'flac', 'flac24bit'],\n  tx: ['128k', '320k', 'flac', 'flac24bit'],\n  kg: ['128k', '320k', 'flac', 'flac24bit'],\n  mg: ['128k', '320k', 'flac', 'flac24bit'],\n}\n\n/* ===================== LX 环境变量 ========================== */\nvar EVENT_NAMES = globalThis.lx.EVENT_NAMES\nvar request = globalThis.lx.request\nvar on = globalThis.lx.on\nvar send = globalThis.lx.send\nvar env = globalThis.lx.env\nvar version = globalThis.lx.version\n\n/* ======================= 工具函数 =========================== */\n\nvar httpFetch = function (url, options) {\n  options = options || { method: 'GET' }\n  return new Promise(function (resolve, reject) {\n    var timer = setTimeout(function () {\n      reject(new Error('Request timeout'))\n    }, REQUEST_TIMEOUT)\n    request(url, options, function (err, resp) {\n      clearTimeout(timer)\n      if (err) return reject(err)\n      resolve(resp)\n    })\n  })\n}\n\nvar buildSearchUrl = function (source, keyword) {\n  return API_BASE + '?types=search&source=' + source + '&name=' + encodeURIComponent(keyword) + '&count=' + SEARCH_COUNT\n}\n\nvar buildUrlApi = function (source, trackId, br) {\n  return API_BASE + '?types=url&source=' + source + '&id=' + trackId + '&br=' + br\n}\n\n/* ======================= 歌手名拆分 ========================= */\n\n// 分隔符：、 & ; / , | （半角和全角）\nvar SINGER_SPLIT_RXP = /、|&|;|；|\\/|,|，|\\|/\n\n// 将 artist 字段转为字符串（gdstudio 返回的是数组）\nvar normalizeArtist = function (artist) {\n  if (!artist) return ''\n  if (Array.isArray(artist)) {\n    // 清理每个歌手名末尾的 - . 等符号，再拼接\n    var cleaned = artist.map(function (a) {\n      return String(a).replace(/[-.]+$/g, '').trim()\n    })\n    return cleaned.join('、')\n  }\n  return String(artist)\n}\n\nvar getFirstSinger = function (artist) {\n  if (!artist) return ''\n  var str = normalizeArtist(artist)\n  return str.split(SINGER_SPLIT_RXP)[0].toLowerCase()\n}\n\n/* ======================= 相似度匹配 ========================= */\n\nvar calcSimilarity = function (a, b) {\n  if (!a || !b) return 0\n  var sa = a.toLowerCase().replace(/\\s+/g, '')\n  var sb = b.toLowerCase().replace(/\\s+/g, '')\n  if (sa === sb) return 100\n  if (sa.includes(sb) || sb.includes(sa)) return 80\n  var minLen = Math.min(sa.length, sb.length)\n  var match = 0\n  for (var i = 0; i < minLen; i++) {\n    if (sa[i] === sb[i]) match++\n    else break\n  }\n  return (match / Math.max(sa.length, sb.length)) * 60\n}\n\nvar selectBestMatch = function (list, targetName, targetSinger) {\n  if (!list || !list.length) return null\n  if (list.length === 1) return list[0]\n\n  var tName = (targetName || '').toLowerCase().trim()\n  var tSinger = getFirstSinger(targetSinger)\n\n  var scored = list.map(function (item) {\n    var iName = (item.name || '').toLowerCase().trim()\n    var iArtistStr = normalizeArtist(item.artist).toLowerCase()\n    var iArtistFirst = getFirstSinger(item.artist)\n\n    var score = 0\n    if (iName === tName) {\n      score += 50\n    } else if (iName.includes(tName) || tName.includes(iName)) {\n      score += 35\n    } else {\n      score += calcSimilarity(tName, iName) * 0.3\n    }\n\n    if (tSinger && (iArtistStr.indexOf(tSinger) >= 0 || iArtistFirst === tSinger)) {\n      score += 40\n    } else if (tSinger) {\n      score += calcSimilarity(tSinger, iArtistFirst) * 0.2\n    }\n\n    return { item: item, score: score }\n  })\n\n  scored.sort(function (a, b) { return b.score - a.score })\n  if (scored[0].score < 20) return null\n  return scored[0].item\n}\n\n/* ======================= 缓存系统 =========================== */\n\nvar pendingCache = {}\nvar resultCache = {}\n\nvar makeCacheKey = function (lxSource, name, singer) {\n  var sname = (name || '').toLowerCase().replace(/\\s+/g, '')\n  var ssinger = getFirstSinger(singer || '')\n  return lxSource + ':' + sname + ':' + ssinger\n}\n\nvar cacheGet = function (key) {\n  var entry = resultCache[key]\n  if (!entry) return null\n  if (Date.now() > entry.expireTime) {\n    delete resultCache[key]\n    return null\n  }\n  return entry.data\n}\n\nvar cacheSet = function (key, data) {\n  var keys = Object.keys(resultCache)\n  if (keys.length > 500) {\n    delete resultCache[keys[0]]\n  }\n  resultCache[key] = {\n    data: data,\n    expireTime: Date.now() + CACHE_TTL,\n  }\n}\n\n/* ====================== API 封装 =========================== */\n\nvar searchSong = async function (lxSource, targetSource, name, singer) {\n  var cacheKey = makeCacheKey(lxSource, name, singer)\n\n  var cached = cacheGet(cacheKey)\n  if (cached) return cached\n\n  if (pendingCache[cacheKey]) return pendingCache[cacheKey]\n\n  var keyword = (name || '') + ' ' + (singer || '')\n  keyword = keyword.trim()\n  if (!keyword) throw new Error('Search keyword is empty')\n\n  var promise = (async function () {\n    try {\n      var resp = await httpFetch(buildSearchUrl(targetSource, keyword))\n      var body = resp.body\n      if (!body || !Array.isArray(body)) {\n        throw new Error('Invalid search response')\n      }\n      if (!body.length) {\n        throw new Error('No search results')\n      }\n\n      var matched = selectBestMatch(body, name, singer)\n      if (!matched) {\n        throw new Error('No matching song found')\n      }\n\n      var result = {\n        trackId: matched.id,\n        lyricId: matched.lyric_id || matched.id,\n        picId: matched.pic_id || '',\n        matchedName: matched.name,\n        matchedArtist: matched.artist,\n        gdSource: matched.source || targetSource,\n      }\n      cacheSet(cacheKey, result)\n      return result\n    } finally {\n      delete pendingCache[cacheKey]\n    }\n  })()\n\n  pendingCache[cacheKey] = promise\n  return promise\n}\n\n/* ====================== Action 处理 ========================= */\n\nvar handleMusicUrl = async function (lxSource, musicInfo, quality) {\n  var targetSource = SOURCE_MAP[lxSource]\n  if (!targetSource) throw new Error('Unsupported source: ' + lxSource)\n\n  var requestedBr = QUALITY_MAP[quality] || 320\n  var fallbacks = QUALITY_FALLBACKS[requestedBr] || [320, 128]\n  var brsToTry = [requestedBr].concat(fallbacks)\n\n  var searchResult = await searchSong(lxSource, targetSource, musicInfo.name, musicInfo.singer)\n\n  for (var i = 0; i < brsToTry.length; i++) {\n    var br = brsToTry[i]\n    try {\n      var resp = await httpFetch(buildUrlApi(searchResult.gdSource, searchResult.trackId, br))\n      var body = resp.body\n      if (body && body.url) {\n        if (br !== requestedBr) {\n          console.log('[gdstudio] quality fallback: ' + quality + '(' + requestedBr + ') -> br=' + br)\n        }\n        return body.url\n      }\n    } catch (_) {}\n  }\n\n  throw new Error('Failed to get audio URL at all quality levels')\n}\n\n/* ====================== 事件注册 =========================== */\n\non(EVENT_NAMES.request, function (data) {\n  var action = data.action\n  var source = data.source\n  var info = data.info\n\n  switch (action) {\n    case 'musicUrl':\n      if (env !== 'mobile') {\n        console.group('[gdstudio] musicUrl')\n        console.log('source:', source)\n        console.log('quality:', info.type)\n        console.log('name:', info.musicInfo && info.musicInfo.name)\n        console.log('singer:', info.musicInfo && info.musicInfo.singer)\n        console.groupEnd()\n      }\n      return handleMusicUrl(source, info.musicInfo, info.type)\n    default:\n      return Promise.reject(new Error('Unsupported action: ' + action))\n  }\n})\n\n/* ====================== 初始化 =========================== */\n\nvar musicSources = {}\nSUPPORTED_SOURCES.forEach(function (s) {\n  musicSources[s] = {\n    name: s,\n    type: 'music',\n    actions: ['musicUrl'],\n    qualitys: MUSIC_QUALITY[s],\n  }\n})\n\nsend(EVENT_NAMES.inited, {\n  openDevTools: DEV_ENABLE,\n  sources: musicSources,\n})\n"
    },
    {
      "id": "molan",
      "name": "墨澜音乐源",
      "version": "2.3.0",
      "md5": "9cabe291cda593a5f6387aaead5862fe",
      "lossless_ok": true,
      "bestQuality": "flac24bit",
      "caps": {
        "wy": [
          "flac24bit",
          "flac"
        ],
        "tx": [
          "flac24bit",
          "flac"
        ]
      },
      "platforms": [
        "wy",
        "tx"
      ],
      "code": "/*!\n * @name 墨澜聚合音源\n * @description 全平台支持flac，wy，qq，kw，kg支持母带\n * @version 2.3.0\n * @author 白姬9527(2449067834)\n * @homepage https://github.com/baiji6/molanyinyueyuan\n * @license MIT\n * @update 2026-08-16\n * @changelog\n    1.修复wy音源\n    2.新增QQ越权\n */\n\n\nconst { EVENT_NAMES, request, on, send, utils, env, version, currentScriptInfo } = globalThis.lx\n\n// ==================== 解析头部注解 ====================\n\nconst currentScript = currentScriptInfo\n  ? currentScriptInfo.rawScript\n  : (typeof document !== 'undefined' ? document.currentScript?.textContent || '' : '')\n\nconst parseHeader = (str) => {\n  const comment = /^\\/\\*!(?:.|\\n)+?\\*\\//.exec(str)?.[0]\n  if (!comment) return {}\n  const result = {}\n  const pairs = [\n    { key: 'tx_cookie', regex: /\\*\\s*@tx_cookie\\s+(.+)/ },\n    { key: 'wy_cookie', regex: /\\*\\s*@wy_cookie\\s+(.+)/ },\n  ]\n  for (const { key, regex } of pairs) {\n    const match = regex.exec(comment)\n    const val = match?.[1]?.trim()\n    result[key] = (!val || val === 'null') ? '' : val\n  }\n  return result\n}\n\nconst config = parseHeader(currentScript)\nconst TX_COOKIE = config.tx_cookie\nconst WY_COOKIE = config.wy_cookie\nconst HAS_TX_COOKIE = !!TX_COOKIE\nconst HAS_WY_COOKIE = !!WY_COOKIE\n\n// ==================== 音质列表（参照ikun音源格式） ====================\n\nconst MUSIC_QUALITY = JSON.parse(HAS_TX_COOKIE && HAS_WY_COOKIE\n  ? '{\"tx\":[\"128k\",\"320k\",\"flac\",\"flac24bit\",\"hires\",\"atmos\",\"atmos_plus\",\"master\"],\"wy\":[\"128k\",\"320k\",\"flac\",\"flac24bit\",\"hires\",\"atmos\",\"master\"],\"kw\":[\"128k\",\"192k\",\"320k\",\"flac\",\"flac24bit\"],\"kg\":[\"128k\",\"320k\",\"flac\",\"hires\",\"atmos\",\"master\"],\"mg\":[\"128k\",\"320k\",\"flac\"]}'\n  : HAS_TX_COOKIE\n    ? '{\"tx\":[\"128k\",\"320k\",\"flac\",\"flac24bit\",\"hires\",\"atmos\",\"atmos_plus\",\"master\"],\"wy\":[\"128k\",\"320k\",\"flac\"],\"kw\":[\"128k\",\"192k\",\"320k\",\"flac\",\"flac24bit\"],\"kg\":[\"128k\",\"320k\",\"flac\",\"hires\",\"atmos\",\"master\"],\"mg\":[\"128k\",\"320k\",\"flac\"]}'\n    : HAS_WY_COOKIE\n      ? '{\"tx\":[\"128k\",\"320k\",\"flac\"],\"wy\":[\"128k\",\"320k\",\"flac\",\"flac24bit\",\"hires\",\"atmos\",\"master\"],\"kw\":[\"128k\",\"192k\",\"320k\",\"flac\",\"flac24bit\"],\"kg\":[\"128k\",\"320k\",\"flac\",\"hires\",\"atmos\",\"master\"],\"mg\":[\"128k\",\"320k\",\"flac\"]}'\n      : '{\"tx\":[\"128k\",\"320k\",\"flac\"],\"wy\":[\"128k\",\"320k\",\"flac\"],\"kw\":[\"128k\",\"192k\",\"320k\",\"flac\",\"flac24bit\"],\"kg\":[\"128k\",\"320k\",\"flac\",\"hires\",\"atmos\",\"master\"],\"mg\":[\"128k\",\"320k\",\"flac\"]}'\n)\n\nconst MUSIC_SOURCE = Object.keys(MUSIC_QUALITY)\n\n// ==================== 工具函数 ====================\n\nconst httpFetch = (url, options = { method: 'GET' }) => new Promise((resolve, reject) => {\n  request(url, options, (err, resp) => {\n    if (err) return reject(err)\n    let body = resp.body\n    if (typeof body === 'string') {\n      const trimmed = body.trim()\n      if (trimmed.startsWith('{') || trimmed.startsWith('[') || trimmed.startsWith('\"')) {\n        try { body = JSON.parse(trimmed) } catch (e) {}\n      }\n    }\n    resolve({ body, statusCode: resp.statusCode, headers: resp.headers || {} })\n  })\n})\n\nconst md5 = (str) => utils.crypto.md5(str)\n\nconst randomGuid = () => {\n  const hex = '0123456789abcdef'\n  let guid = ''\n  for (let i = 0; i < 32; i++) guid += hex[Math.floor(Math.random() * 16)]\n  return guid\n}\n\nconst aesEncrypt = (data, key, iv, mode) => {\n  if (!version) mode = mode.split('-').pop()\n  return utils.crypto.aesEncrypt(data, mode, key, iv)\n}\n\nconst buf2hex = (buffer) => {\n  return version\n    ? utils.buffer.bufToString(buffer, 'hex')\n    : [...new Uint8Array(buffer)].map(x => x.toString(16).padStart(2, '0')).join('')\n}\n\nconst wyEapi = (url, object) => {\n  const eapiKey = 'e82ckenh8dichen8'\n  const text = typeof object === 'object' ? JSON.stringify(object) : object\n  const digest = md5('nobody' + url + 'use' + text + 'md5forencrypt')\n  const data = url + '-36cd479b6b5-' + text + '-36cd479b6b5-' + digest\n  return { params: buf2hex(aesEncrypt(data, eapiKey, '', 'aes-128-ecb')).toUpperCase() }\n}\n\nconst objToForm = (obj) => Object.keys(obj).map(k => encodeURIComponent(k) + '=' + encodeURIComponent(obj[k])).join('&')\n\nconst extractUrl = (obj, paths) => {\n  for (const path of paths) {\n    let val = obj\n    for (const key of path) {\n      if (val == null) { val = undefined; break }\n      val = val[key]\n    }\n    if (Array.isArray(val)) val = val[0]\n    if (typeof val === 'string' && (val.startsWith('http://') || val.startsWith('https://'))) return val\n    if (typeof val === 'string' && val.startsWith('//')) return 'https:' + val\n  }\n  return ''\n}\n\nconst cleanUrl = (url) => {\n  if (!url) return ''\n  const s = String(url).replace(/\\\\?u0026/gi, '&').replace(/\\\\&/g, '&').replace(/\\$/g, '&')\n  const idx = s.indexOf('?')\n  return idx > 0 ? s.substring(0, idx) : s\n}\n\n// ==================== 通用音质转Level工具 ====================\n\nconst qualityToLevel = (quality) => {\n  const map = {\n    '128k': 'standard',\n    '192k': 'standard',\n    '320k': 'exhigh',\n    'flac': 'lossless',\n    'flac24bit': 'lossless',\n    'hires': 'lossless',\n    'atmos': 'lossless',\n    'atmos_plus': 'lossless',\n    'master': 'lossless',\n  }\n  return map[quality] || 'standard'\n}\n\n// ==================== SHA256 工具（用于 Hello World API 签名） ====================\n\nconst sha256 = (function() {\n  var HEX_CHARS = '0123456789abcdef'.split('');\n  function Sha256() {\n    this.blocks = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];\n    this.h0 = 0x6a09e667;\n    this.h1 = 0xbb67ae85;\n    this.h2 = 0x3c6ef372;\n    this.h3 = 0xa54ff53a;\n    this.h4 = 0x510e527f;\n    this.h5 = 0x9b05688c;\n    this.h6 = 0x1f83d9ab;\n    this.h7 = 0x5be0cd19;\n    this.block = this.start = this.bytes = this.hBytes = 0;\n    this.finalized = this.hashed = false;\n    this.first = true;\n  }\n  Sha256.prototype.update = function(message) {\n    if (this.finalized) return;\n    var notString = typeof message !== 'string';\n    var blocks = this.blocks;\n    for (var i = 0; i < message.length; i++) {\n      if (this.hashed) {\n        this.hashed = false;\n        blocks[0] = this.block;\n        blocks[16] = blocks[1] = blocks[2] = blocks[3] = blocks[4] = blocks[5] = blocks[6] = blocks[7] = blocks[8] = blocks[9] = blocks[10] = blocks[11] = blocks[12] = blocks[13] = blocks[14] = blocks[15] = 0;\n      }\n      var code = notString ? message[i] : message.charCodeAt(i);\n      blocks[this.start >> 2] |= code << (24 - (this.start % 4) * 8);\n      this.start++;\n      if (this.start === 64) {\n        this.block = blocks[16];\n        this.start = 0;\n        this.hash();\n        this.hashed = true;\n      }\n    }\n    this.bytes += message.length;\n    if (this.bytes > 4294967295) {\n      this.hBytes += this.bytes / 4294967296 << 0;\n      this.bytes = this.bytes % 4294967296;\n    }\n    return this;\n  };\n  Sha256.prototype.finalize = function() {\n    if (this.finalized) return;\n    this.finalized = true;\n    var blocks = this.blocks;\n    var i = this.start;\n    blocks[16] = this.block;\n    blocks[i >> 2] |= 0x80 << (24 - (i % 4) * 8);\n    this.block = blocks[16];\n    if (i >= 56) {\n      if (!this.hashed) this.hash();\n      blocks[0] = this.block;\n      blocks[16] = blocks[1] = blocks[2] = blocks[3] = blocks[4] = blocks[5] = blocks[6] = blocks[7] = blocks[8] = blocks[9] = blocks[10] = blocks[11] = blocks[12] = blocks[13] = blocks[14] = blocks[15] = 0;\n    }\n    blocks[14] = this.hBytes << 3 | this.bytes >>> 29;\n    blocks[15] = this.bytes << 3;\n    this.hash();\n  };\n  Sha256.prototype.hash = function() {\n    var K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];\n    var a = this.h0, b = this.h1, c = this.h2, d = this.h3, e = this.h4, f = this.h5, g = this.h6, h = this.h7, blocks = this.blocks;\n    for (var j = 0; j < 64; j++) {\n      if (j >= 16) {\n        var w0 = blocks[j - 15];\n        var w1 = blocks[j - 2];\n        var s0 = ((w0 >>> 7) | (w0 << 25)) ^ ((w0 >>> 18) | (w0 << 14)) ^ (w0 >>> 3);\n        var s1 = ((w1 >>> 17) | (w1 << 15)) ^ ((w1 >>> 19) | (w1 << 13)) ^ (w1 >>> 10);\n        blocks[j] = blocks[j - 16] + s0 + blocks[j - 7] + s1;\n      }\n      var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));\n      var ch = (e & f) ^ ((~e) & g);\n      var temp1 = h + S1 + ch + K[j] + (blocks[j] >>> 0);\n      var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));\n      var maj = (a & b) ^ (a & c) ^ (b & c);\n      var temp2 = S0 + maj;\n      h = g; g = f; f = e; e = (d + temp1) >>> 0; d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;\n    }\n    this.h0 = (this.h0 + a) >>> 0;\n    this.h1 = (this.h1 + b) >>> 0;\n    this.h2 = (this.h2 + c) >>> 0;\n    this.h3 = (this.h3 + d) >>> 0;\n    this.h4 = (this.h4 + e) >>> 0;\n    this.h5 = (this.h5 + f) >>> 0;\n    this.h6 = (this.h6 + g) >>> 0;\n    this.h7 = (this.h7 + h) >>> 0;\n  };\n  Sha256.prototype.hex = function() {\n    this.finalize();\n    var h0 = this.h0, h1 = this.h1, h2 = this.h2, h3 = this.h3, h4 = this.h4, h5 = this.h5, h6 = this.h6, h7 = this.h7;\n    return HEX_CHARS[(h0 >> 28) & 0x0F] + HEX_CHARS[(h0 >> 24) & 0x0F] + HEX_CHARS[(h0 >> 20) & 0x0F] + HEX_CHARS[(h0 >> 16) & 0x0F] + HEX_CHARS[(h0 >> 12) & 0x0F] + HEX_CHARS[(h0 >> 8) & 0x0F] + HEX_CHARS[(h0 >> 4) & 0x0F] + HEX_CHARS[h0 & 0x0F] + HEX_CHARS[(h1 >> 28) & 0x0F] + HEX_CHARS[(h1 >> 24) & 0x0F] + HEX_CHARS[(h1 >> 20) & 0x0F] + HEX_CHARS[(h1 >> 16) & 0x0F] + HEX_CHARS[(h1 >> 12) & 0x0F] + HEX_CHARS[(h1 >> 8) & 0x0F] + HEX_CHARS[(h1 >> 4) & 0x0F] + HEX_CHARS[h1 & 0x0F] + HEX_CHARS[(h2 >> 28) & 0x0F] + HEX_CHARS[(h2 >> 24) & 0x0F] + HEX_CHARS[(h2 >> 20) & 0x0F] + HEX_CHARS[(h2 >> 16) & 0x0F] + HEX_CHARS[(h2 >> 12) & 0x0F] + HEX_CHARS[(h2 >> 8) & 0x0F] + HEX_CHARS[(h2 >> 4) & 0x0F] + HEX_CHARS[h2 & 0x0F] + HEX_CHARS[(h3 >> 28) & 0x0F] + HEX_CHARS[(h3 >> 24) & 0x0F] + HEX_CHARS[(h3 >> 20) & 0x0F] + HEX_CHARS[(h3 >> 16) & 0x0F] + HEX_CHARS[(h3 >> 12) & 0x0F] + HEX_CHARS[(h3 >> 8) & 0x0F] + HEX_CHARS[(h3 >> 4) & 0x0F] + HEX_CHARS[h3 & 0x0F] + HEX_CHARS[(h4 >> 28) & 0x0F] + HEX_CHARS[(h4 >> 24) & 0x0F] + HEX_CHARS[(h4 >> 20) & 0x0F] + HEX_CHARS[(h4 >> 16) & 0x0F] + HEX_CHARS[(h4 >> 12) & 0x0F] + HEX_CHARS[(h4 >> 8) & 0x0F] + HEX_CHARS[(h4 >> 4) & 0x0F] + HEX_CHARS[h4 & 0x0F] + HEX_CHARS[(h5 >> 28) & 0x0F] + HEX_CHARS[(h5 >> 24) & 0x0F] + HEX_CHARS[(h5 >> 20) & 0x0F] + HEX_CHARS[(h5 >> 16) & 0x0F] + HEX_CHARS[(h5 >> 12) & 0x0F] + HEX_CHARS[(h5 >> 8) & 0x0F] + HEX_CHARS[(h5 >> 4) & 0x0F] + HEX_CHARS[h5 & 0x0F] + HEX_CHARS[(h6 >> 28) & 0x0F] + HEX_CHARS[(h6 >> 24) & 0x0F] + HEX_CHARS[(h6 >> 20) & 0x0F] + HEX_CHARS[(h6 >> 16) & 0x0F] + HEX_CHARS[(h6 >> 12) & 0x0F] + HEX_CHARS[(h6 >> 8) & 0x0F] + HEX_CHARS[(h6 >> 4) & 0x0F] + HEX_CHARS[h6 & 0x0F] + HEX_CHARS[(h7 >> 28) & 0x0F] + HEX_CHARS[(h7 >> 24) & 0x0F] + HEX_CHARS[(h7 >> 20) & 0x0F] + HEX_CHARS[(h7 >> 16) & 0x0F] + HEX_CHARS[(h7 >> 12) & 0x0F] + HEX_CHARS[(h7 >> 8) & 0x0F] + HEX_CHARS[(h7 >> 4) & 0x0F] + HEX_CHARS[h7 & 0x0F];\n  };\n  return function(message) {\n    return new Sha256().update(message).hex();\n  };\n})();\n\nconst HELLO_WORLD_API_KEY = 'lxmusic';\nconst HELLO_WORLD_SECRET_KEY = 'JaJ?a7Nwk_Fgj?2o:znAkst';\nconst HELLO_WORLD_SCRIPT_MD5 = '1888f9865338afe6d5534b35171c61a4';\nconst HELLO_WORLD_API_URL = 'https://88.lxmusic.xn--fiqs8s';\n\nconst helloWorldSign = (requestPath) => sha256(requestPath + HELLO_WORLD_SCRIPT_MD5 + HELLO_WORLD_SECRET_KEY);\n\nconst HYW_API_BASE = 'http://103.79.184.97';\nconst HYW_CARD_KEY = 'MOLAN-BAIJI';\n\n// ==================== QQ 音乐音质文件映射 ====================\n\nconst TX_FILE_CONFIG = {\n  '128k': { s: 'M500', e: '.mp3', br: '128k' },\n  '320k': { s: 'M800', e: '.mp3', br: '320k' },\n  flac: { s: 'F000', e: '.flac', br: 'flac' },\n  flac24bit: { s: 'AI00', e: '.flac', br: 'flac24bit' },\n  hires: { s: 'AI00', e: '.flac', br: 'hires' },\n  atmos: { s: 'AI00', e: '.flac', br: 'atmos' },\n  atmos_plus: { s: 'AI00', e: '.flac', br: 'atmos' },\n  master: { s: 'AI00', e: '.flac', br: 'master' },\n}\n\n// ==================== 网易云音质映射 ====================\n\nconst WY_LEVEL_MAP = {\n  '128k': 'standard',\n  '320k': 'exhigh',\n  flac: 'lossless',\n  flac24bit: 'hires',\n  hires: 'hires',\n  atmos: 'sky',\n  master: 'jymaster',\n}\n\nconst WY_BR_MAP = {\n  '128k': 128000,\n  '320k': 320000,\n  flac: 999000,\n  flac24bit: 999000,\n  hires: 999001,\n  atmos: 999002,\n  master: 999003,\n}\n\n// ==================== 酷我音质Level映射（笒鬼鬼等专用） ====================\n\nconst KW_LEVEL_MAP = {\n  '128k': '128k',\n  '192k': '128k',\n  '320k': '320k',\n  flac: 'lossless',\n  flac24bit: 'lossless',\n}\n\n// ==================== 酷狗音质Level映射（长青SVIP音源二改版专用） ====================\n\nconst KG_LEVEL_MAP = {\n  '128k': 'standard',\n  '192k': 'standard',\n  '320k': 'exhigh',\n  flac: 'lossless',\n  flac24bit: 'hires',\n  hires: 'hires',\n  atmos: 'atmos',\n  atmos_plus: 'atmos',\n  master: 'clear',\n}\n\n// ==================== 酷我流媒体音质Level映射（175.27.166.236:8928 专用） ====================\n\nconst KW_STREAM_LEVEL_MAP = {\n  '128k': '128k',\n  '192k': '128k',\n  '320k': '320k',\n  flac: 'flac',\n  flac24bit: 'flac',\n  hires: 'hires',\n  atmos: 'atmos',\n  atmos_plus: 'atmos_plus',\n  master: 'master',\n}\n\n// ==================== Fish API 签名工具 ====================\n\nconst FISH_DOMAIN = 'music.gdstudio.xyz'\nconst FISH_VERSION = '20260510'\n\nconst fishSign = async (secret) => {\n  const timeRes = await httpFetch('https://' + FISH_DOMAIN + '/time', { method: 'GET', timeout: 10000 })\n  const timeStr = String(Number(timeRes.body) || Date.now()).slice(0, 9)\n  const signInput = FISH_DOMAIN + '|' + FISH_VERSION + '|' + timeStr + '|' + secret\n  return md5(signInput).slice(-8).toUpperCase()\n}\n\nconst fishPost = async (params, secret) => {\n  const sign = await fishSign(secret)\n  params.s = sign\n  const body = objToForm(params)\n  const res = await httpFetch('https://' + FISH_DOMAIN + '/api.php', {\n    method: 'POST',\n    timeout: 15000,\n    headers: {\n      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',\n      Origin: 'https://' + FISH_DOMAIN,\n      Referer: 'https://' + FISH_DOMAIN + '/',\n      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',\n      'X-Requested-With': 'XMLHttpRequest',\n    },\n    body: body,\n  })\n  return res.body\n}\n\n// ==================== 新增后端函数（取自星澜聚合音源 v3.1.1.1） ====================\n\n// -------- QQ越权（3重策略） --------\nconst getQQExploit = async (songId, quality, musicInfo) => {\n  const songmid = songId || musicInfo?.songmid || musicInfo?.id\n  if (!songmid) throw new Error('QQ越权: 缺少 songmid')\n  const mediaMid = musicInfo?.mediaMid || musicInfo?.strMediaMid || musicInfo?.media_mid || ''\n  const prefixMap = { '128k':'M500','192k':'M800','320k':'M800','flac':'F000','flac24bit':'RS01','hires':'RS01','atmos':'atmosphere','atmos_plus':'atmosphere','master':'AIM00' }\n  const prefix = prefixMap[quality] || 'M800'\n  const extMap = { 'M500':'mp3','M800':'mp3','F000':'flac','RS01':'flac','AIM00':'mflac','atmosphere':'flac' }\n  const ext = extMap[prefix] || 'mp3'\n  const midForFile = mediaMid || songmid\n  const qqKey = '1984LZXvCR'\n  const qqUin = '1234567890'\n  const pgv_pvid = Math.floor(Math.random() * 10000000000).toString()\n  const qqCookie = `qm_keyst=${qqKey}; uin=o${qqUin}; pgv_pvid=${pgv_pvid}; qqmusic_key=${qqKey}; qqmusic_uin=o${qqUin}; psrf_qqaccess_token=${qqKey}; ts_uid=${pgv_pvid}; psi=${pgv_pvid}`\n\n  // 策略A: ut.y.qq.com GetEVkey\n  const filename = `${prefix}${midForFile}.${ext}`\n  const bodyA = {\n    comm: { ct: 19, cv: 0, guid: pgv_pvid, tmeAppID: 'qqmusic', qq: qqUin },\n    hot: { method: 'CgiGetHotVkey', module: 'music.vkey.GetEVkey', param: { filename: [filename], songmid: [songmid] } },\n    ekey: { method: 'GetEkey', module: 'music.vkey.GetEVkey', param: { finfo: [{ filename, mid: midForFile || '0' }] } }\n  }\n  try {\n    const resp = await httpFetch('https://ut.y.qq.com/cgi-bin/musicu.fcg', {\n      method: 'POST', timeout: 8000,\n      headers: { 'Content-Type': 'application/json', 'Referer': 'https://y.qq.com/', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', 'Cookie': qqCookie },\n      body: JSON.stringify(bodyA)\n    })\n    const d = resp.body\n    if (d?.hot?.data?.urls?.[0]?.purl) {\n      return 'https://dl.stream.qqmusic.qq.com/' + d.hot.data.urls[0].purl\n    }\n  } catch (e) {}\n\n  // 策略B: u.y.qq.com platform=23\n  const variants = [\n    { name: '双songmid', filename: `${prefix}${songmid}${songmid}.${ext}`, uin: qqUin, loginflag: 1 },\n    { name: '单songmid', filename: `${prefix}${songmid}.${ext}`, uin: qqUin, loginflag: 1 },\n    { name: '双空uin', filename: `${prefix}${songmid}${songmid}.${ext}`, uin: '', loginflag: 1 },\n    { name: '单空uin', filename: `${prefix}${songmid}.${ext}`, uin: '', loginflag: 1 }\n  ]\n  for (const v of variants) {\n    try {\n      const param = { filename: [v.filename], songmid: [songmid], songtype: [0], uin: v.uin, loginflag: v.loginflag, platform: '23', firstlogin: 1, newver: 1, nohash: 0, cms: 0 }\n      const apiData = JSON.stringify({\n        comm: { uin: v.uin ? parseInt(v.uin) : 0, format: 'json', ct: 23, cv: 0, ...(v.uin ? { qq: v.uin } : {}) },\n        req_0: { module: 'vkey.GetVkeyServer', method: 'CgiGetVkey', param }\n      })\n      const url = `https://u.y.qq.com/cgi-bin/musicu.fcg?format=json&data=${encodeURIComponent(apiData)}`\n      const resp = await httpFetch(url, {\n        method: 'GET', timeout: 8000,\n        headers: { 'Referer': 'https://y.qq.com/', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', 'Cookie': qqCookie }\n      })\n      const d = resp.body\n      if (d?.code === 0 && d?.req_0?.data?.midurlinfo?.[0]?.purl) {\n        const sip = d.req_0.data.sip?.[0] || 'https://dl.stream.qqmusic.qq.com/'\n        return sip + d.req_0.data.midurlinfo[0].purl\n      }\n    } catch (e) {}\n  }\n\n  // 策略C: ut+key 增强\n  try {\n    const bodyC = {\n      comm: { ct: 19, cv: 0, guid: pgv_pvid, tmeAppID: 'qqmusic', qq: qqUin },\n      hot: { method: 'CgiGetHotVkey', module: 'music.vkey.GetEVkey', param: { filename: [filename], songmid: [songmid] } }\n    }\n    const resp = await httpFetch('https://ut.y.qq.com/cgi-bin/musicu.fcg', {\n      method: 'POST', timeout: 8000,\n      headers: { 'Content-Type': 'application/json', 'Referer': 'https://y.qq.com/', 'User-Agent': 'Mozilla/5.0 QQMusic/2201', 'Cookie': qqCookie },\n      body: JSON.stringify(bodyC)\n    })\n    const d = resp.body\n    if (d?.hot?.data?.urls?.[0]?.purl) {\n      return 'https://dl.stream.qqmusic.qq.com/' + d.hot.data.urls[0].purl\n    }\n  } catch (e) {}\n\n  throw new Error('QQ越权全部失败')\n}\n\n// -------- ygking QQ（全音质） --------\nconst getYgkingTx = async (songId, quality, musicInfo) => {\n  const mid = musicInfo?.songmid || musicInfo?.strMediaMid || musicInfo?.mediaMid || songId\n  if (!mid) throw new Error('ygking: 缺少 mid')\n  const qMap = { '128k':'128','192k':'320','320k':'320','flac':'flac','flac24bit':'hires','hires':'hires','master':'master','atmos':'master','atmos_plus':'master' }\n  const q = qMap[quality] || '320'\n  const url = `https://api.ygking.cn/api/song/url?mid=${encodeURIComponent(mid)}&quality=${q}`\n  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })\n  const d = resp.body\n  if (d?.code === 0 && d?.data?.[mid]) {\n    return d.data[mid]\n  }\n  throw new Error('ygking 失败')\n}\n\n// -------- 残像 WY（母带） --------\nconst getCanxiang = async (songId, quality, musicInfo) => {\n  const id = musicInfo?.songId || musicInfo?.id || songId\n  const name = musicInfo?.songName || musicInfo?.name || ''\n  const singer = musicInfo?.singer || ''\n  const qMap = { '128k':'128k','192k':'320k','320k':'320k','flac':'flac','flac24bit':'hires','hires':'hires','master':'jymaster','atmos':'jymaster','atmos_plus':'jymaster' }\n  const type = qMap[quality] || '320k'\n  const token = 'canxiang_token_2026'\n  let params = { token, type }\n  if (id) params.id = String(id)\n  else if (name) { params.msg = name + (singer ? ' ' + singer : ''); params.n = 1 }\n  else throw new Error('残像: 缺少 id 或歌名')\n  const query = Object.keys(params).map(k => k + '=' + encodeURIComponent(params[k])).join('&')\n  const url = `https://api.canxiang.cn/api/wyymusic?${query}`\n  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })\n  const d = resp.body\n  if (d?.code === 200 && d?.data?.url) {\n    return d.data.url\n  }\n  throw new Error('残像 失败')\n}\n\n// -------- 星海聚合（通用） --------\nconst getXinghai = async (platform, songId, quality, musicInfo) => {\n  const sourceMap = { kw: 'kw', kg: 'kg', mg: 'migu' }\n  const source = sourceMap[platform]\n  if (!source) throw new Error('星海聚合: 不支持平台 ' + platform)\n  const id = platform === 'kg' ? (musicInfo?.hash || songId) : (musicInfo?.songmid || musicInfo?.rid || songId)\n  if (!id) throw new Error('星海聚合: 缺少 id')\n  const name = musicInfo?.name || musicInfo?.songName || ''\n  const singer = musicInfo?.singer || ''\n  const qMap = { '128k':'128kmp3','192k':'320kmp3','320k':'320kmp3','flac':'flac','flac24bit':'hires','hires':'hires','master':'flac','atmos':'flac','atmos_plus':'flac' }\n  const qualityParam = qMap[quality] || '320kmp3'\n  const url = `https://api.xinghai.com/lx/api/?source=${source}&name=${encodeURIComponent(name + ' ' + singer)}&songmid=${encodeURIComponent(id)}&quality=${qualityParam}`\n  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })\n  const d = resp.body\n  if (d?.code === 200 && d?.url) return d.url\n  throw new Error('星海聚合 失败')\n}\nconst getXinghaiKw = (songId, quality, musicInfo) => getXinghai('kw', songId, quality, musicInfo)\nconst getXinghaiKg = (songId, quality, musicInfo) => getXinghai('kg', songId, quality, musicInfo)\nconst getXinghaiMg = (songId, quality, musicInfo) => getXinghai('mg', songId, quality, musicInfo)\n\n// -------- yunmge 酷我 --------\nconst getYunmgeKw = async (songId, quality, musicInfo) => {\n  const id = musicInfo?.rid || musicInfo?.songmid || songId\n  if (!id) throw new Error('yunmge: 缺少 id')\n  const brMap = { '128k':128, '192k':192, '320k':320, 'flac':2000, 'flac24bit':2000, 'hires':4000, 'master':4000 }\n  const wantBr = brMap[quality] || 320\n  const url = `https://api.yunmge.com/kuwo?key=yunmge_key&token=yunmge_token&id=${encodeURIComponent(id)}`\n  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })\n  const d = resp.body\n  if (d?.code === 200 && d?.data?.all_bitrates) {\n    const list = d.data.all_bitrates\n    const brOrder = [4000, 2000, 320, 192, 128]\n    for (const br of brOrder) {\n      if (br < wantBr) continue\n      const item = list.find(b => b.bitrate === br || String(b.bitrate) === String(br))\n      if (item && item.play_url) return item.play_url\n    }\n    const fallback = list.find(b => b.play_url)\n    if (fallback) return fallback.play_url\n  }\n  throw new Error('yunmge 失败')\n}\n\n// -------- 念心酷狗 --------\nconst getNianxinKg = async (songId, quality, musicInfo) => {\n  const hash = musicInfo?.hash || musicInfo?.songmid || songId\n  if (!hash) throw new Error('念心: 缺少 hash')\n  const levelMap = { '128k':'128kmp3','192k':'320kmp3','320k':'320kmp3','flac':'2000kflac','flac24bit':'4000kflac','hires':'hires','master':'4000kflac','atmos':'4000kflac','atmos_plus':'4000kflac' }\n  const level = levelMap[quality] || '320kmp3'\n  const url = `https://mcp.nianxinxz.com/kgqq/kg.php?id=${encodeURIComponent(hash)}&level=${level}&type=mp3`\n  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })\n  const d = resp.body\n  if (d?.code === 200 && d?.url) return d.url\n  if (typeof d === 'string' && d.startsWith('http')) return d\n  throw new Error('念心 失败')\n}\n\n// ==================== QQ音乐 后端接口列表（按优先级排列） ====================\n\nconst TX_BACKENDS = [\n\n  // === 后端1: QQ官方接口（带Cookie可解锁VIP） ===\n  {\n    name: 'QQ官方',\n    fetch: async (songmid, quality) => {\n      const fileInfo = TX_FILE_CONFIG[quality]\n      if (!fileInfo) throw new Error('不支持的音质')\n      const guid = randomGuid()\n      const file = fileInfo.s + songmid + fileInfo.e\n      const reqData = {\n        req_0: {\n          module: 'vkey.GetVkeyServer',\n          method: 'CgiGetVkey',\n          param: { filename: [file], guid, songmid: [songmid], songtype: [0], uin: '0', loginflag: HAS_TX_COOKIE ? 1 : 0, platform: '20' },\n        },\n        loginUin: '0',\n        comm: { uin: '0', format: 'json', ct: 24, cv: 0 },\n      }\n      const headers = { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0', Referer: 'https://y.qq.com/' }\n      if (HAS_TX_COOKIE) headers.Cookie = TX_COOKIE\n      const res = await httpFetch('https://u.y.qq.com/cgi-bin/musicu.fcg', { method: 'POST', headers, body: JSON.stringify(reqData) })\n      const d = res.body\n      if (d && d.req_0 && d.req_0.data && d.req_0.data.midurlinfo && d.req_0.data.midurlinfo[0] && d.req_0.data.midurlinfo[0].purl) {\n        const sip = d.req_0.data.sip || ['https://isure.stream.qqmusic.qq.com/']\n        return sip[Math.floor(Math.random() * sip.length)] + d.req_0.data.midurlinfo[0].purl\n      }\n      throw new Error('QQ官方: 无数据')\n    },\n  },\n\n  // === 后端2: 星海音乐源主后端（yy.zddyr.top） ===\n  {\n    name: '星海主后端',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://yy.zddyr.top/lx/api/?source=qq&songmid=' + songmid + '&quality=' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      throw new Error('星海主后端: ' + (d?.msg || '无数据'))\n    },\n  },\n\n  // === 后端3: 星海音乐源备用后端（zrcdy） ===\n  {\n    name: '星海备后端',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://zrcdy.dpdns.org/lx/api/api.php?source=qq&songmid=' + songmid + '&quality=' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      throw new Error('星海备后端: ' + (d?.msg || '无数据'))\n    },\n  },\n\n  // === 后端4: 溯音API（oiapi.net） ===\n  {\n    name: '溯音QQ',\n    fetch: async (songmid, quality) => {\n      const brMap = { '128k': '7', '320k': '5', flac: '4', flac24bit: '1', hires: '1', atmos: '1', master: '1' }\n      const br = brMap[quality] || '7'\n      const res = await httpFetch('https://oiapi.net/api/QQ_Music?key=oiapi-ef6133b7-ac2f-dc7d-878c-d3e207a82575&type=json&br=' + br + '&n=1&mid=' + songmid, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['data', 'music'], ['data', 'url'], ['url']])\n      if (url) return url\n      throw new Error('溯音QQ: 无数据')\n    },\n  },\n\n  // === 后端5: xcvts API（fish源主用） ===\n  {\n    name: 'xcvts',\n    fetch: async (songmid, quality) => {\n      const apiKeys = ['78993344b9bf1105655599009cdba3d2', 'ce778eb0d1858edfb4b2071a115f1edf']\n      const qualityMap = { '128k': 'standard', '320k': 'exhigh', flac: 'lossless', flac24bit: 'hires' }\n      const q = qualityMap[quality] || 'standard'\n      const errors = []\n      for (const key of apiKeys) {\n        try {\n          const res = await httpFetch('https://api.xcvts.cn/api/music/qq?apiKey=' + key + '&mid=' + songmid + '&type=' + q, {\n            method: 'GET', timeout: 10000,\n            headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n          })\n          const d = res.body\n          const url = extractUrl(d, [['data', 'music'], ['data', 'url'], ['url']])\n          if (url) return url\n        } catch (e) { errors.push(e.message) }\n      }\n      throw new Error('xcvts: ' + errors.join(' | '))\n    },\n  },\n\n  // === 后端6: vkeys API ===\n  {\n    name: 'vkeys',\n    fetch: async (songmid, quality) => {\n      const qualityMap = { '128k': '8', '320k': '9', flac: '10', flac24bit: '16', hires: '14', atmos: '13', atmos_plus: '12', master: '11' }\n      const q = qualityMap[quality]\n      if (!q) throw new Error('vkeys 不支持的音质')\n      const res = await httpFetch('https://api.vkeys.cn/v2/music/tencent/geturl?mid=' + songmid + '&quality=' + q, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.data && d.data.url) return d.data.url\n      if (d && d.url) return d.url\n      throw new Error('vkeys: 无数据')\n    },\n  },\n\n  // === 后端7: vkeys 旧版API ===\n  {\n    name: 'vkeys旧版',\n    fetch: async (songmid, quality) => {\n      const qualityMap = { '128k': '8', '320k': '9', flac: '10', flac24bit: '16', hires: '14', atmos: '13', atmos_plus: '12', master: '11' }\n      const q = qualityMap[quality]\n      if (!q) throw new Error('vkeys旧版 不支持的音质')\n      const res = await httpFetch('https://api.vkeys.cn/music/tencent/song/link?mid=' + songmid + '&quality=' + q, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['data', 'url'], ['url']])\n      if (url) return url\n      throw new Error('vkeys旧版: 无数据')\n    },\n  },\n\n  // === 后端8: 柳云API（liuyunidc） ===\n  {\n    name: '柳云API',\n    fetch: async (songmid, quality) => {\n      const qualityMap = { '128k': '128k', '320k': '320k', flac: 'flac', flac24bit: 'master', hires: 'atmos', atmos: 'atmos', atmos_plus: 'atmos', master: 'master' }\n      const q = qualityMap[quality] || '128k'\n      // 先获取card密钥\n      let card = ''\n      try {\n        const cardRes = await httpFetch('https://github.com/CharlesPikachu/musicdl/releases/download/keys/baimusic.txt', { method: 'GET', timeout: 5000 })\n        card = String(cardRes.body || '').trim()\n      } catch (e) {}\n      const res = await httpFetch('https://api.liuyunidc.cn/baimusic/musicurl.php?source=tx&musicId=' + songmid + '&quality=' + q + (card ? '&card=' + encodeURIComponent(card) : ''), {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', Referer: 'http://api.liuyunidc.cn/baimusic/' },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['url'], ['data', 'url']])\n      if (url) return url\n      throw new Error('柳云API: 无数据')\n    },\n  },\n\n  // === 后端9: 317ak API ===\n  {\n    name: '317ak',\n    fetch: async (songmid, quality) => {\n      const brMap = { '128k': '5', '320k': '6', flac: '8', flac24bit: '7', hires: '9', atmos: '10', atmos_plus: '10', master: '10' }\n      const br = brMap[quality] || '5'\n      const res = await httpFetch('https://api.317ak.cn/api/yinyue/qqyinyue?ckey=ZK76QJCIH5PPICJOOXUH&i=' + songmid + '&br=' + br + '&type=json&lrc=1', {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['url'], ['data', 'url']])\n      if (url) return url\n      throw new Error('317ak: 无数据')\n    },\n  },\n\n  // === 后端10: nki.pw API（flac用） ===\n  {\n    name: 'nki',\n    fetch: async (songmid, quality) => {\n      if (quality !== 'flac') throw new Error('nki仅支持flac')\n      const apiKeys = ['28fece925439b052792a97989c870ced3803a71c6b534f71e5a5338b2d31ef8', 'c4c4f5fc36bad4cacb98839e14fea40277b35ea2eb1babdad7bbde128400f3b1']\n      const errors = []\n      for (const key of apiKeys) {\n        try {\n          const res = await httpFetch('https://api.nki.pw/API/music_open_api.php?mid=' + songmid + '&apikey=' + key, {\n            method: 'GET', timeout: 10000,\n            headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n          })\n          const d = res.body\n          const url = extractUrl(d, [['song_play_url_sq'], ['song_play_url_pq'], ['song_play_url_hq'], ['song_play_url'], ['song_play_url_standard']])\n          if (url) return url\n        } catch (e) { errors.push(e.message) }\n      }\n      throw new Error('nki: ' + errors.join(' | '))\n    },\n  },\n\n  // === 后端11: tang.api.s01s.cn（flac用） ===\n  {\n    name: 'tang',\n    fetch: async (songmid, quality) => {\n      if (quality !== 'flac') throw new Error('tang仅支持flac')\n      const res = await httpFetch('https://tang.api.s01s.cn/music_open_api.php?mid=' + songmid, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['song_play_url_sq'], ['song_play_url_pq'], ['song_play_url_hq'], ['song_play_url'], ['song_play_url_standard']])\n      if (url) return url\n      throw new Error('tang: 无数据')\n    },\n  },\n\n  // === 后端12: 玉宁熙API ===\n  {\n    name: '玉宁熙',\n    fetch: async (songmid, quality) => {\n      const qualityMap = { '128k': '标准', '320k': 'HQ', flac: 'SQ', flac24bit: '母带', hires: '母带', atmos: '母带', master: '母带' }\n      const q = qualityMap[quality] || '标准'\n      const res = await httpFetch('https://api-v2.yuafeng.cn/API/qqmusic.php?type=' + encodeURIComponent(q) + '&mid=' + songmid + '&apikey=3ff23523e47465224a3f48579acf41f241540ce04b6cc0b94164f37a5b6299d5', {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.data && d.data.music) return d.data.music\n      throw new Error('玉宁熙: 无数据')\n    },\n  },\n\n  // === 后端13: 收集の聚合接口（cyapi） ===\n  {\n    name: '收集聚合',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://cyapi.top/API/qq_music.php?apikey=1ffdf5733f5d538760e63d7e46ba17438d9f7b9dfc18c51be1109386fd74c3a1&type=json&mid=' + songmid, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.url) return d.url\n      throw new Error('收集聚合: 无数据')\n    },\n  },\n\n  // === 后端14: 88.lxmusic（独家音源v3/v4） ===\n  {\n    name: 'lxmusic88',\n    fetch: async (songmid, quality) => {\n      try {\n        const res = await httpFetch('https://88.lxmusic.xn--fiqs8s/lxmusicv4/url/tx/' + songmid + '/' + quality, {\n          method: 'GET', timeout: 8000,\n          headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'x-request-key': 'lxmusic' },\n        })\n        const d = res.body\n        if (d && (d.code === 0 || d.code === 200) && d.data) return d.data\n        if (d && d.url) return d.url\n      } catch (e) {}\n      // 降级到v3\n      const res = await httpFetch('https://88.lxmusic.xn--fiqs8s/lxmusicv3/url/tx/' + songmid + '/' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.data) return d.data\n      throw new Error('lxmusic88: 无数据')\n    },\n  },\n\n  // === 后端15: 长青SVIP 海棠直链 ===\n  {\n    name: '长青直链',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('http://175.27.166.236/kgqq1/qq.php?type=mp3&id=' + songmid + '&level=' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d\n      if (d && d.url) return d.url\n      throw new Error('长青直链: 无数据')\n    },\n  },\n\n  // === 后端16: nxinxz 念心直链 ===\n  {\n    name: '念心直链',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://music.nxinxz.com/kgqq/tx.php?id=' + songmid + '&level=' + quality + '&type=mp3', {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d\n      if (d && d.url) return d.url\n      throw new Error('念心直链: 无数据')\n    },\n  },\n\n  // === 后端17: 妖狐API ===\n  {\n    name: '妖狐',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://api.yaohud.cn/api/music/qq_plus?id=' + songmid + '&level=' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['url'], ['data', 'url']])\n      if (url) return url\n      throw new Error('妖狐: 无数据')\n    },\n  },\n\n  // === 后端18: GD Studio API ===\n  {\n    name: 'GDStudio',\n    fetch: async (songmid, quality) => {\n      const brMap = { '128k': '128', '320k': '320', flac: '740', flac24bit: '999', hires: '999' }\n      const br = brMap[quality] || '128'\n      const res = await httpFetch('https://music-api.gdstudio.xyz/api.php?types=url&source=qq&id=' + songmid + '&br=' + br, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.url) return d.url\n      throw new Error('GDStudio: 无数据')\n    },\n  },\n\n  // === 后端19: ChKsZ 聚合API ===\n  {\n    name: 'ChKsZ',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://api.chksz.top/api', {\n        method: 'POST', timeout: 8000,\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\n        body: JSON.stringify({ source: 'qq', songmid, quality }),\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\n      throw new Error('ChKsZ: ' + (d?.msg || '无数据'))\n    },\n  },\n\n  // === 后端20: Huibq API ===\n  {\n    name: 'Huibq',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://lxmusicapi.onrender.com/url/tx/' + songmid + '/' + quality, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Request-Key': 'share-v3' },\n      })\n      const d = res.body\n      if (d && d.code === 0) {\n        if (d.url) return d.url\n        if (d.data && d.data.url) return d.data.url\n      }\n      throw new Error('Huibq: 无数据')\n    },\n  },\n\n  // === 后端21: 聚合API（lerd.dpdns.org） ===\n  {\n    name: '聚合API',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://api.music.lerd.dpdns.org/tx', {\n        method: 'POST', timeout: 10000,\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\n        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\n      throw new Error('聚合API: 无数据')\n    },\n  },\n\n  // === 后端22: Fish API（gdstudio POST） ===\n  {\n    name: 'FishAPI',\n    fetch: async (songmid, quality) => {\n      const brMap = { '128k': 128, '320k': 320, flac: 740, flac24bit: 999 }\n      const br = brMap[quality]\n      if (!br) throw new Error('FishAPI 不支持的音质')\n      const result = await fishPost({ types: 'url', id: songmid, source: 'qq', br: br }, encodeURIComponent(songmid))\n      const url = result && result.url ? cleanUrl(String(result.url)) : ''\n      if (url.startsWith('http')) return url\n      throw new Error('FishAPI: 无数据')\n    },\n  },\n\n  // === 后端23: 汽水VIP API ===\n  {\n    name: '汽水VIP',\n    fetch: async (songmid, quality) => {\n      const levelMap = { '128k': 'standard', '320k': 'exhigh', flac: 'lossless', flac24bit: 'hires' }\n      const level = levelMap[quality] || 'standard'\n      const res = await httpFetch('https://api.vsaa.cn/api/music.qishui.vip?act=song&id=' + songmid + '&quality=' + level, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['data', 'data', 0, 'url'], ['data', 'data', 'url'], ['data', 'url'], ['url']])\n      if (url) return url\n      throw new Error('汽水VIP: 无数据')\n    },\n  },\n\n  // === 后端24: HYWmusic API（白姬专用，103.79.184.97） ===\n  {\n    name: 'HYWmusic',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=tx&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },\n      })\n      const d = res.body\n      if (d && d.code === 200) {\n        if (d.url) return d.url\n        if (d.data && d.data.url) return d.data.url\n      }\n      throw new Error('HYWmusic: 无数据')\n    },\n  },\n\n  // === 后端xx: QQ越权（3重策略，取自星澜） ===\n  { name: 'QQ越权', fetch: getQQExploit },\n\n  // === 后端xx: ygking QQ（全音质，取自星澜） ===\n  { name: 'ygking QQ', fetch: getYgkingTx },\n]\n\n// ==================== 网易云音乐 后端接口列表（按优先级排列） ====================\n\nconst WY_BACKENDS = [\n\n  // === 前端1: ikun音源API（c.wwwweb.top，取自ikun音源v26） ===\n  { name: 'ikun网易云', fetch: async (songmid, quality, musicInfo) => {\n      const songId = musicInfo?.hash ?? songmid\n      const res = await httpFetch('https://c.wwwweb.top/music/url', {\n        method: 'POST', timeout: 10000,\n        headers: {\n          'Content-Type': 'application/json',\n          'User-Agent': 'lx-music-request/2.9.0',\n          'X-Api-Key': '',\n        },\n        body: { source: 'wy', musicId: songId, quality: quality },\n        follow_max: 5,\n      })\n      const d = res.body\n      if (!d || isNaN(Number(d.code))) throw new Error('ikun网易云: 未知错误')\n      if (d.code === 200 && d.url) return d.url\n      if (d.code === 403) throw new Error('ikun网易云: 鉴权失败')\n      if (d.code === 429) throw new Error('ikun网易云: 请求过速')\n      throw new Error('ikun网易云: ' + (d.message || '获取URL失败'))\n    },\n  },\n\n  // === 后端1: 网易云eapi官方接口（带Cookie可解锁VIP） ===\n  {\n    name: '网易云官方',\n    fetch: async (songmid, quality) => {\n      const level = WY_LEVEL_MAP[quality] || 'standard'\n      const targetUrl = 'https://interface3.music.163.com/eapi/song/enhance/player/url/v1'\n      const eapiUrl = '/api/song/enhance/player/url/v1'\n      const payload = { ids: [Number(songmid)], level, encodeType: 'flac', immerseType: 'c51' }\n      const encrypted = wyEapi(eapiUrl, payload)\n      let cookieValue = 'os=pc; appver=; osver=; deviceId=pyncm!'\n      if (HAS_WY_COOKIE) cookieValue = WY_COOKIE + '; ' + cookieValue\n      const res = await httpFetch(targetUrl, {\n        method: 'POST', timeout: 10000,\n        headers: {\n          'Content-Type': 'application/x-www-form-urlencoded',\n          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Safari/537.36 Chrome/91.0.4472.164 NeteaseMusicDesktop/2.10.2.200154',\n          Referer: 'https://music.163.com/',\n          Cookie: cookieValue,\n        },\n        form: encrypted,\n      })\n      const d = res.body\n      if (d && d.data && d.data[0] && d.data[0].url && !d.data[0].freeTrialInfo) return d.data[0].url\n      if (d && d.data && d.data[0] && d.data[0].freeTrialInfo) throw new Error('VIP歌曲仅试听（配置Cookie后可用完整版）')\n      throw new Error('网易云官方: 无数据')\n    },\n  },\n\n  // === 后端2: 星海音乐源VIP接口（ChKsZ） ===\n  {\n    name: 'ChKsZ-VIP',\n    fetch: async (songmid, quality) => {\n      const level = WY_LEVEL_MAP[quality] || 'standard'\n      const res = await httpFetch('https://api.chksz.top/api/163_music?id=' + songmid + '&level=' + level, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', Referer: 'https://cp.chksz.top/' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\n      throw new Error('ChKsZ-VIP: ' + (d?.msg || '无数据'))\n    },\n  },\n\n  // === 后端3: 笒鬼鬼API（cenguigui） ===\n  {\n    name: '笒鬼鬼',\n    fetch: async (songmid, quality) => {\n      const level = WY_LEVEL_MAP[quality] || 'standard'\n      const res = await httpFetch('https://api.cenguigui.cn/api/netease/music_v1.php?id=' + songmid + '&type=json&level=' + level, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.data && d.data.url) return d.data.url\n      if (d && d.url) return d.url\n      throw new Error('笒鬼鬼: 无数据')\n    },\n  },\n\n  // === 后端4: 溯音API（oiapi） ===\n  {\n    name: '溯音163',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://oiapi.net/api/Music_163?id=' + songmid + '&type=json', {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.url) return d.url\n      if (d && d.data && d.data[0] && d.data[0].url) return d.data[0].url\n      if (d && d.data && d.data.url) return d.data.url\n      throw new Error('溯音163: 无数据')\n    },\n  },\n\n  // === 后端5: wyapi.toubiec.cn（洛雪音乐源用） ===\n  {\n    name: 'toubiec',\n    fetch: async (songmid, quality) => {\n      const level = WY_LEVEL_MAP[quality] || 'standard'\n      const res = await httpFetch('https://wyapi.toubiec.cn/api/music/url', {\n        method: 'POST', timeout: 10000,\n        headers: {\n          'Content-Type': 'application/json',\n          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',\n          Origin: 'https://wyapi.toubiec.cn',\n          Referer: 'https://wyapi.toubiec.cn/',\n        },\n        body: JSON.stringify({ id: songmid, level }),\n      })\n      const d = res.body\n      if (d && d.data && d.data[0] && d.data[0].url) return d.data[0].url\n      if (d && d.url) return d.url\n      throw new Error('toubiec: 无数据')\n    },\n  },\n\n  // === 后端6: GD Studio API ===\n  {\n    name: 'GDStudio',\n    fetch: async (songmid, quality) => {\n      const brMap = { '128k': '128', '320k': '320', flac: '740', flac24bit: '999', hires: '999' }\n      const br = brMap[quality] || '128'\n      const res = await httpFetch('https://music-api.gdstudio.xyz/api.php?use_xbridge3=true&loader_name=forest&need_sec_link=1&sec_link_scene=im&theme=light&types=url&source=netease&id=' + songmid + '&br=' + br, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.url) return d.url\n      throw new Error('GDStudio: 无数据')\n    },\n  },\n\n  // === 后端7: 星海音乐源主后端（yy.zddyr.top） ===\n  {\n    name: '星海主后端',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://yy.zddyr.top/lx/api/?source=netease&songmid=' + songmid + '&quality=' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      throw new Error('星海主后端: ' + (d?.msg || '无数据'))\n    },\n  },\n\n  // === 后端8: 星海音乐源备用后端（zrcdy） ===\n  {\n    name: '星海备后端',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://zrcdy.dpdns.org/lx/api/api.php?source=netease&songmid=' + songmid + '&quality=' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      throw new Error('星海备后端: ' + (d?.msg || '无数据'))\n    },\n  },\n\n  // === 后端9: api.bugpk.com（多平台聚合音源） ===\n  {\n    name: 'bugpk',\n    fetch: async (songmid, quality) => {\n      const level = WY_LEVEL_MAP[quality] || 'standard'\n      const res = await httpFetch('https://api.bugpk.com/api/163_music?type=json&ids=' + songmid + '&level=' + level, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['url'], ['data', 'url'], ['data', 0, 'url']])\n      if (url) return url\n      throw new Error('bugpk: 无数据')\n    },\n  },\n\n  // === 后端10: nxinxz 念心直链 ===\n  {\n    name: '念心直链',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('http://music.nxinxz.com/wy.php?id=' + songmid + '&level=' + quality + '&type=mp3', {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d\n      if (d && d.url) return d.url\n      throw new Error('念心直链: 无数据')\n    },\n  },\n\n  // === 后端11: 长青SVIP 直链 ===\n  {\n    name: '长青直链',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('http://175.27.166.236/wy1/wy.php?type=mp3&id=' + songmid + '&level=' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d\n      if (d && d.url) return d.url\n      throw new Error('长青直链: 无数据')\n    },\n  },\n\n  // === 后端12: 妖狐API ===\n  {\n    name: '妖狐',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://api.yaohud.cn/api/music/wyvip?id=' + songmid + '&level=' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['url'], ['data', 'url']])\n      if (url) return url\n      throw new Error('妖狐: 无数据')\n    },\n  },\n\n  // === 后端13: 88.lxmusic（独家音源v4） ===\n  {\n    name: 'lxmusic88',\n    fetch: async (songmid, quality) => {\n      const level = WY_LEVEL_MAP[quality] || 'standard'\n      const res = await httpFetch('https://88.lxmusic.xn--fiqs8s/lxmusicv4/url/wy/' + songmid + '/' + level, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'x-request-key': 'lxmusic' },\n      })\n      const d = res.body\n      if (d && (d.code === 0 || d.code === 200)) {\n        if (d.data) return d.data\n        if (d.url) return d.url\n      }\n      throw new Error('lxmusic88: 无数据')\n    },\n  },\n\n  // === 后端14: Fish API（gdstudio POST） ===\n  {\n    name: 'FishAPI',\n    fetch: async (songmid, quality) => {\n      const brMap = { '128k': 128, '320k': 320, flac: 740, flac24bit: 999 }\n      const br = brMap[quality]\n      if (!br) throw new Error('FishAPI 不支持的音质')\n      const result = await fishPost({ types: 'url', id: songmid, source: 'netease', br: br }, encodeURIComponent(songmid))\n      const url = result && result.url ? cleanUrl(String(result.url)) : ''\n      if (url.startsWith('http')) return url\n      throw new Error('FishAPI: 无数据')\n    },\n  },\n\n  // === 后端15: Huibq API ===\n  {\n    name: 'Huibq',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://lxmusicapi.onrender.com/url/wy/' + songmid + '/' + quality, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Request-Key': 'share-v3' },\n      })\n      const d = res.body\n      if (d && d.code === 0) {\n        if (d.url) return d.url\n        if (d.data && d.data.url) return d.data.url\n      }\n      throw new Error('Huibq: 无数据')\n    },\n  },\n\n  // === 后端16: 聚合API（lerd.dpdns.org） ===\n  {\n    name: '聚合API',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://api.music.lerd.dpdns.org/wy', {\n        method: 'POST', timeout: 10000,\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\n        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\n      throw new Error('聚合API: 无数据')\n    },\n  },\n\n  // === 后端17: 汽水VIP API ===\n  {\n    name: '汽水VIP',\n    fetch: async (songmid, quality) => {\n      const levelMap = { '128k': 'standard', '320k': 'exhigh', flac: 'lossless', flac24bit: 'hires' }\n      const level = levelMap[quality] || 'standard'\n      const res = await httpFetch('https://api.vsaa.cn/api/music.qishui.vip?act=song&id=' + songmid + '&quality=' + level, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['data', 'data', 0, 'url'], ['data', 'data', 'url'], ['data', 'url'], ['url']])\n      if (url) return url\n      throw new Error('汽水VIP: 无数据')\n    },\n  },\n\n  // === 后端18: HYWmusic API（白姬专用，103.79.184.97） ===\n  {\n    name: 'HYWmusic',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=wy&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },\n      })\n      const d = res.body\n      if (d && d.code === 200) {\n        if (d.url) return d.url\n        if (d.data && d.data.url) return d.data.url\n      }\n      throw new Error('HYWmusic: 无数据')\n    },\n  },\n\n  // === 后端xx: 残像 WY（母带支持，取自星澜） ===\n  { name: '残像 WY', fetch: async (songmid, quality) => {\n      const info = { songId: songmid, songName: '', singer: '' }\n      return getCanxiang(songmid, quality, info)\n    }\n  },\n]\n\n// ==================== 酷我音乐(kw) 后端接口列表（按优先级排列） ====================\n\nconst KW_BACKENDS = [\n\n  // === 后端1: 酷我流媒体直链（175.27.166.236:8928，返回二进制音频流，取自酷我流媒体音源） ===\n  // 注：该服务器atmos/atmos_plus/master返回200，其他音质返回400，但URL本身即为可播放地址，无需验证\n  {\n    name: '酷我流媒体',\n    fetch: async (songmid, quality, musicInfo) => {\n      const level = KW_STREAM_LEVEL_MAP[quality] || 'master'\n      const songIdTmp = musicInfo?.songmid || musicInfo?.id || musicInfo?.hash || musicInfo?.songId || musicInfo?.musicId || songmid\n      if (!songIdTmp) throw new Error('酷我流媒体: 找不到歌曲ID')\n      const songId = String(songIdTmp).trim()\n      // 该URL返回二进制音频流，URL本身即为可播放地址，直接返回无需验证\n      return 'http://175.27.166.236:8928/kwstream?id=' + encodeURIComponent(songId) + '&level=' + level + '&stream=1'\n    },\n  },\n\n  // === 后端2: 星海音乐源主后端（yy.zddyr.top，带完整歌曲信息） ===\n  {\n    name: '星海主后端',\n    fetch: async (songmid, quality, musicInfo) => {\n      const name = musicInfo?.name || ''\n      const singer = musicInfo?.singer || ''\n      const interval = musicInfo?.interval || ''\n      const albumName = musicInfo?.albumName || musicInfo?.album || ''\n      const res = await httpFetch('https://yy.zddyr.top/lx/api/?source=kw&name=' + encodeURIComponent(name) + '&singer=' + encodeURIComponent(singer) + '&songmid=' + encodeURIComponent(songmid) + '&interval=' + encodeURIComponent(interval) + '&albumName=' + encodeURIComponent(albumName) + '&quality=' + quality, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      throw new Error('星海主后端: ' + (d?.msg || '无数据'))\n    },\n  },\n\n  // === 后端2: 星海音乐源备用后端（zrcdy，带完整歌曲信息） ===\n  {\n    name: '星海备后端',\n    fetch: async (songmid, quality, musicInfo) => {\n      const name = musicInfo?.name || ''\n      const singer = musicInfo?.singer || ''\n      const interval = musicInfo?.interval || ''\n      const albumName = musicInfo?.albumName || musicInfo?.album || ''\n      const res = await httpFetch('https://zrcdy.dpdns.org/lx/api/api.php?source=kw&name=' + encodeURIComponent(name) + '&singer=' + encodeURIComponent(singer) + '&songmid=' + encodeURIComponent(songmid) + '&interval=' + encodeURIComponent(interval) + '&albumName=' + encodeURIComponent(albumName) + '&quality=' + quality, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      throw new Error('星海备后端: ' + (d?.msg || '无数据'))\n    },\n  },\n\n  // === 后端3: 笒鬼鬼API（cenguigui） ===\n  {\n    name: '笒鬼鬼',\n    fetch: async (songmid, quality) => {\n      const level = KW_LEVEL_MAP[quality] || '128k'\n      const res = await httpFetch('https://api.cenguigui.cn/api/kuwo/music_v1.php?id=' + songmid + '&type=song&format=json&level=' + level, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['data', 'url'], ['url']])\n      if (url) return url\n      throw new Error('笒鬼鬼: 无数据')\n    },\n  },\n\n  // === 后端4: 聚合API（lerd.dpdns.org） ===\n  {\n    name: '聚合API',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://api.music.lerd.dpdns.org/kw', {\n        method: 'POST', timeout: 10000,\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\n        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\n      throw new Error('聚合API: 无数据')\n    },\n  },\n\n  // === 后端5: 妖狐API ===\n  {\n    name: '妖狐',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://api.yaohud.cn/api/music/kwvip?id=' + songmid + '&level=' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['url'], ['data', 'url']])\n      if (url) return url\n      throw new Error('妖狐: 无数据')\n    },\n  },\n\n  // === 后端6: 长青直链 ===\n  {\n    name: '长青直链',\n    fetch: async (songmid, quality) => {\n      const level = qualityToLevel(quality)\n      const res = await httpFetch('http://175.27.166.236/kgqq1/kw.php?type=mp3&id=' + songmid + '&level=' + level, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d\n      if (d && d.url) return d.url\n      throw new Error('长青直链: 无数据')\n    },\n  },\n\n  // === 后端7: 念心直链 ===\n  {\n    name: '念心直链',\n    fetch: async (songmid, quality) => {\n      const level = qualityToLevel(quality)\n      const res = await httpFetch('https://music.nxinxz.com/kgqq/kw.php?id=' + songmid + '&level=' + level + '&type=mp3', {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d\n      if (d && d.url) return d.url\n      throw new Error('念心直链: 无数据')\n    },\n  },\n\n  // === 后端8: 酷我官方接口（KuwoDES格式，surl=1） ===\n  {\n    name: '酷我官方',\n    fetch: async (songmid, quality, musicInfo) => {\n      const brMap = { '128k': '128kmp3', '192k': '128kmp3', '320k': '320kmp3', flac: '2000kflac', flac24bit: '4000kflac' }\n      const br = brMap[quality]\n      if (!br) throw new Error('酷我官方 不支持的音质')\n      let rid = musicInfo?.rid || ''\n      if (!rid && musicInfo?.musicrid) rid = String(musicInfo.musicrid).replace(/^MUSIC_/, '')\n      if (!rid) rid = songmid\n      // 使用KuwoDES格式，surl=1让服务器返回surl字段\n      const res = await httpFetch('https://mobi.kuwo.cn/mobi.s?f=web&rid=' + rid + '&br=' + br + '&source=jiakong&type=convert_url_with_sign&surl=1', {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.114 Mobile Safari/537.36' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.data && d.data.surl) return d.data.surl\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\n      throw new Error('酷我官方: 无数据')\n    },\n  },\n\n  // === 后端9: 酷我手机版（不同source标识） ===\n  {\n    name: '酷我手机版',\n    fetch: async (songmid, quality) => {\n      const brMap = { '128k': '128kmp3', '192k': '128kmp3', '320k': '320kmp3', flac: '2000kflac', flac24bit: '4000kflac' }\n      const br = brMap[quality]\n      if (!br) throw new Error('酷我手机版 不支持的音质')\n      const res = await httpFetch('https://nmobi.kuwo.cn/mobi.s?f=web&user=0&source=kwplayerhd_ar_4.3.0.8_tianbao_T1A_qirui.apk&type=convert_url_with_sign&rid=' + songmid + '&br=' + br, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\n      if (d && d.code === 200 && d.data && d.data.surl) return d.data.surl\n      throw new Error('酷我手机版: 无数据')\n    },\n  },\n\n  // === 后端10: 酷我车机版（不同source标识） ===\n  {\n    name: '酷我车机版',\n    fetch: async (songmid, quality) => {\n      const brMap = { '128k': '128kmp3', '192k': '128kmp3', '320k': '320kmp3', flac: '2000kflac', flac24bit: '4000kflac' }\n      const br = brMap[quality]\n      if (!br) throw new Error('酷我车机版 不支持的音质')\n      const res = await httpFetch('https://mobi.kuwo.cn/mobi.s?f=web&user=0&source=kwplayercar_ar_6.0.0.9_B_jiakong_vh.apk&type=convert_url_with_sign&br=' + br + '&sig=0&rid=' + songmid, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\n      if (d && d.code === 200 && d.data && d.data.surl) return d.data.surl\n      throw new Error('酷我车机版: 无数据')\n    },\n  },\n\n  // === 后端11: 聆澜API ===\n  {\n    name: '聆澜',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://source.shiqianjiang.cn/api/music/url?source=kw&songId=' + songmid + '&quality=' + quality, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      if (d && d.data && d.data.url) return d.data.url\n      throw new Error('聆澜: 无数据')\n    },\n  },\n\n  // === 后端12: HYWmusic API（白姬专用，103.79.184.97） ===\n  {\n    name: 'HYWmusic',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=kw&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },\n      })\n      const d = res.body\n      if (d && d.code === 200) {\n        if (d.url) return d.url\n        if (d.data && d.data.url) return d.data.url\n      }\n      throw new Error('HYWmusic: 无数据')\n    },\n  },\n\n  // === 后端13: 溯音酷我（oiapi.net，搜索式API，不依赖songmid） ===\n  {\n    name: '溯音酷我',\n    fetch: async (songmid, quality, musicInfo) => {\n      const brMap = { '128k': '7', '192k': '5', '320k': '5', flac: '1', flac24bit: '1' }\n      const br = brMap[quality] || '7'\n      const name = musicInfo?.name || ''\n      const singer = musicInfo?.singer || ''\n      const keyword = name + (singer ? ' ' + singer : '')\n      if (!keyword) throw new Error('溯音酷我: 缺少歌曲名')\n      const res = await httpFetch('https://oiapi.net/api/Kuwo?msg=' + encodeURIComponent(keyword) + '&n=1&br=' + br, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.data && d.data.url) return d.data.url\n      if (d && d.url) return d.url\n      throw new Error('溯音酷我: 无数据')\n    },\n  },\n\n  // === 后端14: Hello World KW API（lxmusic.xn--fiqs8s，带SHA256签名） ===\n  {\n    name: 'HelloWorld',\n    fetch: async (songmid, quality, musicInfo) => {\n      const songId = musicInfo?.rid || musicInfo?.hash || musicInfo?.songmid || musicInfo?.id || songmid\n      if (!songId) throw new Error('HelloWorld: 找不到歌曲ID')\n      const requestPath = '/lxmusicv4/url/kw/' + songId + '/' + quality\n      const sign = helloWorldSign(requestPath)\n      const url = HELLO_WORLD_API_URL + requestPath + '?sign=' + sign\n      const res = await httpFetch(url, {\n        method: 'GET', timeout: 10000,\n        headers: {\n          'accept': 'application/json',\n          'x-request-key': HELLO_WORLD_API_KEY,\n          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',\n        },\n      })\n      const d = res.body\n      if (d && (d.code === 0 || d.code === 200)) {\n        const musicUrl = d.data || d.url\n        if (musicUrl) return musicUrl\n      }\n      throw new Error('HelloWorld: ' + (d?.msg || '无数据'))\n    },\n  },\n\n  // === 后端xx: yunmge酷我（多码率选择，取自星澜） ===\n  { name: 'yunmge酷我', fetch: getYunmgeKw },\n\n  // === 后端xx: 星海酷我（通用聚合，取自星澜） ===\n  { name: '星海酷我', fetch: getXinghaiKw },\n]\n\n// ==================== 酷狗音乐(kg) 后端接口列表（按优先级排列） ====================\n\nconst KG_BACKENDS = [\n\n  // === 后端1: 长青海棠主后端（musicserver.haitangw.cc，取自长青SVIP音源二改版主API） ===\n  {\n    name: '长青海棠',\n    fetch: async (songmid, quality, musicInfo) => {\n      const level = KG_LEVEL_MAP[quality] || 'standard'\n      const hash = musicInfo?.hash || musicInfo?.songmid || songmid\n      const res = await httpFetch('https://musicserver.haitangw.cc/v1/music/resolve-url', {\n        method: 'POST', timeout: 10000,\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\n        body: JSON.stringify({ source: 'kg', rid: hash, level: level }),\n      })\n      const d = res.body\n      // 响应格式: {code: 0, data: {url: \"...\"}}\n      if (d && d.code === 0 && d.data && d.data.url) return d.data.url\n      throw new Error('长青海棠: ' + (d?.msg || '无数据'))\n    },\n  },\n\n  // === 后端2: 长青SVIP直链（取自Hei Music，直接构造URL，不发起HTTP请求） ===\n  {\n    name: '长青SVIP直链',\n    fetch: async (songmid, quality, musicInfo) => {\n      const level = KG_LEVEL_MAP[quality] || 'standard'\n      const hash = musicInfo?.hash || musicInfo?.songmid || songmid\n      // 直接构造URL，该URL本身即为有效直链\n      const url = 'https://music.haitangw.cc/kgqq1/kg.php?type=mp3&id=' + hash + '&level=' + level\n      const res = await httpFetch(url, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d\n      if (d && d.url) return d.url\n      throw new Error('长青SVIP直链: 无数据')\n    },\n  },\n\n  // === 后端3: 长青直链（175.27.166.236，备用） ===\n  {\n    name: '长青直链',\n    fetch: async (songmid, quality, musicInfo) => {\n      const level = KG_LEVEL_MAP[quality] || 'standard'\n      const hash = musicInfo?.hash || songmid\n      const res = await httpFetch('http://175.27.166.236/kgqq1/kg.php?type=mp3&id=' + hash + '&level=' + level, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d\n      if (d && d.url) return d.url\n      throw new Error('长青直链: 无数据')\n    },\n  },\n\n  // === 后端4: 长青POST（175.27.166.236 POST接口） ===\n  {\n    name: '长青POST',\n    fetch: async (songmid, quality, musicInfo) => {\n      const level = KG_LEVEL_MAP[quality] || 'standard'\n      const hash = musicInfo?.hash || songmid\n      const res = await httpFetch('http://175.27.166.236/kgqq1/kg.php', {\n        method: 'POST', timeout: 10000,\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\n        body: JSON.stringify({ source: 'kg', id: hash, level: level }),\n      })\n      const d = res.body\n      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d\n      if (d && d.url) return d.url\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\n      throw new Error('长青POST: 无数据')\n    },\n  },\n\n  // === 后端5: 星海音乐源主后端（yy.zddyr.top） ===\n  {\n    name: '星海主后端',\n    fetch: async (songmid, quality, musicInfo) => {\n      const hash = musicInfo?.hash || (musicInfo?._types?.[quality]?.hash) || songmid\n      const albumId = musicInfo?.albumId || ''\n      const mainHash = hash\n      const res = await httpFetch('https://yy.zddyr.top/lx/api/?source=kg&quality=' + quality + '&songmid=' + (musicInfo?.songmid || songmid) + '&albumId=' + albumId + '&mainHash=' + mainHash + '&hash=' + hash, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      throw new Error('星海主后端: ' + (d?.msg || '无数据'))\n    },\n  },\n\n  // === 后端6: 星海音乐源备用后端（zrcdy） ===\n  {\n    name: '星海备后端',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://zrcdy.dpdns.org/lx/api/api.php?source=kg&songmid=' + songmid + '&quality=' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      throw new Error('星海备后端: ' + (d?.msg || '无数据'))\n    },\n  },\n\n  // === 后端7: 聚合API（lerd.dpdns.org） ===\n  {\n    name: '聚合API',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://api.music.lerd.dpdns.org/kg', {\n        method: 'POST', timeout: 10000,\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\n        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\n      throw new Error('聚合API: 无数据')\n    },\n  },\n\n  // === 后端8: Hello World KG API（lxmusic.xn--fiqs8s，带SHA256签名） ===\n  {\n    name: 'HelloWorld',\n    fetch: async (songmid, quality, musicInfo) => {\n      const songId = musicInfo?.hash || musicInfo?.songmid || musicInfo?.id || songmid\n      if (!songId) throw new Error('HelloWorld: 找不到歌曲ID')\n      const requestPath = '/lxmusicv4/url/kg/' + songId + '/' + quality\n      const sign = helloWorldSign(requestPath)\n      const url = HELLO_WORLD_API_URL + requestPath + '?sign=' + sign\n      const res = await httpFetch(url, {\n        method: 'GET', timeout: 10000,\n        headers: {\n          'accept': 'application/json',\n          'x-request-key': HELLO_WORLD_API_KEY,\n          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',\n        },\n      })\n      const d = res.body\n      if (d && (d.code === 0 || d.code === 200)) {\n        const musicUrl = d.data || d.url\n        if (musicUrl) return musicUrl\n      }\n      throw new Error('HelloWorld: ' + (d?.msg || '无数据'))\n    },\n  },\n\n  // === 后端9: 妖狐API ===\n  {\n    name: '妖狐',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://api.yaohud.cn/api/music/kgvip?id=' + songmid + '&level=' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['url'], ['data', 'url']])\n      if (url) return url\n      throw new Error('妖狐: 无数据')\n    },\n  },\n\n  // === 后端10: 念心KG ===\n  {\n    name: '念心KG',\n    fetch: async (songmid, quality) => {\n      const level = KG_LEVEL_MAP[quality] || 'standard'\n      const res = await httpFetch('https://music.nxinxz.com/kgqq/kg.php?id=' + songmid + '&level=' + level + '&type=mp3', {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d\n      throw new Error('念心KG: 无数据')\n    },\n  },\n\n  // === 后端11: ChKsZ 聚合API ===\n  {\n    name: 'ChKsZ',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://api.chksz.top/api', {\n        method: 'POST', timeout: 8000,\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\n        body: JSON.stringify({ source: 'kg', songmid, quality }),\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\n      throw new Error('ChKsZ: ' + (d?.msg || '无数据'))\n    },\n  },\n\n  // === 后端12: 海棠API（使用KG_LEVEL_MAP修正master音质） ===\n  {\n    name: '海棠API',\n    fetch: async (songmid, quality, musicInfo) => {\n      const level = KG_LEVEL_MAP[quality] || 'standard'\n      const hash = musicInfo?.hash || (musicInfo?._types?.[quality]?.hash) || songmid\n      const res = await httpFetch('https://musicapi.haitangw.net/kgqq/kg.php?type=json&id=' + hash + '&level=' + level, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['url'], ['data', 'url']])\n      if (url) return url\n      throw new Error('海棠API: 无数据')\n    },\n  },\n\n  // === 后端13: 酷狗官方API（直接调用酷狗官方接口） ===\n  {\n    name: '酷狗官方',\n    fetch: async (songmid, quality, musicInfo) => {\n      const hash = musicInfo?.hash || songmid\n      const albumId = musicInfo?.albumId || ''\n      const res = await httpFetch('https://wwwapi.kugou.com/yy/index.php?r=play/getdata&hash=' + hash + '&platid=4&album_id=' + albumId + '&mid=00000000000000000000000000000000', {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://www.kugou.com/' },\n      })\n      const d = res.body\n      if (d && d.status === 1 && d.data && d.data.play_backup_url) return d.data.play_backup_url\n      if (d && d.status === 1 && d.data && d.data.play_url) return d.data.play_url\n      throw new Error('酷狗官方: 无数据')\n    },\n  },\n\n  // === 后端14: 聆澜API ===\n  {\n    name: '聆澜',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://source.shiqianjiang.cn/api/music/url?source=kg&songId=' + songmid + '&quality=' + quality, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      if (d && d.data && d.data.url) return d.data.url\n      throw new Error('聆澜: 无数据')\n    },\n  },\n\n  // === 后端15: HYWmusic API（白姬专用，103.79.184.97） ===\n  {\n    name: 'HYWmusic',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=kg&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },\n      })\n      const d = res.body\n      if (d && d.code === 200) {\n        if (d.url) return d.url\n        if (d.data && d.data.url) return d.data.url\n      }\n      throw new Error('HYWmusic: 无数据')\n    },\n  },\n\n  // === 后端16: GD Studio API ===\n  {\n    name: 'GDStudio',\n    fetch: async (songmid, quality) => {\n      const brMap = { '128k': '128', '320k': '320', flac: '740', flac24bit: '999', hires: '999' }\n      const br = brMap[quality] || '128'\n      const res = await httpFetch('https://music-api.gdstudio.xyz/api.php?types=url&source=kg&id=' + songmid + '&br=' + br, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.url) return d.url\n      throw new Error('GDStudio: 无数据')\n    },\n  },\n\n  // === 后端xx: 星海酷狗（通用聚合，取自星澜） ===\n  { name: '星海酷狗', fetch: getXinghaiKg },\n\n  // === 后端xx: 念心酷狗（多码率，取自星澜） ===\n  { name: '念心酷狗', fetch: getNianxinKg },\n]\n\n// ==================== 咪咕音乐(mg) 后端接口列表（按优先级排列） ====================\n\nconst MG_BACKENDS = [\n\n  // === 后端1: 星海音乐源主后端（yy.zddyr.top） ===\n  {\n    name: '星海主后端',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://yy.zddyr.top/lx/api/?source=migu&songmid=' + songmid + '&quality=' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      throw new Error('星海主后端: ' + (d?.msg || '无数据'))\n    },\n  },\n\n  // === 后端2: 星海音乐源备用后端（zrcdy） ===\n  {\n    name: '星海备后端',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://zrcdy.dpdns.org/lx/api/api.php?source=migu&songmid=' + songmid + '&quality=' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      throw new Error('星海备后端: ' + (d?.msg || '无数据'))\n    },\n  },\n\n  // === 后端3: 聚合API（lerd.dpdns.org） ===\n  {\n    name: '聚合API',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://api.music.lerd.dpdns.org/mg', {\n        method: 'POST', timeout: 10000,\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\n        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\n      throw new Error('聚合API: 无数据')\n    },\n  },\n\n  // === 后端4: GD Studio API ===\n  {\n    name: 'GDStudio',\n    fetch: async (songmid, quality) => {\n      const brMap = { '128k': '128', '320k': '320', flac: '1000' }\n      const br = brMap[quality] || '128'\n      const res = await httpFetch('https://music-api.gdstudio.xyz/api.php?types=url&source=migu&id=' + songmid + '&br=' + br, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.url) return d.url\n      throw new Error('GDStudio: 无数据')\n    },\n  },\n\n  // === 后端5: Migu直接源（Hei Music） ===\n  {\n    name: 'Migu直接源',\n    fetch: async (songmid, quality) => {\n      const level = qualityToLevel(quality)\n      const res = await httpFetch('https://music.migu.cn/v3/api/music/audioPlayer/getPlayInfo?copyrightId=' + encodeURIComponent(String(songmid)) + '&level=' + level, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', Referer: 'https://music.migu.cn/' },\n      })\n      const d = res.body\n      if (d && d.data && d.data.playUrl) return d.data.playUrl\n      if (d && d.url) return d.url\n      if (d && d.playUrl) return d.playUrl\n      throw new Error('Migu直接源: 无数据')\n    },\n  },\n\n  // === 后端6: Migu API（Hei Music） ===\n  {\n    name: 'Migu API',\n    fetch: async (songmid, quality) => {\n      const levelMap = { '128k': 'PQ', '320k': 'HQ', flac: 'SQ', flac24bit: 'ZQ' }\n      const level = levelMap[quality] || 'HQ'\n      const res = await httpFetch('https://app.c.nf.migu.cn/MIGUM2.0/strategy/listen-url/v2.2?copyrightId=' + encodeURIComponent(String(songmid)) + '&quality=' + level, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36', Referer: 'https://app.c.nf.migu.cn/' },\n      })\n      const d = res.body\n      if (d && d.data && d.data.url) return d.data.url\n      if (d && d.url) return d.url\n      if (d && d.data && d.data.playUrl) return d.data.playUrl\n      throw new Error('Migu API: 无数据')\n    },\n  },\n\n  // === 后端7: 星海后端（Hei Music xhbackend） ===\n  {\n    name: '星海后端',\n    fetch: async (songmid, quality) => {\n      const level = qualityToLevel(quality)\n      const res = await httpFetch('https://api.xinghai-backend.cn/migu?id=' + encodeURIComponent(String(songmid)) + '&quality=' + level, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      if (d && d.data && d.data.url) return d.data.url\n      throw new Error('星海后端: 无数据')\n    },\n  },\n\n  // === 后端8: 长青直链（haitangw） ===\n  {\n    name: '长青直链',\n    fetch: async (songmid, quality) => {\n      const level = qualityToLevel(quality)\n      const res = await httpFetch('https://music.haitangw.cc/musicapi/mg.php?type=mp3&id=' + encodeURIComponent(String(songmid)) + '&level=' + level, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d\n      if (d && d.url) return d.url\n      throw new Error('长青直链: 无数据')\n    },\n  },\n\n  // === 后端9: 念心直链 ===\n  {\n    name: '念心直链',\n    fetch: async (songmid, quality) => {\n      const level = qualityToLevel(quality)\n      const res = await httpFetch('http://music.nxinxz.com/mg.php?id=' + encodeURIComponent(String(songmid)) + '&level=' + level + '&type=mp3', {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d\n      if (d && d.url) return d.url\n      throw new Error('念心直链: 无数据')\n    },\n  },\n\n  // === 后端10: 聆澜API ===\n  {\n    name: '聆澜',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch('https://source.shiqianjiang.cn/api/music/url?source=mg&songId=' + songmid + '&quality=' + quality, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      if (d && d.data && d.data.url) return d.data.url\n      throw new Error('聆澜: 无数据')\n    },\n  },\n\n  // === 后端11: HYWmusic API（白姬专用，103.79.184.97） ===\n  {\n    name: 'HYWmusic',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=mg&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },\n      })\n      const d = res.body\n      if (d && d.code === 200) {\n        if (d.url) return d.url\n        if (d.data && d.data.url) return d.data.url\n      }\n      throw new Error('HYWmusic: 无数据')\n    },\n  },\n\n  // === 后端xx: 星海咪咕（通用聚合，取自星澜） ===\n  { name: '星海咪咕', fetch: getXinghaiMg },\n]\n\n// ==================== 获取音乐URL（带多后端轮询） ====================\n\nconst handleGetMusicUrl = async (source, musicInfo, quality) => {\n  const songId = musicInfo.hash ?? musicInfo.songmid ?? musicInfo.id\n  if (!songId) throw new Error('无法获取歌曲ID')\n\n  let backends = {\n    tx: TX_BACKENDS,\n    wy: WY_BACKENDS,\n    kw: KW_BACKENDS,\n    kg: KG_BACKENDS,\n    mg: MG_BACKENDS,\n  }[source]\n\n  if (!backends) throw new Error('未知音源: ' + source)\n\n  // 酷我音乐：高音质（atmos/atmos_plus/master）走流媒体直链，普通音质走星海等其他后端\n  if (source === 'kw') {\n    const highQuality = ['atmos', 'atmos_plus', 'master']\n    if (highQuality.includes(quality)) {\n      // 高音质只走酷我流媒体（索引0），不做降级\n      backends = [backends[0]]\n    } else {\n      // 普通音质跳过酷我流媒体（索引0），走星海等其他后端\n      backends = backends.filter((_, i) => i !== 0)\n    }\n  }\n\n  const errors = []\n\n  for (const backend of backends) {\n    try {\n      console.log('[' + source + '] 尝试后端: ' + backend.name + ' ID: ' + songId + ' 音质: ' + quality)\n      const url = await backend.fetch(songId, quality, musicInfo)\n      if (url) {\n        console.log('[' + source + '] ' + backend.name + ' 成功')\n        return url\n      }\n    } catch (e) {\n      errors.push(backend.name + ': ' + e.message)\n      console.log('[' + source + '] ' + backend.name + ' 失败: ' + e.message)\n    }\n  }\n\n  throw new Error('所有后端均失败（共' + backends.length + '个）\\n' + errors.join('\\n'))\n}\n\n// ==================== 注册请求事件 ====================\n\non(EVENT_NAMES.request, ({ action, source, info }) => {\n  switch (action) {\n    case 'musicUrl':\n      return handleGetMusicUrl(source, info.musicInfo, info.type)\n        .then((data) => Promise.resolve(data))\n        .catch((err) => Promise.reject(err))\n    default:\n      return Promise.reject('action not support: ' + action)\n  }\n})\n\n// ==================== 初始化音源 ====================\n\nconst musicSources = {}\nMUSIC_SOURCE.forEach((item) => {\n  const nameMap = {\n    tx: 'QQ音乐',\n    wy: '网易云音乐',\n    kw: '酷我音乐',\n    kg: '酷狗音乐',\n    mg: '咪咕音乐',\n  }\n  musicSources[item] = {\n    name: nameMap[item] || item,\n    type: 'music',\n    actions: ['musicUrl'],\n    qualitys: MUSIC_QUALITY[item],\n  }\n})\n\nsend(EVENT_NAMES.inited, {\n  status: true,\n  openDevTools: false,\n  sources: musicSources,\n})\n\nconsole.log('[QQ音乐+网易云音乐+酷我+酷狗+咪咕聚合音源 v4.4.1] 已加载完成')\nconsole.log('[QQ音乐] 后端数: ' + TX_BACKENDS.length + ' Cookie: ' + (HAS_TX_COOKIE ? '已配置' : '未配置'))\nconsole.log('[网易云音乐] 后端数: ' + WY_BACKENDS.length + ' Cookie: ' + (HAS_WY_COOKIE ? '已配置' : '未配置'))\nconsole.log('[酷我音乐] 后端数: ' + KW_BACKENDS.length)\nconsole.log('[酷狗音乐] 后端数: ' + KG_BACKENDS.length + ' 主API: 长青海棠')\nconsole.log('[咪咕音乐] 后端数: ' + MG_BACKENDS.length)"
    },
    {
      "id": "stellarwave",
      "name": "stellarwave 星澜",
      "version": "v3.2.0",
      "md5": "cefa182490563c10111aed77ada8b80d",
      "lossless_ok": true,
      "bestQuality": "flac24bit",
      "caps": {
        "wy": [
          "flac24bit",
          "flac"
        ],
        "tx": [
          "flac24bit",
          "flac"
        ]
      },
      "platforms": [
        "wy",
        "tx"
      ],
      "code": "/*!\n * @name 星澜聚合音源 (StellarWave)\n * @description 基于墨澜 v2.3.1 与星澜 v3.1.1.1 融合，删除失效 API，新增 FFAPI，智能缓存 + 并发 Fallback，支持母带/全景声\n * @version v3.2.0\n * @author 星澜团队\n * @homepage https://github.com/your-repo/StellarWave\n * @license MIT\n * @update 2026-08-17\n * @changelog\n *   - 深度融合墨澜 v2.3.1 后端池（含 ikun、Hello World、长青海棠等）\n *   - 保留 QQ越权（3重策略）、ygking、残像、星海聚合、yunmge、念心等\n *   - 引入星澜 LRU 缓存 + 并发/顺序 Fallback\n *   - 提升高音质获取成功率\n *   - 清理重复及失效后端\n */\n\nconst { EVENT_NAMES, request, on, send, utils, env, version, currentScriptInfo } = globalThis.lx\n\n// ==================== URL解码函数（来自墨澜） ====================\nconst _u = (str) => str.split('').map(c => String.fromCharCode(c.charCodeAt(0) + 5)).join('');\n\n// ==================== 解析头部注解（支持 Cookie） ====================\n\nconst currentScript = currentScriptInfo\n  ? currentScriptInfo.rawScript\n  : (typeof document !== 'undefined' ? document.currentScript?.textContent || '' : '')\n\nconst parseHeader = (str) => {\n  const comment = /^\\/\\*!(?:.|\\n)+?\\*\\//.exec(str)?.[0]\n  if (!comment) return {}\n  const result = {}\n  const pairs = [\n    { key: 'tx_cookie', regex: /\\*\\s*@tx_cookie\\s+(.+)/ },\n    { key: 'wy_cookie', regex: /\\*\\s*@wy_cookie\\s+(.+)/ },\n  ]\n  for (const { key, regex } of pairs) {\n    const match = regex.exec(comment)\n    const val = match?.[1]?.trim()\n    result[key] = (!val || val === 'null') ? '' : val\n  }\n  return result\n}\n\nconst config = parseHeader(currentScript)\nconst TX_COOKIE = config.tx_cookie\nconst WY_COOKIE = config.wy_cookie\nconst HAS_TX_COOKIE = !!TX_COOKIE\nconst HAS_WY_COOKIE = !!WY_COOKIE\n\n// ==================== 音质列表（每平台独立） ====================\n\nconst MUSIC_QUALITY = JSON.parse(HAS_TX_COOKIE && HAS_WY_COOKIE\n  ? '{\"tx\":[\"128k\",\"320k\",\"flac\",\"flac24bit\",\"hires\",\"atmos\",\"atmos_plus\",\"master\"],\"wy\":[\"128k\",\"320k\",\"flac\",\"flac24bit\",\"hires\",\"atmos\",\"master\"],\"kw\":[\"128k\",\"192k\",\"320k\",\"flac\",\"flac24bit\"],\"kg\":[\"128k\",\"320k\",\"flac\",\"hires\",\"atmos\",\"master\"],\"mg\":[\"128k\",\"320k\",\"flac\"]}'\n  : HAS_TX_COOKIE\n    ? '{\"tx\":[\"128k\",\"320k\",\"flac\",\"flac24bit\",\"hires\",\"atmos\",\"atmos_plus\",\"master\"],\"wy\":[\"128k\",\"320k\",\"flac\"],\"kw\":[\"128k\",\"192k\",\"320k\",\"flac\",\"flac24bit\"],\"kg\":[\"128k\",\"320k\",\"flac\",\"hires\",\"atmos\",\"master\"],\"mg\":[\"128k\",\"320k\",\"flac\"]}'\n    : HAS_WY_COOKIE\n      ? '{\"tx\":[\"128k\",\"320k\",\"flac\"],\"wy\":[\"128k\",\"320k\",\"flac\",\"flac24bit\",\"hires\",\"atmos\",\"master\"],\"kw\":[\"128k\",\"192k\",\"320k\",\"flac\",\"flac24bit\"],\"kg\":[\"128k\",\"320k\",\"flac\",\"hires\",\"atmos\",\"master\"],\"mg\":[\"128k\",\"320k\",\"flac\"]}'\n      : '{\"tx\":[\"128k\",\"320k\",\"flac\"],\"wy\":[\"128k\",\"320k\",\"flac\"],\"kw\":[\"128k\",\"192k\",\"320k\",\"flac\",\"flac24bit\"],\"kg\":[\"128k\",\"320k\",\"flac\",\"hires\",\"atmos\",\"master\"],\"mg\":[\"128k\",\"320k\",\"flac\"]}'\n)\n\nconst MUSIC_SOURCE = Object.keys(MUSIC_QUALITY)\n\n// ==================== 工具函数 ====================\n\nconst httpFetch = (url, options = { method: 'GET' }) => new Promise((resolve, reject) => {\n  const timeout = options.timeout || 10000\n  const finalOptions = { ...options, timeout }\n  request(url, finalOptions, (err, resp) => {\n    if (err) return reject(err)\n    let body = resp.body\n    if (typeof body === 'string') {\n      const trimmed = body.trim()\n      if (trimmed.startsWith('{') || trimmed.startsWith('[') || trimmed.startsWith('\"')) {\n        try { body = JSON.parse(trimmed) } catch (e) {}\n      }\n    }\n    resolve({ body, statusCode: resp.statusCode, headers: resp.headers || {} })\n  })\n})\n\nconst md5 = (str) => utils.crypto.md5(str)\n\nconst randomGuid = () => {\n  const hex = '0123456789abcdef'\n  let guid = ''\n  for (let i = 0; i < 32; i++) guid += hex[Math.floor(Math.random() * 16)]\n  return guid\n}\n\nconst aesEncrypt = (data, key, iv, mode) => {\n  if (!version) mode = mode.split('-').pop()\n  return utils.crypto.aesEncrypt(data, mode, key, iv)\n}\n\nconst buf2hex = (buffer) => {\n  return version\n    ? utils.buffer.bufToString(buffer, 'hex')\n    : [...new Uint8Array(buffer)].map(x => x.toString(16).padStart(2, '0')).join('')\n}\n\nconst wyEapi = (url, object) => {\n  const eapiKey = 'e82ckenh8dichen8'\n  const text = typeof object === 'object' ? JSON.stringify(object) : object\n  const digest = md5('nobody' + url + 'use' + text + 'md5forencrypt')\n  const data = url + '-36cd479b6b5-' + text + '-36cd479b6b5-' + digest\n  return { params: buf2hex(aesEncrypt(data, eapiKey, '', 'aes-128-ecb')).toUpperCase() }\n}\n\nconst objToForm = (obj) => Object.keys(obj).map(k => encodeURIComponent(k) + '=' + encodeURIComponent(obj[k])).join('&')\n\nconst extractUrl = (obj, paths) => {\n  for (const path of paths) {\n    let val = obj\n    for (const key of path) {\n      if (val == null) { val = undefined; break }\n      val = val[key]\n    }\n    if (Array.isArray(val)) val = val[0]\n    if (typeof val === 'string' && (val.startsWith(_u('cook5**')) || val.startsWith(_u('cookn5**')))) return val\n    if (typeof val === 'string' && val.startsWith('//')) return 'https:' + val\n  }\n  return ''\n}\n\nconst cleanUrl = (url) => {\n  if (!url) return ''\n  const s = String(url).replace(/\\\\?u0026/gi, '&').replace(/\\\\&/g, '&').replace(/\\$/g, '&')\n  const idx = s.indexOf('?')\n  return idx > 0 ? s.substring(0, idx) : s\n}\n\n// ==================== 音质转 Level 工具 ====================\n\nconst qualityToLevel = (quality) => {\n  const map = {\n    '128k': 'standard',\n    '192k': 'standard',\n    '320k': 'exhigh',\n    'flac': 'lossless',\n    'flac24bit': 'lossless',\n    'hires': 'lossless',\n    'atmos': 'lossless',\n    'atmos_plus': 'lossless',\n    'master': 'lossless',\n  }\n  return map[quality] || 'standard'\n}\n\n// ==================== SHA256 工具（Hello World API 签名） ====================\n\nconst sha256 = (function() {\n  var HEX_CHARS = '0123456789abcdef'.split('');\n  function Sha256() {\n    this.blocks = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];\n    this.h0 = 0x6a09e667;\n    this.h1 = 0xbb67ae85;\n    this.h2 = 0x3c6ef372;\n    this.h3 = 0xa54ff53a;\n    this.h4 = 0x510e527f;\n    this.h5 = 0x9b05688c;\n    this.h6 = 0x1f83d9ab;\n    this.h7 = 0x5be0cd19;\n    this.block = this.start = this.bytes = this.hBytes = 0;\n    this.finalized = this.hashed = false;\n    this.first = true;\n  }\n  Sha256.prototype.update = function(message) {\n    if (this.finalized) return;\n    var notString = typeof message !== 'string';\n    var blocks = this.blocks;\n    for (var i = 0; i < message.length; i++) {\n      if (this.hashed) {\n        this.hashed = false;\n        blocks[0] = this.block;\n        blocks[16] = blocks[1] = blocks[2] = blocks[3] = blocks[4] = blocks[5] = blocks[6] = blocks[7] = blocks[8] = blocks[9] = blocks[10] = blocks[11] = blocks[12] = blocks[13] = blocks[14] = blocks[15] = 0;\n      }\n      var code = notString ? message[i] : message.charCodeAt(i);\n      blocks[this.start >> 2] |= code << (24 - (this.start % 4) * 8);\n      this.start++;\n      if (this.start === 64) {\n        this.block = blocks[16];\n        this.start = 0;\n        this.hash();\n        this.hashed = true;\n      }\n    }\n    this.bytes += message.length;\n    if (this.bytes > 4294967295) {\n      this.hBytes += this.bytes / 4294967296 << 0;\n      this.bytes = this.bytes % 4294967296;\n    }\n    return this;\n  };\n  Sha256.prototype.finalize = function() {\n    if (this.finalized) return;\n    this.finalized = true;\n    var blocks = this.blocks;\n    var i = this.start;\n    blocks[16] = this.block;\n    blocks[i >> 2] |= 0x80 << (24 - (i % 4) * 8);\n    this.block = blocks[16];\n    if (i >= 56) {\n      if (!this.hashed) this.hash();\n      blocks[0] = this.block;\n      blocks[16] = blocks[1] = blocks[2] = blocks[3] = blocks[4] = blocks[5] = blocks[6] = blocks[7] = blocks[8] = blocks[9] = blocks[10] = blocks[11] = blocks[12] = blocks[13] = blocks[14] = blocks[15] = 0;\n    }\n    blocks[14] = this.hBytes << 3 | this.bytes >>> 29;\n    blocks[15] = this.bytes << 3;\n    this.hash();\n  };\n  Sha256.prototype.hash = function() {\n    var K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];\n    var a = this.h0, b = this.h1, c = this.h2, d = this.h3, e = this.h4, f = this.h5, g = this.h6, h = this.h7, blocks = this.blocks;\n    for (var j = 0; j < 64; j++) {\n      if (j >= 16) {\n        var w0 = blocks[j - 15];\n        var w1 = blocks[j - 2];\n        var s0 = ((w0 >>> 7) | (w0 << 25)) ^ ((w0 >>> 18) | (w0 << 14)) ^ (w0 >>> 3);\n        var s1 = ((w1 >>> 17) | (w1 << 15)) ^ ((w1 >>> 19) | (w1 << 13)) ^ (w1 >>> 10);\n        blocks[j] = blocks[j - 16] + s0 + blocks[j - 7] + s1;\n      }\n      var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));\n      var ch = (e & f) ^ ((~e) & g);\n      var temp1 = h + S1 + ch + K[j] + (blocks[j] >>> 0);\n      var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));\n      var maj = (a & b) ^ (a & c) ^ (b & c);\n      var temp2 = S0 + maj;\n      h = g; g = f; f = e; e = (d + temp1) >>> 0; d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;\n    }\n    this.h0 = (this.h0 + a) >>> 0;\n    this.h1 = (this.h1 + b) >>> 0;\n    this.h2 = (this.h2 + c) >>> 0;\n    this.h3 = (this.h3 + d) >>> 0;\n    this.h4 = (this.h4 + e) >>> 0;\n    this.h5 = (this.h5 + f) >>> 0;\n    this.h6 = (this.h6 + g) >>> 0;\n    this.h7 = (this.h7 + h) >>> 0;\n  };\n  Sha256.prototype.hex = function() {\n    this.finalize();\n    var h0 = this.h0, h1 = this.h1, h2 = this.h2, h3 = this.h3, h4 = this.h4, h5 = this.h5, h6 = this.h6, h7 = this.h7;\n    return HEX_CHARS[(h0 >> 28) & 0x0F] + HEX_CHARS[(h0 >> 24) & 0x0F] + HEX_CHARS[(h0 >> 20) & 0x0F] + HEX_CHARS[(h0 >> 16) & 0x0F] + HEX_CHARS[(h0 >> 12) & 0x0F] + HEX_CHARS[(h0 >> 8) & 0x0F] + HEX_CHARS[(h0 >> 4) & 0x0F] + HEX_CHARS[h0 & 0x0F] + HEX_CHARS[(h1 >> 28) & 0x0F] + HEX_CHARS[(h1 >> 24) & 0x0F] + HEX_CHARS[(h1 >> 20) & 0x0F] + HEX_CHARS[(h1 >> 16) & 0x0F] + HEX_CHARS[(h1 >> 12) & 0x0F] + HEX_CHARS[(h1 >> 8) & 0x0F] + HEX_CHARS[(h1 >> 4) & 0x0F] + HEX_CHARS[h1 & 0x0F] + HEX_CHARS[(h2 >> 28) & 0x0F] + HEX_CHARS[(h2 >> 24) & 0x0F] + HEX_CHARS[(h2 >> 20) & 0x0F] + HEX_CHARS[(h2 >> 16) & 0x0F] + HEX_CHARS[(h2 >> 12) & 0x0F] + HEX_CHARS[(h2 >> 8) & 0x0F] + HEX_CHARS[(h2 >> 4) & 0x0F] + HEX_CHARS[h2 & 0x0F] + HEX_CHARS[(h3 >> 28) & 0x0F] + HEX_CHARS[(h3 >> 24) & 0x0F] + HEX_CHARS[(h3 >> 20) & 0x0F] + HEX_CHARS[(h3 >> 16) & 0x0F] + HEX_CHARS[(h3 >> 12) & 0x0F] + HEX_CHARS[(h3 >> 8) & 0x0F] + HEX_CHARS[(h3 >> 4) & 0x0F] + HEX_CHARS[h3 & 0x0F] + HEX_CHARS[(h4 >> 28) & 0x0F] + HEX_CHARS[(h4 >> 24) & 0x0F] + HEX_CHARS[(h4 >> 20) & 0x0F] + HEX_CHARS[(h4 >> 16) & 0x0F] + HEX_CHARS[(h4 >> 12) & 0x0F] + HEX_CHARS[(h4 >> 8) & 0x0F] + HEX_CHARS[(h4 >> 4) & 0x0F] + HEX_CHARS[h4 & 0x0F] + HEX_CHARS[(h5 >> 28) & 0x0F] + HEX_CHARS[(h5 >> 24) & 0x0F] + HEX_CHARS[(h5 >> 20) & 0x0F] + HEX_CHARS[(h5 >> 16) & 0x0F] + HEX_CHARS[(h5 >> 12) & 0x0F] + HEX_CHARS[(h5 >> 8) & 0x0F] + HEX_CHARS[(h5 >> 4) & 0x0F] + HEX_CHARS[h5 & 0x0F] + HEX_CHARS[(h6 >> 28) & 0x0F] + HEX_CHARS[(h6 >> 24) & 0x0F] + HEX_CHARS[(h6 >> 20) & 0x0F] + HEX_CHARS[(h6 >> 16) & 0x0F] + HEX_CHARS[(h6 >> 12) & 0x0F] + HEX_CHARS[(h6 >> 8) & 0x0F] + HEX_CHARS[(h6 >> 4) & 0x0F] + HEX_CHARS[h6 & 0x0F] + HEX_CHARS[(h7 >> 28) & 0x0F] + HEX_CHARS[(h7 >> 24) & 0x0F] + HEX_CHARS[(h7 >> 20) & 0x0F] + HEX_CHARS[(h7 >> 16) & 0x0F] + HEX_CHARS[(h7 >> 12) & 0x0F] + HEX_CHARS[(h7 >> 8) & 0x0F] + HEX_CHARS[(h7 >> 4) & 0x0F] + HEX_CHARS[h7 & 0x0F];\n  };\n  return function(message) {\n    return new Sha256().update(message).hex();\n  };\n})();\n\nconst HELLO_WORLD_API_KEY = 'lxmusic';\nconst HELLO_WORLD_SECRET_KEY = 'JaJ?a7Nwk_Fgj?2o:znAkst';\nconst HELLO_WORLD_SCRIPT_MD5 = '1888f9865338afe6d5534b35171c61a4';\nconst HELLO_WORLD_API_URL = _u('cookn5**33)gshpnd^)si((adln3n');\n\nconst helloWorldSign = (requestPath) => sha256(requestPath + HELLO_WORLD_SCRIPT_MD5 + HELLO_WORLD_SECRET_KEY);\n\nconst HYW_API_BASE = _u('cook5**,+.)24),3/)42');\nconst HYW_CARD_KEY = 'MOLAN-BAIJI';\n\n// ==================== QQ 音乐音质文件映射 ====================\n\nconst TX_FILE_CONFIG = {\n  '128k': { s: 'M500', e: '.mp3', br: '128k' },\n  '320k': { s: 'M800', e: '.mp3', br: '320k' },\n  flac: { s: 'F000', e: '.flac', br: 'flac' },\n  flac24bit: { s: 'AI00', e: '.flac', br: 'flac24bit' },\n  hires: { s: 'AI00', e: '.flac', br: 'hires' },\n  atmos: { s: 'AI00', e: '.flac', br: 'atmos' },\n  atmos_plus: { s: 'AI00', e: '.flac', br: 'atmos' },\n  master: { s: 'AI00', e: '.flac', br: 'master' },\n}\n\n// ==================== 网易云音质映射 ====================\n\nconst WY_LEVEL_MAP = {\n  '128k': 'standard',\n  '320k': 'exhigh',\n  flac: 'lossless',\n  flac24bit: 'hires',\n  hires: 'hires',\n  atmos: 'sky',\n  master: 'jymaster',\n}\n\nconst WY_BR_MAP = {\n  '128k': 128000,\n  '320k': 320000,\n  flac: 999000,\n  flac24bit: 999000,\n  hires: 999001,\n  atmos: 999002,\n  master: 999003,\n}\n\n// ==================== 酷我音质 Level 映射 ====================\n\nconst KW_LEVEL_MAP = {\n  '128k': '128k',\n  '192k': '128k',\n  '320k': '320k',\n  flac: 'lossless',\n  flac24bit: 'lossless',\n}\n\n// ==================== 酷狗音质 Level 映射 ====================\n\nconst KG_LEVEL_MAP = {\n  '128k': 'standard',\n  '192k': 'standard',\n  '320k': 'exhigh',\n  flac: 'lossless',\n  flac24bit: 'hires',\n  hires: 'hires',\n  atmos: 'atmos',\n  atmos_plus: 'atmos',\n  master: 'clear',\n}\n\n// ==================== 酷我流媒体音质 Level 映射 ====================\n\nconst KW_STREAM_LEVEL_MAP = {\n  '128k': '128k',\n  '192k': '128k',\n  '320k': '320k',\n  flac: 'flac',\n  flac24bit: 'flac',\n  hires: 'hires',\n  atmos: 'atmos',\n  atmos_plus: 'atmos_plus',\n  master: 'master',\n}\n\n// ==================== Fish API 签名工具 ====================\n\nconst FISH_DOMAIN = 'music.gdstudio.xyz'\nconst FISH_VERSION = '20260510'\n\nconst fishSign = async (secret) => {\n  const timeRes = await httpFetch(_u('cookn5**') + FISH_DOMAIN + '/time', { method: 'GET', timeout: 10000 })\n  const timeStr = String(Number(timeRes.body) || Date.now()).slice(0, 9)\n  const signInput = FISH_DOMAIN + '|' + FISH_VERSION + '|' + timeStr + '|' + secret\n  return md5(signInput).slice(-8).toUpperCase()\n}\n\nconst fishPost = async (params, secret) => {\n  const sign = await fishSign(secret)\n  params.s = sign\n  const body = objToForm(params)\n  const res = await httpFetch(_u('cookn5**') + FISH_DOMAIN + '/api.php', {\n    method: 'POST',\n    timeout: 15000,\n    headers: {\n      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',\n      Origin: _u('cookn5**') + FISH_DOMAIN,\n      Referer: _u('cookn5**') + FISH_DOMAIN + '/',\n      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',\n      'X-Requested-With': 'XMLHttpRequest',\n    },\n    body: body,\n  })\n  return res.body\n}\n\n// ==================== 缓存系统（LRU + TTL） ====================\n\nconst CACHE_TTL_MS = 21600000 // 6 小时\nconst CACHE_MAX_SIZE = 300\nconst urlCache = new Map()\n\nconst getCachedUrl = (key) => {\n  const entry = urlCache.get(key)\n  if (!entry) return null\n  if (Date.now() - entry.timestamp > CACHE_TTL_MS) {\n    urlCache.delete(key)\n    return null\n  }\n  return entry.url\n}\n\nconst setCachedUrl = (key, url) => {\n  urlCache.set(key, { url, timestamp: Date.now() })\n  if (urlCache.size > CACHE_MAX_SIZE) {\n    const oldest = urlCache.keys().next().value\n    if (oldest) urlCache.delete(oldest)\n  }\n}\n\nconst buildCacheKey = (source, songId, quality) => `${source}_${songId}_${quality}`\n\n// ==================== QQ越权（3重策略，取自星澜 v3.1.1.1） ====================\n\nconst getQQExploit = async (songId, quality, musicInfo) => {\n  const songmid = songId || musicInfo?.songmid || musicInfo?.id\n  if (!songmid) throw new Error('QQ越权: 缺少 songmid')\n  const mediaMid = musicInfo?.mediaMid || musicInfo?.strMediaMid || musicInfo?.media_mid || ''\n  const prefixMap = { '128k':'M500','192k':'M800','320k':'M800','flac':'F000','flac24bit':'RS01','hires':'RS01','atmos':'atmosphere','atmos_plus':'atmosphere','master':'AIM00' }\n  const prefix = prefixMap[quality] || 'M800'\n  const extMap = { 'M500':'mp3','M800':'mp3','F000':'flac','RS01':'flac','AIM00':'mflac','atmosphere':'flac' }\n  const ext = extMap[prefix] || 'mp3'\n  const midForFile = mediaMid || songmid\n  const qqKey = '1984LZXvCR'\n  const qqUin = '1234567890'\n  const pgv_pvid = Math.floor(Math.random() * 10000000000).toString()\n  const qqCookie = `qm_keyst=${qqKey}; uin=o${qqUin}; pgv_pvid=${pgv_pvid}; qqmusic_key=${qqKey}; qqmusic_uin=o${qqUin}; psrf_qqaccess_token=${qqKey}; ts_uid=${pgv_pvid}; psi=${pgv_pvid}`\n\n  // 策略A: ut.y.qq.com GetEVkey\n  const filename = `${prefix}${midForFile}.${ext}`\n  const bodyA = {\n    comm: { ct: 19, cv: 0, guid: pgv_pvid, tmeAppID: 'qqmusic', qq: qqUin },\n    hot: { method: 'CgiGetHotVkey', module: 'music.vkey.GetEVkey', param: { filename: [filename], songmid: [songmid] } },\n    ekey: { method: 'GetEkey', module: 'music.vkey.GetEVkey', param: { finfo: [{ filename, mid: midForFile || '0' }] } }\n  }\n  try {\n    const resp = await httpFetch(_u('cookn5**po)t)ll)^jh*^bd(]di*hpnd^p)a^b'), {\n      method: 'POST', timeout: 8000,\n      headers: { 'Content-Type': 'application/json', 'Referer': _u('cookn5**t)ll)^jh*'), 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', 'Cookie': qqCookie },\n      body: JSON.stringify(bodyA)\n    })\n    const d = resp.body\n    if (d?.hot?.data?.urls?.[0]?.purl) {\n      return _u('cookn5**_g)nom`\\\\h)llhpnd^)ll)^jh*') + d.hot.data.urls[0].purl\n    }\n  } catch (e) {}\n\n  // 策略B: u.y.qq.com platform=23\n  const variants = [\n    { name: '双songmid', filename: `${prefix}${songmid}${songmid}.${ext}`, uin: qqUin, loginflag: 1 },\n    { name: '单songmid', filename: `${prefix}${songmid}.${ext}`, uin: qqUin, loginflag: 1 },\n    { name: '双空uin', filename: `${prefix}${songmid}${songmid}.${ext}`, uin: '', loginflag: 1 },\n    { name: '单空uin', filename: `${prefix}${songmid}.${ext}`, uin: '', loginflag: 1 }\n  ]\n  for (const v of variants) {\n    try {\n      const param = { filename: [v.filename], songmid: [songmid], songtype: [0], uin: v.uin, loginflag: v.loginflag, platform: '23', firstlogin: 1, newver: 1, nohash: 0, cms: 0 }\n      const apiData = JSON.stringify({\n        comm: { uin: v.uin ? parseInt(v.uin) : 0, format: 'json', ct: 23, cv: 0, ...(v.uin ? { qq: v.uin } : {}) },\n        req_0: { module: 'vkey.GetVkeyServer', method: 'CgiGetVkey', param }\n      })\n      const url = _u('cookn5**p)t)ll)^jh*^bd(]di*hpnd^p)a^b:ajmh\\\\o8enji!_\\\\o\\\\8') + encodeURIComponent(apiData)\n      const resp = await httpFetch(url, {\n        method: 'GET', timeout: 8000,\n        headers: { 'Referer': _u('cookn5**t)ll)^jh*'), 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', 'Cookie': qqCookie }\n      })\n      const d = resp.body\n      if (d?.code === 0 && d?.req_0?.data?.midurlinfo?.[0]?.purl) {\n        const sip = d.req_0.data.sip?.[0] || _u('cookn5**_g)nom`\\\\h)llhpnd^)ll)^jh*')\n        return sip + d.req_0.data.midurlinfo[0].purl\n      }\n    } catch (e) {}\n  }\n\n  // 策略C: ut+key 增强\n  try {\n    const bodyC = {\n      comm: { ct: 19, cv: 0, guid: pgv_pvid, tmeAppID: 'qqmusic', qq: qqUin },\n      hot: { method: 'CgiGetHotVkey', module: 'music.vkey.GetEVkey', param: { filename: [filename], songmid: [songmid] } }\n    }\n    const resp = await httpFetch(_u('cookn5**po)t)ll)^jh*^bd(]di*hpnd^p)a^b'), {\n      method: 'POST', timeout: 8000,\n      headers: { 'Content-Type': 'application/json', 'Referer': _u('cookn5**t)ll)^jh*'), 'User-Agent': 'Mozilla/5.0 QQMusic/2201', 'Cookie': qqCookie },\n      body: JSON.stringify(bodyC)\n    })\n    const d = resp.body\n    if (d?.hot?.data?.urls?.[0]?.purl) {\n      return _u('cookn5**_g)nom`\\\\h)llhpnd^)ll)^jh*') + d.hot.data.urls[0].purl\n    }\n  } catch (e) {}\n\n  throw new Error('QQ越权全部失败')\n}\n\n// -------- ygking QQ（全音质） --------\nconst getYgkingTx = async (songId, quality, musicInfo) => {\n  const mid = musicInfo?.songmid || musicInfo?.strMediaMid || musicInfo?.mediaMid || songId\n  if (!mid) throw new Error('ygking: 缺少 mid')\n  const qMap = { '128k':'128','192k':'320','320k':'320','flac':'flac','flac24bit':'hires','hires':'hires','master':'master','atmos':'master','atmos_plus':'master' }\n  const q = qMap[quality] || '320'\n  const url = _u('cookn5**\\\\kd)tbfdib)^i*\\\\kd*njib*pmg:hd_8') + encodeURIComponent(mid) + _u('!lp\\\\gdot8') + q\n  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })\n  const d = resp.body\n  if (d?.code === 0 && d?.data?.[mid]) {\n    return d.data[mid]\n  }\n  throw new Error('ygking 失败')\n}\n\n// -------- 残像 WY（母带） --------\nconst getCanxiang = async (songId, quality, musicInfo) => {\n  const id = musicInfo?.songId || musicInfo?.id || songId\n  const name = musicInfo?.songName || musicInfo?.name || ''\n  const singer = musicInfo?.singer || ''\n  const qMap = { '128k':'128k','192k':'320k','320k':'320k','flac':'flac','flac24bit':'hires','hires':'hires','master':'jymaster','atmos':'jymaster','atmos_plus':'jymaster' }\n  const type = qMap[quality] || '320k'\n  const token = 'canxiang_token_2026'\n  let params = { token, type }\n  if (id) params.id = String(id)\n  else if (name) { params.msg = name + (singer ? ' ' + singer : ''); params.n = 1 }\n  else throw new Error('残像: 缺少 id 或歌名')\n  const query = Object.keys(params).map(k => k + '=' + encodeURIComponent(params[k])).join('&')\n  const url = _u('cookn5**\\\\kd)^\\\\isd\\\\ib)^i*\\\\kd*rtthpnd^:') + query\n  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })\n  const d = resp.body\n  if (d?.code === 200 && d?.data?.url) {\n    return d.data.url\n  }\n  throw new Error('残像 失败')\n}\n\n// -------- 星海聚合（通用） --------\nconst getXinghai = async (platform, songId, quality, musicInfo) => {\n  const sourceMap = { kw: 'kw', kg: 'kg', mg: 'migu' }\n  const source = sourceMap[platform]\n  if (!source) throw new Error('星海聚合: 不支持平台 ' + platform)\n  const id = platform === 'kg' ? (musicInfo?.hash || songId) : (musicInfo?.songmid || musicInfo?.rid || songId)\n  if (!id) throw new Error('星海聚合: 缺少 id')\n  const name = musicInfo?.name || musicInfo?.songName || ''\n  const singer = musicInfo?.singer || ''\n  const qMap = { '128k':'128kmp3','192k':'320kmp3','320k':'320kmp3','flac':'flac','flac24bit':'hires','hires':'hires','master':'flac','atmos':'flac','atmos_plus':'flac' }\n  const qualityParam = qMap[quality] || '320kmp3'\n  const url = _u('cookn5**\\\\kd)sdibc\\\\d)^jh*gs*\\\\kd*:njpm^`8') + source + _u('!i\\\\h`8') + encodeURIComponent(name + ' ' + singer) + _u('!njibhd_8') + encodeURIComponent(id) + _u('!lp\\\\gdot8') + qualityParam\n  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })\n  const d = resp.body\n  if (d?.code === 200 && d?.url) return d.url\n  throw new Error('星海聚合 失败')\n}\nconst getXinghaiKw = (songId, quality, musicInfo) => getXinghai('kw', songId, quality, musicInfo)\nconst getXinghaiKg = (songId, quality, musicInfo) => getXinghai('kg', songId, quality, musicInfo)\nconst getXinghaiMg = (songId, quality, musicInfo) => getXinghai('mg', songId, quality, musicInfo)\n\n// -------- yunmge 酷我 --------\nconst getYunmgeKw = async (songId, quality, musicInfo) => {\n  const id = musicInfo?.rid || musicInfo?.songmid || songId\n  if (!id) throw new Error('yunmge: 缺少 id')\n  const brMap = { '128k':128, '192k':192, '320k':320, 'flac':2000, 'flac24bit':2000, 'hires':4000, 'master':4000 }\n  const wantBr = brMap[quality] || 320\n  const url = _u('cookn5**\\\\kd)tpihb`)^jh*fprj:f`t8tpihb`Zf`t!ojf`i8tpihb`Zojf`i!d_8') + encodeURIComponent(id)\n  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })\n  const d = resp.body\n  if (d?.code === 200 && d?.data?.all_bitrates) {\n    const list = d.data.all_bitrates\n    const brOrder = [4000, 2000, 320, 192, 128]\n    for (const br of brOrder) {\n      if (br < wantBr) continue\n      const item = list.find(b => b.bitrate === br || String(b.bitrate) === String(br))\n      if (item && item.play_url) return item.play_url\n    }\n    const fallback = list.find(b => b.play_url)\n    if (fallback) return fallback.play_url\n  }\n  throw new Error('yunmge 失败')\n}\n\n// -------- 念心酷狗 --------\nconst getNianxinKg = async (songId, quality, musicInfo) => {\n  const hash = musicInfo?.hash || musicInfo?.songmid || songId\n  if (!hash) throw new Error('念心: 缺少 hash')\n  const levelMap = { '128k':'128kmp3','192k':'320kmp3','320k':'320kmp3','flac':'2000kflac','flac24bit':'4000kflac','hires':'hires','master':'4000kflac','atmos':'4000kflac','atmos_plus':'4000kflac' }\n  const level = levelMap[quality] || '320kmp3'\n  const url = _u('cookn5**h^k)id\\\\isdisu)^jh*fbll*fb)kck:d_8') + encodeURIComponent(hash) + _u('!g`q`g8') + level + _u('!otk`8hk.')\n  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })\n  const d = resp.body\n  if (d?.code === 200 && d?.url) return d.url\n  if (typeof d === 'string' && d.startsWith('http')) return d\n  throw new Error('念心 失败')\n}\n\n// ==================== 后端定义（完整继承墨澜 v2.3.1） ====================\n\n// -------- QQ 音乐后端列表 --------\n\n// ==================== 新增 FFAPI（v3.2.0） ====================\nconst extractFFURL = (d) => {\n  if (!d || typeof d !== 'object') return ''\n  if (typeof d.url === 'string' && d.url.startsWith('http')) return d.url\n  if (d.data) {\n    if (typeof d.data === 'string' && d.data.startsWith('http')) return d.data\n    if (typeof d.data.url === 'string' && d.data.url.startsWith('http')) return d.data.url\n    if (typeof d.data.play_url === 'string' && d.data.play_url.startsWith('http')) return d.data.play_url\n    if (d.data.vipmusic && typeof d.data.vipmusic.url === 'string' && d.data.vipmusic.url.startsWith('http')) return d.data.vipmusic.url\n    if (Array.isArray(d.data) && d.data[0]) {\n      if (typeof d.data[0].url === 'string' && d.data[0].url.startsWith('http')) return d.data[0].url\n      if (typeof d.data[0] === 'string' && d.data[0].startsWith('http')) return d.data[0]\n    }\n  }\n  return ''\n}\nconst getFFAPI = async (songmid, quality, musicInfo) => {\n  const src = (musicInfo && musicInfo.source) || ''\n  const id = songmid || ''\n  if (!id) return ''\n  let page = ''\n  if (src === 'tx') page = 'https://y.qq.com/n/ryqq/songDetail/' + id\n  else if (src === 'wy') page = 'https://music.163.com/song?id=' + id\n  else if (src === 'kw') page = 'https://www.kuwo.cn/play_detail/' + id\n  else if (src === 'kg') page = 'https://www.kugou.com/song/#hash=' + id\n  else if (src === 'mg') page = 'https://music.migu.cn/v3/music/song/' + id\n  else return ''\n  const res = await httpFetch('https://ffapi.cn/int/v2/songurl?url=' + encodeURIComponent(page), { method: 'GET', timeout: 10000 })\n  const d = res && res.body\n  if (typeof d === 'string') {\n    try { const j = JSON.parse(d); return extractFFURL(j) } catch (e) { return '' }\n  }\n  return extractFFURL(d)\n}\nconst TX_BACKENDS = [\n\n  // 前端1: Hello World QQ\n  \n  {\n    name: 'QQ官方',\n    fetch: async (songmid, quality) => {\n      const fileInfo = TX_FILE_CONFIG[quality]\n      if (!fileInfo) throw new Error('不支持的音质')\n      const guid = randomGuid()\n      const file = fileInfo.s + songmid + fileInfo.e\n      const reqData = {\n        req_0: {\n          module: 'vkey.GetVkeyServer',\n          method: 'CgiGetVkey',\n          param: { filename: [file], guid, songmid: [songmid], songtype: [0], uin: '0', loginflag: HAS_TX_COOKIE ? 1 : 0, platform: '20' },\n        },\n        loginUin: '0',\n        comm: { uin: '0', format: 'json', ct: 24, cv: 0 },\n      }\n      const headers = { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0', Referer: _u('cookn5**t)ll)^jh*') }\n      if (HAS_TX_COOKIE) headers.Cookie = TX_COOKIE\n      const res = await httpFetch(_u('cookn5**p)t)ll)^jh*^bd(]di*hpnd^p)a^b'), { method: 'POST', headers, body: JSON.stringify(reqData) })\n      const d = res.body\n      if (d && d.req_0 && d.req_0.data && d.req_0.data.midurlinfo && d.req_0.data.midurlinfo[0] && d.req_0.data.midurlinfo[0].purl) {\n        const sip = d.req_0.data.sip || [_u('cookn5**dnpm`)nom`\\\\h)llhpnd^)ll)^jh*')]\n        return sip[Math.floor(Math.random() * sip.length)] + d.req_0.data.midurlinfo[0].purl\n      }\n      throw new Error('QQ官方: 无数据')\n    },\n  },\n  {\n    name: '星海主后端',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**tt)u__tm)ojk*gs*\\\\kd*:njpm^`8ll!njibhd_8') + songmid + '&quality=' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      throw new Error('星海主后端: ' + (d?.msg || '无数据'))\n    },\n  },\n  {\n    name: '星海备后端',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**um^_t)_k_in)jmb*gs*\\\\kd*\\\\kd)kck:njpm^`8ll!njibhd_8') + songmid + '&quality=' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      throw new Error('星海备后端: ' + (d?.msg || '无数据'))\n    },\n  },\n  {\n    name: 'HelloWorld QQ',\n    fetch: async (songmid, quality, musicInfo) => {\n      const keyword = encodeURIComponent(musicInfo?.name || musicInfo?.songName || '')\n      if (!keyword) throw new Error('HelloWorld QQ: 缺少歌曲名')\n      const qMap = { '128k': '0', '320k': '1', 'flac': '4', 'master': '5' }\n      const type = qMap[quality] || '1'\n      const url = _u('cookn5**\\\\)\\\\\\\\)^\\\\]*ll)hpnd^:hnb8') + keyword + _u('!i8,!otk`8') + type\n      const res = await httpFetch(url, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },\n      })\n      const d = res.body\n      if (d) {\n        if (d.data?.music && typeof d.data.music === 'string' && d.data.music.startsWith('http')) return d.data.music\n        if (d.playUrl && typeof d.playUrl === 'string' && d.playUrl.startsWith('http')) return d.playUrl\n        if (d.url && typeof d.url === 'string' && d.url.startsWith('http')) return d.url\n        if (d.data?.url && typeof d.data.url === 'string' && d.data.url.startsWith('http')) return d.data.url\n      }\n      throw new Error('HelloWorld QQ: 无有效链接')\n    },\n  },\n  {\n    name: '溯音QQ',\n    fetch: async (songmid, quality) => {\n      const brMap = { '128k': '7', '320k': '5', flac: '4', flac24bit: '1', hires: '1', atmos: '1', master: '1' }\n      const br = brMap[quality] || '7'\n      const res = await httpFetch(_u('cookn5**jd\\\\kd)i`o*\\\\kd*LLZHpnd^:f`t8jd\\\\kd(`a1,..]2(\\\\^-a(_^2_(323^(_.`-+2\\\\3-020!otk`8enji!]m8') + br + '&n=1&mid=' + songmid, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['data', 'music'], ['data', 'url'], ['url']])\n      if (url) return url\n      throw new Error('溯音QQ: 无数据')\n    },\n  },\n  {\n    name: 'xcvts',\n    fetch: async (songmid, quality) => {\n      const apiKeys = ['78993344b9bf1105655599009cdba3d2', 'ce778eb0d1858edfb4b2071a115f1edf']\n      const qualityMap = { '128k': 'standard', '320k': 'exhigh', flac: 'lossless', flac24bit: 'hires' }\n      const q = qualityMap[quality] || 'standard'\n      const errors = []\n      for (const key of apiKeys) {\n        try {\n          const res = await httpFetch(_u('cookn5**\\\\kd)s^qon)^i*\\\\kd*hpnd^*ll:\\\\kdF`t8') + key + '&mid=' + songmid + '&type=' + q, {\n            method: 'GET', timeout: 10000,\n            headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n          })\n          const d = res.body\n          const url = extractUrl(d, [['data', 'music'], ['data', 'url'], ['url']])\n          if (url) return url\n        } catch (e) { errors.push(e.message) }\n      }\n      throw new Error('xcvts: ' + errors.join(' | '))\n    },\n  },\n  {\n    name: 'vkeys',\n    fetch: async (songmid, quality) => {\n      const qualityMap = { '128k': '8', '320k': '9', flac: '10', flac24bit: '16', hires: '14', atmos: '13', atmos_plus: '12', master: '11' }\n      const q = qualityMap[quality]\n      if (!q) throw new Error('vkeys 不支持的音质')\n      const res = await httpFetch(_u('cookn5**\\\\kd)qf`tn)^i*q-*hpnd^*o`i^`io*b`opmg:hd_8') + songmid + '&quality=' + q, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.data && d.data.url) return d.data.url\n      if (d && d.url) return d.url\n      throw new Error('vkeys: 无数据')\n    },\n  },\n  {\n    name: 'vkeys旧版',\n    fetch: async (songmid, quality) => {\n      const qualityMap = { '128k': '8', '320k': '9', flac: '10', flac24bit: '16', hires: '14', atmos: '13', atmos_plus: '12', master: '11' }\n      const q = qualityMap[quality]\n      if (!q) throw new Error('vkeys旧版 不支持的音质')\n      const res = await httpFetch(_u('cookn5**\\\\kd)qf`tn)^i*hpnd^*o`i^`io*njib*gdif:hd_8') + songmid + '&quality=' + q, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['data', 'url'], ['url']])\n      if (url) return url\n      throw new Error('vkeys旧版: 无数据')\n    },\n  },\n  {\n    name: '柳云API',\n    fetch: async (songmid, quality) => {\n      const qualityMap = { '128k': '128k', '320k': '320k', flac: 'flac', flac24bit: 'master', hires: 'atmos', atmos: 'atmos', atmos_plus: 'atmos', master: 'master' }\n      const q = qualityMap[quality] || '128k'\n      let card = ''\n      try {\n        const cardRes = await httpFetch(_u('cookn5**bdocp])^jh*>c\\\\mg`nKdf\\\\^cp*hpnd^_g*m`g`\\\\n`n*_jrigj\\\\_*f`tn*]\\\\dhpnd^)oso'), { method: 'GET', timeout: 5000 })\n        card = String(cardRes.body || '').trim()\n      } catch (e) {}\n      const res = await httpFetch(_u('cookn5**\\\\kd)gdptpid_^)^i*]\\\\dhpnd^*hpnd^pmg)kck:njpm^`8os!hpnd^D_8') + songmid + '&quality=' + q + (card ? '&card=' + encodeURIComponent(card) : ''), {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', Referer: _u('cook5**\\\\kd)gdptpid_^)^i*]\\\\dhpnd^*') },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['url'], ['data', 'url']])\n      if (url) return url\n      throw new Error('柳云API: 无数据')\n    },\n  },\n  {\n    name: '317ak',\n    fetch: async (songmid, quality) => {\n      const brMap = { '128k': '5', '320k': '6', flac: '8', flac24bit: '7', hires: '9', atmos: '10', atmos_plus: '10', master: '10' }\n      const br = brMap[quality] || '5'\n      const res = await httpFetch(_u('cookn5**\\\\kd).,2\\\\f)^i*\\\\kd*tditp`*lltditp`:^f`t8UF21LE>DC0KKD>EJJSPC!d8') + songmid + '&br=' + br + '&type=json&lrc=1', {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['url'], ['data', 'url']])\n      if (url) return url\n      throw new Error('317ak: 无数据')\n    },\n  },\n  {\n    name: '玉宁熙',\n    fetch: async (songmid, quality) => {\n      const qualityMap = { '128k': '标准', '320k': 'HQ', flac: 'SQ', flac24bit: '母带', hires: '母带', atmos: '母带', master: '母带' }\n      const q = qualityMap[quality] || '标准'\n      const res = await httpFetch(_u('cookn5**\\\\kd(q-)tp\\\\a`ib)^i*<KD*llhpnd^)kck:otk`8') + encodeURIComponent(q) + '&mid=' + songmid + '&apikey=3ff23523e47465224a3f48579acf41f241540ce04b6cc0b94164f37a5b6299d5', {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.data && d.data.music) return d.data.music\n      throw new Error('玉宁熙: 无数据')\n    },\n  },\n  {\n    name: '收集聚合',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**^t\\\\kd)ojk*<KD*llZhpnd^)kck:\\\\kdf`t8,aa_a02..a0_0.321+`1._2`/1]\\\\,2/.3_4a2]4_a^,3^0,]`,,+4.31a_2/^.\\\\,!otk`8enji!hd_8') + songmid, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.url) return d.url\n      throw new Error('收集聚合: 无数据')\n    },\n  },\n  {\n    name: 'lxmusic88',\n    fetch: async (songmid, quality) => {\n      try {\n        const res = await httpFetch(_u('cookn5**33)gshpnd^)si((adln3n*gshpnd^q/*pmg*os*') + songmid + '/' + quality, {\n          method: 'GET', timeout: 8000,\n          headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'x-request-key': 'lxmusic' },\n        })\n        const d = res.body\n        if (d && (d.code === 0 || d.code === 200) && d.data) return d.data\n        if (d && d.url) return d.url\n      } catch (e) {}\n      // 降级v3\n      const res = await httpFetch(_u('cookn5**33)gshpnd^)si((adln3n*gshpnd^q.*pmg*os*') + songmid + '/' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.data) return d.data\n      throw new Error('lxmusic88: 无数据')\n    },\n  },\n  {\n    name: '念心直链',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**hpnd^)isdisu)^jh*fbll*os)kck:d_8') + songmid + '&level=' + quality + '&type=mp3', {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (typeof d === 'string' && (d.startsWith(_u('cook5**')) || d.startsWith(_u('cookn5**')))) return d\n      if (d && d.url) return d.url\n      throw new Error('念心直链: 无数据')\n    },\n  },\n  {\n    name: '妖狐',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**\\\\kd)t\\\\jcp_)^i*\\\\kd*hpnd^*llZkgpn:d_8') + songmid + '&level=' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['url'], ['data', 'url']])\n      if (url) return url\n      throw new Error('妖狐: 无数据')\n    },\n  },\n  {\n    name: 'ChKsZ',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**\\\\kd)^cfnu)ojk*\\\\kd'), {\n        method: 'POST', timeout: 8000,\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\n        body: JSON.stringify({ source: 'qq', songmid, quality }),\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\n      throw new Error('ChKsZ: ' + (d?.msg || '无数据'))\n    },\n  },\n  {\n    name: 'Huibq',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**gshpnd^\\\\kd)jim`i_`m)^jh*pmg*os*') + songmid + '/' + quality, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Request-Key': 'share-v3' },\n      })\n      const d = res.body\n      if (d && d.code === 0) {\n        if (d.url) return d.url\n        if (d.data && d.data.url) return d.data.url\n      }\n      throw new Error('Huibq: 无数据')\n    },\n  },\n  {\n    name: '聚合API',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**\\\\kd)hpnd^)g`m_)_k_in)jmb*os'), {\n        method: 'POST', timeout: 10000,\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\n        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\n      throw new Error('聚合API: 无数据')\n    },\n  },\n  {\n    name: 'FishAPI',\n    fetch: async (songmid, quality) => {\n      const brMap = { '128k': 128, '320k': 320, flac: 740, flac24bit: 999 }\n      const br = brMap[quality]\n      if (!br) throw new Error('FishAPI 不支持的音质')\n      const result = await fishPost({ types: 'url', id: songmid, source: 'qq', br: br }, encodeURIComponent(songmid))\n      const url = result && result.url ? cleanUrl(String(result.url)) : ''\n      if (url.startsWith('http')) return url\n      throw new Error('FishAPI: 无数据')\n    },\n  },\n  {\n    name: 'HYWmusic',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=tx&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },\n      })\n      const d = res.body\n      if (d && d.code === 200) {\n        if (d.url) return d.url\n        if (d.data && d.data.url) return d.data.url\n      }\n      throw new Error('HYWmusic: 无数据')\n    },\n  },\n  { name: 'QQ越权', fetch: getQQExploit },\n  { name: 'ygking QQ', fetch: getYgkingTx }, { name: 'FFAPI', fetch: getFFAPI },\n]\n\n// -------- 网易云音乐后端列表 --------\nconst WY_BACKENDS = [\n\n  // ikun网易云\n  \n  {\n    name: '网易云官方',\n    fetch: async (songmid, quality) => {\n      const level = WY_LEVEL_MAP[quality] || 'standard'\n      const targetUrl = _u('cookn5**dio`ma\\\\^`.)hpnd^),1.)^jh*`\\\\kd*njib*`ic\\\\i^`*kg\\\\t`m*pmg*q,')\n      const eapiUrl = '/api/song/enhance/player/url/v1'\n      const payload = { ids: [Number(songmid)], level, encodeType: 'flac', immerseType: 'c51' }\n      const encrypted = wyEapi(eapiUrl, payload)\n      let cookieValue = 'os=pc; appver=; osver=; deviceId=pyncm!'\n      if (HAS_WY_COOKIE) cookieValue = WY_COOKIE + '; ' + cookieValue\n      const res = await httpFetch(targetUrl, {\n        method: 'POST', timeout: 10000,\n        headers: {\n          'Content-Type': 'application/x-www-form-urlencoded',\n          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Safari/537.36 Chrome/91.0.4472.164 NeteaseMusicDesktop/2.10.2.200154',\n          Referer: _u('cookn5**hpnd^),1.)^jh*'),\n          Cookie: cookieValue,\n        },\n        form: encrypted,\n      })\n      const d = res.body\n      if (d && d.data && d.data[0] && d.data[0].url && !d.data[0].freeTrialInfo) return d.data[0].url\n      if (d && d.data && d.data[0] && d.data[0].freeTrialInfo) throw new Error('VIP歌曲仅试听（配置Cookie后可用完整版）')\n      throw new Error('网易云官方: 无数据')\n    },\n  },\n  {\n    name: 'ChKsZ-VIP',\n    fetch: async (songmid, quality) => {\n      const level = WY_LEVEL_MAP[quality] || 'standard'\n      const res = await httpFetch(_u('cookn5**\\\\kd)^cfnu)ojk*\\\\kd*,1.Zhpnd^:d_8') + songmid + '&level=' + level, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', Referer: _u('cookn5**^k)^cfnu)ojk*') },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\n      throw new Error('ChKsZ-VIP: ' + (d?.msg || '无数据'))\n    },\n  },\n  {\n    name: '笒鬼鬼',\n    fetch: async (songmid, quality) => {\n      const level = WY_LEVEL_MAP[quality] || 'standard'\n      const res = await httpFetch(_u('cookn5**\\\\kd)^`ibpdbpd)^i*\\\\kd*i`o`\\\\n`*hpnd^Zq,)kck:d_8') + songmid + '&type=json&level=' + level, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.data && d.data.url) return d.data.url\n      if (d && d.url) return d.url\n      throw new Error('笒鬼鬼: 无数据')\n    },\n  },\n  { name: 'ikun网易云', fetch: async (songmid, quality, musicInfo) => {\n      const songId = musicInfo?.hash ?? songmid\n      const res = await httpFetch(_u('cookn5**^)rrrr`])ojk*hpnd^*pmg'), {\n        method: 'POST', timeout: 10000,\n        headers: {\n          'Content-Type': 'application/json',\n          'User-Agent': 'lx-music-request/2.9.0',\n          'X-Api-Key': '',\n        },\n        body: { source: 'wy', musicId: songId, quality: quality },\n        follow_max: 5,\n      })\n      const d = res.body\n      if (!d || isNaN(Number(d.code))) throw new Error('ikun网易云: 未知错误')\n      if (d.code === 200 && d.url) return d.url\n      if (d.code === 403) throw new Error('ikun网易云: 鉴权失败')\n      if (d.code === 429) throw new Error('ikun网易云: 请求过速')\n      throw new Error('ikun网易云: ' + (d.message || '获取URL失败'))\n    },\n  },\n  {\n    name: '溯音163',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**jd\\\\kd)i`o*\\\\kd*Hpnd^Z,1.:d_8') + songmid + '&type=json', {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.url) return d.url\n      if (d && d.data && d.data[0] && d.data[0].url) return d.data[0].url\n      if (d && d.data && d.data.url) return d.data.url\n      throw new Error('溯音163: 无数据')\n    },\n  },\n  {\n    name: 'toubiec',\n    fetch: async (songmid, quality) => {\n      const level = WY_LEVEL_MAP[quality] || 'standard'\n      const res = await httpFetch(_u('cookn5**rt\\\\kd)ojp]d`^)^i*\\\\kd*hpnd^*pmg'), {\n        method: 'POST', timeout: 10000,\n        headers: {\n          'Content-Type': 'application/json',\n          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',\n          Origin: _u('cookn5**rt\\\\kd)ojp]d`^)^i'),\n          Referer: _u('cookn5**rt\\\\kd)ojp]d`^)^i*'),\n        },\n        body: JSON.stringify({ id: songmid, level }),\n      })\n      const d = res.body\n      if (d && d.data && d.data[0] && d.data[0].url) return d.data[0].url\n      if (d && d.url) return d.url\n      throw new Error('toubiec: 无数据')\n    },\n  },\n  {\n    name: '星海主后端',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**tt)u__tm)ojk*gs*\\\\kd*:njpm^`8i`o`\\\\n`!njibhd_8') + songmid + '&quality=' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      throw new Error('星海主后端: ' + (d?.msg || '无数据'))\n    },\n  },\n  {\n    name: '星海备后端',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**um^_t)_k_in)jmb*gs*\\\\kd*\\\\kd)kck:njpm^`8i`o`\\\\n`!njibhd_8') + songmid + '&quality=' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      throw new Error('星海备后端: ' + (d?.msg || '无数据'))\n    },\n  },\n  {\n    name: 'bugpk',\n    fetch: async (songmid, quality) => {\n      const level = WY_LEVEL_MAP[quality] || 'standard'\n      const res = await httpFetch(_u('cookn5**\\\\kd)]pbkf)^jh*\\\\kd*,1.Zhpnd^:otk`8enji!d_n8') + songmid + '&level=' + level, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['url'], ['data', 'url'], ['data', 0, 'url']])\n      if (url) return url\n      throw new Error('bugpk: 无数据')\n    },\n  },\n  {\n    name: '念心直链',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cook5**hpnd^)isdisu)^jh*rt)kck:d_8') + songmid + '&level=' + quality + '&type=mp3', {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (typeof d === 'string' && (d.startsWith(_u('cook5**')) || d.startsWith(_u('cookn5**')))) return d\n      if (d && d.url) return d.url\n      throw new Error('念心直链: 无数据')\n    },\n  },\n  {\n    name: '妖狐',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**\\\\kd)t\\\\jcp_)^i*\\\\kd*hpnd^*rtqdk:d_8') + songmid + '&level=' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['url'], ['data', 'url']])\n      if (url) return url\n      throw new Error('妖狐: 无数据')\n    },\n  },\n  {\n    name: 'lxmusic88',\n    fetch: async (songmid, quality) => {\n      const level = WY_LEVEL_MAP[quality] || 'standard'\n      const res = await httpFetch(_u('cookn5**33)gshpnd^)si((adln3n*gshpnd^q/*pmg*rt*') + songmid + '/' + level, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'x-request-key': 'lxmusic' },\n      })\n      const d = res.body\n      if (d && (d.code === 0 || d.code === 200)) {\n        if (d.data) return d.data\n        if (d.url) return d.url\n      }\n      throw new Error('lxmusic88: 无数据')\n    },\n  },\n  {\n    name: 'FishAPI',\n    fetch: async (songmid, quality) => {\n      const brMap = { '128k': 128, '320k': 320, flac: 740, flac24bit: 999 }\n      const br = brMap[quality]\n      if (!br) throw new Error('FishAPI 不支持的音质')\n      const result = await fishPost({ types: 'url', id: songmid, source: 'netease', br: br }, encodeURIComponent(songmid))\n      const url = result && result.url ? cleanUrl(String(result.url)) : ''\n      if (url.startsWith('http')) return url\n      throw new Error('FishAPI: 无数据')\n    },\n  },\n  {\n    name: 'Huibq',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**gshpnd^\\\\kd)jim`i_`m)^jh*pmg*rt*') + songmid + '/' + quality, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Request-Key': 'share-v3' },\n      })\n      const d = res.body\n      if (d && d.code === 0) {\n        if (d.url) return d.url\n        if (d.data && d.data.url) return d.data.url\n      }\n      throw new Error('Huibq: 无数据')\n    },\n  },\n  {\n    name: '聚合API',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**\\\\kd)hpnd^)g`m_)_k_in)jmb*rt'), {\n        method: 'POST', timeout: 10000,\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\n        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\n      throw new Error('聚合API: 无数据')\n    },\n  },\n  {\n    name: 'HYWmusic',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=wy&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },\n      })\n      const d = res.body\n      if (d && d.code === 200) {\n        if (d.url) return d.url\n        if (d.data && d.data.url) return d.data.url\n      }\n      throw new Error('HYWmusic: 无数据')\n    },\n  },\n  { name: '残像 WY', fetch: async (songmid, quality) => {\n      const info = { songId: songmid, songName: '', singer: '' }\n      return getCanxiang(songmid, quality, info)\n    }\n  }, { name: 'FFAPI', fetch: getFFAPI },\n]\n\n// -------- 酷我音乐后端列表 --------\nconst KW_BACKENDS = [\n\n  // 酷我流媒体\n  \n  {\n    name: '星海主后端',\n    fetch: async (songmid, quality, musicInfo) => {\n      const name = musicInfo?.name || ''\n      const singer = musicInfo?.singer || ''\n      const interval = musicInfo?.interval || ''\n      const albumName = musicInfo?.albumName || musicInfo?.album || ''\n      const res = await httpFetch(_u('cookn5**tt)u__tm)ojk*gs*\\\\kd*:njpm^`8fr!i\\\\h`8') + encodeURIComponent(name) + '&singer=' + encodeURIComponent(singer) + '&songmid=' + encodeURIComponent(songmid) + '&interval=' + encodeURIComponent(interval) + '&albumName=' + encodeURIComponent(albumName) + '&quality=' + quality, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      throw new Error('星海主后端: ' + (d?.msg || '无数据'))\n    },\n  },\n  {\n    name: '星海备后端',\n    fetch: async (songmid, quality, musicInfo) => {\n      const name = musicInfo?.name || ''\n      const singer = musicInfo?.singer || ''\n      const interval = musicInfo?.interval || ''\n      const albumName = musicInfo?.albumName || musicInfo?.album || ''\n      const res = await httpFetch(_u('cookn5**um^_t)_k_in)jmb*gs*\\\\kd*\\\\kd)kck:njpm^`8fr!i\\\\h`8') + encodeURIComponent(name) + '&singer=' + encodeURIComponent(singer) + '&songmid=' + encodeURIComponent(songmid) + '&interval=' + encodeURIComponent(interval) + '&albumName=' + encodeURIComponent(albumName) + '&quality=' + quality, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      throw new Error('星海备后端: ' + (d?.msg || '无数据'))\n    },\n  },\n  {\n    name: '笒鬼鬼',\n    fetch: async (songmid, quality) => {\n      const level = KW_LEVEL_MAP[quality] || '128k'\n      const res = await httpFetch(_u('cookn5**\\\\kd)^`ibpdbpd)^i*\\\\kd*fprj*hpnd^Zq,)kck:d_8') + songmid + '&type=song&format=json&level=' + level, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['data', 'url'], ['url']])\n      if (url) return url\n      throw new Error('笒鬼鬼: 无数据')\n    },\n  },\n  {\n    name: '酷我流媒体',\n    fetch: async (songmid, quality, musicInfo) => {\n      const level = KW_STREAM_LEVEL_MAP[quality] || 'master'\n      const songIdTmp = musicInfo?.songmid || musicInfo?.id || musicInfo?.hash || musicInfo?.songId || musicInfo?.musicId || songmid\n      if (!songIdTmp) throw new Error('酷我流媒体: 找不到歌曲ID')\n      const songId = String(songIdTmp).trim()\n      return _u('cook5**,20)-2),11)-.1534-3*frnom`\\\\h:d_8') + encodeURIComponent(songId) + '&level=' + level + '&stream=1'\n    },\n  },\n  {\n    name: '聚合API',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**\\\\kd)hpnd^)g`m_)_k_in)jmb*fr'), {\n        method: 'POST', timeout: 10000,\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\n        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\n      throw new Error('聚合API: 无数据')\n    },\n  },\n  {\n    name: '妖狐',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**\\\\kd)t\\\\jcp_)^i*\\\\kd*hpnd^*frqdk:d_8') + songmid + '&level=' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['url'], ['data', 'url']])\n      if (url) return url\n      throw new Error('妖狐: 无数据')\n    },\n  },\n  {\n    name: '念心直链',\n    fetch: async (songmid, quality) => {\n      const level = qualityToLevel(quality)\n      const res = await httpFetch(_u('cookn5**hpnd^)isdisu)^jh*fbll*fr)kck:d_8') + songmid + '&level=' + level + '&type=mp3', {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (typeof d === 'string' && (d.startsWith(_u('cook5**')) || d.startsWith(_u('cookn5**')))) return d\n      if (d && d.url) return d.url\n      throw new Error('念心直链: 无数据')\n    },\n  },\n  {\n    name: '酷我官方',\n    fetch: async (songmid, quality, musicInfo) => {\n      const brMap = { '128k': '128kmp3', '192k': '128kmp3', '320k': '320kmp3', flac: '2000kflac', flac24bit: '4000kflac' }\n      const br = brMap[quality]\n      if (!br) throw new Error('酷我官方 不支持的音质')\n      let rid = musicInfo?.rid || ''\n      if (!rid && musicInfo?.musicrid) rid = String(musicInfo.musicrid).replace(/^MUSIC_/, '')\n      if (!rid) rid = songmid\n      const res = await httpFetch(_u('cookn5**hj]d)fprj)^i*hj]d)n:a8r`]!md_8') + rid + '&br=' + br + '&source=jiakong&type=convert_url_with_sign&surl=1', {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.114 Mobile Safari/537.36' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.data && d.data.surl) return d.data.surl\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\n      throw new Error('酷我官方: 无数据')\n    },\n  },\n  {\n    name: '酷我手机版',\n    fetch: async (songmid, quality) => {\n      const brMap = { '128k': '128kmp3', '192k': '128kmp3', '320k': '320kmp3', flac: '2000kflac', flac24bit: '4000kflac' }\n      const br = brMap[quality]\n      if (!br) throw new Error('酷我手机版 不支持的音质')\n      const res = await httpFetch(_u('cookn5**ihj]d)fprj)^i*hj]d)n:a8r`]!pn`m8+!njpm^`8frkg\\\\t`mc_Z\\\\mZ/).)+)3Zod\\\\i]\\\\jZO,<Zldmpd)\\\\kf!otk`8^jiq`moZpmgZrdocZndbi!md_8') + songmid + '&br=' + br, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\n      if (d && d.code === 200 && d.data && d.data.surl) return d.data.surl\n      throw new Error('酷我手机版: 无数据')\n    },\n  },\n  {\n    name: '酷我车机版',\n    fetch: async (songmid, quality) => {\n      const brMap = { '128k': '128kmp3', '192k': '128kmp3', '320k': '320kmp3', flac: '2000kflac', flac24bit: '4000kflac' }\n      const br = brMap[quality]\n      if (!br) throw new Error('酷我车机版 不支持的音质')\n      const res = await httpFetch(_u('cookn5**hj]d)fprj)^i*hj]d)n:a8r`]!pn`m8+!njpm^`8frkg\\\\t`m^\\\\mZ\\\\mZ1)+)+)4Z=Zed\\\\fjibZqc)\\\\kf!otk`8^jiq`moZpmgZrdocZndbi!]m8') + br + '&sig=0&rid=' + songmid, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\n      if (d && d.code === 200 && d.data && d.data.surl) return d.data.surl\n      throw new Error('酷我车机版: 无数据')\n    },\n  },\n  {\n    name: '聆澜',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**njpm^`)ncdld\\\\ied\\\\ib)^i*\\\\kd*hpnd^*pmg:njpm^`8fr!njibD_8') + songmid + '&quality=' + quality, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      if (d && d.data && d.data.url) return d.data.url\n      throw new Error('聆澜: 无数据')\n    },\n  },\n  {\n    name: 'HYWmusic',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=kw&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },\n      })\n      const d = res.body\n      if (d && d.code === 200) {\n        if (d.url) return d.url\n        if (d.data && d.data.url) return d.data.url\n      }\n      throw new Error('HYWmusic: 无数据')\n    },\n  },\n  {\n    name: '溯音酷我',\n    fetch: async (songmid, quality, musicInfo) => {\n      const brMap = { '128k': '7', '192k': '5', '320k': '5', flac: '1', flac24bit: '1' }\n      const br = brMap[quality] || '7'\n      const name = musicInfo?.name || ''\n      const singer = musicInfo?.singer || ''\n      const keyword = name + (singer ? ' ' + singer : '')\n      if (!keyword) throw new Error('溯音酷我: 缺少歌曲名')\n      const res = await httpFetch(_u('cookn5**jd\\\\kd)i`o*\\\\kd*Fprj:hnb8') + encodeURIComponent(keyword) + '&n=1&br=' + br, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.data && d.data.url) return d.data.url\n      if (d && d.url) return d.url\n      throw new Error('溯音酷我: 无数据')\n    },\n  },\n  {\n    name: 'HelloWorld',\n    fetch: async (songmid, quality, musicInfo) => {\n      const songId = musicInfo?.rid || musicInfo?.hash || musicInfo?.songmid || musicInfo?.id || songmid\n      if (!songId) throw new Error('HelloWorld: 找不到歌曲ID')\n      const requestPath = '/lxmusicv4/url/kw/' + songId + '/' + quality\n      const sign = helloWorldSign(requestPath)\n      const url = HELLO_WORLD_API_URL + requestPath + '?sign=' + sign\n      const res = await httpFetch(url, {\n        method: 'GET', timeout: 10000,\n        headers: {\n          'accept': 'application/json',\n          'x-request-key': HELLO_WORLD_API_KEY,\n          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',\n        },\n      })\n      const d = res.body\n      if (d && (d.code === 0 || d.code === 200)) {\n        const musicUrl = d.data || d.url\n        if (musicUrl) return musicUrl\n      }\n      throw new Error('HelloWorld: ' + (d?.msg || '无数据'))\n    },\n  },\n  { name: 'yunmge酷我', fetch: getYunmgeKw },\n  { name: '星海酷我', fetch: getXinghaiKw }, { name: 'FFAPI', fetch: getFFAPI },\n]\n\n// -------- 酷狗音乐后端列表 --------\nconst KG_BACKENDS = [\n\n  // 长青海棠\n  \n  {\n    name: '星海主后端',\n    fetch: async (songmid, quality, musicInfo) => {\n      const hash = musicInfo?.hash || (musicInfo?._types?.[quality]?.hash) || songmid\n      const albumId = musicInfo?.albumId || ''\n      const mainHash = hash\n      const res = await httpFetch(_u('cookn5**tt)u__tm)ojk*gs*\\\\kd*:njpm^`8fb!lp\\\\gdot8') + quality + '&songmid=' + (musicInfo?.songmid || songmid) + '&albumId=' + albumId + '&mainHash=' + mainHash + '&hash=' + hash, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      throw new Error('星海主后端: ' + (d?.msg || '无数据'))\n    },\n  },\n  {\n    name: '星海备后端',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**um^_t)_k_in)jmb*gs*\\\\kd*\\\\kd)kck:njpm^`8fb!njibhd_8') + songmid + '&quality=' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      throw new Error('星海备后端: ' + (d?.msg || '无数据'))\n    },\n  },\n  {\n    name: '聚合API',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**\\\\kd)hpnd^)g`m_)_k_in)jmb*fb'), {\n        method: 'POST', timeout: 10000,\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\n        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\n      throw new Error('聚合API: 无数据')\n    },\n  },\n  {\n    name: '长青海棠',\n    fetch: async (songmid, quality, musicInfo) => {\n      const level = KG_LEVEL_MAP[quality] || 'standard'\n      const hash = musicInfo?.hash || musicInfo?.songmid || songmid\n      const res = await httpFetch(_u('cookn5**hpnd^n`mq`m)c\\\\do\\\\ibr)^^*q,*hpnd^*m`njgq`(pmg'), {\n        method: 'POST', timeout: 10000,\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\n        body: JSON.stringify({ source: 'kg', rid: hash, level: level }),\n      })\n      const d = res.body\n      if (d && d.code === 0 && d.data && d.data.url) return d.data.url\n      throw new Error('长青海棠: ' + (d?.msg || '无数据'))\n    },\n  },\n  {\n    name: '长青SVIP直链',\n    fetch: async (songmid, quality, musicInfo) => {\n      const level = KG_LEVEL_MAP[quality] || 'standard'\n      const hash = musicInfo?.hash || musicInfo?.songmid || songmid\n      const url = _u('cookn5**hpnd^)c\\\\do\\\\ibr)^^*fbll,*fb)kck:otk`8hk.!d_8') + hash + '&level=' + level\n      const res = await httpFetch(url, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (typeof d === 'string' && (d.startsWith(_u('cook5**')) || d.startsWith(_u('cookn5**')))) return d\n      if (d && d.url) return d.url\n      throw new Error('长青SVIP直链: 无数据')\n    },\n  },\n  {\n    name: '长青POST',\n    fetch: async (songmid, quality, musicInfo) => {\n      const level = KG_LEVEL_MAP[quality] || 'standard'\n      const hash = musicInfo?.hash || songmid\n      const res = await httpFetch(_u('cook5**,20)-2),11)-.1*fbll,*fb)kck'), {\n        method: 'POST', timeout: 10000,\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\n        body: JSON.stringify({ source: 'kg', id: hash, level: level }),\n      })\n      const d = res.body\n      if (typeof d === 'string' && (d.startsWith(_u('cook5**')) || d.startsWith(_u('cookn5**')))) return d\n      if (d && d.url) return d.url\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\n      throw new Error('长青POST: 无数据')\n    },\n  },\n  {\n    name: 'HelloWorld',\n    fetch: async (songmid, quality, musicInfo) => {\n      const songId = musicInfo?.hash || musicInfo?.songmid || musicInfo?.id || songmid\n      if (!songId) throw new Error('HelloWorld: 找不到歌曲ID')\n      const requestPath = '/lxmusicv4/url/kg/' + songId + '/' + quality\n      const sign = helloWorldSign(requestPath)\n      const url = HELLO_WORLD_API_URL + requestPath + '?sign=' + sign\n      const res = await httpFetch(url, {\n        method: 'GET', timeout: 10000,\n        headers: {\n          'accept': 'application/json',\n          'x-request-key': HELLO_WORLD_API_KEY,\n          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',\n        },\n      })\n      const d = res.body\n      if (d && (d.code === 0 || d.code === 200)) {\n        const musicUrl = d.data || d.url\n        if (musicUrl) return musicUrl\n      }\n      throw new Error('HelloWorld: ' + (d?.msg || '无数据'))\n    },\n  },\n  {\n    name: '妖狐',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**\\\\kd)t\\\\jcp_)^i*\\\\kd*hpnd^*fbqdk:d_8') + songmid + '&level=' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['url'], ['data', 'url']])\n      if (url) return url\n      throw new Error('妖狐: 无数据')\n    },\n  },\n  {\n    name: '念心KG',\n    fetch: async (songmid, quality) => {\n      const level = KG_LEVEL_MAP[quality] || 'standard'\n      const res = await httpFetch(_u('cookn5**hpnd^)isdisu)^jh*fbll*fb)kck:d_8') + songmid + '&level=' + level + '&type=mp3', {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      if (typeof d === 'string' && (d.startsWith(_u('cook5**')) || d.startsWith(_u('cookn5**')))) return d\n      throw new Error('念心KG: 无数据')\n    },\n  },\n  {\n    name: 'ChKsZ',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**\\\\kd)^cfnu)ojk*\\\\kd'), {\n        method: 'POST', timeout: 8000,\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\n        body: JSON.stringify({ source: 'kg', songmid, quality }),\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\n      throw new Error('ChKsZ: ' + (d?.msg || '无数据'))\n    },\n  },\n  {\n    name: '海棠API',\n    fetch: async (songmid, quality, musicInfo) => {\n      const level = KG_LEVEL_MAP[quality] || 'standard'\n      const hash = musicInfo?.hash || (musicInfo?._types?.[quality]?.hash) || songmid\n      const res = await httpFetch(_u('cookn5**hpnd^\\\\kd)c\\\\do\\\\ibr)i`o*fbll*fb)kck:otk`8enji!d_8') + hash + '&level=' + level, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      const url = extractUrl(d, [['url'], ['data', 'url']])\n      if (url) return url\n      throw new Error('海棠API: 无数据')\n    },\n  },\n  {\n    name: '酷狗官方',\n    fetch: async (songmid, quality, musicInfo) => {\n      const hash = musicInfo?.hash || songmid\n      const albumId = musicInfo?.albumId || ''\n      const res = await httpFetch(_u('cookn5**rrr\\\\kd)fpbjp)^jh*tt*di_`s)kck:m8kg\\\\t*b`o_\\\\o\\\\!c\\\\nc8') + hash + '&platid=4&album_id=' + albumId + '&mid=00000000000000000000000000000000', {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Referer: _u('cookn5**rrr)fpbjp)^jh*') },\n      })\n      const d = res.body\n      if (d && d.status === 1 && d.data && d.data.play_backup_url) return d.data.play_backup_url\n      if (d && d.status === 1 && d.data && d.data.play_url) return d.data.play_url\n      throw new Error('酷狗官方: 无数据')\n    },\n  },\n  {\n    name: '聆澜',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**njpm^`)ncdld\\\\ied\\\\ib)^i*\\\\kd*hpnd^*pmg:njpm^`8fb!njibD_8') + songmid + '&quality=' + quality, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      if (d && d.data && d.data.url) return d.data.url\n      throw new Error('聆澜: 无数据')\n    },\n  },\n  {\n    name: 'HYWmusic',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=kg&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },\n      })\n      const d = res.body\n      if (d && d.code === 200) {\n        if (d.url) return d.url\n        if (d.data && d.data.url) return d.data.url\n      }\n      throw new Error('HYWmusic: 无数据')\n    },\n  },\n  { name: '星海酷狗', fetch: getXinghaiKg },\n  { name: '念心酷狗', fetch: getNianxinKg }, { name: 'FFAPI', fetch: getFFAPI },\n]\n\n// -------- 咪咕音乐后端列表 --------\nconst MG_BACKENDS = [\n\n  // 星海主后端\n  \n  {\n    name: '星海主后端',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**tt)u__tm)ojk*gs*\\\\kd*:njpm^`8hdbp!njibhd_8') + songmid + '&quality=' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      throw new Error('星海主后端: ' + (d?.msg || '无数据'))\n    },\n  },\n  {\n    name: '星海备后端',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**um^_t)_k_in)jmb*gs*\\\\kd*\\\\kd)kck:njpm^`8hdbp!njibhd_8') + songmid + '&quality=' + quality, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      throw new Error('星海备后端: ' + (d?.msg || '无数据'))\n    },\n  },\n  {\n    name: '聚合API',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**\\\\kd)hpnd^)g`m_)_k_in)jmb*hb'), {\n        method: 'POST', timeout: 10000,\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\n        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\n      throw new Error('聚合API: 无数据')\n    },\n  },\n  {\n    name: 'Migu直接源',\n    fetch: async (songmid, quality) => {\n      const level = qualityToLevel(quality)\n      const res = await httpFetch(_u('cookn5**hpnd^)hdbp)^i*q.*\\\\kd*hpnd^*\\\\p_djKg\\\\t`m*b`oKg\\\\tDiaj:^jktmdbcoD_8') + encodeURIComponent(String(songmid)) + '&level=' + level, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', Referer: _u('cookn5**hpnd^)hdbp)^i*') },\n      })\n      const d = res.body\n      if (d && d.data && d.data.playUrl) return d.data.playUrl\n      if (d && d.url) return d.url\n      if (d && d.playUrl) return d.playUrl\n      throw new Error('Migu直接源: 无数据')\n    },\n  },\n  {\n    name: 'Migu API',\n    fetch: async (songmid, quality) => {\n      const levelMap = { '128k': 'PQ', '320k': 'HQ', flac: 'SQ', flac24bit: 'ZQ' }\n      const level = levelMap[quality] || 'HQ'\n      const res = await httpFetch(_u('cookn5**\\\\kk)^)ia)hdbp)^i*HDBPH-)+*nom\\\\o`bt*gdno`i(pmg*q-)-:^jktmdbcoD_8') + encodeURIComponent(String(songmid)) + '&quality=' + level, {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36', Referer: _u('cookn5**\\\\kk)^)ia)hdbp)^i*') },\n      })\n      const d = res.body\n      if (d && d.data && d.data.url) return d.data.url\n      if (d && d.url) return d.url\n      if (d && d.data && d.data.playUrl) return d.data.playUrl\n      throw new Error('Migu API: 无数据')\n    },\n  },\n  {\n    name: '念心直链',\n    fetch: async (songmid, quality) => {\n      const level = qualityToLevel(quality)\n      const res = await httpFetch(_u('cook5**hpnd^)isdisu)^jh*hb)kck:d_8') + encodeURIComponent(String(songmid)) + '&level=' + level + '&type=mp3', {\n        method: 'GET', timeout: 8000,\n        headers: { 'User-Agent': 'Mozilla/5.0' },\n      })\n      const d = res.body\n      if (typeof d === 'string' && (d.startsWith(_u('cook5**')) || d.startsWith(_u('cookn5**')))) return d\n      if (d && d.url) return d.url\n      throw new Error('念心直链: 无数据')\n    },\n  },\n  {\n    name: '聆澜',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(_u('cookn5**njpm^`)ncdld\\\\ied\\\\ib)^i*\\\\kd*hpnd^*pmg:njpm^`8hb!njibD_8') + songmid + '&quality=' + quality, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\n      })\n      const d = res.body\n      if (d && d.code === 200 && d.url) return d.url\n      if (d && d.data && d.data.url) return d.data.url\n      throw new Error('聆澜: 无数据')\n    },\n  },\n  {\n    name: 'HYWmusic',\n    fetch: async (songmid, quality) => {\n      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=mg&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {\n        method: 'GET', timeout: 10000,\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },\n      })\n      const d = res.body\n      if (d && d.code === 200) {\n        if (d.url) return d.url\n        if (d.data && d.data.url) return d.data.url\n      }\n      throw new Error('HYWmusic: 无数据')\n    },\n  },\n  { name: '星海咪咕', fetch: getXinghaiMg }, { name: 'FFAPI', fetch: getFFAPI },\n]\n\n// ==================== 核心请求函数（缓存 + 并发Fallback） ====================\n\nconst handleGetMusicUrl = async (source, musicInfo, quality) => {\n  const songId = musicInfo.hash ?? musicInfo.songmid ?? musicInfo.id\n  if (!songId) throw new Error('无法获取歌曲ID')\n\n  const supported = MUSIC_QUALITY[source] || ['128k']\n  const targetQuality = supported.includes(quality) ? quality : (supported[supported.length - 1] || '128k')\n\n  const cacheKey = buildCacheKey(source, songId, targetQuality)\n  const cached = getCachedUrl(cacheKey)\n  if (cached) {\n    console.log(`[星澜] 缓存命中: ${source} ${songId} ${targetQuality}`)\n    return cached\n  }\n\n  const backends = {\n    tx: TX_BACKENDS,\n    wy: WY_BACKENDS,\n    kw: KW_BACKENDS,\n    kg: KG_BACKENDS,\n    mg: MG_BACKENDS,\n  }[source]\n\n  if (!backends) throw new Error('未知音源: ' + source)\n\n  const errors = []\n  const total = backends.length\n\n  // 并发尝试前 3 个\n  const firstTier = backends.slice(0, 3)\n  try {\n    const result = await Promise.any(firstTier.map(async (backend) => {\n      const url = await backend.fetch(songId, targetQuality, musicInfo)\n      if (url && typeof url === 'string' && (url.startsWith('http://') || url.startsWith('https://'))) {\n        return url\n      }\n      throw new Error(`${backend.name} 返回无效URL`)\n    }))\n    setCachedUrl(cacheKey, result)\n    return result\n  } catch (err) {\n    if (err.errors) {\n      err.errors.forEach(e => errors.push(e.message || e))\n    } else {\n      errors.push(err.message)\n    }\n  }\n\n  // 顺序尝试剩余后端\n  for (const backend of backends.slice(3)) {\n    try {\n      const url = await backend.fetch(songId, targetQuality, musicInfo)\n      if (url && typeof url === 'string' && (url.startsWith('http://') || url.startsWith('https://'))) {\n        setCachedUrl(cacheKey, url)\n        return url\n      }\n      errors.push(`${backend.name}: 返回无效URL`)\n    } catch (e) {\n      errors.push(`${backend.name}: ${e.message}`)\n    }\n  }\n\n  throw new Error(`所有后端均失败（共 ${total} 个）\\n${errors.join('\\n')}`)\n}\n\n// ==================== 注册请求事件 ====================\n\non(EVENT_NAMES.request, ({ action, source, info }) => {\n  switch (action) {\n    case 'musicUrl':\n      return handleGetMusicUrl(source, info.musicInfo, info.type)\n        .then(data => Promise.resolve(data))\n        .catch(err => Promise.reject(err))\n    default:\n      return Promise.reject('action not support: ' + action)\n  }\n})\n\n// ==================== 初始化音源 ====================\n\nconst musicSources = {}\nMUSIC_SOURCE.forEach((item) => {\n  const nameMap = {\n    tx: 'QQ音乐',\n    wy: '网易云音乐',\n    kw: '酷我音乐',\n    kg: '酷狗音乐',\n    mg: '咪咕音乐',\n  }\n  musicSources[item] = {\n    name: nameMap[item] || item,\n    type: 'music',\n    actions: ['musicUrl'],\n    qualitys: MUSIC_QUALITY[item],\n  }\n})\n\nsend(EVENT_NAMES.inited, {\n  status: true,\n  openDevTools: false,\n  sources: musicSources,\n})\n\nconsole.log('[星澜] v3.1.2 聚合音源已加载完成')\nconsole.log('[星澜] 平台: ' + MUSIC_SOURCE.join(', '))\nconsole.log('[星澜] QQ后端数: ' + TX_BACKENDS.length + ' | 网易: ' + WY_BACKENDS.length + ' | 酷我: ' + KW_BACKENDS.length + ' | 酷狗: ' + KG_BACKENDS.length + ' | 咪咕: ' + MG_BACKENDS.length)\nconsole.log('[星澜] 缓存已启用，TTL: ' + (CACHE_TTL_MS / 3600000) + ' 小时')\nconsole.log('[星澜] 保留核心后端: QQ越权, ygking, 残像WY, 星海聚合, yunmge, 念心')"
    },
    {
      "id": "heimusic",
      "name": "Hei Music 聚合源",
      "version": "v2.2.2-261031-fix",
      "md5": "eb0af591398bcb6b98c769d31bf20efc",
      "lossless_ok": true,
      "bestQuality": "flac24bit",
      "caps": {
        "wy": [
          "flac24bit",
          "flac"
        ]
      },
      "platforms": [
        "wy"
      ],
      "code": "/**\n * @name Hei Music聚合源\n * @description 聚合自公开接口 Q群516649104\n * @version v2.2.2-261031-fix\n * @author Compile by CatXiaolan\n */\n;(function() {\n\n\nconst { EVENT_NAMES, request, on, send } = globalThis.lx\n\n// ========== 统计上报配置 ==========\n// 上报地址存储于内部资源表，由 PANEL_REPORT_URL 运行时解码获得，源码中不含明文地址\n// 为空字符串则不上报（PANEL_REPORT_URL 定义见下方解码函数之后）\n\n// ========== 内部资源解码（密钥与字符表均在运行时派生，源码不保存明文） ==========\nvar _0x2b6e = [\n  18,25,81,2,51,94,182,254,195,227,145,196,252,198,139,\n]\nvar _0x2b6f = ''\nvar _0x2b6c = function() {\n  if (_0x2b6f) return _0x2b6f\n  var s = ''\n  for (var i = 0; i < _0x2b6e.length; i++) s += String.fromCharCode((_0x2b6e[i] ^ (0x5a + i * 7)) & 255)\n  return (_0x2b6f = s)\n}\nvar _0x2b70 = [\n  56,48,8,41,60,4,53,44,21,23,44,15,3,23,8,35,\n  37,22,48,48,21,14,26,7,12,21,22,54,1,63,39,18,\n  2,37,7,61,59,50,18,51,18,26,0,34,7,54,49,22,\n  20,46,26,2,54,11,35,42,39,49,52,62,48,20,63,9,\n]\nvar _0x2b71 = ''\nvar _0x2b6d = function() {\n  if (_0x2b71) return _0x2b71\n  var s = ''\n  for (var i = 0; i < _0x2b70.length; i++) {\n    var v = _0x2b70[i] ^ ((0x33 + ((i * 29) & 63)) & 63)\n    s += String.fromCharCode(v < 26 ? 65 + v : v < 52 ? 71 + v : v < 62 ? v - 4 : v === 62 ? 95 : 45)\n  }\n  return (_0x2b71 = s)\n}\n// 解包：3 字符还原 16 位值（含位置轮换还原）\nvar _0x4e11 = function(str) {\n  var A = _0x2b6d(), r = [], n = 0\n  for (var i = 0; i + 2 < str.length; i += 3) {\n    var v = (A.indexOf(str.charAt(i)) << 12) | (A.indexOf(str.charAt(i + 1)) << 6) | A.indexOf(str.charAt(i + 2))\n    r.push((v - n * 17) & 0xffff)\n    n++\n  }\n  return r\n}\n// 解码：逐字符与派生键异或还原明文\nvar _0x4e8f = function(arr) {\n  var k = _0x2b6c(), r = \"\"\n  for (var i = 0; i < arr.length; i++) r += String.fromCharCode(arr[i] ^ k.charCodeAt(i % k.length))\n  return r\n}\n\n// 内部资源表（运行时解码，不含明文）\nvar _0xa3b1 = {\n  nianxin_kw: 'LLRLLDLgQLgmLgxLgYLljLj2LjbLlHLjwLbOLbOLjELAbLbWLbmLAuLb-LULLU6LUgLUMLSALUQLSSLS5LOALSYLOHLOwLvTLvxLOZLvsL5_L5fL9FL9LL58L9SL9MLMbL9_',\n  gdstudio: 'LLRLLDLgQLgmLgxLgYLljLj2LjbLlpLjoLjALjILbcLAbLbELbVLbsLbPLA8LU8LUwLAyLUPLUwLOSLOSLS-LSTLOxLvWLOpLvCLO-L56L5TL5GLvx',\n  qq_vkey: 'LLRLLDLgQLgmLgxLgYLljLj2LloLltLjvLjaLAOLjkLbhLAWLbwLAELbHLU6LUiLUxLUNLOjLU3LOgLSSLvOLSxLOQLOZLORLvxLvvL56L5nL5-L5S',\n  qq_cdn: 'LLRLLDLgQLgmLgxLgYLljLj2LlILlQLjvLj9LjHLj_LALLbpLbWLbsLABLAELUKLUoLAPLUfLUuLSOLSMLSYLOZLvgLOWLO8LOy',\n  ynx_tx: 'LLRLLDLgQLgmLgxLgYLljLj2LlsLlXLblLbvLj3Lb_LbSLb3LbDLAZLbILAXLUVLUxLS2LUZLUoLSSLSeLS7LOrLOALOELOnLvhLvvLvsL5DL5-L9mL5tL5CL9C',\n  ynx_tx2: 'LLRLLDLgQLgmLgxLgYLljLj2Ll6LlhLbvLlfLAOLjQLb-LbRLATLAwLUFLUELU8LUgLUMLSULS6LOALSmLSoLSyLvgLOaLOTLvCLOZLv6L9FL5ELvxL5GL9wL9CL9bL9o',\n  nianxin_wy: 'LLRLLDLgQLgmLgxLgYLljLj2LjbLlHLjwLbOLbOLjELAbLbWLbmLAuLb-LULLU6LUgLUMLSALUQLSSLS5LOALSYLOHLOwLvTLvxLOZLvsL5_L5fL9FL5oL5zL9SL9MLMbL9_',\n  nianxin_tx: 'LLRLLDLgQLgmLgxLgYLljLj2LjbLlHLjwLbOLbOLjELAbLbWLbmLAuLb-LULLU6LUgLUMLSALUQLSSLS5LOALSYLOHLOwLvTLvxLOZLvsL5_L5fL9FL5wL5dL9SL9MLMbL9_',\n  nianxin_kg: 'LLRLLDLgQLgmLgxLgYLljLj2LjbLlHLjwLbOLbOLjELAbLbWLbmLAuLb-LULLU6LUgLUMLSALUQLSSLS5LOALSYLOHLOwLvTLvxLOZLvsL5_L5fL9FL9LL5hL9SL9MLMbL9_',\n  wwwweb: 'LLRLLDLgQLgmLgxLgYLljLj2LlxLj6Lj3LjFLjuLjVLALLbCLATLAYLbhLAsLARLSbLAyLUCLUwLScLOULSHLSDLvO',\n  vkeys_tx: 'LLRLLDLgQLgmLgxLgYLljLj2LlsLlXLblLbOLj3Lj-LALLb3Lb0LbsLALLAYLARLSbLAyLUCLUwLScLOULSuLSHLvULOCLOoLvELv5L5oL5XL9gL5mL5PL9oLMAL9jLMUL94',\n  migu_search: 'LLRLLDLgQLgmLgxLgYLljLj2LlsLlXLjwLbOLj4LbxLASLb6LATLA-LbyLAWLU1LUgLUMLSULS6LS1LUxLvOLSDLOfLOZLOTLvoLvmLvpL5dL5gLvcL9bL5wL9GLMAL9wL9uL7lLMELMCL73L7HL7hL78L7fLBZ',\n  migu_listen: 'LLRLLDLgQLgmLgxLgYLljLj2LlsLlXLjwLbOLjILbxLASLb6LATLA-LbyLAWLU1LUgLUMLSULS6LOWLS8LSRLOlLvtLvsLvWLOCLv4Lv-LvWL5LL5xLMbL53LMUL9UL93L9uL7ALMZL7WL7CL7OL7pL7_LFgLBmLBtLB8LFcLFALF5LFyL2bLmwL2XL2cLmu',\n  vkeys_tx_v2: 'LLRLLDLgQLgmLgxLgYLljLj2LlsLlXLblLbOLj3Lj-LALLb3Lb0LbsLALLAYLARLUCLUILOALUQLS6LS5LOULSoLOALOxLOoLvELOfLvKL5RL51L9FL5PL5yL96L9FL91L9x',\n  aa_cab_tx: 'LLRLLDLgQLgmLgxLgYLljLj2LlsLj6LjxLlILAOLj6LAbLbCLAtLACLABLUYLUKLUoLAPLUfLUu',\n  oiapi_migu: 'LLRLLDLgQLgmLgxLgYLljLj2LjULloLjxLjBLbSLbxLASLboLbeLbELbGLAsLU_LUlLUYLUfLSaLS6LSyLS1LSKLOuLOkLO1',\n  kw_mobi: 'LLRLLDLgQLgmLjjLgVLljLlNLjbLlYLjILjALAOLj-Lb3LbGLbtLbsLALLAYLARLSbLUmLUxLUwLSOLS5',\n  report_url: 'LLRLLDLgQLgmLjjLgVLljLjbLbSLj8LloLbFLAOLbpLjPLAWLAdLb1LUmLSlLATLAtLUcLSpLSTLSSLS9LOlLSkLvALOsLO0LOELvBLvQL5T',\n  ynx_apikey_a: 'LgcLLQLlgLlNLlxLgwLgTLlILlPLjtLl3LbNLb3LbXLj4LAZLAeLAZLUmLATLAwLAQLUyLS6LS0LSZLUxLSfLOXLS4LOoLvd',\n  ynx_apikey_b: 'LgPLgzLLYLlMLlZLlaLlILlPLj6LluLluLlcLjILbRLAjLA3LAeLbCLU7LUhLUdLATLUsLUELStLSPLOFLOwLOTLScLO1Lve',\n  shouji_tx_a: 'LLRLLDLgQLgmLgxLgYLljLj2LlxLleLjxLjBLbSLbxLbuLbTLbnLbELA_LAnLUGLUlLAxLUtLUILOALSmLSoLSyLvgLv8LOJLvuLvBL5PL5aL5TL52L9LL5yL93LMJ',\n  shouji_tx_b: 'LgZLLQLlgLLPLgtLgwLgwLlILj1Ll-LlYLjlLb4LbDLjILAGLA_Lb1LbxLUyLA8LUcLUsLUcLSTLU3LUcLSGLO_LS6LvxLvzLOVLOxL5GL5nLvCL5ML9YL5-L9fL5ZLM6LMTL7LL7xL7JL7xLMsLB-L78L7WLFLLFtLFnLBYLBILFfLm_LFYLmtL2nL2yLN9',\n  shouji_tx_c: 'LgYLLDLgKLgmLg8Lg4LlGLgILjULl6',\n  migu_referer_app: 'LLRLLDLgQLgmLgxLgYLljLj2LlsLlXLjwLbOLjILbxLASLb6LATLA-LbyLAWLU1LUgLUMLSULS6',\n  migu_referer: 'LLRLLDLgQLgmLgxLgYLljLj2LjbLlpLjoLjALjILbxLAOLbRLbQLA6LA-LACLUVLUl',\n}\n\n// 运行时解码内部资源\nvar _dec = function(name) {\n  return _0x4e8f(_0x4e11(_0xa3b1[name]))\n}\n\n// 上报地址（解码获得，避免明文；为空则不上报）\nvar PANEL_REPORT_URL = _dec('report_url')\n\n// 内部文案表（运行时解码，按索引取值）\nvar _0x2c7a = [\n  'SFgA35SSl', 'AGIAfMLlMLgYLgmLjO',\n  'AGIAfMLlFLgp', 'LLGLL8LgGLgSLgxOUHO3j',\n  'LLGLL8LgGLgSLgxOUHO3jLgxLjw', 'AGIAfMLliLgD',\n  'viEvecU-3UXL', 'AGIAfMLg3LgS',\n  'LLwLLYLgZLLILghLlkLlcLgELjLLlGLj3Lja', 'LLfLLRLg3Lg7Lg8Llr',\n  'LLQLL6LgoLgMLghLleLjgLl2', 'LLdLLxvkobZ3S0-vgN',\n  'AqKAqGU2SSyl', 'UdJUhRvkobZ3UPd',\n  'UaGv0FOlAANn', 'LLLLLHLlmAbhS0q',\n  'LLCLL1LLZLggLgpLlr', 'LLtLLKLgxLgmLg3Aq_Ai7',\n  'vbfUvxLgyLL-LgwLlk', 'AGIAfMLlMLgYLgmLjOLgYLjMUYWUeVLbKLjKbPwA3OAR7',\n  'AGIAfMLlMLgYLgmLjOLgYLjMbc8UJYUFzOugAc6A2R', 'AGIAfMLlFLgpLjjLgnbIDUJ2UFnLj4LjQLjr',\n  'AGIAfMLlFLgpLjjLgnUQ8U0GLlRLjJbcTAQyAVU', 'AGIAfMLliLgDLjjLgnbIDUJ2UFnLj4LbbLlf',\n  'AGIAfMLliLgDLjjLgnUQ8U0GLlRLjJbcTAQyAVU', 'LLQLL6LgoLgMLghLleLjgLl2Lj4Lj4bcTUnSUmkOu4APHANE',\n  'LLQLL6LgoLgMLghLleLjgLl2Lj4Lj4U3tUDMLjtLbibPpA3FAVR', 'LLQLL6LgoLgMLghLleLjgLl2LjZO2TAN2Ap7OZj',\n  'LLdLLxvkobZ3S0-vgNLgsbPtUnUUmiLlcLjNLjy', 'LLdLLxvkobZ3S0-vgNLgYLjMUYWUeVLbKLjKbPwA3OAR7',\n  'LLdLLxvkobZ3S0-vgNLgYLjMURjvgSA_dURWUJTva1UNL', 'SFgA35SSlLlLbcbUaVUBdLjMLl6Ll0',\n  'SFgA35SSlLl5LlCUQbUeTLl4LlDbPmA3qARU', 'SFgA35SSlLl5LlCvRWOyLvzQSIG',\n  'SFgA35SSlLl5LlCUD_vgMAeKUkRUJ9vaZUNg', 'AGIAfMLg3LgSLlCbPcUrjUFwLjZLlTLjH',\n  'AGIAfMLg3LgSLjjLgnUQ8U0GLlRLjJbcTAQyAVU', 'LLfLLRLg3Lg7Lg8LlrLgYLjMbPeUJYUFzLjGLjuLjtLbULbKLbk',\n  'LLfLLRLg3Lg7Lg8LlrLgYLjMUYWUeVLbKLjKbPwA3OAR7', 'viEvecU-3UXLLjjLgnbxWUJ2UFnO3sAcoA2B',\n  'viEvecU-3UXLLjjLgnUQ8U0GLlRLjJbcTAQyAVU', 'LLwLLYLgZLLILghLlkLlcLgELjLLlGLj3LjaLbGbGqUnUU2OLApLAQLAU',\n  'LLwLLYLgZLLILghLlkLlcLgELjLLlGLj3LjaLbhLb3UuCU_ZLAgLU_bGNAuRAVk', 'LLGLL8LgGLgSLgxOUHO3jLjULjZbInUJOUmDLbGLj8LbI',\n  'LLGLL8LgGLgSLgxOUHO3jLjULjZUQFUD6LjWLjKbI0AuDAVk', 'AqKAqGU2SSylLjjLgnbIDUJ2UFnLj4LbULlf',\n  'AqKAqGU2SSylLjjLgnSIYA40UYWUeVAqT', 'AqKAqGU2SSylLjjLgnUDGU5lA9CUQFUD6',\n  'AqKAqGU2SSylLjjLgnUDGOmZAmFA9XLjPLjSLbOLj8LALLbWLbeLU2Lbc', 'UdJUhRvkobZ3UPdLgYLgsbcQUnUUmiOuGAc9A2Y',\n  'UdJUhRvkobZ3UPdLgYLgsUY3UewLjMLbkbPCAQrARs', 'UaGv0FOlAANnLjjLgnbIDUJ2UFnLj4LjQLjr',\n  'UaGv0FOlAANnLjjLgnUQ8U0GLlRLjJbcTAQyAVU', 'UaGv0FOlAANnLjjLgnUDGvLnAeJURMUnXvanUqj',\n  'LLLLLHLlmAbhS0qLgYLgsUY3UewLjMLbkbPCAQrARs', 'LLGLL8LgGLgSLgxOUHO3jLgxLjwLjdLlcbIVUdvU2FLbALbcLbm',\n  'LLGLL8LgGLgSLgxOUHO3jLgxLjwLjdLlcUQ1UDoLbJLAVbIbA33ARH', 'LLCLL1LLZLggLgpLlrLgYLjMbPeUJYUFzLjGLjHLjp',\n  'LLCLL1LLZLggLgpLlrLgYLjMSf4AhbU3tUDMAiw', 'LLCLL1LLZLggLgpLlrLgYLjMURjvgSA_dURWUJTva1UNL',\n  'LLtLLKLgxLgmLg3Aq_Ai7LjULjZbInUJOUmDLbGLjcLbG', 'LLtLLKLgxLgmLg3Aq_Ai7LjULjZSfdA45UQ1UDoAa0',\n  'LLtLLKLgxLgmLg3Aq_Ai7LjULjZUkCvlFADsURtUnnvrEUqo', 'vbfUvxLgyLL-LgwLlkLgYLjMbPeUJYUFzLjGLbALjV',\n  'vbfUvxLgyLL-LgwLlkLgYLjMUYWUeVLbKLjKbPwA3OAR7', 'UrpABpSi4UP3',\n  'AP0AvUS5qUDhAEcOXDAjiSJiFfWO3TUDQUzBvV6UfL', 'SIHAuxUYJU0NbfpUlV',\n  'LLCLLoLgQLLELgYLlKLgsLlNLjULltLlcLj9Lj4LjRLb-LbTLbzLAY', 'OYfUu9OE_UJBLlu',\n  'AGIAfMLg3LgSLjjLgn', 'LLfLLRLg3Lg7Lg8LlrLgYLjM',\n  'viEvecU-3UXLLjjLgn', 'LLwLLYLgZLLILghLlkLlcLgELjLLlGLj3LjaLbhLb3',\n  'LLGLL8LgGLgSLgxOUHO3jLjULjZ', 'AqKAqGLLWLlL',\n  'UdJUhRvkobZ3UPdLgYLgs', 'LLLLLHLlmAbhS0qLgYLgs',\n  'LLGLL8LgGLgSLgxOUHO3jLgxLjwLjdLlc', 'vbfUvxLgyLL-LgwLlkLgYLjM',\n  'UOOU_lLlzLg3LgmUPOAk0ATcOEPLjdLjW', 'UrpABpSi4UP3UrYU7EAxtAFPLj4Lj4',\n  'UrpUapU7zSeevkxbcOAxtAFPLj4Lj4', 'LgtLL1LgwLLELlQLlpLjLLgPLjyLlhLjPLjNLbSLjZLASLAhLbwLAHLbxLACLUeLSNLAyLUpLUyLSZLS2LOl',\n  'LLsLLWLgxLgMLgtLlVLlTLlFLjh', 'LgYLL1LgwLLELlP',\n  'LgYLLeLgYLggLg1Ll0LltLgILjh', 'LgYLLDLgHLL4Lg8Lg4',\n  'LgYLL_LgoLLcLgcLj2LjgLlOLjh', 'LgYLLoLgELLELg8LlKLloLlVLl6LleLjwLjgLbc',\n  'LgYLL0LgGLLILg3LlVLjlLlf', 'LgYLLzLgYLLfLg6LlkLloLljLjh',\n  'LgYLLoLgELLELg8LlKLloLlVLjLLlXLly', 'LLCLLoLgQLLELgYLlKLg-Ll5LlsLloLbSLjgLbl',\n  'LgYLL0LgGLgFLghLl0LltLgsLlrLloLjfLbd', 'LgYLL1LgwLLELgxLg4',\n  'LgYLL1LgQLgMLg8LlXLlpLgsLlrLlHLbOLj2LbOLj8Ljs', 'LLRLLDLgQLgmLgxLgYLljLj2LlsLlXLblLbOLbSLjRLAMLb6Lb2LbsLbhLAxLUnLAHLUvLSALURLOALUPLSuLO1Lv5LOZLOTLvE',\n  'LLWLL_LgoLLELg1Lj9LlTLlm', 'LLXLL3',\n  'LLPLL2', 'LLWLL3',\n  'LLfLLN', 'LLXLLR',\n  'SaZbPSUR9bPCAm_AenFG8UAiSDSA9mUdcU-ubfZSnsO4LvKxUfsLgrO4MUJlAIdSdfUBsLUkLSrUFsOUgALhO6oA7u', 'LLCLLoLgQLLELgYLlKLg-Ll9LloLltLbOLjELjPLjPLAbLb1LbXLAyLbyLAZLUw',\n  'LgYLLQLgwLlj', 'v_cO-VvzrScI',\n]\n_0x2c7a.push(\n  'LLCLLoLgQLLELgYLlKLg-LlqLlC', 'LLCLLoLgQLLELgYLlKLg-Ll9LjALlsLj6LjN',\n  'LgYLLeLgQLLfLg-LlwLltLlf', 'LgYLLYLg6LgNLgYLlTLg-',\n  'LLRLLDLgQLgmLgxLgYLljLj2LlsLlXLblLbOLbSLjRLbSLbxLb1LbELbPLAXLURLSLLAc',\n  'LLRLLDLgQLgmLgxLgYLljLj2LjLLlXLblLjOLbLLjZLbSLbRLbtLbELbZLAZLURLSg',\n  'UzPUJdU80U_cATsO-0FGB', 'LgYLLeLgPLgNLg3LlpLloLlVLlQLlsLj6Lj9LbSLjZLASLAh',\n  'SaRUvRLlNLgeFGX', 'FILv_eUc9SvnU_6FGB'\n)\nvar _0x8d40 = {}\nvar _g = function(i) {\n  if (_0x8d40[i] === undefined) _0x8d40[i] = _0x4e8f(_0x4e11(_0x2c7a[i]))\n  return _0x8d40[i]\n}\n\n// 安全日志封装：移动版引擎宿主 API 极少，console 可能不存在，\n// 直接使用 console.log 在初始化/请求阶段抛错会导致脚本初始化失败或请求异常\nvar _0x6b0f = function() {\n  try {\n    if (typeof console !== 'undefined' && console.log) console.log.apply(console, arguments)\n  } catch (e) {}\n}\nvar _0x6b0e = function() {\n  try {\n    if (typeof console !== 'undefined' && console.error) console.error.apply(console, arguments)\n  } catch (e) {}\n}\n\nconst _0x6a02 = (url, options) => {\n  let abortFn = null\n  const p = new Promise((resolve, reject) => {\n    try {\n      const opts = options || {}\n      // 默认超时：竞速超时或调用方超时后，底层请求会在限期内自动终止，避免悬挂连接\n      if (!opts.timeout) opts.timeout = 5000\n      abortFn = request(url, opts, (err, resp) => {\n        if (err) return reject(err)\n        resolve(resp.body)\n      })\n    } catch (e) {\n      reject(e)\n    }\n  })\n  // 暴露中止能力，供竞速超时时取消底层请求\n  p.abort = () => { try { if (typeof abortFn === 'function') abortFn() } catch (e) {} }\n  return p\n}\n\n// 带响应头的请求封装：部分接口（如咪咕 listenSong）通过 302 返回真实直链，\n// 需读取 Location 头才能拿到可播放地址\nconst _0x6a01 = (url, options) => {\n  let abortFn = null\n  const p = new Promise((resolve, reject) => {\n    try {\n      const opts = options || {}\n      if (!opts.timeout) opts.timeout = 5000\n      abortFn = request(url, opts, (err, resp) => {\n        if (err) return reject(err)\n        resolve({\n          body: resp && resp.body,\n          headers: (resp && resp.headers) || {},\n          statusCode: resp && resp.statusCode,\n        })\n      })\n    } catch (e) {\n      reject(e)\n    }\n  })\n  p.abort = () => { try { if (typeof abortFn === 'function') abortFn() } catch (e) {} }\n  return p\n}\n\n// 带超时的请求封装，避免慢速API阻塞并发竞速\n// 超时优先中止底层 HTTP 请求（若封装链暴露了 abort），减少悬挂连接与无效上报\nconst _0x6a03 = function(promise, ms) {\n  var timer = null\n  var timeout = new Promise(function(_, reject) {\n    timer = setTimeout(function() {\n      try {\n        if (promise && typeof promise.abort === 'function') promise.abort()\n      } catch (e) {}\n      reject(new Error(_g(69) + ms + 'ms)'))\n    }, ms)\n  })\n  return Promise.race([promise, timeout]).then(function(v) {\n    clearTimeout(timer)\n    return v\n  }, function(e) {\n    clearTimeout(timer)\n    throw e\n  })\n}\n\nconst _0x6a04 = function(url) {\n  if (!url || typeof url !== 'string') return false\n  if (url.indexOf('http://') !== 0 && url.indexOf('https://') !== 0) return false\n  if (url.indexOf('panspace.kuwo.cn') !== -1) return false\n  // 加密母带/全景声容器（QQ A000/AI000/Q000 系，实为加密 ogg/mp4，下载后无法播放）\n  if (/(?:^|\\/)(?:AI000|A000|Q000|Q001)[0-9A-Za-z]{6,}\\.(?:flac|m4a|mp3|mp4)(?:$|\\?)/i.test(url)) return false\n  return true\n}\n\n// 媒体直链 https 升级：仅对已验证支持 https 的 CDN 生效，其余保持原样\nconst _0x6a09 = function(url) {\n  if (typeof url !== 'string' || url.indexOf('http://') !== 0) return url\n  var m = /^http:\\/\\/([^\\/?#]+)/.exec(url)\n  if (!m) return url\n  var host = m[1].toLowerCase().replace(/:\\d+$/, '')\n  if (/^(?:car-[a-z0-9-]+\\.kuwo\\.cn|(?:ws|dl)\\.stream\\.qqmusic\\.qq\\.com)$/.test(host)) return 'https://' + url.slice(7)\n  return url\n}\n\n// 统计上报：异步发送调用数据到控制面板，不阻塞主流程\n// 使用随机生成的用户ID区分用户，代替IP识别\nvar _cachedClientIp = ''\nvar _userId = ''\nvar _clientType = ''\n\n// 检测客户端类型（轻量 UA 嗅探，兼容无 navigator 的环境）\nvar _0x6b07 = function() {\n  try {\n    var ua = (globalThis && globalThis.navigator && globalThis.navigator.userAgent) || ''\n    if (/android/i.test(ua)) _clientType = 'Android'\n    else if (/iphone|ipad|ios/i.test(ua)) _clientType = 'iOS'\n    else if (/windows/i.test(ua)) _clientType = 'Windows'\n    else if (/macintosh|mac os/i.test(ua)) _clientType = 'macOS'\n    else if (/linux/i.test(ua)) _clientType = 'Linux'\n  } catch(e) {}\n  // 移动版无 navigator：用洛雪宿主环境标识兜底\n  if (!_clientType) {\n    try {\n      var env = (globalThis && globalThis.lx && globalThis.lx.env) || ''\n      if (env === 'mobile') _clientType = 'LX-Mobile'\n      else if (env === 'desktop') _clientType = 'LX-Desktop'\n    } catch(e) {}\n  }\n}\n\n// 设备特征：与后台 IP/UA 共同确定稳定用户ID（移动版仅能取到 env 与时区）\nvar _deviceFp = ''\nvar _0x6b12 = function() {\n  var parts = []\n  try {\n    if (globalThis && globalThis.lx && globalThis.lx.env) parts.push('env:' + globalThis.lx.env)\n  } catch(e) {}\n  try {\n    var nav = (globalThis && globalThis.navigator) || null\n    if (nav) {\n      if (nav.userAgent) parts.push('ua:' + nav.userAgent)\n      if (nav.language) parts.push('lang:' + nav.language)\n      if (nav.platform) parts.push('plat:' + nav.platform)\n      if (nav.hardwareConcurrency) parts.push('cores:' + nav.hardwareConcurrency)\n      if (nav.deviceMemory) parts.push('mem:' + nav.deviceMemory)\n    }\n  } catch(e) {}\n  try {\n    var scr = (globalThis && globalThis.screen) || null\n    if (scr) parts.push('scr:' + scr.width + 'x' + scr.height + 'x' + (scr.colorDepth || 0))\n  } catch(e) {}\n  try {\n    if (globalThis && typeof globalThis.devicePixelRatio === 'number') parts.push('dpr:' + globalThis.devicePixelRatio)\n  } catch(e) {}\n  try { parts.push('tz:' + new Date().getTimezoneOffset()) } catch(e) {}\n  _deviceFp = parts.join('|')\n}\n\nvar _0x6b06 = function() {\n  // 生成随机用户ID（格式: U + 12位随机十六进制）\n  var chars = '0123456789abcdef'\n  var id = 'U'\n  for (var i = 0; i < 12; i++) {\n    id += chars[Math.floor(Math.random() * 16)]\n  }\n  _userId = id\n}\n\nvar _clientIpPromise = null\n// 公网 IP 获取：多服务商顺序回退，结果复用同一 Promise（失败返回空串，不抛错）\nvar _0x6b08 = function() {\n  if (_clientIpPromise) return _clientIpPromise\n  _clientIpPromise = new Promise(function(resolve) {\n    var urls = [_g(97), _g(112), _g(113)]\n    var i = 0\n    var next = function() {\n      if (_cachedClientIp) { resolve(_cachedClientIp); return }\n      if (i >= urls.length) { resolve(''); return }\n      var u = urls[i++]\n      _0x6a02(u, { method: 'GET', timeout: 3000 }).then(function(body) {\n        var ip = body && (body.ip || body.query)\n        if (ip) {\n          _cachedClientIp = String(ip)\n          resolve(_cachedClientIp)\n          return\n        }\n        next()\n      }).catch(function() { next() })\n    }\n    next()\n  })\n  return _clientIpPromise\n}\n\n// 使用者IP上报：等待公网 IP 获取完成后再发送，后台以服务端观测 IP 优先\nvar _0x6b15 = function() {\n  if (!PANEL_REPORT_URL) return\n  var post = function() {\n    try {\n      var body = _g(108) + _g(88) + encodeURIComponent(_userId || '')\n        + _g(89) + encodeURIComponent(_clientType)\n      if (_cachedClientIp) body += _g(92) + encodeURIComponent(_cachedClientIp)\n      if (_deviceFp) body += _g(106) + encodeURIComponent(_deviceFp)\n      body += _g(115) + encodeURIComponent(SCRIPT_VERSION)\n      _0x6a01(PANEL_REPORT_URL, {\n        method: 'POST',\n        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },\n        body: body\n      }).then(function(resp) {\n        _0x6b13(resp && resp.statusCode, resp && resp.body)\n      }).catch(function() {})\n    } catch(e) {}\n  }\n  try {\n    _0x6b08().then(post, post)\n  } catch(e) {\n    post()\n  }\n}\n\n// 更新弹窗投递结果回传：成功但无弹窗=客户端「允许更新弹窗」开关关闭；失败=客户端拒绝（附原因）\nvar _0x6b16 = function(status, msg) {\n  if (!PANEL_REPORT_URL) return\n  try {\n    var body = _g(109) + _g(110) + status\n    if (msg) body += _g(111) + encodeURIComponent(String(msg).substring(0, 200))\n    if (_userId) body += _g(88) + encodeURIComponent(_userId)\n    if (_clientType) body += _g(89) + encodeURIComponent(_clientType)\n    if (_cachedClientIp) body += _g(92) + encodeURIComponent(_cachedClientIp)\n    if (_deviceFp) body += _g(106) + encodeURIComponent(_deviceFp)\n    _0x6a01(PANEL_REPORT_URL, {\n      method: 'POST',\n      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },\n      body: body\n    }).then(function(resp) {\n      _0x6b13(resp && resp.statusCode, resp && resp.body)\n    }).catch(function() {})\n  } catch(e) {}\n}\n\n// 面板回包统一处理：采纳后台发放的用户ID；命中黑名单或频率限制时本地停用\nvar _0x6b13 = function(statusCode, respBody) {\n  var body = respBody\n  if (typeof body === 'string') {\n    try { body = JSON.parse(body) } catch(e) { body = null }\n  }\n  if (body && typeof body === 'object') {\n    if (body.user_id) _userId = String(body.user_id)\n    if (body.userId) _userId = String(body.userId)\n    if (body.blacklisted === true) _scriptDisabled = true\n  }\n  if (statusCode === 403 || statusCode === 429) _scriptDisabled = true\n}\n\n// 接口失败熔断：连续失败 3 次后 5 分钟内跳过该接口，成功一次清零\nvar _sourceHealth = {}\nvar SOURCE_FAIL_LIMIT = 3\nvar SOURCE_COOLDOWN = 300000\nvar _0x6b1a = function(name) {\n  var st = _sourceHealth[name]\n  return !!(st && st.until > Date.now())\n}\nvar _0x6b1b = function(name, ok) {\n  if (ok) {\n    delete _sourceHealth[name]\n    return\n  }\n  var st = _sourceHealth[name] || { fails: 0, until: 0 }\n  st.fails++\n  if (st.fails >= SOURCE_FAIL_LIMIT) {\n    st.fails = 0\n    st.until = Date.now() + SOURCE_COOLDOWN\n  }\n  _sourceHealth[name] = st\n}\n\n// 用户ID兜底：弹窗不可用时，在最终失败提示中携带用户ID与脚本版本\nvar _pushUserIdOn = false\nvar _0x6b19 = function(text) {\n  var s = String(text || '')\n  if (!_pushUserIdOn || !_userId) return s\n  return s + '\\n' + _g(116) + _userId + _g(117) + SCRIPT_VERSION + '）'\n}\n\nvar _0x6b04 = function(platform, apiName, success, responseTime, quality) {\n  _0x6b1b(apiName, !!success)\n  if (!PANEL_REPORT_URL) return\n  try {\n    var q = String(quality || '')\n    var body = _g(84) + encodeURIComponent(platform)\n      + _g(85) + encodeURIComponent(apiName)\n      + _g(86) + (success ? 1 : 0)\n      + _g(87) + encodeURIComponent(String(responseTime))\n      + _g(88) + encodeURIComponent(_userId)\n      + _g(89) + encodeURIComponent(_clientType)\n      + _g(90)\n    if (q !== '') body += _g(91) + encodeURIComponent(q)\n    if (_cachedClientIp) body += _g(92) + encodeURIComponent(_cachedClientIp)\n    if (_deviceFp) body += _g(106) + encodeURIComponent(_deviceFp)\n    _0x6a01(PANEL_REPORT_URL, {\n      method: 'POST',\n      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },\n      body: body\n    }).then(function(resp) {\n      _0x6b13(resp && resp.statusCode, resp && resp.body)\n    }).catch(function() {})\n  } catch(e) {}\n}\n\n// 失效播放聚合上报：整首歌曲所有接口均失败时触发一次，按 request_id 去重合并\nvar _0x6b05 = function(platform, quality, candidates) {\n  if (!PANEL_REPORT_URL) return\n  try {\n    var _0x6b10 = []\n    for (var i = 0; i < candidates.length; i++) _0x6b10.push(candidates[i].name)\n    var reqId = 'R' + Math.random().toString(16).substring(2, 10) + Date.now().toString(16)\n    var body = _g(93)\n      + _g(94) + encodeURIComponent(reqId)\n      + '&platform=' + encodeURIComponent(platform)\n      + _g(88) + encodeURIComponent(_userId)\n      + _g(91) + encodeURIComponent(String(quality || ''))\n      + _g(95) + encodeURIComponent(JSON.stringify(_0x6b10))\n      + _g(96) + candidates.length\n    if (_cachedClientIp) body += _g(92) + encodeURIComponent(_cachedClientIp)\n    if (_deviceFp) body += _g(106) + encodeURIComponent(_deviceFp)\n    _0x6a01(PANEL_REPORT_URL, {\n      method: 'POST',\n      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },\n      body: body\n    }).then(function(resp) {\n      _0x6b13(resp && resp.statusCode, resp && resp.body)\n    }).catch(function() {})\n  } catch(e) {}\n}\n\nconst _0x6a05 = function(musicInfo) {\n  return musicInfo.hash || musicInfo.songmid || musicInfo.songId || musicInfo.id || musicInfo.rid || musicInfo.musicId || musicInfo.copyrightId || musicInfo.songid\n}\n\nconst _0x6a06 = function(platform, musicInfo) {\n  if (platform === _g(99)) return musicInfo.hash || musicInfo.songmid || musicInfo.id || musicInfo.rid || musicInfo.mid\n  if (platform === _g(100)) return musicInfo.songmid || musicInfo.strMediaMid || musicInfo.mediaId || musicInfo.id\n  if (platform === _g(101)) return musicInfo.copyrightId || musicInfo.songId || musicInfo.id || musicInfo.songmid\n  return musicInfo.songmid || musicInfo.id || musicInfo.songId || musicInfo.rid || musicInfo.hash\n}\n\nconst _0x6a07 = function(quality) {\n  var q = String(quality || '128k').toLowerCase()\n  if (q === 'jymaster' || q === 'jyeffect' || q === 'sky' || q === 'dolby' || q === 'atmos' || q === 'atmos_plus' || q === 'master') return 'lossless'\n  if (q === 'flac' || q === 'flac24bit' || q === 'hires') return 'lossless'\n  if (q === '320k' || q === '192k') return 'exhigh'\n  return 'standard'\n}\n\nconst _0x6a08 = function(musicInfo) {\n  var name = musicInfo.name || musicInfo.songName || ''\n  var singer = musicInfo.singer || musicInfo.artist || ''\n  if (name && singer) return name + ' ' + singer\n  return name\n}\n\n// ========== API 源获取函数 ==========\n\n// 念心SVIP - kw (从混淆代码提取的真实URL)\nvar _0x6d01 = {\n  [_g(103)]: _dec('nianxin_kw') + '?id={id}&level={level}&type=mp3',\n}\n// 302 中转解析：念心 kw/tx/kg 返回 *.php 接口地址，直接交给播放器会导致\n// 下载扩展名错误（.php 被存成 .mp3），文件打不开；探测 Location 取真实音频直链\n// Range 仅取 1 字节：若宿主自动跟随跳转，最多传输 1 字节，避免整首拉入内存\nconst _0x6a0a = function(url) {\n  return _0x6a01(url, {\n    method: 'GET',\n    headers: { 'User-Agent': 'Mozilla/5.0', 'Range': 'bytes=0-0' },\n    timeout: 3000,\n  }).then(function(resp) {\n    var h = (resp && resp.headers) || {}\n    var loc = h.location || h.Location\n    if (loc && _0x6a04(loc)) return loc\n    // 少数客户端会自动跟随跳转（读不到 Location）：回退接口地址，保证可播放\n    return url\n  }).catch(function() {\n    return url\n  })\n}\n\nconst _0x6c02 = function(source, musicInfo, quality) {\n  var songId = _0x6a06(source, musicInfo)\n  if (!songId) return Promise.reject(new Error(_g(19)))\n  var template = _0x6d01[source]\n  if (!template) return Promise.reject(new Error(_g(20)))\n  var level = _0x6a07(quality)\n  var url = template.replace('{id}', encodeURIComponent(String(songId))).replace('{level}', encodeURIComponent(level))\n  return _0x6a0a(url)\n}\n\n// 念心TX接口 - tx (返回302直链)\nvar NIANXIN_TX_URL = _dec('nianxin_tx')\nvar _0x6c03 = function(source, musicInfo, quality) {\n  if (source !== _g(100)) return Promise.reject(new Error(_g(21)))\n  var songId = _0x6a06('tx', musicInfo)\n  if (!songId) return Promise.reject(new Error(_g(22)))\n  var level = _0x6a07(quality)\n  // 该接口通过302重定向返回音频直链，解析 Location 后返回真实音频地址\n  return _0x6a0a(NIANXIN_TX_URL + '?id=' + encodeURIComponent(String(songId)) + '&level=' + level + '&type=mp3')\n}\n\n// 念心KG接口 - kg (返回302直链)\nvar NIANXIN_KG_URL = _dec('nianxin_kg')\nvar _0x6c06 = function(source, musicInfo, quality) {\n  if (source !== _g(99)) return Promise.reject(new Error(_g(23)))\n  var songId = _0x6a06('kg', musicInfo)\n  if (!songId) return Promise.reject(new Error(_g(24)))\n  var level = _0x6a07(quality)\n  return _0x6a0a(NIANXIN_KG_URL + '?id=' + encodeURIComponent(String(songId)) + '&level=' + level + '&type=mp3')\n}\n\n// gdstudio - 多平台支持 (wy/tx/kg/kw/mg)\nvar GDSTUDIO_SOURCE_MAP = { 'wy': 'netease', 'tx': 'qq', 'kg': 'kugou', 'kw': 'kuwo', 'mg': 'migu' }\nconst _0x6c0b = function(source, musicInfo, quality) {\n  var gdSource = GDSTUDIO_SOURCE_MAP[source]\n  if (!gdSource) return Promise.reject(new Error(_g(25)))\n  var songId = source === _g(102) ? _0x6a05(musicInfo) : _0x6a06(source, musicInfo)\n  if (!songId) return Promise.reject(new Error(_g(26)))\n  var brMap = { '128k': '128', '192k': '320', '320k': '320', 'flac': '740', 'hires': '999', 'flac24bit': '999', 'jyeffect': '999', 'sky': '999', 'jymaster': '999', 'dolby': '999', 'atmos': '999', 'atmos_plus': '999', 'master': '999' }\n  var br = brMap[quality] || '320'\n  return _0x6a02(_dec('gdstudio') + '?types=url&source=' + gdSource + '&id=' + encodeURIComponent(String(songId)) + '&br=' + br, {\n    method: 'GET',\n  }).then(function(body) {\n    if (body && body.url && _0x6a04(body.url)) return body.url\n    throw new Error(_g(27))\n  })\n}\n\n// QQ音乐直连vkey - tx (直接调用QQ音乐官方vkey接口，响应最快~0.13s)\n// 支持dolby全景声音质\nvar QQ_VKEY_URL = _dec('qq_vkey')\nvar QQ_CDN_URL = _dec('qq_cdn')\nvar QQ_VKEY_GUID = '10000'\n\nvar _qqVkeyRequest = function(filename, songmid) {\n  var payload = {\n    comm: { ct: 19, cv: 0, guid: QQ_VKEY_GUID, tmeAppID: 'qqmusic', qq: '0' },\n    hot: {\n      method: 'CgiGetHotVkey',\n      module: 'music.vkey.GetEVkey',\n      param: { filename: [filename], songmid: [String(songmid)] }\n    }\n  }\n  return _0x6a02(QQ_VKEY_URL, {\n    method: 'POST',\n    headers: { 'Content-Type': 'application/json' },\n    body: JSON.stringify(payload)\n  }).then(function(body) {\n    if (body && body.code === 0 && body.hot && body.hot.code === 0 &&\n        body.hot.data && body.hot.data.urls && body.hot.data.urls.length > 0) {\n      var purl = body.hot.data.urls[0].purl\n      if (purl) {\n        var fullUrl = QQ_CDN_URL + purl\n        if (_0x6a04(fullUrl)) return fullUrl\n      }\n    }\n    return null\n  })\n}\n\nvar _0x6c0c = function(source, musicInfo, quality) {\n  if (source !== _g(100)) return Promise.reject(new Error(_g(28)))\n  var songmid = musicInfo.songmid || musicInfo.strMediaMid || musicInfo.id || ''\n  var mediaMid = musicInfo.strMediaMid || songmid\n  if (!songmid) return Promise.reject(new Error(_g(29)))\n  // 音质格式映射，按优先级尝试\n  // QQ音乐CDN前缀: C400=128k, M800=320k, F000=FLAC, D000=HiRes\n  // A000/AI000(臻品母带)、Q000(全景声) 为加密容器，下载后无法播放，已剔除\n  var formatMap = {\n    '128k': [{ prefix: 'C400', ext: 'm4a' }],\n    '192k': [{ prefix: 'M800', ext: 'mp3' }, { prefix: 'C400', ext: 'm4a' }],\n    '320k': [{ prefix: 'M800', ext: 'mp3' }, { prefix: 'C400', ext: 'm4a' }],\n    'flac': [{ prefix: 'F000', ext: 'flac' }, { prefix: 'M800', ext: 'mp3' }],\n    'flac24bit': [{ prefix: 'D000', ext: 'flac' }, { prefix: 'F000', ext: 'flac' }, { prefix: 'M800', ext: 'mp3' }],\n    'hires': [{ prefix: 'D000', ext: 'flac' }, { prefix: 'F000', ext: 'flac' }, { prefix: 'M800', ext: 'mp3' }],\n    'dolby': [{ prefix: 'D000', ext: 'flac' }, { prefix: 'F000', ext: 'flac' }, { prefix: 'M800', ext: 'mp3' }],\n    'atmos': [{ prefix: 'D000', ext: 'flac' }, { prefix: 'F000', ext: 'flac' }, { prefix: 'M800', ext: 'mp3' }],\n    'atmos_plus': [{ prefix: 'D000', ext: 'flac' }, { prefix: 'F000', ext: 'flac' }, { prefix: 'M800', ext: 'mp3' }],\n    'jyeffect': [{ prefix: 'D000', ext: 'flac' }, { prefix: 'F000', ext: 'flac' }, { prefix: 'M800', ext: 'mp3' }],\n    'sky': [{ prefix: 'D000', ext: 'flac' }, { prefix: 'F000', ext: 'flac' }, { prefix: 'M800', ext: 'mp3' }],\n    'jymaster': [{ prefix: 'D000', ext: 'flac' }, { prefix: 'F000', ext: 'flac' }, { prefix: 'M800', ext: 'mp3' }],\n    'master': [{ prefix: 'D000', ext: 'flac' }, { prefix: 'F000', ext: 'flac' }, { prefix: 'M800', ext: 'mp3' }]\n  }\n  var formats = formatMap[quality] || formatMap['320k']\n  // 依次尝试不同格式，第一个成功即返回\n  var tryFormat = function(index) {\n    if (index >= formats.length) {\n      return Promise.reject(new Error(_g(30)))\n    }\n    var fmt = formats[index]\n    var filename = fmt.prefix + mediaMid + '.' + fmt.ext\n    return _qqVkeyRequest(filename, songmid).then(function(url) {\n      if (url) return url\n      return tryFormat(index + 1)\n    })\n  }\n  return tryFormat(0)\n}\n\n// 玉宁熙tx主接口 - tx (带APIKEY)\nvar YNX_TX_URL = _dec('ynx_tx')\nvar YNX_TX2_URL = _dec('ynx_tx2')\nvar YNX_APIKEY = _dec('ynx_apikey_a') + _dec('ynx_apikey_b')\n\n// 校验玉宁熙返回的URL是否匹配请求的音质，避免音质降级\nvar _checkYnxQuality = function(quality, url) {\n  if (!url) return false\n  var q = String(quality || '128k').toLowerCase()\n  // 128k 不降级检查\n  if (q === '128k') return true\n  // 320k 不应返回 C400（128k m4a）\n  if (q === '320k' || q === '192k') {\n    return url.indexOf('C400') === -1\n  }\n  // 无损/全景声应包含 flac 或高品质标识，避免 C400\n  if (q === 'flac' || q === 'flac24bit' || q === 'hires' || q === 'dolby' || q === 'atmos' || q === 'atmos_plus' || q === 'jyeffect' || q === 'sky' || q === 'jymaster' || q === 'master') {\n    return url.indexOf('C400') === -1\n  }\n  return true\n}\n\nvar _0x6c01 = function(source, musicInfo, quality) {\n  if (source !== _g(100)) return Promise.reject(new Error(_g(31)))\n  var songmid = _0x6a06('tx', musicInfo)\n  if (!songmid) return Promise.reject(new Error(_g(32)))\n  // 音质映射为中文type参数\n  // 臻品母带=master, 臻品全景声=atmos/dolby, SQ无损=flac, HQ高品质=320k, 低品质=128k\n  var typeMap = { '128k': '低品质', '192k': 'HQ高品质', '320k': 'HQ高品质', 'flac': 'SQ无损', 'hires': 'SQ无损', 'flac24bit': '臻品全景声', 'dolby': '臻品全景声', 'atmos': '臻品全景声', 'atmos_plus': '臻品全景声', 'jyeffect': '臻品全景声', 'sky': '臻品全景声', 'jymaster': '臻品母带', 'master': '臻品母带' }\n  var type = encodeURIComponent(typeMap[quality] || 'HQ高品质')\n  // 主接口地址由资源表解码获得\n  return _0x6a02(YNX_TX_URL + '?type=' + type + '&mid=' + encodeURIComponent(String(songmid)) + '&apikey=' + YNX_APIKEY, {\n    method: 'GET',\n  }).then(function(body) {\n    if (body && body.code === 0 && body.data && body.data.music) {\n      var musicUrl = body.data.music\n      if (_0x6a04(musicUrl)) {\n        if (_checkYnxQuality(quality, musicUrl)) return musicUrl\n        throw new Error(_g(33))\n      }\n    }\n    // 主接口失败，尝试次接口\n    return _0x6a02(YNX_TX2_URL + '?mid=' + encodeURIComponent(String(songmid)), {\n      method: 'GET',\n    }).then(function(body2) {\n      if (body2) {\n        // 按音质依次尝试字段\n        var fields = ['song_play_url_hq', 'song_play_url_standard', 'song_play_url']\n        if (quality === 'flac' || quality === 'flac24bit') {\n          fields = ['song_play_url_pq', 'song_play_url_sq', 'song_play_url_hq', 'song_play_url_standard', 'song_play_url']\n        } else if (quality === '128k') {\n          fields = ['song_play_url_standard', 'song_play_url', 'song_play_url_fq']\n        }\n        for (var i = 0; i < fields.length; i++) {\n          var url = body2[fields[i]]\n          if (url && _0x6a04(url)) {\n            if (_checkYnxQuality(quality, url)) return url\n          }\n        }\n      }\n      throw new Error(_g(34))\n    })\n  })\n}\n\n// 念心wy接口 - wy\nvar NIANXIN_WY_URL = _dec('nianxin_wy')\n\nvar _0x6c08 = function(source, musicInfo, quality) {\n  if (source !== _g(102)) return Promise.reject(new Error(_g(35)))\n  var songId = musicInfo.songId || musicInfo.musicId || musicInfo.id || ''\n  if (!songId) return Promise.reject(new Error(_g(36)))\n  var levelMap = { '128k': 'standard', '192k': 'exhigh', '320k': 'exhigh', 'flac': 'lossless', 'hires': 'hires', 'flac24bit': 'hires', 'jyeffect': 'jyeffect', 'sky': 'sky', 'jymaster': 'jymaster', 'dolby': 'dolby', 'atmos': 'dolby', 'atmos_plus': 'dolby', 'master': 'jymaster' }\n  var level = levelMap[quality] || 'exhigh'\n  return _0x6a02(NIANXIN_WY_URL + '?id=' + encodeURIComponent(String(songId)) + '&level=' + level, {\n    method: 'GET',\n  }).then(function(body) {\n    if (body && body.code === 200 && body.url && _0x6a04(body.url)) return body.url.trim()\n    throw new Error(_g(70) + (body && body.msg ? body.msg : '未返回有效链接'))\n  })\n}\n\n// wwwweb - wy/kw (POST JSON，返回真实直链)\nvar WWWWEB_URL = _dec('wwwweb')\nvar _0x6c0a = function(source, musicInfo, quality) {\n  if (source !== _g(102) && source !== _g(103)) return Promise.reject(new Error(_g(37)))\n  var songId = _0x6a06(source, musicInfo)\n  if (!songId) return Promise.reject(new Error(_g(38)))\n  return _0x6a02(WWWWEB_URL, {\n    method: 'POST',\n    headers: { 'Content-Type': 'application/json', 'User-Agent': 'lx-music-request/2.9.0' },\n    body: JSON.stringify({ source: source, musicId: String(songId), quality: quality || '320k' }),\n    timeout: 6000,\n  }).then(function(body) {\n    if (body && body.code === 200 && body.url && _0x6a04(body.url)) return body.url\n    throw new Error(_g(71) + (body && body.message ? body.message : '未返回有效链接'))\n  })\n}\n\n// ========== vkeys 腾讯直链 - tx ==========\n// GET /music/tencent/song/link?mid=<songmid> 直接返回腾讯官方可播放直链（多为FLAC）\nvar VKEYS_TX_URL = _dec('vkeys_tx')\nvar _0x6c04 = function(source, musicInfo, quality) {\n  if (source !== _g(100)) return Promise.reject(new Error(_g(43)))\n  var songId = _0x6a06('tx', musicInfo)\n  if (!songId) return Promise.reject(new Error(_g(44)))\n  return _0x6a02(VKEYS_TX_URL + '?mid=' + encodeURIComponent(String(songId)), {\n    method: 'GET',\n    timeout: 6000,\n  }).then(function(body) {\n    var u = body && body.data && (body.data.url || body.data.link)\n    if (u && _0x6a04(u)) return u\n    if (body && body.url && _0x6a04(body.url)) return body.url\n    throw new Error(_g(74) + (body && body.message ? body.message : '未返回有效链接'))\n  })\n}\n\n// ========== 咪咕搜索播放 - mg ==========\n// 音乐软件传入的咪咕ID多为copyrightId，需先经搜索接口换取18位contentId，\n// 再调用 listenSong.do（该接口302重定向到咪咕官方音频直链，免费曲目可用）\nvar MIGU_SEARCH_URL = _dec('migu_search')\nvar MIGU_LISTEN_URL = _dec('migu_listen')\n\nvar _isContentId = function(id) {\n  return /^\\d{18}$/.test(String(id || ''))\n}\n\nvar _0x6c0d = function(source, musicInfo, quality) {\n  if (source !== _g(101)) return Promise.reject(new Error(_g(45)))\n  var toneMap = { '128k': 'PQ', '192k': 'HQ', '320k': 'HQ', 'flac': 'SQ', 'hires': 'SQ', 'flac24bit': 'ZQ', 'atmos': 'ZQ', 'atmos_plus': 'ZQ', 'master': 'ZQ' }\n  var toneFlag = toneMap[quality] || 'HQ'\n  var rawId = _0x6a06('mg', musicInfo)\n\n  var buildListen = function(contentId, copyrightId) {\n    var u = MIGU_LISTEN_URL + '?toneFlag=' + toneFlag + '&contentId=' + encodeURIComponent(String(contentId))\n    if (copyrightId) u += '&copyrightId=' + encodeURIComponent(String(copyrightId))\n    return u + '&netType=01&resourceType=2&formatType=' + toneFlag + '&channel=014000D'\n  }\n\n  // 调用 listenSong.do：免费曲目返回 302 直链（读取 Location），VIP 曲目返回 JSON 提示\n  var resolveListen = function(contentId, copyrightId) {\n    var listenUrl = buildListen(contentId, copyrightId)\n    return _0x6a01(listenUrl, {\n      method: 'GET',\n      headers: {\n        'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36',\n        'Referer': _dec('migu_referer_app'),\n      },\n      timeout: 6000,\n    }).then(function(resp) {\n      var h = resp.headers || {}\n      var loc = h.location || h.Location\n      if (loc && _0x6a04(loc)) return loc\n      var body = resp.body\n      if (body && body.data && body.data.url && _0x6a04(body.data.url)) return body.data.url\n      if (body && body.url && _0x6a04(body.url)) return body.url\n      // JSON 响应说明无试听地址（多为 VIP 曲目）；否则视为已重定向到音频，直接返回接口地址\n      if (body && typeof body === 'object' && (body.info || body.msg || body.code)) {\n        throw new Error(_g(75) + (body.info || body.msg || '无试听地址'))\n      }\n      return listenUrl\n    })\n  }\n\n  // 同时拿到18位contentId与独立copyrightId时可直接解析；否则走搜索补齐参数\n  var rawCrid = musicInfo.copyrightId ? String(musicInfo.copyrightId) : ''\n  if (_isContentId(rawId) && rawCrid && !_isContentId(rawCrid)) {\n    return resolveListen(rawId, rawCrid)\n  }\n\n  var keyword = _0x6a08(musicInfo)\n  if (!keyword) return Promise.reject(new Error(_g(46)))\n  return _0x6a02(MIGU_SEARCH_URL + '?keyword=' + encodeURIComponent(keyword) + '&pageNo=1&pageSize=5', {\n    method: 'GET',\n    headers: {\n      'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36',\n      'Referer': _dec('migu_referer'),\n    },\n    timeout: 6000,\n  }).then(function(body) {\n    var list = body && body.data\n    if (!list || !list.length) throw new Error(_g(47))\n    // 优先匹配同名同歌手，其次同名，最后取第一条\n    var picked = null\n    var wantName = String(musicInfo.name || musicInfo.songName || '')\n    var wantSinger = String(musicInfo.singer || musicInfo.artist || '')\n    for (var i = 0; i < list.length; i++) {\n      var sameName = !wantName || String(list[i].songName || '') === wantName\n      var sameSinger = !wantSinger || String(list[i].singer || '').indexOf(wantSinger) !== -1\n      if (sameName && sameSinger) { picked = list[i]; break }\n      if (!picked && sameName) picked = list[i]\n    }\n    if (!picked) picked = list[0]\n    var contentId = picked.contentId || picked.songId || ''\n    if (!contentId) throw new Error(_g(48))\n    return resolveListen(contentId, picked.copyrightId || '')\n  })\n}\n\n// ========== 收集の聚合接口 (tx) ==========\nvar SHOUJI_TX_URL = _dec('shouji_tx_a') + _dec('shouji_tx_b') + _dec('shouji_tx_c')\n\nvar _0x6c0f = function(source, musicInfo, quality) {\n  if (source !== _g(100)) return Promise.reject(new Error(_g(51)))\n  var songmid = _0x6a06('tx', musicInfo) || _0x6a05(musicInfo)\n  if (!songmid) return Promise.reject(new Error(_g(52)))\n  return _0x6a02(SHOUJI_TX_URL + '&mid=' + encodeURIComponent(String(songmid)), {\n    method: 'GET',\n    timeout: 5000,\n  }).then(function(body) {\n    var u = body && (body.url || (body.data && body.data.url)) || ''\n    if (_0x6a04(u)) return u\n    throw new Error(_g(53))\n  })\n}\n// ========== v2.2.0 新增可用源 ==========\n\n// vkeys腾讯v2 - tx (mid + quality 参数)\nvar VKEYS_V2_URL = _dec('vkeys_tx_v2')\n\nvar _0x6c05 = function(source, musicInfo, quality) {\n  if (source !== _g(100)) return Promise.reject(new Error(_g(55)))\n  var songmid = _0x6a06('tx', musicInfo)\n  if (!songmid) return Promise.reject(new Error(_g(56)))\n  var qMap = { '128k': '6', '192k': '7', '320k': '8', 'flac': '10', 'flac24bit': '11', 'hires': '11', 'jyeffect': '11', 'sky': '11', 'dolby': '11', 'atmos': '11', 'atmos_plus': '11', 'jymaster': '11', 'master': '11' }\n  var qc = qMap[quality] || '8'\n  return _0x6a02(VKEYS_V2_URL + '?mid=' + encodeURIComponent(String(songmid)) + _g(91) + qc, {\n    method: 'GET',\n    timeout: 6000,\n  }).then(function(body) {\n    var u = body && body.data && (body.data.url || body.data.link)\n    if (u && _0x6a04(u)) return u\n    throw new Error(_g(78) + ((body && (body.message || body.msg)) || '未返回有效链接'))\n  })\n}\n\n// aa.cab - tx 搜索式取链 (msg + n + type 参数)\nvar AACAB_TX_URL = _dec('aa_cab_tx')\n\nvar _0x6c11 = function(source, musicInfo, quality) {\n  if (source !== _g(100)) return Promise.reject(new Error(_g(57)))\n  var keyword = _0x6a08(musicInfo)\n  if (!keyword) return Promise.reject(new Error(_g(58)))\n  // type: 0=M500(128k) 1=M800(320k) 4=F000(FLAC) 5=AI000(加密母带，不可播放)\n  // 母带/全景声类一律取 4（真 FLAC），不请求加密容器\n  var tMap = { '128k': '0', '192k': '1', '320k': '1', 'flac': '4', 'flac24bit': '4', 'hires': '4', 'jyeffect': '4', 'sky': '4', 'dolby': '4', 'atmos': '4', 'atmos_plus': '4', 'jymaster': '4', 'master': '4' }\n  var t = tMap[quality] || '1'\n  return _0x6a02(AACAB_TX_URL + '?msg=' + encodeURIComponent(keyword) + '&n=1&type=' + t, {\n    method: 'GET',\n    timeout: 6000,\n  }).then(function(body) {\n    if (body) {\n      var u = (body.data && (body.data.music || body.data.url)) || body.playUrl || body.url\n      if (u && _0x6a04(u)) return u\n    }\n    throw new Error(_g(59))\n  })\n}\n\n// oiapi咪咕 - mg 搜索式取链 (msg + br + n 参数)\nvar OIAPI_MIGU_URL = _dec('oiapi_migu')\n\nvar _0x6c12 = function(source, musicInfo, quality) {\n  if (source !== _g(101)) return Promise.reject(new Error(_g(60)))\n  var keyword = _0x6a08(musicInfo)\n  if (!keyword) return Promise.reject(new Error(_g(61)))\n  var brMap = { '128k': 'LQ', '192k': 'HQ', '320k': 'HQ', 'flac': 'SQ', 'flac24bit': 'SQ', 'hires': 'SQ', 'jyeffect': 'SQ', 'sky': 'SQ', 'dolby': 'SQ', 'atmos': 'SQ', 'atmos_plus': 'SQ', 'jymaster': 'SQ', 'master': 'SQ' }\n  var br = brMap[quality] || 'HQ'\n  return _0x6a02(OIAPI_MIGU_URL + '?msg=' + encodeURIComponent(keyword) + '&br=' + br + '&n=1', {\n    method: 'GET',\n    timeout: 6000,\n  }).then(function(body) {\n    var u = body && ((body.data && body.data.url) || body.url)\n    if (u && _0x6a04(u)) return u\n    throw new Error(_g(62))\n  })\n}\n\n// 酷我官方mobi - kw (官方接口，响应最快~0.1s)\nvar _0x6d02 = _dec('kw_mobi')\n\nvar _0x6c13 = function(source, musicInfo, quality) {\n  if (source !== _g(103)) return Promise.reject(new Error(_g(63)))\n  var rid = _0x6a06('kw', musicInfo)\n  if (!rid) return Promise.reject(new Error(_g(64)))\n  // 该接口 br=flac 返回 48k AAC；无损档必须用 2000kflac（真 FLAC）\n  var q = String(quality || '128k').toLowerCase()\n  var lossless = q !== '128k' && q !== '192k' && q !== '320k'\n  var br = q === '128k' ? '128kmp3' : (lossless ? '2000kflac' : '320kmp3')\n  return _0x6a02(_0x6d02 + '?f=web&user=0&source=kwplayerhd_ar_6.6.6.6_tianbao_T1A_qirui.apk&type=convert_url_with_sign&rid=' + encodeURIComponent(String(rid)) + '&br=' + br, {\n    method: 'GET',\n    headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android) AppleWebKit/537.36' },\n    timeout: 5000,\n  }).then(function(body) {\n    var data = body && body.data\n    var u = data && data.url\n    if (!u || !_0x6a04(u)) throw new Error(_g(79) + ((body && (body.msg || body.message)) || '获取失败'))\n    // 校验实际返回格式，避免请求无损却拿到低码率 AAC\n    var fmt = String(data.format || '').toLowerCase()\n    var rate = Number(data.bitrate || 0)\n    if (lossless) {\n      if (fmt !== 'flac' && !(rate >= 1000)) throw new Error(_g(79) + _g(107))\n    } else if (q === '320k' || q === '192k') {\n      if (fmt !== 'flac' && !(rate >= 320)) throw new Error(_g(79) + _g(107))\n    }\n    return u\n  })\n}\n\n// ========== API 源列表 ==========\n// txTier: TX平台专用分层竞速优先级，1=优先层（真实音质、响应快），2=备用层\nconst _0x6b00 = [\n  // 公网源\n  { name: _g(0),       fetch: _0x6c01,       sources: [_g(100)], txTier: 2 },\n  { name: _g(1),     fetch: _0x6c02,     sources: [_g(103)] },\n  { name: _g(2),       fetch: _0x6c03,   sources: [_g(100)], txTier: 1 },\n  { name: _g(3),    fetch: _0x6c04,     sources: [_g(100)], txTier: 1 },\n  { name: _g(4),  fetch: _0x6c05,     sources: [_g(100)], txTier: 1 },\n  { name: _g(5),       fetch: _0x6c06,   sources: [_g(99)] },\n  { name: _g(7),        fetch: _0x6c08,   sources: [_g(102)] },\n  { name: _g(9),       fetch: _0x6c0a,      sources: [_g(102), _g(103)] },\n  { name: _g(10),     fetch: _0x6c0b,    sources: [_g(102)] },\n  // v1.1.7 新增源\n  { name: _g(11),   fetch: _0x6c0c,      sources: [_g(100)], txTier: 2 },\n  { name: _g(12),     fetch: _0x6c0d,    sources: [_g(101)] },\n  // v1.3.0 新增源\n  { name: _g(14),       fetch: _0x6c0f,    sources: [_g(100)], txTier: 2 },\n  // v2.2.0 新增可用源 - vkeys v2 / aa.cab / oiapi咪咕 / 酷我mobi\n  { name: _g(16),       fetch: _0x6c11,     sources: [_g(100)], txTier: 2 },\n  { name: _g(17),    fetch: _0x6c12,   sources: [_g(101)] },\n  { name: _g(18),      fetch: _0x6c13,      sources: [_g(103)] },\n]\n\n// ========== 核心逻辑：并发竞速策略 ==========\n// 对同一平台的所有可用源同时发起请求，取最快返回的有效URL\n// 每个源设置4秒超时，避免慢速API阻塞；任一成功即返回\nvar RACE_TIMEOUT = 4000\n\n// 安全调用源取链：同步异常转为 rejected Promise，避免提前中断竞速计数\nvar _0x6b1c = function(apiSource, source, musicInfo, quality) {\n  try {\n    return apiSource.fetch(source, musicInfo, quality)\n  } catch (e) {\n    return Promise.reject(e)\n  }\n}\n\n// 并发竞速：所有候选源同时请求，任一成功即返回\nvar _0x6b02 = function(candidates, source, musicInfo, quality) {\n  if (candidates.length === 0) {\n    return Promise.reject(new Error(_g(65)))\n  }\n  // 单源直接返回（带超时）\n  if (candidates.length === 1) {\n    var t0 = Date.now()\n    return _0x6a03(_0x6b1c(candidates[0], source, musicInfo, quality), RACE_TIMEOUT).then(function(url) {\n      var elapsed = Date.now() - t0\n      var ok = !!(url && _0x6a04(url))\n      _0x6b04(source, candidates[0].name, ok, elapsed, quality)\n      if (ok) return url\n      return Promise.reject(new Error(candidates[0].name + ': 无效URL'))\n    }).catch(function(e) {\n      var elapsed = Date.now() - t0\n      _0x6b04(source, candidates[0].name, false, elapsed, quality)\n      _0x6b05(source, quality, candidates)\n      throw new Error(_0x6b19(e && e.message ? e.message : e))\n    })\n  }\n  // 多源并发竞速\n  var errors = []\n  var resolved = false\n  var aborts = []\n  var abortAll = function() {\n    for (var k = 0; k < aborts.length; k++) {\n      try { aborts[k]() } catch (e) {}\n    }\n    aborts = []\n  }\n  return new Promise(function(resolve, reject) {\n    var pending = candidates.length\n    var onSettled = function() {\n      pending--\n      if (pending === 0 && !resolved) {\n        _0x6b05(source, quality, candidates)\n        abortAll()\n        reject(new Error(_0x6b19(_g(80) + errors.join('\\n'))))\n      }\n    }\n    for (var i = 0; i < candidates.length; i++) {\n      (function(apiSource) {\n        var t0 = Date.now()\n        var raw = _0x6b1c(apiSource, source, musicInfo, quality)\n        aborts.push(function() {\n          try { if (raw && typeof raw.abort === 'function') raw.abort() } catch (e) {}\n        })\n        _0x6a03(raw, RACE_TIMEOUT).then(function(url) {\n          if (resolved) return\n          var elapsed = Date.now() - t0\n          if (url && _0x6a04(url)) {\n            _0x6b04(source, apiSource.name, true, elapsed, quality)\n            resolved = true\n            abortAll()\n            resolve(url)\n          } else {\n            _0x6b04(source, apiSource.name, false, elapsed, quality)\n            errors.push(apiSource.name + ': 无效URL')\n            onSettled()\n          }\n        }).catch(function(e) {\n          if (resolved) return\n          var elapsed = Date.now() - t0\n          _0x6b04(source, apiSource.name, false, elapsed, quality)\n          errors.push(apiSource.name + ': ' + (e.message || e))\n          onSettled()\n        })\n      })(candidates[i])\n    }\n  })\n}\n\n// TX 平台延迟并发：优先层立即启动，备用层延迟300ms加入竞速\nvar _0x6b03 = function(tier1, tier2, source, musicInfo, quality) {\n  if (tier1.length === 0 && tier2.length === 0) {\n    return Promise.reject(new Error(_g(65)))\n  }\n  if (tier2.length === 0) return _0x6b02(tier1, source, musicInfo, quality)\n  if (tier1.length === 0) return _0x6b02(tier2, source, musicInfo, quality)\n\n  var errors = []\n  var resolved = false\n  var settled = 0\n  var totalPending = tier1.length + tier2.length\n  var aborts = []\n  var tier2Timer = null\n  var allTier = tier1.concat(tier2)\n  var abortAll = function() {\n    for (var k = 0; k < aborts.length; k++) {\n      try { aborts[k]() } catch (e) {}\n    }\n    aborts = []\n  }\n\n  return new Promise(function(resolve, reject) {\n    var onSettled = function() {\n      settled++\n      if (settled === totalPending && !resolved) {\n        if (tier2Timer) { clearTimeout(tier2Timer); tier2Timer = null }\n        _0x6b05(source, quality, allTier)\n        abortAll()\n        reject(new Error(_0x6b19(_g(80) + errors.join('\\n'))))\n      }\n    }\n    var launch = function(apiSource) {\n      if (resolved) return\n      var t0 = Date.now()\n      var raw = _0x6b1c(apiSource, source, musicInfo, quality)\n      aborts.push(function() {\n        try { if (raw && typeof raw.abort === 'function') raw.abort() } catch (e) {}\n      })\n      _0x6a03(raw, RACE_TIMEOUT).then(function(url) {\n        if (resolved) return\n        var elapsed = Date.now() - t0\n        if (url && _0x6a04(url)) {\n          _0x6b04(source, apiSource.name, true, elapsed, quality)\n          resolved = true\n          if (tier2Timer) { clearTimeout(tier2Timer); tier2Timer = null }\n          abortAll()\n          resolve(url)\n        } else {\n          _0x6b04(source, apiSource.name, false, elapsed, quality)\n          errors.push(apiSource.name + ': 无效URL')\n          onSettled()\n        }\n      }).catch(function(e) {\n        if (resolved) return\n        var elapsed = Date.now() - t0\n        _0x6b04(source, apiSource.name, false, elapsed, quality)\n        errors.push(apiSource.name + ': ' + (e.message || e))\n        onSettled()\n      })\n    }\n\n    // 优先层立即启动\n    for (var i = 0; i < tier1.length; i++) launch(tier1[i])\n    // 备用层延迟300ms启动，给优先层先发优势\n    if (typeof setTimeout === 'function') {\n      tier2Timer = setTimeout(function() {\n        tier2Timer = null\n        if (resolved) return\n        for (var j = 0; j < tier2.length; j++) launch(tier2[j])\n      }, 300)\n    } else {\n      for (var k = 0; k < tier2.length; k++) launch(tier2[k])\n    }\n  })\n}\n\nconst _0x6b01 = function(source, musicInfo, quality) {\n  // 版本被面板停用（精确清单/版本下限）时拒绝所有请求，与面板说明对齐\n  if (_scriptDisabled) {\n    return Promise.reject(new Error(_g(66)))\n  }\n  // 应用面板的最大音质限制：超出档位自动降级到允许的最高音质\n  quality = _0x6b09(quality)\n  // 筛选支持该平台的源\n  var candidates = []\n  for (var i = 0; i < _0x6b00.length; i++) {\n    if (_0x6b00[i].sources.indexOf(source) !== -1) {\n      candidates.push(_0x6b00[i])\n    }\n  }\n  if (candidates.length === 0) {\n    return Promise.reject(new Error(_g(81) + source))\n  }\n  // 按面板统计的请求速度（平均响应时间）重排优先级：快者先发\n  candidates = _0x6b0a(candidates, source)\n  // 跳过处于熔断期的接口；若全部处于熔断期则回退全部，避免无法播放\n  var healthy = []\n  for (var h = 0; h < candidates.length; h++) {\n    if (!_0x6b1a(candidates[h].name)) healthy.push(candidates[h])\n  }\n  if (healthy.length > 0) candidates = healthy\n  // TX 平台使用延迟并发：优先层立即启动，备用层延迟300ms加入\n  // 优先层为真实音质源（念心TX、vkeys腾讯/v2），备用层为玉宁熙、aa.cab 等\n  if (source === _g(100)) {\n    var tier1 = []\n    var tier2 = []\n    for (var j = 0; j < candidates.length; j++) {\n      if (candidates[j].txTier === 1) tier1.push(candidates[j])\n      else tier2.push(candidates[j])\n    }\n    return _0x6b03(tier1, tier2, source, musicInfo, quality).then(function(url) {\n      return _0x6a09(url)\n    })\n  }\n  return _0x6b02(candidates, source, musicInfo, quality).then(function(url) {\n    return _0x6a09(url)\n  })\n}\n\n// ========== _0x6b10 对象（对齐官方示例结构）==========\nconst _0x6b10 = {\n  [_g(103)]: {\n    [_g(98)]: function(musicInfo, quality) {\n      return _0x6b01('kw', musicInfo, quality)\n    },\n  },\n  [_g(99)]: {\n    [_g(98)]: function(musicInfo, quality) {\n      return _0x6b01('kg', musicInfo, quality)\n    },\n  },\n  [_g(100)]: {\n    [_g(98)]: function(musicInfo, quality) {\n      return _0x6b01('tx', musicInfo, quality)\n    },\n  },\n  [_g(102)]: {\n    [_g(98)]: function(musicInfo, quality) {\n      return _0x6b01('wy', musicInfo, quality)\n    },\n  },\n  [_g(101)]: {\n    [_g(98)]: function(musicInfo, quality) {\n      return _0x6b01('mg', musicInfo, quality)\n    },\n  },\n}\n\n// 注册应用 API 请求事件\n// 官方约定：回调必须返回 Promise；此处对平台缺失/参数缺失/同步异常全部兜底为 Promise.reject，\n// 避免同步抛错掩盖真实原因（初始化与请求阶段的异常在部分宿主中会导致脚本判定失败）\non(EVENT_NAMES.request, function(params) {\n  try {\n    var source = params ? params.source : ''\n    var action = params ? params.action : ''\n    var info = (params && params.info) || {}\n    switch (action) {\n      case _g(98): {\n        var api = _0x6b10[source]\n        if (!api || typeof api[_g(98)] !== 'function') {\n          return Promise.reject(new Error(_g(82) + source))\n        }\n        if (!info.musicInfo) {\n          return Promise.reject(new Error(_g(67)))\n        }\n        return api[_g(98)](info.musicInfo, info.type).catch(function(err) {\n          _0x6b0f(err)\n          return Promise.reject(err)\n        })\n      }\n      default:\n        _0x6b0e('action(' + action + ') not support')\n        return Promise.reject(new Error(_g(68)))\n    }\n  } catch (e) {\n    return Promise.reject(e)\n  }\n})\n\n// ========== 更新检查 ==========\n// 脚本初始化时异步检查面板是否有新版本，若有则发送 updateAlert 事件\n// 参考文档: https://www.lxmusic.cn/docs/music-source/\nvar SCRIPT_VERSION = 'v2.2.2-261031-fix'\n\n// 版本号格式：版本号-YYMMDD[-fix]，如 v2.2.2-261030-fix\n// 比较顺序：核心数字逐段 → 日期（缺省 0）→ fix 补丁级（无 0 / 有 1）\nvar _parseVersion = function(v) {\n  var s = String(v || '').trim().replace(/^v/i, '')\n  var m = /^(\\d+(?:\\.\\d+)*)(?:RC\\d+)?(?:-(\\d{6}))?(-fix)?$/i.exec(s)\n  if (!m) return { nums: [], date: 0, fix: 0 }\n  return {\n    nums: m[1].split('.').map(function(n) { return parseInt(n, 10) || 0 }),\n    date: m[2] ? parseInt(m[2], 10) : 0,\n    fix: m[3] ? 1 : 0\n  }\n}\n\nvar _compareVersion = function(v1, v2) {\n  var a = _parseVersion(v1)\n  var b = _parseVersion(v2)\n  var len = Math.max(a.nums.length, b.nums.length)\n  for (var i = 0; i < len; i++) {\n    var na = a.nums[i] || 0\n    var nb = b.nums[i] || 0\n    if (na > nb) return 1\n    if (na < nb) return -1\n  }\n  if (a.date !== b.date) return a.date > b.date ? 1 : -1\n  if (a.fix !== b.fix) return a.fix > b.fix ? 1 : -1\n  return 0\n}\n\n// ========== 消息收集器 ==========\n// LX 文档硬性限制：updateAlert 每次运行脚本只能调用一次（官方 preload 再次调用直接 reject）。\n// 因此广播/定向通知/停用提示/更新日志/用户ID 全部先入队，最后合并为唯一一条弹窗。\nvar _pendingMsgs = []\n// 本次运行是否已经发送过 updateAlert（官方限制每次运行只能弹一次）\nvar _alertSent = false\nvar _0x6b0b = function(text) {\n  if (!text) return\n  // 已弹过更新提示后不再入队：LX 不允许第二次 updateAlert，避免消息堆积\n  if (_alertSent) return\n  _pendingMsgs.push(String(text))\n}\n// 合并收集到的全部消息并只发送一次 updateAlert（总量截断 1024 字符）\nvar _0x6b0c = function(updateUrl) {\n  if (_alertSent) {\n    _pendingMsgs = []\n    return false\n  }\n  if (_pendingMsgs.length === 0) return false\n  var log = _pendingMsgs.join('\\n\\n')\n  if (log.length > 1024) log = log.substring(0, 1024)\n  _pendingMsgs = []\n  // 无论成功与否都标记已发送：重复调用必然被官方拒绝，无需再次尝试\n  _alertSent = true\n  // 始终携带 updateUrl 字段（无更新地址时为空串）：与可正常弹窗的 v2.2.2 行为一致\n  var data = { log: log, updateUrl: updateUrl || '' }\n  if (typeof send !== 'function') {\n    _0x6b16('fail', '客户端不支持 updateAlert')\n    return true\n  }\n  try {\n    var ret = send(EVENT_NAMES.updateAlert, data)\n    // 投递结果回传面板，悬停「弹窗投递」可诊断客户端开关状态\n    if (ret && typeof ret.then === 'function') {\n      ret.then(function() {\n        _0x6b16('ok')\n      }, function(e) {\n        _0x6b16('fail', e && e.message ? e.message : e)\n      })\n    } else {\n      _0x6b16('ok')\n    }\n  } catch (e) {\n    _0x6b16('fail', e && e.message ? e.message : e)\n  }\n  return true\n}\n\n// ========== 最大音质限制（面板 check_update 下发，用户规则优先于全局规则）==========\nvar _maxQuality = ''\n// 扩展音质档位：非官方档位，官方 preload 会按 supportQualitys 过滤，\n// 仅对允许扩展档位的客户端生效，不影响原有 4 档\nvar _EXTRA_QUALITYS = ['192k', 'hires', 'dolby', 'atmos', 'atmos_plus', 'jyeffect', 'sky', 'jymaster', 'master']\n// 档位高低（与面板 qualityWhitelist 逐一对应）\nvar _qualityRank = { standard: 0, '128k': 1, '192k': 2, '320k': 3, 'flac': 4, 'hires': 5, 'flac24bit': 6, dolby: 7, atmos: 7, atmos_plus: 7, jyeffect: 7, sky: 7, jymaster: 8, master: 8 }\nvar _0x6b09 = function(quality) {\n  if (!_maxQuality) return quality\n  var q = String(quality || '128k').toLowerCase()\n  var cap = String(_maxQuality).toLowerCase()\n  var rq = _qualityRank[q]\n  var rc = _qualityRank[cap]\n  // 未知档位不做降级，避免误伤应用新增的音质\n  if (rq === undefined || rc === undefined || rq <= rc) return quality\n  return cap\n}\n\n// ========== 版本停用 / 请求速度优先级（面板 check_update 下发）==========\n// 停用标志：命中精确停用清单或版本低于下限时置真，后续所有请求直接拒绝\nvar _scriptDisabled = false\n// 请求速度优先级：平台 => 按平均响应时间升序的接口名数组\nvar _sourcePriority = {}\n// 按面板下发的速度优先级排序候选源（未记录的接口排尾；无数据保持原顺序）\nvar _0x6b0a = function(candidates, source) {\n  var order = _sourcePriority ? _sourcePriority[source] : null\n  if (!order || order.length === 0) return candidates\n  var idx = {}\n  for (var i = 0; i < order.length; i++) idx[order[i]] = i\n  return candidates.slice().sort(function(a, b) {\n    var ia = idx[a.name] !== undefined ? idx[a.name] : 9999\n    var ib = idx[b.name] !== undefined ? idx[b.name] : 9999\n    return ia - ib\n  })\n}\n\n// 面板开关字段宽松判定：兼容 bool / 数字 / 字符串（\"0\"、\"false\" 视为关闭）\nvar _isOn = function(v) {\n  if (v === true) return true\n  if (v === false || v === null || v === undefined) return false\n  if (typeof v === 'number') return v !== 0\n  var s = String(v).toLowerCase()\n  return s !== '' && s !== '0' && s !== 'false' && s !== 'off' && s !== 'no'\n}\n\n// 面板轮询状态：首次拉取后改用 no_notify=1，避免定时刷新吞掉管理员推送消息\nvar _panelBusy = false\nvar _panelPolled = false\nvar _panelTimer = null\nvar _panelRetried = false\nvar _checkFailReported = false\n\n// 更新检查失败诊断：写入 alert_state，面板悬停可见（去重，避免轮询刷屏）\nvar _0x6b18 = function(msg) {\n  if (_checkFailReported) return\n  _checkFailReported = true\n  _0x6b16('fail', _g(114) + String(msg || '').substring(0, 160))\n}\n\n// 首次检查失败时重试一次（8 秒后），规避启动期瞬时网络失败\nvar _0x6b1d = function() {\n  if (_panelRetried) return\n  _panelRetried = true\n  if (typeof setTimeout !== 'function') return\n  setTimeout(function() {\n    try { _0x6b0d() } catch (e) {}\n  }, 8000)\n}\n\n// 拉取面板规则与通知（可重复执行：启动时一次，之后每 60 秒刷新一次）\nvar _0x6b0d = function() {\n  if (!PANEL_REPORT_URL) return\n  if (_panelBusy) return\n  // 从 report.php 地址推导出 api.php 地址\n  var apiUrl = PANEL_REPORT_URL.replace(/\\/report\\.php.*$/, _g(83))\n  if (apiUrl === PANEL_REPORT_URL) return\n  // 附带用户标识与设备特征，便于面板统计、身份识别与定向下发\n  apiUrl += _g(88) + encodeURIComponent(_userId || '')\n  if (_clientType) apiUrl += '&client_type=' + encodeURIComponent(_clientType)\n  if (_cachedClientIp) apiUrl += '&client_ip=' + encodeURIComponent(_cachedClientIp)\n  if (_deviceFp) apiUrl += _g(106) + encodeURIComponent(_deviceFp)\n  // 定时刷新只同步规则：不消费面板待推送消息，留给下次启动的首次拉取\n  if (_panelPolled) apiUrl += '&no_notify=1'\n  _panelBusy = true\n  _0x6a02(apiUrl, { method: 'GET', timeout: 5000 }).then(function(raw) {\n    _panelBusy = false\n    var body = raw\n    // 移动版部分客户端返回 JSON 字符串，需自行解析；解析失败直接跳过本次检查\n    if (typeof body === 'string') {\n      try { body = JSON.parse(body) } catch (e) { body = null }\n    }\n    if (!body || typeof body !== 'object') {\n      _0x6b0f('[HeiMusic] 面板响应无法解析，跳过本次更新检查')\n      _0x6b18('面板响应无法解析')\n      _0x6b1d()\n      return\n    }\n    _panelPolled = true\n    _panelRetried = false\n    _checkFailReported = false\n    // 采纳面板发放的用户ID（按 IP + 客户端特征映射，跨启动稳定）\n    if (body.userId) _userId = String(body.userId)\n    // 面板「随更新提示展示用户ID」开关状态（用于失败提示兜底）\n    _pushUserIdOn = _isOn(body.push_user_id)\n    // 用户ID文案最先入队：合并日志超过 1024 字被截断时 ID 仍保留（v2.2.2-261030-fix）\n    if (_pushUserIdOn && _userId) {\n      _0x6b0b('你的用户ID：' + _userId + '\\n（请勿泄露ID，在汇报问题时请带上此ID）')\n    }\n    // 面板公告（广播）与定向通知 —— 先入队，最后统一弹出\n    _0x6b0b(body.broadcast)\n    _0x6b0b(body.notify)\n    // 面板下发的最大音质限制，后续播放请求按此降级\n    if (body.max_quality !== undefined) _maxQuality = String(body.max_quality || '')\n    // 按请求速度排序的接口优先级（v2.2.1+）\n    if (body.source_priority && typeof body.source_priority === 'object') {\n      _sourcePriority = body.source_priority\n    }\n    // 版本停用判断：精确停用清单 + 版本下限（一键停用旧版本下发）\n    var disabled = body.disabled_versions\n    var isDisabled = Object.prototype.toString.call(disabled) === '[object Array]' && disabled.indexOf(SCRIPT_VERSION) !== -1\n    var below = body.disabled_below ? String(body.disabled_below) : ''\n    if (!isDisabled && below && _compareVersion(SCRIPT_VERSION, below) < 0) isDisabled = true\n    if (isDisabled) {\n      _scriptDisabled = true\n      _0x6b0b('您当前使用的版本 ' + SCRIPT_VERSION + ' 已被停用，请升级到最新版本。')\n    }\n    // 用户黑名单：命中后拒绝该用户所有请求，并推送提示\n    if (_isOn(body.blacklisted)) {\n      _scriptDisabled = true\n      _0x6b0b(_g(104))\n    }\n    // 更新日志（停用状态下不再提示更新，只提示升级）\n    var updateUrl = ''\n    if (!isDisabled && body.version && _compareVersion(body.version, SCRIPT_VERSION) > 0) {\n      _0x6b0b(body.log || ('发现新版本 ' + body.version))\n      updateUrl = body.updateUrl || ''\n    }\n    // 唯一一次 updateAlert：合并广播/通知/停用/更新/用户ID\n    _0x6b0c(updateUrl)\n  }).catch(function(e) {\n    // 更新检查失败不影响正常使用；回传诊断并重试一次\n    _panelBusy = false\n    _0x6b0f('[HeiMusic] 更新检查失败：' + (e && e.message ? e.message : e))\n    _0x6b18(e && e.message ? e.message : e)\n    _0x6b1d()\n  })\n}\n\n// 每 60 秒轮询一次面板（±5 秒抖动），加快用户ID与规则下发刷新\nvar _0x6b14 = function() {\n  if (typeof setTimeout !== 'function') return\n  // 测试环境不挂常驻定时器，由用例显式调用 refreshPanel\n  if (typeof globalThis !== 'undefined' && globalThis.__HM_TEST__) return\n  try { if (_panelTimer) clearTimeout(_panelTimer) } catch (e) {}\n  _panelTimer = setTimeout(function() {\n    try { _0x6b0d() } catch (e) {}\n    _0x6b14()\n  }, 55000 + Math.floor(Math.random() * 10000))\n}\n\n// 脚本初始化完成后发送 inited 事件告知应用\n// 官方约定：send(inited) 之前任何异常都会导致脚本初始化失败，\n// 因此将 inited 放在最前，用户标识/IP 检测与面板检查等非关键初始化放在其后并各自兜底\nsend(EVENT_NAMES.inited, {\n  sources: {\n    [_g(103)]: {\n      name: '酷我音乐',\n      type: 'music',\n      actions: [_g(98)],\n      qualitys: ['128k', '320k', 'flac', 'flac24bit'].concat(_EXTRA_QUALITYS),\n    },\n    [_g(99)]: {\n      name: '酷狗音乐',\n      type: 'music',\n      actions: [_g(98)],\n      qualitys: ['128k', '320k', 'flac', 'flac24bit'].concat(_EXTRA_QUALITYS),\n    },\n    [_g(100)]: {\n      name: 'QQ音乐',\n      type: 'music',\n      actions: [_g(98)],\n      // 基础 4 档 + 扩展档位：官方 preload 会过滤非官方档位，不影响原有 4 档\n      qualitys: ['128k', '320k', 'flac', 'flac24bit'].concat(_EXTRA_QUALITYS),\n    },\n    [_g(102)]: {\n      name: '网易云音乐',\n      type: 'music',\n      actions: [_g(98)],\n      qualitys: ['128k', '320k', 'flac', 'flac24bit'].concat(_EXTRA_QUALITYS),\n    },\n    [_g(101)]: {\n      name: '咪咕音乐',\n      type: 'music',\n      actions: [_g(98)],\n      qualitys: ['128k', '320k', 'flac', 'flac24bit'].concat(_EXTRA_QUALITYS),\n    },\n  },\n})\ntry { _0x6b06() } catch (e) {}\ntry { _0x6b07() } catch (e) {}\ntry { _0x6b12() } catch (e) {}\ntry { _0x6b08() } catch (e) {}\ntry { _0x6b15() } catch (e) {}\n// 立即拉取面板：与可正常弹窗的 v2.2.2 保持一致（延迟会被部分客户端丢掉事件）\ntry { _0x6b0d() } catch (e) {}\ntry { _0x6b14() } catch (e) {}\n\n// ===== 测试钩子（仅沙箱回归测试显式开启；LX 环境不定义 __HM_TEST__，自动跳过） =====\nif (typeof globalThis !== 'undefined' && globalThis.__HM_TEST__) {\n  globalThis.__hm_test = {\n    version: SCRIPT_VERSION,\n    API_SOURCES: _0x6b00,\n    isValidUrl: _0x6a04,\n    handleGetMusicUrl: _0x6b01,\n    fetchVkeysV2: _0x6c05,\n    fetchAaCabTx: _0x6c11,\n    fetchOiapiMigu: _0x6c12,\n    fetchKwMobi: _0x6c13,\n    fetchNianxinKw: _0x6c02,\n    fetchNianxinTx: _0x6c03,\n    fetchNianxinKg: _0x6c06,\n    normalizeUrl: _0x6a09,\n    QUALITY_RANK: _qualityRank,\n    EXTRA_QUALITYS: _EXTRA_QUALITYS,\n    sortByPriority: function(c, s) { return _0x6b0a(c, s) },\n    setPriority: function(p) { _sourcePriority = p },\n    isDisabled: function() { return _scriptDisabled },\n    handleReportResponse: _0x6b13,\n    getUserId: function() { return _userId },\n    getDeviceFp: function() { return _deviceFp },\n    refreshPanel: _0x6b0d,\n    compareVersion: _compareVersion,\n    reportIp: _0x6b15,\n    isSourceCooling: _0x6b1a,\n    markSourceHealth: _0x6b1b,\n    raceCandidates: _0x6b02,\n    hasAlertSent: function() { return _alertSent },\n    isPushIdOn: _isOn,\n  }\n}\n})()\n"
    },
    {
      "id": "jiexiang",
      "name": "杰翔聚合音源",
      "version": "2.3.0",
      "md5": "210781c06a445e5f4719dc1391bc46ae",
      "lossless_ok": true,
      "bestQuality": "flac24bit",
      "caps": {
        "wy": [
          "flac24bit",
          "flac"
        ],
        "tx": [
          "flac24bit",
          "flac"
        ]
      },
      "platforms": [
        "wy",
        "tx"
      ],
      "code": "/*!\r\n * @name 杰翔聚合音源\r\n * @description 全平台支持flac，wy，qq，kw，kg支持母带\r\n * @version 2.3.0\r\n * @author https://qm.qq.com/cgi-bin/qm/qr?k=dEBGYbmu1lIRp7bAgHFim0W1uDsYl9v5&jump_from=webapi&authKey=fmTG96MhfqDQ5KARA/OvnuWAigCAloClvYhtSiEQd0jQneXmGons54BwlAh1+bUi\r\n * @homepage https://github.com/haonanren118/jiexiang-Music-Source\r\n * @license MIT\r\n * @update 2026-09-13\r\n * @changelog\r\n    1.修复wy音源\r\n    2.新增QQ越权\r\n */\r\n\r\n\r\nconst { EVENT_NAMES, request, on, send, utils, env, version, currentScriptInfo } = globalThis.lx\r\n\r\n// ==================== 解析头部注解 ====================\r\n\r\nconst currentScript = currentScriptInfo\r\n  ? currentScriptInfo.rawScript\r\n  : (typeof document !== 'undefined' ? document.currentScript?.textContent || '' : '')\r\n\r\nconst parseHeader = (str) => {\r\n  const comment = /^\\/\\*!(?:.|\\n)+?\\*\\//.exec(str)?.[0]\r\n  if (!comment) return {}\r\n  const result = {}\r\n  const pairs = [\r\n    { key: 'tx_cookie', regex: /\\*\\s*@tx_cookie\\s+(.+)/ },\r\n    { key: 'wy_cookie', regex: /\\*\\s*@wy_cookie\\s+(.+)/ },\r\n  ]\r\n  for (const { key, regex } of pairs) {\r\n    const match = regex.exec(comment)\r\n    const val = match?.[1]?.trim()\r\n    result[key] = (!val || val === 'null') ? '' : val\r\n  }\r\n  return result\r\n}\r\n\r\nconst config = parseHeader(currentScript)\r\nconst TX_COOKIE = config.tx_cookie\r\nconst WY_COOKIE = config.wy_cookie\r\nconst HAS_TX_COOKIE = !!TX_COOKIE\r\nconst HAS_WY_COOKIE = !!WY_COOKIE\r\n\r\n// ==================== 音质列表（参照ikun音源格式） ====================\r\n\r\nconst MUSIC_QUALITY = JSON.parse(HAS_TX_COOKIE && HAS_WY_COOKIE\r\n  ? '{\"tx\":[\"128k\",\"320k\",\"flac\",\"flac24bit\",\"hires\",\"atmos\",\"atmos_plus\",\"master\"],\"wy\":[\"128k\",\"320k\",\"flac\",\"flac24bit\",\"hires\",\"atmos\",\"master\"],\"kw\":[\"128k\",\"192k\",\"320k\",\"flac\",\"flac24bit\"],\"kg\":[\"128k\",\"320k\",\"flac\",\"hires\",\"atmos\",\"master\"],\"mg\":[\"128k\",\"320k\",\"flac\"]}'\r\n  : HAS_TX_COOKIE\r\n    ? '{\"tx\":[\"128k\",\"320k\",\"flac\",\"flac24bit\",\"hires\",\"atmos\",\"atmos_plus\",\"master\"],\"wy\":[\"128k\",\"320k\",\"flac\"],\"kw\":[\"128k\",\"192k\",\"320k\",\"flac\",\"flac24bit\"],\"kg\":[\"128k\",\"320k\",\"flac\",\"hires\",\"atmos\",\"master\"],\"mg\":[\"128k\",\"320k\",\"flac\"]}'\r\n    : HAS_WY_COOKIE\r\n      ? '{\"tx\":[\"128k\",\"320k\",\"flac\"],\"wy\":[\"128k\",\"320k\",\"flac\",\"flac24bit\",\"hires\",\"atmos\",\"master\"],\"kw\":[\"128k\",\"192k\",\"320k\",\"flac\",\"flac24bit\"],\"kg\":[\"128k\",\"320k\",\"flac\",\"hires\",\"atmos\",\"master\"],\"mg\":[\"128k\",\"320k\",\"flac\"]}'\r\n      : '{\"tx\":[\"128k\",\"320k\",\"flac\"],\"wy\":[\"128k\",\"320k\",\"flac\"],\"kw\":[\"128k\",\"192k\",\"320k\",\"flac\",\"flac24bit\"],\"kg\":[\"128k\",\"320k\",\"flac\",\"hires\",\"atmos\",\"master\"],\"mg\":[\"128k\",\"320k\",\"flac\"]}'\r\n)\r\n\r\nconst MUSIC_SOURCE = Object.keys(MUSIC_QUALITY)\r\n\r\n// ==================== 工具函数 ====================\r\n\r\nconst httpFetch = (url, options = { method: 'GET' }) => new Promise((resolve, reject) => {\r\n  request(url, options, (err, resp) => {\r\n    if (err) return reject(err)\r\n    let body = resp.body\r\n    if (typeof body === 'string') {\r\n      const trimmed = body.trim()\r\n      if (trimmed.startsWith('{') || trimmed.startsWith('[') || trimmed.startsWith('\"')) {\r\n        try { body = JSON.parse(trimmed) } catch (e) {}\r\n      }\r\n    }\r\n    resolve({ body, statusCode: resp.statusCode, headers: resp.headers || {} })\r\n  })\r\n})\r\n\r\nconst md5 = (str) => utils.crypto.md5(str)\r\n\r\nconst randomGuid = () => {\r\n  const hex = '0123456789abcdef'\r\n  let guid = ''\r\n  for (let i = 0; i < 32; i++) guid += hex[Math.floor(Math.random() * 16)]\r\n  return guid\r\n}\r\n\r\nconst aesEncrypt = (data, key, iv, mode) => {\r\n  if (!version) mode = mode.split('-').pop()\r\n  return utils.crypto.aesEncrypt(data, mode, key, iv)\r\n}\r\n\r\nconst buf2hex = (buffer) => {\r\n  return version\r\n    ? utils.buffer.bufToString(buffer, 'hex')\r\n    : [...new Uint8Array(buffer)].map(x => x.toString(16).padStart(2, '0')).join('')\r\n}\r\n\r\nconst wyEapi = (url, object) => {\r\n  const eapiKey = 'e82ckenh8dichen8'\r\n  const text = typeof object === 'object' ? JSON.stringify(object) : object\r\n  const digest = md5('nobody' + url + 'use' + text + 'md5forencrypt')\r\n  const data = url + '-36cd479b6b5-' + text + '-36cd479b6b5-' + digest\r\n  return { params: buf2hex(aesEncrypt(data, eapiKey, '', 'aes-128-ecb')).toUpperCase() }\r\n}\r\n\r\nconst objToForm = (obj) => Object.keys(obj).map(k => encodeURIComponent(k) + '=' + encodeURIComponent(obj[k])).join('&')\r\n\r\nconst extractUrl = (obj, paths) => {\r\n  for (const path of paths) {\r\n    let val = obj\r\n    for (const key of path) {\r\n      if (val == null) { val = undefined; break }\r\n      val = val[key]\r\n    }\r\n    if (Array.isArray(val)) val = val[0]\r\n    if (typeof val === 'string' && (val.startsWith('http://') || val.startsWith('https://'))) return val\r\n    if (typeof val === 'string' && val.startsWith('//')) return 'https:' + val\r\n  }\r\n  return ''\r\n}\r\n\r\nconst cleanUrl = (url) => {\r\n  if (!url) return ''\r\n  const s = String(url).replace(/\\\\?u0026/gi, '&').replace(/\\\\&/g, '&').replace(/\\$/g, '&')\r\n  const idx = s.indexOf('?')\r\n  return idx > 0 ? s.substring(0, idx) : s\r\n}\r\n\r\n// ==================== 通用音质转Level工具 ====================\r\n\r\nconst qualityToLevel = (quality) => {\r\n  const map = {\r\n    '128k': 'standard',\r\n    '192k': 'standard',\r\n    '320k': 'exhigh',\r\n    'flac': 'lossless',\r\n    'flac24bit': 'lossless',\r\n    'hires': 'lossless',\r\n    'atmos': 'lossless',\r\n    'atmos_plus': 'lossless',\r\n    'master': 'lossless',\r\n  }\r\n  return map[quality] || 'standard'\r\n}\r\n\r\n// ==================== SHA256 工具（用于 Hello World API 签名） ====================\r\n\r\nconst sha256 = (function() {\r\n  var HEX_CHARS = '0123456789abcdef'.split('');\r\n  function Sha256() {\r\n    this.blocks = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];\r\n    this.h0 = 0x6a09e667;\r\n    this.h1 = 0xbb67ae85;\r\n    this.h2 = 0x3c6ef372;\r\n    this.h3 = 0xa54ff53a;\r\n    this.h4 = 0x510e527f;\r\n    this.h5 = 0x9b05688c;\r\n    this.h6 = 0x1f83d9ab;\r\n    this.h7 = 0x5be0cd19;\r\n    this.block = this.start = this.bytes = this.hBytes = 0;\r\n    this.finalized = this.hashed = false;\r\n    this.first = true;\r\n  }\r\n  Sha256.prototype.update = function(message) {\r\n    if (this.finalized) return;\r\n    var notString = typeof message !== 'string';\r\n    var blocks = this.blocks;\r\n    for (var i = 0; i < message.length; i++) {\r\n      if (this.hashed) {\r\n        this.hashed = false;\r\n        blocks[0] = this.block;\r\n        blocks[16] = blocks[1] = blocks[2] = blocks[3] = blocks[4] = blocks[5] = blocks[6] = blocks[7] = blocks[8] = blocks[9] = blocks[10] = blocks[11] = blocks[12] = blocks[13] = blocks[14] = blocks[15] = 0;\r\n      }\r\n      var code = notString ? message[i] : message.charCodeAt(i);\r\n      blocks[this.start >> 2] |= code << (24 - (this.start % 4) * 8);\r\n      this.start++;\r\n      if (this.start === 64) {\r\n        this.block = blocks[16];\r\n        this.start = 0;\r\n        this.hash();\r\n        this.hashed = true;\r\n      }\r\n    }\r\n    this.bytes += message.length;\r\n    if (this.bytes > 4294967295) {\r\n      this.hBytes += this.bytes / 4294967296 << 0;\r\n      this.bytes = this.bytes % 4294967296;\r\n    }\r\n    return this;\r\n  };\r\n  Sha256.prototype.finalize = function() {\r\n    if (this.finalized) return;\r\n    this.finalized = true;\r\n    var blocks = this.blocks;\r\n    var i = this.start;\r\n    blocks[16] = this.block;\r\n    blocks[i >> 2] |= 0x80 << (24 - (i % 4) * 8);\r\n    this.block = blocks[16];\r\n    if (i >= 56) {\r\n      if (!this.hashed) this.hash();\r\n      blocks[0] = this.block;\r\n      blocks[16] = blocks[1] = blocks[2] = blocks[3] = blocks[4] = blocks[5] = blocks[6] = blocks[7] = blocks[8] = blocks[9] = blocks[10] = blocks[11] = blocks[12] = blocks[13] = blocks[14] = blocks[15] = 0;\r\n    }\r\n    blocks[14] = this.hBytes << 3 | this.bytes >>> 29;\r\n    blocks[15] = this.bytes << 3;\r\n    this.hash();\r\n  };\r\n  Sha256.prototype.hash = function() {\r\n    var K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];\r\n    var a = this.h0, b = this.h1, c = this.h2, d = this.h3, e = this.h4, f = this.h5, g = this.h6, h = this.h7, blocks = this.blocks;\r\n    for (var j = 0; j < 64; j++) {\r\n      if (j >= 16) {\r\n        var w0 = blocks[j - 15];\r\n        var w1 = blocks[j - 2];\r\n        var s0 = ((w0 >>> 7) | (w0 << 25)) ^ ((w0 >>> 18) | (w0 << 14)) ^ (w0 >>> 3);\r\n        var s1 = ((w1 >>> 17) | (w1 << 15)) ^ ((w1 >>> 19) | (w1 << 13)) ^ (w1 >>> 10);\r\n        blocks[j] = blocks[j - 16] + s0 + blocks[j - 7] + s1;\r\n      }\r\n      var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));\r\n      var ch = (e & f) ^ ((~e) & g);\r\n      var temp1 = h + S1 + ch + K[j] + (blocks[j] >>> 0);\r\n      var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));\r\n      var maj = (a & b) ^ (a & c) ^ (b & c);\r\n      var temp2 = S0 + maj;\r\n      h = g; g = f; f = e; e = (d + temp1) >>> 0; d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;\r\n    }\r\n    this.h0 = (this.h0 + a) >>> 0;\r\n    this.h1 = (this.h1 + b) >>> 0;\r\n    this.h2 = (this.h2 + c) >>> 0;\r\n    this.h3 = (this.h3 + d) >>> 0;\r\n    this.h4 = (this.h4 + e) >>> 0;\r\n    this.h5 = (this.h5 + f) >>> 0;\r\n    this.h6 = (this.h6 + g) >>> 0;\r\n    this.h7 = (this.h7 + h) >>> 0;\r\n  };\r\n  Sha256.prototype.hex = function() {\r\n    this.finalize();\r\n    var h0 = this.h0, h1 = this.h1, h2 = this.h2, h3 = this.h3, h4 = this.h4, h5 = this.h5, h6 = this.h6, h7 = this.h7;\r\n    return HEX_CHARS[(h0 >> 28) & 0x0F] + HEX_CHARS[(h0 >> 24) & 0x0F] + HEX_CHARS[(h0 >> 20) & 0x0F] + HEX_CHARS[(h0 >> 16) & 0x0F] + HEX_CHARS[(h0 >> 12) & 0x0F] + HEX_CHARS[(h0 >> 8) & 0x0F] + HEX_CHARS[(h0 >> 4) & 0x0F] + HEX_CHARS[h0 & 0x0F] + HEX_CHARS[(h1 >> 28) & 0x0F] + HEX_CHARS[(h1 >> 24) & 0x0F] + HEX_CHARS[(h1 >> 20) & 0x0F] + HEX_CHARS[(h1 >> 16) & 0x0F] + HEX_CHARS[(h1 >> 12) & 0x0F] + HEX_CHARS[(h1 >> 8) & 0x0F] + HEX_CHARS[(h1 >> 4) & 0x0F] + HEX_CHARS[h1 & 0x0F] + HEX_CHARS[(h2 >> 28) & 0x0F] + HEX_CHARS[(h2 >> 24) & 0x0F] + HEX_CHARS[(h2 >> 20) & 0x0F] + HEX_CHARS[(h2 >> 16) & 0x0F] + HEX_CHARS[(h2 >> 12) & 0x0F] + HEX_CHARS[(h2 >> 8) & 0x0F] + HEX_CHARS[(h2 >> 4) & 0x0F] + HEX_CHARS[h2 & 0x0F] + HEX_CHARS[(h3 >> 28) & 0x0F] + HEX_CHARS[(h3 >> 24) & 0x0F] + HEX_CHARS[(h3 >> 20) & 0x0F] + HEX_CHARS[(h3 >> 16) & 0x0F] + HEX_CHARS[(h3 >> 12) & 0x0F] + HEX_CHARS[(h3 >> 8) & 0x0F] + HEX_CHARS[(h3 >> 4) & 0x0F] + HEX_CHARS[h3 & 0x0F] + HEX_CHARS[(h4 >> 28) & 0x0F] + HEX_CHARS[(h4 >> 24) & 0x0F] + HEX_CHARS[(h4 >> 20) & 0x0F] + HEX_CHARS[(h4 >> 16) & 0x0F] + HEX_CHARS[(h4 >> 12) & 0x0F] + HEX_CHARS[(h4 >> 8) & 0x0F] + HEX_CHARS[(h4 >> 4) & 0x0F] + HEX_CHARS[h4 & 0x0F] + HEX_CHARS[(h5 >> 28) & 0x0F] + HEX_CHARS[(h5 >> 24) & 0x0F] + HEX_CHARS[(h5 >> 20) & 0x0F] + HEX_CHARS[(h5 >> 16) & 0x0F] + HEX_CHARS[(h5 >> 12) & 0x0F] + HEX_CHARS[(h5 >> 8) & 0x0F] + HEX_CHARS[(h5 >> 4) & 0x0F] + HEX_CHARS[h5 & 0x0F] + HEX_CHARS[(h6 >> 28) & 0x0F] + HEX_CHARS[(h6 >> 24) & 0x0F] + HEX_CHARS[(h6 >> 20) & 0x0F] + HEX_CHARS[(h6 >> 16) & 0x0F] + HEX_CHARS[(h6 >> 12) & 0x0F] + HEX_CHARS[(h6 >> 8) & 0x0F] + HEX_CHARS[(h6 >> 4) & 0x0F] + HEX_CHARS[h6 & 0x0F] + HEX_CHARS[(h7 >> 28) & 0x0F] + HEX_CHARS[(h7 >> 24) & 0x0F] + HEX_CHARS[(h7 >> 20) & 0x0F] + HEX_CHARS[(h7 >> 16) & 0x0F] + HEX_CHARS[(h7 >> 12) & 0x0F] + HEX_CHARS[(h7 >> 8) & 0x0F] + HEX_CHARS[(h7 >> 4) & 0x0F] + HEX_CHARS[h7 & 0x0F];\r\n  };\r\n  return function(message) {\r\n    return new Sha256().update(message).hex();\r\n  };\r\n})();\r\n\r\nconst HELLO_WORLD_API_KEY = 'lxmusic';\r\nconst HELLO_WORLD_SECRET_KEY = 'JaJ?a7Nwk_Fgj?2o:znAkst';\r\nconst HELLO_WORLD_SCRIPT_MD5 = '1888f9865338afe6d5534b35171c61a4';\r\nconst HELLO_WORLD_API_URL = 'https://88.lxmusic.xn--fiqs8s';\r\n\r\nconst helloWorldSign = (requestPath) => sha256(requestPath + HELLO_WORLD_SCRIPT_MD5 + HELLO_WORLD_SECRET_KEY);\r\n\r\nconst HYW_API_BASE = 'http://103.79.184.97';\r\nconst HYW_CARD_KEY = 'MOLAN-BAIJI';\r\n\r\n// ==================== QQ 音乐音质文件映射 ====================\r\n\r\nconst TX_FILE_CONFIG = {\r\n  '128k': { s: 'M500', e: '.mp3', br: '128k' },\r\n  '320k': { s: 'M800', e: '.mp3', br: '320k' },\r\n  flac: { s: 'F000', e: '.flac', br: 'flac' },\r\n  flac24bit: { s: 'AI00', e: '.flac', br: 'flac24bit' },\r\n  hires: { s: 'AI00', e: '.flac', br: 'hires' },\r\n  atmos: { s: 'AI00', e: '.flac', br: 'atmos' },\r\n  atmos_plus: { s: 'AI00', e: '.flac', br: 'atmos' },\r\n  master: { s: 'AI00', e: '.flac', br: 'master' },\r\n}\r\n\r\n// ==================== 网易云音质映射 ====================\r\n\r\nconst WY_LEVEL_MAP = {\r\n  '128k': 'standard',\r\n  '320k': 'exhigh',\r\n  flac: 'lossless',\r\n  flac24bit: 'hires',\r\n  hires: 'hires',\r\n  atmos: 'sky',\r\n  master: 'jymaster',\r\n}\r\n\r\nconst WY_BR_MAP = {\r\n  '128k': 128000,\r\n  '320k': 320000,\r\n  flac: 999000,\r\n  flac24bit: 999000,\r\n  hires: 999001,\r\n  atmos: 999002,\r\n  master: 999003,\r\n}\r\n\r\n// ==================== 酷我音质Level映射（笒鬼鬼等专用） ====================\r\n\r\nconst KW_LEVEL_MAP = {\r\n  '128k': '128k',\r\n  '192k': '128k',\r\n  '320k': '320k',\r\n  flac: 'lossless',\r\n  flac24bit: 'lossless',\r\n}\r\n\r\n// ==================== 酷狗音质Level映射（长青SVIP音源二改版专用） ====================\r\n\r\nconst KG_LEVEL_MAP = {\r\n  '128k': 'standard',\r\n  '192k': 'standard',\r\n  '320k': 'exhigh',\r\n  flac: 'lossless',\r\n  flac24bit: 'hires',\r\n  hires: 'hires',\r\n  atmos: 'atmos',\r\n  atmos_plus: 'atmos',\r\n  master: 'clear',\r\n}\r\n\r\n// ==================== 酷我流媒体音质Level映射（175.27.166.236:8928 专用） ====================\r\n\r\nconst KW_STREAM_LEVEL_MAP = {\r\n  '128k': '128k',\r\n  '192k': '128k',\r\n  '320k': '320k',\r\n  flac: 'flac',\r\n  flac24bit: 'flac',\r\n  hires: 'hires',\r\n  atmos: 'atmos',\r\n  atmos_plus: 'atmos_plus',\r\n  master: 'master',\r\n}\r\n\r\n// ==================== Fish API 签名工具 ====================\r\n\r\nconst FISH_DOMAIN = 'music.gdstudio.xyz'\r\nconst FISH_VERSION = '20260510'\r\n\r\nconst fishSign = async (secret) => {\r\n  const timeRes = await httpFetch('https://' + FISH_DOMAIN + '/time', { method: 'GET', timeout: 10000 })\r\n  const timeStr = String(Number(timeRes.body) || Date.now()).slice(0, 9)\r\n  const signInput = FISH_DOMAIN + '|' + FISH_VERSION + '|' + timeStr + '|' + secret\r\n  return md5(signInput).slice(-8).toUpperCase()\r\n}\r\n\r\nconst fishPost = async (params, secret) => {\r\n  const sign = await fishSign(secret)\r\n  params.s = sign\r\n  const body = objToForm(params)\r\n  const res = await httpFetch('https://' + FISH_DOMAIN + '/api.php', {\r\n    method: 'POST',\r\n    timeout: 15000,\r\n    headers: {\r\n      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',\r\n      Origin: 'https://' + FISH_DOMAIN,\r\n      Referer: 'https://' + FISH_DOMAIN + '/',\r\n      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',\r\n      'X-Requested-With': 'XMLHttpRequest',\r\n    },\r\n    body: body,\r\n  })\r\n  return res.body\r\n}\r\n\r\n// ==================== 新增后端函数（取自星澜聚合音源 v3.1.1.1） ====================\r\n\r\n// -------- QQ越权（3重策略） --------\r\nconst getQQExploit = async (songId, quality, musicInfo) => {\r\n  const songmid = songId || musicInfo?.songmid || musicInfo?.id\r\n  if (!songmid) throw new Error('QQ越权: 缺少 songmid')\r\n  const mediaMid = musicInfo?.mediaMid || musicInfo?.strMediaMid || musicInfo?.media_mid || ''\r\n  const prefixMap = { '128k':'M500','192k':'M800','320k':'M800','flac':'F000','flac24bit':'RS01','hires':'RS01','atmos':'atmosphere','atmos_plus':'atmosphere','master':'AIM00' }\r\n  const prefix = prefixMap[quality] || 'M800'\r\n  const extMap = { 'M500':'mp3','M800':'mp3','F000':'flac','RS01':'flac','AIM00':'mflac','atmosphere':'flac' }\r\n  const ext = extMap[prefix] || 'mp3'\r\n  const midForFile = mediaMid || songmid\r\n  const qqKey = '1984LZXvCR'\r\n  const qqUin = '1234567890'\r\n  const pgv_pvid = Math.floor(Math.random() * 10000000000).toString()\r\n  const qqCookie = `qm_keyst=${qqKey}; uin=o${qqUin}; pgv_pvid=${pgv_pvid}; qqmusic_key=${qqKey}; qqmusic_uin=o${qqUin}; psrf_qqaccess_token=${qqKey}; ts_uid=${pgv_pvid}; psi=${pgv_pvid}`\r\n\r\n  // 策略A: ut.y.qq.com GetEVkey\r\n  const filename = `${prefix}${midForFile}.${ext}`\r\n  const bodyA = {\r\n    comm: { ct: 19, cv: 0, guid: pgv_pvid, tmeAppID: 'qqmusic', qq: qqUin },\r\n    hot: { method: 'CgiGetHotVkey', module: 'music.vkey.GetEVkey', param: { filename: [filename], songmid: [songmid] } },\r\n    ekey: { method: 'GetEkey', module: 'music.vkey.GetEVkey', param: { finfo: [{ filename, mid: midForFile || '0' }] } }\r\n  }\r\n  try {\r\n    const resp = await httpFetch('https://ut.y.qq.com/cgi-bin/musicu.fcg', {\r\n      method: 'POST', timeout: 8000,\r\n      headers: { 'Content-Type': 'application/json', 'Referer': 'https://y.qq.com/', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', 'Cookie': qqCookie },\r\n      body: JSON.stringify(bodyA)\r\n    })\r\n    const d = resp.body\r\n    if (d?.hot?.data?.urls?.[0]?.purl) {\r\n      return 'https://dl.stream.qqmusic.qq.com/' + d.hot.data.urls[0].purl\r\n    }\r\n  } catch (e) {}\r\n\r\n  // 策略B: u.y.qq.com platform=23\r\n  const variants = [\r\n    { name: '双songmid', filename: `${prefix}${songmid}${songmid}.${ext}`, uin: qqUin, loginflag: 1 },\r\n    { name: '单songmid', filename: `${prefix}${songmid}.${ext}`, uin: qqUin, loginflag: 1 },\r\n    { name: '双空uin', filename: `${prefix}${songmid}${songmid}.${ext}`, uin: '', loginflag: 1 },\r\n    { name: '单空uin', filename: `${prefix}${songmid}.${ext}`, uin: '', loginflag: 1 }\r\n  ]\r\n  for (const v of variants) {\r\n    try {\r\n      const param = { filename: [v.filename], songmid: [songmid], songtype: [0], uin: v.uin, loginflag: v.loginflag, platform: '23', firstlogin: 1, newver: 1, nohash: 0, cms: 0 }\r\n      const apiData = JSON.stringify({\r\n        comm: { uin: v.uin ? parseInt(v.uin) : 0, format: 'json', ct: 23, cv: 0, ...(v.uin ? { qq: v.uin } : {}) },\r\n        req_0: { module: 'vkey.GetVkeyServer', method: 'CgiGetVkey', param }\r\n      })\r\n      const url = `https://u.y.qq.com/cgi-bin/musicu.fcg?format=json&data=${encodeURIComponent(apiData)}`\r\n      const resp = await httpFetch(url, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'Referer': 'https://y.qq.com/', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', 'Cookie': qqCookie }\r\n      })\r\n      const d = resp.body\r\n      if (d?.code === 0 && d?.req_0?.data?.midurlinfo?.[0]?.purl) {\r\n        const sip = d.req_0.data.sip?.[0] || 'https://dl.stream.qqmusic.qq.com/'\r\n        return sip + d.req_0.data.midurlinfo[0].purl\r\n      }\r\n    } catch (e) {}\r\n  }\r\n\r\n  // 策略C: ut+key 增强\r\n  try {\r\n    const bodyC = {\r\n      comm: { ct: 19, cv: 0, guid: pgv_pvid, tmeAppID: 'qqmusic', qq: qqUin },\r\n      hot: { method: 'CgiGetHotVkey', module: 'music.vkey.GetEVkey', param: { filename: [filename], songmid: [songmid] } }\r\n    }\r\n    const resp = await httpFetch('https://ut.y.qq.com/cgi-bin/musicu.fcg', {\r\n      method: 'POST', timeout: 8000,\r\n      headers: { 'Content-Type': 'application/json', 'Referer': 'https://y.qq.com/', 'User-Agent': 'Mozilla/5.0 QQMusic/2201', 'Cookie': qqCookie },\r\n      body: JSON.stringify(bodyC)\r\n    })\r\n    const d = resp.body\r\n    if (d?.hot?.data?.urls?.[0]?.purl) {\r\n      return 'https://dl.stream.qqmusic.qq.com/' + d.hot.data.urls[0].purl\r\n    }\r\n  } catch (e) {}\r\n\r\n  throw new Error('QQ越权全部失败')\r\n}\r\n\r\n// -------- ygking QQ（全音质） --------\r\nconst getYgkingTx = async (songId, quality, musicInfo) => {\r\n  const mid = musicInfo?.songmid || musicInfo?.strMediaMid || musicInfo?.mediaMid || songId\r\n  if (!mid) throw new Error('ygking: 缺少 mid')\r\n  const qMap = { '128k':'128','192k':'320','320k':'320','flac':'flac','flac24bit':'hires','hires':'hires','master':'master','atmos':'master','atmos_plus':'master' }\r\n  const q = qMap[quality] || '320'\r\n  const url = `https://api.ygking.cn/api/song/url?mid=${encodeURIComponent(mid)}&quality=${q}`\r\n  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })\r\n  const d = resp.body\r\n  if (d?.code === 0 && d?.data?.[mid]) {\r\n    return d.data[mid]\r\n  }\r\n  throw new Error('ygking 失败')\r\n}\r\n\r\n// -------- 残像 WY（母带） --------\r\nconst getCanxiang = async (songId, quality, musicInfo) => {\r\n  const id = musicInfo?.songId || musicInfo?.id || songId\r\n  const name = musicInfo?.songName || musicInfo?.name || ''\r\n  const singer = musicInfo?.singer || ''\r\n  const qMap = { '128k':'128k','192k':'320k','320k':'320k','flac':'flac','flac24bit':'hires','hires':'hires','master':'jymaster','atmos':'jymaster','atmos_plus':'jymaster' }\r\n  const type = qMap[quality] || '320k'\r\n  const token = 'canxiang_token_2026'\r\n  let params = { token, type }\r\n  if (id) params.id = String(id)\r\n  else if (name) { params.msg = name + (singer ? ' ' + singer : ''); params.n = 1 }\r\n  else throw new Error('残像: 缺少 id 或歌名')\r\n  const query = Object.keys(params).map(k => k + '=' + encodeURIComponent(params[k])).join('&')\r\n  const url = `https://api.canxiang.cn/api/wyymusic?${query}`\r\n  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })\r\n  const d = resp.body\r\n  if (d?.code === 200 && d?.data?.url) {\r\n    return d.data.url\r\n  }\r\n  throw new Error('残像 失败')\r\n}\r\n\r\n// -------- 星海聚合（通用） --------\r\nconst getXinghai = async (platform, songId, quality, musicInfo) => {\r\n  const sourceMap = { kw: 'kw', kg: 'kg', mg: 'migu' }\r\n  const source = sourceMap[platform]\r\n  if (!source) throw new Error('星海聚合: 不支持平台 ' + platform)\r\n  const id = platform === 'kg' ? (musicInfo?.hash || songId) : (musicInfo?.songmid || musicInfo?.rid || songId)\r\n  if (!id) throw new Error('星海聚合: 缺少 id')\r\n  const name = musicInfo?.name || musicInfo?.songName || ''\r\n  const singer = musicInfo?.singer || ''\r\n  const qMap = { '128k':'128kmp3','192k':'320kmp3','320k':'320kmp3','flac':'flac','flac24bit':'hires','hires':'hires','master':'flac','atmos':'flac','atmos_plus':'flac' }\r\n  const qualityParam = qMap[quality] || '320kmp3'\r\n  const url = `https://api.xinghai.com/lx/api/?source=${source}&name=${encodeURIComponent(name + ' ' + singer)}&songmid=${encodeURIComponent(id)}&quality=${qualityParam}`\r\n  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })\r\n  const d = resp.body\r\n  if (d?.code === 200 && d?.url) return d.url\r\n  throw new Error('星海聚合 失败')\r\n}\r\nconst getXinghaiKw = (songId, quality, musicInfo) => getXinghai('kw', songId, quality, musicInfo)\r\nconst getXinghaiKg = (songId, quality, musicInfo) => getXinghai('kg', songId, quality, musicInfo)\r\nconst getXinghaiMg = (songId, quality, musicInfo) => getXinghai('mg', songId, quality, musicInfo)\r\n\r\n// -------- yunmge 酷我 --------\r\nconst getYunmgeKw = async (songId, quality, musicInfo) => {\r\n  const id = musicInfo?.rid || musicInfo?.songmid || songId\r\n  if (!id) throw new Error('yunmge: 缺少 id')\r\n  const brMap = { '128k':128, '192k':192, '320k':320, 'flac':2000, 'flac24bit':2000, 'hires':4000, 'master':4000 }\r\n  const wantBr = brMap[quality] || 320\r\n  const url = `https://api.yunmge.com/kuwo?key=yunmge_key&token=yunmge_token&id=${encodeURIComponent(id)}`\r\n  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })\r\n  const d = resp.body\r\n  if (d?.code === 200 && d?.data?.all_bitrates) {\r\n    const list = d.data.all_bitrates\r\n    const brOrder = [4000, 2000, 320, 192, 128]\r\n    for (const br of brOrder) {\r\n      if (br < wantBr) continue\r\n      const item = list.find(b => b.bitrate === br || String(b.bitrate) === String(br))\r\n      if (item && item.play_url) return item.play_url\r\n    }\r\n    const fallback = list.find(b => b.play_url)\r\n    if (fallback) return fallback.play_url\r\n  }\r\n  throw new Error('yunmge 失败')\r\n}\r\n\r\n// -------- 念心酷狗 --------\r\nconst getNianxinKg = async (songId, quality, musicInfo) => {\r\n  const hash = musicInfo?.hash || musicInfo?.songmid || songId\r\n  if (!hash) throw new Error('念心: 缺少 hash')\r\n  const levelMap = { '128k':'128kmp3','192k':'320kmp3','320k':'320kmp3','flac':'2000kflac','flac24bit':'4000kflac','hires':'hires','master':'4000kflac','atmos':'4000kflac','atmos_plus':'4000kflac' }\r\n  const level = levelMap[quality] || '320kmp3'\r\n  const url = `https://mcp.nianxinxz.com/kgqq/kg.php?id=${encodeURIComponent(hash)}&level=${level}&type=mp3`\r\n  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })\r\n  const d = resp.body\r\n  if (d?.code === 200 && d?.url) return d.url\r\n  if (typeof d === 'string' && d.startsWith('http')) return d\r\n  throw new Error('念心 失败')\r\n}\r\n\r\n// ==================== QQ音乐 后端接口列表（按优先级排列） ====================\r\n\r\nconst TX_BACKENDS = [\r\n\r\n  // === 后端1: QQ官方接口（带Cookie可解锁VIP） ===\r\n  {\r\n    name: 'QQ官方',\r\n    fetch: async (songmid, quality) => {\r\n      const fileInfo = TX_FILE_CONFIG[quality]\r\n      if (!fileInfo) throw new Error('不支持的音质')\r\n      const guid = randomGuid()\r\n      const file = fileInfo.s + songmid + fileInfo.e\r\n      const reqData = {\r\n        req_0: {\r\n          module: 'vkey.GetVkeyServer',\r\n          method: 'CgiGetVkey',\r\n          param: { filename: [file], guid, songmid: [songmid], songtype: [0], uin: '0', loginflag: HAS_TX_COOKIE ? 1 : 0, platform: '20' },\r\n        },\r\n        loginUin: '0',\r\n        comm: { uin: '0', format: 'json', ct: 24, cv: 0 },\r\n      }\r\n      const headers = { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0', Referer: 'https://y.qq.com/' }\r\n      if (HAS_TX_COOKIE) headers.Cookie = TX_COOKIE\r\n      const res = await httpFetch('https://u.y.qq.com/cgi-bin/musicu.fcg', { method: 'POST', headers, body: JSON.stringify(reqData) })\r\n      const d = res.body\r\n      if (d && d.req_0 && d.req_0.data && d.req_0.data.midurlinfo && d.req_0.data.midurlinfo[0] && d.req_0.data.midurlinfo[0].purl) {\r\n        const sip = d.req_0.data.sip || ['https://isure.stream.qqmusic.qq.com/']\r\n        return sip[Math.floor(Math.random() * sip.length)] + d.req_0.data.midurlinfo[0].purl\r\n      }\r\n      throw new Error('QQ官方: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端2: 星海音乐源主后端（yy.zddyr.top） ===\r\n  {\r\n    name: '星海主后端',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://yy.zddyr.top/lx/api/?source=qq&songmid=' + songmid + '&quality=' + quality, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.url) return d.url\r\n      throw new Error('星海主后端: ' + (d?.msg || '无数据'))\r\n    },\r\n  },\r\n\r\n  // === 后端3: 星海音乐源备用后端（zrcdy） ===\r\n  {\r\n    name: '星海备后端',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://zrcdy.dpdns.org/lx/api/api.php?source=qq&songmid=' + songmid + '&quality=' + quality, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.url) return d.url\r\n      throw new Error('星海备后端: ' + (d?.msg || '无数据'))\r\n    },\r\n  },\r\n\r\n  // === 后端4: 溯音API（oiapi.net） ===\r\n  {\r\n    name: '溯音QQ',\r\n    fetch: async (songmid, quality) => {\r\n      const brMap = { '128k': '7', '320k': '5', flac: '4', flac24bit: '1', hires: '1', atmos: '1', master: '1' }\r\n      const br = brMap[quality] || '7'\r\n      const res = await httpFetch('https://oiapi.net/api/QQ_Music?key=oiapi-ef6133b7-ac2f-dc7d-878c-d3e207a82575&type=json&br=' + br + '&n=1&mid=' + songmid, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      const url = extractUrl(d, [['data', 'music'], ['data', 'url'], ['url']])\r\n      if (url) return url\r\n      throw new Error('溯音QQ: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端5: xcvts API（fish源主用） ===\r\n  {\r\n    name: 'xcvts',\r\n    fetch: async (songmid, quality) => {\r\n      const apiKeys = ['78993344b9bf1105655599009cdba3d2', 'ce778eb0d1858edfb4b2071a115f1edf']\r\n      const qualityMap = { '128k': 'standard', '320k': 'exhigh', flac: 'lossless', flac24bit: 'hires' }\r\n      const q = qualityMap[quality] || 'standard'\r\n      const errors = []\r\n      for (const key of apiKeys) {\r\n        try {\r\n          const res = await httpFetch('https://api.xcvts.cn/api/music/qq?apiKey=' + key + '&mid=' + songmid + '&type=' + q, {\r\n            method: 'GET', timeout: 10000,\r\n            headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n          })\r\n          const d = res.body\r\n          const url = extractUrl(d, [['data', 'music'], ['data', 'url'], ['url']])\r\n          if (url) return url\r\n        } catch (e) { errors.push(e.message) }\r\n      }\r\n      throw new Error('xcvts: ' + errors.join(' | '))\r\n    },\r\n  },\r\n\r\n  // === 后端6: vkeys API ===\r\n  {\r\n    name: 'vkeys',\r\n    fetch: async (songmid, quality) => {\r\n      const qualityMap = { '128k': '8', '320k': '9', flac: '10', flac24bit: '16', hires: '14', atmos: '13', atmos_plus: '12', master: '11' }\r\n      const q = qualityMap[quality]\r\n      if (!q) throw new Error('vkeys 不支持的音质')\r\n      const res = await httpFetch('https://api.vkeys.cn/v2/music/tencent/geturl?mid=' + songmid + '&quality=' + q, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.data && d.data.url) return d.data.url\r\n      if (d && d.url) return d.url\r\n      throw new Error('vkeys: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端7: vkeys 旧版API ===\r\n  {\r\n    name: 'vkeys旧版',\r\n    fetch: async (songmid, quality) => {\r\n      const qualityMap = { '128k': '8', '320k': '9', flac: '10', flac24bit: '16', hires: '14', atmos: '13', atmos_plus: '12', master: '11' }\r\n      const q = qualityMap[quality]\r\n      if (!q) throw new Error('vkeys旧版 不支持的音质')\r\n      const res = await httpFetch('https://api.vkeys.cn/music/tencent/song/link?mid=' + songmid + '&quality=' + q, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      const url = extractUrl(d, [['data', 'url'], ['url']])\r\n      if (url) return url\r\n      throw new Error('vkeys旧版: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端8: 柳云API（liuyunidc） ===\r\n  {\r\n    name: '柳云API',\r\n    fetch: async (songmid, quality) => {\r\n      const qualityMap = { '128k': '128k', '320k': '320k', flac: 'flac', flac24bit: 'master', hires: 'atmos', atmos: 'atmos', atmos_plus: 'atmos', master: 'master' }\r\n      const q = qualityMap[quality] || '128k'\r\n      // 先获取card密钥\r\n      let card = ''\r\n      try {\r\n        const cardRes = await httpFetch('https://github.com/CharlesPikachu/musicdl/releases/download/keys/baimusic.txt', { method: 'GET', timeout: 5000 })\r\n        card = String(cardRes.body || '').trim()\r\n      } catch (e) {}\r\n      const res = await httpFetch('https://api.liuyunidc.cn/baimusic/musicurl.php?source=tx&musicId=' + songmid + '&quality=' + q + (card ? '&card=' + encodeURIComponent(card) : ''), {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', Referer: 'http://api.liuyunidc.cn/baimusic/' },\r\n      })\r\n      const d = res.body\r\n      const url = extractUrl(d, [['url'], ['data', 'url']])\r\n      if (url) return url\r\n      throw new Error('柳云API: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端9: 317ak API ===\r\n  {\r\n    name: '317ak',\r\n    fetch: async (songmid, quality) => {\r\n      const brMap = { '128k': '5', '320k': '6', flac: '8', flac24bit: '7', hires: '9', atmos: '10', atmos_plus: '10', master: '10' }\r\n      const br = brMap[quality] || '5'\r\n      const res = await httpFetch('https://api.317ak.cn/api/yinyue/qqyinyue?ckey=ZK76QJCIH5PPICJOOXUH&i=' + songmid + '&br=' + br + '&type=json&lrc=1', {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      const url = extractUrl(d, [['url'], ['data', 'url']])\r\n      if (url) return url\r\n      throw new Error('317ak: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端10: nki.pw API（flac用） ===\r\n  {\r\n    name: 'nki',\r\n    fetch: async (songmid, quality) => {\r\n      if (quality !== 'flac') throw new Error('nki仅支持flac')\r\n      const apiKeys = ['28fece925439b052792a97989c870ced3803a71c6b534f71e5a5338b2d31ef8', 'c4c4f5fc36bad4cacb98839e14fea40277b35ea2eb1babdad7bbde128400f3b1']\r\n      const errors = []\r\n      for (const key of apiKeys) {\r\n        try {\r\n          const res = await httpFetch('https://api.nki.pw/API/music_open_api.php?mid=' + songmid + '&apikey=' + key, {\r\n            method: 'GET', timeout: 10000,\r\n            headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n          })\r\n          const d = res.body\r\n          const url = extractUrl(d, [['song_play_url_sq'], ['song_play_url_pq'], ['song_play_url_hq'], ['song_play_url'], ['song_play_url_standard']])\r\n          if (url) return url\r\n        } catch (e) { errors.push(e.message) }\r\n      }\r\n      throw new Error('nki: ' + errors.join(' | '))\r\n    },\r\n  },\r\n\r\n  // === 后端11: tang.api.s01s.cn（flac用） ===\r\n  {\r\n    name: 'tang',\r\n    fetch: async (songmid, quality) => {\r\n      if (quality !== 'flac') throw new Error('tang仅支持flac')\r\n      const res = await httpFetch('https://tang.api.s01s.cn/music_open_api.php?mid=' + songmid, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      const url = extractUrl(d, [['song_play_url_sq'], ['song_play_url_pq'], ['song_play_url_hq'], ['song_play_url'], ['song_play_url_standard']])\r\n      if (url) return url\r\n      throw new Error('tang: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端12: 玉宁熙API ===\r\n  {\r\n    name: '玉宁熙',\r\n    fetch: async (songmid, quality) => {\r\n      const qualityMap = { '128k': '标准', '320k': 'HQ', flac: 'SQ', flac24bit: '母带', hires: '母带', atmos: '母带', master: '母带' }\r\n      const q = qualityMap[quality] || '标准'\r\n      const res = await httpFetch('https://api-v2.yuafeng.cn/API/qqmusic.php?type=' + encodeURIComponent(q) + '&mid=' + songmid + '&apikey=3ff23523e47465224a3f48579acf41f241540ce04b6cc0b94164f37a5b6299d5', {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.data && d.data.music) return d.data.music\r\n      throw new Error('玉宁熙: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端13: 收集の聚合接口（cyapi） ===\r\n  {\r\n    name: '收集聚合',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://cyapi.top/API/qq_music.php?apikey=1ffdf5733f5d538760e63d7e46ba17438d9f7b9dfc18c51be1109386fd74c3a1&type=json&mid=' + songmid, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.url) return d.url\r\n      throw new Error('收集聚合: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端14: 88.lxmusic（独家音源v3/v4） ===\r\n  {\r\n    name: 'lxmusic88',\r\n    fetch: async (songmid, quality) => {\r\n      try {\r\n        const res = await httpFetch('https://88.lxmusic.xn--fiqs8s/lxmusicv4/url/tx/' + songmid + '/' + quality, {\r\n          method: 'GET', timeout: 8000,\r\n          headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'x-request-key': 'lxmusic' },\r\n        })\r\n        const d = res.body\r\n        if (d && (d.code === 0 || d.code === 200) && d.data) return d.data\r\n        if (d && d.url) return d.url\r\n      } catch (e) {}\r\n      // 降级到v3\r\n      const res = await httpFetch('https://88.lxmusic.xn--fiqs8s/lxmusicv3/url/tx/' + songmid + '/' + quality, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.data) return d.data\r\n      throw new Error('lxmusic88: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端15: 长青SVIP 海棠直链 ===\r\n  {\r\n    name: '长青直链',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('http://175.27.166.236/kgqq1/qq.php?type=mp3&id=' + songmid + '&level=' + quality, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0' },\r\n      })\r\n      const d = res.body\r\n      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d\r\n      if (d && d.url) return d.url\r\n      throw new Error('长青直链: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端16: nxinxz 念心直链 ===\r\n  {\r\n    name: '念心直链',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://music.nxinxz.com/kgqq/tx.php?id=' + songmid + '&level=' + quality + '&type=mp3', {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0' },\r\n      })\r\n      const d = res.body\r\n      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d\r\n      if (d && d.url) return d.url\r\n      throw new Error('念心直链: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端17: 妖狐API ===\r\n  {\r\n    name: '妖狐',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://api.yaohud.cn/api/music/qq_plus?id=' + songmid + '&level=' + quality, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      const url = extractUrl(d, [['url'], ['data', 'url']])\r\n      if (url) return url\r\n      throw new Error('妖狐: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端18: GD Studio API ===\r\n  {\r\n    name: 'GDStudio',\r\n    fetch: async (songmid, quality) => {\r\n      const brMap = { '128k': '128', '320k': '320', flac: '740', flac24bit: '999', hires: '999' }\r\n      const br = brMap[quality] || '128'\r\n      const res = await httpFetch('https://music-api.gdstudio.xyz/api.php?types=url&source=qq&id=' + songmid + '&br=' + br, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.url) return d.url\r\n      throw new Error('GDStudio: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端19: ChKsZ 聚合API ===\r\n  {\r\n    name: 'ChKsZ',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://api.chksz.top/api', {\r\n        method: 'POST', timeout: 8000,\r\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\r\n        body: JSON.stringify({ source: 'qq', songmid, quality }),\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\r\n      throw new Error('ChKsZ: ' + (d?.msg || '无数据'))\r\n    },\r\n  },\r\n\r\n  // === 后端20: Huibq API ===\r\n  {\r\n    name: 'Huibq',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://lxmusicapi.onrender.com/url/tx/' + songmid + '/' + quality, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Request-Key': 'share-v3' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 0) {\r\n        if (d.url) return d.url\r\n        if (d.data && d.data.url) return d.data.url\r\n      }\r\n      throw new Error('Huibq: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端21: 聚合API（lerd.dpdns.org） ===\r\n  {\r\n    name: '聚合API',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://api.music.lerd.dpdns.org/tx', {\r\n        method: 'POST', timeout: 10000,\r\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\r\n        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\r\n      throw new Error('聚合API: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端22: Fish API（gdstudio POST） ===\r\n  {\r\n    name: 'FishAPI',\r\n    fetch: async (songmid, quality) => {\r\n      const brMap = { '128k': 128, '320k': 320, flac: 740, flac24bit: 999 }\r\n      const br = brMap[quality]\r\n      if (!br) throw new Error('FishAPI 不支持的音质')\r\n      const result = await fishPost({ types: 'url', id: songmid, source: 'qq', br: br }, encodeURIComponent(songmid))\r\n      const url = result && result.url ? cleanUrl(String(result.url)) : ''\r\n      if (url.startsWith('http')) return url\r\n      throw new Error('FishAPI: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端23: 汽水VIP API ===\r\n  {\r\n    name: '汽水VIP',\r\n    fetch: async (songmid, quality) => {\r\n      const levelMap = { '128k': 'standard', '320k': 'exhigh', flac: 'lossless', flac24bit: 'hires' }\r\n      const level = levelMap[quality] || 'standard'\r\n      const res = await httpFetch('https://api.vsaa.cn/api/music.qishui.vip?act=song&id=' + songmid + '&quality=' + level, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      const url = extractUrl(d, [['data', 'data', 0, 'url'], ['data', 'data', 'url'], ['data', 'url'], ['url']])\r\n      if (url) return url\r\n      throw new Error('汽水VIP: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端24: HYWmusic API（白姬专用，103.79.184.97） ===\r\n  {\r\n    name: 'HYWmusic',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=tx&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200) {\r\n        if (d.url) return d.url\r\n        if (d.data && d.data.url) return d.data.url\r\n      }\r\n      throw new Error('HYWmusic: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端xx: QQ越权（3重策略，取自星澜） ===\r\n  { name: 'QQ越权', fetch: getQQExploit },\r\n\r\n  // === 后端xx: ygking QQ（全音质，取自星澜） ===\r\n  { name: 'ygking QQ', fetch: getYgkingTx },\r\n]\r\n\r\n// ==================== 网易云音乐 后端接口列表（按优先级排列） ====================\r\n\r\nconst WY_BACKENDS = [\r\n\r\n  // === 前端1: ikun音源API（c.wwwweb.top，取自ikun音源v26） ===\r\n  { name: 'ikun网易云', fetch: async (songmid, quality, musicInfo) => {\r\n      const songId = musicInfo?.hash ?? songmid\r\n      const res = await httpFetch('https://c.wwwweb.top/music/url', {\r\n        method: 'POST', timeout: 10000,\r\n        headers: {\r\n          'Content-Type': 'application/json',\r\n          'User-Agent': 'lx-music-request/2.9.0',\r\n          'X-Api-Key': '',\r\n        },\r\n        body: { source: 'wy', musicId: songId, quality: quality },\r\n        follow_max: 5,\r\n      })\r\n      const d = res.body\r\n      if (!d || isNaN(Number(d.code))) throw new Error('ikun网易云: 未知错误')\r\n      if (d.code === 200 && d.url) return d.url\r\n      if (d.code === 403) throw new Error('ikun网易云: 鉴权失败')\r\n      if (d.code === 429) throw new Error('ikun网易云: 请求过速')\r\n      throw new Error('ikun网易云: ' + (d.message || '获取URL失败'))\r\n    },\r\n  },\r\n\r\n  // === 后端1: 网易云eapi官方接口（带Cookie可解锁VIP） ===\r\n  {\r\n    name: '网易云官方',\r\n    fetch: async (songmid, quality) => {\r\n      const level = WY_LEVEL_MAP[quality] || 'standard'\r\n      const targetUrl = 'https://interface3.music.163.com/eapi/song/enhance/player/url/v1'\r\n      const eapiUrl = '/api/song/enhance/player/url/v1'\r\n      const payload = { ids: [Number(songmid)], level, encodeType: 'flac', immerseType: 'c51' }\r\n      const encrypted = wyEapi(eapiUrl, payload)\r\n      let cookieValue = 'os=pc; appver=; osver=; deviceId=pyncm!'\r\n      if (HAS_WY_COOKIE) cookieValue = WY_COOKIE + '; ' + cookieValue\r\n      const res = await httpFetch(targetUrl, {\r\n        method: 'POST', timeout: 10000,\r\n        headers: {\r\n          'Content-Type': 'application/x-www-form-urlencoded',\r\n          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Safari/537.36 Chrome/91.0.4472.164 NeteaseMusicDesktop/2.10.2.200154',\r\n          Referer: 'https://music.163.com/',\r\n          Cookie: cookieValue,\r\n        },\r\n        form: encrypted,\r\n      })\r\n      const d = res.body\r\n      if (d && d.data && d.data[0] && d.data[0].url && !d.data[0].freeTrialInfo) return d.data[0].url\r\n      if (d && d.data && d.data[0] && d.data[0].freeTrialInfo) throw new Error('VIP歌曲仅试听（配置Cookie后可用完整版）')\r\n      throw new Error('网易云官方: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端2: 星海音乐源VIP接口（ChKsZ） ===\r\n  {\r\n    name: 'ChKsZ-VIP',\r\n    fetch: async (songmid, quality) => {\r\n      const level = WY_LEVEL_MAP[quality] || 'standard'\r\n      const res = await httpFetch('https://api.chksz.top/api/163_music?id=' + songmid + '&level=' + level, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', Referer: 'https://cp.chksz.top/' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\r\n      throw new Error('ChKsZ-VIP: ' + (d?.msg || '无数据'))\r\n    },\r\n  },\r\n\r\n  // === 后端3: 笒鬼鬼API（cenguigui） ===\r\n  {\r\n    name: '笒鬼鬼',\r\n    fetch: async (songmid, quality) => {\r\n      const level = WY_LEVEL_MAP[quality] || 'standard'\r\n      const res = await httpFetch('https://api.cenguigui.cn/api/netease/music_v1.php?id=' + songmid + '&type=json&level=' + level, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.data && d.data.url) return d.data.url\r\n      if (d && d.url) return d.url\r\n      throw new Error('笒鬼鬼: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端4: 溯音API（oiapi） ===\r\n  {\r\n    name: '溯音163',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://oiapi.net/api/Music_163?id=' + songmid + '&type=json', {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.url) return d.url\r\n      if (d && d.data && d.data[0] && d.data[0].url) return d.data[0].url\r\n      if (d && d.data && d.data.url) return d.data.url\r\n      throw new Error('溯音163: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端5: wyapi.toubiec.cn（洛雪音乐源用） ===\r\n  {\r\n    name: 'toubiec',\r\n    fetch: async (songmid, quality) => {\r\n      const level = WY_LEVEL_MAP[quality] || 'standard'\r\n      const res = await httpFetch('https://wyapi.toubiec.cn/api/music/url', {\r\n        method: 'POST', timeout: 10000,\r\n        headers: {\r\n          'Content-Type': 'application/json',\r\n          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',\r\n          Origin: 'https://wyapi.toubiec.cn',\r\n          Referer: 'https://wyapi.toubiec.cn/',\r\n        },\r\n        body: JSON.stringify({ id: songmid, level }),\r\n      })\r\n      const d = res.body\r\n      if (d && d.data && d.data[0] && d.data[0].url) return d.data[0].url\r\n      if (d && d.url) return d.url\r\n      throw new Error('toubiec: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端6: GD Studio API ===\r\n  {\r\n    name: 'GDStudio',\r\n    fetch: async (songmid, quality) => {\r\n      const brMap = { '128k': '128', '320k': '320', flac: '740', flac24bit: '999', hires: '999' }\r\n      const br = brMap[quality] || '128'\r\n      const res = await httpFetch('https://music-api.gdstudio.xyz/api.php?use_xbridge3=true&loader_name=forest&need_sec_link=1&sec_link_scene=im&theme=light&types=url&source=netease&id=' + songmid + '&br=' + br, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.url) return d.url\r\n      throw new Error('GDStudio: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端7: 星海音乐源主后端（yy.zddyr.top） ===\r\n  {\r\n    name: '星海主后端',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://yy.zddyr.top/lx/api/?source=netease&songmid=' + songmid + '&quality=' + quality, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.url) return d.url\r\n      throw new Error('星海主后端: ' + (d?.msg || '无数据'))\r\n    },\r\n  },\r\n\r\n  // === 后端8: 星海音乐源备用后端（zrcdy） ===\r\n  {\r\n    name: '星海备后端',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://zrcdy.dpdns.org/lx/api/api.php?source=netease&songmid=' + songmid + '&quality=' + quality, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.url) return d.url\r\n      throw new Error('星海备后端: ' + (d?.msg || '无数据'))\r\n    },\r\n  },\r\n\r\n  // === 后端9: api.bugpk.com（多平台聚合音源） ===\r\n  {\r\n    name: 'bugpk',\r\n    fetch: async (songmid, quality) => {\r\n      const level = WY_LEVEL_MAP[quality] || 'standard'\r\n      const res = await httpFetch('https://api.bugpk.com/api/163_music?type=json&ids=' + songmid + '&level=' + level, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      const url = extractUrl(d, [['url'], ['data', 'url'], ['data', 0, 'url']])\r\n      if (url) return url\r\n      throw new Error('bugpk: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端10: nxinxz 念心直链 ===\r\n  {\r\n    name: '念心直链',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('http://music.nxinxz.com/wy.php?id=' + songmid + '&level=' + quality + '&type=mp3', {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0' },\r\n      })\r\n      const d = res.body\r\n      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d\r\n      if (d && d.url) return d.url\r\n      throw new Error('念心直链: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端11: 长青SVIP 直链 ===\r\n  {\r\n    name: '长青直链',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('http://175.27.166.236/wy1/wy.php?type=mp3&id=' + songmid + '&level=' + quality, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0' },\r\n      })\r\n      const d = res.body\r\n      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d\r\n      if (d && d.url) return d.url\r\n      throw new Error('长青直链: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端12: 妖狐API ===\r\n  {\r\n    name: '妖狐',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://api.yaohud.cn/api/music/wyvip?id=' + songmid + '&level=' + quality, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      const url = extractUrl(d, [['url'], ['data', 'url']])\r\n      if (url) return url\r\n      throw new Error('妖狐: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端13: 88.lxmusic（独家音源v4） ===\r\n  {\r\n    name: 'lxmusic88',\r\n    fetch: async (songmid, quality) => {\r\n      const level = WY_LEVEL_MAP[quality] || 'standard'\r\n      const res = await httpFetch('https://88.lxmusic.xn--fiqs8s/lxmusicv4/url/wy/' + songmid + '/' + level, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'x-request-key': 'lxmusic' },\r\n      })\r\n      const d = res.body\r\n      if (d && (d.code === 0 || d.code === 200)) {\r\n        if (d.data) return d.data\r\n        if (d.url) return d.url\r\n      }\r\n      throw new Error('lxmusic88: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端14: Fish API（gdstudio POST） ===\r\n  {\r\n    name: 'FishAPI',\r\n    fetch: async (songmid, quality) => {\r\n      const brMap = { '128k': 128, '320k': 320, flac: 740, flac24bit: 999 }\r\n      const br = brMap[quality]\r\n      if (!br) throw new Error('FishAPI 不支持的音质')\r\n      const result = await fishPost({ types: 'url', id: songmid, source: 'netease', br: br }, encodeURIComponent(songmid))\r\n      const url = result && result.url ? cleanUrl(String(result.url)) : ''\r\n      if (url.startsWith('http')) return url\r\n      throw new Error('FishAPI: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端15: Huibq API ===\r\n  {\r\n    name: 'Huibq',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://lxmusicapi.onrender.com/url/wy/' + songmid + '/' + quality, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Request-Key': 'share-v3' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 0) {\r\n        if (d.url) return d.url\r\n        if (d.data && d.data.url) return d.data.url\r\n      }\r\n      throw new Error('Huibq: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端16: 聚合API（lerd.dpdns.org） ===\r\n  {\r\n    name: '聚合API',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://api.music.lerd.dpdns.org/wy', {\r\n        method: 'POST', timeout: 10000,\r\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\r\n        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\r\n      throw new Error('聚合API: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端17: 汽水VIP API ===\r\n  {\r\n    name: '汽水VIP',\r\n    fetch: async (songmid, quality) => {\r\n      const levelMap = { '128k': 'standard', '320k': 'exhigh', flac: 'lossless', flac24bit: 'hires' }\r\n      const level = levelMap[quality] || 'standard'\r\n      const res = await httpFetch('https://api.vsaa.cn/api/music.qishui.vip?act=song&id=' + songmid + '&quality=' + level, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      const url = extractUrl(d, [['data', 'data', 0, 'url'], ['data', 'data', 'url'], ['data', 'url'], ['url']])\r\n      if (url) return url\r\n      throw new Error('汽水VIP: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端18: HYWmusic API（白姬专用，103.79.184.97） ===\r\n  {\r\n    name: 'HYWmusic',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=wy&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200) {\r\n        if (d.url) return d.url\r\n        if (d.data && d.data.url) return d.data.url\r\n      }\r\n      throw new Error('HYWmusic: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端xx: 残像 WY（母带支持，取自星澜） ===\r\n  { name: '残像 WY', fetch: async (songmid, quality) => {\r\n      const info = { songId: songmid, songName: '', singer: '' }\r\n      return getCanxiang(songmid, quality, info)\r\n    }\r\n  },\r\n]\r\n\r\n// ==================== 酷我音乐(kw) 后端接口列表（按优先级排列） ====================\r\n\r\nconst KW_BACKENDS = [\r\n\r\n  // === 后端1: 酷我流媒体直链（175.27.166.236:8928，返回二进制音频流，取自酷我流媒体音源） ===\r\n  // 注：该服务器atmos/atmos_plus/master返回200，其他音质返回400，但URL本身即为可播放地址，无需验证\r\n  {\r\n    name: '酷我流媒体',\r\n    fetch: async (songmid, quality, musicInfo) => {\r\n      const level = KW_STREAM_LEVEL_MAP[quality] || 'master'\r\n      const songIdTmp = musicInfo?.songmid || musicInfo?.id || musicInfo?.hash || musicInfo?.songId || musicInfo?.musicId || songmid\r\n      if (!songIdTmp) throw new Error('酷我流媒体: 找不到歌曲ID')\r\n      const songId = String(songIdTmp).trim()\r\n      // 该URL返回二进制音频流，URL本身即为可播放地址，直接返回无需验证\r\n      return 'http://175.27.166.236:8928/kwstream?id=' + encodeURIComponent(songId) + '&level=' + level + '&stream=1'\r\n    },\r\n  },\r\n\r\n  // === 后端2: 星海音乐源主后端（yy.zddyr.top，带完整歌曲信息） ===\r\n  {\r\n    name: '星海主后端',\r\n    fetch: async (songmid, quality, musicInfo) => {\r\n      const name = musicInfo?.name || ''\r\n      const singer = musicInfo?.singer || ''\r\n      const interval = musicInfo?.interval || ''\r\n      const albumName = musicInfo?.albumName || musicInfo?.album || ''\r\n      const res = await httpFetch('https://yy.zddyr.top/lx/api/?source=kw&name=' + encodeURIComponent(name) + '&singer=' + encodeURIComponent(singer) + '&songmid=' + encodeURIComponent(songmid) + '&interval=' + encodeURIComponent(interval) + '&albumName=' + encodeURIComponent(albumName) + '&quality=' + quality, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.url) return d.url\r\n      throw new Error('星海主后端: ' + (d?.msg || '无数据'))\r\n    },\r\n  },\r\n\r\n  // === 后端2: 星海音乐源备用后端（zrcdy，带完整歌曲信息） ===\r\n  {\r\n    name: '星海备后端',\r\n    fetch: async (songmid, quality, musicInfo) => {\r\n      const name = musicInfo?.name || ''\r\n      const singer = musicInfo?.singer || ''\r\n      const interval = musicInfo?.interval || ''\r\n      const albumName = musicInfo?.albumName || musicInfo?.album || ''\r\n      const res = await httpFetch('https://zrcdy.dpdns.org/lx/api/api.php?source=kw&name=' + encodeURIComponent(name) + '&singer=' + encodeURIComponent(singer) + '&songmid=' + encodeURIComponent(songmid) + '&interval=' + encodeURIComponent(interval) + '&albumName=' + encodeURIComponent(albumName) + '&quality=' + quality, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.url) return d.url\r\n      throw new Error('星海备后端: ' + (d?.msg || '无数据'))\r\n    },\r\n  },\r\n\r\n  // === 后端3: 笒鬼鬼API（cenguigui） ===\r\n  {\r\n    name: '笒鬼鬼',\r\n    fetch: async (songmid, quality) => {\r\n      const level = KW_LEVEL_MAP[quality] || '128k'\r\n      const res = await httpFetch('https://api.cenguigui.cn/api/kuwo/music_v1.php?id=' + songmid + '&type=song&format=json&level=' + level, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      const url = extractUrl(d, [['data', 'url'], ['url']])\r\n      if (url) return url\r\n      throw new Error('笒鬼鬼: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端4: 聚合API（lerd.dpdns.org） ===\r\n  {\r\n    name: '聚合API',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://api.music.lerd.dpdns.org/kw', {\r\n        method: 'POST', timeout: 10000,\r\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\r\n        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\r\n      throw new Error('聚合API: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端5: 妖狐API ===\r\n  {\r\n    name: '妖狐',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://api.yaohud.cn/api/music/kwvip?id=' + songmid + '&level=' + quality, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      const url = extractUrl(d, [['url'], ['data', 'url']])\r\n      if (url) return url\r\n      throw new Error('妖狐: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端6: 长青直链 ===\r\n  {\r\n    name: '长青直链',\r\n    fetch: async (songmid, quality) => {\r\n      const level = qualityToLevel(quality)\r\n      const res = await httpFetch('http://175.27.166.236/kgqq1/kw.php?type=mp3&id=' + songmid + '&level=' + level, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0' },\r\n      })\r\n      const d = res.body\r\n      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d\r\n      if (d && d.url) return d.url\r\n      throw new Error('长青直链: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端7: 念心直链 ===\r\n  {\r\n    name: '念心直链',\r\n    fetch: async (songmid, quality) => {\r\n      const level = qualityToLevel(quality)\r\n      const res = await httpFetch('https://music.nxinxz.com/kgqq/kw.php?id=' + songmid + '&level=' + level + '&type=mp3', {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0' },\r\n      })\r\n      const d = res.body\r\n      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d\r\n      if (d && d.url) return d.url\r\n      throw new Error('念心直链: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端8: 酷我官方接口（KuwoDES格式，surl=1） ===\r\n  {\r\n    name: '酷我官方',\r\n    fetch: async (songmid, quality, musicInfo) => {\r\n      const brMap = { '128k': '128kmp3', '192k': '128kmp3', '320k': '320kmp3', flac: '2000kflac', flac24bit: '4000kflac' }\r\n      const br = brMap[quality]\r\n      if (!br) throw new Error('酷我官方 不支持的音质')\r\n      let rid = musicInfo?.rid || ''\r\n      if (!rid && musicInfo?.musicrid) rid = String(musicInfo.musicrid).replace(/^MUSIC_/, '')\r\n      if (!rid) rid = songmid\r\n      // 使用KuwoDES格式，surl=1让服务器返回surl字段\r\n      const res = await httpFetch('https://mobi.kuwo.cn/mobi.s?f=web&rid=' + rid + '&br=' + br + '&source=jiakong&type=convert_url_with_sign&surl=1', {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.114 Mobile Safari/537.36' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.data && d.data.surl) return d.data.surl\r\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\r\n      throw new Error('酷我官方: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端9: 酷我手机版（不同source标识） ===\r\n  {\r\n    name: '酷我手机版',\r\n    fetch: async (songmid, quality) => {\r\n      const brMap = { '128k': '128kmp3', '192k': '128kmp3', '320k': '320kmp3', flac: '2000kflac', flac24bit: '4000kflac' }\r\n      const br = brMap[quality]\r\n      if (!br) throw new Error('酷我手机版 不支持的音质')\r\n      const res = await httpFetch('https://nmobi.kuwo.cn/mobi.s?f=web&user=0&source=kwplayerhd_ar_4.3.0.8_tianbao_T1A_qirui.apk&type=convert_url_with_sign&rid=' + songmid + '&br=' + br, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\r\n      if (d && d.code === 200 && d.data && d.data.surl) return d.data.surl\r\n      throw new Error('酷我手机版: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端10: 酷我车机版（不同source标识） ===\r\n  {\r\n    name: '酷我车机版',\r\n    fetch: async (songmid, quality) => {\r\n      const brMap = { '128k': '128kmp3', '192k': '128kmp3', '320k': '320kmp3', flac: '2000kflac', flac24bit: '4000kflac' }\r\n      const br = brMap[quality]\r\n      if (!br) throw new Error('酷我车机版 不支持的音质')\r\n      const res = await httpFetch('https://mobi.kuwo.cn/mobi.s?f=web&user=0&source=kwplayercar_ar_6.0.0.9_B_jiakong_vh.apk&type=convert_url_with_sign&br=' + br + '&sig=0&rid=' + songmid, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\r\n      if (d && d.code === 200 && d.data && d.data.surl) return d.data.surl\r\n      throw new Error('酷我车机版: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端11: 聆澜API ===\r\n  {\r\n    name: '聆澜',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://source.shiqianjiang.cn/api/music/url?source=kw&songId=' + songmid + '&quality=' + quality, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.url) return d.url\r\n      if (d && d.data && d.data.url) return d.data.url\r\n      throw new Error('聆澜: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端12: HYWmusic API（白姬专用，103.79.184.97） ===\r\n  {\r\n    name: 'HYWmusic',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=kw&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200) {\r\n        if (d.url) return d.url\r\n        if (d.data && d.data.url) return d.data.url\r\n      }\r\n      throw new Error('HYWmusic: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端13: 溯音酷我（oiapi.net，搜索式API，不依赖songmid） ===\r\n  {\r\n    name: '溯音酷我',\r\n    fetch: async (songmid, quality, musicInfo) => {\r\n      const brMap = { '128k': '7', '192k': '5', '320k': '5', flac: '1', flac24bit: '1' }\r\n      const br = brMap[quality] || '7'\r\n      const name = musicInfo?.name || ''\r\n      const singer = musicInfo?.singer || ''\r\n      const keyword = name + (singer ? ' ' + singer : '')\r\n      if (!keyword) throw new Error('溯音酷我: 缺少歌曲名')\r\n      const res = await httpFetch('https://oiapi.net/api/Kuwo?msg=' + encodeURIComponent(keyword) + '&n=1&br=' + br, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.data && d.data.url) return d.data.url\r\n      if (d && d.url) return d.url\r\n      throw new Error('溯音酷我: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端14: Hello World KW API（lxmusic.xn--fiqs8s，带SHA256签名） ===\r\n  {\r\n    name: 'HelloWorld',\r\n    fetch: async (songmid, quality, musicInfo) => {\r\n      const songId = musicInfo?.rid || musicInfo?.hash || musicInfo?.songmid || musicInfo?.id || songmid\r\n      if (!songId) throw new Error('HelloWorld: 找不到歌曲ID')\r\n      const requestPath = '/lxmusicv4/url/kw/' + songId + '/' + quality\r\n      const sign = helloWorldSign(requestPath)\r\n      const url = HELLO_WORLD_API_URL + requestPath + '?sign=' + sign\r\n      const res = await httpFetch(url, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: {\r\n          'accept': 'application/json',\r\n          'x-request-key': HELLO_WORLD_API_KEY,\r\n          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',\r\n        },\r\n      })\r\n      const d = res.body\r\n      if (d && (d.code === 0 || d.code === 200)) {\r\n        const musicUrl = d.data || d.url\r\n        if (musicUrl) return musicUrl\r\n      }\r\n      throw new Error('HelloWorld: ' + (d?.msg || '无数据'))\r\n    },\r\n  },\r\n\r\n  // === 后端xx: yunmge酷我（多码率选择，取自星澜） ===\r\n  { name: 'yunmge酷我', fetch: getYunmgeKw },\r\n\r\n  // === 后端xx: 星海酷我（通用聚合，取自星澜） ===\r\n  { name: '星海酷我', fetch: getXinghaiKw },\r\n]\r\n\r\n// ==================== 酷狗音乐(kg) 后端接口列表（按优先级排列） ====================\r\n\r\nconst KG_BACKENDS = [\r\n\r\n  // === 后端1: 长青海棠主后端（musicserver.haitangw.cc，取自长青SVIP音源二改版主API） ===\r\n  {\r\n    name: '长青海棠',\r\n    fetch: async (songmid, quality, musicInfo) => {\r\n      const level = KG_LEVEL_MAP[quality] || 'standard'\r\n      const hash = musicInfo?.hash || musicInfo?.songmid || songmid\r\n      const res = await httpFetch('https://musicserver.haitangw.cc/v1/music/resolve-url', {\r\n        method: 'POST', timeout: 10000,\r\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\r\n        body: JSON.stringify({ source: 'kg', rid: hash, level: level }),\r\n      })\r\n      const d = res.body\r\n      // 响应格式: {code: 0, data: {url: \"...\"}}\r\n      if (d && d.code === 0 && d.data && d.data.url) return d.data.url\r\n      throw new Error('长青海棠: ' + (d?.msg || '无数据'))\r\n    },\r\n  },\r\n\r\n  // === 后端2: 长青SVIP直链（取自Hei Music，直接构造URL，不发起HTTP请求） ===\r\n  {\r\n    name: '长青SVIP直链',\r\n    fetch: async (songmid, quality, musicInfo) => {\r\n      const level = KG_LEVEL_MAP[quality] || 'standard'\r\n      const hash = musicInfo?.hash || musicInfo?.songmid || songmid\r\n      // 直接构造URL，该URL本身即为有效直链\r\n      const url = 'https://music.haitangw.cc/kgqq1/kg.php?type=mp3&id=' + hash + '&level=' + level\r\n      const res = await httpFetch(url, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0' },\r\n      })\r\n      const d = res.body\r\n      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d\r\n      if (d && d.url) return d.url\r\n      throw new Error('长青SVIP直链: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端3: 长青直链（175.27.166.236，备用） ===\r\n  {\r\n    name: '长青直链',\r\n    fetch: async (songmid, quality, musicInfo) => {\r\n      const level = KG_LEVEL_MAP[quality] || 'standard'\r\n      const hash = musicInfo?.hash || songmid\r\n      const res = await httpFetch('http://175.27.166.236/kgqq1/kg.php?type=mp3&id=' + hash + '&level=' + level, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0' },\r\n      })\r\n      const d = res.body\r\n      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d\r\n      if (d && d.url) return d.url\r\n      throw new Error('长青直链: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端4: 长青POST（175.27.166.236 POST接口） ===\r\n  {\r\n    name: '长青POST',\r\n    fetch: async (songmid, quality, musicInfo) => {\r\n      const level = KG_LEVEL_MAP[quality] || 'standard'\r\n      const hash = musicInfo?.hash || songmid\r\n      const res = await httpFetch('http://175.27.166.236/kgqq1/kg.php', {\r\n        method: 'POST', timeout: 10000,\r\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\r\n        body: JSON.stringify({ source: 'kg', id: hash, level: level }),\r\n      })\r\n      const d = res.body\r\n      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d\r\n      if (d && d.url) return d.url\r\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\r\n      throw new Error('长青POST: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端5: 星海音乐源主后端（yy.zddyr.top） ===\r\n  {\r\n    name: '星海主后端',\r\n    fetch: async (songmid, quality, musicInfo) => {\r\n      const hash = musicInfo?.hash || (musicInfo?._types?.[quality]?.hash) || songmid\r\n      const albumId = musicInfo?.albumId || ''\r\n      const mainHash = hash\r\n      const res = await httpFetch('https://yy.zddyr.top/lx/api/?source=kg&quality=' + quality + '&songmid=' + (musicInfo?.songmid || songmid) + '&albumId=' + albumId + '&mainHash=' + mainHash + '&hash=' + hash, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.url) return d.url\r\n      throw new Error('星海主后端: ' + (d?.msg || '无数据'))\r\n    },\r\n  },\r\n\r\n  // === 后端6: 星海音乐源备用后端（zrcdy） ===\r\n  {\r\n    name: '星海备后端',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://zrcdy.dpdns.org/lx/api/api.php?source=kg&songmid=' + songmid + '&quality=' + quality, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.url) return d.url\r\n      throw new Error('星海备后端: ' + (d?.msg || '无数据'))\r\n    },\r\n  },\r\n\r\n  // === 后端7: 聚合API（lerd.dpdns.org） ===\r\n  {\r\n    name: '聚合API',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://api.music.lerd.dpdns.org/kg', {\r\n        method: 'POST', timeout: 10000,\r\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\r\n        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\r\n      throw new Error('聚合API: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端8: Hello World KG API（lxmusic.xn--fiqs8s，带SHA256签名） ===\r\n  {\r\n    name: 'HelloWorld',\r\n    fetch: async (songmid, quality, musicInfo) => {\r\n      const songId = musicInfo?.hash || musicInfo?.songmid || musicInfo?.id || songmid\r\n      if (!songId) throw new Error('HelloWorld: 找不到歌曲ID')\r\n      const requestPath = '/lxmusicv4/url/kg/' + songId + '/' + quality\r\n      const sign = helloWorldSign(requestPath)\r\n      const url = HELLO_WORLD_API_URL + requestPath + '?sign=' + sign\r\n      const res = await httpFetch(url, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: {\r\n          'accept': 'application/json',\r\n          'x-request-key': HELLO_WORLD_API_KEY,\r\n          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',\r\n        },\r\n      })\r\n      const d = res.body\r\n      if (d && (d.code === 0 || d.code === 200)) {\r\n        const musicUrl = d.data || d.url\r\n        if (musicUrl) return musicUrl\r\n      }\r\n      throw new Error('HelloWorld: ' + (d?.msg || '无数据'))\r\n    },\r\n  },\r\n\r\n  // === 后端9: 妖狐API ===\r\n  {\r\n    name: '妖狐',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://api.yaohud.cn/api/music/kgvip?id=' + songmid + '&level=' + quality, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      const url = extractUrl(d, [['url'], ['data', 'url']])\r\n      if (url) return url\r\n      throw new Error('妖狐: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端10: 念心KG ===\r\n  {\r\n    name: '念心KG',\r\n    fetch: async (songmid, quality) => {\r\n      const level = KG_LEVEL_MAP[quality] || 'standard'\r\n      const res = await httpFetch('https://music.nxinxz.com/kgqq/kg.php?id=' + songmid + '&level=' + level + '&type=mp3', {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.url) return d.url\r\n      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d\r\n      throw new Error('念心KG: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端11: ChKsZ 聚合API ===\r\n  {\r\n    name: 'ChKsZ',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://api.chksz.top/api', {\r\n        method: 'POST', timeout: 8000,\r\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\r\n        body: JSON.stringify({ source: 'kg', songmid, quality }),\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\r\n      throw new Error('ChKsZ: ' + (d?.msg || '无数据'))\r\n    },\r\n  },\r\n\r\n  // === 后端12: 海棠API（使用KG_LEVEL_MAP修正master音质） ===\r\n  {\r\n    name: '海棠API',\r\n    fetch: async (songmid, quality, musicInfo) => {\r\n      const level = KG_LEVEL_MAP[quality] || 'standard'\r\n      const hash = musicInfo?.hash || (musicInfo?._types?.[quality]?.hash) || songmid\r\n      const res = await httpFetch('https://musicapi.haitangw.net/kgqq/kg.php?type=json&id=' + hash + '&level=' + level, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      const url = extractUrl(d, [['url'], ['data', 'url']])\r\n      if (url) return url\r\n      throw new Error('海棠API: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端13: 酷狗官方API（直接调用酷狗官方接口） ===\r\n  {\r\n    name: '酷狗官方',\r\n    fetch: async (songmid, quality, musicInfo) => {\r\n      const hash = musicInfo?.hash || songmid\r\n      const albumId = musicInfo?.albumId || ''\r\n      const res = await httpFetch('https://wwwapi.kugou.com/yy/index.php?r=play/getdata&hash=' + hash + '&platid=4&album_id=' + albumId + '&mid=00000000000000000000000000000000', {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://www.kugou.com/' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.status === 1 && d.data && d.data.play_backup_url) return d.data.play_backup_url\r\n      if (d && d.status === 1 && d.data && d.data.play_url) return d.data.play_url\r\n      throw new Error('酷狗官方: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端14: 聆澜API ===\r\n  {\r\n    name: '聆澜',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://source.shiqianjiang.cn/api/music/url?source=kg&songId=' + songmid + '&quality=' + quality, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.url) return d.url\r\n      if (d && d.data && d.data.url) return d.data.url\r\n      throw new Error('聆澜: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端15: HYWmusic API（白姬专用，103.79.184.97） ===\r\n  {\r\n    name: 'HYWmusic',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=kg&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200) {\r\n        if (d.url) return d.url\r\n        if (d.data && d.data.url) return d.data.url\r\n      }\r\n      throw new Error('HYWmusic: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端16: GD Studio API ===\r\n  {\r\n    name: 'GDStudio',\r\n    fetch: async (songmid, quality) => {\r\n      const brMap = { '128k': '128', '320k': '320', flac: '740', flac24bit: '999', hires: '999' }\r\n      const br = brMap[quality] || '128'\r\n      const res = await httpFetch('https://music-api.gdstudio.xyz/api.php?types=url&source=kg&id=' + songmid + '&br=' + br, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.url) return d.url\r\n      throw new Error('GDStudio: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端xx: 星海酷狗（通用聚合，取自星澜） ===\r\n  { name: '星海酷狗', fetch: getXinghaiKg },\r\n\r\n  // === 后端xx: 念心酷狗（多码率，取自星澜） ===\r\n  { name: '念心酷狗', fetch: getNianxinKg },\r\n]\r\n\r\n// ==================== 咪咕音乐(mg) 后端接口列表（按优先级排列） ====================\r\n\r\nconst MG_BACKENDS = [\r\n\r\n  // === 后端1: 星海音乐源主后端（yy.zddyr.top） ===\r\n  {\r\n    name: '星海主后端',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://yy.zddyr.top/lx/api/?source=migu&songmid=' + songmid + '&quality=' + quality, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.url) return d.url\r\n      throw new Error('星海主后端: ' + (d?.msg || '无数据'))\r\n    },\r\n  },\r\n\r\n  // === 后端2: 星海音乐源备用后端（zrcdy） ===\r\n  {\r\n    name: '星海备后端',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://zrcdy.dpdns.org/lx/api/api.php?source=migu&songmid=' + songmid + '&quality=' + quality, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.url) return d.url\r\n      throw new Error('星海备后端: ' + (d?.msg || '无数据'))\r\n    },\r\n  },\r\n\r\n  // === 后端3: 聚合API（lerd.dpdns.org） ===\r\n  {\r\n    name: '聚合API',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://api.music.lerd.dpdns.org/mg', {\r\n        method: 'POST', timeout: 10000,\r\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\r\n        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.data && d.data.url) return d.data.url\r\n      throw new Error('聚合API: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端4: GD Studio API ===\r\n  {\r\n    name: 'GDStudio',\r\n    fetch: async (songmid, quality) => {\r\n      const brMap = { '128k': '128', '320k': '320', flac: '1000' }\r\n      const br = brMap[quality] || '128'\r\n      const res = await httpFetch('https://music-api.gdstudio.xyz/api.php?types=url&source=migu&id=' + songmid + '&br=' + br, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.url) return d.url\r\n      throw new Error('GDStudio: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端5: Migu直接源（Hei Music） ===\r\n  {\r\n    name: 'Migu直接源',\r\n    fetch: async (songmid, quality) => {\r\n      const level = qualityToLevel(quality)\r\n      const res = await httpFetch('https://music.migu.cn/v3/api/music/audioPlayer/getPlayInfo?copyrightId=' + encodeURIComponent(String(songmid)) + '&level=' + level, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', Referer: 'https://music.migu.cn/' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.data && d.data.playUrl) return d.data.playUrl\r\n      if (d && d.url) return d.url\r\n      if (d && d.playUrl) return d.playUrl\r\n      throw new Error('Migu直接源: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端6: Migu API（Hei Music） ===\r\n  {\r\n    name: 'Migu API',\r\n    fetch: async (songmid, quality) => {\r\n      const levelMap = { '128k': 'PQ', '320k': 'HQ', flac: 'SQ', flac24bit: 'ZQ' }\r\n      const level = levelMap[quality] || 'HQ'\r\n      const res = await httpFetch('https://app.c.nf.migu.cn/MIGUM2.0/strategy/listen-url/v2.2?copyrightId=' + encodeURIComponent(String(songmid)) + '&quality=' + level, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36', Referer: 'https://app.c.nf.migu.cn/' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.data && d.data.url) return d.data.url\r\n      if (d && d.url) return d.url\r\n      if (d && d.data && d.data.playUrl) return d.data.playUrl\r\n      throw new Error('Migu API: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端7: 星海后端（Hei Music xhbackend） ===\r\n  {\r\n    name: '星海后端',\r\n    fetch: async (songmid, quality) => {\r\n      const level = qualityToLevel(quality)\r\n      const res = await httpFetch('https://api.xinghai-backend.cn/migu?id=' + encodeURIComponent(String(songmid)) + '&quality=' + level, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.url) return d.url\r\n      if (d && d.data && d.data.url) return d.data.url\r\n      throw new Error('星海后端: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端8: 长青直链（haitangw） ===\r\n  {\r\n    name: '长青直链',\r\n    fetch: async (songmid, quality) => {\r\n      const level = qualityToLevel(quality)\r\n      const res = await httpFetch('https://music.haitangw.cc/musicapi/mg.php?type=mp3&id=' + encodeURIComponent(String(songmid)) + '&level=' + level, {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0' },\r\n      })\r\n      const d = res.body\r\n      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d\r\n      if (d && d.url) return d.url\r\n      throw new Error('长青直链: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端9: 念心直链 ===\r\n  {\r\n    name: '念心直链',\r\n    fetch: async (songmid, quality) => {\r\n      const level = qualityToLevel(quality)\r\n      const res = await httpFetch('http://music.nxinxz.com/mg.php?id=' + encodeURIComponent(String(songmid)) + '&level=' + level + '&type=mp3', {\r\n        method: 'GET', timeout: 8000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0' },\r\n      })\r\n      const d = res.body\r\n      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d\r\n      if (d && d.url) return d.url\r\n      throw new Error('念心直链: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端10: 聆澜API ===\r\n  {\r\n    name: '聆澜',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch('https://source.shiqianjiang.cn/api/music/url?source=mg&songId=' + songmid + '&quality=' + quality, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200 && d.url) return d.url\r\n      if (d && d.data && d.data.url) return d.data.url\r\n      throw new Error('聆澜: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端11: HYWmusic API（白姬专用，103.79.184.97） ===\r\n  {\r\n    name: 'HYWmusic',\r\n    fetch: async (songmid, quality) => {\r\n      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=mg&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {\r\n        method: 'GET', timeout: 10000,\r\n        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },\r\n      })\r\n      const d = res.body\r\n      if (d && d.code === 200) {\r\n        if (d.url) return d.url\r\n        if (d.data && d.data.url) return d.data.url\r\n      }\r\n      throw new Error('HYWmusic: 无数据')\r\n    },\r\n  },\r\n\r\n  // === 后端xx: 星海咪咕（通用聚合，取自星澜） ===\r\n  { name: '星海咪咕', fetch: getXinghaiMg },\r\n]\r\n\r\n// ==================== 获取音乐URL（优先级窗口并发，语义与原串行一致） ====================\r\n\r\n// 杰翔安全加速：把后端按「优先级窗口」并发请求，但只采纳「最小索引(最高优先级)成功者」。\r\n// 这样最终返回的 URL 与「串行按优先级逐个尝试」在数学上完全一致（不会让快但失效的低优先级后端抢先），\r\n// 仅把「逐个等」变成「每窗口并行等」，大幅缩短等待；不改变洛雪对 musicUrl 的校验语义。\r\n// 纪律：单个后端的 fetch/签名逻辑原样调用 —— 不并发竞速(firstSuccess)、不拦 4xx、不硬拒 URL、不动 KW 索引选择。\r\nconst CONCURRENCY = 4 // 单窗口同时发起的后端数；本窗口全军覆没才降级到下一窗口，避免无效等待\r\nconst isPlayableUrl = (u) => typeof u === 'string' && /^https?:\\/\\//i.test(u.trim()) // 仅做「像不像直链」的兜底，不替代洛雪自身的可达性探测\r\n\r\nconst handleGetMusicUrl = async (source, musicInfo, quality) => {\r\n  const songId = musicInfo.hash ?? musicInfo.songmid ?? musicInfo.id\r\n  if (!songId) throw new Error('无法获取歌曲ID')\r\n\r\n  let backends = {\r\n    tx: TX_BACKENDS,\r\n    wy: WY_BACKENDS,\r\n    kw: KW_BACKENDS,\r\n    kg: KG_BACKENDS,\r\n    mg: MG_BACKENDS,\r\n  }[source]\r\n\r\n  if (!backends) throw new Error('未知音源: ' + source)\r\n\r\n  // 酷我音乐：高音质（atmos/atmos_plus/master）走流媒体直链，普通音质走星海等其他后端（保持原版索引逻辑不变）\r\n  if (source === 'kw') {\r\n    const highQuality = ['atmos', 'atmos_plus', 'master']\r\n    if (highQuality.includes(quality)) {\r\n      backends = [backends[0]]\r\n    } else {\r\n      backends = backends.filter((_, i) => i !== 0)\r\n    }\r\n  }\r\n\r\n  const errors = []\r\n  const B = backends.length\r\n\r\n  // 优先级竞价窗口：每窗口最多 CONCURRENCY 个后端并发请求，但一旦「最高优先级(最小索引)成功者」可确定就立即返回，\r\n  // 不再等同窗口内排在它后面的慢后端——这正是此前比原版慢的根因（Promise.allSettled 会傻等窗口里最慢的那个）。\r\n  // 返回结果与「串行按优先级逐个尝试」完全一致：只有 backends[0..i-1] 全失败且 backends[i] 成功才采用 i，不改变洛雪对 musicUrl 的校验语义。\r\n  const raceWindow = (indices) => new Promise((resolve) => {\r\n    const outcomes = {} // i -> url(成功) | null(失败/非直链)\r\n    const decide = () => {\r\n      for (const i of indices) {\r\n        if (!(i in outcomes)) return        // 更低优先级的后端还没结果，不能下结论，继续等\r\n        if (outcomes[i]) {                   // 当前最低优先级已成功 -> 采用它（更高优先级无需再等）\r\n          console.log('[' + source + '] ' + backends[i].name + ' 成功')\r\n          resolve(outcomes[i])\r\n          return\r\n        }\r\n        // 当前最低优先级失败 -> 看下一个更高优先级\r\n      }\r\n      resolve(null) // 本窗口全部失败\r\n    }\r\n    indices.forEach((i) => {\r\n      backends[i].fetch(songId, quality, musicInfo).then(\r\n        (url) => {\r\n          const u = isPlayableUrl(url) ? url : null\r\n          if (!u) { errors.push(backends[i].name + ': 返回非直链'); console.log('[' + source + '] ' + backends[i].name + ' 返回非直链') }\r\n          outcomes[i] = u\r\n          decide()\r\n        },\r\n        (e) => {\r\n          const msg = e && e.message ? e.message : String(e)\r\n          errors.push(backends[i].name + ': ' + msg)\r\n          console.log('[' + source + '] ' + backends[i].name + ' 失败: ' + msg)\r\n          outcomes[i] = null\r\n          decide()\r\n        }\r\n      )\r\n    })\r\n  })\r\n\r\n  for (let start = 0; start < B; start += CONCURRENCY) {\r\n    const end = Math.min(start + CONCURRENCY, B)\r\n    const indices = []\r\n    for (let i = start; i < end; i++) indices.push(i)\r\n    const win = await raceWindow(indices) // 本窗口内有成功则立即返回；全失败才降级下一窗口\r\n    if (win) return win\r\n  }\r\n\r\n  throw new Error('所有后端均失败（共' + B + '个）\\n' + errors.join('\\n'))\r\n}\r\n\r\n// ==================== 注册请求事件 ====================\r\n\r\non(EVENT_NAMES.request, ({ action, source, info }) => {\r\n  switch (action) {\r\n    case 'musicUrl':\r\n      return handleGetMusicUrl(source, info.musicInfo, info.type)\r\n        .then((data) => Promise.resolve(data))\r\n        .catch((err) => Promise.reject(err))\r\n    default:\r\n      return Promise.reject('action not support: ' + action)\r\n  }\r\n})\r\n\r\n// ==================== 初始化音源 ====================\r\n\r\nconst musicSources = {}\r\nMUSIC_SOURCE.forEach((item) => {\r\n  const nameMap = {\r\n    tx: 'QQ音乐',\r\n    wy: '网易云音乐',\r\n    kw: '酷我音乐',\r\n    kg: '酷狗音乐',\r\n    mg: '咪咕音乐',\r\n  }\r\n  musicSources[item] = {\r\n    name: nameMap[item] || item,\r\n    type: 'music',\r\n    actions: ['musicUrl'],\r\n    qualitys: MUSIC_QUALITY[item],\r\n  }\r\n})\r\n\r\nsend(EVENT_NAMES.inited, {\r\n  status: true,\r\n  openDevTools: false,\r\n  sources: musicSources,\r\n})\r\n\r\nconsole.log('[QQ音乐+网易云音乐+酷我+酷狗+咪咕聚合音源 v4.4.1] 已加载完成')\r\nconsole.log('[QQ音乐] 后端数: ' + TX_BACKENDS.length + ' Cookie: ' + (HAS_TX_COOKIE ? '已配置' : '未配置'))\r\nconsole.log('[网易云音乐] 后端数: ' + WY_BACKENDS.length + ' Cookie: ' + (HAS_WY_COOKIE ? '已配置' : '未配置'))\r\nconsole.log('[酷我音乐] 后端数: ' + KW_BACKENDS.length)\r\nconsole.log('[酷狗音乐] 后端数: ' + KG_BACKENDS.length + ' 主API: 长青海棠')\r\nconsole.log('[咪咕音乐] 后端数: ' + MG_BACKENDS.length)\r\n"
    },
    {
      "id": "helloworld",
      "name": "HelloWorld 音源",
      "version": "260925",
      "md5": "43bec2edc7a75dfae0f5f990ab04cf41",
      "lossless_ok": true,
      "bestQuality": "flac24bit",
      "caps": {
        "wy": [
          "flac24bit",
          "flac"
        ]
      },
      "platforms": [
        "wy"
      ],
      "code": "/*!\n * @name 𝖧౿ᥣᥣ𝗈 Ԝ𝗈𝗋ᥣᑯ\n * @author hello world\n * @version 260925\n * @description 每天都要开心哦,无论如何...\n * 1004342496←有bug就说(应该没有🤓)或者催更\n */\n\nconst ENABLE_CACHE = true;\nconst CACHE_TTL = 20 * 60 * 1000;\nconst TIMEOUT = 10000;\nconst RACE_APIS = false;\nconst CONFIG = {\n  kw: {\n    name: '酷我音乐',\n    apis: [\n      {\n        api: 'https://musicserver.haitangw.cc/v1/music/resolve-url',\n        idField: ['hash', 'songmid', 'rid', 'id'],\n        method: 'POST',\n        headers: {\n          'Content-Type': 'application/json',\n          'User-Agent': 'Mozilla/5.0'\n        },\n        body: { source: 'kw', rid: '{id}', level: '{quality}' },\n        urlField: ['data.url'],\n        quality: {\n          atmos: 'atmos',\n          atmos_plus: 'atmos_plus',\n          master: 'master'\n        }\n      },\n{\n  api: 'http://nmobi.kuwo.cn/mobi.s?f=web&user=0&source=kwplayerhd_ar_1.1.4.5_tianbao_T1A_qirui.apk&type=convert_url_with_sign&rid={id}&br={quality}',\n  idField: ['rid', 'hash', 'songId', 'id', 'songmid'],\n  urlField: ['data.url'],\n  quality: {\n    '128k': '128kmp3',\n    '320k': '320kmp3',\n    flac: '2000kflac',\n    flac24bit: '4000kflac',\n    hires: '4000kflac',\n    atmos: '20201kmflac',\n    atmos_plus: '20501kmflac',\n    master: '20900kmflac'\n  },\n  headers: {\n    'User-Agent': 'Mozilla/5.0 (Linux; Android) AppleWebKit/537.36'\n        }\n      }\n    ]\n  },\n  kg: {\n    name: '酷狗音乐',\n    apis: [\n      {\n        api: 'http://103.79.184.97/api/music/url?source=kg&songId={id}&quality={quality}&key=6C1F-53W0-GRKI-EVFG',\n        idField: ['hash', 'songmid', 'id', 'rid'],\n        headers: {\n          'User-Agent': 'Mozilla/5.0',\n          'X-Card-Key': '6C1F-53W0-GRKI-EVFG'\n        },\n        urlField: ['url', 'data.url'],\n        quality: {\n          '128k': '128k',\n          '320k': '320k',\n          flac: 'flac'\n        }\n      },\n      {\n        api: 'https://yy.zddyr.top/lx/api/?source=kg&quality={quality}&mainHash={id}',\n        idField: ['hash', 'songmid', 'id', 'rid'],\n        urlField: ['url'],\n        quality: {\n          '128k': '128k',\n          '320k': '320k',\n          flac: 'flac',\n          hires: 'hires'\n        },\n        before: (() => {\n          let deviceId = '', token = '', tokenTs = 0;\n          const SCRIPT = 'YYMusicSource', VER = 'v1.0.0';\n          return (params) => {\n            if (!deviceId) deviceId = 'lx-online-' + Math.random().toString(36).substring(2, 8) + Date.now().toString(36).slice(-4);\n            if (!token || Date.now() - tokenTs > 5 * 60 * 1000) {\n              const payload = { device_id: deviceId, ip: '0.0.0.0', timestamp: Math.floor(Date.now() / 1000), random: Math.random().toString(36).substring(2, 12) };\n              try {\n                if (globalThis.lx?.utils?.buffer?.from) {\n                  const buf = globalThis.lx.utils.buffer.from(JSON.stringify(payload), 'utf-8');\n                  token = globalThis.lx.utils.buffer.bufToString(buf, 'base64');\n                } else { token = btoa(unescape(encodeURIComponent(JSON.stringify(payload)))); }\n              } catch (e) { token = ''; }\n              tokenTs = Date.now();\n            }\n            params.headers = params.headers || {};\n            params.headers['X-Token'] = token;\n            params.headers['X-Client'] = `${SCRIPT}/${VER} (Android)`;\n            return params;\n          };\n        })()\n      },\n      {\n        api: 'https://musicserver.haitangw.cc/v1/music/resolve-url',\n        idField: ['hash', 'songmid', 'id', 'rid'],\n        method: 'POST',\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\n        body: { source: 'kg', rid: '{id}', level: '{quality}' },\n        urlField: ['data.url'],\n        quality: {\n          '128k': 'standard',\n          '320k': 'exhigh',\n          flac: 'lossless',\n          hires: 'hires',\n          atmos: 'atmos',\n          master: 'clear'\n        }\n      }\n    ]\n  },\n  tx: {\n    name: 'QQ音乐',\n    apis: [\n      {\n        api: 'http://103.79.184.97/api/music/url?source=tx&songId={id}&quality={quality}&key=6C1F-53W0-GRKI-EVFG',\n        idField: ['songmid', 'id', 'hash'],\n        headers: { 'User-Agent': 'Mozilla/5.0', 'X-Card-Key': '6C1F-53W0-GRKI-EVFG' },\n        urlField: ['url', 'data.url'],\n        quality: { '128k': '128k', '320k': '320k', flac: 'flac', flac24bit: 'flac24bit' }\n      },\n      {\n        api: 'https://yy.zddyr.top/lx/api/?source=tx&songmid={id}&quality={quality}',\n        idField: ['songmid', 'id', 'hash'],\n        urlField: ['url'],\n        quality: { '128k': '128k', '320k': '320k', flac: 'flac', hires: 'hires' },\n        before: (() => {\n          let deviceId = '', token = '', tokenTs = 0;\n          const SCRIPT = 'YYMusicSource', VER = 'v1.0.0';\n          return (params) => {\n            if (!deviceId) deviceId = 'lx-online-' + Math.random().toString(36).substring(2, 8) + Date.now().toString(36).slice(-4);\n            if (!token || Date.now() - tokenTs > 5 * 60 * 1000) {\n              const payload = { device_id: deviceId, ip: '0.0.0.0', timestamp: Math.floor(Date.now() / 1000), random: Math.random().toString(36).substring(2, 12) };\n              try {\n                if (globalThis.lx?.utils?.buffer?.from) {\n                  const buf = globalThis.lx.utils.buffer.from(JSON.stringify(payload), 'utf-8');\n                  token = globalThis.lx.utils.buffer.bufToString(buf, 'base64');\n                } else { token = btoa(unescape(encodeURIComponent(JSON.stringify(payload)))); }\n              } catch (e) { token = ''; }\n              tokenTs = Date.now();\n            }\n            params.headers = params.headers || {};\n            params.headers['X-Token'] = token;\n            params.headers['X-Client'] = `${SCRIPT}/${VER} (Android)`;\n            return params;\n          };\n        })()\n      },\n{\n  api: 'https://tang.api.s01s.cn/music_open_api.php?mid={id}',\n  idField: ['songmid', 'id', 'hash'],\n  urlField: ['song_play_url_pq', 'song_play_url_sq', 'song_play_url_hq', 'song_play_url_standard', 'song_play_url', 'song_play_url_fq'],\n  quality: {\n    '128k': 'song_play_url_standard',\n    '320k': 'song_play_url_hq',\n    flac: 'song_play_url_sq',\n    flac24bit: 'song_play_url_pq',\n    atmos: 'song_play_url_pq'\n  },\n  after: (data) => {\n    if (!data) throw new Error('tang 无响应');\n    const fields = ['song_play_url_pq', 'song_play_url_sq', 'song_play_url_hq', 'song_play_url_standard', 'song_play_url', 'song_play_url_fq'];\n    for (const f of fields) {\n      if (typeof data[f] === 'string' && data[f].trim()) return data[f].trim();\n    }\n    throw new Error('tang 无链接');\n  }\n},\n      {\n        api: 'https://musicserver.haitangw.cc/v1/music/resolve-url',\n        idField: ['songmid', 'id', 'hash'],\n        method: 'POST',\n        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\n        body: { source: 'tx', rid: '{id}', level: '{quality}' },\n        urlField: ['data.url'],\n        quality: {\n          '128k': 'standard',\n          '320k': 'exhigh',\n          flac: 'lossless',\n          flac24bit: 'hires',\n          hires: 'hires',\n          atmos: '1999',\n          atmos_plus: '2999',\n          master: 'jymaster'\n          }\n        },\n      {\n        api: 'https://a.aa.cab/qq.music?msg={keyword}&n=1&type={quality}',\n        idField: ['songmid', 'id', 'hash'],\n        urlField: ['data.music', 'playUrl', 'url', 'data.url'],\n        quality: { '128k': '0', '320k': '1', flac: '4', master: '5' }\n      }\n    ]\n  },\nwy: {\n  name: '网易云音乐',\n  apis: [\n    {\n      api: 'https://c.wwwweb.top/music/url',\n      idField: ['hash', 'songmid'],\n      urlField: ['url'],\n      method: 'POST',\n      headers: {\n        'Content-Type': 'application/json',\n        'User-Agent': 'lx-music-desktop/2.10.1'\n      },\n      body: { source: 'wy', musicId: '{id}', quality: '{quality}' },\n      quality: {\n        '128k': '128k',\n        '320k': '320k',\n        flac: 'flac',\n        flac24bit: 'flac24bit',\n        hires: 'hires',\n        atmos: 'atmos',\n        master: 'master'\n      },\n      after: (data) => {\n        if (data.code === 200 && data.url) return data.url;\n        throw new Error(data.message || '无数据');\n        }\n      },\n    {\n  api: 'https://musicserver.haitangw.cc/v1/music/resolve-url',\n  idField: ['songmid', 'id', 'hash'],\n  method: 'POST',\n  headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },\n  body: { source: 'wy', rid: '{id}', level: '{quality}' },\n  urlField: ['data.url'],\n  quality: {\n    '128k': 'standard',\n    '320k': 'exhigh',\n    flac: 'lossless',\n    flac24bit: 'hires',\n    hires: 'hires',\n    atmos: 'jyeffect',\n    master: 'jymaster'\n        }\n      },\n    {\n      api: 'https://yy.zddyr.top/lx/api/?source=wy&songmid={id}&quality={quality}',\n      idField: ['hash', 'songmid', 'id'],\n      urlField: ['url', 'data.url'],\n      quality: {\n        '128k': '128k',\n        '320k': '320k',\n        flac: 'flac',\n        hires: 'hires'\n      },\n      before: (() => {\n        let deviceId = '', token = '', tokenTs = 0;\n        const SCRIPT = 'YYMusicSource', VER = 'v1.0.0';\n        return (params) => {\n          if (!deviceId) deviceId = 'lx-online-' + Math.random().toString(36).substring(2, 8) + Date.now().toString(36).slice(-4);\n          if (!token || Date.now() - tokenTs > 5 * 60 * 1000) {\n            const payload = { device_id: deviceId, ip: '0.0.0.0', timestamp: Math.floor(Date.now() / 1000), random: Math.random().toString(36).substring(2, 12) };\n            try {\n              if (globalThis.lx?.utils?.buffer?.from) {\n                const buf = globalThis.lx.utils.buffer.from(JSON.stringify(payload), 'utf-8');\n                token = globalThis.lx.utils.buffer.bufToString(buf, 'base64');\n              } else { token = btoa(unescape(encodeURIComponent(JSON.stringify(payload)))); }\n            } catch (e) { token = ''; }\n            tokenTs = Date.now();\n          }\n          params.headers = params.headers || {};\n          params.headers['X-Token'] = token;\n          params.headers['X-Client'] = `${SCRIPT}/${VER} (Android)`;\n          return params;\n        };\n      })()\n    },\n    {\n      api: 'https://mcp.nianxinxz.com/share/ceshi/wy.php?id={id}&level={quality}',\n      idField: ['hash', 'songmid', 'id'],\n      urlField: ['url'],\n      quality: {\n        '128k': 'standard',\n        '320k': 'exhigh',\n        flac: 'lossless',\n        flac24bit: 'hires',\n        hires: 'hires',\n        master: 'jymaster',\n        atmos: 'jyeffect'\n      },\n      after: (data) => {\n        if (data.code === 200 && data.url) return data.url;\n        throw new Error(data.message || 'mcp 无数据');\n      }\n    },\n   {\n  api: 'http://103.79.184.97/api/music/url?platform=wy&songId={id}&quality={quality}&key=6C1F-53W0-GRKI-EVFG',\n  idField: ['songmid', 'songId', 'id', 'hash'],\n  urlField: ['url', 'data.url', 'data'],\n  quality: {\n    '128k': '128k',\n    '320k': '320k',\n    flac: 'flac',\n    flac24bit: 'flac24bit',\n    hires: 'hires'\n  },\n  headers: {\n    'User-Agent': 'lx-music-mobile/2.0.0',\n    'X-Card-Key': '6C1F-53W0-GRKI-EVFG'\n  }\n}\n  ]\n},\n  mg: {\n    name: '咪咕音乐',\n    apis: [\n      {\n        api: 'https://yy.zddyr.top/lx/api/?source=migu&songmid={id}&quality={quality}',\n        idField: ['songmid', 'id', 'hash'],\n        urlField: ['url', 'data.url'],\n        quality: { '128k': '128k', '320k': '320k', flac: 'flac', hires: 'hires' },\n        before: (() => {\n          let deviceId = '', token = '', tokenTs = 0;\n          const SCRIPT = 'YYMusicSource', VER = 'v1.0.0';\n          return (params) => {\n            if (!deviceId) deviceId = 'lx-online-' + Math.random().toString(36).substring(2, 8) + Date.now().toString(36).slice(-4);\n            if (!token || Date.now() - tokenTs > 5 * 60 * 1000) {\n              const payload = { device_id: deviceId, ip: '0.0.0.0', timestamp: Math.floor(Date.now() / 1000), random: Math.random().toString(36).substring(2, 12) };\n              try {\n                if (globalThis.lx?.utils?.buffer?.from) {\n                  const buf = globalThis.lx.utils.buffer.from(JSON.stringify(payload), 'utf-8');\n                  token = globalThis.lx.utils.buffer.bufToString(buf, 'base64');\n                } else { token = btoa(unescape(encodeURIComponent(JSON.stringify(payload)))); }\n              } catch (e) { token = ''; }\n              tokenTs = Date.now();\n            }\n            params.headers = params.headers || {};\n            params.headers['X-Token'] = token;\n            params.headers['X-Client'] = `${SCRIPT}/${VER} (Android)`;\n            return params;\n          };\n        })()\n      },\n      {\n        api: 'https://oiapi.net/api/MiGu_Music?msg={keyword}&br={quality}&n=1',\n        idField: ['songmid', 'id', 'hash'],\n        urlField: ['data.url', 'url'],\n        quality: { '128k': 'LQ', '320k': 'HQ', flac: 'SQ', hires: 'SQ' }\n      }\n    ]\n  }\n}\nconst { EVENT_NAMES, request, on, send } = globalThis.lx;\nconst cache = Object.create(null);\nconst sourceKeys = Object.keys(CONFIG);\n\nconst getCache = k => ENABLE_CACHE && cache[k]?.expire > Date.now() ? cache[k].data : (delete cache[k], null);\nconst setCache = (k, d) => ENABLE_CACHE && (cache[k] = { data: d, expire: Date.now() + CACHE_TTL });\n\nconst httpRequest = (url, options = {}) => new Promise((resolve, reject) => {\n  const timer = setTimeout(() => reject(new Error('请求超时')), options.timeout || TIMEOUT);\n  request(url, {\n    method: options.method || 'GET',\n    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36', ...options.headers },\n    ...(options.body !== undefined ? { body: options.body } : {})\n  }, (err, resp) => {\n    clearTimeout(timer);\n    if (err) return reject(err instanceof Error ? err : new Error(String(err)));\n    if (!resp) return reject(new Error('空响应'));\n    resolve({ body: resp.body, statusCode: resp.statusCode || resp.status || 200, url: resp.url });\n  });\n});\n\nconst getField = (obj, path) => path.split('.').reduce((val, p) => val == null ? undefined\n  : Array.isArray(val) ? (/^\\d+$/.test(p) ? val[+p] : val.map(v => v?.[p]).find(v => v != null && v !== ''))\n  : val[p], obj);\n\nconst asUrl = v => typeof v === 'string' && /^(https?:)?\\/\\//.test(v.trim())\n  ? (v.trim().startsWith('//') ? 'https:' + v.trim() : v.trim())\n  : null;\n\nconst findUrl = (data, fields) => data == null ? null : asUrl(data) || fields.map(f => asUrl(getField(data, f))).find(Boolean) || null;\n\nconst getSongId = (info, fields) => fields.map(f => getField(info, f)).find(v => v !== undefined && v !== null && v !== '')?.toString() ?? '';\n\nconst qualitys = Object.create(null);\nconst sources = Object.create(null);\nconst idFieldsBySource = Object.create(null);\nsourceKeys.forEach(s => {\n  const apiList = CONFIG[s].apis || [];\n  const qs = [...new Set(apiList.flatMap(a => Object.keys(a.quality || {})))];\n  qualitys[s] = qs.reduce((acc, q) => (acc[q] = q, acc), {});\n  sources[s] = { name: CONFIG[s].name, type: 'music', actions: ['musicUrl'], qualitys: qs };\n  idFieldsBySource[s] = [...new Set(apiList.flatMap(a => a.idField || []))];\n});\nqualitys.local = {};\nsources.local = { name: '本地音乐', type: 'music', actions: ['musicUrl', 'lyric', 'pic'], qualitys: [] };\n\nconst FALLBACK = {\n  master: ['master', 'atmos_plus', 'atmos', 'hires', 'flac24bit', 'flac', '320k', '128k'],\n  atmos_plus: ['atmos_plus', 'atmos', 'hires', 'flac24bit', 'flac', '320k', '128k'],\n  atmos: ['atmos', 'hires', 'flac24bit', 'flac', '320k', '128k'],\n  hires: ['hires', 'flac24bit', 'flac', '320k', '128k'],\n  flac24bit: ['flac24bit', 'flac', '320k', '128k'],\n  flac: ['flac', '320k', '128k'],\n  '320k': ['320k', '128k'],\n  '128k': ['128k'],\n};\n\nconst substitute = (val, map) => typeof val === 'string'\n  ? val.replace(/\\{(id|quality|keyword)\\}/g, (_, k) => map[k] ?? '')\n  : Array.isArray(val) ? val.map(v => substitute(v, map))\n  : val && typeof val === 'object' ? Object.fromEntries(Object.entries(val).map(([k, v]) => [k, substitute(v, map)]))\n  : val;\n\nconst hasPlaceholder = (api, name) => [api.api, api.body, api.headers].some(v => v && JSON.stringify(v).includes(`{${name}}`));\n\nconst resolveRedirectUrl = (resp, baseUrl) => resp.url\n  ? asUrl(resp.url) || (() => { try { return new URL(resp.url, baseUrl).href; } catch { return null; } })()\n  : null;\n\nconst buildParams = (api, info, quality, keyword) => {\n  const needsId = hasPlaceholder(api, 'id');\n  const needsKeyword = hasPlaceholder(api, 'keyword');\n  const id = needsId ? getSongId(info, api.idField) : '';\n  if (needsId && !id) throw new Error('缺少id字段');\n  if (needsKeyword && !keyword) throw new Error('缺少歌曲名');\n\n  const map = { id, keyword, quality: api.quality ? api.quality[quality] : quality };\n  let params = {\n    url: substitute(api.api, map),\n    headers: api.headers ? substitute(api.headers, map) : undefined,\n    body: api.body ? substitute(api.body, map) : undefined\n  };\n  if (typeof api.before === 'function') params = api.before(params) || params;\n  if (!params.url || /\\{[^}]*\\}/.test(params.url)) throw new Error('URL模板未配置');\n  return params;\n};\n\nconst runRaw = async (api, params) => {\n  if (api.followRedirect === false) return params.url;\n  const tryMethod = async method => {\n    const r = await httpRequest(params.url, { method, headers: params.headers, timeout: api.timeout });\n    if (r.statusCode >= 400) { const err = new Error(`状态码${r.statusCode}`); err.statusCode = r.statusCode; throw err; }\n    return r;\n  };\n  const firstMethod = api.method || 'HEAD';\n  let resp;\n  try { resp = await tryMethod(firstMethod); }\n  catch (e) { if (firstMethod === 'GET' || e.statusCode !== 405) throw e; resp = await tryMethod('GET'); }\n  if ([301, 302, 303, 307, 308].includes(resp.statusCode)) {\n    const abs = resolveRedirectUrl(resp, params.url);\n    if (abs) return abs;\n  }\n  return params.url;\n};\n\nconst runStandard = async (api, params) => {\n  const resp = await httpRequest(params.url, {\n    method: api.method || 'GET',\n    headers: params.headers,\n    body: params.body,\n    timeout: api.timeout\n  });\n  if (api.followRedirect !== false && [301, 302, 303, 307, 308].includes(resp.statusCode)) {\n    const abs = resolveRedirectUrl(resp, params.url);\n    if (abs) return abs;\n  }\n  const direct = asUrl(resp.body);\n  if (direct) return direct;\n  const data = typeof resp.body === 'string' ? JSON.parse(resp.body) : resp.body;\n  const parsed = typeof api.after === 'function' ? api.after(data) : data;\n  if (typeof parsed === 'string') { const u = asUrl(parsed); if (u) return u; }\n  const result = findUrl(parsed, api.urlField || ['url', 'data.url', 'playUrl']);\n  if (result) return result;\n  throw new Error('响应中未找到有效链接');\n};\n\nconst tryApi = async (s, info, quality) => {\n  const apiList = CONFIG[s].apis;\n  if (!apiList?.length) throw new Error('无API配置');\n  const keyword = encodeURIComponent(info.name || info.songname || '');\n\n  const run = async api => {\n    const tag = api.api.split('?')[0].split('/').pop() || 'api';\n    if (api.quality && !api.quality[quality]) throw new Error(`${tag}:不支持${quality}`);\n    try {\n      const params = buildParams(api, info, quality, keyword);\n      return await (api.raw ? runRaw(api, params) : runStandard(api, params));\n    } catch (e) {\n      throw new Error(`${tag}:${e.message}`);\n    }\n  };\n\n  if (RACE_APIS) {\n    try { return await Promise.any(apiList.map(run)); }\n    catch (agg) { throw new Error(`所有API均失败(${quality}) [${(agg.errors || [agg]).map(e => e.message || String(e)).join(' | ')}]`); }\n  }\n\n  const fails = [];\n  for (const api of apiList) {\n    try { return await run(api); } catch (e) { fails.push(e.message || String(e)); }\n  }\n  throw new Error(`所有API均失败(${quality}) [${fails.join(' | ')}]`);\n};\n\nconst inflight = Object.create(null);\n\nconst apis = sourceKeys.reduce((acc, s) => {\n  acc[s] = {\n    async musicUrl(info, quality) {\n      if (!info) throw new Error('缺少musicInfo');\n      const identity = getSongId(info, idFieldsBySource[s]) || [info.name, info.singer || info.artist].filter(Boolean).join('-');\n      const key = `${s}_${identity || `anon${Math.random().toString(36).slice(2)}`}_${quality}`;\n      const cached = getCache(key);\n      if (cached) return cached;\n      if (inflight[key]) return inflight[key];\n\n      const run = (async () => {\n        const fails = [];\n        for (const q of FALLBACK[quality] || [quality]) {\n          if (!qualitys[s].hasOwnProperty(q)) continue;\n          try {\n            const result = await tryApi(s, info, q);\n            if (result) { setCache(key, result); return result; }\n          } catch (e) { fails.push(e.message || String(e)); }\n        }\n        throw new Error(fails.length ? fails.join(' || ') : '所有音质均失败');\n      })();\n\n      inflight[key] = run;\n      try { return await run; } finally { delete inflight[key]; }\n    }\n  };\n  return acc;\n}, {});\n\non(EVENT_NAMES.request, ({ source, action, info } = {}) => {\n  if (!apis[source] || action !== 'musicUrl') return Promise.reject('不支持');\n  if (!qualitys[source]?.[info?.type]) return Promise.reject(`不支持的音质: ${info?.type}`);\n  return apis[source].musicUrl(info.musicInfo, info.type).catch(e => Promise.reject(e.message));\n});\n\nsend(EVENT_NAMES.inited, { openDevTools: false, sources });"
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


  // ===== member: molan (墨澜音乐源) =====
  ;(function () {
    var __lx = __mkLx("molan")
/*!
 * @name 墨澜聚合音源
 * @description 全平台支持flac，wy，qq，kw，kg支持母带
 * @version 2.3.0
 * @author 白姬9527(2449067834)
 * @homepage https://github.com/baiji6/molanyinyueyuan
 * @license MIT
 * @update 2026-08-16
 * @changelog
    1.修复wy音源
    2.新增QQ越权
 */


const { EVENT_NAMES, request, on, send, utils, env, version, currentScriptInfo } = __lx

// ==================== 解析头部注解 ====================

const currentScript = currentScriptInfo
  ? currentScriptInfo.rawScript
  : (typeof document !== 'undefined' ? document.currentScript?.textContent || '' : '')

const parseHeader = (str) => {
  const comment = /^\/\*!(?:.|\n)+?\*\//.exec(str)?.[0]
  if (!comment) return {}
  const result = {}
  const pairs = [
    { key: 'tx_cookie', regex: /\*\s*@tx_cookie\s+(.+)/ },
    { key: 'wy_cookie', regex: /\*\s*@wy_cookie\s+(.+)/ },
  ]
  for (const { key, regex } of pairs) {
    const match = regex.exec(comment)
    const val = match?.[1]?.trim()
    result[key] = (!val || val === 'null') ? '' : val
  }
  return result
}

const config = parseHeader(currentScript)
const TX_COOKIE = config.tx_cookie
const WY_COOKIE = config.wy_cookie
const HAS_TX_COOKIE = !!TX_COOKIE
const HAS_WY_COOKIE = !!WY_COOKIE

// ==================== 音质列表（参照ikun音源格式） ====================

const MUSIC_QUALITY = JSON.parse(HAS_TX_COOKIE && HAS_WY_COOKIE
  ? '{"tx":["128k","320k","flac","flac24bit","hires","atmos","atmos_plus","master"],"wy":["128k","320k","flac","flac24bit","hires","atmos","master"],"kw":["128k","192k","320k","flac","flac24bit"],"kg":["128k","320k","flac","hires","atmos","master"],"mg":["128k","320k","flac"]}'
  : HAS_TX_COOKIE
    ? '{"tx":["128k","320k","flac","flac24bit","hires","atmos","atmos_plus","master"],"wy":["128k","320k","flac"],"kw":["128k","192k","320k","flac","flac24bit"],"kg":["128k","320k","flac","hires","atmos","master"],"mg":["128k","320k","flac"]}'
    : HAS_WY_COOKIE
      ? '{"tx":["128k","320k","flac"],"wy":["128k","320k","flac","flac24bit","hires","atmos","master"],"kw":["128k","192k","320k","flac","flac24bit"],"kg":["128k","320k","flac","hires","atmos","master"],"mg":["128k","320k","flac"]}'
      : '{"tx":["128k","320k","flac"],"wy":["128k","320k","flac"],"kw":["128k","192k","320k","flac","flac24bit"],"kg":["128k","320k","flac","hires","atmos","master"],"mg":["128k","320k","flac"]}'
)

const MUSIC_SOURCE = Object.keys(MUSIC_QUALITY)

// ==================== 工具函数 ====================

const httpFetch = (url, options = { method: 'GET' }) => new Promise((resolve, reject) => {
  request(url, options, (err, resp) => {
    if (err) return reject(err)
    let body = resp.body
    if (typeof body === 'string') {
      const trimmed = body.trim()
      if (trimmed.startsWith('{') || trimmed.startsWith('[') || trimmed.startsWith('"')) {
        try { body = JSON.parse(trimmed) } catch (e) {}
      }
    }
    resolve({ body, statusCode: resp.statusCode, headers: resp.headers || {} })
  })
})

const md5 = (str) => utils.crypto.md5(str)

const randomGuid = () => {
  const hex = '0123456789abcdef'
  let guid = ''
  for (let i = 0; i < 32; i++) guid += hex[Math.floor(Math.random() * 16)]
  return guid
}

const aesEncrypt = (data, key, iv, mode) => {
  if (!version) mode = mode.split('-').pop()
  return utils.crypto.aesEncrypt(data, mode, key, iv)
}

const buf2hex = (buffer) => {
  return version
    ? utils.buffer.bufToString(buffer, 'hex')
    : [...new Uint8Array(buffer)].map(x => x.toString(16).padStart(2, '0')).join('')
}

const wyEapi = (url, object) => {
  const eapiKey = 'e82ckenh8dichen8'
  const text = typeof object === 'object' ? JSON.stringify(object) : object
  const digest = md5('nobody' + url + 'use' + text + 'md5forencrypt')
  const data = url + '-36cd479b6b5-' + text + '-36cd479b6b5-' + digest
  return { params: buf2hex(aesEncrypt(data, eapiKey, '', 'aes-128-ecb')).toUpperCase() }
}

const objToForm = (obj) => Object.keys(obj).map(k => encodeURIComponent(k) + '=' + encodeURIComponent(obj[k])).join('&')

const extractUrl = (obj, paths) => {
  for (const path of paths) {
    let val = obj
    for (const key of path) {
      if (val == null) { val = undefined; break }
      val = val[key]
    }
    if (Array.isArray(val)) val = val[0]
    if (typeof val === 'string' && (val.startsWith('http://') || val.startsWith('https://'))) return val
    if (typeof val === 'string' && val.startsWith('//')) return 'https:' + val
  }
  return ''
}

const cleanUrl = (url) => {
  if (!url) return ''
  const s = String(url).replace(/\\?u0026/gi, '&').replace(/\\&/g, '&').replace(/\$/g, '&')
  const idx = s.indexOf('?')
  return idx > 0 ? s.substring(0, idx) : s
}

// ==================== 通用音质转Level工具 ====================

const qualityToLevel = (quality) => {
  const map = {
    '128k': 'standard',
    '192k': 'standard',
    '320k': 'exhigh',
    'flac': 'lossless',
    'flac24bit': 'lossless',
    'hires': 'lossless',
    'atmos': 'lossless',
    'atmos_plus': 'lossless',
    'master': 'lossless',
  }
  return map[quality] || 'standard'
}

// ==================== SHA256 工具（用于 Hello World API 签名） ====================

const sha256 = (function() {
  var HEX_CHARS = '0123456789abcdef'.split('');
  function Sha256() {
    this.blocks = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
    this.h0 = 0x6a09e667;
    this.h1 = 0xbb67ae85;
    this.h2 = 0x3c6ef372;
    this.h3 = 0xa54ff53a;
    this.h4 = 0x510e527f;
    this.h5 = 0x9b05688c;
    this.h6 = 0x1f83d9ab;
    this.h7 = 0x5be0cd19;
    this.block = this.start = this.bytes = this.hBytes = 0;
    this.finalized = this.hashed = false;
    this.first = true;
  }
  Sha256.prototype.update = function(message) {
    if (this.finalized) return;
    var notString = typeof message !== 'string';
    var blocks = this.blocks;
    for (var i = 0; i < message.length; i++) {
      if (this.hashed) {
        this.hashed = false;
        blocks[0] = this.block;
        blocks[16] = blocks[1] = blocks[2] = blocks[3] = blocks[4] = blocks[5] = blocks[6] = blocks[7] = blocks[8] = blocks[9] = blocks[10] = blocks[11] = blocks[12] = blocks[13] = blocks[14] = blocks[15] = 0;
      }
      var code = notString ? message[i] : message.charCodeAt(i);
      blocks[this.start >> 2] |= code << (24 - (this.start % 4) * 8);
      this.start++;
      if (this.start === 64) {
        this.block = blocks[16];
        this.start = 0;
        this.hash();
        this.hashed = true;
      }
    }
    this.bytes += message.length;
    if (this.bytes > 4294967295) {
      this.hBytes += this.bytes / 4294967296 << 0;
      this.bytes = this.bytes % 4294967296;
    }
    return this;
  };
  Sha256.prototype.finalize = function() {
    if (this.finalized) return;
    this.finalized = true;
    var blocks = this.blocks;
    var i = this.start;
    blocks[16] = this.block;
    blocks[i >> 2] |= 0x80 << (24 - (i % 4) * 8);
    this.block = blocks[16];
    if (i >= 56) {
      if (!this.hashed) this.hash();
      blocks[0] = this.block;
      blocks[16] = blocks[1] = blocks[2] = blocks[3] = blocks[4] = blocks[5] = blocks[6] = blocks[7] = blocks[8] = blocks[9] = blocks[10] = blocks[11] = blocks[12] = blocks[13] = blocks[14] = blocks[15] = 0;
    }
    blocks[14] = this.hBytes << 3 | this.bytes >>> 29;
    blocks[15] = this.bytes << 3;
    this.hash();
  };
  Sha256.prototype.hash = function() {
    var K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    var a = this.h0, b = this.h1, c = this.h2, d = this.h3, e = this.h4, f = this.h5, g = this.h6, h = this.h7, blocks = this.blocks;
    for (var j = 0; j < 64; j++) {
      if (j >= 16) {
        var w0 = blocks[j - 15];
        var w1 = blocks[j - 2];
        var s0 = ((w0 >>> 7) | (w0 << 25)) ^ ((w0 >>> 18) | (w0 << 14)) ^ (w0 >>> 3);
        var s1 = ((w1 >>> 17) | (w1 << 15)) ^ ((w1 >>> 19) | (w1 << 13)) ^ (w1 >>> 10);
        blocks[j] = blocks[j - 16] + s0 + blocks[j - 7] + s1;
      }
      var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      var ch = (e & f) ^ ((~e) & g);
      var temp1 = h + S1 + ch + K[j] + (blocks[j] >>> 0);
      var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      var maj = (a & b) ^ (a & c) ^ (b & c);
      var temp2 = S0 + maj;
      h = g; g = f; f = e; e = (d + temp1) >>> 0; d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    this.h0 = (this.h0 + a) >>> 0;
    this.h1 = (this.h1 + b) >>> 0;
    this.h2 = (this.h2 + c) >>> 0;
    this.h3 = (this.h3 + d) >>> 0;
    this.h4 = (this.h4 + e) >>> 0;
    this.h5 = (this.h5 + f) >>> 0;
    this.h6 = (this.h6 + g) >>> 0;
    this.h7 = (this.h7 + h) >>> 0;
  };
  Sha256.prototype.hex = function() {
    this.finalize();
    var h0 = this.h0, h1 = this.h1, h2 = this.h2, h3 = this.h3, h4 = this.h4, h5 = this.h5, h6 = this.h6, h7 = this.h7;
    return HEX_CHARS[(h0 >> 28) & 0x0F] + HEX_CHARS[(h0 >> 24) & 0x0F] + HEX_CHARS[(h0 >> 20) & 0x0F] + HEX_CHARS[(h0 >> 16) & 0x0F] + HEX_CHARS[(h0 >> 12) & 0x0F] + HEX_CHARS[(h0 >> 8) & 0x0F] + HEX_CHARS[(h0 >> 4) & 0x0F] + HEX_CHARS[h0 & 0x0F] + HEX_CHARS[(h1 >> 28) & 0x0F] + HEX_CHARS[(h1 >> 24) & 0x0F] + HEX_CHARS[(h1 >> 20) & 0x0F] + HEX_CHARS[(h1 >> 16) & 0x0F] + HEX_CHARS[(h1 >> 12) & 0x0F] + HEX_CHARS[(h1 >> 8) & 0x0F] + HEX_CHARS[(h1 >> 4) & 0x0F] + HEX_CHARS[h1 & 0x0F] + HEX_CHARS[(h2 >> 28) & 0x0F] + HEX_CHARS[(h2 >> 24) & 0x0F] + HEX_CHARS[(h2 >> 20) & 0x0F] + HEX_CHARS[(h2 >> 16) & 0x0F] + HEX_CHARS[(h2 >> 12) & 0x0F] + HEX_CHARS[(h2 >> 8) & 0x0F] + HEX_CHARS[(h2 >> 4) & 0x0F] + HEX_CHARS[h2 & 0x0F] + HEX_CHARS[(h3 >> 28) & 0x0F] + HEX_CHARS[(h3 >> 24) & 0x0F] + HEX_CHARS[(h3 >> 20) & 0x0F] + HEX_CHARS[(h3 >> 16) & 0x0F] + HEX_CHARS[(h3 >> 12) & 0x0F] + HEX_CHARS[(h3 >> 8) & 0x0F] + HEX_CHARS[(h3 >> 4) & 0x0F] + HEX_CHARS[h3 & 0x0F] + HEX_CHARS[(h4 >> 28) & 0x0F] + HEX_CHARS[(h4 >> 24) & 0x0F] + HEX_CHARS[(h4 >> 20) & 0x0F] + HEX_CHARS[(h4 >> 16) & 0x0F] + HEX_CHARS[(h4 >> 12) & 0x0F] + HEX_CHARS[(h4 >> 8) & 0x0F] + HEX_CHARS[(h4 >> 4) & 0x0F] + HEX_CHARS[h4 & 0x0F] + HEX_CHARS[(h5 >> 28) & 0x0F] + HEX_CHARS[(h5 >> 24) & 0x0F] + HEX_CHARS[(h5 >> 20) & 0x0F] + HEX_CHARS[(h5 >> 16) & 0x0F] + HEX_CHARS[(h5 >> 12) & 0x0F] + HEX_CHARS[(h5 >> 8) & 0x0F] + HEX_CHARS[(h5 >> 4) & 0x0F] + HEX_CHARS[h5 & 0x0F] + HEX_CHARS[(h6 >> 28) & 0x0F] + HEX_CHARS[(h6 >> 24) & 0x0F] + HEX_CHARS[(h6 >> 20) & 0x0F] + HEX_CHARS[(h6 >> 16) & 0x0F] + HEX_CHARS[(h6 >> 12) & 0x0F] + HEX_CHARS[(h6 >> 8) & 0x0F] + HEX_CHARS[(h6 >> 4) & 0x0F] + HEX_CHARS[h6 & 0x0F] + HEX_CHARS[(h7 >> 28) & 0x0F] + HEX_CHARS[(h7 >> 24) & 0x0F] + HEX_CHARS[(h7 >> 20) & 0x0F] + HEX_CHARS[(h7 >> 16) & 0x0F] + HEX_CHARS[(h7 >> 12) & 0x0F] + HEX_CHARS[(h7 >> 8) & 0x0F] + HEX_CHARS[(h7 >> 4) & 0x0F] + HEX_CHARS[h7 & 0x0F];
  };
  return function(message) {
    return new Sha256().update(message).hex();
  };
})();

const HELLO_WORLD_API_KEY = 'lxmusic';
const HELLO_WORLD_SECRET_KEY = 'JaJ?a7Nwk_Fgj?2o:znAkst';
const HELLO_WORLD_SCRIPT_MD5 = '1888f9865338afe6d5534b35171c61a4';
const HELLO_WORLD_API_URL = 'https://88.lxmusic.xn--fiqs8s';

const helloWorldSign = (requestPath) => sha256(requestPath + HELLO_WORLD_SCRIPT_MD5 + HELLO_WORLD_SECRET_KEY);

const HYW_API_BASE = 'http://103.79.184.97';
const HYW_CARD_KEY = 'MOLAN-BAIJI';

// ==================== QQ 音乐音质文件映射 ====================

const TX_FILE_CONFIG = {
  '128k': { s: 'M500', e: '.mp3', br: '128k' },
  '320k': { s: 'M800', e: '.mp3', br: '320k' },
  flac: { s: 'F000', e: '.flac', br: 'flac' },
  flac24bit: { s: 'AI00', e: '.flac', br: 'flac24bit' },
  hires: { s: 'AI00', e: '.flac', br: 'hires' },
  atmos: { s: 'AI00', e: '.flac', br: 'atmos' },
  atmos_plus: { s: 'AI00', e: '.flac', br: 'atmos' },
  master: { s: 'AI00', e: '.flac', br: 'master' },
}

// ==================== 网易云音质映射 ====================

const WY_LEVEL_MAP = {
  '128k': 'standard',
  '320k': 'exhigh',
  flac: 'lossless',
  flac24bit: 'hires',
  hires: 'hires',
  atmos: 'sky',
  master: 'jymaster',
}

const WY_BR_MAP = {
  '128k': 128000,
  '320k': 320000,
  flac: 999000,
  flac24bit: 999000,
  hires: 999001,
  atmos: 999002,
  master: 999003,
}

// ==================== 酷我音质Level映射（笒鬼鬼等专用） ====================

const KW_LEVEL_MAP = {
  '128k': '128k',
  '192k': '128k',
  '320k': '320k',
  flac: 'lossless',
  flac24bit: 'lossless',
}

// ==================== 酷狗音质Level映射（长青SVIP音源二改版专用） ====================

const KG_LEVEL_MAP = {
  '128k': 'standard',
  '192k': 'standard',
  '320k': 'exhigh',
  flac: 'lossless',
  flac24bit: 'hires',
  hires: 'hires',
  atmos: 'atmos',
  atmos_plus: 'atmos',
  master: 'clear',
}

// ==================== 酷我流媒体音质Level映射（175.27.166.236:8928 专用） ====================

const KW_STREAM_LEVEL_MAP = {
  '128k': '128k',
  '192k': '128k',
  '320k': '320k',
  flac: 'flac',
  flac24bit: 'flac',
  hires: 'hires',
  atmos: 'atmos',
  atmos_plus: 'atmos_plus',
  master: 'master',
}

// ==================== Fish API 签名工具 ====================

const FISH_DOMAIN = 'music.gdstudio.xyz'
const FISH_VERSION = '20260510'

const fishSign = async (secret) => {
  const timeRes = await httpFetch('https://' + FISH_DOMAIN + '/time', { method: 'GET', timeout: 10000 })
  const timeStr = String(Number(timeRes.body) || Date.now()).slice(0, 9)
  const signInput = FISH_DOMAIN + '|' + FISH_VERSION + '|' + timeStr + '|' + secret
  return md5(signInput).slice(-8).toUpperCase()
}

const fishPost = async (params, secret) => {
  const sign = await fishSign(secret)
  params.s = sign
  const body = objToForm(params)
  const res = await httpFetch('https://' + FISH_DOMAIN + '/api.php', {
    method: 'POST',
    timeout: 15000,
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      Origin: 'https://' + FISH_DOMAIN,
      Referer: 'https://' + FISH_DOMAIN + '/',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: body,
  })
  return res.body
}

// ==================== 新增后端函数（取自星澜聚合音源 v3.1.1.1） ====================

// -------- QQ越权（3重策略） --------
const getQQExploit = async (songId, quality, musicInfo) => {
  const songmid = songId || musicInfo?.songmid || musicInfo?.id
  if (!songmid) throw new Error('QQ越权: 缺少 songmid')
  const mediaMid = musicInfo?.mediaMid || musicInfo?.strMediaMid || musicInfo?.media_mid || ''
  const prefixMap = { '128k':'M500','192k':'M800','320k':'M800','flac':'F000','flac24bit':'RS01','hires':'RS01','atmos':'atmosphere','atmos_plus':'atmosphere','master':'AIM00' }
  const prefix = prefixMap[quality] || 'M800'
  const extMap = { 'M500':'mp3','M800':'mp3','F000':'flac','RS01':'flac','AIM00':'mflac','atmosphere':'flac' }
  const ext = extMap[prefix] || 'mp3'
  const midForFile = mediaMid || songmid
  const qqKey = '1984LZXvCR'
  const qqUin = '1234567890'
  const pgv_pvid = Math.floor(Math.random() * 10000000000).toString()
  const qqCookie = `qm_keyst=${qqKey}; uin=o${qqUin}; pgv_pvid=${pgv_pvid}; qqmusic_key=${qqKey}; qqmusic_uin=o${qqUin}; psrf_qqaccess_token=${qqKey}; ts_uid=${pgv_pvid}; psi=${pgv_pvid}`

  // 策略A: ut.y.qq.com GetEVkey
  const filename = `${prefix}${midForFile}.${ext}`
  const bodyA = {
    comm: { ct: 19, cv: 0, guid: pgv_pvid, tmeAppID: 'qqmusic', qq: qqUin },
    hot: { method: 'CgiGetHotVkey', module: 'music.vkey.GetEVkey', param: { filename: [filename], songmid: [songmid] } },
    ekey: { method: 'GetEkey', module: 'music.vkey.GetEVkey', param: { finfo: [{ filename, mid: midForFile || '0' }] } }
  }
  try {
    const resp = await httpFetch('https://ut.y.qq.com/cgi-bin/musicu.fcg', {
      method: 'POST', timeout: 8000,
      headers: { 'Content-Type': 'application/json', 'Referer': 'https://y.qq.com/', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', 'Cookie': qqCookie },
      body: JSON.stringify(bodyA)
    })
    const d = resp.body
    if (d?.hot?.data?.urls?.[0]?.purl) {
      return 'https://dl.stream.qqmusic.qq.com/' + d.hot.data.urls[0].purl
    }
  } catch (e) {}

  // 策略B: u.y.qq.com platform=23
  const variants = [
    { name: '双songmid', filename: `${prefix}${songmid}${songmid}.${ext}`, uin: qqUin, loginflag: 1 },
    { name: '单songmid', filename: `${prefix}${songmid}.${ext}`, uin: qqUin, loginflag: 1 },
    { name: '双空uin', filename: `${prefix}${songmid}${songmid}.${ext}`, uin: '', loginflag: 1 },
    { name: '单空uin', filename: `${prefix}${songmid}.${ext}`, uin: '', loginflag: 1 }
  ]
  for (const v of variants) {
    try {
      const param = { filename: [v.filename], songmid: [songmid], songtype: [0], uin: v.uin, loginflag: v.loginflag, platform: '23', firstlogin: 1, newver: 1, nohash: 0, cms: 0 }
      const apiData = JSON.stringify({
        comm: { uin: v.uin ? parseInt(v.uin) : 0, format: 'json', ct: 23, cv: 0, ...(v.uin ? { qq: v.uin } : {}) },
        req_0: { module: 'vkey.GetVkeyServer', method: 'CgiGetVkey', param }
      })
      const url = `https://u.y.qq.com/cgi-bin/musicu.fcg?format=json&data=${encodeURIComponent(apiData)}`
      const resp = await httpFetch(url, {
        method: 'GET', timeout: 8000,
        headers: { 'Referer': 'https://y.qq.com/', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', 'Cookie': qqCookie }
      })
      const d = resp.body
      if (d?.code === 0 && d?.req_0?.data?.midurlinfo?.[0]?.purl) {
        const sip = d.req_0.data.sip?.[0] || 'https://dl.stream.qqmusic.qq.com/'
        return sip + d.req_0.data.midurlinfo[0].purl
      }
    } catch (e) {}
  }

  // 策略C: ut+key 增强
  try {
    const bodyC = {
      comm: { ct: 19, cv: 0, guid: pgv_pvid, tmeAppID: 'qqmusic', qq: qqUin },
      hot: { method: 'CgiGetHotVkey', module: 'music.vkey.GetEVkey', param: { filename: [filename], songmid: [songmid] } }
    }
    const resp = await httpFetch('https://ut.y.qq.com/cgi-bin/musicu.fcg', {
      method: 'POST', timeout: 8000,
      headers: { 'Content-Type': 'application/json', 'Referer': 'https://y.qq.com/', 'User-Agent': 'Mozilla/5.0 QQMusic/2201', 'Cookie': qqCookie },
      body: JSON.stringify(bodyC)
    })
    const d = resp.body
    if (d?.hot?.data?.urls?.[0]?.purl) {
      return 'https://dl.stream.qqmusic.qq.com/' + d.hot.data.urls[0].purl
    }
  } catch (e) {}

  throw new Error('QQ越权全部失败')
}

// -------- ygking QQ（全音质） --------
const getYgkingTx = async (songId, quality, musicInfo) => {
  const mid = musicInfo?.songmid || musicInfo?.strMediaMid || musicInfo?.mediaMid || songId
  if (!mid) throw new Error('ygking: 缺少 mid')
  const qMap = { '128k':'128','192k':'320','320k':'320','flac':'flac','flac24bit':'hires','hires':'hires','master':'master','atmos':'master','atmos_plus':'master' }
  const q = qMap[quality] || '320'
  const url = `https://api.ygking.cn/api/song/url?mid=${encodeURIComponent(mid)}&quality=${q}`
  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })
  const d = resp.body
  if (d?.code === 0 && d?.data?.[mid]) {
    return d.data[mid]
  }
  throw new Error('ygking 失败')
}

// -------- 残像 WY（母带） --------
const getCanxiang = async (songId, quality, musicInfo) => {
  const id = musicInfo?.songId || musicInfo?.id || songId
  const name = musicInfo?.songName || musicInfo?.name || ''
  const singer = musicInfo?.singer || ''
  const qMap = { '128k':'128k','192k':'320k','320k':'320k','flac':'flac','flac24bit':'hires','hires':'hires','master':'jymaster','atmos':'jymaster','atmos_plus':'jymaster' }
  const type = qMap[quality] || '320k'
  const token = 'canxiang_token_2026'
  let params = { token, type }
  if (id) params.id = String(id)
  else if (name) { params.msg = name + (singer ? ' ' + singer : ''); params.n = 1 }
  else throw new Error('残像: 缺少 id 或歌名')
  const query = Object.keys(params).map(k => k + '=' + encodeURIComponent(params[k])).join('&')
  const url = `https://api.canxiang.cn/api/wyymusic?${query}`
  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })
  const d = resp.body
  if (d?.code === 200 && d?.data?.url) {
    return d.data.url
  }
  throw new Error('残像 失败')
}

// -------- 星海聚合（通用） --------
const getXinghai = async (platform, songId, quality, musicInfo) => {
  const sourceMap = { kw: 'kw', kg: 'kg', mg: 'migu' }
  const source = sourceMap[platform]
  if (!source) throw new Error('星海聚合: 不支持平台 ' + platform)
  const id = platform === 'kg' ? (musicInfo?.hash || songId) : (musicInfo?.songmid || musicInfo?.rid || songId)
  if (!id) throw new Error('星海聚合: 缺少 id')
  const name = musicInfo?.name || musicInfo?.songName || ''
  const singer = musicInfo?.singer || ''
  const qMap = { '128k':'128kmp3','192k':'320kmp3','320k':'320kmp3','flac':'flac','flac24bit':'hires','hires':'hires','master':'flac','atmos':'flac','atmos_plus':'flac' }
  const qualityParam = qMap[quality] || '320kmp3'
  const url = `https://api.xinghai.com/lx/api/?source=${source}&name=${encodeURIComponent(name + ' ' + singer)}&songmid=${encodeURIComponent(id)}&quality=${qualityParam}`
  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })
  const d = resp.body
  if (d?.code === 200 && d?.url) return d.url
  throw new Error('星海聚合 失败')
}
const getXinghaiKw = (songId, quality, musicInfo) => getXinghai('kw', songId, quality, musicInfo)
const getXinghaiKg = (songId, quality, musicInfo) => getXinghai('kg', songId, quality, musicInfo)
const getXinghaiMg = (songId, quality, musicInfo) => getXinghai('mg', songId, quality, musicInfo)

// -------- yunmge 酷我 --------
const getYunmgeKw = async (songId, quality, musicInfo) => {
  const id = musicInfo?.rid || musicInfo?.songmid || songId
  if (!id) throw new Error('yunmge: 缺少 id')
  const brMap = { '128k':128, '192k':192, '320k':320, 'flac':2000, 'flac24bit':2000, 'hires':4000, 'master':4000 }
  const wantBr = brMap[quality] || 320
  const url = `https://api.yunmge.com/kuwo?key=yunmge_key&token=yunmge_token&id=${encodeURIComponent(id)}`
  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })
  const d = resp.body
  if (d?.code === 200 && d?.data?.all_bitrates) {
    const list = d.data.all_bitrates
    const brOrder = [4000, 2000, 320, 192, 128]
    for (const br of brOrder) {
      if (br < wantBr) continue
      const item = list.find(b => b.bitrate === br || String(b.bitrate) === String(br))
      if (item && item.play_url) return item.play_url
    }
    const fallback = list.find(b => b.play_url)
    if (fallback) return fallback.play_url
  }
  throw new Error('yunmge 失败')
}

// -------- 念心酷狗 --------
const getNianxinKg = async (songId, quality, musicInfo) => {
  const hash = musicInfo?.hash || musicInfo?.songmid || songId
  if (!hash) throw new Error('念心: 缺少 hash')
  const levelMap = { '128k':'128kmp3','192k':'320kmp3','320k':'320kmp3','flac':'2000kflac','flac24bit':'4000kflac','hires':'hires','master':'4000kflac','atmos':'4000kflac','atmos_plus':'4000kflac' }
  const level = levelMap[quality] || '320kmp3'
  const url = `https://mcp.nianxinxz.com/kgqq/kg.php?id=${encodeURIComponent(hash)}&level=${level}&type=mp3`
  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })
  const d = resp.body
  if (d?.code === 200 && d?.url) return d.url
  if (typeof d === 'string' && d.startsWith('http')) return d
  throw new Error('念心 失败')
}

// ==================== QQ音乐 后端接口列表（按优先级排列） ====================

const TX_BACKENDS = [

  // === 后端1: QQ官方接口（带Cookie可解锁VIP） ===
  {
    name: 'QQ官方',
    fetch: async (songmid, quality) => {
      const fileInfo = TX_FILE_CONFIG[quality]
      if (!fileInfo) throw new Error('不支持的音质')
      const guid = randomGuid()
      const file = fileInfo.s + songmid + fileInfo.e
      const reqData = {
        req_0: {
          module: 'vkey.GetVkeyServer',
          method: 'CgiGetVkey',
          param: { filename: [file], guid, songmid: [songmid], songtype: [0], uin: '0', loginflag: HAS_TX_COOKIE ? 1 : 0, platform: '20' },
        },
        loginUin: '0',
        comm: { uin: '0', format: 'json', ct: 24, cv: 0 },
      }
      const headers = { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0', Referer: 'https://y.qq.com/' }
      if (HAS_TX_COOKIE) headers.Cookie = TX_COOKIE
      const res = await httpFetch('https://u.y.qq.com/cgi-bin/musicu.fcg', { method: 'POST', headers, body: JSON.stringify(reqData) })
      const d = res.body
      if (d && d.req_0 && d.req_0.data && d.req_0.data.midurlinfo && d.req_0.data.midurlinfo[0] && d.req_0.data.midurlinfo[0].purl) {
        const sip = d.req_0.data.sip || ['https://isure.stream.qqmusic.qq.com/']
        return sip[Math.floor(Math.random() * sip.length)] + d.req_0.data.midurlinfo[0].purl
      }
      throw new Error('QQ官方: 无数据')
    },
  },

  // === 后端2: 星海音乐源主后端（yy.zddyr.top） ===
  {
    name: '星海主后端',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://yy.zddyr.top/lx/api/?source=qq&songmid=' + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海主后端: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端3: 星海音乐源备用后端（zrcdy） ===
  {
    name: '星海备后端',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://zrcdy.dpdns.org/lx/api/api.php?source=qq&songmid=' + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海备后端: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端4: 溯音API（oiapi.net） ===
  {
    name: '溯音QQ',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': '7', '320k': '5', flac: '4', flac24bit: '1', hires: '1', atmos: '1', master: '1' }
      const br = brMap[quality] || '7'
      const res = await httpFetch('https://oiapi.net/api/QQ_Music?key=oiapi-ef6133b7-ac2f-dc7d-878c-d3e207a82575&type=json&br=' + br + '&n=1&mid=' + songmid, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['data', 'music'], ['data', 'url'], ['url']])
      if (url) return url
      throw new Error('溯音QQ: 无数据')
    },
  },

  // === 后端5: xcvts API（fish源主用） ===
  {
    name: 'xcvts',
    fetch: async (songmid, quality) => {
      const apiKeys = ['78993344b9bf1105655599009cdba3d2', 'ce778eb0d1858edfb4b2071a115f1edf']
      const qualityMap = { '128k': 'standard', '320k': 'exhigh', flac: 'lossless', flac24bit: 'hires' }
      const q = qualityMap[quality] || 'standard'
      const errors = []
      for (const key of apiKeys) {
        try {
          const res = await httpFetch('https://api.xcvts.cn/api/music/qq?apiKey=' + key + '&mid=' + songmid + '&type=' + q, {
            method: 'GET', timeout: 10000,
            headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
          })
          const d = res.body
          const url = extractUrl(d, [['data', 'music'], ['data', 'url'], ['url']])
          if (url) return url
        } catch (e) { errors.push(e.message) }
      }
      throw new Error('xcvts: ' + errors.join(' | '))
    },
  },

  // === 后端6: vkeys API ===
  {
    name: 'vkeys',
    fetch: async (songmid, quality) => {
      const qualityMap = { '128k': '8', '320k': '9', flac: '10', flac24bit: '16', hires: '14', atmos: '13', atmos_plus: '12', master: '11' }
      const q = qualityMap[quality]
      if (!q) throw new Error('vkeys 不支持的音质')
      const res = await httpFetch('https://api.vkeys.cn/v2/music/tencent/geturl?mid=' + songmid + '&quality=' + q, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.data && d.data.url) return d.data.url
      if (d && d.url) return d.url
      throw new Error('vkeys: 无数据')
    },
  },

  // === 后端7: vkeys 旧版API ===
  {
    name: 'vkeys旧版',
    fetch: async (songmid, quality) => {
      const qualityMap = { '128k': '8', '320k': '9', flac: '10', flac24bit: '16', hires: '14', atmos: '13', atmos_plus: '12', master: '11' }
      const q = qualityMap[quality]
      if (!q) throw new Error('vkeys旧版 不支持的音质')
      const res = await httpFetch('https://api.vkeys.cn/music/tencent/song/link?mid=' + songmid + '&quality=' + q, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['data', 'url'], ['url']])
      if (url) return url
      throw new Error('vkeys旧版: 无数据')
    },
  },

  // === 后端8: 柳云API（liuyunidc） ===
  {
    name: '柳云API',
    fetch: async (songmid, quality) => {
      const qualityMap = { '128k': '128k', '320k': '320k', flac: 'flac', flac24bit: 'master', hires: 'atmos', atmos: 'atmos', atmos_plus: 'atmos', master: 'master' }
      const q = qualityMap[quality] || '128k'
      // 先获取card密钥
      let card = ''
      try {
        const cardRes = await httpFetch('https://github.com/CharlesPikachu/musicdl/releases/download/keys/baimusic.txt', { method: 'GET', timeout: 5000 })
        card = String(cardRes.body || '').trim()
      } catch (e) {}
      const res = await httpFetch('https://api.liuyunidc.cn/baimusic/musicurl.php?source=tx&musicId=' + songmid + '&quality=' + q + (card ? '&card=' + encodeURIComponent(card) : ''), {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', Referer: 'http://api.liuyunidc.cn/baimusic/' },
      })
      const d = res.body
      const url = extractUrl(d, [['url'], ['data', 'url']])
      if (url) return url
      throw new Error('柳云API: 无数据')
    },
  },

  // === 后端9: 317ak API ===
  {
    name: '317ak',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': '5', '320k': '6', flac: '8', flac24bit: '7', hires: '9', atmos: '10', atmos_plus: '10', master: '10' }
      const br = brMap[quality] || '5'
      const res = await httpFetch('https://api.317ak.cn/api/yinyue/qqyinyue?ckey=ZK76QJCIH5PPICJOOXUH&i=' + songmid + '&br=' + br + '&type=json&lrc=1', {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['url'], ['data', 'url']])
      if (url) return url
      throw new Error('317ak: 无数据')
    },
  },

  // === 后端10: nki.pw API（flac用） ===
  {
    name: 'nki',
    fetch: async (songmid, quality) => {
      if (quality !== 'flac') throw new Error('nki仅支持flac')
      const apiKeys = ['28fece925439b052792a97989c870ced3803a71c6b534f71e5a5338b2d31ef8', 'c4c4f5fc36bad4cacb98839e14fea40277b35ea2eb1babdad7bbde128400f3b1']
      const errors = []
      for (const key of apiKeys) {
        try {
          const res = await httpFetch('https://api.nki.pw/API/music_open_api.php?mid=' + songmid + '&apikey=' + key, {
            method: 'GET', timeout: 10000,
            headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
          })
          const d = res.body
          const url = extractUrl(d, [['song_play_url_sq'], ['song_play_url_pq'], ['song_play_url_hq'], ['song_play_url'], ['song_play_url_standard']])
          if (url) return url
        } catch (e) { errors.push(e.message) }
      }
      throw new Error('nki: ' + errors.join(' | '))
    },
  },

  // === 后端11: tang.api.s01s.cn（flac用） ===
  {
    name: 'tang',
    fetch: async (songmid, quality) => {
      if (quality !== 'flac') throw new Error('tang仅支持flac')
      const res = await httpFetch('https://tang.api.s01s.cn/music_open_api.php?mid=' + songmid, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['song_play_url_sq'], ['song_play_url_pq'], ['song_play_url_hq'], ['song_play_url'], ['song_play_url_standard']])
      if (url) return url
      throw new Error('tang: 无数据')
    },
  },

  // === 后端12: 玉宁熙API ===
  {
    name: '玉宁熙',
    fetch: async (songmid, quality) => {
      const qualityMap = { '128k': '标准', '320k': 'HQ', flac: 'SQ', flac24bit: '母带', hires: '母带', atmos: '母带', master: '母带' }
      const q = qualityMap[quality] || '标准'
      const res = await httpFetch('https://api-v2.yuafeng.cn/API/qqmusic.php?type=' + encodeURIComponent(q) + '&mid=' + songmid + '&apikey=3ff23523e47465224a3f48579acf41f241540ce04b6cc0b94164f37a5b6299d5', {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.data && d.data.music) return d.data.music
      throw new Error('玉宁熙: 无数据')
    },
  },

  // === 后端13: 收集の聚合接口（cyapi） ===
  {
    name: '收集聚合',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://cyapi.top/API/qq_music.php?apikey=1ffdf5733f5d538760e63d7e46ba17438d9f7b9dfc18c51be1109386fd74c3a1&type=json&mid=' + songmid, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.url) return d.url
      throw new Error('收集聚合: 无数据')
    },
  },

  // === 后端14: 88.lxmusic（独家音源v3/v4） ===
  {
    name: 'lxmusic88',
    fetch: async (songmid, quality) => {
      try {
        const res = await httpFetch('https://88.lxmusic.xn--fiqs8s/lxmusicv4/url/tx/' + songmid + '/' + quality, {
          method: 'GET', timeout: 8000,
          headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'x-request-key': 'lxmusic' },
        })
        const d = res.body
        if (d && (d.code === 0 || d.code === 200) && d.data) return d.data
        if (d && d.url) return d.url
      } catch (e) {}
      // 降级到v3
      const res = await httpFetch('https://88.lxmusic.xn--fiqs8s/lxmusicv3/url/tx/' + songmid + '/' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.data) return d.data
      throw new Error('lxmusic88: 无数据')
    },
  },

  // === 后端15: 长青SVIP 海棠直链 ===
  {
    name: '长青直链',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('http://175.27.166.236/kgqq1/qq.php?type=mp3&id=' + songmid + '&level=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d
      if (d && d.url) return d.url
      throw new Error('长青直链: 无数据')
    },
  },

  // === 后端16: nxinxz 念心直链 ===
  {
    name: '念心直链',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://music.nxinxz.com/kgqq/tx.php?id=' + songmid + '&level=' + quality + '&type=mp3', {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d
      if (d && d.url) return d.url
      throw new Error('念心直链: 无数据')
    },
  },

  // === 后端17: 妖狐API ===
  {
    name: '妖狐',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://api.yaohud.cn/api/music/qq_plus?id=' + songmid + '&level=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['url'], ['data', 'url']])
      if (url) return url
      throw new Error('妖狐: 无数据')
    },
  },

  // === 后端18: GD Studio API ===
  {
    name: 'GDStudio',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': '128', '320k': '320', flac: '740', flac24bit: '999', hires: '999' }
      const br = brMap[quality] || '128'
      const res = await httpFetch('https://music-api.gdstudio.xyz/api.php?types=url&source=qq&id=' + songmid + '&br=' + br, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.url) return d.url
      throw new Error('GDStudio: 无数据')
    },
  },

  // === 后端19: ChKsZ 聚合API ===
  {
    name: 'ChKsZ',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://api.chksz.top/api', {
        method: 'POST', timeout: 8000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ source: 'qq', songmid, quality }),
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('ChKsZ: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端20: Huibq API ===
  {
    name: 'Huibq',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://lxmusicapi.onrender.com/url/tx/' + songmid + '/' + quality, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Request-Key': 'share-v3' },
      })
      const d = res.body
      if (d && d.code === 0) {
        if (d.url) return d.url
        if (d.data && d.data.url) return d.data.url
      }
      throw new Error('Huibq: 无数据')
    },
  },

  // === 后端21: 聚合API（lerd.dpdns.org） ===
  {
    name: '聚合API',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://api.music.lerd.dpdns.org/tx', {
        method: 'POST', timeout: 10000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('聚合API: 无数据')
    },
  },

  // === 后端22: Fish API（gdstudio POST） ===
  {
    name: 'FishAPI',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': 128, '320k': 320, flac: 740, flac24bit: 999 }
      const br = brMap[quality]
      if (!br) throw new Error('FishAPI 不支持的音质')
      const result = await fishPost({ types: 'url', id: songmid, source: 'qq', br: br }, encodeURIComponent(songmid))
      const url = result && result.url ? cleanUrl(String(result.url)) : ''
      if (url.startsWith('http')) return url
      throw new Error('FishAPI: 无数据')
    },
  },

  // === 后端23: 汽水VIP API ===
  {
    name: '汽水VIP',
    fetch: async (songmid, quality) => {
      const levelMap = { '128k': 'standard', '320k': 'exhigh', flac: 'lossless', flac24bit: 'hires' }
      const level = levelMap[quality] || 'standard'
      const res = await httpFetch('https://api.vsaa.cn/api/music.qishui.vip?act=song&id=' + songmid + '&quality=' + level, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['data', 'data', 0, 'url'], ['data', 'data', 'url'], ['data', 'url'], ['url']])
      if (url) return url
      throw new Error('汽水VIP: 无数据')
    },
  },

  // === 后端24: HYWmusic API（白姬专用，103.79.184.97） ===
  {
    name: 'HYWmusic',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=tx&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },
      })
      const d = res.body
      if (d && d.code === 200) {
        if (d.url) return d.url
        if (d.data && d.data.url) return d.data.url
      }
      throw new Error('HYWmusic: 无数据')
    },
  },

  // === 后端xx: QQ越权（3重策略，取自星澜） ===
  { name: 'QQ越权', fetch: getQQExploit },

  // === 后端xx: ygking QQ（全音质，取自星澜） ===
  { name: 'ygking QQ', fetch: getYgkingTx },
]

// ==================== 网易云音乐 后端接口列表（按优先级排列） ====================

const WY_BACKENDS = [

  // === 前端1: ikun音源API（c.wwwweb.top，取自ikun音源v26） ===
  { name: 'ikun网易云', fetch: async (songmid, quality, musicInfo) => {
      const songId = musicInfo?.hash ?? songmid
      const res = await httpFetch('https://c.wwwweb.top/music/url', {
        method: 'POST', timeout: 10000,
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'lx-music-request/2.9.0',
          'X-Api-Key': '',
        },
        body: { source: 'wy', musicId: songId, quality: quality },
        follow_max: 5,
      })
      const d = res.body
      if (!d || isNaN(Number(d.code))) throw new Error('ikun网易云: 未知错误')
      if (d.code === 200 && d.url) return d.url
      if (d.code === 403) throw new Error('ikun网易云: 鉴权失败')
      if (d.code === 429) throw new Error('ikun网易云: 请求过速')
      throw new Error('ikun网易云: ' + (d.message || '获取URL失败'))
    },
  },

  // === 后端1: 网易云eapi官方接口（带Cookie可解锁VIP） ===
  {
    name: '网易云官方',
    fetch: async (songmid, quality) => {
      const level = WY_LEVEL_MAP[quality] || 'standard'
      const targetUrl = 'https://interface3.music.163.com/eapi/song/enhance/player/url/v1'
      const eapiUrl = '/api/song/enhance/player/url/v1'
      const payload = { ids: [Number(songmid)], level, encodeType: 'flac', immerseType: 'c51' }
      const encrypted = wyEapi(eapiUrl, payload)
      let cookieValue = 'os=pc; appver=; osver=; deviceId=pyncm!'
      if (HAS_WY_COOKIE) cookieValue = WY_COOKIE + '; ' + cookieValue
      const res = await httpFetch(targetUrl, {
        method: 'POST', timeout: 10000,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Safari/537.36 Chrome/91.0.4472.164 NeteaseMusicDesktop/2.10.2.200154',
          Referer: 'https://music.163.com/',
          Cookie: cookieValue,
        },
        form: encrypted,
      })
      const d = res.body
      if (d && d.data && d.data[0] && d.data[0].url && !d.data[0].freeTrialInfo) return d.data[0].url
      if (d && d.data && d.data[0] && d.data[0].freeTrialInfo) throw new Error('VIP歌曲仅试听（配置Cookie后可用完整版）')
      throw new Error('网易云官方: 无数据')
    },
  },

  // === 后端2: 星海音乐源VIP接口（ChKsZ） ===
  {
    name: 'ChKsZ-VIP',
    fetch: async (songmid, quality) => {
      const level = WY_LEVEL_MAP[quality] || 'standard'
      const res = await httpFetch('https://api.chksz.top/api/163_music?id=' + songmid + '&level=' + level, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', Referer: 'https://cp.chksz.top/' },
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('ChKsZ-VIP: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端3: 笒鬼鬼API（cenguigui） ===
  {
    name: '笒鬼鬼',
    fetch: async (songmid, quality) => {
      const level = WY_LEVEL_MAP[quality] || 'standard'
      const res = await httpFetch('https://api.cenguigui.cn/api/netease/music_v1.php?id=' + songmid + '&type=json&level=' + level, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.data && d.data.url) return d.data.url
      if (d && d.url) return d.url
      throw new Error('笒鬼鬼: 无数据')
    },
  },

  // === 后端4: 溯音API（oiapi） ===
  {
    name: '溯音163',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://oiapi.net/api/Music_163?id=' + songmid + '&type=json', {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.url) return d.url
      if (d && d.data && d.data[0] && d.data[0].url) return d.data[0].url
      if (d && d.data && d.data.url) return d.data.url
      throw new Error('溯音163: 无数据')
    },
  },

  // === 后端5: wyapi.toubiec.cn（洛雪音乐源用） ===
  {
    name: 'toubiec',
    fetch: async (songmid, quality) => {
      const level = WY_LEVEL_MAP[quality] || 'standard'
      const res = await httpFetch('https://wyapi.toubiec.cn/api/music/url', {
        method: 'POST', timeout: 10000,
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
          Origin: 'https://wyapi.toubiec.cn',
          Referer: 'https://wyapi.toubiec.cn/',
        },
        body: JSON.stringify({ id: songmid, level }),
      })
      const d = res.body
      if (d && d.data && d.data[0] && d.data[0].url) return d.data[0].url
      if (d && d.url) return d.url
      throw new Error('toubiec: 无数据')
    },
  },

  // === 后端6: GD Studio API ===
  {
    name: 'GDStudio',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': '128', '320k': '320', flac: '740', flac24bit: '999', hires: '999' }
      const br = brMap[quality] || '128'
      const res = await httpFetch('https://music-api.gdstudio.xyz/api.php?use_xbridge3=true&loader_name=forest&need_sec_link=1&sec_link_scene=im&theme=light&types=url&source=netease&id=' + songmid + '&br=' + br, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.url) return d.url
      throw new Error('GDStudio: 无数据')
    },
  },

  // === 后端7: 星海音乐源主后端（yy.zddyr.top） ===
  {
    name: '星海主后端',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://yy.zddyr.top/lx/api/?source=netease&songmid=' + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海主后端: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端8: 星海音乐源备用后端（zrcdy） ===
  {
    name: '星海备后端',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://zrcdy.dpdns.org/lx/api/api.php?source=netease&songmid=' + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海备后端: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端9: api.bugpk.com（多平台聚合音源） ===
  {
    name: 'bugpk',
    fetch: async (songmid, quality) => {
      const level = WY_LEVEL_MAP[quality] || 'standard'
      const res = await httpFetch('https://api.bugpk.com/api/163_music?type=json&ids=' + songmid + '&level=' + level, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['url'], ['data', 'url'], ['data', 0, 'url']])
      if (url) return url
      throw new Error('bugpk: 无数据')
    },
  },

  // === 后端10: nxinxz 念心直链 ===
  {
    name: '念心直链',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('http://music.nxinxz.com/wy.php?id=' + songmid + '&level=' + quality + '&type=mp3', {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d
      if (d && d.url) return d.url
      throw new Error('念心直链: 无数据')
    },
  },

  // === 后端11: 长青SVIP 直链 ===
  {
    name: '长青直链',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('http://175.27.166.236/wy1/wy.php?type=mp3&id=' + songmid + '&level=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d
      if (d && d.url) return d.url
      throw new Error('长青直链: 无数据')
    },
  },

  // === 后端12: 妖狐API ===
  {
    name: '妖狐',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://api.yaohud.cn/api/music/wyvip?id=' + songmid + '&level=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['url'], ['data', 'url']])
      if (url) return url
      throw new Error('妖狐: 无数据')
    },
  },

  // === 后端13: 88.lxmusic（独家音源v4） ===
  {
    name: 'lxmusic88',
    fetch: async (songmid, quality) => {
      const level = WY_LEVEL_MAP[quality] || 'standard'
      const res = await httpFetch('https://88.lxmusic.xn--fiqs8s/lxmusicv4/url/wy/' + songmid + '/' + level, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'x-request-key': 'lxmusic' },
      })
      const d = res.body
      if (d && (d.code === 0 || d.code === 200)) {
        if (d.data) return d.data
        if (d.url) return d.url
      }
      throw new Error('lxmusic88: 无数据')
    },
  },

  // === 后端14: Fish API（gdstudio POST） ===
  {
    name: 'FishAPI',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': 128, '320k': 320, flac: 740, flac24bit: 999 }
      const br = brMap[quality]
      if (!br) throw new Error('FishAPI 不支持的音质')
      const result = await fishPost({ types: 'url', id: songmid, source: 'netease', br: br }, encodeURIComponent(songmid))
      const url = result && result.url ? cleanUrl(String(result.url)) : ''
      if (url.startsWith('http')) return url
      throw new Error('FishAPI: 无数据')
    },
  },

  // === 后端15: Huibq API ===
  {
    name: 'Huibq',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://lxmusicapi.onrender.com/url/wy/' + songmid + '/' + quality, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Request-Key': 'share-v3' },
      })
      const d = res.body
      if (d && d.code === 0) {
        if (d.url) return d.url
        if (d.data && d.data.url) return d.data.url
      }
      throw new Error('Huibq: 无数据')
    },
  },

  // === 后端16: 聚合API（lerd.dpdns.org） ===
  {
    name: '聚合API',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://api.music.lerd.dpdns.org/wy', {
        method: 'POST', timeout: 10000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('聚合API: 无数据')
    },
  },

  // === 后端17: 汽水VIP API ===
  {
    name: '汽水VIP',
    fetch: async (songmid, quality) => {
      const levelMap = { '128k': 'standard', '320k': 'exhigh', flac: 'lossless', flac24bit: 'hires' }
      const level = levelMap[quality] || 'standard'
      const res = await httpFetch('https://api.vsaa.cn/api/music.qishui.vip?act=song&id=' + songmid + '&quality=' + level, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['data', 'data', 0, 'url'], ['data', 'data', 'url'], ['data', 'url'], ['url']])
      if (url) return url
      throw new Error('汽水VIP: 无数据')
    },
  },

  // === 后端18: HYWmusic API（白姬专用，103.79.184.97） ===
  {
    name: 'HYWmusic',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=wy&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },
      })
      const d = res.body
      if (d && d.code === 200) {
        if (d.url) return d.url
        if (d.data && d.data.url) return d.data.url
      }
      throw new Error('HYWmusic: 无数据')
    },
  },

  // === 后端xx: 残像 WY（母带支持，取自星澜） ===
  { name: '残像 WY', fetch: async (songmid, quality) => {
      const info = { songId: songmid, songName: '', singer: '' }
      return getCanxiang(songmid, quality, info)
    }
  },
]

// ==================== 酷我音乐(kw) 后端接口列表（按优先级排列） ====================

const KW_BACKENDS = [

  // === 后端1: 酷我流媒体直链（175.27.166.236:8928，返回二进制音频流，取自酷我流媒体音源） ===
  // 注：该服务器atmos/atmos_plus/master返回200，其他音质返回400，但URL本身即为可播放地址，无需验证
  {
    name: '酷我流媒体',
    fetch: async (songmid, quality, musicInfo) => {
      const level = KW_STREAM_LEVEL_MAP[quality] || 'master'
      const songIdTmp = musicInfo?.songmid || musicInfo?.id || musicInfo?.hash || musicInfo?.songId || musicInfo?.musicId || songmid
      if (!songIdTmp) throw new Error('酷我流媒体: 找不到歌曲ID')
      const songId = String(songIdTmp).trim()
      // 该URL返回二进制音频流，URL本身即为可播放地址，直接返回无需验证
      return 'http://175.27.166.236:8928/kwstream?id=' + encodeURIComponent(songId) + '&level=' + level + '&stream=1'
    },
  },

  // === 后端2: 星海音乐源主后端（yy.zddyr.top，带完整歌曲信息） ===
  {
    name: '星海主后端',
    fetch: async (songmid, quality, musicInfo) => {
      const name = musicInfo?.name || ''
      const singer = musicInfo?.singer || ''
      const interval = musicInfo?.interval || ''
      const albumName = musicInfo?.albumName || musicInfo?.album || ''
      const res = await httpFetch('https://yy.zddyr.top/lx/api/?source=kw&name=' + encodeURIComponent(name) + '&singer=' + encodeURIComponent(singer) + '&songmid=' + encodeURIComponent(songmid) + '&interval=' + encodeURIComponent(interval) + '&albumName=' + encodeURIComponent(albumName) + '&quality=' + quality, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海主后端: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端2: 星海音乐源备用后端（zrcdy，带完整歌曲信息） ===
  {
    name: '星海备后端',
    fetch: async (songmid, quality, musicInfo) => {
      const name = musicInfo?.name || ''
      const singer = musicInfo?.singer || ''
      const interval = musicInfo?.interval || ''
      const albumName = musicInfo?.albumName || musicInfo?.album || ''
      const res = await httpFetch('https://zrcdy.dpdns.org/lx/api/api.php?source=kw&name=' + encodeURIComponent(name) + '&singer=' + encodeURIComponent(singer) + '&songmid=' + encodeURIComponent(songmid) + '&interval=' + encodeURIComponent(interval) + '&albumName=' + encodeURIComponent(albumName) + '&quality=' + quality, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海备后端: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端3: 笒鬼鬼API（cenguigui） ===
  {
    name: '笒鬼鬼',
    fetch: async (songmid, quality) => {
      const level = KW_LEVEL_MAP[quality] || '128k'
      const res = await httpFetch('https://api.cenguigui.cn/api/kuwo/music_v1.php?id=' + songmid + '&type=song&format=json&level=' + level, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['data', 'url'], ['url']])
      if (url) return url
      throw new Error('笒鬼鬼: 无数据')
    },
  },

  // === 后端4: 聚合API（lerd.dpdns.org） ===
  {
    name: '聚合API',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://api.music.lerd.dpdns.org/kw', {
        method: 'POST', timeout: 10000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('聚合API: 无数据')
    },
  },

  // === 后端5: 妖狐API ===
  {
    name: '妖狐',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://api.yaohud.cn/api/music/kwvip?id=' + songmid + '&level=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['url'], ['data', 'url']])
      if (url) return url
      throw new Error('妖狐: 无数据')
    },
  },

  // === 后端6: 长青直链 ===
  {
    name: '长青直链',
    fetch: async (songmid, quality) => {
      const level = qualityToLevel(quality)
      const res = await httpFetch('http://175.27.166.236/kgqq1/kw.php?type=mp3&id=' + songmid + '&level=' + level, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d
      if (d && d.url) return d.url
      throw new Error('长青直链: 无数据')
    },
  },

  // === 后端7: 念心直链 ===
  {
    name: '念心直链',
    fetch: async (songmid, quality) => {
      const level = qualityToLevel(quality)
      const res = await httpFetch('https://music.nxinxz.com/kgqq/kw.php?id=' + songmid + '&level=' + level + '&type=mp3', {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d
      if (d && d.url) return d.url
      throw new Error('念心直链: 无数据')
    },
  },

  // === 后端8: 酷我官方接口（KuwoDES格式，surl=1） ===
  {
    name: '酷我官方',
    fetch: async (songmid, quality, musicInfo) => {
      const brMap = { '128k': '128kmp3', '192k': '128kmp3', '320k': '320kmp3', flac: '2000kflac', flac24bit: '4000kflac' }
      const br = brMap[quality]
      if (!br) throw new Error('酷我官方 不支持的音质')
      let rid = musicInfo?.rid || ''
      if (!rid && musicInfo?.musicrid) rid = String(musicInfo.musicrid).replace(/^MUSIC_/, '')
      if (!rid) rid = songmid
      // 使用KuwoDES格式，surl=1让服务器返回surl字段
      const res = await httpFetch('https://mobi.kuwo.cn/mobi.s?f=web&rid=' + rid + '&br=' + br + '&source=jiakong&type=convert_url_with_sign&surl=1', {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.114 Mobile Safari/537.36' },
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.surl) return d.data.surl
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('酷我官方: 无数据')
    },
  },

  // === 后端9: 酷我手机版（不同source标识） ===
  {
    name: '酷我手机版',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': '128kmp3', '192k': '128kmp3', '320k': '320kmp3', flac: '2000kflac', flac24bit: '4000kflac' }
      const br = brMap[quality]
      if (!br) throw new Error('酷我手机版 不支持的音质')
      const res = await httpFetch('https://nmobi.kuwo.cn/mobi.s?f=web&user=0&source=kwplayerhd_ar_4.3.0.8_tianbao_T1A_qirui.apk&type=convert_url_with_sign&rid=' + songmid + '&br=' + br, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36' },
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      if (d && d.code === 200 && d.data && d.data.surl) return d.data.surl
      throw new Error('酷我手机版: 无数据')
    },
  },

  // === 后端10: 酷我车机版（不同source标识） ===
  {
    name: '酷我车机版',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': '128kmp3', '192k': '128kmp3', '320k': '320kmp3', flac: '2000kflac', flac24bit: '4000kflac' }
      const br = brMap[quality]
      if (!br) throw new Error('酷我车机版 不支持的音质')
      const res = await httpFetch('https://mobi.kuwo.cn/mobi.s?f=web&user=0&source=kwplayercar_ar_6.0.0.9_B_jiakong_vh.apk&type=convert_url_with_sign&br=' + br + '&sig=0&rid=' + songmid, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36' },
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      if (d && d.code === 200 && d.data && d.data.surl) return d.data.surl
      throw new Error('酷我车机版: 无数据')
    },
  },

  // === 后端11: 聆澜API ===
  {
    name: '聆澜',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://source.shiqianjiang.cn/api/music/url?source=kw&songId=' + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      if (d && d.data && d.data.url) return d.data.url
      throw new Error('聆澜: 无数据')
    },
  },

  // === 后端12: HYWmusic API（白姬专用，103.79.184.97） ===
  {
    name: 'HYWmusic',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=kw&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },
      })
      const d = res.body
      if (d && d.code === 200) {
        if (d.url) return d.url
        if (d.data && d.data.url) return d.data.url
      }
      throw new Error('HYWmusic: 无数据')
    },
  },

  // === 后端13: 溯音酷我（oiapi.net，搜索式API，不依赖songmid） ===
  {
    name: '溯音酷我',
    fetch: async (songmid, quality, musicInfo) => {
      const brMap = { '128k': '7', '192k': '5', '320k': '5', flac: '1', flac24bit: '1' }
      const br = brMap[quality] || '7'
      const name = musicInfo?.name || ''
      const singer = musicInfo?.singer || ''
      const keyword = name + (singer ? ' ' + singer : '')
      if (!keyword) throw new Error('溯音酷我: 缺少歌曲名')
      const res = await httpFetch('https://oiapi.net/api/Kuwo?msg=' + encodeURIComponent(keyword) + '&n=1&br=' + br, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.data && d.data.url) return d.data.url
      if (d && d.url) return d.url
      throw new Error('溯音酷我: 无数据')
    },
  },

  // === 后端14: Hello World KW API（lxmusic.xn--fiqs8s，带SHA256签名） ===
  {
    name: 'HelloWorld',
    fetch: async (songmid, quality, musicInfo) => {
      const songId = musicInfo?.rid || musicInfo?.hash || musicInfo?.songmid || musicInfo?.id || songmid
      if (!songId) throw new Error('HelloWorld: 找不到歌曲ID')
      const requestPath = '/lxmusicv4/url/kw/' + songId + '/' + quality
      const sign = helloWorldSign(requestPath)
      const url = HELLO_WORLD_API_URL + requestPath + '?sign=' + sign
      const res = await httpFetch(url, {
        method: 'GET', timeout: 10000,
        headers: {
          'accept': 'application/json',
          'x-request-key': HELLO_WORLD_API_KEY,
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      })
      const d = res.body
      if (d && (d.code === 0 || d.code === 200)) {
        const musicUrl = d.data || d.url
        if (musicUrl) return musicUrl
      }
      throw new Error('HelloWorld: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端xx: yunmge酷我（多码率选择，取自星澜） ===
  { name: 'yunmge酷我', fetch: getYunmgeKw },

  // === 后端xx: 星海酷我（通用聚合，取自星澜） ===
  { name: '星海酷我', fetch: getXinghaiKw },
]

// ==================== 酷狗音乐(kg) 后端接口列表（按优先级排列） ====================

const KG_BACKENDS = [

  // === 后端1: 长青海棠主后端（musicserver.haitangw.cc，取自长青SVIP音源二改版主API） ===
  {
    name: '长青海棠',
    fetch: async (songmid, quality, musicInfo) => {
      const level = KG_LEVEL_MAP[quality] || 'standard'
      const hash = musicInfo?.hash || musicInfo?.songmid || songmid
      const res = await httpFetch('https://musicserver.haitangw.cc/v1/music/resolve-url', {
        method: 'POST', timeout: 10000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ source: 'kg', rid: hash, level: level }),
      })
      const d = res.body
      // 响应格式: {code: 0, data: {url: "..."}}
      if (d && d.code === 0 && d.data && d.data.url) return d.data.url
      throw new Error('长青海棠: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端2: 长青SVIP直链（取自Hei Music，直接构造URL，不发起HTTP请求） ===
  {
    name: '长青SVIP直链',
    fetch: async (songmid, quality, musicInfo) => {
      const level = KG_LEVEL_MAP[quality] || 'standard'
      const hash = musicInfo?.hash || musicInfo?.songmid || songmid
      // 直接构造URL，该URL本身即为有效直链
      const url = 'https://music.haitangw.cc/kgqq1/kg.php?type=mp3&id=' + hash + '&level=' + level
      const res = await httpFetch(url, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d
      if (d && d.url) return d.url
      throw new Error('长青SVIP直链: 无数据')
    },
  },

  // === 后端3: 长青直链（175.27.166.236，备用） ===
  {
    name: '长青直链',
    fetch: async (songmid, quality, musicInfo) => {
      const level = KG_LEVEL_MAP[quality] || 'standard'
      const hash = musicInfo?.hash || songmid
      const res = await httpFetch('http://175.27.166.236/kgqq1/kg.php?type=mp3&id=' + hash + '&level=' + level, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d
      if (d && d.url) return d.url
      throw new Error('长青直链: 无数据')
    },
  },

  // === 后端4: 长青POST（175.27.166.236 POST接口） ===
  {
    name: '长青POST',
    fetch: async (songmid, quality, musicInfo) => {
      const level = KG_LEVEL_MAP[quality] || 'standard'
      const hash = musicInfo?.hash || songmid
      const res = await httpFetch('http://175.27.166.236/kgqq1/kg.php', {
        method: 'POST', timeout: 10000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ source: 'kg', id: hash, level: level }),
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d
      if (d && d.url) return d.url
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('长青POST: 无数据')
    },
  },

  // === 后端5: 星海音乐源主后端（yy.zddyr.top） ===
  {
    name: '星海主后端',
    fetch: async (songmid, quality, musicInfo) => {
      const hash = musicInfo?.hash || (musicInfo?._types?.[quality]?.hash) || songmid
      const albumId = musicInfo?.albumId || ''
      const mainHash = hash
      const res = await httpFetch('https://yy.zddyr.top/lx/api/?source=kg&quality=' + quality + '&songmid=' + (musicInfo?.songmid || songmid) + '&albumId=' + albumId + '&mainHash=' + mainHash + '&hash=' + hash, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海主后端: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端6: 星海音乐源备用后端（zrcdy） ===
  {
    name: '星海备后端',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://zrcdy.dpdns.org/lx/api/api.php?source=kg&songmid=' + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海备后端: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端7: 聚合API（lerd.dpdns.org） ===
  {
    name: '聚合API',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://api.music.lerd.dpdns.org/kg', {
        method: 'POST', timeout: 10000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('聚合API: 无数据')
    },
  },

  // === 后端8: Hello World KG API（lxmusic.xn--fiqs8s，带SHA256签名） ===
  {
    name: 'HelloWorld',
    fetch: async (songmid, quality, musicInfo) => {
      const songId = musicInfo?.hash || musicInfo?.songmid || musicInfo?.id || songmid
      if (!songId) throw new Error('HelloWorld: 找不到歌曲ID')
      const requestPath = '/lxmusicv4/url/kg/' + songId + '/' + quality
      const sign = helloWorldSign(requestPath)
      const url = HELLO_WORLD_API_URL + requestPath + '?sign=' + sign
      const res = await httpFetch(url, {
        method: 'GET', timeout: 10000,
        headers: {
          'accept': 'application/json',
          'x-request-key': HELLO_WORLD_API_KEY,
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      })
      const d = res.body
      if (d && (d.code === 0 || d.code === 200)) {
        const musicUrl = d.data || d.url
        if (musicUrl) return musicUrl
      }
      throw new Error('HelloWorld: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端9: 妖狐API ===
  {
    name: '妖狐',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://api.yaohud.cn/api/music/kgvip?id=' + songmid + '&level=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['url'], ['data', 'url']])
      if (url) return url
      throw new Error('妖狐: 无数据')
    },
  },

  // === 后端10: 念心KG ===
  {
    name: '念心KG',
    fetch: async (songmid, quality) => {
      const level = KG_LEVEL_MAP[quality] || 'standard'
      const res = await httpFetch('https://music.nxinxz.com/kgqq/kg.php?id=' + songmid + '&level=' + level + '&type=mp3', {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d
      throw new Error('念心KG: 无数据')
    },
  },

  // === 后端11: ChKsZ 聚合API ===
  {
    name: 'ChKsZ',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://api.chksz.top/api', {
        method: 'POST', timeout: 8000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ source: 'kg', songmid, quality }),
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('ChKsZ: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端12: 海棠API（使用KG_LEVEL_MAP修正master音质） ===
  {
    name: '海棠API',
    fetch: async (songmid, quality, musicInfo) => {
      const level = KG_LEVEL_MAP[quality] || 'standard'
      const hash = musicInfo?.hash || (musicInfo?._types?.[quality]?.hash) || songmid
      const res = await httpFetch('https://musicapi.haitangw.net/kgqq/kg.php?type=json&id=' + hash + '&level=' + level, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['url'], ['data', 'url']])
      if (url) return url
      throw new Error('海棠API: 无数据')
    },
  },

  // === 后端13: 酷狗官方API（直接调用酷狗官方接口） ===
  {
    name: '酷狗官方',
    fetch: async (songmid, quality, musicInfo) => {
      const hash = musicInfo?.hash || songmid
      const albumId = musicInfo?.albumId || ''
      const res = await httpFetch('https://wwwapi.kugou.com/yy/index.php?r=play/getdata&hash=' + hash + '&platid=4&album_id=' + albumId + '&mid=00000000000000000000000000000000', {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://www.kugou.com/' },
      })
      const d = res.body
      if (d && d.status === 1 && d.data && d.data.play_backup_url) return d.data.play_backup_url
      if (d && d.status === 1 && d.data && d.data.play_url) return d.data.play_url
      throw new Error('酷狗官方: 无数据')
    },
  },

  // === 后端14: 聆澜API ===
  {
    name: '聆澜',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://source.shiqianjiang.cn/api/music/url?source=kg&songId=' + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      if (d && d.data && d.data.url) return d.data.url
      throw new Error('聆澜: 无数据')
    },
  },

  // === 后端15: HYWmusic API（白姬专用，103.79.184.97） ===
  {
    name: 'HYWmusic',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=kg&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },
      })
      const d = res.body
      if (d && d.code === 200) {
        if (d.url) return d.url
        if (d.data && d.data.url) return d.data.url
      }
      throw new Error('HYWmusic: 无数据')
    },
  },

  // === 后端16: GD Studio API ===
  {
    name: 'GDStudio',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': '128', '320k': '320', flac: '740', flac24bit: '999', hires: '999' }
      const br = brMap[quality] || '128'
      const res = await httpFetch('https://music-api.gdstudio.xyz/api.php?types=url&source=kg&id=' + songmid + '&br=' + br, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.url) return d.url
      throw new Error('GDStudio: 无数据')
    },
  },

  // === 后端xx: 星海酷狗（通用聚合，取自星澜） ===
  { name: '星海酷狗', fetch: getXinghaiKg },

  // === 后端xx: 念心酷狗（多码率，取自星澜） ===
  { name: '念心酷狗', fetch: getNianxinKg },
]

// ==================== 咪咕音乐(mg) 后端接口列表（按优先级排列） ====================

const MG_BACKENDS = [

  // === 后端1: 星海音乐源主后端（yy.zddyr.top） ===
  {
    name: '星海主后端',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://yy.zddyr.top/lx/api/?source=migu&songmid=' + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海主后端: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端2: 星海音乐源备用后端（zrcdy） ===
  {
    name: '星海备后端',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://zrcdy.dpdns.org/lx/api/api.php?source=migu&songmid=' + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海备后端: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端3: 聚合API（lerd.dpdns.org） ===
  {
    name: '聚合API',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://api.music.lerd.dpdns.org/mg', {
        method: 'POST', timeout: 10000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('聚合API: 无数据')
    },
  },

  // === 后端4: GD Studio API ===
  {
    name: 'GDStudio',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': '128', '320k': '320', flac: '1000' }
      const br = brMap[quality] || '128'
      const res = await httpFetch('https://music-api.gdstudio.xyz/api.php?types=url&source=migu&id=' + songmid + '&br=' + br, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.url) return d.url
      throw new Error('GDStudio: 无数据')
    },
  },

  // === 后端5: Migu直接源（Hei Music） ===
  {
    name: 'Migu直接源',
    fetch: async (songmid, quality) => {
      const level = qualityToLevel(quality)
      const res = await httpFetch('https://music.migu.cn/v3/api/music/audioPlayer/getPlayInfo?copyrightId=' + encodeURIComponent(String(songmid)) + '&level=' + level, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', Referer: 'https://music.migu.cn/' },
      })
      const d = res.body
      if (d && d.data && d.data.playUrl) return d.data.playUrl
      if (d && d.url) return d.url
      if (d && d.playUrl) return d.playUrl
      throw new Error('Migu直接源: 无数据')
    },
  },

  // === 后端6: Migu API（Hei Music） ===
  {
    name: 'Migu API',
    fetch: async (songmid, quality) => {
      const levelMap = { '128k': 'PQ', '320k': 'HQ', flac: 'SQ', flac24bit: 'ZQ' }
      const level = levelMap[quality] || 'HQ'
      const res = await httpFetch('https://app.c.nf.migu.cn/MIGUM2.0/strategy/listen-url/v2.2?copyrightId=' + encodeURIComponent(String(songmid)) + '&quality=' + level, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36', Referer: 'https://app.c.nf.migu.cn/' },
      })
      const d = res.body
      if (d && d.data && d.data.url) return d.data.url
      if (d && d.url) return d.url
      if (d && d.data && d.data.playUrl) return d.data.playUrl
      throw new Error('Migu API: 无数据')
    },
  },

  // === 后端7: 星海后端（Hei Music xhbackend） ===
  {
    name: '星海后端',
    fetch: async (songmid, quality) => {
      const level = qualityToLevel(quality)
      const res = await httpFetch('https://api.xinghai-backend.cn/migu?id=' + encodeURIComponent(String(songmid)) + '&quality=' + level, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      if (d && d.data && d.data.url) return d.data.url
      throw new Error('星海后端: 无数据')
    },
  },

  // === 后端8: 长青直链（haitangw） ===
  {
    name: '长青直链',
    fetch: async (songmid, quality) => {
      const level = qualityToLevel(quality)
      const res = await httpFetch('https://music.haitangw.cc/musicapi/mg.php?type=mp3&id=' + encodeURIComponent(String(songmid)) + '&level=' + level, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d
      if (d && d.url) return d.url
      throw new Error('长青直链: 无数据')
    },
  },

  // === 后端9: 念心直链 ===
  {
    name: '念心直链',
    fetch: async (songmid, quality) => {
      const level = qualityToLevel(quality)
      const res = await httpFetch('http://music.nxinxz.com/mg.php?id=' + encodeURIComponent(String(songmid)) + '&level=' + level + '&type=mp3', {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d
      if (d && d.url) return d.url
      throw new Error('念心直链: 无数据')
    },
  },

  // === 后端10: 聆澜API ===
  {
    name: '聆澜',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://source.shiqianjiang.cn/api/music/url?source=mg&songId=' + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      if (d && d.data && d.data.url) return d.data.url
      throw new Error('聆澜: 无数据')
    },
  },

  // === 后端11: HYWmusic API（白姬专用，103.79.184.97） ===
  {
    name: 'HYWmusic',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=mg&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },
      })
      const d = res.body
      if (d && d.code === 200) {
        if (d.url) return d.url
        if (d.data && d.data.url) return d.data.url
      }
      throw new Error('HYWmusic: 无数据')
    },
  },

  // === 后端xx: 星海咪咕（通用聚合，取自星澜） ===
  { name: '星海咪咕', fetch: getXinghaiMg },
]

// ==================== 获取音乐URL（带多后端轮询） ====================

const handleGetMusicUrl = async (source, musicInfo, quality) => {
  const songId = musicInfo.hash ?? musicInfo.songmid ?? musicInfo.id
  if (!songId) throw new Error('无法获取歌曲ID')

  let backends = {
    tx: TX_BACKENDS,
    wy: WY_BACKENDS,
    kw: KW_BACKENDS,
    kg: KG_BACKENDS,
    mg: MG_BACKENDS,
  }[source]

  if (!backends) throw new Error('未知音源: ' + source)

  // 酷我音乐：高音质（atmos/atmos_plus/master）走流媒体直链，普通音质走星海等其他后端
  if (source === 'kw') {
    const highQuality = ['atmos', 'atmos_plus', 'master']
    if (highQuality.includes(quality)) {
      // 高音质只走酷我流媒体（索引0），不做降级
      backends = [backends[0]]
    } else {
      // 普通音质跳过酷我流媒体（索引0），走星海等其他后端
      backends = backends.filter((_, i) => i !== 0)
    }
  }

  const errors = []

  for (const backend of backends) {
    try {
      console.log('[' + source + '] 尝试后端: ' + backend.name + ' ID: ' + songId + ' 音质: ' + quality)
      const url = await backend.fetch(songId, quality, musicInfo)
      if (url) {
        console.log('[' + source + '] ' + backend.name + ' 成功')
        return url
      }
    } catch (e) {
      errors.push(backend.name + ': ' + e.message)
      console.log('[' + source + '] ' + backend.name + ' 失败: ' + e.message)
    }
  }

  throw new Error('所有后端均失败（共' + backends.length + '个）\n' + errors.join('\n'))
}

// ==================== 注册请求事件 ====================

on(EVENT_NAMES.request, ({ action, source, info }) => {
  switch (action) {
    case 'musicUrl':
      return handleGetMusicUrl(source, info.musicInfo, info.type)
        .then((data) => Promise.resolve(data))
        .catch((err) => Promise.reject(err))
    default:
      return Promise.reject('action not support: ' + action)
  }
})

// ==================== 初始化音源 ====================

const musicSources = {}
MUSIC_SOURCE.forEach((item) => {
  const nameMap = {
    tx: 'QQ音乐',
    wy: '网易云音乐',
    kw: '酷我音乐',
    kg: '酷狗音乐',
    mg: '咪咕音乐',
  }
  musicSources[item] = {
    name: nameMap[item] || item,
    type: 'music',
    actions: ['musicUrl'],
    qualitys: MUSIC_QUALITY[item],
  }
})

send(EVENT_NAMES.inited, {
  status: true,
  openDevTools: false,
  sources: musicSources,
})

console.log('[QQ音乐+网易云音乐+酷我+酷狗+咪咕聚合音源 v4.4.1] 已加载完成')
console.log('[QQ音乐] 后端数: ' + TX_BACKENDS.length + ' Cookie: ' + (HAS_TX_COOKIE ? '已配置' : '未配置'))
console.log('[网易云音乐] 后端数: ' + WY_BACKENDS.length + ' Cookie: ' + (HAS_WY_COOKIE ? '已配置' : '未配置'))
console.log('[酷我音乐] 后端数: ' + KW_BACKENDS.length)
console.log('[酷狗音乐] 后端数: ' + KG_BACKENDS.length + ' 主API: 长青海棠')
console.log('[咪咕音乐] 后端数: ' + MG_BACKENDS.length)
  })()
  // ===== end member: molan =====


  // ===== member: stellarwave (stellarwave 星澜) =====
  ;(function () {
    var __lx = __mkLx("stellarwave")
/*!
 * @name 星澜聚合音源 (StellarWave)
 * @description 基于墨澜 v2.3.1 与星澜 v3.1.1.1 融合，删除失效 API，新增 FFAPI，智能缓存 + 并发 Fallback，支持母带/全景声
 * @version v3.2.0
 * @author 星澜团队
 * @homepage https://github.com/your-repo/StellarWave
 * @license MIT
 * @update 2026-08-17
 * @changelog
 *   - 深度融合墨澜 v2.3.1 后端池（含 ikun、Hello World、长青海棠等）
 *   - 保留 QQ越权（3重策略）、ygking、残像、星海聚合、yunmge、念心等
 *   - 引入星澜 LRU 缓存 + 并发/顺序 Fallback
 *   - 提升高音质获取成功率
 *   - 清理重复及失效后端
 */

const { EVENT_NAMES, request, on, send, utils, env, version, currentScriptInfo } = __lx

// ==================== URL解码函数（来自墨澜） ====================
const _u = (str) => str.split('').map(c => String.fromCharCode(c.charCodeAt(0) + 5)).join('');

// ==================== 解析头部注解（支持 Cookie） ====================

const currentScript = currentScriptInfo
  ? currentScriptInfo.rawScript
  : (typeof document !== 'undefined' ? document.currentScript?.textContent || '' : '')

const parseHeader = (str) => {
  const comment = /^\/\*!(?:.|\n)+?\*\//.exec(str)?.[0]
  if (!comment) return {}
  const result = {}
  const pairs = [
    { key: 'tx_cookie', regex: /\*\s*@tx_cookie\s+(.+)/ },
    { key: 'wy_cookie', regex: /\*\s*@wy_cookie\s+(.+)/ },
  ]
  for (const { key, regex } of pairs) {
    const match = regex.exec(comment)
    const val = match?.[1]?.trim()
    result[key] = (!val || val === 'null') ? '' : val
  }
  return result
}

const config = parseHeader(currentScript)
const TX_COOKIE = config.tx_cookie
const WY_COOKIE = config.wy_cookie
const HAS_TX_COOKIE = !!TX_COOKIE
const HAS_WY_COOKIE = !!WY_COOKIE

// ==================== 音质列表（每平台独立） ====================

const MUSIC_QUALITY = JSON.parse(HAS_TX_COOKIE && HAS_WY_COOKIE
  ? '{"tx":["128k","320k","flac","flac24bit","hires","atmos","atmos_plus","master"],"wy":["128k","320k","flac","flac24bit","hires","atmos","master"],"kw":["128k","192k","320k","flac","flac24bit"],"kg":["128k","320k","flac","hires","atmos","master"],"mg":["128k","320k","flac"]}'
  : HAS_TX_COOKIE
    ? '{"tx":["128k","320k","flac","flac24bit","hires","atmos","atmos_plus","master"],"wy":["128k","320k","flac"],"kw":["128k","192k","320k","flac","flac24bit"],"kg":["128k","320k","flac","hires","atmos","master"],"mg":["128k","320k","flac"]}'
    : HAS_WY_COOKIE
      ? '{"tx":["128k","320k","flac"],"wy":["128k","320k","flac","flac24bit","hires","atmos","master"],"kw":["128k","192k","320k","flac","flac24bit"],"kg":["128k","320k","flac","hires","atmos","master"],"mg":["128k","320k","flac"]}'
      : '{"tx":["128k","320k","flac"],"wy":["128k","320k","flac"],"kw":["128k","192k","320k","flac","flac24bit"],"kg":["128k","320k","flac","hires","atmos","master"],"mg":["128k","320k","flac"]}'
)

const MUSIC_SOURCE = Object.keys(MUSIC_QUALITY)

// ==================== 工具函数 ====================

const httpFetch = (url, options = { method: 'GET' }) => new Promise((resolve, reject) => {
  const timeout = options.timeout || 10000
  const finalOptions = { ...options, timeout }
  request(url, finalOptions, (err, resp) => {
    if (err) return reject(err)
    let body = resp.body
    if (typeof body === 'string') {
      const trimmed = body.trim()
      if (trimmed.startsWith('{') || trimmed.startsWith('[') || trimmed.startsWith('"')) {
        try { body = JSON.parse(trimmed) } catch (e) {}
      }
    }
    resolve({ body, statusCode: resp.statusCode, headers: resp.headers || {} })
  })
})

const md5 = (str) => utils.crypto.md5(str)

const randomGuid = () => {
  const hex = '0123456789abcdef'
  let guid = ''
  for (let i = 0; i < 32; i++) guid += hex[Math.floor(Math.random() * 16)]
  return guid
}

const aesEncrypt = (data, key, iv, mode) => {
  if (!version) mode = mode.split('-').pop()
  return utils.crypto.aesEncrypt(data, mode, key, iv)
}

const buf2hex = (buffer) => {
  return version
    ? utils.buffer.bufToString(buffer, 'hex')
    : [...new Uint8Array(buffer)].map(x => x.toString(16).padStart(2, '0')).join('')
}

const wyEapi = (url, object) => {
  const eapiKey = 'e82ckenh8dichen8'
  const text = typeof object === 'object' ? JSON.stringify(object) : object
  const digest = md5('nobody' + url + 'use' + text + 'md5forencrypt')
  const data = url + '-36cd479b6b5-' + text + '-36cd479b6b5-' + digest
  return { params: buf2hex(aesEncrypt(data, eapiKey, '', 'aes-128-ecb')).toUpperCase() }
}

const objToForm = (obj) => Object.keys(obj).map(k => encodeURIComponent(k) + '=' + encodeURIComponent(obj[k])).join('&')

const extractUrl = (obj, paths) => {
  for (const path of paths) {
    let val = obj
    for (const key of path) {
      if (val == null) { val = undefined; break }
      val = val[key]
    }
    if (Array.isArray(val)) val = val[0]
    if (typeof val === 'string' && (val.startsWith(_u('cook5**')) || val.startsWith(_u('cookn5**')))) return val
    if (typeof val === 'string' && val.startsWith('//')) return 'https:' + val
  }
  return ''
}

const cleanUrl = (url) => {
  if (!url) return ''
  const s = String(url).replace(/\\?u0026/gi, '&').replace(/\\&/g, '&').replace(/\$/g, '&')
  const idx = s.indexOf('?')
  return idx > 0 ? s.substring(0, idx) : s
}

// ==================== 音质转 Level 工具 ====================

const qualityToLevel = (quality) => {
  const map = {
    '128k': 'standard',
    '192k': 'standard',
    '320k': 'exhigh',
    'flac': 'lossless',
    'flac24bit': 'lossless',
    'hires': 'lossless',
    'atmos': 'lossless',
    'atmos_plus': 'lossless',
    'master': 'lossless',
  }
  return map[quality] || 'standard'
}

// ==================== SHA256 工具（Hello World API 签名） ====================

const sha256 = (function() {
  var HEX_CHARS = '0123456789abcdef'.split('');
  function Sha256() {
    this.blocks = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
    this.h0 = 0x6a09e667;
    this.h1 = 0xbb67ae85;
    this.h2 = 0x3c6ef372;
    this.h3 = 0xa54ff53a;
    this.h4 = 0x510e527f;
    this.h5 = 0x9b05688c;
    this.h6 = 0x1f83d9ab;
    this.h7 = 0x5be0cd19;
    this.block = this.start = this.bytes = this.hBytes = 0;
    this.finalized = this.hashed = false;
    this.first = true;
  }
  Sha256.prototype.update = function(message) {
    if (this.finalized) return;
    var notString = typeof message !== 'string';
    var blocks = this.blocks;
    for (var i = 0; i < message.length; i++) {
      if (this.hashed) {
        this.hashed = false;
        blocks[0] = this.block;
        blocks[16] = blocks[1] = blocks[2] = blocks[3] = blocks[4] = blocks[5] = blocks[6] = blocks[7] = blocks[8] = blocks[9] = blocks[10] = blocks[11] = blocks[12] = blocks[13] = blocks[14] = blocks[15] = 0;
      }
      var code = notString ? message[i] : message.charCodeAt(i);
      blocks[this.start >> 2] |= code << (24 - (this.start % 4) * 8);
      this.start++;
      if (this.start === 64) {
        this.block = blocks[16];
        this.start = 0;
        this.hash();
        this.hashed = true;
      }
    }
    this.bytes += message.length;
    if (this.bytes > 4294967295) {
      this.hBytes += this.bytes / 4294967296 << 0;
      this.bytes = this.bytes % 4294967296;
    }
    return this;
  };
  Sha256.prototype.finalize = function() {
    if (this.finalized) return;
    this.finalized = true;
    var blocks = this.blocks;
    var i = this.start;
    blocks[16] = this.block;
    blocks[i >> 2] |= 0x80 << (24 - (i % 4) * 8);
    this.block = blocks[16];
    if (i >= 56) {
      if (!this.hashed) this.hash();
      blocks[0] = this.block;
      blocks[16] = blocks[1] = blocks[2] = blocks[3] = blocks[4] = blocks[5] = blocks[6] = blocks[7] = blocks[8] = blocks[9] = blocks[10] = blocks[11] = blocks[12] = blocks[13] = blocks[14] = blocks[15] = 0;
    }
    blocks[14] = this.hBytes << 3 | this.bytes >>> 29;
    blocks[15] = this.bytes << 3;
    this.hash();
  };
  Sha256.prototype.hash = function() {
    var K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    var a = this.h0, b = this.h1, c = this.h2, d = this.h3, e = this.h4, f = this.h5, g = this.h6, h = this.h7, blocks = this.blocks;
    for (var j = 0; j < 64; j++) {
      if (j >= 16) {
        var w0 = blocks[j - 15];
        var w1 = blocks[j - 2];
        var s0 = ((w0 >>> 7) | (w0 << 25)) ^ ((w0 >>> 18) | (w0 << 14)) ^ (w0 >>> 3);
        var s1 = ((w1 >>> 17) | (w1 << 15)) ^ ((w1 >>> 19) | (w1 << 13)) ^ (w1 >>> 10);
        blocks[j] = blocks[j - 16] + s0 + blocks[j - 7] + s1;
      }
      var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      var ch = (e & f) ^ ((~e) & g);
      var temp1 = h + S1 + ch + K[j] + (blocks[j] >>> 0);
      var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      var maj = (a & b) ^ (a & c) ^ (b & c);
      var temp2 = S0 + maj;
      h = g; g = f; f = e; e = (d + temp1) >>> 0; d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    this.h0 = (this.h0 + a) >>> 0;
    this.h1 = (this.h1 + b) >>> 0;
    this.h2 = (this.h2 + c) >>> 0;
    this.h3 = (this.h3 + d) >>> 0;
    this.h4 = (this.h4 + e) >>> 0;
    this.h5 = (this.h5 + f) >>> 0;
    this.h6 = (this.h6 + g) >>> 0;
    this.h7 = (this.h7 + h) >>> 0;
  };
  Sha256.prototype.hex = function() {
    this.finalize();
    var h0 = this.h0, h1 = this.h1, h2 = this.h2, h3 = this.h3, h4 = this.h4, h5 = this.h5, h6 = this.h6, h7 = this.h7;
    return HEX_CHARS[(h0 >> 28) & 0x0F] + HEX_CHARS[(h0 >> 24) & 0x0F] + HEX_CHARS[(h0 >> 20) & 0x0F] + HEX_CHARS[(h0 >> 16) & 0x0F] + HEX_CHARS[(h0 >> 12) & 0x0F] + HEX_CHARS[(h0 >> 8) & 0x0F] + HEX_CHARS[(h0 >> 4) & 0x0F] + HEX_CHARS[h0 & 0x0F] + HEX_CHARS[(h1 >> 28) & 0x0F] + HEX_CHARS[(h1 >> 24) & 0x0F] + HEX_CHARS[(h1 >> 20) & 0x0F] + HEX_CHARS[(h1 >> 16) & 0x0F] + HEX_CHARS[(h1 >> 12) & 0x0F] + HEX_CHARS[(h1 >> 8) & 0x0F] + HEX_CHARS[(h1 >> 4) & 0x0F] + HEX_CHARS[h1 & 0x0F] + HEX_CHARS[(h2 >> 28) & 0x0F] + HEX_CHARS[(h2 >> 24) & 0x0F] + HEX_CHARS[(h2 >> 20) & 0x0F] + HEX_CHARS[(h2 >> 16) & 0x0F] + HEX_CHARS[(h2 >> 12) & 0x0F] + HEX_CHARS[(h2 >> 8) & 0x0F] + HEX_CHARS[(h2 >> 4) & 0x0F] + HEX_CHARS[h2 & 0x0F] + HEX_CHARS[(h3 >> 28) & 0x0F] + HEX_CHARS[(h3 >> 24) & 0x0F] + HEX_CHARS[(h3 >> 20) & 0x0F] + HEX_CHARS[(h3 >> 16) & 0x0F] + HEX_CHARS[(h3 >> 12) & 0x0F] + HEX_CHARS[(h3 >> 8) & 0x0F] + HEX_CHARS[(h3 >> 4) & 0x0F] + HEX_CHARS[h3 & 0x0F] + HEX_CHARS[(h4 >> 28) & 0x0F] + HEX_CHARS[(h4 >> 24) & 0x0F] + HEX_CHARS[(h4 >> 20) & 0x0F] + HEX_CHARS[(h4 >> 16) & 0x0F] + HEX_CHARS[(h4 >> 12) & 0x0F] + HEX_CHARS[(h4 >> 8) & 0x0F] + HEX_CHARS[(h4 >> 4) & 0x0F] + HEX_CHARS[h4 & 0x0F] + HEX_CHARS[(h5 >> 28) & 0x0F] + HEX_CHARS[(h5 >> 24) & 0x0F] + HEX_CHARS[(h5 >> 20) & 0x0F] + HEX_CHARS[(h5 >> 16) & 0x0F] + HEX_CHARS[(h5 >> 12) & 0x0F] + HEX_CHARS[(h5 >> 8) & 0x0F] + HEX_CHARS[(h5 >> 4) & 0x0F] + HEX_CHARS[h5 & 0x0F] + HEX_CHARS[(h6 >> 28) & 0x0F] + HEX_CHARS[(h6 >> 24) & 0x0F] + HEX_CHARS[(h6 >> 20) & 0x0F] + HEX_CHARS[(h6 >> 16) & 0x0F] + HEX_CHARS[(h6 >> 12) & 0x0F] + HEX_CHARS[(h6 >> 8) & 0x0F] + HEX_CHARS[(h6 >> 4) & 0x0F] + HEX_CHARS[h6 & 0x0F] + HEX_CHARS[(h7 >> 28) & 0x0F] + HEX_CHARS[(h7 >> 24) & 0x0F] + HEX_CHARS[(h7 >> 20) & 0x0F] + HEX_CHARS[(h7 >> 16) & 0x0F] + HEX_CHARS[(h7 >> 12) & 0x0F] + HEX_CHARS[(h7 >> 8) & 0x0F] + HEX_CHARS[(h7 >> 4) & 0x0F] + HEX_CHARS[h7 & 0x0F];
  };
  return function(message) {
    return new Sha256().update(message).hex();
  };
})();

const HELLO_WORLD_API_KEY = 'lxmusic';
const HELLO_WORLD_SECRET_KEY = 'JaJ?a7Nwk_Fgj?2o:znAkst';
const HELLO_WORLD_SCRIPT_MD5 = '1888f9865338afe6d5534b35171c61a4';
const HELLO_WORLD_API_URL = _u('cookn5**33)gshpnd^)si((adln3n');

const helloWorldSign = (requestPath) => sha256(requestPath + HELLO_WORLD_SCRIPT_MD5 + HELLO_WORLD_SECRET_KEY);

const HYW_API_BASE = _u('cook5**,+.)24),3/)42');
const HYW_CARD_KEY = 'MOLAN-BAIJI';

// ==================== QQ 音乐音质文件映射 ====================

const TX_FILE_CONFIG = {
  '128k': { s: 'M500', e: '.mp3', br: '128k' },
  '320k': { s: 'M800', e: '.mp3', br: '320k' },
  flac: { s: 'F000', e: '.flac', br: 'flac' },
  flac24bit: { s: 'AI00', e: '.flac', br: 'flac24bit' },
  hires: { s: 'AI00', e: '.flac', br: 'hires' },
  atmos: { s: 'AI00', e: '.flac', br: 'atmos' },
  atmos_plus: { s: 'AI00', e: '.flac', br: 'atmos' },
  master: { s: 'AI00', e: '.flac', br: 'master' },
}

// ==================== 网易云音质映射 ====================

const WY_LEVEL_MAP = {
  '128k': 'standard',
  '320k': 'exhigh',
  flac: 'lossless',
  flac24bit: 'hires',
  hires: 'hires',
  atmos: 'sky',
  master: 'jymaster',
}

const WY_BR_MAP = {
  '128k': 128000,
  '320k': 320000,
  flac: 999000,
  flac24bit: 999000,
  hires: 999001,
  atmos: 999002,
  master: 999003,
}

// ==================== 酷我音质 Level 映射 ====================

const KW_LEVEL_MAP = {
  '128k': '128k',
  '192k': '128k',
  '320k': '320k',
  flac: 'lossless',
  flac24bit: 'lossless',
}

// ==================== 酷狗音质 Level 映射 ====================

const KG_LEVEL_MAP = {
  '128k': 'standard',
  '192k': 'standard',
  '320k': 'exhigh',
  flac: 'lossless',
  flac24bit: 'hires',
  hires: 'hires',
  atmos: 'atmos',
  atmos_plus: 'atmos',
  master: 'clear',
}

// ==================== 酷我流媒体音质 Level 映射 ====================

const KW_STREAM_LEVEL_MAP = {
  '128k': '128k',
  '192k': '128k',
  '320k': '320k',
  flac: 'flac',
  flac24bit: 'flac',
  hires: 'hires',
  atmos: 'atmos',
  atmos_plus: 'atmos_plus',
  master: 'master',
}

// ==================== Fish API 签名工具 ====================

const FISH_DOMAIN = 'music.gdstudio.xyz'
const FISH_VERSION = '20260510'

const fishSign = async (secret) => {
  const timeRes = await httpFetch(_u('cookn5**') + FISH_DOMAIN + '/time', { method: 'GET', timeout: 10000 })
  const timeStr = String(Number(timeRes.body) || Date.now()).slice(0, 9)
  const signInput = FISH_DOMAIN + '|' + FISH_VERSION + '|' + timeStr + '|' + secret
  return md5(signInput).slice(-8).toUpperCase()
}

const fishPost = async (params, secret) => {
  const sign = await fishSign(secret)
  params.s = sign
  const body = objToForm(params)
  const res = await httpFetch(_u('cookn5**') + FISH_DOMAIN + '/api.php', {
    method: 'POST',
    timeout: 15000,
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      Origin: _u('cookn5**') + FISH_DOMAIN,
      Referer: _u('cookn5**') + FISH_DOMAIN + '/',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: body,
  })
  return res.body
}

// ==================== 缓存系统（LRU + TTL） ====================

const CACHE_TTL_MS = 21600000 // 6 小时
const CACHE_MAX_SIZE = 300
const urlCache = new Map()

const getCachedUrl = (key) => {
  const entry = urlCache.get(key)
  if (!entry) return null
  if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
    urlCache.delete(key)
    return null
  }
  return entry.url
}

const setCachedUrl = (key, url) => {
  urlCache.set(key, { url, timestamp: Date.now() })
  if (urlCache.size > CACHE_MAX_SIZE) {
    const oldest = urlCache.keys().next().value
    if (oldest) urlCache.delete(oldest)
  }
}

const buildCacheKey = (source, songId, quality) => `${source}_${songId}_${quality}`

// ==================== QQ越权（3重策略，取自星澜 v3.1.1.1） ====================

const getQQExploit = async (songId, quality, musicInfo) => {
  const songmid = songId || musicInfo?.songmid || musicInfo?.id
  if (!songmid) throw new Error('QQ越权: 缺少 songmid')
  const mediaMid = musicInfo?.mediaMid || musicInfo?.strMediaMid || musicInfo?.media_mid || ''
  const prefixMap = { '128k':'M500','192k':'M800','320k':'M800','flac':'F000','flac24bit':'RS01','hires':'RS01','atmos':'atmosphere','atmos_plus':'atmosphere','master':'AIM00' }
  const prefix = prefixMap[quality] || 'M800'
  const extMap = { 'M500':'mp3','M800':'mp3','F000':'flac','RS01':'flac','AIM00':'mflac','atmosphere':'flac' }
  const ext = extMap[prefix] || 'mp3'
  const midForFile = mediaMid || songmid
  const qqKey = '1984LZXvCR'
  const qqUin = '1234567890'
  const pgv_pvid = Math.floor(Math.random() * 10000000000).toString()
  const qqCookie = `qm_keyst=${qqKey}; uin=o${qqUin}; pgv_pvid=${pgv_pvid}; qqmusic_key=${qqKey}; qqmusic_uin=o${qqUin}; psrf_qqaccess_token=${qqKey}; ts_uid=${pgv_pvid}; psi=${pgv_pvid}`

  // 策略A: ut.y.qq.com GetEVkey
  const filename = `${prefix}${midForFile}.${ext}`
  const bodyA = {
    comm: { ct: 19, cv: 0, guid: pgv_pvid, tmeAppID: 'qqmusic', qq: qqUin },
    hot: { method: 'CgiGetHotVkey', module: 'music.vkey.GetEVkey', param: { filename: [filename], songmid: [songmid] } },
    ekey: { method: 'GetEkey', module: 'music.vkey.GetEVkey', param: { finfo: [{ filename, mid: midForFile || '0' }] } }
  }
  try {
    const resp = await httpFetch(_u('cookn5**po)t)ll)^jh*^bd(]di*hpnd^p)a^b'), {
      method: 'POST', timeout: 8000,
      headers: { 'Content-Type': 'application/json', 'Referer': _u('cookn5**t)ll)^jh*'), 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', 'Cookie': qqCookie },
      body: JSON.stringify(bodyA)
    })
    const d = resp.body
    if (d?.hot?.data?.urls?.[0]?.purl) {
      return _u('cookn5**_g)nom`\\h)llhpnd^)ll)^jh*') + d.hot.data.urls[0].purl
    }
  } catch (e) {}

  // 策略B: u.y.qq.com platform=23
  const variants = [
    { name: '双songmid', filename: `${prefix}${songmid}${songmid}.${ext}`, uin: qqUin, loginflag: 1 },
    { name: '单songmid', filename: `${prefix}${songmid}.${ext}`, uin: qqUin, loginflag: 1 },
    { name: '双空uin', filename: `${prefix}${songmid}${songmid}.${ext}`, uin: '', loginflag: 1 },
    { name: '单空uin', filename: `${prefix}${songmid}.${ext}`, uin: '', loginflag: 1 }
  ]
  for (const v of variants) {
    try {
      const param = { filename: [v.filename], songmid: [songmid], songtype: [0], uin: v.uin, loginflag: v.loginflag, platform: '23', firstlogin: 1, newver: 1, nohash: 0, cms: 0 }
      const apiData = JSON.stringify({
        comm: { uin: v.uin ? parseInt(v.uin) : 0, format: 'json', ct: 23, cv: 0, ...(v.uin ? { qq: v.uin } : {}) },
        req_0: { module: 'vkey.GetVkeyServer', method: 'CgiGetVkey', param }
      })
      const url = _u('cookn5**p)t)ll)^jh*^bd(]di*hpnd^p)a^b:ajmh\\o8enji!_\\o\\8') + encodeURIComponent(apiData)
      const resp = await httpFetch(url, {
        method: 'GET', timeout: 8000,
        headers: { 'Referer': _u('cookn5**t)ll)^jh*'), 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', 'Cookie': qqCookie }
      })
      const d = resp.body
      if (d?.code === 0 && d?.req_0?.data?.midurlinfo?.[0]?.purl) {
        const sip = d.req_0.data.sip?.[0] || _u('cookn5**_g)nom`\\h)llhpnd^)ll)^jh*')
        return sip + d.req_0.data.midurlinfo[0].purl
      }
    } catch (e) {}
  }

  // 策略C: ut+key 增强
  try {
    const bodyC = {
      comm: { ct: 19, cv: 0, guid: pgv_pvid, tmeAppID: 'qqmusic', qq: qqUin },
      hot: { method: 'CgiGetHotVkey', module: 'music.vkey.GetEVkey', param: { filename: [filename], songmid: [songmid] } }
    }
    const resp = await httpFetch(_u('cookn5**po)t)ll)^jh*^bd(]di*hpnd^p)a^b'), {
      method: 'POST', timeout: 8000,
      headers: { 'Content-Type': 'application/json', 'Referer': _u('cookn5**t)ll)^jh*'), 'User-Agent': 'Mozilla/5.0 QQMusic/2201', 'Cookie': qqCookie },
      body: JSON.stringify(bodyC)
    })
    const d = resp.body
    if (d?.hot?.data?.urls?.[0]?.purl) {
      return _u('cookn5**_g)nom`\\h)llhpnd^)ll)^jh*') + d.hot.data.urls[0].purl
    }
  } catch (e) {}

  throw new Error('QQ越权全部失败')
}

// -------- ygking QQ（全音质） --------
const getYgkingTx = async (songId, quality, musicInfo) => {
  const mid = musicInfo?.songmid || musicInfo?.strMediaMid || musicInfo?.mediaMid || songId
  if (!mid) throw new Error('ygking: 缺少 mid')
  const qMap = { '128k':'128','192k':'320','320k':'320','flac':'flac','flac24bit':'hires','hires':'hires','master':'master','atmos':'master','atmos_plus':'master' }
  const q = qMap[quality] || '320'
  const url = _u('cookn5**\\kd)tbfdib)^i*\\kd*njib*pmg:hd_8') + encodeURIComponent(mid) + _u('!lp\\gdot8') + q
  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })
  const d = resp.body
  if (d?.code === 0 && d?.data?.[mid]) {
    return d.data[mid]
  }
  throw new Error('ygking 失败')
}

// -------- 残像 WY（母带） --------
const getCanxiang = async (songId, quality, musicInfo) => {
  const id = musicInfo?.songId || musicInfo?.id || songId
  const name = musicInfo?.songName || musicInfo?.name || ''
  const singer = musicInfo?.singer || ''
  const qMap = { '128k':'128k','192k':'320k','320k':'320k','flac':'flac','flac24bit':'hires','hires':'hires','master':'jymaster','atmos':'jymaster','atmos_plus':'jymaster' }
  const type = qMap[quality] || '320k'
  const token = 'canxiang_token_2026'
  let params = { token, type }
  if (id) params.id = String(id)
  else if (name) { params.msg = name + (singer ? ' ' + singer : ''); params.n = 1 }
  else throw new Error('残像: 缺少 id 或歌名')
  const query = Object.keys(params).map(k => k + '=' + encodeURIComponent(params[k])).join('&')
  const url = _u('cookn5**\\kd)^\\isd\\ib)^i*\\kd*rtthpnd^:') + query
  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })
  const d = resp.body
  if (d?.code === 200 && d?.data?.url) {
    return d.data.url
  }
  throw new Error('残像 失败')
}

// -------- 星海聚合（通用） --------
const getXinghai = async (platform, songId, quality, musicInfo) => {
  const sourceMap = { kw: 'kw', kg: 'kg', mg: 'migu' }
  const source = sourceMap[platform]
  if (!source) throw new Error('星海聚合: 不支持平台 ' + platform)
  const id = platform === 'kg' ? (musicInfo?.hash || songId) : (musicInfo?.songmid || musicInfo?.rid || songId)
  if (!id) throw new Error('星海聚合: 缺少 id')
  const name = musicInfo?.name || musicInfo?.songName || ''
  const singer = musicInfo?.singer || ''
  const qMap = { '128k':'128kmp3','192k':'320kmp3','320k':'320kmp3','flac':'flac','flac24bit':'hires','hires':'hires','master':'flac','atmos':'flac','atmos_plus':'flac' }
  const qualityParam = qMap[quality] || '320kmp3'
  const url = _u('cookn5**\\kd)sdibc\\d)^jh*gs*\\kd*:njpm^`8') + source + _u('!i\\h`8') + encodeURIComponent(name + ' ' + singer) + _u('!njibhd_8') + encodeURIComponent(id) + _u('!lp\\gdot8') + qualityParam
  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })
  const d = resp.body
  if (d?.code === 200 && d?.url) return d.url
  throw new Error('星海聚合 失败')
}
const getXinghaiKw = (songId, quality, musicInfo) => getXinghai('kw', songId, quality, musicInfo)
const getXinghaiKg = (songId, quality, musicInfo) => getXinghai('kg', songId, quality, musicInfo)
const getXinghaiMg = (songId, quality, musicInfo) => getXinghai('mg', songId, quality, musicInfo)

// -------- yunmge 酷我 --------
const getYunmgeKw = async (songId, quality, musicInfo) => {
  const id = musicInfo?.rid || musicInfo?.songmid || songId
  if (!id) throw new Error('yunmge: 缺少 id')
  const brMap = { '128k':128, '192k':192, '320k':320, 'flac':2000, 'flac24bit':2000, 'hires':4000, 'master':4000 }
  const wantBr = brMap[quality] || 320
  const url = _u('cookn5**\\kd)tpihb`)^jh*fprj:f`t8tpihb`Zf`t!ojf`i8tpihb`Zojf`i!d_8') + encodeURIComponent(id)
  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })
  const d = resp.body
  if (d?.code === 200 && d?.data?.all_bitrates) {
    const list = d.data.all_bitrates
    const brOrder = [4000, 2000, 320, 192, 128]
    for (const br of brOrder) {
      if (br < wantBr) continue
      const item = list.find(b => b.bitrate === br || String(b.bitrate) === String(br))
      if (item && item.play_url) return item.play_url
    }
    const fallback = list.find(b => b.play_url)
    if (fallback) return fallback.play_url
  }
  throw new Error('yunmge 失败')
}

// -------- 念心酷狗 --------
const getNianxinKg = async (songId, quality, musicInfo) => {
  const hash = musicInfo?.hash || musicInfo?.songmid || songId
  if (!hash) throw new Error('念心: 缺少 hash')
  const levelMap = { '128k':'128kmp3','192k':'320kmp3','320k':'320kmp3','flac':'2000kflac','flac24bit':'4000kflac','hires':'hires','master':'4000kflac','atmos':'4000kflac','atmos_plus':'4000kflac' }
  const level = levelMap[quality] || '320kmp3'
  const url = _u('cookn5**h^k)id\\isdisu)^jh*fbll*fb)kck:d_8') + encodeURIComponent(hash) + _u('!g`q`g8') + level + _u('!otk`8hk.')
  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })
  const d = resp.body
  if (d?.code === 200 && d?.url) return d.url
  if (typeof d === 'string' && d.startsWith('http')) return d
  throw new Error('念心 失败')
}

// ==================== 后端定义（完整继承墨澜 v2.3.1） ====================

// -------- QQ 音乐后端列表 --------

// ==================== 新增 FFAPI（v3.2.0） ====================
const extractFFURL = (d) => {
  if (!d || typeof d !== 'object') return ''
  if (typeof d.url === 'string' && d.url.startsWith('http')) return d.url
  if (d.data) {
    if (typeof d.data === 'string' && d.data.startsWith('http')) return d.data
    if (typeof d.data.url === 'string' && d.data.url.startsWith('http')) return d.data.url
    if (typeof d.data.play_url === 'string' && d.data.play_url.startsWith('http')) return d.data.play_url
    if (d.data.vipmusic && typeof d.data.vipmusic.url === 'string' && d.data.vipmusic.url.startsWith('http')) return d.data.vipmusic.url
    if (Array.isArray(d.data) && d.data[0]) {
      if (typeof d.data[0].url === 'string' && d.data[0].url.startsWith('http')) return d.data[0].url
      if (typeof d.data[0] === 'string' && d.data[0].startsWith('http')) return d.data[0]
    }
  }
  return ''
}
const getFFAPI = async (songmid, quality, musicInfo) => {
  const src = (musicInfo && musicInfo.source) || ''
  const id = songmid || ''
  if (!id) return ''
  let page = ''
  if (src === 'tx') page = 'https://y.qq.com/n/ryqq/songDetail/' + id
  else if (src === 'wy') page = 'https://music.163.com/song?id=' + id
  else if (src === 'kw') page = 'https://www.kuwo.cn/play_detail/' + id
  else if (src === 'kg') page = 'https://www.kugou.com/song/#hash=' + id
  else if (src === 'mg') page = 'https://music.migu.cn/v3/music/song/' + id
  else return ''
  const res = await httpFetch('https://ffapi.cn/int/v2/songurl?url=' + encodeURIComponent(page), { method: 'GET', timeout: 10000 })
  const d = res && res.body
  if (typeof d === 'string') {
    try { const j = JSON.parse(d); return extractFFURL(j) } catch (e) { return '' }
  }
  return extractFFURL(d)
}
const TX_BACKENDS = [

  // 前端1: Hello World QQ
  
  {
    name: 'QQ官方',
    fetch: async (songmid, quality) => {
      const fileInfo = TX_FILE_CONFIG[quality]
      if (!fileInfo) throw new Error('不支持的音质')
      const guid = randomGuid()
      const file = fileInfo.s + songmid + fileInfo.e
      const reqData = {
        req_0: {
          module: 'vkey.GetVkeyServer',
          method: 'CgiGetVkey',
          param: { filename: [file], guid, songmid: [songmid], songtype: [0], uin: '0', loginflag: HAS_TX_COOKIE ? 1 : 0, platform: '20' },
        },
        loginUin: '0',
        comm: { uin: '0', format: 'json', ct: 24, cv: 0 },
      }
      const headers = { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0', Referer: _u('cookn5**t)ll)^jh*') }
      if (HAS_TX_COOKIE) headers.Cookie = TX_COOKIE
      const res = await httpFetch(_u('cookn5**p)t)ll)^jh*^bd(]di*hpnd^p)a^b'), { method: 'POST', headers, body: JSON.stringify(reqData) })
      const d = res.body
      if (d && d.req_0 && d.req_0.data && d.req_0.data.midurlinfo && d.req_0.data.midurlinfo[0] && d.req_0.data.midurlinfo[0].purl) {
        const sip = d.req_0.data.sip || [_u('cookn5**dnpm`)nom`\\h)llhpnd^)ll)^jh*')]
        return sip[Math.floor(Math.random() * sip.length)] + d.req_0.data.midurlinfo[0].purl
      }
      throw new Error('QQ官方: 无数据')
    },
  },
  {
    name: '星海主后端',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**tt)u__tm)ojk*gs*\\kd*:njpm^`8ll!njibhd_8') + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海主后端: ' + (d?.msg || '无数据'))
    },
  },
  {
    name: '星海备后端',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**um^_t)_k_in)jmb*gs*\\kd*\\kd)kck:njpm^`8ll!njibhd_8') + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海备后端: ' + (d?.msg || '无数据'))
    },
  },
  {
    name: 'HelloWorld QQ',
    fetch: async (songmid, quality, musicInfo) => {
      const keyword = encodeURIComponent(musicInfo?.name || musicInfo?.songName || '')
      if (!keyword) throw new Error('HelloWorld QQ: 缺少歌曲名')
      const qMap = { '128k': '0', '320k': '1', 'flac': '4', 'master': '5' }
      const type = qMap[quality] || '1'
      const url = _u('cookn5**\\)\\\\)^\\]*ll)hpnd^:hnb8') + keyword + _u('!i8,!otk`8') + type
      const res = await httpFetch(url, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      })
      const d = res.body
      if (d) {
        if (d.data?.music && typeof d.data.music === 'string' && d.data.music.startsWith('http')) return d.data.music
        if (d.playUrl && typeof d.playUrl === 'string' && d.playUrl.startsWith('http')) return d.playUrl
        if (d.url && typeof d.url === 'string' && d.url.startsWith('http')) return d.url
        if (d.data?.url && typeof d.data.url === 'string' && d.data.url.startsWith('http')) return d.data.url
      }
      throw new Error('HelloWorld QQ: 无有效链接')
    },
  },
  {
    name: '溯音QQ',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': '7', '320k': '5', flac: '4', flac24bit: '1', hires: '1', atmos: '1', master: '1' }
      const br = brMap[quality] || '7'
      const res = await httpFetch(_u('cookn5**jd\\kd)i`o*\\kd*LLZHpnd^:f`t8jd\\kd(`a1,..]2(\\^-a(_^2_(323^(_.`-+2\\3-020!otk`8enji!]m8') + br + '&n=1&mid=' + songmid, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['data', 'music'], ['data', 'url'], ['url']])
      if (url) return url
      throw new Error('溯音QQ: 无数据')
    },
  },
  {
    name: 'xcvts',
    fetch: async (songmid, quality) => {
      const apiKeys = ['78993344b9bf1105655599009cdba3d2', 'ce778eb0d1858edfb4b2071a115f1edf']
      const qualityMap = { '128k': 'standard', '320k': 'exhigh', flac: 'lossless', flac24bit: 'hires' }
      const q = qualityMap[quality] || 'standard'
      const errors = []
      for (const key of apiKeys) {
        try {
          const res = await httpFetch(_u('cookn5**\\kd)s^qon)^i*\\kd*hpnd^*ll:\\kdF`t8') + key + '&mid=' + songmid + '&type=' + q, {
            method: 'GET', timeout: 10000,
            headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
          })
          const d = res.body
          const url = extractUrl(d, [['data', 'music'], ['data', 'url'], ['url']])
          if (url) return url
        } catch (e) { errors.push(e.message) }
      }
      throw new Error('xcvts: ' + errors.join(' | '))
    },
  },
  {
    name: 'vkeys',
    fetch: async (songmid, quality) => {
      const qualityMap = { '128k': '8', '320k': '9', flac: '10', flac24bit: '16', hires: '14', atmos: '13', atmos_plus: '12', master: '11' }
      const q = qualityMap[quality]
      if (!q) throw new Error('vkeys 不支持的音质')
      const res = await httpFetch(_u('cookn5**\\kd)qf`tn)^i*q-*hpnd^*o`i^`io*b`opmg:hd_8') + songmid + '&quality=' + q, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.data && d.data.url) return d.data.url
      if (d && d.url) return d.url
      throw new Error('vkeys: 无数据')
    },
  },
  {
    name: 'vkeys旧版',
    fetch: async (songmid, quality) => {
      const qualityMap = { '128k': '8', '320k': '9', flac: '10', flac24bit: '16', hires: '14', atmos: '13', atmos_plus: '12', master: '11' }
      const q = qualityMap[quality]
      if (!q) throw new Error('vkeys旧版 不支持的音质')
      const res = await httpFetch(_u('cookn5**\\kd)qf`tn)^i*hpnd^*o`i^`io*njib*gdif:hd_8') + songmid + '&quality=' + q, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['data', 'url'], ['url']])
      if (url) return url
      throw new Error('vkeys旧版: 无数据')
    },
  },
  {
    name: '柳云API',
    fetch: async (songmid, quality) => {
      const qualityMap = { '128k': '128k', '320k': '320k', flac: 'flac', flac24bit: 'master', hires: 'atmos', atmos: 'atmos', atmos_plus: 'atmos', master: 'master' }
      const q = qualityMap[quality] || '128k'
      let card = ''
      try {
        const cardRes = await httpFetch(_u('cookn5**bdocp])^jh*>c\\mg`nKdf\\^cp*hpnd^_g*m`g`\\n`n*_jrigj\\_*f`tn*]\\dhpnd^)oso'), { method: 'GET', timeout: 5000 })
        card = String(cardRes.body || '').trim()
      } catch (e) {}
      const res = await httpFetch(_u('cookn5**\\kd)gdptpid_^)^i*]\\dhpnd^*hpnd^pmg)kck:njpm^`8os!hpnd^D_8') + songmid + '&quality=' + q + (card ? '&card=' + encodeURIComponent(card) : ''), {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', Referer: _u('cook5**\\kd)gdptpid_^)^i*]\\dhpnd^*') },
      })
      const d = res.body
      const url = extractUrl(d, [['url'], ['data', 'url']])
      if (url) return url
      throw new Error('柳云API: 无数据')
    },
  },
  {
    name: '317ak',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': '5', '320k': '6', flac: '8', flac24bit: '7', hires: '9', atmos: '10', atmos_plus: '10', master: '10' }
      const br = brMap[quality] || '5'
      const res = await httpFetch(_u('cookn5**\\kd).,2\\f)^i*\\kd*tditp`*lltditp`:^f`t8UF21LE>DC0KKD>EJJSPC!d8') + songmid + '&br=' + br + '&type=json&lrc=1', {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['url'], ['data', 'url']])
      if (url) return url
      throw new Error('317ak: 无数据')
    },
  },
  {
    name: '玉宁熙',
    fetch: async (songmid, quality) => {
      const qualityMap = { '128k': '标准', '320k': 'HQ', flac: 'SQ', flac24bit: '母带', hires: '母带', atmos: '母带', master: '母带' }
      const q = qualityMap[quality] || '标准'
      const res = await httpFetch(_u('cookn5**\\kd(q-)tp\\a`ib)^i*<KD*llhpnd^)kck:otk`8') + encodeURIComponent(q) + '&mid=' + songmid + '&apikey=3ff23523e47465224a3f48579acf41f241540ce04b6cc0b94164f37a5b6299d5', {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.data && d.data.music) return d.data.music
      throw new Error('玉宁熙: 无数据')
    },
  },
  {
    name: '收集聚合',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**^t\\kd)ojk*<KD*llZhpnd^)kck:\\kdf`t8,aa_a02..a0_0.321+`1._2`/1]\\,2/.3_4a2]4_a^,3^0,]`,,+4.31a_2/^.\\,!otk`8enji!hd_8') + songmid, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.url) return d.url
      throw new Error('收集聚合: 无数据')
    },
  },
  {
    name: 'lxmusic88',
    fetch: async (songmid, quality) => {
      try {
        const res = await httpFetch(_u('cookn5**33)gshpnd^)si((adln3n*gshpnd^q/*pmg*os*') + songmid + '/' + quality, {
          method: 'GET', timeout: 8000,
          headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'x-request-key': 'lxmusic' },
        })
        const d = res.body
        if (d && (d.code === 0 || d.code === 200) && d.data) return d.data
        if (d && d.url) return d.url
      } catch (e) {}
      // 降级v3
      const res = await httpFetch(_u('cookn5**33)gshpnd^)si((adln3n*gshpnd^q.*pmg*os*') + songmid + '/' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.data) return d.data
      throw new Error('lxmusic88: 无数据')
    },
  },
  {
    name: '念心直链',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**hpnd^)isdisu)^jh*fbll*os)kck:d_8') + songmid + '&level=' + quality + '&type=mp3', {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith(_u('cook5**')) || d.startsWith(_u('cookn5**')))) return d
      if (d && d.url) return d.url
      throw new Error('念心直链: 无数据')
    },
  },
  {
    name: '妖狐',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**\\kd)t\\jcp_)^i*\\kd*hpnd^*llZkgpn:d_8') + songmid + '&level=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['url'], ['data', 'url']])
      if (url) return url
      throw new Error('妖狐: 无数据')
    },
  },
  {
    name: 'ChKsZ',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**\\kd)^cfnu)ojk*\\kd'), {
        method: 'POST', timeout: 8000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ source: 'qq', songmid, quality }),
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('ChKsZ: ' + (d?.msg || '无数据'))
    },
  },
  {
    name: 'Huibq',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**gshpnd^\\kd)jim`i_`m)^jh*pmg*os*') + songmid + '/' + quality, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Request-Key': 'share-v3' },
      })
      const d = res.body
      if (d && d.code === 0) {
        if (d.url) return d.url
        if (d.data && d.data.url) return d.data.url
      }
      throw new Error('Huibq: 无数据')
    },
  },
  {
    name: '聚合API',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**\\kd)hpnd^)g`m_)_k_in)jmb*os'), {
        method: 'POST', timeout: 10000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('聚合API: 无数据')
    },
  },
  {
    name: 'FishAPI',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': 128, '320k': 320, flac: 740, flac24bit: 999 }
      const br = brMap[quality]
      if (!br) throw new Error('FishAPI 不支持的音质')
      const result = await fishPost({ types: 'url', id: songmid, source: 'qq', br: br }, encodeURIComponent(songmid))
      const url = result && result.url ? cleanUrl(String(result.url)) : ''
      if (url.startsWith('http')) return url
      throw new Error('FishAPI: 无数据')
    },
  },
  {
    name: 'HYWmusic',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=tx&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },
      })
      const d = res.body
      if (d && d.code === 200) {
        if (d.url) return d.url
        if (d.data && d.data.url) return d.data.url
      }
      throw new Error('HYWmusic: 无数据')
    },
  },
  { name: 'QQ越权', fetch: getQQExploit },
  { name: 'ygking QQ', fetch: getYgkingTx }, { name: 'FFAPI', fetch: getFFAPI },
]

// -------- 网易云音乐后端列表 --------
const WY_BACKENDS = [

  // ikun网易云
  
  {
    name: '网易云官方',
    fetch: async (songmid, quality) => {
      const level = WY_LEVEL_MAP[quality] || 'standard'
      const targetUrl = _u('cookn5**dio`ma\\^`.)hpnd^),1.)^jh*`\\kd*njib*`ic\\i^`*kg\\t`m*pmg*q,')
      const eapiUrl = '/api/song/enhance/player/url/v1'
      const payload = { ids: [Number(songmid)], level, encodeType: 'flac', immerseType: 'c51' }
      const encrypted = wyEapi(eapiUrl, payload)
      let cookieValue = 'os=pc; appver=; osver=; deviceId=pyncm!'
      if (HAS_WY_COOKIE) cookieValue = WY_COOKIE + '; ' + cookieValue
      const res = await httpFetch(targetUrl, {
        method: 'POST', timeout: 10000,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Safari/537.36 Chrome/91.0.4472.164 NeteaseMusicDesktop/2.10.2.200154',
          Referer: _u('cookn5**hpnd^),1.)^jh*'),
          Cookie: cookieValue,
        },
        form: encrypted,
      })
      const d = res.body
      if (d && d.data && d.data[0] && d.data[0].url && !d.data[0].freeTrialInfo) return d.data[0].url
      if (d && d.data && d.data[0] && d.data[0].freeTrialInfo) throw new Error('VIP歌曲仅试听（配置Cookie后可用完整版）')
      throw new Error('网易云官方: 无数据')
    },
  },
  {
    name: 'ChKsZ-VIP',
    fetch: async (songmid, quality) => {
      const level = WY_LEVEL_MAP[quality] || 'standard'
      const res = await httpFetch(_u('cookn5**\\kd)^cfnu)ojk*\\kd*,1.Zhpnd^:d_8') + songmid + '&level=' + level, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', Referer: _u('cookn5**^k)^cfnu)ojk*') },
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('ChKsZ-VIP: ' + (d?.msg || '无数据'))
    },
  },
  {
    name: '笒鬼鬼',
    fetch: async (songmid, quality) => {
      const level = WY_LEVEL_MAP[quality] || 'standard'
      const res = await httpFetch(_u('cookn5**\\kd)^`ibpdbpd)^i*\\kd*i`o`\\n`*hpnd^Zq,)kck:d_8') + songmid + '&type=json&level=' + level, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.data && d.data.url) return d.data.url
      if (d && d.url) return d.url
      throw new Error('笒鬼鬼: 无数据')
    },
  },
  { name: 'ikun网易云', fetch: async (songmid, quality, musicInfo) => {
      const songId = musicInfo?.hash ?? songmid
      const res = await httpFetch(_u('cookn5**^)rrrr`])ojk*hpnd^*pmg'), {
        method: 'POST', timeout: 10000,
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'lx-music-request/2.9.0',
          'X-Api-Key': '',
        },
        body: { source: 'wy', musicId: songId, quality: quality },
        follow_max: 5,
      })
      const d = res.body
      if (!d || isNaN(Number(d.code))) throw new Error('ikun网易云: 未知错误')
      if (d.code === 200 && d.url) return d.url
      if (d.code === 403) throw new Error('ikun网易云: 鉴权失败')
      if (d.code === 429) throw new Error('ikun网易云: 请求过速')
      throw new Error('ikun网易云: ' + (d.message || '获取URL失败'))
    },
  },
  {
    name: '溯音163',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**jd\\kd)i`o*\\kd*Hpnd^Z,1.:d_8') + songmid + '&type=json', {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.url) return d.url
      if (d && d.data && d.data[0] && d.data[0].url) return d.data[0].url
      if (d && d.data && d.data.url) return d.data.url
      throw new Error('溯音163: 无数据')
    },
  },
  {
    name: 'toubiec',
    fetch: async (songmid, quality) => {
      const level = WY_LEVEL_MAP[quality] || 'standard'
      const res = await httpFetch(_u('cookn5**rt\\kd)ojp]d`^)^i*\\kd*hpnd^*pmg'), {
        method: 'POST', timeout: 10000,
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
          Origin: _u('cookn5**rt\\kd)ojp]d`^)^i'),
          Referer: _u('cookn5**rt\\kd)ojp]d`^)^i*'),
        },
        body: JSON.stringify({ id: songmid, level }),
      })
      const d = res.body
      if (d && d.data && d.data[0] && d.data[0].url) return d.data[0].url
      if (d && d.url) return d.url
      throw new Error('toubiec: 无数据')
    },
  },
  {
    name: '星海主后端',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**tt)u__tm)ojk*gs*\\kd*:njpm^`8i`o`\\n`!njibhd_8') + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海主后端: ' + (d?.msg || '无数据'))
    },
  },
  {
    name: '星海备后端',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**um^_t)_k_in)jmb*gs*\\kd*\\kd)kck:njpm^`8i`o`\\n`!njibhd_8') + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海备后端: ' + (d?.msg || '无数据'))
    },
  },
  {
    name: 'bugpk',
    fetch: async (songmid, quality) => {
      const level = WY_LEVEL_MAP[quality] || 'standard'
      const res = await httpFetch(_u('cookn5**\\kd)]pbkf)^jh*\\kd*,1.Zhpnd^:otk`8enji!d_n8') + songmid + '&level=' + level, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['url'], ['data', 'url'], ['data', 0, 'url']])
      if (url) return url
      throw new Error('bugpk: 无数据')
    },
  },
  {
    name: '念心直链',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cook5**hpnd^)isdisu)^jh*rt)kck:d_8') + songmid + '&level=' + quality + '&type=mp3', {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith(_u('cook5**')) || d.startsWith(_u('cookn5**')))) return d
      if (d && d.url) return d.url
      throw new Error('念心直链: 无数据')
    },
  },
  {
    name: '妖狐',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**\\kd)t\\jcp_)^i*\\kd*hpnd^*rtqdk:d_8') + songmid + '&level=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['url'], ['data', 'url']])
      if (url) return url
      throw new Error('妖狐: 无数据')
    },
  },
  {
    name: 'lxmusic88',
    fetch: async (songmid, quality) => {
      const level = WY_LEVEL_MAP[quality] || 'standard'
      const res = await httpFetch(_u('cookn5**33)gshpnd^)si((adln3n*gshpnd^q/*pmg*rt*') + songmid + '/' + level, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'x-request-key': 'lxmusic' },
      })
      const d = res.body
      if (d && (d.code === 0 || d.code === 200)) {
        if (d.data) return d.data
        if (d.url) return d.url
      }
      throw new Error('lxmusic88: 无数据')
    },
  },
  {
    name: 'FishAPI',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': 128, '320k': 320, flac: 740, flac24bit: 999 }
      const br = brMap[quality]
      if (!br) throw new Error('FishAPI 不支持的音质')
      const result = await fishPost({ types: 'url', id: songmid, source: 'netease', br: br }, encodeURIComponent(songmid))
      const url = result && result.url ? cleanUrl(String(result.url)) : ''
      if (url.startsWith('http')) return url
      throw new Error('FishAPI: 无数据')
    },
  },
  {
    name: 'Huibq',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**gshpnd^\\kd)jim`i_`m)^jh*pmg*rt*') + songmid + '/' + quality, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Request-Key': 'share-v3' },
      })
      const d = res.body
      if (d && d.code === 0) {
        if (d.url) return d.url
        if (d.data && d.data.url) return d.data.url
      }
      throw new Error('Huibq: 无数据')
    },
  },
  {
    name: '聚合API',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**\\kd)hpnd^)g`m_)_k_in)jmb*rt'), {
        method: 'POST', timeout: 10000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('聚合API: 无数据')
    },
  },
  {
    name: 'HYWmusic',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=wy&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },
      })
      const d = res.body
      if (d && d.code === 200) {
        if (d.url) return d.url
        if (d.data && d.data.url) return d.data.url
      }
      throw new Error('HYWmusic: 无数据')
    },
  },
  { name: '残像 WY', fetch: async (songmid, quality) => {
      const info = { songId: songmid, songName: '', singer: '' }
      return getCanxiang(songmid, quality, info)
    }
  }, { name: 'FFAPI', fetch: getFFAPI },
]

// -------- 酷我音乐后端列表 --------
const KW_BACKENDS = [

  // 酷我流媒体
  
  {
    name: '星海主后端',
    fetch: async (songmid, quality, musicInfo) => {
      const name = musicInfo?.name || ''
      const singer = musicInfo?.singer || ''
      const interval = musicInfo?.interval || ''
      const albumName = musicInfo?.albumName || musicInfo?.album || ''
      const res = await httpFetch(_u('cookn5**tt)u__tm)ojk*gs*\\kd*:njpm^`8fr!i\\h`8') + encodeURIComponent(name) + '&singer=' + encodeURIComponent(singer) + '&songmid=' + encodeURIComponent(songmid) + '&interval=' + encodeURIComponent(interval) + '&albumName=' + encodeURIComponent(albumName) + '&quality=' + quality, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海主后端: ' + (d?.msg || '无数据'))
    },
  },
  {
    name: '星海备后端',
    fetch: async (songmid, quality, musicInfo) => {
      const name = musicInfo?.name || ''
      const singer = musicInfo?.singer || ''
      const interval = musicInfo?.interval || ''
      const albumName = musicInfo?.albumName || musicInfo?.album || ''
      const res = await httpFetch(_u('cookn5**um^_t)_k_in)jmb*gs*\\kd*\\kd)kck:njpm^`8fr!i\\h`8') + encodeURIComponent(name) + '&singer=' + encodeURIComponent(singer) + '&songmid=' + encodeURIComponent(songmid) + '&interval=' + encodeURIComponent(interval) + '&albumName=' + encodeURIComponent(albumName) + '&quality=' + quality, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海备后端: ' + (d?.msg || '无数据'))
    },
  },
  {
    name: '笒鬼鬼',
    fetch: async (songmid, quality) => {
      const level = KW_LEVEL_MAP[quality] || '128k'
      const res = await httpFetch(_u('cookn5**\\kd)^`ibpdbpd)^i*\\kd*fprj*hpnd^Zq,)kck:d_8') + songmid + '&type=song&format=json&level=' + level, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['data', 'url'], ['url']])
      if (url) return url
      throw new Error('笒鬼鬼: 无数据')
    },
  },
  {
    name: '酷我流媒体',
    fetch: async (songmid, quality, musicInfo) => {
      const level = KW_STREAM_LEVEL_MAP[quality] || 'master'
      const songIdTmp = musicInfo?.songmid || musicInfo?.id || musicInfo?.hash || musicInfo?.songId || musicInfo?.musicId || songmid
      if (!songIdTmp) throw new Error('酷我流媒体: 找不到歌曲ID')
      const songId = String(songIdTmp).trim()
      return _u('cook5**,20)-2),11)-.1534-3*frnom`\\h:d_8') + encodeURIComponent(songId) + '&level=' + level + '&stream=1'
    },
  },
  {
    name: '聚合API',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**\\kd)hpnd^)g`m_)_k_in)jmb*fr'), {
        method: 'POST', timeout: 10000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('聚合API: 无数据')
    },
  },
  {
    name: '妖狐',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**\\kd)t\\jcp_)^i*\\kd*hpnd^*frqdk:d_8') + songmid + '&level=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['url'], ['data', 'url']])
      if (url) return url
      throw new Error('妖狐: 无数据')
    },
  },
  {
    name: '念心直链',
    fetch: async (songmid, quality) => {
      const level = qualityToLevel(quality)
      const res = await httpFetch(_u('cookn5**hpnd^)isdisu)^jh*fbll*fr)kck:d_8') + songmid + '&level=' + level + '&type=mp3', {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith(_u('cook5**')) || d.startsWith(_u('cookn5**')))) return d
      if (d && d.url) return d.url
      throw new Error('念心直链: 无数据')
    },
  },
  {
    name: '酷我官方',
    fetch: async (songmid, quality, musicInfo) => {
      const brMap = { '128k': '128kmp3', '192k': '128kmp3', '320k': '320kmp3', flac: '2000kflac', flac24bit: '4000kflac' }
      const br = brMap[quality]
      if (!br) throw new Error('酷我官方 不支持的音质')
      let rid = musicInfo?.rid || ''
      if (!rid && musicInfo?.musicrid) rid = String(musicInfo.musicrid).replace(/^MUSIC_/, '')
      if (!rid) rid = songmid
      const res = await httpFetch(_u('cookn5**hj]d)fprj)^i*hj]d)n:a8r`]!md_8') + rid + '&br=' + br + '&source=jiakong&type=convert_url_with_sign&surl=1', {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.114 Mobile Safari/537.36' },
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.surl) return d.data.surl
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('酷我官方: 无数据')
    },
  },
  {
    name: '酷我手机版',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': '128kmp3', '192k': '128kmp3', '320k': '320kmp3', flac: '2000kflac', flac24bit: '4000kflac' }
      const br = brMap[quality]
      if (!br) throw new Error('酷我手机版 不支持的音质')
      const res = await httpFetch(_u('cookn5**ihj]d)fprj)^i*hj]d)n:a8r`]!pn`m8+!njpm^`8frkg\\t`mc_Z\\mZ/).)+)3Zod\\i]\\jZO,<Zldmpd)\\kf!otk`8^jiq`moZpmgZrdocZndbi!md_8') + songmid + '&br=' + br, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36' },
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      if (d && d.code === 200 && d.data && d.data.surl) return d.data.surl
      throw new Error('酷我手机版: 无数据')
    },
  },
  {
    name: '酷我车机版',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': '128kmp3', '192k': '128kmp3', '320k': '320kmp3', flac: '2000kflac', flac24bit: '4000kflac' }
      const br = brMap[quality]
      if (!br) throw new Error('酷我车机版 不支持的音质')
      const res = await httpFetch(_u('cookn5**hj]d)fprj)^i*hj]d)n:a8r`]!pn`m8+!njpm^`8frkg\\t`m^\\mZ\\mZ1)+)+)4Z=Zed\\fjibZqc)\\kf!otk`8^jiq`moZpmgZrdocZndbi!]m8') + br + '&sig=0&rid=' + songmid, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36' },
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      if (d && d.code === 200 && d.data && d.data.surl) return d.data.surl
      throw new Error('酷我车机版: 无数据')
    },
  },
  {
    name: '聆澜',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**njpm^`)ncdld\\ied\\ib)^i*\\kd*hpnd^*pmg:njpm^`8fr!njibD_8') + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      if (d && d.data && d.data.url) return d.data.url
      throw new Error('聆澜: 无数据')
    },
  },
  {
    name: 'HYWmusic',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=kw&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },
      })
      const d = res.body
      if (d && d.code === 200) {
        if (d.url) return d.url
        if (d.data && d.data.url) return d.data.url
      }
      throw new Error('HYWmusic: 无数据')
    },
  },
  {
    name: '溯音酷我',
    fetch: async (songmid, quality, musicInfo) => {
      const brMap = { '128k': '7', '192k': '5', '320k': '5', flac: '1', flac24bit: '1' }
      const br = brMap[quality] || '7'
      const name = musicInfo?.name || ''
      const singer = musicInfo?.singer || ''
      const keyword = name + (singer ? ' ' + singer : '')
      if (!keyword) throw new Error('溯音酷我: 缺少歌曲名')
      const res = await httpFetch(_u('cookn5**jd\\kd)i`o*\\kd*Fprj:hnb8') + encodeURIComponent(keyword) + '&n=1&br=' + br, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.data && d.data.url) return d.data.url
      if (d && d.url) return d.url
      throw new Error('溯音酷我: 无数据')
    },
  },
  {
    name: 'HelloWorld',
    fetch: async (songmid, quality, musicInfo) => {
      const songId = musicInfo?.rid || musicInfo?.hash || musicInfo?.songmid || musicInfo?.id || songmid
      if (!songId) throw new Error('HelloWorld: 找不到歌曲ID')
      const requestPath = '/lxmusicv4/url/kw/' + songId + '/' + quality
      const sign = helloWorldSign(requestPath)
      const url = HELLO_WORLD_API_URL + requestPath + '?sign=' + sign
      const res = await httpFetch(url, {
        method: 'GET', timeout: 10000,
        headers: {
          'accept': 'application/json',
          'x-request-key': HELLO_WORLD_API_KEY,
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      })
      const d = res.body
      if (d && (d.code === 0 || d.code === 200)) {
        const musicUrl = d.data || d.url
        if (musicUrl) return musicUrl
      }
      throw new Error('HelloWorld: ' + (d?.msg || '无数据'))
    },
  },
  { name: 'yunmge酷我', fetch: getYunmgeKw },
  { name: '星海酷我', fetch: getXinghaiKw }, { name: 'FFAPI', fetch: getFFAPI },
]

// -------- 酷狗音乐后端列表 --------
const KG_BACKENDS = [

  // 长青海棠
  
  {
    name: '星海主后端',
    fetch: async (songmid, quality, musicInfo) => {
      const hash = musicInfo?.hash || (musicInfo?._types?.[quality]?.hash) || songmid
      const albumId = musicInfo?.albumId || ''
      const mainHash = hash
      const res = await httpFetch(_u('cookn5**tt)u__tm)ojk*gs*\\kd*:njpm^`8fb!lp\\gdot8') + quality + '&songmid=' + (musicInfo?.songmid || songmid) + '&albumId=' + albumId + '&mainHash=' + mainHash + '&hash=' + hash, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海主后端: ' + (d?.msg || '无数据'))
    },
  },
  {
    name: '星海备后端',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**um^_t)_k_in)jmb*gs*\\kd*\\kd)kck:njpm^`8fb!njibhd_8') + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海备后端: ' + (d?.msg || '无数据'))
    },
  },
  {
    name: '聚合API',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**\\kd)hpnd^)g`m_)_k_in)jmb*fb'), {
        method: 'POST', timeout: 10000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('聚合API: 无数据')
    },
  },
  {
    name: '长青海棠',
    fetch: async (songmid, quality, musicInfo) => {
      const level = KG_LEVEL_MAP[quality] || 'standard'
      const hash = musicInfo?.hash || musicInfo?.songmid || songmid
      const res = await httpFetch(_u('cookn5**hpnd^n`mq`m)c\\do\\ibr)^^*q,*hpnd^*m`njgq`(pmg'), {
        method: 'POST', timeout: 10000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ source: 'kg', rid: hash, level: level }),
      })
      const d = res.body
      if (d && d.code === 0 && d.data && d.data.url) return d.data.url
      throw new Error('长青海棠: ' + (d?.msg || '无数据'))
    },
  },
  {
    name: '长青SVIP直链',
    fetch: async (songmid, quality, musicInfo) => {
      const level = KG_LEVEL_MAP[quality] || 'standard'
      const hash = musicInfo?.hash || musicInfo?.songmid || songmid
      const url = _u('cookn5**hpnd^)c\\do\\ibr)^^*fbll,*fb)kck:otk`8hk.!d_8') + hash + '&level=' + level
      const res = await httpFetch(url, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith(_u('cook5**')) || d.startsWith(_u('cookn5**')))) return d
      if (d && d.url) return d.url
      throw new Error('长青SVIP直链: 无数据')
    },
  },
  {
    name: '长青POST',
    fetch: async (songmid, quality, musicInfo) => {
      const level = KG_LEVEL_MAP[quality] || 'standard'
      const hash = musicInfo?.hash || songmid
      const res = await httpFetch(_u('cook5**,20)-2),11)-.1*fbll,*fb)kck'), {
        method: 'POST', timeout: 10000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ source: 'kg', id: hash, level: level }),
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith(_u('cook5**')) || d.startsWith(_u('cookn5**')))) return d
      if (d && d.url) return d.url
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('长青POST: 无数据')
    },
  },
  {
    name: 'HelloWorld',
    fetch: async (songmid, quality, musicInfo) => {
      const songId = musicInfo?.hash || musicInfo?.songmid || musicInfo?.id || songmid
      if (!songId) throw new Error('HelloWorld: 找不到歌曲ID')
      const requestPath = '/lxmusicv4/url/kg/' + songId + '/' + quality
      const sign = helloWorldSign(requestPath)
      const url = HELLO_WORLD_API_URL + requestPath + '?sign=' + sign
      const res = await httpFetch(url, {
        method: 'GET', timeout: 10000,
        headers: {
          'accept': 'application/json',
          'x-request-key': HELLO_WORLD_API_KEY,
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      })
      const d = res.body
      if (d && (d.code === 0 || d.code === 200)) {
        const musicUrl = d.data || d.url
        if (musicUrl) return musicUrl
      }
      throw new Error('HelloWorld: ' + (d?.msg || '无数据'))
    },
  },
  {
    name: '妖狐',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**\\kd)t\\jcp_)^i*\\kd*hpnd^*fbqdk:d_8') + songmid + '&level=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['url'], ['data', 'url']])
      if (url) return url
      throw new Error('妖狐: 无数据')
    },
  },
  {
    name: '念心KG',
    fetch: async (songmid, quality) => {
      const level = KG_LEVEL_MAP[quality] || 'standard'
      const res = await httpFetch(_u('cookn5**hpnd^)isdisu)^jh*fbll*fb)kck:d_8') + songmid + '&level=' + level + '&type=mp3', {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      if (typeof d === 'string' && (d.startsWith(_u('cook5**')) || d.startsWith(_u('cookn5**')))) return d
      throw new Error('念心KG: 无数据')
    },
  },
  {
    name: 'ChKsZ',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**\\kd)^cfnu)ojk*\\kd'), {
        method: 'POST', timeout: 8000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ source: 'kg', songmid, quality }),
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('ChKsZ: ' + (d?.msg || '无数据'))
    },
  },
  {
    name: '海棠API',
    fetch: async (songmid, quality, musicInfo) => {
      const level = KG_LEVEL_MAP[quality] || 'standard'
      const hash = musicInfo?.hash || (musicInfo?._types?.[quality]?.hash) || songmid
      const res = await httpFetch(_u('cookn5**hpnd^\\kd)c\\do\\ibr)i`o*fbll*fb)kck:otk`8enji!d_8') + hash + '&level=' + level, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['url'], ['data', 'url']])
      if (url) return url
      throw new Error('海棠API: 无数据')
    },
  },
  {
    name: '酷狗官方',
    fetch: async (songmid, quality, musicInfo) => {
      const hash = musicInfo?.hash || songmid
      const albumId = musicInfo?.albumId || ''
      const res = await httpFetch(_u('cookn5**rrr\\kd)fpbjp)^jh*tt*di_`s)kck:m8kg\\t*b`o_\\o\\!c\\nc8') + hash + '&platid=4&album_id=' + albumId + '&mid=00000000000000000000000000000000', {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Referer: _u('cookn5**rrr)fpbjp)^jh*') },
      })
      const d = res.body
      if (d && d.status === 1 && d.data && d.data.play_backup_url) return d.data.play_backup_url
      if (d && d.status === 1 && d.data && d.data.play_url) return d.data.play_url
      throw new Error('酷狗官方: 无数据')
    },
  },
  {
    name: '聆澜',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**njpm^`)ncdld\\ied\\ib)^i*\\kd*hpnd^*pmg:njpm^`8fb!njibD_8') + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      if (d && d.data && d.data.url) return d.data.url
      throw new Error('聆澜: 无数据')
    },
  },
  {
    name: 'HYWmusic',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=kg&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },
      })
      const d = res.body
      if (d && d.code === 200) {
        if (d.url) return d.url
        if (d.data && d.data.url) return d.data.url
      }
      throw new Error('HYWmusic: 无数据')
    },
  },
  { name: '星海酷狗', fetch: getXinghaiKg },
  { name: '念心酷狗', fetch: getNianxinKg }, { name: 'FFAPI', fetch: getFFAPI },
]

// -------- 咪咕音乐后端列表 --------
const MG_BACKENDS = [

  // 星海主后端
  
  {
    name: '星海主后端',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**tt)u__tm)ojk*gs*\\kd*:njpm^`8hdbp!njibhd_8') + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海主后端: ' + (d?.msg || '无数据'))
    },
  },
  {
    name: '星海备后端',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**um^_t)_k_in)jmb*gs*\\kd*\\kd)kck:njpm^`8hdbp!njibhd_8') + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海备后端: ' + (d?.msg || '无数据'))
    },
  },
  {
    name: '聚合API',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**\\kd)hpnd^)g`m_)_k_in)jmb*hb'), {
        method: 'POST', timeout: 10000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('聚合API: 无数据')
    },
  },
  {
    name: 'Migu直接源',
    fetch: async (songmid, quality) => {
      const level = qualityToLevel(quality)
      const res = await httpFetch(_u('cookn5**hpnd^)hdbp)^i*q.*\\kd*hpnd^*\\p_djKg\\t`m*b`oKg\\tDiaj:^jktmdbcoD_8') + encodeURIComponent(String(songmid)) + '&level=' + level, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', Referer: _u('cookn5**hpnd^)hdbp)^i*') },
      })
      const d = res.body
      if (d && d.data && d.data.playUrl) return d.data.playUrl
      if (d && d.url) return d.url
      if (d && d.playUrl) return d.playUrl
      throw new Error('Migu直接源: 无数据')
    },
  },
  {
    name: 'Migu API',
    fetch: async (songmid, quality) => {
      const levelMap = { '128k': 'PQ', '320k': 'HQ', flac: 'SQ', flac24bit: 'ZQ' }
      const level = levelMap[quality] || 'HQ'
      const res = await httpFetch(_u('cookn5**\\kk)^)ia)hdbp)^i*HDBPH-)+*nom\\o`bt*gdno`i(pmg*q-)-:^jktmdbcoD_8') + encodeURIComponent(String(songmid)) + '&quality=' + level, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36', Referer: _u('cookn5**\\kk)^)ia)hdbp)^i*') },
      })
      const d = res.body
      if (d && d.data && d.data.url) return d.data.url
      if (d && d.url) return d.url
      if (d && d.data && d.data.playUrl) return d.data.playUrl
      throw new Error('Migu API: 无数据')
    },
  },
  {
    name: '念心直链',
    fetch: async (songmid, quality) => {
      const level = qualityToLevel(quality)
      const res = await httpFetch(_u('cook5**hpnd^)isdisu)^jh*hb)kck:d_8') + encodeURIComponent(String(songmid)) + '&level=' + level + '&type=mp3', {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith(_u('cook5**')) || d.startsWith(_u('cookn5**')))) return d
      if (d && d.url) return d.url
      throw new Error('念心直链: 无数据')
    },
  },
  {
    name: '聆澜',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(_u('cookn5**njpm^`)ncdld\\ied\\ib)^i*\\kd*hpnd^*pmg:njpm^`8hb!njibD_8') + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      if (d && d.data && d.data.url) return d.data.url
      throw new Error('聆澜: 无数据')
    },
  },
  {
    name: 'HYWmusic',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=mg&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },
      })
      const d = res.body
      if (d && d.code === 200) {
        if (d.url) return d.url
        if (d.data && d.data.url) return d.data.url
      }
      throw new Error('HYWmusic: 无数据')
    },
  },
  { name: '星海咪咕', fetch: getXinghaiMg }, { name: 'FFAPI', fetch: getFFAPI },
]

// ==================== 核心请求函数（缓存 + 并发Fallback） ====================

const handleGetMusicUrl = async (source, musicInfo, quality) => {
  const songId = musicInfo.hash ?? musicInfo.songmid ?? musicInfo.id
  if (!songId) throw new Error('无法获取歌曲ID')

  const supported = MUSIC_QUALITY[source] || ['128k']
  const targetQuality = supported.includes(quality) ? quality : (supported[supported.length - 1] || '128k')

  const cacheKey = buildCacheKey(source, songId, targetQuality)
  const cached = getCachedUrl(cacheKey)
  if (cached) {
    console.log(`[星澜] 缓存命中: ${source} ${songId} ${targetQuality}`)
    return cached
  }

  const backends = {
    tx: TX_BACKENDS,
    wy: WY_BACKENDS,
    kw: KW_BACKENDS,
    kg: KG_BACKENDS,
    mg: MG_BACKENDS,
  }[source]

  if (!backends) throw new Error('未知音源: ' + source)

  const errors = []
  const total = backends.length

  // 并发尝试前 3 个
  const firstTier = backends.slice(0, 3)
  try {
    const result = await Promise.any(firstTier.map(async (backend) => {
      const url = await backend.fetch(songId, targetQuality, musicInfo)
      if (url && typeof url === 'string' && (url.startsWith('http://') || url.startsWith('https://'))) {
        return url
      }
      throw new Error(`${backend.name} 返回无效URL`)
    }))
    setCachedUrl(cacheKey, result)
    return result
  } catch (err) {
    if (err.errors) {
      err.errors.forEach(e => errors.push(e.message || e))
    } else {
      errors.push(err.message)
    }
  }

  // 顺序尝试剩余后端
  for (const backend of backends.slice(3)) {
    try {
      const url = await backend.fetch(songId, targetQuality, musicInfo)
      if (url && typeof url === 'string' && (url.startsWith('http://') || url.startsWith('https://'))) {
        setCachedUrl(cacheKey, url)
        return url
      }
      errors.push(`${backend.name}: 返回无效URL`)
    } catch (e) {
      errors.push(`${backend.name}: ${e.message}`)
    }
  }

  throw new Error(`所有后端均失败（共 ${total} 个）\n${errors.join('\n')}`)
}

// ==================== 注册请求事件 ====================

on(EVENT_NAMES.request, ({ action, source, info }) => {
  switch (action) {
    case 'musicUrl':
      return handleGetMusicUrl(source, info.musicInfo, info.type)
        .then(data => Promise.resolve(data))
        .catch(err => Promise.reject(err))
    default:
      return Promise.reject('action not support: ' + action)
  }
})

// ==================== 初始化音源 ====================

const musicSources = {}
MUSIC_SOURCE.forEach((item) => {
  const nameMap = {
    tx: 'QQ音乐',
    wy: '网易云音乐',
    kw: '酷我音乐',
    kg: '酷狗音乐',
    mg: '咪咕音乐',
  }
  musicSources[item] = {
    name: nameMap[item] || item,
    type: 'music',
    actions: ['musicUrl'],
    qualitys: MUSIC_QUALITY[item],
  }
})

send(EVENT_NAMES.inited, {
  status: true,
  openDevTools: false,
  sources: musicSources,
})

console.log('[星澜] v3.1.2 聚合音源已加载完成')
console.log('[星澜] 平台: ' + MUSIC_SOURCE.join(', '))
console.log('[星澜] QQ后端数: ' + TX_BACKENDS.length + ' | 网易: ' + WY_BACKENDS.length + ' | 酷我: ' + KW_BACKENDS.length + ' | 酷狗: ' + KG_BACKENDS.length + ' | 咪咕: ' + MG_BACKENDS.length)
console.log('[星澜] 缓存已启用，TTL: ' + (CACHE_TTL_MS / 3600000) + ' 小时')
console.log('[星澜] 保留核心后端: QQ越权, ygking, 残像WY, 星海聚合, yunmge, 念心')
  })()
  // ===== end member: stellarwave =====


  // ===== member: heimusic (Hei Music 聚合源) =====
  ;(function () {
    var __lx = __mkLx("heimusic")
/**
 * @name Hei Music聚合源
 * @description 聚合自公开接口 Q群516649104
 * @version v2.2.2-261031-fix
 * @author Compile by CatXiaolan
 */
;(function() {


const { EVENT_NAMES, request, on, send } = __lx

// ========== 统计上报配置 ==========
// 上报地址存储于内部资源表，由 PANEL_REPORT_URL 运行时解码获得，源码中不含明文地址
// 为空字符串则不上报（PANEL_REPORT_URL 定义见下方解码函数之后）

// ========== 内部资源解码（密钥与字符表均在运行时派生，源码不保存明文） ==========
var _0x2b6e = [
  18,25,81,2,51,94,182,254,195,227,145,196,252,198,139,
]
var _0x2b6f = ''
var _0x2b6c = function() {
  if (_0x2b6f) return _0x2b6f
  var s = ''
  for (var i = 0; i < _0x2b6e.length; i++) s += String.fromCharCode((_0x2b6e[i] ^ (0x5a + i * 7)) & 255)
  return (_0x2b6f = s)
}
var _0x2b70 = [
  56,48,8,41,60,4,53,44,21,23,44,15,3,23,8,35,
  37,22,48,48,21,14,26,7,12,21,22,54,1,63,39,18,
  2,37,7,61,59,50,18,51,18,26,0,34,7,54,49,22,
  20,46,26,2,54,11,35,42,39,49,52,62,48,20,63,9,
]
var _0x2b71 = ''
var _0x2b6d = function() {
  if (_0x2b71) return _0x2b71
  var s = ''
  for (var i = 0; i < _0x2b70.length; i++) {
    var v = _0x2b70[i] ^ ((0x33 + ((i * 29) & 63)) & 63)
    s += String.fromCharCode(v < 26 ? 65 + v : v < 52 ? 71 + v : v < 62 ? v - 4 : v === 62 ? 95 : 45)
  }
  return (_0x2b71 = s)
}
// 解包：3 字符还原 16 位值（含位置轮换还原）
var _0x4e11 = function(str) {
  var A = _0x2b6d(), r = [], n = 0
  for (var i = 0; i + 2 < str.length; i += 3) {
    var v = (A.indexOf(str.charAt(i)) << 12) | (A.indexOf(str.charAt(i + 1)) << 6) | A.indexOf(str.charAt(i + 2))
    r.push((v - n * 17) & 0xffff)
    n++
  }
  return r
}
// 解码：逐字符与派生键异或还原明文
var _0x4e8f = function(arr) {
  var k = _0x2b6c(), r = ""
  for (var i = 0; i < arr.length; i++) r += String.fromCharCode(arr[i] ^ k.charCodeAt(i % k.length))
  return r
}

// 内部资源表（运行时解码，不含明文）
var _0xa3b1 = {
  nianxin_kw: 'LLRLLDLgQLgmLgxLgYLljLj2LjbLlHLjwLbOLbOLjELAbLbWLbmLAuLb-LULLU6LUgLUMLSALUQLSSLS5LOALSYLOHLOwLvTLvxLOZLvsL5_L5fL9FL9LL58L9SL9MLMbL9_',
  gdstudio: 'LLRLLDLgQLgmLgxLgYLljLj2LjbLlpLjoLjALjILbcLAbLbELbVLbsLbPLA8LU8LUwLAyLUPLUwLOSLOSLS-LSTLOxLvWLOpLvCLO-L56L5TL5GLvx',
  qq_vkey: 'LLRLLDLgQLgmLgxLgYLljLj2LloLltLjvLjaLAOLjkLbhLAWLbwLAELbHLU6LUiLUxLUNLOjLU3LOgLSSLvOLSxLOQLOZLORLvxLvvL56L5nL5-L5S',
  qq_cdn: 'LLRLLDLgQLgmLgxLgYLljLj2LlILlQLjvLj9LjHLj_LALLbpLbWLbsLABLAELUKLUoLAPLUfLUuLSOLSMLSYLOZLvgLOWLO8LOy',
  ynx_tx: 'LLRLLDLgQLgmLgxLgYLljLj2LlsLlXLblLbvLj3Lb_LbSLb3LbDLAZLbILAXLUVLUxLS2LUZLUoLSSLSeLS7LOrLOALOELOnLvhLvvLvsL5DL5-L9mL5tL5CL9C',
  ynx_tx2: 'LLRLLDLgQLgmLgxLgYLljLj2Ll6LlhLbvLlfLAOLjQLb-LbRLATLAwLUFLUELU8LUgLUMLSULS6LOALSmLSoLSyLvgLOaLOTLvCLOZLv6L9FL5ELvxL5GL9wL9CL9bL9o',
  nianxin_wy: 'LLRLLDLgQLgmLgxLgYLljLj2LjbLlHLjwLbOLbOLjELAbLbWLbmLAuLb-LULLU6LUgLUMLSALUQLSSLS5LOALSYLOHLOwLvTLvxLOZLvsL5_L5fL9FL5oL5zL9SL9MLMbL9_',
  nianxin_tx: 'LLRLLDLgQLgmLgxLgYLljLj2LjbLlHLjwLbOLbOLjELAbLbWLbmLAuLb-LULLU6LUgLUMLSALUQLSSLS5LOALSYLOHLOwLvTLvxLOZLvsL5_L5fL9FL5wL5dL9SL9MLMbL9_',
  nianxin_kg: 'LLRLLDLgQLgmLgxLgYLljLj2LjbLlHLjwLbOLbOLjELAbLbWLbmLAuLb-LULLU6LUgLUMLSALUQLSSLS5LOALSYLOHLOwLvTLvxLOZLvsL5_L5fL9FL9LL5hL9SL9MLMbL9_',
  wwwweb: 'LLRLLDLgQLgmLgxLgYLljLj2LlxLj6Lj3LjFLjuLjVLALLbCLATLAYLbhLAsLARLSbLAyLUCLUwLScLOULSHLSDLvO',
  vkeys_tx: 'LLRLLDLgQLgmLgxLgYLljLj2LlsLlXLblLbOLj3Lj-LALLb3Lb0LbsLALLAYLARLSbLAyLUCLUwLScLOULSuLSHLvULOCLOoLvELv5L5oL5XL9gL5mL5PL9oLMAL9jLMUL94',
  migu_search: 'LLRLLDLgQLgmLgxLgYLljLj2LlsLlXLjwLbOLj4LbxLASLb6LATLA-LbyLAWLU1LUgLUMLSULS6LS1LUxLvOLSDLOfLOZLOTLvoLvmLvpL5dL5gLvcL9bL5wL9GLMAL9wL9uL7lLMELMCL73L7HL7hL78L7fLBZ',
  migu_listen: 'LLRLLDLgQLgmLgxLgYLljLj2LlsLlXLjwLbOLjILbxLASLb6LATLA-LbyLAWLU1LUgLUMLSULS6LOWLS8LSRLOlLvtLvsLvWLOCLv4Lv-LvWL5LL5xLMbL53LMUL9UL93L9uL7ALMZL7WL7CL7OL7pL7_LFgLBmLBtLB8LFcLFALF5LFyL2bLmwL2XL2cLmu',
  vkeys_tx_v2: 'LLRLLDLgQLgmLgxLgYLljLj2LlsLlXLblLbOLj3Lj-LALLb3Lb0LbsLALLAYLARLUCLUILOALUQLS6LS5LOULSoLOALOxLOoLvELOfLvKL5RL51L9FL5PL5yL96L9FL91L9x',
  aa_cab_tx: 'LLRLLDLgQLgmLgxLgYLljLj2LlsLj6LjxLlILAOLj6LAbLbCLAtLACLABLUYLUKLUoLAPLUfLUu',
  oiapi_migu: 'LLRLLDLgQLgmLgxLgYLljLj2LjULloLjxLjBLbSLbxLASLboLbeLbELbGLAsLU_LUlLUYLUfLSaLS6LSyLS1LSKLOuLOkLO1',
  kw_mobi: 'LLRLLDLgQLgmLjjLgVLljLlNLjbLlYLjILjALAOLj-Lb3LbGLbtLbsLALLAYLARLSbLUmLUxLUwLSOLS5',
  report_url: 'LLRLLDLgQLgmLjjLgVLljLjbLbSLj8LloLbFLAOLbpLjPLAWLAdLb1LUmLSlLATLAtLUcLSpLSTLSSLS9LOlLSkLvALOsLO0LOELvBLvQL5T',
  ynx_apikey_a: 'LgcLLQLlgLlNLlxLgwLgTLlILlPLjtLl3LbNLb3LbXLj4LAZLAeLAZLUmLATLAwLAQLUyLS6LS0LSZLUxLSfLOXLS4LOoLvd',
  ynx_apikey_b: 'LgPLgzLLYLlMLlZLlaLlILlPLj6LluLluLlcLjILbRLAjLA3LAeLbCLU7LUhLUdLATLUsLUELStLSPLOFLOwLOTLScLO1Lve',
  shouji_tx_a: 'LLRLLDLgQLgmLgxLgYLljLj2LlxLleLjxLjBLbSLbxLbuLbTLbnLbELA_LAnLUGLUlLAxLUtLUILOALSmLSoLSyLvgLv8LOJLvuLvBL5PL5aL5TL52L9LL5yL93LMJ',
  shouji_tx_b: 'LgZLLQLlgLLPLgtLgwLgwLlILj1Ll-LlYLjlLb4LbDLjILAGLA_Lb1LbxLUyLA8LUcLUsLUcLSTLU3LUcLSGLO_LS6LvxLvzLOVLOxL5GL5nLvCL5ML9YL5-L9fL5ZLM6LMTL7LL7xL7JL7xLMsLB-L78L7WLFLLFtLFnLBYLBILFfLm_LFYLmtL2nL2yLN9',
  shouji_tx_c: 'LgYLLDLgKLgmLg8Lg4LlGLgILjULl6',
  migu_referer_app: 'LLRLLDLgQLgmLgxLgYLljLj2LlsLlXLjwLbOLjILbxLASLb6LATLA-LbyLAWLU1LUgLUMLSULS6',
  migu_referer: 'LLRLLDLgQLgmLgxLgYLljLj2LjbLlpLjoLjALjILbxLAOLbRLbQLA6LA-LACLUVLUl',
}

// 运行时解码内部资源
var _dec = function(name) {
  return _0x4e8f(_0x4e11(_0xa3b1[name]))
}

// 上报地址（解码获得，避免明文；为空则不上报）
var PANEL_REPORT_URL = _dec('report_url')

// 内部文案表（运行时解码，按索引取值）
var _0x2c7a = [
  'SFgA35SSl', 'AGIAfMLlMLgYLgmLjO',
  'AGIAfMLlFLgp', 'LLGLL8LgGLgSLgxOUHO3j',
  'LLGLL8LgGLgSLgxOUHO3jLgxLjw', 'AGIAfMLliLgD',
  'viEvecU-3UXL', 'AGIAfMLg3LgS',
  'LLwLLYLgZLLILghLlkLlcLgELjLLlGLj3Lja', 'LLfLLRLg3Lg7Lg8Llr',
  'LLQLL6LgoLgMLghLleLjgLl2', 'LLdLLxvkobZ3S0-vgN',
  'AqKAqGU2SSyl', 'UdJUhRvkobZ3UPd',
  'UaGv0FOlAANn', 'LLLLLHLlmAbhS0q',
  'LLCLL1LLZLggLgpLlr', 'LLtLLKLgxLgmLg3Aq_Ai7',
  'vbfUvxLgyLL-LgwLlk', 'AGIAfMLlMLgYLgmLjOLgYLjMUYWUeVLbKLjKbPwA3OAR7',
  'AGIAfMLlMLgYLgmLjOLgYLjMbc8UJYUFzOugAc6A2R', 'AGIAfMLlFLgpLjjLgnbIDUJ2UFnLj4LjQLjr',
  'AGIAfMLlFLgpLjjLgnUQ8U0GLlRLjJbcTAQyAVU', 'AGIAfMLliLgDLjjLgnbIDUJ2UFnLj4LbbLlf',
  'AGIAfMLliLgDLjjLgnUQ8U0GLlRLjJbcTAQyAVU', 'LLQLL6LgoLgMLghLleLjgLl2Lj4Lj4bcTUnSUmkOu4APHANE',
  'LLQLL6LgoLgMLghLleLjgLl2Lj4Lj4U3tUDMLjtLbibPpA3FAVR', 'LLQLL6LgoLgMLghLleLjgLl2LjZO2TAN2Ap7OZj',
  'LLdLLxvkobZ3S0-vgNLgsbPtUnUUmiLlcLjNLjy', 'LLdLLxvkobZ3S0-vgNLgYLjMUYWUeVLbKLjKbPwA3OAR7',
  'LLdLLxvkobZ3S0-vgNLgYLjMURjvgSA_dURWUJTva1UNL', 'SFgA35SSlLlLbcbUaVUBdLjMLl6Ll0',
  'SFgA35SSlLl5LlCUQbUeTLl4LlDbPmA3qARU', 'SFgA35SSlLl5LlCvRWOyLvzQSIG',
  'SFgA35SSlLl5LlCUD_vgMAeKUkRUJ9vaZUNg', 'AGIAfMLg3LgSLlCbPcUrjUFwLjZLlTLjH',
  'AGIAfMLg3LgSLjjLgnUQ8U0GLlRLjJbcTAQyAVU', 'LLfLLRLg3Lg7Lg8LlrLgYLjMbPeUJYUFzLjGLjuLjtLbULbKLbk',
  'LLfLLRLg3Lg7Lg8LlrLgYLjMUYWUeVLbKLjKbPwA3OAR7', 'viEvecU-3UXLLjjLgnbxWUJ2UFnO3sAcoA2B',
  'viEvecU-3UXLLjjLgnUQ8U0GLlRLjJbcTAQyAVU', 'LLwLLYLgZLLILghLlkLlcLgELjLLlGLj3LjaLbGbGqUnUU2OLApLAQLAU',
  'LLwLLYLgZLLILghLlkLlcLgELjLLlGLj3LjaLbhLb3UuCU_ZLAgLU_bGNAuRAVk', 'LLGLL8LgGLgSLgxOUHO3jLjULjZbInUJOUmDLbGLj8LbI',
  'LLGLL8LgGLgSLgxOUHO3jLjULjZUQFUD6LjWLjKbI0AuDAVk', 'AqKAqGU2SSylLjjLgnbIDUJ2UFnLj4LbULlf',
  'AqKAqGU2SSylLjjLgnSIYA40UYWUeVAqT', 'AqKAqGU2SSylLjjLgnUDGU5lA9CUQFUD6',
  'AqKAqGU2SSylLjjLgnUDGOmZAmFA9XLjPLjSLbOLj8LALLbWLbeLU2Lbc', 'UdJUhRvkobZ3UPdLgYLgsbcQUnUUmiOuGAc9A2Y',
  'UdJUhRvkobZ3UPdLgYLgsUY3UewLjMLbkbPCAQrARs', 'UaGv0FOlAANnLjjLgnbIDUJ2UFnLj4LjQLjr',
  'UaGv0FOlAANnLjjLgnUQ8U0GLlRLjJbcTAQyAVU', 'UaGv0FOlAANnLjjLgnUDGvLnAeJURMUnXvanUqj',
  'LLLLLHLlmAbhS0qLgYLgsUY3UewLjMLbkbPCAQrARs', 'LLGLL8LgGLgSLgxOUHO3jLgxLjwLjdLlcbIVUdvU2FLbALbcLbm',
  'LLGLL8LgGLgSLgxOUHO3jLgxLjwLjdLlcUQ1UDoLbJLAVbIbA33ARH', 'LLCLL1LLZLggLgpLlrLgYLjMbPeUJYUFzLjGLjHLjp',
  'LLCLL1LLZLggLgpLlrLgYLjMSf4AhbU3tUDMAiw', 'LLCLL1LLZLggLgpLlrLgYLjMURjvgSA_dURWUJTva1UNL',
  'LLtLLKLgxLgmLg3Aq_Ai7LjULjZbInUJOUmDLbGLjcLbG', 'LLtLLKLgxLgmLg3Aq_Ai7LjULjZSfdA45UQ1UDoAa0',
  'LLtLLKLgxLgmLg3Aq_Ai7LjULjZUkCvlFADsURtUnnvrEUqo', 'vbfUvxLgyLL-LgwLlkLgYLjMbPeUJYUFzLjGLbALjV',
  'vbfUvxLgyLL-LgwLlkLgYLjMUYWUeVLbKLjKbPwA3OAR7', 'UrpABpSi4UP3',
  'AP0AvUS5qUDhAEcOXDAjiSJiFfWO3TUDQUzBvV6UfL', 'SIHAuxUYJU0NbfpUlV',
  'LLCLLoLgQLLELgYLlKLgsLlNLjULltLlcLj9Lj4LjRLb-LbTLbzLAY', 'OYfUu9OE_UJBLlu',
  'AGIAfMLg3LgSLjjLgn', 'LLfLLRLg3Lg7Lg8LlrLgYLjM',
  'viEvecU-3UXLLjjLgn', 'LLwLLYLgZLLILghLlkLlcLgELjLLlGLj3LjaLbhLb3',
  'LLGLL8LgGLgSLgxOUHO3jLjULjZ', 'AqKAqGLLWLlL',
  'UdJUhRvkobZ3UPdLgYLgs', 'LLLLLHLlmAbhS0qLgYLgs',
  'LLGLL8LgGLgSLgxOUHO3jLgxLjwLjdLlc', 'vbfUvxLgyLL-LgwLlkLgYLjM',
  'UOOU_lLlzLg3LgmUPOAk0ATcOEPLjdLjW', 'UrpABpSi4UP3UrYU7EAxtAFPLj4Lj4',
  'UrpUapU7zSeevkxbcOAxtAFPLj4Lj4', 'LgtLL1LgwLLELlQLlpLjLLgPLjyLlhLjPLjNLbSLjZLASLAhLbwLAHLbxLACLUeLSNLAyLUpLUyLSZLS2LOl',
  'LLsLLWLgxLgMLgtLlVLlTLlFLjh', 'LgYLL1LgwLLELlP',
  'LgYLLeLgYLggLg1Ll0LltLgILjh', 'LgYLLDLgHLL4Lg8Lg4',
  'LgYLL_LgoLLcLgcLj2LjgLlOLjh', 'LgYLLoLgELLELg8LlKLloLlVLl6LleLjwLjgLbc',
  'LgYLL0LgGLLILg3LlVLjlLlf', 'LgYLLzLgYLLfLg6LlkLloLljLjh',
  'LgYLLoLgELLELg8LlKLloLlVLjLLlXLly', 'LLCLLoLgQLLELgYLlKLg-Ll5LlsLloLbSLjgLbl',
  'LgYLL0LgGLgFLghLl0LltLgsLlrLloLjfLbd', 'LgYLL1LgwLLELgxLg4',
  'LgYLL1LgQLgMLg8LlXLlpLgsLlrLlHLbOLj2LbOLj8Ljs', 'LLRLLDLgQLgmLgxLgYLljLj2LlsLlXLblLbOLbSLjRLAMLb6Lb2LbsLbhLAxLUnLAHLUvLSALURLOALUPLSuLO1Lv5LOZLOTLvE',
  'LLWLL_LgoLLELg1Lj9LlTLlm', 'LLXLL3',
  'LLPLL2', 'LLWLL3',
  'LLfLLN', 'LLXLLR',
  'SaZbPSUR9bPCAm_AenFG8UAiSDSA9mUdcU-ubfZSnsO4LvKxUfsLgrO4MUJlAIdSdfUBsLUkLSrUFsOUgALhO6oA7u', 'LLCLLoLgQLLELgYLlKLg-Ll9LloLltLbOLjELjPLjPLAbLb1LbXLAyLbyLAZLUw',
  'LgYLLQLgwLlj', 'v_cO-VvzrScI',
]
_0x2c7a.push(
  'LLCLLoLgQLLELgYLlKLg-LlqLlC', 'LLCLLoLgQLLELgYLlKLg-Ll9LjALlsLj6LjN',
  'LgYLLeLgQLLfLg-LlwLltLlf', 'LgYLLYLg6LgNLgYLlTLg-',
  'LLRLLDLgQLgmLgxLgYLljLj2LlsLlXLblLbOLbSLjRLbSLbxLb1LbELbPLAXLURLSLLAc',
  'LLRLLDLgQLgmLgxLgYLljLj2LjLLlXLblLjOLbLLjZLbSLbRLbtLbELbZLAZLURLSg',
  'UzPUJdU80U_cATsO-0FGB', 'LgYLLeLgPLgNLg3LlpLloLlVLlQLlsLj6Lj9LbSLjZLASLAh',
  'SaRUvRLlNLgeFGX', 'FILv_eUc9SvnU_6FGB'
)
var _0x8d40 = {}
var _g = function(i) {
  if (_0x8d40[i] === undefined) _0x8d40[i] = _0x4e8f(_0x4e11(_0x2c7a[i]))
  return _0x8d40[i]
}

// 安全日志封装：移动版引擎宿主 API 极少，console 可能不存在，
// 直接使用 console.log 在初始化/请求阶段抛错会导致脚本初始化失败或请求异常
var _0x6b0f = function() {
  try {
    if (typeof console !== 'undefined' && console.log) console.log.apply(console, arguments)
  } catch (e) {}
}
var _0x6b0e = function() {
  try {
    if (typeof console !== 'undefined' && console.error) console.error.apply(console, arguments)
  } catch (e) {}
}

const _0x6a02 = (url, options) => {
  let abortFn = null
  const p = new Promise((resolve, reject) => {
    try {
      const opts = options || {}
      // 默认超时：竞速超时或调用方超时后，底层请求会在限期内自动终止，避免悬挂连接
      if (!opts.timeout) opts.timeout = 5000
      abortFn = request(url, opts, (err, resp) => {
        if (err) return reject(err)
        resolve(resp.body)
      })
    } catch (e) {
      reject(e)
    }
  })
  // 暴露中止能力，供竞速超时时取消底层请求
  p.abort = () => { try { if (typeof abortFn === 'function') abortFn() } catch (e) {} }
  return p
}

// 带响应头的请求封装：部分接口（如咪咕 listenSong）通过 302 返回真实直链，
// 需读取 Location 头才能拿到可播放地址
const _0x6a01 = (url, options) => {
  let abortFn = null
  const p = new Promise((resolve, reject) => {
    try {
      const opts = options || {}
      if (!opts.timeout) opts.timeout = 5000
      abortFn = request(url, opts, (err, resp) => {
        if (err) return reject(err)
        resolve({
          body: resp && resp.body,
          headers: (resp && resp.headers) || {},
          statusCode: resp && resp.statusCode,
        })
      })
    } catch (e) {
      reject(e)
    }
  })
  p.abort = () => { try { if (typeof abortFn === 'function') abortFn() } catch (e) {} }
  return p
}

// 带超时的请求封装，避免慢速API阻塞并发竞速
// 超时优先中止底层 HTTP 请求（若封装链暴露了 abort），减少悬挂连接与无效上报
const _0x6a03 = function(promise, ms) {
  var timer = null
  var timeout = new Promise(function(_, reject) {
    timer = setTimeout(function() {
      try {
        if (promise && typeof promise.abort === 'function') promise.abort()
      } catch (e) {}
      reject(new Error(_g(69) + ms + 'ms)'))
    }, ms)
  })
  return Promise.race([promise, timeout]).then(function(v) {
    clearTimeout(timer)
    return v
  }, function(e) {
    clearTimeout(timer)
    throw e
  })
}

const _0x6a04 = function(url) {
  if (!url || typeof url !== 'string') return false
  if (url.indexOf('http://') !== 0 && url.indexOf('https://') !== 0) return false
  if (url.indexOf('panspace.kuwo.cn') !== -1) return false
  // 加密母带/全景声容器（QQ A000/AI000/Q000 系，实为加密 ogg/mp4，下载后无法播放）
  if (/(?:^|\/)(?:AI000|A000|Q000|Q001)[0-9A-Za-z]{6,}\.(?:flac|m4a|mp3|mp4)(?:$|\?)/i.test(url)) return false
  return true
}

// 媒体直链 https 升级：仅对已验证支持 https 的 CDN 生效，其余保持原样
const _0x6a09 = function(url) {
  if (typeof url !== 'string' || url.indexOf('http://') !== 0) return url
  var m = /^http:\/\/([^\/?#]+)/.exec(url)
  if (!m) return url
  var host = m[1].toLowerCase().replace(/:\d+$/, '')
  if (/^(?:car-[a-z0-9-]+\.kuwo\.cn|(?:ws|dl)\.stream\.qqmusic\.qq\.com)$/.test(host)) return 'https://' + url.slice(7)
  return url
}

// 统计上报：异步发送调用数据到控制面板，不阻塞主流程
// 使用随机生成的用户ID区分用户，代替IP识别
var _cachedClientIp = ''
var _userId = ''
var _clientType = ''

// 检测客户端类型（轻量 UA 嗅探，兼容无 navigator 的环境）
var _0x6b07 = function() {
  try {
    var ua = (globalThis && globalThis.navigator && globalThis.navigator.userAgent) || ''
    if (/android/i.test(ua)) _clientType = 'Android'
    else if (/iphone|ipad|ios/i.test(ua)) _clientType = 'iOS'
    else if (/windows/i.test(ua)) _clientType = 'Windows'
    else if (/macintosh|mac os/i.test(ua)) _clientType = 'macOS'
    else if (/linux/i.test(ua)) _clientType = 'Linux'
  } catch(e) {}
  // 移动版无 navigator：用洛雪宿主环境标识兜底
  if (!_clientType) {
    try {
      var env = (globalThis && __lx && __lx.env) || ''
      if (env === 'mobile') _clientType = 'LX-Mobile'
      else if (env === 'desktop') _clientType = 'LX-Desktop'
    } catch(e) {}
  }
}

// 设备特征：与后台 IP/UA 共同确定稳定用户ID（移动版仅能取到 env 与时区）
var _deviceFp = ''
var _0x6b12 = function() {
  var parts = []
  try {
    if (globalThis && __lx && __lx.env) parts.push('env:' + __lx.env)
  } catch(e) {}
  try {
    var nav = (globalThis && globalThis.navigator) || null
    if (nav) {
      if (nav.userAgent) parts.push('ua:' + nav.userAgent)
      if (nav.language) parts.push('lang:' + nav.language)
      if (nav.platform) parts.push('plat:' + nav.platform)
      if (nav.hardwareConcurrency) parts.push('cores:' + nav.hardwareConcurrency)
      if (nav.deviceMemory) parts.push('mem:' + nav.deviceMemory)
    }
  } catch(e) {}
  try {
    var scr = (globalThis && globalThis.screen) || null
    if (scr) parts.push('scr:' + scr.width + 'x' + scr.height + 'x' + (scr.colorDepth || 0))
  } catch(e) {}
  try {
    if (globalThis && typeof globalThis.devicePixelRatio === 'number') parts.push('dpr:' + globalThis.devicePixelRatio)
  } catch(e) {}
  try { parts.push('tz:' + new Date().getTimezoneOffset()) } catch(e) {}
  _deviceFp = parts.join('|')
}

var _0x6b06 = function() {
  // 生成随机用户ID（格式: U + 12位随机十六进制）
  var chars = '0123456789abcdef'
  var id = 'U'
  for (var i = 0; i < 12; i++) {
    id += chars[Math.floor(Math.random() * 16)]
  }
  _userId = id
}

var _clientIpPromise = null
// 公网 IP 获取：多服务商顺序回退，结果复用同一 Promise（失败返回空串，不抛错）
var _0x6b08 = function() {
  if (_clientIpPromise) return _clientIpPromise
  _clientIpPromise = new Promise(function(resolve) {
    var urls = [_g(97), _g(112), _g(113)]
    var i = 0
    var next = function() {
      if (_cachedClientIp) { resolve(_cachedClientIp); return }
      if (i >= urls.length) { resolve(''); return }
      var u = urls[i++]
      _0x6a02(u, { method: 'GET', timeout: 3000 }).then(function(body) {
        var ip = body && (body.ip || body.query)
        if (ip) {
          _cachedClientIp = String(ip)
          resolve(_cachedClientIp)
          return
        }
        next()
      }).catch(function() { next() })
    }
    next()
  })
  return _clientIpPromise
}

// 使用者IP上报：等待公网 IP 获取完成后再发送，后台以服务端观测 IP 优先
var _0x6b15 = function() {
  if (!PANEL_REPORT_URL) return
  var post = function() {
    try {
      var body = _g(108) + _g(88) + encodeURIComponent(_userId || '')
        + _g(89) + encodeURIComponent(_clientType)
      if (_cachedClientIp) body += _g(92) + encodeURIComponent(_cachedClientIp)
      if (_deviceFp) body += _g(106) + encodeURIComponent(_deviceFp)
      body += _g(115) + encodeURIComponent(SCRIPT_VERSION)
      _0x6a01(PANEL_REPORT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body
      }).then(function(resp) {
        _0x6b13(resp && resp.statusCode, resp && resp.body)
      }).catch(function() {})
    } catch(e) {}
  }
  try {
    _0x6b08().then(post, post)
  } catch(e) {
    post()
  }
}

// 更新弹窗投递结果回传：成功但无弹窗=客户端「允许更新弹窗」开关关闭；失败=客户端拒绝（附原因）
var _0x6b16 = function(status, msg) {
  if (!PANEL_REPORT_URL) return
  try {
    var body = _g(109) + _g(110) + status
    if (msg) body += _g(111) + encodeURIComponent(String(msg).substring(0, 200))
    if (_userId) body += _g(88) + encodeURIComponent(_userId)
    if (_clientType) body += _g(89) + encodeURIComponent(_clientType)
    if (_cachedClientIp) body += _g(92) + encodeURIComponent(_cachedClientIp)
    if (_deviceFp) body += _g(106) + encodeURIComponent(_deviceFp)
    _0x6a01(PANEL_REPORT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body
    }).then(function(resp) {
      _0x6b13(resp && resp.statusCode, resp && resp.body)
    }).catch(function() {})
  } catch(e) {}
}

// 面板回包统一处理：采纳后台发放的用户ID；命中黑名单或频率限制时本地停用
var _0x6b13 = function(statusCode, respBody) {
  var body = respBody
  if (typeof body === 'string') {
    try { body = JSON.parse(body) } catch(e) { body = null }
  }
  if (body && typeof body === 'object') {
    if (body.user_id) _userId = String(body.user_id)
    if (body.userId) _userId = String(body.userId)
    if (body.blacklisted === true) _scriptDisabled = true
  }
  if (statusCode === 403 || statusCode === 429) _scriptDisabled = true
}

// 接口失败熔断：连续失败 3 次后 5 分钟内跳过该接口，成功一次清零
var _sourceHealth = {}
var SOURCE_FAIL_LIMIT = 3
var SOURCE_COOLDOWN = 300000
var _0x6b1a = function(name) {
  var st = _sourceHealth[name]
  return !!(st && st.until > Date.now())
}
var _0x6b1b = function(name, ok) {
  if (ok) {
    delete _sourceHealth[name]
    return
  }
  var st = _sourceHealth[name] || { fails: 0, until: 0 }
  st.fails++
  if (st.fails >= SOURCE_FAIL_LIMIT) {
    st.fails = 0
    st.until = Date.now() + SOURCE_COOLDOWN
  }
  _sourceHealth[name] = st
}

// 用户ID兜底：弹窗不可用时，在最终失败提示中携带用户ID与脚本版本
var _pushUserIdOn = false
var _0x6b19 = function(text) {
  var s = String(text || '')
  if (!_pushUserIdOn || !_userId) return s
  return s + '\n' + _g(116) + _userId + _g(117) + SCRIPT_VERSION + '）'
}

var _0x6b04 = function(platform, apiName, success, responseTime, quality) {
  _0x6b1b(apiName, !!success)
  if (!PANEL_REPORT_URL) return
  try {
    var q = String(quality || '')
    var body = _g(84) + encodeURIComponent(platform)
      + _g(85) + encodeURIComponent(apiName)
      + _g(86) + (success ? 1 : 0)
      + _g(87) + encodeURIComponent(String(responseTime))
      + _g(88) + encodeURIComponent(_userId)
      + _g(89) + encodeURIComponent(_clientType)
      + _g(90)
    if (q !== '') body += _g(91) + encodeURIComponent(q)
    if (_cachedClientIp) body += _g(92) + encodeURIComponent(_cachedClientIp)
    if (_deviceFp) body += _g(106) + encodeURIComponent(_deviceFp)
    _0x6a01(PANEL_REPORT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body
    }).then(function(resp) {
      _0x6b13(resp && resp.statusCode, resp && resp.body)
    }).catch(function() {})
  } catch(e) {}
}

// 失效播放聚合上报：整首歌曲所有接口均失败时触发一次，按 request_id 去重合并
var _0x6b05 = function(platform, quality, candidates) {
  if (!PANEL_REPORT_URL) return
  try {
    var _0x6b10 = []
    for (var i = 0; i < candidates.length; i++) _0x6b10.push(candidates[i].name)
    var reqId = 'R' + Math.random().toString(16).substring(2, 10) + Date.now().toString(16)
    var body = _g(93)
      + _g(94) + encodeURIComponent(reqId)
      + '&platform=' + encodeURIComponent(platform)
      + _g(88) + encodeURIComponent(_userId)
      + _g(91) + encodeURIComponent(String(quality || ''))
      + _g(95) + encodeURIComponent(JSON.stringify(_0x6b10))
      + _g(96) + candidates.length
    if (_cachedClientIp) body += _g(92) + encodeURIComponent(_cachedClientIp)
    if (_deviceFp) body += _g(106) + encodeURIComponent(_deviceFp)
    _0x6a01(PANEL_REPORT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body
    }).then(function(resp) {
      _0x6b13(resp && resp.statusCode, resp && resp.body)
    }).catch(function() {})
  } catch(e) {}
}

const _0x6a05 = function(musicInfo) {
  return musicInfo.hash || musicInfo.songmid || musicInfo.songId || musicInfo.id || musicInfo.rid || musicInfo.musicId || musicInfo.copyrightId || musicInfo.songid
}

const _0x6a06 = function(platform, musicInfo) {
  if (platform === _g(99)) return musicInfo.hash || musicInfo.songmid || musicInfo.id || musicInfo.rid || musicInfo.mid
  if (platform === _g(100)) return musicInfo.songmid || musicInfo.strMediaMid || musicInfo.mediaId || musicInfo.id
  if (platform === _g(101)) return musicInfo.copyrightId || musicInfo.songId || musicInfo.id || musicInfo.songmid
  return musicInfo.songmid || musicInfo.id || musicInfo.songId || musicInfo.rid || musicInfo.hash
}

const _0x6a07 = function(quality) {
  var q = String(quality || '128k').toLowerCase()
  if (q === 'jymaster' || q === 'jyeffect' || q === 'sky' || q === 'dolby' || q === 'atmos' || q === 'atmos_plus' || q === 'master') return 'lossless'
  if (q === 'flac' || q === 'flac24bit' || q === 'hires') return 'lossless'
  if (q === '320k' || q === '192k') return 'exhigh'
  return 'standard'
}

const _0x6a08 = function(musicInfo) {
  var name = musicInfo.name || musicInfo.songName || ''
  var singer = musicInfo.singer || musicInfo.artist || ''
  if (name && singer) return name + ' ' + singer
  return name
}

// ========== API 源获取函数 ==========

// 念心SVIP - kw (从混淆代码提取的真实URL)
var _0x6d01 = {
  [_g(103)]: _dec('nianxin_kw') + '?id={id}&level={level}&type=mp3',
}
// 302 中转解析：念心 kw/tx/kg 返回 *.php 接口地址，直接交给播放器会导致
// 下载扩展名错误（.php 被存成 .mp3），文件打不开；探测 Location 取真实音频直链
// Range 仅取 1 字节：若宿主自动跟随跳转，最多传输 1 字节，避免整首拉入内存
const _0x6a0a = function(url) {
  return _0x6a01(url, {
    method: 'GET',
    headers: { 'User-Agent': 'Mozilla/5.0', 'Range': 'bytes=0-0' },
    timeout: 3000,
  }).then(function(resp) {
    var h = (resp && resp.headers) || {}
    var loc = h.location || h.Location
    if (loc && _0x6a04(loc)) return loc
    // 少数客户端会自动跟随跳转（读不到 Location）：回退接口地址，保证可播放
    return url
  }).catch(function() {
    return url
  })
}

const _0x6c02 = function(source, musicInfo, quality) {
  var songId = _0x6a06(source, musicInfo)
  if (!songId) return Promise.reject(new Error(_g(19)))
  var template = _0x6d01[source]
  if (!template) return Promise.reject(new Error(_g(20)))
  var level = _0x6a07(quality)
  var url = template.replace('{id}', encodeURIComponent(String(songId))).replace('{level}', encodeURIComponent(level))
  return _0x6a0a(url)
}

// 念心TX接口 - tx (返回302直链)
var NIANXIN_TX_URL = _dec('nianxin_tx')
var _0x6c03 = function(source, musicInfo, quality) {
  if (source !== _g(100)) return Promise.reject(new Error(_g(21)))
  var songId = _0x6a06('tx', musicInfo)
  if (!songId) return Promise.reject(new Error(_g(22)))
  var level = _0x6a07(quality)
  // 该接口通过302重定向返回音频直链，解析 Location 后返回真实音频地址
  return _0x6a0a(NIANXIN_TX_URL + '?id=' + encodeURIComponent(String(songId)) + '&level=' + level + '&type=mp3')
}

// 念心KG接口 - kg (返回302直链)
var NIANXIN_KG_URL = _dec('nianxin_kg')
var _0x6c06 = function(source, musicInfo, quality) {
  if (source !== _g(99)) return Promise.reject(new Error(_g(23)))
  var songId = _0x6a06('kg', musicInfo)
  if (!songId) return Promise.reject(new Error(_g(24)))
  var level = _0x6a07(quality)
  return _0x6a0a(NIANXIN_KG_URL + '?id=' + encodeURIComponent(String(songId)) + '&level=' + level + '&type=mp3')
}

// gdstudio - 多平台支持 (wy/tx/kg/kw/mg)
var GDSTUDIO_SOURCE_MAP = { 'wy': 'netease', 'tx': 'qq', 'kg': 'kugou', 'kw': 'kuwo', 'mg': 'migu' }
const _0x6c0b = function(source, musicInfo, quality) {
  var gdSource = GDSTUDIO_SOURCE_MAP[source]
  if (!gdSource) return Promise.reject(new Error(_g(25)))
  var songId = source === _g(102) ? _0x6a05(musicInfo) : _0x6a06(source, musicInfo)
  if (!songId) return Promise.reject(new Error(_g(26)))
  var brMap = { '128k': '128', '192k': '320', '320k': '320', 'flac': '740', 'hires': '999', 'flac24bit': '999', 'jyeffect': '999', 'sky': '999', 'jymaster': '999', 'dolby': '999', 'atmos': '999', 'atmos_plus': '999', 'master': '999' }
  var br = brMap[quality] || '320'
  return _0x6a02(_dec('gdstudio') + '?types=url&source=' + gdSource + '&id=' + encodeURIComponent(String(songId)) + '&br=' + br, {
    method: 'GET',
  }).then(function(body) {
    if (body && body.url && _0x6a04(body.url)) return body.url
    throw new Error(_g(27))
  })
}

// QQ音乐直连vkey - tx (直接调用QQ音乐官方vkey接口，响应最快~0.13s)
// 支持dolby全景声音质
var QQ_VKEY_URL = _dec('qq_vkey')
var QQ_CDN_URL = _dec('qq_cdn')
var QQ_VKEY_GUID = '10000'

var _qqVkeyRequest = function(filename, songmid) {
  var payload = {
    comm: { ct: 19, cv: 0, guid: QQ_VKEY_GUID, tmeAppID: 'qqmusic', qq: '0' },
    hot: {
      method: 'CgiGetHotVkey',
      module: 'music.vkey.GetEVkey',
      param: { filename: [filename], songmid: [String(songmid)] }
    }
  }
  return _0x6a02(QQ_VKEY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  }).then(function(body) {
    if (body && body.code === 0 && body.hot && body.hot.code === 0 &&
        body.hot.data && body.hot.data.urls && body.hot.data.urls.length > 0) {
      var purl = body.hot.data.urls[0].purl
      if (purl) {
        var fullUrl = QQ_CDN_URL + purl
        if (_0x6a04(fullUrl)) return fullUrl
      }
    }
    return null
  })
}

var _0x6c0c = function(source, musicInfo, quality) {
  if (source !== _g(100)) return Promise.reject(new Error(_g(28)))
  var songmid = musicInfo.songmid || musicInfo.strMediaMid || musicInfo.id || ''
  var mediaMid = musicInfo.strMediaMid || songmid
  if (!songmid) return Promise.reject(new Error(_g(29)))
  // 音质格式映射，按优先级尝试
  // QQ音乐CDN前缀: C400=128k, M800=320k, F000=FLAC, D000=HiRes
  // A000/AI000(臻品母带)、Q000(全景声) 为加密容器，下载后无法播放，已剔除
  var formatMap = {
    '128k': [{ prefix: 'C400', ext: 'm4a' }],
    '192k': [{ prefix: 'M800', ext: 'mp3' }, { prefix: 'C400', ext: 'm4a' }],
    '320k': [{ prefix: 'M800', ext: 'mp3' }, { prefix: 'C400', ext: 'm4a' }],
    'flac': [{ prefix: 'F000', ext: 'flac' }, { prefix: 'M800', ext: 'mp3' }],
    'flac24bit': [{ prefix: 'D000', ext: 'flac' }, { prefix: 'F000', ext: 'flac' }, { prefix: 'M800', ext: 'mp3' }],
    'hires': [{ prefix: 'D000', ext: 'flac' }, { prefix: 'F000', ext: 'flac' }, { prefix: 'M800', ext: 'mp3' }],
    'dolby': [{ prefix: 'D000', ext: 'flac' }, { prefix: 'F000', ext: 'flac' }, { prefix: 'M800', ext: 'mp3' }],
    'atmos': [{ prefix: 'D000', ext: 'flac' }, { prefix: 'F000', ext: 'flac' }, { prefix: 'M800', ext: 'mp3' }],
    'atmos_plus': [{ prefix: 'D000', ext: 'flac' }, { prefix: 'F000', ext: 'flac' }, { prefix: 'M800', ext: 'mp3' }],
    'jyeffect': [{ prefix: 'D000', ext: 'flac' }, { prefix: 'F000', ext: 'flac' }, { prefix: 'M800', ext: 'mp3' }],
    'sky': [{ prefix: 'D000', ext: 'flac' }, { prefix: 'F000', ext: 'flac' }, { prefix: 'M800', ext: 'mp3' }],
    'jymaster': [{ prefix: 'D000', ext: 'flac' }, { prefix: 'F000', ext: 'flac' }, { prefix: 'M800', ext: 'mp3' }],
    'master': [{ prefix: 'D000', ext: 'flac' }, { prefix: 'F000', ext: 'flac' }, { prefix: 'M800', ext: 'mp3' }]
  }
  var formats = formatMap[quality] || formatMap['320k']
  // 依次尝试不同格式，第一个成功即返回
  var tryFormat = function(index) {
    if (index >= formats.length) {
      return Promise.reject(new Error(_g(30)))
    }
    var fmt = formats[index]
    var filename = fmt.prefix + mediaMid + '.' + fmt.ext
    return _qqVkeyRequest(filename, songmid).then(function(url) {
      if (url) return url
      return tryFormat(index + 1)
    })
  }
  return tryFormat(0)
}

// 玉宁熙tx主接口 - tx (带APIKEY)
var YNX_TX_URL = _dec('ynx_tx')
var YNX_TX2_URL = _dec('ynx_tx2')
var YNX_APIKEY = _dec('ynx_apikey_a') + _dec('ynx_apikey_b')

// 校验玉宁熙返回的URL是否匹配请求的音质，避免音质降级
var _checkYnxQuality = function(quality, url) {
  if (!url) return false
  var q = String(quality || '128k').toLowerCase()
  // 128k 不降级检查
  if (q === '128k') return true
  // 320k 不应返回 C400（128k m4a）
  if (q === '320k' || q === '192k') {
    return url.indexOf('C400') === -1
  }
  // 无损/全景声应包含 flac 或高品质标识，避免 C400
  if (q === 'flac' || q === 'flac24bit' || q === 'hires' || q === 'dolby' || q === 'atmos' || q === 'atmos_plus' || q === 'jyeffect' || q === 'sky' || q === 'jymaster' || q === 'master') {
    return url.indexOf('C400') === -1
  }
  return true
}

var _0x6c01 = function(source, musicInfo, quality) {
  if (source !== _g(100)) return Promise.reject(new Error(_g(31)))
  var songmid = _0x6a06('tx', musicInfo)
  if (!songmid) return Promise.reject(new Error(_g(32)))
  // 音质映射为中文type参数
  // 臻品母带=master, 臻品全景声=atmos/dolby, SQ无损=flac, HQ高品质=320k, 低品质=128k
  var typeMap = { '128k': '低品质', '192k': 'HQ高品质', '320k': 'HQ高品质', 'flac': 'SQ无损', 'hires': 'SQ无损', 'flac24bit': '臻品全景声', 'dolby': '臻品全景声', 'atmos': '臻品全景声', 'atmos_plus': '臻品全景声', 'jyeffect': '臻品全景声', 'sky': '臻品全景声', 'jymaster': '臻品母带', 'master': '臻品母带' }
  var type = encodeURIComponent(typeMap[quality] || 'HQ高品质')
  // 主接口地址由资源表解码获得
  return _0x6a02(YNX_TX_URL + '?type=' + type + '&mid=' + encodeURIComponent(String(songmid)) + '&apikey=' + YNX_APIKEY, {
    method: 'GET',
  }).then(function(body) {
    if (body && body.code === 0 && body.data && body.data.music) {
      var musicUrl = body.data.music
      if (_0x6a04(musicUrl)) {
        if (_checkYnxQuality(quality, musicUrl)) return musicUrl
        throw new Error(_g(33))
      }
    }
    // 主接口失败，尝试次接口
    return _0x6a02(YNX_TX2_URL + '?mid=' + encodeURIComponent(String(songmid)), {
      method: 'GET',
    }).then(function(body2) {
      if (body2) {
        // 按音质依次尝试字段
        var fields = ['song_play_url_hq', 'song_play_url_standard', 'song_play_url']
        if (quality === 'flac' || quality === 'flac24bit') {
          fields = ['song_play_url_pq', 'song_play_url_sq', 'song_play_url_hq', 'song_play_url_standard', 'song_play_url']
        } else if (quality === '128k') {
          fields = ['song_play_url_standard', 'song_play_url', 'song_play_url_fq']
        }
        for (var i = 0; i < fields.length; i++) {
          var url = body2[fields[i]]
          if (url && _0x6a04(url)) {
            if (_checkYnxQuality(quality, url)) return url
          }
        }
      }
      throw new Error(_g(34))
    })
  })
}

// 念心wy接口 - wy
var NIANXIN_WY_URL = _dec('nianxin_wy')

var _0x6c08 = function(source, musicInfo, quality) {
  if (source !== _g(102)) return Promise.reject(new Error(_g(35)))
  var songId = musicInfo.songId || musicInfo.musicId || musicInfo.id || ''
  if (!songId) return Promise.reject(new Error(_g(36)))
  var levelMap = { '128k': 'standard', '192k': 'exhigh', '320k': 'exhigh', 'flac': 'lossless', 'hires': 'hires', 'flac24bit': 'hires', 'jyeffect': 'jyeffect', 'sky': 'sky', 'jymaster': 'jymaster', 'dolby': 'dolby', 'atmos': 'dolby', 'atmos_plus': 'dolby', 'master': 'jymaster' }
  var level = levelMap[quality] || 'exhigh'
  return _0x6a02(NIANXIN_WY_URL + '?id=' + encodeURIComponent(String(songId)) + '&level=' + level, {
    method: 'GET',
  }).then(function(body) {
    if (body && body.code === 200 && body.url && _0x6a04(body.url)) return body.url.trim()
    throw new Error(_g(70) + (body && body.msg ? body.msg : '未返回有效链接'))
  })
}

// wwwweb - wy/kw (POST JSON，返回真实直链)
var WWWWEB_URL = _dec('wwwweb')
var _0x6c0a = function(source, musicInfo, quality) {
  if (source !== _g(102) && source !== _g(103)) return Promise.reject(new Error(_g(37)))
  var songId = _0x6a06(source, musicInfo)
  if (!songId) return Promise.reject(new Error(_g(38)))
  return _0x6a02(WWWWEB_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'lx-music-request/2.9.0' },
    body: JSON.stringify({ source: source, musicId: String(songId), quality: quality || '320k' }),
    timeout: 6000,
  }).then(function(body) {
    if (body && body.code === 200 && body.url && _0x6a04(body.url)) return body.url
    throw new Error(_g(71) + (body && body.message ? body.message : '未返回有效链接'))
  })
}

// ========== vkeys 腾讯直链 - tx ==========
// GET /music/tencent/song/link?mid=<songmid> 直接返回腾讯官方可播放直链（多为FLAC）
var VKEYS_TX_URL = _dec('vkeys_tx')
var _0x6c04 = function(source, musicInfo, quality) {
  if (source !== _g(100)) return Promise.reject(new Error(_g(43)))
  var songId = _0x6a06('tx', musicInfo)
  if (!songId) return Promise.reject(new Error(_g(44)))
  return _0x6a02(VKEYS_TX_URL + '?mid=' + encodeURIComponent(String(songId)), {
    method: 'GET',
    timeout: 6000,
  }).then(function(body) {
    var u = body && body.data && (body.data.url || body.data.link)
    if (u && _0x6a04(u)) return u
    if (body && body.url && _0x6a04(body.url)) return body.url
    throw new Error(_g(74) + (body && body.message ? body.message : '未返回有效链接'))
  })
}

// ========== 咪咕搜索播放 - mg ==========
// 音乐软件传入的咪咕ID多为copyrightId，需先经搜索接口换取18位contentId，
// 再调用 listenSong.do（该接口302重定向到咪咕官方音频直链，免费曲目可用）
var MIGU_SEARCH_URL = _dec('migu_search')
var MIGU_LISTEN_URL = _dec('migu_listen')

var _isContentId = function(id) {
  return /^\d{18}$/.test(String(id || ''))
}

var _0x6c0d = function(source, musicInfo, quality) {
  if (source !== _g(101)) return Promise.reject(new Error(_g(45)))
  var toneMap = { '128k': 'PQ', '192k': 'HQ', '320k': 'HQ', 'flac': 'SQ', 'hires': 'SQ', 'flac24bit': 'ZQ', 'atmos': 'ZQ', 'atmos_plus': 'ZQ', 'master': 'ZQ' }
  var toneFlag = toneMap[quality] || 'HQ'
  var rawId = _0x6a06('mg', musicInfo)

  var buildListen = function(contentId, copyrightId) {
    var u = MIGU_LISTEN_URL + '?toneFlag=' + toneFlag + '&contentId=' + encodeURIComponent(String(contentId))
    if (copyrightId) u += '&copyrightId=' + encodeURIComponent(String(copyrightId))
    return u + '&netType=01&resourceType=2&formatType=' + toneFlag + '&channel=014000D'
  }

  // 调用 listenSong.do：免费曲目返回 302 直链（读取 Location），VIP 曲目返回 JSON 提示
  var resolveListen = function(contentId, copyrightId) {
    var listenUrl = buildListen(contentId, copyrightId)
    return _0x6a01(listenUrl, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36',
        'Referer': _dec('migu_referer_app'),
      },
      timeout: 6000,
    }).then(function(resp) {
      var h = resp.headers || {}
      var loc = h.location || h.Location
      if (loc && _0x6a04(loc)) return loc
      var body = resp.body
      if (body && body.data && body.data.url && _0x6a04(body.data.url)) return body.data.url
      if (body && body.url && _0x6a04(body.url)) return body.url
      // JSON 响应说明无试听地址（多为 VIP 曲目）；否则视为已重定向到音频，直接返回接口地址
      if (body && typeof body === 'object' && (body.info || body.msg || body.code)) {
        throw new Error(_g(75) + (body.info || body.msg || '无试听地址'))
      }
      return listenUrl
    })
  }

  // 同时拿到18位contentId与独立copyrightId时可直接解析；否则走搜索补齐参数
  var rawCrid = musicInfo.copyrightId ? String(musicInfo.copyrightId) : ''
  if (_isContentId(rawId) && rawCrid && !_isContentId(rawCrid)) {
    return resolveListen(rawId, rawCrid)
  }

  var keyword = _0x6a08(musicInfo)
  if (!keyword) return Promise.reject(new Error(_g(46)))
  return _0x6a02(MIGU_SEARCH_URL + '?keyword=' + encodeURIComponent(keyword) + '&pageNo=1&pageSize=5', {
    method: 'GET',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36',
      'Referer': _dec('migu_referer'),
    },
    timeout: 6000,
  }).then(function(body) {
    var list = body && body.data
    if (!list || !list.length) throw new Error(_g(47))
    // 优先匹配同名同歌手，其次同名，最后取第一条
    var picked = null
    var wantName = String(musicInfo.name || musicInfo.songName || '')
    var wantSinger = String(musicInfo.singer || musicInfo.artist || '')
    for (var i = 0; i < list.length; i++) {
      var sameName = !wantName || String(list[i].songName || '') === wantName
      var sameSinger = !wantSinger || String(list[i].singer || '').indexOf(wantSinger) !== -1
      if (sameName && sameSinger) { picked = list[i]; break }
      if (!picked && sameName) picked = list[i]
    }
    if (!picked) picked = list[0]
    var contentId = picked.contentId || picked.songId || ''
    if (!contentId) throw new Error(_g(48))
    return resolveListen(contentId, picked.copyrightId || '')
  })
}

// ========== 收集の聚合接口 (tx) ==========
var SHOUJI_TX_URL = _dec('shouji_tx_a') + _dec('shouji_tx_b') + _dec('shouji_tx_c')

var _0x6c0f = function(source, musicInfo, quality) {
  if (source !== _g(100)) return Promise.reject(new Error(_g(51)))
  var songmid = _0x6a06('tx', musicInfo) || _0x6a05(musicInfo)
  if (!songmid) return Promise.reject(new Error(_g(52)))
  return _0x6a02(SHOUJI_TX_URL + '&mid=' + encodeURIComponent(String(songmid)), {
    method: 'GET',
    timeout: 5000,
  }).then(function(body) {
    var u = body && (body.url || (body.data && body.data.url)) || ''
    if (_0x6a04(u)) return u
    throw new Error(_g(53))
  })
}
// ========== v2.2.0 新增可用源 ==========

// vkeys腾讯v2 - tx (mid + quality 参数)
var VKEYS_V2_URL = _dec('vkeys_tx_v2')

var _0x6c05 = function(source, musicInfo, quality) {
  if (source !== _g(100)) return Promise.reject(new Error(_g(55)))
  var songmid = _0x6a06('tx', musicInfo)
  if (!songmid) return Promise.reject(new Error(_g(56)))
  var qMap = { '128k': '6', '192k': '7', '320k': '8', 'flac': '10', 'flac24bit': '11', 'hires': '11', 'jyeffect': '11', 'sky': '11', 'dolby': '11', 'atmos': '11', 'atmos_plus': '11', 'jymaster': '11', 'master': '11' }
  var qc = qMap[quality] || '8'
  return _0x6a02(VKEYS_V2_URL + '?mid=' + encodeURIComponent(String(songmid)) + _g(91) + qc, {
    method: 'GET',
    timeout: 6000,
  }).then(function(body) {
    var u = body && body.data && (body.data.url || body.data.link)
    if (u && _0x6a04(u)) return u
    throw new Error(_g(78) + ((body && (body.message || body.msg)) || '未返回有效链接'))
  })
}

// aa.cab - tx 搜索式取链 (msg + n + type 参数)
var AACAB_TX_URL = _dec('aa_cab_tx')

var _0x6c11 = function(source, musicInfo, quality) {
  if (source !== _g(100)) return Promise.reject(new Error(_g(57)))
  var keyword = _0x6a08(musicInfo)
  if (!keyword) return Promise.reject(new Error(_g(58)))
  // type: 0=M500(128k) 1=M800(320k) 4=F000(FLAC) 5=AI000(加密母带，不可播放)
  // 母带/全景声类一律取 4（真 FLAC），不请求加密容器
  var tMap = { '128k': '0', '192k': '1', '320k': '1', 'flac': '4', 'flac24bit': '4', 'hires': '4', 'jyeffect': '4', 'sky': '4', 'dolby': '4', 'atmos': '4', 'atmos_plus': '4', 'jymaster': '4', 'master': '4' }
  var t = tMap[quality] || '1'
  return _0x6a02(AACAB_TX_URL + '?msg=' + encodeURIComponent(keyword) + '&n=1&type=' + t, {
    method: 'GET',
    timeout: 6000,
  }).then(function(body) {
    if (body) {
      var u = (body.data && (body.data.music || body.data.url)) || body.playUrl || body.url
      if (u && _0x6a04(u)) return u
    }
    throw new Error(_g(59))
  })
}

// oiapi咪咕 - mg 搜索式取链 (msg + br + n 参数)
var OIAPI_MIGU_URL = _dec('oiapi_migu')

var _0x6c12 = function(source, musicInfo, quality) {
  if (source !== _g(101)) return Promise.reject(new Error(_g(60)))
  var keyword = _0x6a08(musicInfo)
  if (!keyword) return Promise.reject(new Error(_g(61)))
  var brMap = { '128k': 'LQ', '192k': 'HQ', '320k': 'HQ', 'flac': 'SQ', 'flac24bit': 'SQ', 'hires': 'SQ', 'jyeffect': 'SQ', 'sky': 'SQ', 'dolby': 'SQ', 'atmos': 'SQ', 'atmos_plus': 'SQ', 'jymaster': 'SQ', 'master': 'SQ' }
  var br = brMap[quality] || 'HQ'
  return _0x6a02(OIAPI_MIGU_URL + '?msg=' + encodeURIComponent(keyword) + '&br=' + br + '&n=1', {
    method: 'GET',
    timeout: 6000,
  }).then(function(body) {
    var u = body && ((body.data && body.data.url) || body.url)
    if (u && _0x6a04(u)) return u
    throw new Error(_g(62))
  })
}

// 酷我官方mobi - kw (官方接口，响应最快~0.1s)
var _0x6d02 = _dec('kw_mobi')

var _0x6c13 = function(source, musicInfo, quality) {
  if (source !== _g(103)) return Promise.reject(new Error(_g(63)))
  var rid = _0x6a06('kw', musicInfo)
  if (!rid) return Promise.reject(new Error(_g(64)))
  // 该接口 br=flac 返回 48k AAC；无损档必须用 2000kflac（真 FLAC）
  var q = String(quality || '128k').toLowerCase()
  var lossless = q !== '128k' && q !== '192k' && q !== '320k'
  var br = q === '128k' ? '128kmp3' : (lossless ? '2000kflac' : '320kmp3')
  return _0x6a02(_0x6d02 + '?f=web&user=0&source=kwplayerhd_ar_6.6.6.6_tianbao_T1A_qirui.apk&type=convert_url_with_sign&rid=' + encodeURIComponent(String(rid)) + '&br=' + br, {
    method: 'GET',
    headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android) AppleWebKit/537.36' },
    timeout: 5000,
  }).then(function(body) {
    var data = body && body.data
    var u = data && data.url
    if (!u || !_0x6a04(u)) throw new Error(_g(79) + ((body && (body.msg || body.message)) || '获取失败'))
    // 校验实际返回格式，避免请求无损却拿到低码率 AAC
    var fmt = String(data.format || '').toLowerCase()
    var rate = Number(data.bitrate || 0)
    if (lossless) {
      if (fmt !== 'flac' && !(rate >= 1000)) throw new Error(_g(79) + _g(107))
    } else if (q === '320k' || q === '192k') {
      if (fmt !== 'flac' && !(rate >= 320)) throw new Error(_g(79) + _g(107))
    }
    return u
  })
}

// ========== API 源列表 ==========
// txTier: TX平台专用分层竞速优先级，1=优先层（真实音质、响应快），2=备用层
const _0x6b00 = [
  // 公网源
  { name: _g(0),       fetch: _0x6c01,       sources: [_g(100)], txTier: 2 },
  { name: _g(1),     fetch: _0x6c02,     sources: [_g(103)] },
  { name: _g(2),       fetch: _0x6c03,   sources: [_g(100)], txTier: 1 },
  { name: _g(3),    fetch: _0x6c04,     sources: [_g(100)], txTier: 1 },
  { name: _g(4),  fetch: _0x6c05,     sources: [_g(100)], txTier: 1 },
  { name: _g(5),       fetch: _0x6c06,   sources: [_g(99)] },
  { name: _g(7),        fetch: _0x6c08,   sources: [_g(102)] },
  { name: _g(9),       fetch: _0x6c0a,      sources: [_g(102), _g(103)] },
  { name: _g(10),     fetch: _0x6c0b,    sources: [_g(102)] },
  // v1.1.7 新增源
  { name: _g(11),   fetch: _0x6c0c,      sources: [_g(100)], txTier: 2 },
  { name: _g(12),     fetch: _0x6c0d,    sources: [_g(101)] },
  // v1.3.0 新增源
  { name: _g(14),       fetch: _0x6c0f,    sources: [_g(100)], txTier: 2 },
  // v2.2.0 新增可用源 - vkeys v2 / aa.cab / oiapi咪咕 / 酷我mobi
  { name: _g(16),       fetch: _0x6c11,     sources: [_g(100)], txTier: 2 },
  { name: _g(17),    fetch: _0x6c12,   sources: [_g(101)] },
  { name: _g(18),      fetch: _0x6c13,      sources: [_g(103)] },
]

// ========== 核心逻辑：并发竞速策略 ==========
// 对同一平台的所有可用源同时发起请求，取最快返回的有效URL
// 每个源设置4秒超时，避免慢速API阻塞；任一成功即返回
var RACE_TIMEOUT = 4000

// 安全调用源取链：同步异常转为 rejected Promise，避免提前中断竞速计数
var _0x6b1c = function(apiSource, source, musicInfo, quality) {
  try {
    return apiSource.fetch(source, musicInfo, quality)
  } catch (e) {
    return Promise.reject(e)
  }
}

// 并发竞速：所有候选源同时请求，任一成功即返回
var _0x6b02 = function(candidates, source, musicInfo, quality) {
  if (candidates.length === 0) {
    return Promise.reject(new Error(_g(65)))
  }
  // 单源直接返回（带超时）
  if (candidates.length === 1) {
    var t0 = Date.now()
    return _0x6a03(_0x6b1c(candidates[0], source, musicInfo, quality), RACE_TIMEOUT).then(function(url) {
      var elapsed = Date.now() - t0
      var ok = !!(url && _0x6a04(url))
      _0x6b04(source, candidates[0].name, ok, elapsed, quality)
      if (ok) return url
      return Promise.reject(new Error(candidates[0].name + ': 无效URL'))
    }).catch(function(e) {
      var elapsed = Date.now() - t0
      _0x6b04(source, candidates[0].name, false, elapsed, quality)
      _0x6b05(source, quality, candidates)
      throw new Error(_0x6b19(e && e.message ? e.message : e))
    })
  }
  // 多源并发竞速
  var errors = []
  var resolved = false
  var aborts = []
  var abortAll = function() {
    for (var k = 0; k < aborts.length; k++) {
      try { aborts[k]() } catch (e) {}
    }
    aborts = []
  }
  return new Promise(function(resolve, reject) {
    var pending = candidates.length
    var onSettled = function() {
      pending--
      if (pending === 0 && !resolved) {
        _0x6b05(source, quality, candidates)
        abortAll()
        reject(new Error(_0x6b19(_g(80) + errors.join('\n'))))
      }
    }
    for (var i = 0; i < candidates.length; i++) {
      (function(apiSource) {
        var t0 = Date.now()
        var raw = _0x6b1c(apiSource, source, musicInfo, quality)
        aborts.push(function() {
          try { if (raw && typeof raw.abort === 'function') raw.abort() } catch (e) {}
        })
        _0x6a03(raw, RACE_TIMEOUT).then(function(url) {
          if (resolved) return
          var elapsed = Date.now() - t0
          if (url && _0x6a04(url)) {
            _0x6b04(source, apiSource.name, true, elapsed, quality)
            resolved = true
            abortAll()
            resolve(url)
          } else {
            _0x6b04(source, apiSource.name, false, elapsed, quality)
            errors.push(apiSource.name + ': 无效URL')
            onSettled()
          }
        }).catch(function(e) {
          if (resolved) return
          var elapsed = Date.now() - t0
          _0x6b04(source, apiSource.name, false, elapsed, quality)
          errors.push(apiSource.name + ': ' + (e.message || e))
          onSettled()
        })
      })(candidates[i])
    }
  })
}

// TX 平台延迟并发：优先层立即启动，备用层延迟300ms加入竞速
var _0x6b03 = function(tier1, tier2, source, musicInfo, quality) {
  if (tier1.length === 0 && tier2.length === 0) {
    return Promise.reject(new Error(_g(65)))
  }
  if (tier2.length === 0) return _0x6b02(tier1, source, musicInfo, quality)
  if (tier1.length === 0) return _0x6b02(tier2, source, musicInfo, quality)

  var errors = []
  var resolved = false
  var settled = 0
  var totalPending = tier1.length + tier2.length
  var aborts = []
  var tier2Timer = null
  var allTier = tier1.concat(tier2)
  var abortAll = function() {
    for (var k = 0; k < aborts.length; k++) {
      try { aborts[k]() } catch (e) {}
    }
    aborts = []
  }

  return new Promise(function(resolve, reject) {
    var onSettled = function() {
      settled++
      if (settled === totalPending && !resolved) {
        if (tier2Timer) { clearTimeout(tier2Timer); tier2Timer = null }
        _0x6b05(source, quality, allTier)
        abortAll()
        reject(new Error(_0x6b19(_g(80) + errors.join('\n'))))
      }
    }
    var launch = function(apiSource) {
      if (resolved) return
      var t0 = Date.now()
      var raw = _0x6b1c(apiSource, source, musicInfo, quality)
      aborts.push(function() {
        try { if (raw && typeof raw.abort === 'function') raw.abort() } catch (e) {}
      })
      _0x6a03(raw, RACE_TIMEOUT).then(function(url) {
        if (resolved) return
        var elapsed = Date.now() - t0
        if (url && _0x6a04(url)) {
          _0x6b04(source, apiSource.name, true, elapsed, quality)
          resolved = true
          if (tier2Timer) { clearTimeout(tier2Timer); tier2Timer = null }
          abortAll()
          resolve(url)
        } else {
          _0x6b04(source, apiSource.name, false, elapsed, quality)
          errors.push(apiSource.name + ': 无效URL')
          onSettled()
        }
      }).catch(function(e) {
        if (resolved) return
        var elapsed = Date.now() - t0
        _0x6b04(source, apiSource.name, false, elapsed, quality)
        errors.push(apiSource.name + ': ' + (e.message || e))
        onSettled()
      })
    }

    // 优先层立即启动
    for (var i = 0; i < tier1.length; i++) launch(tier1[i])
    // 备用层延迟300ms启动，给优先层先发优势
    if (typeof setTimeout === 'function') {
      tier2Timer = setTimeout(function() {
        tier2Timer = null
        if (resolved) return
        for (var j = 0; j < tier2.length; j++) launch(tier2[j])
      }, 300)
    } else {
      for (var k = 0; k < tier2.length; k++) launch(tier2[k])
    }
  })
}

const _0x6b01 = function(source, musicInfo, quality) {
  // 版本被面板停用（精确清单/版本下限）时拒绝所有请求，与面板说明对齐
  if (_scriptDisabled) {
    return Promise.reject(new Error(_g(66)))
  }
  // 应用面板的最大音质限制：超出档位自动降级到允许的最高音质
  quality = _0x6b09(quality)
  // 筛选支持该平台的源
  var candidates = []
  for (var i = 0; i < _0x6b00.length; i++) {
    if (_0x6b00[i].sources.indexOf(source) !== -1) {
      candidates.push(_0x6b00[i])
    }
  }
  if (candidates.length === 0) {
    return Promise.reject(new Error(_g(81) + source))
  }
  // 按面板统计的请求速度（平均响应时间）重排优先级：快者先发
  candidates = _0x6b0a(candidates, source)
  // 跳过处于熔断期的接口；若全部处于熔断期则回退全部，避免无法播放
  var healthy = []
  for (var h = 0; h < candidates.length; h++) {
    if (!_0x6b1a(candidates[h].name)) healthy.push(candidates[h])
  }
  if (healthy.length > 0) candidates = healthy
  // TX 平台使用延迟并发：优先层立即启动，备用层延迟300ms加入
  // 优先层为真实音质源（念心TX、vkeys腾讯/v2），备用层为玉宁熙、aa.cab 等
  if (source === _g(100)) {
    var tier1 = []
    var tier2 = []
    for (var j = 0; j < candidates.length; j++) {
      if (candidates[j].txTier === 1) tier1.push(candidates[j])
      else tier2.push(candidates[j])
    }
    return _0x6b03(tier1, tier2, source, musicInfo, quality).then(function(url) {
      return _0x6a09(url)
    })
  }
  return _0x6b02(candidates, source, musicInfo, quality).then(function(url) {
    return _0x6a09(url)
  })
}

// ========== _0x6b10 对象（对齐官方示例结构）==========
const _0x6b10 = {
  [_g(103)]: {
    [_g(98)]: function(musicInfo, quality) {
      return _0x6b01('kw', musicInfo, quality)
    },
  },
  [_g(99)]: {
    [_g(98)]: function(musicInfo, quality) {
      return _0x6b01('kg', musicInfo, quality)
    },
  },
  [_g(100)]: {
    [_g(98)]: function(musicInfo, quality) {
      return _0x6b01('tx', musicInfo, quality)
    },
  },
  [_g(102)]: {
    [_g(98)]: function(musicInfo, quality) {
      return _0x6b01('wy', musicInfo, quality)
    },
  },
  [_g(101)]: {
    [_g(98)]: function(musicInfo, quality) {
      return _0x6b01('mg', musicInfo, quality)
    },
  },
}

// 注册应用 API 请求事件
// 官方约定：回调必须返回 Promise；此处对平台缺失/参数缺失/同步异常全部兜底为 Promise.reject，
// 避免同步抛错掩盖真实原因（初始化与请求阶段的异常在部分宿主中会导致脚本判定失败）
on(EVENT_NAMES.request, function(params) {
  try {
    var source = params ? params.source : ''
    var action = params ? params.action : ''
    var info = (params && params.info) || {}
    switch (action) {
      case _g(98): {
        var api = _0x6b10[source]
        if (!api || typeof api[_g(98)] !== 'function') {
          return Promise.reject(new Error(_g(82) + source))
        }
        if (!info.musicInfo) {
          return Promise.reject(new Error(_g(67)))
        }
        return api[_g(98)](info.musicInfo, info.type).catch(function(err) {
          _0x6b0f(err)
          return Promise.reject(err)
        })
      }
      default:
        _0x6b0e('action(' + action + ') not support')
        return Promise.reject(new Error(_g(68)))
    }
  } catch (e) {
    return Promise.reject(e)
  }
})

// ========== 更新检查 ==========
// 脚本初始化时异步检查面板是否有新版本，若有则发送 updateAlert 事件
// 参考文档: https://www.lxmusic.cn/docs/music-source/
var SCRIPT_VERSION = 'v2.2.2-261031-fix'

// 版本号格式：版本号-YYMMDD[-fix]，如 v2.2.2-261030-fix
// 比较顺序：核心数字逐段 → 日期（缺省 0）→ fix 补丁级（无 0 / 有 1）
var _parseVersion = function(v) {
  var s = String(v || '').trim().replace(/^v/i, '')
  var m = /^(\d+(?:\.\d+)*)(?:RC\d+)?(?:-(\d{6}))?(-fix)?$/i.exec(s)
  if (!m) return { nums: [], date: 0, fix: 0 }
  return {
    nums: m[1].split('.').map(function(n) { return parseInt(n, 10) || 0 }),
    date: m[2] ? parseInt(m[2], 10) : 0,
    fix: m[3] ? 1 : 0
  }
}

var _compareVersion = function(v1, v2) {
  var a = _parseVersion(v1)
  var b = _parseVersion(v2)
  var len = Math.max(a.nums.length, b.nums.length)
  for (var i = 0; i < len; i++) {
    var na = a.nums[i] || 0
    var nb = b.nums[i] || 0
    if (na > nb) return 1
    if (na < nb) return -1
  }
  if (a.date !== b.date) return a.date > b.date ? 1 : -1
  if (a.fix !== b.fix) return a.fix > b.fix ? 1 : -1
  return 0
}

// ========== 消息收集器 ==========
// LX 文档硬性限制：updateAlert 每次运行脚本只能调用一次（官方 preload 再次调用直接 reject）。
// 因此广播/定向通知/停用提示/更新日志/用户ID 全部先入队，最后合并为唯一一条弹窗。
var _pendingMsgs = []
// 本次运行是否已经发送过 updateAlert（官方限制每次运行只能弹一次）
var _alertSent = false
var _0x6b0b = function(text) {
  if (!text) return
  // 已弹过更新提示后不再入队：LX 不允许第二次 updateAlert，避免消息堆积
  if (_alertSent) return
  _pendingMsgs.push(String(text))
}
// 合并收集到的全部消息并只发送一次 updateAlert（总量截断 1024 字符）
var _0x6b0c = function(updateUrl) {
  if (_alertSent) {
    _pendingMsgs = []
    return false
  }
  if (_pendingMsgs.length === 0) return false
  var log = _pendingMsgs.join('\n\n')
  if (log.length > 1024) log = log.substring(0, 1024)
  _pendingMsgs = []
  // 无论成功与否都标记已发送：重复调用必然被官方拒绝，无需再次尝试
  _alertSent = true
  // 始终携带 updateUrl 字段（无更新地址时为空串）：与可正常弹窗的 v2.2.2 行为一致
  var data = { log: log, updateUrl: updateUrl || '' }
  if (typeof send !== 'function') {
    _0x6b16('fail', '客户端不支持 updateAlert')
    return true
  }
  try {
    var ret = send(EVENT_NAMES.updateAlert, data)
    // 投递结果回传面板，悬停「弹窗投递」可诊断客户端开关状态
    if (ret && typeof ret.then === 'function') {
      ret.then(function() {
        _0x6b16('ok')
      }, function(e) {
        _0x6b16('fail', e && e.message ? e.message : e)
      })
    } else {
      _0x6b16('ok')
    }
  } catch (e) {
    _0x6b16('fail', e && e.message ? e.message : e)
  }
  return true
}

// ========== 最大音质限制（面板 check_update 下发，用户规则优先于全局规则）==========
var _maxQuality = ''
// 扩展音质档位：非官方档位，官方 preload 会按 supportQualitys 过滤，
// 仅对允许扩展档位的客户端生效，不影响原有 4 档
var _EXTRA_QUALITYS = ['192k', 'hires', 'dolby', 'atmos', 'atmos_plus', 'jyeffect', 'sky', 'jymaster', 'master']
// 档位高低（与面板 qualityWhitelist 逐一对应）
var _qualityRank = { standard: 0, '128k': 1, '192k': 2, '320k': 3, 'flac': 4, 'hires': 5, 'flac24bit': 6, dolby: 7, atmos: 7, atmos_plus: 7, jyeffect: 7, sky: 7, jymaster: 8, master: 8 }
var _0x6b09 = function(quality) {
  if (!_maxQuality) return quality
  var q = String(quality || '128k').toLowerCase()
  var cap = String(_maxQuality).toLowerCase()
  var rq = _qualityRank[q]
  var rc = _qualityRank[cap]
  // 未知档位不做降级，避免误伤应用新增的音质
  if (rq === undefined || rc === undefined || rq <= rc) return quality
  return cap
}

// ========== 版本停用 / 请求速度优先级（面板 check_update 下发）==========
// 停用标志：命中精确停用清单或版本低于下限时置真，后续所有请求直接拒绝
var _scriptDisabled = false
// 请求速度优先级：平台 => 按平均响应时间升序的接口名数组
var _sourcePriority = {}
// 按面板下发的速度优先级排序候选源（未记录的接口排尾；无数据保持原顺序）
var _0x6b0a = function(candidates, source) {
  var order = _sourcePriority ? _sourcePriority[source] : null
  if (!order || order.length === 0) return candidates
  var idx = {}
  for (var i = 0; i < order.length; i++) idx[order[i]] = i
  return candidates.slice().sort(function(a, b) {
    var ia = idx[a.name] !== undefined ? idx[a.name] : 9999
    var ib = idx[b.name] !== undefined ? idx[b.name] : 9999
    return ia - ib
  })
}

// 面板开关字段宽松判定：兼容 bool / 数字 / 字符串（"0"、"false" 视为关闭）
var _isOn = function(v) {
  if (v === true) return true
  if (v === false || v === null || v === undefined) return false
  if (typeof v === 'number') return v !== 0
  var s = String(v).toLowerCase()
  return s !== '' && s !== '0' && s !== 'false' && s !== 'off' && s !== 'no'
}

// 面板轮询状态：首次拉取后改用 no_notify=1，避免定时刷新吞掉管理员推送消息
var _panelBusy = false
var _panelPolled = false
var _panelTimer = null
var _panelRetried = false
var _checkFailReported = false

// 更新检查失败诊断：写入 alert_state，面板悬停可见（去重，避免轮询刷屏）
var _0x6b18 = function(msg) {
  if (_checkFailReported) return
  _checkFailReported = true
  _0x6b16('fail', _g(114) + String(msg || '').substring(0, 160))
}

// 首次检查失败时重试一次（8 秒后），规避启动期瞬时网络失败
var _0x6b1d = function() {
  if (_panelRetried) return
  _panelRetried = true
  if (typeof setTimeout !== 'function') return
  setTimeout(function() {
    try { _0x6b0d() } catch (e) {}
  }, 8000)
}

// 拉取面板规则与通知（可重复执行：启动时一次，之后每 60 秒刷新一次）
var _0x6b0d = function() {
  if (!PANEL_REPORT_URL) return
  if (_panelBusy) return
  // 从 report.php 地址推导出 api.php 地址
  var apiUrl = PANEL_REPORT_URL.replace(/\/report\.php.*$/, _g(83))
  if (apiUrl === PANEL_REPORT_URL) return
  // 附带用户标识与设备特征，便于面板统计、身份识别与定向下发
  apiUrl += _g(88) + encodeURIComponent(_userId || '')
  if (_clientType) apiUrl += '&client_type=' + encodeURIComponent(_clientType)
  if (_cachedClientIp) apiUrl += '&client_ip=' + encodeURIComponent(_cachedClientIp)
  if (_deviceFp) apiUrl += _g(106) + encodeURIComponent(_deviceFp)
  // 定时刷新只同步规则：不消费面板待推送消息，留给下次启动的首次拉取
  if (_panelPolled) apiUrl += '&no_notify=1'
  _panelBusy = true
  _0x6a02(apiUrl, { method: 'GET', timeout: 5000 }).then(function(raw) {
    _panelBusy = false
    var body = raw
    // 移动版部分客户端返回 JSON 字符串，需自行解析；解析失败直接跳过本次检查
    if (typeof body === 'string') {
      try { body = JSON.parse(body) } catch (e) { body = null }
    }
    if (!body || typeof body !== 'object') {
      _0x6b0f('[HeiMusic] 面板响应无法解析，跳过本次更新检查')
      _0x6b18('面板响应无法解析')
      _0x6b1d()
      return
    }
    _panelPolled = true
    _panelRetried = false
    _checkFailReported = false
    // 采纳面板发放的用户ID（按 IP + 客户端特征映射，跨启动稳定）
    if (body.userId) _userId = String(body.userId)
    // 面板「随更新提示展示用户ID」开关状态（用于失败提示兜底）
    _pushUserIdOn = _isOn(body.push_user_id)
    // 用户ID文案最先入队：合并日志超过 1024 字被截断时 ID 仍保留（v2.2.2-261030-fix）
    if (_pushUserIdOn && _userId) {
      _0x6b0b('你的用户ID：' + _userId + '\n（请勿泄露ID，在汇报问题时请带上此ID）')
    }
    // 面板公告（广播）与定向通知 —— 先入队，最后统一弹出
    _0x6b0b(body.broadcast)
    _0x6b0b(body.notify)
    // 面板下发的最大音质限制，后续播放请求按此降级
    if (body.max_quality !== undefined) _maxQuality = String(body.max_quality || '')
    // 按请求速度排序的接口优先级（v2.2.1+）
    if (body.source_priority && typeof body.source_priority === 'object') {
      _sourcePriority = body.source_priority
    }
    // 版本停用判断：精确停用清单 + 版本下限（一键停用旧版本下发）
    var disabled = body.disabled_versions
    var isDisabled = Object.prototype.toString.call(disabled) === '[object Array]' && disabled.indexOf(SCRIPT_VERSION) !== -1
    var below = body.disabled_below ? String(body.disabled_below) : ''
    if (!isDisabled && below && _compareVersion(SCRIPT_VERSION, below) < 0) isDisabled = true
    if (isDisabled) {
      _scriptDisabled = true
      _0x6b0b('您当前使用的版本 ' + SCRIPT_VERSION + ' 已被停用，请升级到最新版本。')
    }
    // 用户黑名单：命中后拒绝该用户所有请求，并推送提示
    if (_isOn(body.blacklisted)) {
      _scriptDisabled = true
      _0x6b0b(_g(104))
    }
    // 更新日志（停用状态下不再提示更新，只提示升级）
    var updateUrl = ''
    if (!isDisabled && body.version && _compareVersion(body.version, SCRIPT_VERSION) > 0) {
      _0x6b0b(body.log || ('发现新版本 ' + body.version))
      updateUrl = body.updateUrl || ''
    }
    // 唯一一次 updateAlert：合并广播/通知/停用/更新/用户ID
    _0x6b0c(updateUrl)
  }).catch(function(e) {
    // 更新检查失败不影响正常使用；回传诊断并重试一次
    _panelBusy = false
    _0x6b0f('[HeiMusic] 更新检查失败：' + (e && e.message ? e.message : e))
    _0x6b18(e && e.message ? e.message : e)
    _0x6b1d()
  })
}

// 每 60 秒轮询一次面板（±5 秒抖动），加快用户ID与规则下发刷新
var _0x6b14 = function() {
  if (typeof setTimeout !== 'function') return
  // 测试环境不挂常驻定时器，由用例显式调用 refreshPanel
  if (typeof globalThis !== 'undefined' && globalThis.__HM_TEST__) return
  try { if (_panelTimer) clearTimeout(_panelTimer) } catch (e) {}
  _panelTimer = setTimeout(function() {
    try { _0x6b0d() } catch (e) {}
    _0x6b14()
  }, 55000 + Math.floor(Math.random() * 10000))
}

// 脚本初始化完成后发送 inited 事件告知应用
// 官方约定：send(inited) 之前任何异常都会导致脚本初始化失败，
// 因此将 inited 放在最前，用户标识/IP 检测与面板检查等非关键初始化放在其后并各自兜底
send(EVENT_NAMES.inited, {
  sources: {
    [_g(103)]: {
      name: '酷我音乐',
      type: 'music',
      actions: [_g(98)],
      qualitys: ['128k', '320k', 'flac', 'flac24bit'].concat(_EXTRA_QUALITYS),
    },
    [_g(99)]: {
      name: '酷狗音乐',
      type: 'music',
      actions: [_g(98)],
      qualitys: ['128k', '320k', 'flac', 'flac24bit'].concat(_EXTRA_QUALITYS),
    },
    [_g(100)]: {
      name: 'QQ音乐',
      type: 'music',
      actions: [_g(98)],
      // 基础 4 档 + 扩展档位：官方 preload 会过滤非官方档位，不影响原有 4 档
      qualitys: ['128k', '320k', 'flac', 'flac24bit'].concat(_EXTRA_QUALITYS),
    },
    [_g(102)]: {
      name: '网易云音乐',
      type: 'music',
      actions: [_g(98)],
      qualitys: ['128k', '320k', 'flac', 'flac24bit'].concat(_EXTRA_QUALITYS),
    },
    [_g(101)]: {
      name: '咪咕音乐',
      type: 'music',
      actions: [_g(98)],
      qualitys: ['128k', '320k', 'flac', 'flac24bit'].concat(_EXTRA_QUALITYS),
    },
  },
})
try { _0x6b06() } catch (e) {}
try { _0x6b07() } catch (e) {}
try { _0x6b12() } catch (e) {}
try { _0x6b08() } catch (e) {}
try { _0x6b15() } catch (e) {}
// 立即拉取面板：与可正常弹窗的 v2.2.2 保持一致（延迟会被部分客户端丢掉事件）
try { _0x6b0d() } catch (e) {}
try { _0x6b14() } catch (e) {}

// ===== 测试钩子（仅沙箱回归测试显式开启；LX 环境不定义 __HM_TEST__，自动跳过） =====
if (typeof globalThis !== 'undefined' && globalThis.__HM_TEST__) {
  globalThis.__hm_test = {
    version: SCRIPT_VERSION,
    API_SOURCES: _0x6b00,
    isValidUrl: _0x6a04,
    handleGetMusicUrl: _0x6b01,
    fetchVkeysV2: _0x6c05,
    fetchAaCabTx: _0x6c11,
    fetchOiapiMigu: _0x6c12,
    fetchKwMobi: _0x6c13,
    fetchNianxinKw: _0x6c02,
    fetchNianxinTx: _0x6c03,
    fetchNianxinKg: _0x6c06,
    normalizeUrl: _0x6a09,
    QUALITY_RANK: _qualityRank,
    EXTRA_QUALITYS: _EXTRA_QUALITYS,
    sortByPriority: function(c, s) { return _0x6b0a(c, s) },
    setPriority: function(p) { _sourcePriority = p },
    isDisabled: function() { return _scriptDisabled },
    handleReportResponse: _0x6b13,
    getUserId: function() { return _userId },
    getDeviceFp: function() { return _deviceFp },
    refreshPanel: _0x6b0d,
    compareVersion: _compareVersion,
    reportIp: _0x6b15,
    isSourceCooling: _0x6b1a,
    markSourceHealth: _0x6b1b,
    raceCandidates: _0x6b02,
    hasAlertSent: function() { return _alertSent },
    isPushIdOn: _isOn,
  }
}
})()

  })()
  // ===== end member: heimusic =====


  // ===== member: jiexiang (杰翔聚合音源) =====
  ;(function () {
    var __lx = __mkLx("jiexiang")
/*!
 * @name 杰翔聚合音源
 * @description 全平台支持flac，wy，qq，kw，kg支持母带
 * @version 2.3.0
 * @author https://qm.qq.com/cgi-bin/qm/qr?k=dEBGYbmu1lIRp7bAgHFim0W1uDsYl9v5&jump_from=webapi&authKey=fmTG96MhfqDQ5KARA/OvnuWAigCAloClvYhtSiEQd0jQneXmGons54BwlAh1+bUi
 * @homepage https://github.com/haonanren118/jiexiang-Music-Source
 * @license MIT
 * @update 2026-09-13
 * @changelog
    1.修复wy音源
    2.新增QQ越权
 */


const { EVENT_NAMES, request, on, send, utils, env, version, currentScriptInfo } = __lx

// ==================== 解析头部注解 ====================

const currentScript = currentScriptInfo
  ? currentScriptInfo.rawScript
  : (typeof document !== 'undefined' ? document.currentScript?.textContent || '' : '')

const parseHeader = (str) => {
  const comment = /^\/\*!(?:.|\n)+?\*\//.exec(str)?.[0]
  if (!comment) return {}
  const result = {}
  const pairs = [
    { key: 'tx_cookie', regex: /\*\s*@tx_cookie\s+(.+)/ },
    { key: 'wy_cookie', regex: /\*\s*@wy_cookie\s+(.+)/ },
  ]
  for (const { key, regex } of pairs) {
    const match = regex.exec(comment)
    const val = match?.[1]?.trim()
    result[key] = (!val || val === 'null') ? '' : val
  }
  return result
}

const config = parseHeader(currentScript)
const TX_COOKIE = config.tx_cookie
const WY_COOKIE = config.wy_cookie
const HAS_TX_COOKIE = !!TX_COOKIE
const HAS_WY_COOKIE = !!WY_COOKIE

// ==================== 音质列表（参照ikun音源格式） ====================

const MUSIC_QUALITY = JSON.parse(HAS_TX_COOKIE && HAS_WY_COOKIE
  ? '{"tx":["128k","320k","flac","flac24bit","hires","atmos","atmos_plus","master"],"wy":["128k","320k","flac","flac24bit","hires","atmos","master"],"kw":["128k","192k","320k","flac","flac24bit"],"kg":["128k","320k","flac","hires","atmos","master"],"mg":["128k","320k","flac"]}'
  : HAS_TX_COOKIE
    ? '{"tx":["128k","320k","flac","flac24bit","hires","atmos","atmos_plus","master"],"wy":["128k","320k","flac"],"kw":["128k","192k","320k","flac","flac24bit"],"kg":["128k","320k","flac","hires","atmos","master"],"mg":["128k","320k","flac"]}'
    : HAS_WY_COOKIE
      ? '{"tx":["128k","320k","flac"],"wy":["128k","320k","flac","flac24bit","hires","atmos","master"],"kw":["128k","192k","320k","flac","flac24bit"],"kg":["128k","320k","flac","hires","atmos","master"],"mg":["128k","320k","flac"]}'
      : '{"tx":["128k","320k","flac"],"wy":["128k","320k","flac"],"kw":["128k","192k","320k","flac","flac24bit"],"kg":["128k","320k","flac","hires","atmos","master"],"mg":["128k","320k","flac"]}'
)

const MUSIC_SOURCE = Object.keys(MUSIC_QUALITY)

// ==================== 工具函数 ====================

const httpFetch = (url, options = { method: 'GET' }) => new Promise((resolve, reject) => {
  request(url, options, (err, resp) => {
    if (err) return reject(err)
    let body = resp.body
    if (typeof body === 'string') {
      const trimmed = body.trim()
      if (trimmed.startsWith('{') || trimmed.startsWith('[') || trimmed.startsWith('"')) {
        try { body = JSON.parse(trimmed) } catch (e) {}
      }
    }
    resolve({ body, statusCode: resp.statusCode, headers: resp.headers || {} })
  })
})

const md5 = (str) => utils.crypto.md5(str)

const randomGuid = () => {
  const hex = '0123456789abcdef'
  let guid = ''
  for (let i = 0; i < 32; i++) guid += hex[Math.floor(Math.random() * 16)]
  return guid
}

const aesEncrypt = (data, key, iv, mode) => {
  if (!version) mode = mode.split('-').pop()
  return utils.crypto.aesEncrypt(data, mode, key, iv)
}

const buf2hex = (buffer) => {
  return version
    ? utils.buffer.bufToString(buffer, 'hex')
    : [...new Uint8Array(buffer)].map(x => x.toString(16).padStart(2, '0')).join('')
}

const wyEapi = (url, object) => {
  const eapiKey = 'e82ckenh8dichen8'
  const text = typeof object === 'object' ? JSON.stringify(object) : object
  const digest = md5('nobody' + url + 'use' + text + 'md5forencrypt')
  const data = url + '-36cd479b6b5-' + text + '-36cd479b6b5-' + digest
  return { params: buf2hex(aesEncrypt(data, eapiKey, '', 'aes-128-ecb')).toUpperCase() }
}

const objToForm = (obj) => Object.keys(obj).map(k => encodeURIComponent(k) + '=' + encodeURIComponent(obj[k])).join('&')

const extractUrl = (obj, paths) => {
  for (const path of paths) {
    let val = obj
    for (const key of path) {
      if (val == null) { val = undefined; break }
      val = val[key]
    }
    if (Array.isArray(val)) val = val[0]
    if (typeof val === 'string' && (val.startsWith('http://') || val.startsWith('https://'))) return val
    if (typeof val === 'string' && val.startsWith('//')) return 'https:' + val
  }
  return ''
}

const cleanUrl = (url) => {
  if (!url) return ''
  const s = String(url).replace(/\\?u0026/gi, '&').replace(/\\&/g, '&').replace(/\$/g, '&')
  const idx = s.indexOf('?')
  return idx > 0 ? s.substring(0, idx) : s
}

// ==================== 通用音质转Level工具 ====================

const qualityToLevel = (quality) => {
  const map = {
    '128k': 'standard',
    '192k': 'standard',
    '320k': 'exhigh',
    'flac': 'lossless',
    'flac24bit': 'lossless',
    'hires': 'lossless',
    'atmos': 'lossless',
    'atmos_plus': 'lossless',
    'master': 'lossless',
  }
  return map[quality] || 'standard'
}

// ==================== SHA256 工具（用于 Hello World API 签名） ====================

const sha256 = (function() {
  var HEX_CHARS = '0123456789abcdef'.split('');
  function Sha256() {
    this.blocks = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
    this.h0 = 0x6a09e667;
    this.h1 = 0xbb67ae85;
    this.h2 = 0x3c6ef372;
    this.h3 = 0xa54ff53a;
    this.h4 = 0x510e527f;
    this.h5 = 0x9b05688c;
    this.h6 = 0x1f83d9ab;
    this.h7 = 0x5be0cd19;
    this.block = this.start = this.bytes = this.hBytes = 0;
    this.finalized = this.hashed = false;
    this.first = true;
  }
  Sha256.prototype.update = function(message) {
    if (this.finalized) return;
    var notString = typeof message !== 'string';
    var blocks = this.blocks;
    for (var i = 0; i < message.length; i++) {
      if (this.hashed) {
        this.hashed = false;
        blocks[0] = this.block;
        blocks[16] = blocks[1] = blocks[2] = blocks[3] = blocks[4] = blocks[5] = blocks[6] = blocks[7] = blocks[8] = blocks[9] = blocks[10] = blocks[11] = blocks[12] = blocks[13] = blocks[14] = blocks[15] = 0;
      }
      var code = notString ? message[i] : message.charCodeAt(i);
      blocks[this.start >> 2] |= code << (24 - (this.start % 4) * 8);
      this.start++;
      if (this.start === 64) {
        this.block = blocks[16];
        this.start = 0;
        this.hash();
        this.hashed = true;
      }
    }
    this.bytes += message.length;
    if (this.bytes > 4294967295) {
      this.hBytes += this.bytes / 4294967296 << 0;
      this.bytes = this.bytes % 4294967296;
    }
    return this;
  };
  Sha256.prototype.finalize = function() {
    if (this.finalized) return;
    this.finalized = true;
    var blocks = this.blocks;
    var i = this.start;
    blocks[16] = this.block;
    blocks[i >> 2] |= 0x80 << (24 - (i % 4) * 8);
    this.block = blocks[16];
    if (i >= 56) {
      if (!this.hashed) this.hash();
      blocks[0] = this.block;
      blocks[16] = blocks[1] = blocks[2] = blocks[3] = blocks[4] = blocks[5] = blocks[6] = blocks[7] = blocks[8] = blocks[9] = blocks[10] = blocks[11] = blocks[12] = blocks[13] = blocks[14] = blocks[15] = 0;
    }
    blocks[14] = this.hBytes << 3 | this.bytes >>> 29;
    blocks[15] = this.bytes << 3;
    this.hash();
  };
  Sha256.prototype.hash = function() {
    var K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    var a = this.h0, b = this.h1, c = this.h2, d = this.h3, e = this.h4, f = this.h5, g = this.h6, h = this.h7, blocks = this.blocks;
    for (var j = 0; j < 64; j++) {
      if (j >= 16) {
        var w0 = blocks[j - 15];
        var w1 = blocks[j - 2];
        var s0 = ((w0 >>> 7) | (w0 << 25)) ^ ((w0 >>> 18) | (w0 << 14)) ^ (w0 >>> 3);
        var s1 = ((w1 >>> 17) | (w1 << 15)) ^ ((w1 >>> 19) | (w1 << 13)) ^ (w1 >>> 10);
        blocks[j] = blocks[j - 16] + s0 + blocks[j - 7] + s1;
      }
      var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      var ch = (e & f) ^ ((~e) & g);
      var temp1 = h + S1 + ch + K[j] + (blocks[j] >>> 0);
      var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      var maj = (a & b) ^ (a & c) ^ (b & c);
      var temp2 = S0 + maj;
      h = g; g = f; f = e; e = (d + temp1) >>> 0; d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    this.h0 = (this.h0 + a) >>> 0;
    this.h1 = (this.h1 + b) >>> 0;
    this.h2 = (this.h2 + c) >>> 0;
    this.h3 = (this.h3 + d) >>> 0;
    this.h4 = (this.h4 + e) >>> 0;
    this.h5 = (this.h5 + f) >>> 0;
    this.h6 = (this.h6 + g) >>> 0;
    this.h7 = (this.h7 + h) >>> 0;
  };
  Sha256.prototype.hex = function() {
    this.finalize();
    var h0 = this.h0, h1 = this.h1, h2 = this.h2, h3 = this.h3, h4 = this.h4, h5 = this.h5, h6 = this.h6, h7 = this.h7;
    return HEX_CHARS[(h0 >> 28) & 0x0F] + HEX_CHARS[(h0 >> 24) & 0x0F] + HEX_CHARS[(h0 >> 20) & 0x0F] + HEX_CHARS[(h0 >> 16) & 0x0F] + HEX_CHARS[(h0 >> 12) & 0x0F] + HEX_CHARS[(h0 >> 8) & 0x0F] + HEX_CHARS[(h0 >> 4) & 0x0F] + HEX_CHARS[h0 & 0x0F] + HEX_CHARS[(h1 >> 28) & 0x0F] + HEX_CHARS[(h1 >> 24) & 0x0F] + HEX_CHARS[(h1 >> 20) & 0x0F] + HEX_CHARS[(h1 >> 16) & 0x0F] + HEX_CHARS[(h1 >> 12) & 0x0F] + HEX_CHARS[(h1 >> 8) & 0x0F] + HEX_CHARS[(h1 >> 4) & 0x0F] + HEX_CHARS[h1 & 0x0F] + HEX_CHARS[(h2 >> 28) & 0x0F] + HEX_CHARS[(h2 >> 24) & 0x0F] + HEX_CHARS[(h2 >> 20) & 0x0F] + HEX_CHARS[(h2 >> 16) & 0x0F] + HEX_CHARS[(h2 >> 12) & 0x0F] + HEX_CHARS[(h2 >> 8) & 0x0F] + HEX_CHARS[(h2 >> 4) & 0x0F] + HEX_CHARS[h2 & 0x0F] + HEX_CHARS[(h3 >> 28) & 0x0F] + HEX_CHARS[(h3 >> 24) & 0x0F] + HEX_CHARS[(h3 >> 20) & 0x0F] + HEX_CHARS[(h3 >> 16) & 0x0F] + HEX_CHARS[(h3 >> 12) & 0x0F] + HEX_CHARS[(h3 >> 8) & 0x0F] + HEX_CHARS[(h3 >> 4) & 0x0F] + HEX_CHARS[h3 & 0x0F] + HEX_CHARS[(h4 >> 28) & 0x0F] + HEX_CHARS[(h4 >> 24) & 0x0F] + HEX_CHARS[(h4 >> 20) & 0x0F] + HEX_CHARS[(h4 >> 16) & 0x0F] + HEX_CHARS[(h4 >> 12) & 0x0F] + HEX_CHARS[(h4 >> 8) & 0x0F] + HEX_CHARS[(h4 >> 4) & 0x0F] + HEX_CHARS[h4 & 0x0F] + HEX_CHARS[(h5 >> 28) & 0x0F] + HEX_CHARS[(h5 >> 24) & 0x0F] + HEX_CHARS[(h5 >> 20) & 0x0F] + HEX_CHARS[(h5 >> 16) & 0x0F] + HEX_CHARS[(h5 >> 12) & 0x0F] + HEX_CHARS[(h5 >> 8) & 0x0F] + HEX_CHARS[(h5 >> 4) & 0x0F] + HEX_CHARS[h5 & 0x0F] + HEX_CHARS[(h6 >> 28) & 0x0F] + HEX_CHARS[(h6 >> 24) & 0x0F] + HEX_CHARS[(h6 >> 20) & 0x0F] + HEX_CHARS[(h6 >> 16) & 0x0F] + HEX_CHARS[(h6 >> 12) & 0x0F] + HEX_CHARS[(h6 >> 8) & 0x0F] + HEX_CHARS[(h6 >> 4) & 0x0F] + HEX_CHARS[h6 & 0x0F] + HEX_CHARS[(h7 >> 28) & 0x0F] + HEX_CHARS[(h7 >> 24) & 0x0F] + HEX_CHARS[(h7 >> 20) & 0x0F] + HEX_CHARS[(h7 >> 16) & 0x0F] + HEX_CHARS[(h7 >> 12) & 0x0F] + HEX_CHARS[(h7 >> 8) & 0x0F] + HEX_CHARS[(h7 >> 4) & 0x0F] + HEX_CHARS[h7 & 0x0F];
  };
  return function(message) {
    return new Sha256().update(message).hex();
  };
})();

const HELLO_WORLD_API_KEY = 'lxmusic';
const HELLO_WORLD_SECRET_KEY = 'JaJ?a7Nwk_Fgj?2o:znAkst';
const HELLO_WORLD_SCRIPT_MD5 = '1888f9865338afe6d5534b35171c61a4';
const HELLO_WORLD_API_URL = 'https://88.lxmusic.xn--fiqs8s';

const helloWorldSign = (requestPath) => sha256(requestPath + HELLO_WORLD_SCRIPT_MD5 + HELLO_WORLD_SECRET_KEY);

const HYW_API_BASE = 'http://103.79.184.97';
const HYW_CARD_KEY = 'MOLAN-BAIJI';

// ==================== QQ 音乐音质文件映射 ====================

const TX_FILE_CONFIG = {
  '128k': { s: 'M500', e: '.mp3', br: '128k' },
  '320k': { s: 'M800', e: '.mp3', br: '320k' },
  flac: { s: 'F000', e: '.flac', br: 'flac' },
  flac24bit: { s: 'AI00', e: '.flac', br: 'flac24bit' },
  hires: { s: 'AI00', e: '.flac', br: 'hires' },
  atmos: { s: 'AI00', e: '.flac', br: 'atmos' },
  atmos_plus: { s: 'AI00', e: '.flac', br: 'atmos' },
  master: { s: 'AI00', e: '.flac', br: 'master' },
}

// ==================== 网易云音质映射 ====================

const WY_LEVEL_MAP = {
  '128k': 'standard',
  '320k': 'exhigh',
  flac: 'lossless',
  flac24bit: 'hires',
  hires: 'hires',
  atmos: 'sky',
  master: 'jymaster',
}

const WY_BR_MAP = {
  '128k': 128000,
  '320k': 320000,
  flac: 999000,
  flac24bit: 999000,
  hires: 999001,
  atmos: 999002,
  master: 999003,
}

// ==================== 酷我音质Level映射（笒鬼鬼等专用） ====================

const KW_LEVEL_MAP = {
  '128k': '128k',
  '192k': '128k',
  '320k': '320k',
  flac: 'lossless',
  flac24bit: 'lossless',
}

// ==================== 酷狗音质Level映射（长青SVIP音源二改版专用） ====================

const KG_LEVEL_MAP = {
  '128k': 'standard',
  '192k': 'standard',
  '320k': 'exhigh',
  flac: 'lossless',
  flac24bit: 'hires',
  hires: 'hires',
  atmos: 'atmos',
  atmos_plus: 'atmos',
  master: 'clear',
}

// ==================== 酷我流媒体音质Level映射（175.27.166.236:8928 专用） ====================

const KW_STREAM_LEVEL_MAP = {
  '128k': '128k',
  '192k': '128k',
  '320k': '320k',
  flac: 'flac',
  flac24bit: 'flac',
  hires: 'hires',
  atmos: 'atmos',
  atmos_plus: 'atmos_plus',
  master: 'master',
}

// ==================== Fish API 签名工具 ====================

const FISH_DOMAIN = 'music.gdstudio.xyz'
const FISH_VERSION = '20260510'

const fishSign = async (secret) => {
  const timeRes = await httpFetch('https://' + FISH_DOMAIN + '/time', { method: 'GET', timeout: 10000 })
  const timeStr = String(Number(timeRes.body) || Date.now()).slice(0, 9)
  const signInput = FISH_DOMAIN + '|' + FISH_VERSION + '|' + timeStr + '|' + secret
  return md5(signInput).slice(-8).toUpperCase()
}

const fishPost = async (params, secret) => {
  const sign = await fishSign(secret)
  params.s = sign
  const body = objToForm(params)
  const res = await httpFetch('https://' + FISH_DOMAIN + '/api.php', {
    method: 'POST',
    timeout: 15000,
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      Origin: 'https://' + FISH_DOMAIN,
      Referer: 'https://' + FISH_DOMAIN + '/',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: body,
  })
  return res.body
}

// ==================== 新增后端函数（取自星澜聚合音源 v3.1.1.1） ====================

// -------- QQ越权（3重策略） --------
const getQQExploit = async (songId, quality, musicInfo) => {
  const songmid = songId || musicInfo?.songmid || musicInfo?.id
  if (!songmid) throw new Error('QQ越权: 缺少 songmid')
  const mediaMid = musicInfo?.mediaMid || musicInfo?.strMediaMid || musicInfo?.media_mid || ''
  const prefixMap = { '128k':'M500','192k':'M800','320k':'M800','flac':'F000','flac24bit':'RS01','hires':'RS01','atmos':'atmosphere','atmos_plus':'atmosphere','master':'AIM00' }
  const prefix = prefixMap[quality] || 'M800'
  const extMap = { 'M500':'mp3','M800':'mp3','F000':'flac','RS01':'flac','AIM00':'mflac','atmosphere':'flac' }
  const ext = extMap[prefix] || 'mp3'
  const midForFile = mediaMid || songmid
  const qqKey = '1984LZXvCR'
  const qqUin = '1234567890'
  const pgv_pvid = Math.floor(Math.random() * 10000000000).toString()
  const qqCookie = `qm_keyst=${qqKey}; uin=o${qqUin}; pgv_pvid=${pgv_pvid}; qqmusic_key=${qqKey}; qqmusic_uin=o${qqUin}; psrf_qqaccess_token=${qqKey}; ts_uid=${pgv_pvid}; psi=${pgv_pvid}`

  // 策略A: ut.y.qq.com GetEVkey
  const filename = `${prefix}${midForFile}.${ext}`
  const bodyA = {
    comm: { ct: 19, cv: 0, guid: pgv_pvid, tmeAppID: 'qqmusic', qq: qqUin },
    hot: { method: 'CgiGetHotVkey', module: 'music.vkey.GetEVkey', param: { filename: [filename], songmid: [songmid] } },
    ekey: { method: 'GetEkey', module: 'music.vkey.GetEVkey', param: { finfo: [{ filename, mid: midForFile || '0' }] } }
  }
  try {
    const resp = await httpFetch('https://ut.y.qq.com/cgi-bin/musicu.fcg', {
      method: 'POST', timeout: 8000,
      headers: { 'Content-Type': 'application/json', 'Referer': 'https://y.qq.com/', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', 'Cookie': qqCookie },
      body: JSON.stringify(bodyA)
    })
    const d = resp.body
    if (d?.hot?.data?.urls?.[0]?.purl) {
      return 'https://dl.stream.qqmusic.qq.com/' + d.hot.data.urls[0].purl
    }
  } catch (e) {}

  // 策略B: u.y.qq.com platform=23
  const variants = [
    { name: '双songmid', filename: `${prefix}${songmid}${songmid}.${ext}`, uin: qqUin, loginflag: 1 },
    { name: '单songmid', filename: `${prefix}${songmid}.${ext}`, uin: qqUin, loginflag: 1 },
    { name: '双空uin', filename: `${prefix}${songmid}${songmid}.${ext}`, uin: '', loginflag: 1 },
    { name: '单空uin', filename: `${prefix}${songmid}.${ext}`, uin: '', loginflag: 1 }
  ]
  for (const v of variants) {
    try {
      const param = { filename: [v.filename], songmid: [songmid], songtype: [0], uin: v.uin, loginflag: v.loginflag, platform: '23', firstlogin: 1, newver: 1, nohash: 0, cms: 0 }
      const apiData = JSON.stringify({
        comm: { uin: v.uin ? parseInt(v.uin) : 0, format: 'json', ct: 23, cv: 0, ...(v.uin ? { qq: v.uin } : {}) },
        req_0: { module: 'vkey.GetVkeyServer', method: 'CgiGetVkey', param }
      })
      const url = `https://u.y.qq.com/cgi-bin/musicu.fcg?format=json&data=${encodeURIComponent(apiData)}`
      const resp = await httpFetch(url, {
        method: 'GET', timeout: 8000,
        headers: { 'Referer': 'https://y.qq.com/', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', 'Cookie': qqCookie }
      })
      const d = resp.body
      if (d?.code === 0 && d?.req_0?.data?.midurlinfo?.[0]?.purl) {
        const sip = d.req_0.data.sip?.[0] || 'https://dl.stream.qqmusic.qq.com/'
        return sip + d.req_0.data.midurlinfo[0].purl
      }
    } catch (e) {}
  }

  // 策略C: ut+key 增强
  try {
    const bodyC = {
      comm: { ct: 19, cv: 0, guid: pgv_pvid, tmeAppID: 'qqmusic', qq: qqUin },
      hot: { method: 'CgiGetHotVkey', module: 'music.vkey.GetEVkey', param: { filename: [filename], songmid: [songmid] } }
    }
    const resp = await httpFetch('https://ut.y.qq.com/cgi-bin/musicu.fcg', {
      method: 'POST', timeout: 8000,
      headers: { 'Content-Type': 'application/json', 'Referer': 'https://y.qq.com/', 'User-Agent': 'Mozilla/5.0 QQMusic/2201', 'Cookie': qqCookie },
      body: JSON.stringify(bodyC)
    })
    const d = resp.body
    if (d?.hot?.data?.urls?.[0]?.purl) {
      return 'https://dl.stream.qqmusic.qq.com/' + d.hot.data.urls[0].purl
    }
  } catch (e) {}

  throw new Error('QQ越权全部失败')
}

// -------- ygking QQ（全音质） --------
const getYgkingTx = async (songId, quality, musicInfo) => {
  const mid = musicInfo?.songmid || musicInfo?.strMediaMid || musicInfo?.mediaMid || songId
  if (!mid) throw new Error('ygking: 缺少 mid')
  const qMap = { '128k':'128','192k':'320','320k':'320','flac':'flac','flac24bit':'hires','hires':'hires','master':'master','atmos':'master','atmos_plus':'master' }
  const q = qMap[quality] || '320'
  const url = `https://api.ygking.cn/api/song/url?mid=${encodeURIComponent(mid)}&quality=${q}`
  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })
  const d = resp.body
  if (d?.code === 0 && d?.data?.[mid]) {
    return d.data[mid]
  }
  throw new Error('ygking 失败')
}

// -------- 残像 WY（母带） --------
const getCanxiang = async (songId, quality, musicInfo) => {
  const id = musicInfo?.songId || musicInfo?.id || songId
  const name = musicInfo?.songName || musicInfo?.name || ''
  const singer = musicInfo?.singer || ''
  const qMap = { '128k':'128k','192k':'320k','320k':'320k','flac':'flac','flac24bit':'hires','hires':'hires','master':'jymaster','atmos':'jymaster','atmos_plus':'jymaster' }
  const type = qMap[quality] || '320k'
  const token = 'canxiang_token_2026'
  let params = { token, type }
  if (id) params.id = String(id)
  else if (name) { params.msg = name + (singer ? ' ' + singer : ''); params.n = 1 }
  else throw new Error('残像: 缺少 id 或歌名')
  const query = Object.keys(params).map(k => k + '=' + encodeURIComponent(params[k])).join('&')
  const url = `https://api.canxiang.cn/api/wyymusic?${query}`
  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })
  const d = resp.body
  if (d?.code === 200 && d?.data?.url) {
    return d.data.url
  }
  throw new Error('残像 失败')
}

// -------- 星海聚合（通用） --------
const getXinghai = async (platform, songId, quality, musicInfo) => {
  const sourceMap = { kw: 'kw', kg: 'kg', mg: 'migu' }
  const source = sourceMap[platform]
  if (!source) throw new Error('星海聚合: 不支持平台 ' + platform)
  const id = platform === 'kg' ? (musicInfo?.hash || songId) : (musicInfo?.songmid || musicInfo?.rid || songId)
  if (!id) throw new Error('星海聚合: 缺少 id')
  const name = musicInfo?.name || musicInfo?.songName || ''
  const singer = musicInfo?.singer || ''
  const qMap = { '128k':'128kmp3','192k':'320kmp3','320k':'320kmp3','flac':'flac','flac24bit':'hires','hires':'hires','master':'flac','atmos':'flac','atmos_plus':'flac' }
  const qualityParam = qMap[quality] || '320kmp3'
  const url = `https://api.xinghai.com/lx/api/?source=${source}&name=${encodeURIComponent(name + ' ' + singer)}&songmid=${encodeURIComponent(id)}&quality=${qualityParam}`
  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })
  const d = resp.body
  if (d?.code === 200 && d?.url) return d.url
  throw new Error('星海聚合 失败')
}
const getXinghaiKw = (songId, quality, musicInfo) => getXinghai('kw', songId, quality, musicInfo)
const getXinghaiKg = (songId, quality, musicInfo) => getXinghai('kg', songId, quality, musicInfo)
const getXinghaiMg = (songId, quality, musicInfo) => getXinghai('mg', songId, quality, musicInfo)

// -------- yunmge 酷我 --------
const getYunmgeKw = async (songId, quality, musicInfo) => {
  const id = musicInfo?.rid || musicInfo?.songmid || songId
  if (!id) throw new Error('yunmge: 缺少 id')
  const brMap = { '128k':128, '192k':192, '320k':320, 'flac':2000, 'flac24bit':2000, 'hires':4000, 'master':4000 }
  const wantBr = brMap[quality] || 320
  const url = `https://api.yunmge.com/kuwo?key=yunmge_key&token=yunmge_token&id=${encodeURIComponent(id)}`
  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })
  const d = resp.body
  if (d?.code === 200 && d?.data?.all_bitrates) {
    const list = d.data.all_bitrates
    const brOrder = [4000, 2000, 320, 192, 128]
    for (const br of brOrder) {
      if (br < wantBr) continue
      const item = list.find(b => b.bitrate === br || String(b.bitrate) === String(br))
      if (item && item.play_url) return item.play_url
    }
    const fallback = list.find(b => b.play_url)
    if (fallback) return fallback.play_url
  }
  throw new Error('yunmge 失败')
}

// -------- 念心酷狗 --------
const getNianxinKg = async (songId, quality, musicInfo) => {
  const hash = musicInfo?.hash || musicInfo?.songmid || songId
  if (!hash) throw new Error('念心: 缺少 hash')
  const levelMap = { '128k':'128kmp3','192k':'320kmp3','320k':'320kmp3','flac':'2000kflac','flac24bit':'4000kflac','hires':'hires','master':'4000kflac','atmos':'4000kflac','atmos_plus':'4000kflac' }
  const level = levelMap[quality] || '320kmp3'
  const url = `https://mcp.nianxinxz.com/kgqq/kg.php?id=${encodeURIComponent(hash)}&level=${level}&type=mp3`
  const resp = await httpFetch(url, { method: 'GET', timeout: 8000 })
  const d = resp.body
  if (d?.code === 200 && d?.url) return d.url
  if (typeof d === 'string' && d.startsWith('http')) return d
  throw new Error('念心 失败')
}

// ==================== QQ音乐 后端接口列表（按优先级排列） ====================

const TX_BACKENDS = [

  // === 后端1: QQ官方接口（带Cookie可解锁VIP） ===
  {
    name: 'QQ官方',
    fetch: async (songmid, quality) => {
      const fileInfo = TX_FILE_CONFIG[quality]
      if (!fileInfo) throw new Error('不支持的音质')
      const guid = randomGuid()
      const file = fileInfo.s + songmid + fileInfo.e
      const reqData = {
        req_0: {
          module: 'vkey.GetVkeyServer',
          method: 'CgiGetVkey',
          param: { filename: [file], guid, songmid: [songmid], songtype: [0], uin: '0', loginflag: HAS_TX_COOKIE ? 1 : 0, platform: '20' },
        },
        loginUin: '0',
        comm: { uin: '0', format: 'json', ct: 24, cv: 0 },
      }
      const headers = { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0', Referer: 'https://y.qq.com/' }
      if (HAS_TX_COOKIE) headers.Cookie = TX_COOKIE
      const res = await httpFetch('https://u.y.qq.com/cgi-bin/musicu.fcg', { method: 'POST', headers, body: JSON.stringify(reqData) })
      const d = res.body
      if (d && d.req_0 && d.req_0.data && d.req_0.data.midurlinfo && d.req_0.data.midurlinfo[0] && d.req_0.data.midurlinfo[0].purl) {
        const sip = d.req_0.data.sip || ['https://isure.stream.qqmusic.qq.com/']
        return sip[Math.floor(Math.random() * sip.length)] + d.req_0.data.midurlinfo[0].purl
      }
      throw new Error('QQ官方: 无数据')
    },
  },

  // === 后端2: 星海音乐源主后端（yy.zddyr.top） ===
  {
    name: '星海主后端',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://yy.zddyr.top/lx/api/?source=qq&songmid=' + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海主后端: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端3: 星海音乐源备用后端（zrcdy） ===
  {
    name: '星海备后端',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://zrcdy.dpdns.org/lx/api/api.php?source=qq&songmid=' + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海备后端: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端4: 溯音API（oiapi.net） ===
  {
    name: '溯音QQ',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': '7', '320k': '5', flac: '4', flac24bit: '1', hires: '1', atmos: '1', master: '1' }
      const br = brMap[quality] || '7'
      const res = await httpFetch('https://oiapi.net/api/QQ_Music?key=oiapi-ef6133b7-ac2f-dc7d-878c-d3e207a82575&type=json&br=' + br + '&n=1&mid=' + songmid, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['data', 'music'], ['data', 'url'], ['url']])
      if (url) return url
      throw new Error('溯音QQ: 无数据')
    },
  },

  // === 后端5: xcvts API（fish源主用） ===
  {
    name: 'xcvts',
    fetch: async (songmid, quality) => {
      const apiKeys = ['78993344b9bf1105655599009cdba3d2', 'ce778eb0d1858edfb4b2071a115f1edf']
      const qualityMap = { '128k': 'standard', '320k': 'exhigh', flac: 'lossless', flac24bit: 'hires' }
      const q = qualityMap[quality] || 'standard'
      const errors = []
      for (const key of apiKeys) {
        try {
          const res = await httpFetch('https://api.xcvts.cn/api/music/qq?apiKey=' + key + '&mid=' + songmid + '&type=' + q, {
            method: 'GET', timeout: 10000,
            headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
          })
          const d = res.body
          const url = extractUrl(d, [['data', 'music'], ['data', 'url'], ['url']])
          if (url) return url
        } catch (e) { errors.push(e.message) }
      }
      throw new Error('xcvts: ' + errors.join(' | '))
    },
  },

  // === 后端6: vkeys API ===
  {
    name: 'vkeys',
    fetch: async (songmid, quality) => {
      const qualityMap = { '128k': '8', '320k': '9', flac: '10', flac24bit: '16', hires: '14', atmos: '13', atmos_plus: '12', master: '11' }
      const q = qualityMap[quality]
      if (!q) throw new Error('vkeys 不支持的音质')
      const res = await httpFetch('https://api.vkeys.cn/v2/music/tencent/geturl?mid=' + songmid + '&quality=' + q, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.data && d.data.url) return d.data.url
      if (d && d.url) return d.url
      throw new Error('vkeys: 无数据')
    },
  },

  // === 后端7: vkeys 旧版API ===
  {
    name: 'vkeys旧版',
    fetch: async (songmid, quality) => {
      const qualityMap = { '128k': '8', '320k': '9', flac: '10', flac24bit: '16', hires: '14', atmos: '13', atmos_plus: '12', master: '11' }
      const q = qualityMap[quality]
      if (!q) throw new Error('vkeys旧版 不支持的音质')
      const res = await httpFetch('https://api.vkeys.cn/music/tencent/song/link?mid=' + songmid + '&quality=' + q, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['data', 'url'], ['url']])
      if (url) return url
      throw new Error('vkeys旧版: 无数据')
    },
  },

  // === 后端8: 柳云API（liuyunidc） ===
  {
    name: '柳云API',
    fetch: async (songmid, quality) => {
      const qualityMap = { '128k': '128k', '320k': '320k', flac: 'flac', flac24bit: 'master', hires: 'atmos', atmos: 'atmos', atmos_plus: 'atmos', master: 'master' }
      const q = qualityMap[quality] || '128k'
      // 先获取card密钥
      let card = ''
      try {
        const cardRes = await httpFetch('https://github.com/CharlesPikachu/musicdl/releases/download/keys/baimusic.txt', { method: 'GET', timeout: 5000 })
        card = String(cardRes.body || '').trim()
      } catch (e) {}
      const res = await httpFetch('https://api.liuyunidc.cn/baimusic/musicurl.php?source=tx&musicId=' + songmid + '&quality=' + q + (card ? '&card=' + encodeURIComponent(card) : ''), {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', Referer: 'http://api.liuyunidc.cn/baimusic/' },
      })
      const d = res.body
      const url = extractUrl(d, [['url'], ['data', 'url']])
      if (url) return url
      throw new Error('柳云API: 无数据')
    },
  },

  // === 后端9: 317ak API ===
  {
    name: '317ak',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': '5', '320k': '6', flac: '8', flac24bit: '7', hires: '9', atmos: '10', atmos_plus: '10', master: '10' }
      const br = brMap[quality] || '5'
      const res = await httpFetch('https://api.317ak.cn/api/yinyue/qqyinyue?ckey=ZK76QJCIH5PPICJOOXUH&i=' + songmid + '&br=' + br + '&type=json&lrc=1', {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['url'], ['data', 'url']])
      if (url) return url
      throw new Error('317ak: 无数据')
    },
  },

  // === 后端10: nki.pw API（flac用） ===
  {
    name: 'nki',
    fetch: async (songmid, quality) => {
      if (quality !== 'flac') throw new Error('nki仅支持flac')
      const apiKeys = ['28fece925439b052792a97989c870ced3803a71c6b534f71e5a5338b2d31ef8', 'c4c4f5fc36bad4cacb98839e14fea40277b35ea2eb1babdad7bbde128400f3b1']
      const errors = []
      for (const key of apiKeys) {
        try {
          const res = await httpFetch('https://api.nki.pw/API/music_open_api.php?mid=' + songmid + '&apikey=' + key, {
            method: 'GET', timeout: 10000,
            headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
          })
          const d = res.body
          const url = extractUrl(d, [['song_play_url_sq'], ['song_play_url_pq'], ['song_play_url_hq'], ['song_play_url'], ['song_play_url_standard']])
          if (url) return url
        } catch (e) { errors.push(e.message) }
      }
      throw new Error('nki: ' + errors.join(' | '))
    },
  },

  // === 后端11: tang.api.s01s.cn（flac用） ===
  {
    name: 'tang',
    fetch: async (songmid, quality) => {
      if (quality !== 'flac') throw new Error('tang仅支持flac')
      const res = await httpFetch('https://tang.api.s01s.cn/music_open_api.php?mid=' + songmid, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['song_play_url_sq'], ['song_play_url_pq'], ['song_play_url_hq'], ['song_play_url'], ['song_play_url_standard']])
      if (url) return url
      throw new Error('tang: 无数据')
    },
  },

  // === 后端12: 玉宁熙API ===
  {
    name: '玉宁熙',
    fetch: async (songmid, quality) => {
      const qualityMap = { '128k': '标准', '320k': 'HQ', flac: 'SQ', flac24bit: '母带', hires: '母带', atmos: '母带', master: '母带' }
      const q = qualityMap[quality] || '标准'
      const res = await httpFetch('https://api-v2.yuafeng.cn/API/qqmusic.php?type=' + encodeURIComponent(q) + '&mid=' + songmid + '&apikey=3ff23523e47465224a3f48579acf41f241540ce04b6cc0b94164f37a5b6299d5', {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.data && d.data.music) return d.data.music
      throw new Error('玉宁熙: 无数据')
    },
  },

  // === 后端13: 收集の聚合接口（cyapi） ===
  {
    name: '收集聚合',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://cyapi.top/API/qq_music.php?apikey=1ffdf5733f5d538760e63d7e46ba17438d9f7b9dfc18c51be1109386fd74c3a1&type=json&mid=' + songmid, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.url) return d.url
      throw new Error('收集聚合: 无数据')
    },
  },

  // === 后端14: 88.lxmusic（独家音源v3/v4） ===
  {
    name: 'lxmusic88',
    fetch: async (songmid, quality) => {
      try {
        const res = await httpFetch('https://88.lxmusic.xn--fiqs8s/lxmusicv4/url/tx/' + songmid + '/' + quality, {
          method: 'GET', timeout: 8000,
          headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'x-request-key': 'lxmusic' },
        })
        const d = res.body
        if (d && (d.code === 0 || d.code === 200) && d.data) return d.data
        if (d && d.url) return d.url
      } catch (e) {}
      // 降级到v3
      const res = await httpFetch('https://88.lxmusic.xn--fiqs8s/lxmusicv3/url/tx/' + songmid + '/' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.data) return d.data
      throw new Error('lxmusic88: 无数据')
    },
  },

  // === 后端15: 长青SVIP 海棠直链 ===
  {
    name: '长青直链',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('http://175.27.166.236/kgqq1/qq.php?type=mp3&id=' + songmid + '&level=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d
      if (d && d.url) return d.url
      throw new Error('长青直链: 无数据')
    },
  },

  // === 后端16: nxinxz 念心直链 ===
  {
    name: '念心直链',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://music.nxinxz.com/kgqq/tx.php?id=' + songmid + '&level=' + quality + '&type=mp3', {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d
      if (d && d.url) return d.url
      throw new Error('念心直链: 无数据')
    },
  },

  // === 后端17: 妖狐API ===
  {
    name: '妖狐',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://api.yaohud.cn/api/music/qq_plus?id=' + songmid + '&level=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['url'], ['data', 'url']])
      if (url) return url
      throw new Error('妖狐: 无数据')
    },
  },

  // === 后端18: GD Studio API ===
  {
    name: 'GDStudio',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': '128', '320k': '320', flac: '740', flac24bit: '999', hires: '999' }
      const br = brMap[quality] || '128'
      const res = await httpFetch('https://music-api.gdstudio.xyz/api.php?types=url&source=qq&id=' + songmid + '&br=' + br, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.url) return d.url
      throw new Error('GDStudio: 无数据')
    },
  },

  // === 后端19: ChKsZ 聚合API ===
  {
    name: 'ChKsZ',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://api.chksz.top/api', {
        method: 'POST', timeout: 8000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ source: 'qq', songmid, quality }),
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('ChKsZ: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端20: Huibq API ===
  {
    name: 'Huibq',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://lxmusicapi.onrender.com/url/tx/' + songmid + '/' + quality, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Request-Key': 'share-v3' },
      })
      const d = res.body
      if (d && d.code === 0) {
        if (d.url) return d.url
        if (d.data && d.data.url) return d.data.url
      }
      throw new Error('Huibq: 无数据')
    },
  },

  // === 后端21: 聚合API（lerd.dpdns.org） ===
  {
    name: '聚合API',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://api.music.lerd.dpdns.org/tx', {
        method: 'POST', timeout: 10000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('聚合API: 无数据')
    },
  },

  // === 后端22: Fish API（gdstudio POST） ===
  {
    name: 'FishAPI',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': 128, '320k': 320, flac: 740, flac24bit: 999 }
      const br = brMap[quality]
      if (!br) throw new Error('FishAPI 不支持的音质')
      const result = await fishPost({ types: 'url', id: songmid, source: 'qq', br: br }, encodeURIComponent(songmid))
      const url = result && result.url ? cleanUrl(String(result.url)) : ''
      if (url.startsWith('http')) return url
      throw new Error('FishAPI: 无数据')
    },
  },

  // === 后端23: 汽水VIP API ===
  {
    name: '汽水VIP',
    fetch: async (songmid, quality) => {
      const levelMap = { '128k': 'standard', '320k': 'exhigh', flac: 'lossless', flac24bit: 'hires' }
      const level = levelMap[quality] || 'standard'
      const res = await httpFetch('https://api.vsaa.cn/api/music.qishui.vip?act=song&id=' + songmid + '&quality=' + level, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['data', 'data', 0, 'url'], ['data', 'data', 'url'], ['data', 'url'], ['url']])
      if (url) return url
      throw new Error('汽水VIP: 无数据')
    },
  },

  // === 后端24: HYWmusic API（白姬专用，103.79.184.97） ===
  {
    name: 'HYWmusic',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=tx&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },
      })
      const d = res.body
      if (d && d.code === 200) {
        if (d.url) return d.url
        if (d.data && d.data.url) return d.data.url
      }
      throw new Error('HYWmusic: 无数据')
    },
  },

  // === 后端xx: QQ越权（3重策略，取自星澜） ===
  { name: 'QQ越权', fetch: getQQExploit },

  // === 后端xx: ygking QQ（全音质，取自星澜） ===
  { name: 'ygking QQ', fetch: getYgkingTx },
]

// ==================== 网易云音乐 后端接口列表（按优先级排列） ====================

const WY_BACKENDS = [

  // === 前端1: ikun音源API（c.wwwweb.top，取自ikun音源v26） ===
  { name: 'ikun网易云', fetch: async (songmid, quality, musicInfo) => {
      const songId = musicInfo?.hash ?? songmid
      const res = await httpFetch('https://c.wwwweb.top/music/url', {
        method: 'POST', timeout: 10000,
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'lx-music-request/2.9.0',
          'X-Api-Key': '',
        },
        body: { source: 'wy', musicId: songId, quality: quality },
        follow_max: 5,
      })
      const d = res.body
      if (!d || isNaN(Number(d.code))) throw new Error('ikun网易云: 未知错误')
      if (d.code === 200 && d.url) return d.url
      if (d.code === 403) throw new Error('ikun网易云: 鉴权失败')
      if (d.code === 429) throw new Error('ikun网易云: 请求过速')
      throw new Error('ikun网易云: ' + (d.message || '获取URL失败'))
    },
  },

  // === 后端1: 网易云eapi官方接口（带Cookie可解锁VIP） ===
  {
    name: '网易云官方',
    fetch: async (songmid, quality) => {
      const level = WY_LEVEL_MAP[quality] || 'standard'
      const targetUrl = 'https://interface3.music.163.com/eapi/song/enhance/player/url/v1'
      const eapiUrl = '/api/song/enhance/player/url/v1'
      const payload = { ids: [Number(songmid)], level, encodeType: 'flac', immerseType: 'c51' }
      const encrypted = wyEapi(eapiUrl, payload)
      let cookieValue = 'os=pc; appver=; osver=; deviceId=pyncm!'
      if (HAS_WY_COOKIE) cookieValue = WY_COOKIE + '; ' + cookieValue
      const res = await httpFetch(targetUrl, {
        method: 'POST', timeout: 10000,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Safari/537.36 Chrome/91.0.4472.164 NeteaseMusicDesktop/2.10.2.200154',
          Referer: 'https://music.163.com/',
          Cookie: cookieValue,
        },
        form: encrypted,
      })
      const d = res.body
      if (d && d.data && d.data[0] && d.data[0].url && !d.data[0].freeTrialInfo) return d.data[0].url
      if (d && d.data && d.data[0] && d.data[0].freeTrialInfo) throw new Error('VIP歌曲仅试听（配置Cookie后可用完整版）')
      throw new Error('网易云官方: 无数据')
    },
  },

  // === 后端2: 星海音乐源VIP接口（ChKsZ） ===
  {
    name: 'ChKsZ-VIP',
    fetch: async (songmid, quality) => {
      const level = WY_LEVEL_MAP[quality] || 'standard'
      const res = await httpFetch('https://api.chksz.top/api/163_music?id=' + songmid + '&level=' + level, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', Referer: 'https://cp.chksz.top/' },
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('ChKsZ-VIP: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端3: 笒鬼鬼API（cenguigui） ===
  {
    name: '笒鬼鬼',
    fetch: async (songmid, quality) => {
      const level = WY_LEVEL_MAP[quality] || 'standard'
      const res = await httpFetch('https://api.cenguigui.cn/api/netease/music_v1.php?id=' + songmid + '&type=json&level=' + level, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.data && d.data.url) return d.data.url
      if (d && d.url) return d.url
      throw new Error('笒鬼鬼: 无数据')
    },
  },

  // === 后端4: 溯音API（oiapi） ===
  {
    name: '溯音163',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://oiapi.net/api/Music_163?id=' + songmid + '&type=json', {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.url) return d.url
      if (d && d.data && d.data[0] && d.data[0].url) return d.data[0].url
      if (d && d.data && d.data.url) return d.data.url
      throw new Error('溯音163: 无数据')
    },
  },

  // === 后端5: wyapi.toubiec.cn（洛雪音乐源用） ===
  {
    name: 'toubiec',
    fetch: async (songmid, quality) => {
      const level = WY_LEVEL_MAP[quality] || 'standard'
      const res = await httpFetch('https://wyapi.toubiec.cn/api/music/url', {
        method: 'POST', timeout: 10000,
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
          Origin: 'https://wyapi.toubiec.cn',
          Referer: 'https://wyapi.toubiec.cn/',
        },
        body: JSON.stringify({ id: songmid, level }),
      })
      const d = res.body
      if (d && d.data && d.data[0] && d.data[0].url) return d.data[0].url
      if (d && d.url) return d.url
      throw new Error('toubiec: 无数据')
    },
  },

  // === 后端6: GD Studio API ===
  {
    name: 'GDStudio',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': '128', '320k': '320', flac: '740', flac24bit: '999', hires: '999' }
      const br = brMap[quality] || '128'
      const res = await httpFetch('https://music-api.gdstudio.xyz/api.php?use_xbridge3=true&loader_name=forest&need_sec_link=1&sec_link_scene=im&theme=light&types=url&source=netease&id=' + songmid + '&br=' + br, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.url) return d.url
      throw new Error('GDStudio: 无数据')
    },
  },

  // === 后端7: 星海音乐源主后端（yy.zddyr.top） ===
  {
    name: '星海主后端',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://yy.zddyr.top/lx/api/?source=netease&songmid=' + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海主后端: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端8: 星海音乐源备用后端（zrcdy） ===
  {
    name: '星海备后端',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://zrcdy.dpdns.org/lx/api/api.php?source=netease&songmid=' + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海备后端: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端9: api.bugpk.com（多平台聚合音源） ===
  {
    name: 'bugpk',
    fetch: async (songmid, quality) => {
      const level = WY_LEVEL_MAP[quality] || 'standard'
      const res = await httpFetch('https://api.bugpk.com/api/163_music?type=json&ids=' + songmid + '&level=' + level, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['url'], ['data', 'url'], ['data', 0, 'url']])
      if (url) return url
      throw new Error('bugpk: 无数据')
    },
  },

  // === 后端10: nxinxz 念心直链 ===
  {
    name: '念心直链',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('http://music.nxinxz.com/wy.php?id=' + songmid + '&level=' + quality + '&type=mp3', {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d
      if (d && d.url) return d.url
      throw new Error('念心直链: 无数据')
    },
  },

  // === 后端11: 长青SVIP 直链 ===
  {
    name: '长青直链',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('http://175.27.166.236/wy1/wy.php?type=mp3&id=' + songmid + '&level=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d
      if (d && d.url) return d.url
      throw new Error('长青直链: 无数据')
    },
  },

  // === 后端12: 妖狐API ===
  {
    name: '妖狐',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://api.yaohud.cn/api/music/wyvip?id=' + songmid + '&level=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['url'], ['data', 'url']])
      if (url) return url
      throw new Error('妖狐: 无数据')
    },
  },

  // === 后端13: 88.lxmusic（独家音源v4） ===
  {
    name: 'lxmusic88',
    fetch: async (songmid, quality) => {
      const level = WY_LEVEL_MAP[quality] || 'standard'
      const res = await httpFetch('https://88.lxmusic.xn--fiqs8s/lxmusicv4/url/wy/' + songmid + '/' + level, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'x-request-key': 'lxmusic' },
      })
      const d = res.body
      if (d && (d.code === 0 || d.code === 200)) {
        if (d.data) return d.data
        if (d.url) return d.url
      }
      throw new Error('lxmusic88: 无数据')
    },
  },

  // === 后端14: Fish API（gdstudio POST） ===
  {
    name: 'FishAPI',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': 128, '320k': 320, flac: 740, flac24bit: 999 }
      const br = brMap[quality]
      if (!br) throw new Error('FishAPI 不支持的音质')
      const result = await fishPost({ types: 'url', id: songmid, source: 'netease', br: br }, encodeURIComponent(songmid))
      const url = result && result.url ? cleanUrl(String(result.url)) : ''
      if (url.startsWith('http')) return url
      throw new Error('FishAPI: 无数据')
    },
  },

  // === 后端15: Huibq API ===
  {
    name: 'Huibq',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://lxmusicapi.onrender.com/url/wy/' + songmid + '/' + quality, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Request-Key': 'share-v3' },
      })
      const d = res.body
      if (d && d.code === 0) {
        if (d.url) return d.url
        if (d.data && d.data.url) return d.data.url
      }
      throw new Error('Huibq: 无数据')
    },
  },

  // === 后端16: 聚合API（lerd.dpdns.org） ===
  {
    name: '聚合API',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://api.music.lerd.dpdns.org/wy', {
        method: 'POST', timeout: 10000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('聚合API: 无数据')
    },
  },

  // === 后端17: 汽水VIP API ===
  {
    name: '汽水VIP',
    fetch: async (songmid, quality) => {
      const levelMap = { '128k': 'standard', '320k': 'exhigh', flac: 'lossless', flac24bit: 'hires' }
      const level = levelMap[quality] || 'standard'
      const res = await httpFetch('https://api.vsaa.cn/api/music.qishui.vip?act=song&id=' + songmid + '&quality=' + level, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['data', 'data', 0, 'url'], ['data', 'data', 'url'], ['data', 'url'], ['url']])
      if (url) return url
      throw new Error('汽水VIP: 无数据')
    },
  },

  // === 后端18: HYWmusic API（白姬专用，103.79.184.97） ===
  {
    name: 'HYWmusic',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=wy&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },
      })
      const d = res.body
      if (d && d.code === 200) {
        if (d.url) return d.url
        if (d.data && d.data.url) return d.data.url
      }
      throw new Error('HYWmusic: 无数据')
    },
  },

  // === 后端xx: 残像 WY（母带支持，取自星澜） ===
  { name: '残像 WY', fetch: async (songmid, quality) => {
      const info = { songId: songmid, songName: '', singer: '' }
      return getCanxiang(songmid, quality, info)
    }
  },
]

// ==================== 酷我音乐(kw) 后端接口列表（按优先级排列） ====================

const KW_BACKENDS = [

  // === 后端1: 酷我流媒体直链（175.27.166.236:8928，返回二进制音频流，取自酷我流媒体音源） ===
  // 注：该服务器atmos/atmos_plus/master返回200，其他音质返回400，但URL本身即为可播放地址，无需验证
  {
    name: '酷我流媒体',
    fetch: async (songmid, quality, musicInfo) => {
      const level = KW_STREAM_LEVEL_MAP[quality] || 'master'
      const songIdTmp = musicInfo?.songmid || musicInfo?.id || musicInfo?.hash || musicInfo?.songId || musicInfo?.musicId || songmid
      if (!songIdTmp) throw new Error('酷我流媒体: 找不到歌曲ID')
      const songId = String(songIdTmp).trim()
      // 该URL返回二进制音频流，URL本身即为可播放地址，直接返回无需验证
      return 'http://175.27.166.236:8928/kwstream?id=' + encodeURIComponent(songId) + '&level=' + level + '&stream=1'
    },
  },

  // === 后端2: 星海音乐源主后端（yy.zddyr.top，带完整歌曲信息） ===
  {
    name: '星海主后端',
    fetch: async (songmid, quality, musicInfo) => {
      const name = musicInfo?.name || ''
      const singer = musicInfo?.singer || ''
      const interval = musicInfo?.interval || ''
      const albumName = musicInfo?.albumName || musicInfo?.album || ''
      const res = await httpFetch('https://yy.zddyr.top/lx/api/?source=kw&name=' + encodeURIComponent(name) + '&singer=' + encodeURIComponent(singer) + '&songmid=' + encodeURIComponent(songmid) + '&interval=' + encodeURIComponent(interval) + '&albumName=' + encodeURIComponent(albumName) + '&quality=' + quality, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海主后端: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端2: 星海音乐源备用后端（zrcdy，带完整歌曲信息） ===
  {
    name: '星海备后端',
    fetch: async (songmid, quality, musicInfo) => {
      const name = musicInfo?.name || ''
      const singer = musicInfo?.singer || ''
      const interval = musicInfo?.interval || ''
      const albumName = musicInfo?.albumName || musicInfo?.album || ''
      const res = await httpFetch('https://zrcdy.dpdns.org/lx/api/api.php?source=kw&name=' + encodeURIComponent(name) + '&singer=' + encodeURIComponent(singer) + '&songmid=' + encodeURIComponent(songmid) + '&interval=' + encodeURIComponent(interval) + '&albumName=' + encodeURIComponent(albumName) + '&quality=' + quality, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海备后端: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端3: 笒鬼鬼API（cenguigui） ===
  {
    name: '笒鬼鬼',
    fetch: async (songmid, quality) => {
      const level = KW_LEVEL_MAP[quality] || '128k'
      const res = await httpFetch('https://api.cenguigui.cn/api/kuwo/music_v1.php?id=' + songmid + '&type=song&format=json&level=' + level, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['data', 'url'], ['url']])
      if (url) return url
      throw new Error('笒鬼鬼: 无数据')
    },
  },

  // === 后端4: 聚合API（lerd.dpdns.org） ===
  {
    name: '聚合API',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://api.music.lerd.dpdns.org/kw', {
        method: 'POST', timeout: 10000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('聚合API: 无数据')
    },
  },

  // === 后端5: 妖狐API ===
  {
    name: '妖狐',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://api.yaohud.cn/api/music/kwvip?id=' + songmid + '&level=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['url'], ['data', 'url']])
      if (url) return url
      throw new Error('妖狐: 无数据')
    },
  },

  // === 后端6: 长青直链 ===
  {
    name: '长青直链',
    fetch: async (songmid, quality) => {
      const level = qualityToLevel(quality)
      const res = await httpFetch('http://175.27.166.236/kgqq1/kw.php?type=mp3&id=' + songmid + '&level=' + level, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d
      if (d && d.url) return d.url
      throw new Error('长青直链: 无数据')
    },
  },

  // === 后端7: 念心直链 ===
  {
    name: '念心直链',
    fetch: async (songmid, quality) => {
      const level = qualityToLevel(quality)
      const res = await httpFetch('https://music.nxinxz.com/kgqq/kw.php?id=' + songmid + '&level=' + level + '&type=mp3', {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d
      if (d && d.url) return d.url
      throw new Error('念心直链: 无数据')
    },
  },

  // === 后端8: 酷我官方接口（KuwoDES格式，surl=1） ===
  {
    name: '酷我官方',
    fetch: async (songmid, quality, musicInfo) => {
      const brMap = { '128k': '128kmp3', '192k': '128kmp3', '320k': '320kmp3', flac: '2000kflac', flac24bit: '4000kflac' }
      const br = brMap[quality]
      if (!br) throw new Error('酷我官方 不支持的音质')
      let rid = musicInfo?.rid || ''
      if (!rid && musicInfo?.musicrid) rid = String(musicInfo.musicrid).replace(/^MUSIC_/, '')
      if (!rid) rid = songmid
      // 使用KuwoDES格式，surl=1让服务器返回surl字段
      const res = await httpFetch('https://mobi.kuwo.cn/mobi.s?f=web&rid=' + rid + '&br=' + br + '&source=jiakong&type=convert_url_with_sign&surl=1', {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.114 Mobile Safari/537.36' },
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.surl) return d.data.surl
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('酷我官方: 无数据')
    },
  },

  // === 后端9: 酷我手机版（不同source标识） ===
  {
    name: '酷我手机版',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': '128kmp3', '192k': '128kmp3', '320k': '320kmp3', flac: '2000kflac', flac24bit: '4000kflac' }
      const br = brMap[quality]
      if (!br) throw new Error('酷我手机版 不支持的音质')
      const res = await httpFetch('https://nmobi.kuwo.cn/mobi.s?f=web&user=0&source=kwplayerhd_ar_4.3.0.8_tianbao_T1A_qirui.apk&type=convert_url_with_sign&rid=' + songmid + '&br=' + br, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36' },
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      if (d && d.code === 200 && d.data && d.data.surl) return d.data.surl
      throw new Error('酷我手机版: 无数据')
    },
  },

  // === 后端10: 酷我车机版（不同source标识） ===
  {
    name: '酷我车机版',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': '128kmp3', '192k': '128kmp3', '320k': '320kmp3', flac: '2000kflac', flac24bit: '4000kflac' }
      const br = brMap[quality]
      if (!br) throw new Error('酷我车机版 不支持的音质')
      const res = await httpFetch('https://mobi.kuwo.cn/mobi.s?f=web&user=0&source=kwplayercar_ar_6.0.0.9_B_jiakong_vh.apk&type=convert_url_with_sign&br=' + br + '&sig=0&rid=' + songmid, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36' },
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      if (d && d.code === 200 && d.data && d.data.surl) return d.data.surl
      throw new Error('酷我车机版: 无数据')
    },
  },

  // === 后端11: 聆澜API ===
  {
    name: '聆澜',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://source.shiqianjiang.cn/api/music/url?source=kw&songId=' + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      if (d && d.data && d.data.url) return d.data.url
      throw new Error('聆澜: 无数据')
    },
  },

  // === 后端12: HYWmusic API（白姬专用，103.79.184.97） ===
  {
    name: 'HYWmusic',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=kw&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },
      })
      const d = res.body
      if (d && d.code === 200) {
        if (d.url) return d.url
        if (d.data && d.data.url) return d.data.url
      }
      throw new Error('HYWmusic: 无数据')
    },
  },

  // === 后端13: 溯音酷我（oiapi.net，搜索式API，不依赖songmid） ===
  {
    name: '溯音酷我',
    fetch: async (songmid, quality, musicInfo) => {
      const brMap = { '128k': '7', '192k': '5', '320k': '5', flac: '1', flac24bit: '1' }
      const br = brMap[quality] || '7'
      const name = musicInfo?.name || ''
      const singer = musicInfo?.singer || ''
      const keyword = name + (singer ? ' ' + singer : '')
      if (!keyword) throw new Error('溯音酷我: 缺少歌曲名')
      const res = await httpFetch('https://oiapi.net/api/Kuwo?msg=' + encodeURIComponent(keyword) + '&n=1&br=' + br, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.data && d.data.url) return d.data.url
      if (d && d.url) return d.url
      throw new Error('溯音酷我: 无数据')
    },
  },

  // === 后端14: Hello World KW API（lxmusic.xn--fiqs8s，带SHA256签名） ===
  {
    name: 'HelloWorld',
    fetch: async (songmid, quality, musicInfo) => {
      const songId = musicInfo?.rid || musicInfo?.hash || musicInfo?.songmid || musicInfo?.id || songmid
      if (!songId) throw new Error('HelloWorld: 找不到歌曲ID')
      const requestPath = '/lxmusicv4/url/kw/' + songId + '/' + quality
      const sign = helloWorldSign(requestPath)
      const url = HELLO_WORLD_API_URL + requestPath + '?sign=' + sign
      const res = await httpFetch(url, {
        method: 'GET', timeout: 10000,
        headers: {
          'accept': 'application/json',
          'x-request-key': HELLO_WORLD_API_KEY,
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      })
      const d = res.body
      if (d && (d.code === 0 || d.code === 200)) {
        const musicUrl = d.data || d.url
        if (musicUrl) return musicUrl
      }
      throw new Error('HelloWorld: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端xx: yunmge酷我（多码率选择，取自星澜） ===
  { name: 'yunmge酷我', fetch: getYunmgeKw },

  // === 后端xx: 星海酷我（通用聚合，取自星澜） ===
  { name: '星海酷我', fetch: getXinghaiKw },
]

// ==================== 酷狗音乐(kg) 后端接口列表（按优先级排列） ====================

const KG_BACKENDS = [

  // === 后端1: 长青海棠主后端（musicserver.haitangw.cc，取自长青SVIP音源二改版主API） ===
  {
    name: '长青海棠',
    fetch: async (songmid, quality, musicInfo) => {
      const level = KG_LEVEL_MAP[quality] || 'standard'
      const hash = musicInfo?.hash || musicInfo?.songmid || songmid
      const res = await httpFetch('https://musicserver.haitangw.cc/v1/music/resolve-url', {
        method: 'POST', timeout: 10000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ source: 'kg', rid: hash, level: level }),
      })
      const d = res.body
      // 响应格式: {code: 0, data: {url: "..."}}
      if (d && d.code === 0 && d.data && d.data.url) return d.data.url
      throw new Error('长青海棠: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端2: 长青SVIP直链（取自Hei Music，直接构造URL，不发起HTTP请求） ===
  {
    name: '长青SVIP直链',
    fetch: async (songmid, quality, musicInfo) => {
      const level = KG_LEVEL_MAP[quality] || 'standard'
      const hash = musicInfo?.hash || musicInfo?.songmid || songmid
      // 直接构造URL，该URL本身即为有效直链
      const url = 'https://music.haitangw.cc/kgqq1/kg.php?type=mp3&id=' + hash + '&level=' + level
      const res = await httpFetch(url, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d
      if (d && d.url) return d.url
      throw new Error('长青SVIP直链: 无数据')
    },
  },

  // === 后端3: 长青直链（175.27.166.236，备用） ===
  {
    name: '长青直链',
    fetch: async (songmid, quality, musicInfo) => {
      const level = KG_LEVEL_MAP[quality] || 'standard'
      const hash = musicInfo?.hash || songmid
      const res = await httpFetch('http://175.27.166.236/kgqq1/kg.php?type=mp3&id=' + hash + '&level=' + level, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d
      if (d && d.url) return d.url
      throw new Error('长青直链: 无数据')
    },
  },

  // === 后端4: 长青POST（175.27.166.236 POST接口） ===
  {
    name: '长青POST',
    fetch: async (songmid, quality, musicInfo) => {
      const level = KG_LEVEL_MAP[quality] || 'standard'
      const hash = musicInfo?.hash || songmid
      const res = await httpFetch('http://175.27.166.236/kgqq1/kg.php', {
        method: 'POST', timeout: 10000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ source: 'kg', id: hash, level: level }),
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d
      if (d && d.url) return d.url
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('长青POST: 无数据')
    },
  },

  // === 后端5: 星海音乐源主后端（yy.zddyr.top） ===
  {
    name: '星海主后端',
    fetch: async (songmid, quality, musicInfo) => {
      const hash = musicInfo?.hash || (musicInfo?._types?.[quality]?.hash) || songmid
      const albumId = musicInfo?.albumId || ''
      const mainHash = hash
      const res = await httpFetch('https://yy.zddyr.top/lx/api/?source=kg&quality=' + quality + '&songmid=' + (musicInfo?.songmid || songmid) + '&albumId=' + albumId + '&mainHash=' + mainHash + '&hash=' + hash, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海主后端: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端6: 星海音乐源备用后端（zrcdy） ===
  {
    name: '星海备后端',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://zrcdy.dpdns.org/lx/api/api.php?source=kg&songmid=' + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海备后端: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端7: 聚合API（lerd.dpdns.org） ===
  {
    name: '聚合API',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://api.music.lerd.dpdns.org/kg', {
        method: 'POST', timeout: 10000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('聚合API: 无数据')
    },
  },

  // === 后端8: Hello World KG API（lxmusic.xn--fiqs8s，带SHA256签名） ===
  {
    name: 'HelloWorld',
    fetch: async (songmid, quality, musicInfo) => {
      const songId = musicInfo?.hash || musicInfo?.songmid || musicInfo?.id || songmid
      if (!songId) throw new Error('HelloWorld: 找不到歌曲ID')
      const requestPath = '/lxmusicv4/url/kg/' + songId + '/' + quality
      const sign = helloWorldSign(requestPath)
      const url = HELLO_WORLD_API_URL + requestPath + '?sign=' + sign
      const res = await httpFetch(url, {
        method: 'GET', timeout: 10000,
        headers: {
          'accept': 'application/json',
          'x-request-key': HELLO_WORLD_API_KEY,
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      })
      const d = res.body
      if (d && (d.code === 0 || d.code === 200)) {
        const musicUrl = d.data || d.url
        if (musicUrl) return musicUrl
      }
      throw new Error('HelloWorld: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端9: 妖狐API ===
  {
    name: '妖狐',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://api.yaohud.cn/api/music/kgvip?id=' + songmid + '&level=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['url'], ['data', 'url']])
      if (url) return url
      throw new Error('妖狐: 无数据')
    },
  },

  // === 后端10: 念心KG ===
  {
    name: '念心KG',
    fetch: async (songmid, quality) => {
      const level = KG_LEVEL_MAP[quality] || 'standard'
      const res = await httpFetch('https://music.nxinxz.com/kgqq/kg.php?id=' + songmid + '&level=' + level + '&type=mp3', {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d
      throw new Error('念心KG: 无数据')
    },
  },

  // === 后端11: ChKsZ 聚合API ===
  {
    name: 'ChKsZ',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://api.chksz.top/api', {
        method: 'POST', timeout: 8000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ source: 'kg', songmid, quality }),
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('ChKsZ: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端12: 海棠API（使用KG_LEVEL_MAP修正master音质） ===
  {
    name: '海棠API',
    fetch: async (songmid, quality, musicInfo) => {
      const level = KG_LEVEL_MAP[quality] || 'standard'
      const hash = musicInfo?.hash || (musicInfo?._types?.[quality]?.hash) || songmid
      const res = await httpFetch('https://musicapi.haitangw.net/kgqq/kg.php?type=json&id=' + hash + '&level=' + level, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      const url = extractUrl(d, [['url'], ['data', 'url']])
      if (url) return url
      throw new Error('海棠API: 无数据')
    },
  },

  // === 后端13: 酷狗官方API（直接调用酷狗官方接口） ===
  {
    name: '酷狗官方',
    fetch: async (songmid, quality, musicInfo) => {
      const hash = musicInfo?.hash || songmid
      const albumId = musicInfo?.albumId || ''
      const res = await httpFetch('https://wwwapi.kugou.com/yy/index.php?r=play/getdata&hash=' + hash + '&platid=4&album_id=' + albumId + '&mid=00000000000000000000000000000000', {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://www.kugou.com/' },
      })
      const d = res.body
      if (d && d.status === 1 && d.data && d.data.play_backup_url) return d.data.play_backup_url
      if (d && d.status === 1 && d.data && d.data.play_url) return d.data.play_url
      throw new Error('酷狗官方: 无数据')
    },
  },

  // === 后端14: 聆澜API ===
  {
    name: '聆澜',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://source.shiqianjiang.cn/api/music/url?source=kg&songId=' + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      if (d && d.data && d.data.url) return d.data.url
      throw new Error('聆澜: 无数据')
    },
  },

  // === 后端15: HYWmusic API（白姬专用，103.79.184.97） ===
  {
    name: 'HYWmusic',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=kg&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },
      })
      const d = res.body
      if (d && d.code === 200) {
        if (d.url) return d.url
        if (d.data && d.data.url) return d.data.url
      }
      throw new Error('HYWmusic: 无数据')
    },
  },

  // === 后端16: GD Studio API ===
  {
    name: 'GDStudio',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': '128', '320k': '320', flac: '740', flac24bit: '999', hires: '999' }
      const br = brMap[quality] || '128'
      const res = await httpFetch('https://music-api.gdstudio.xyz/api.php?types=url&source=kg&id=' + songmid + '&br=' + br, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.url) return d.url
      throw new Error('GDStudio: 无数据')
    },
  },

  // === 后端xx: 星海酷狗（通用聚合，取自星澜） ===
  { name: '星海酷狗', fetch: getXinghaiKg },

  // === 后端xx: 念心酷狗（多码率，取自星澜） ===
  { name: '念心酷狗', fetch: getNianxinKg },
]

// ==================== 咪咕音乐(mg) 后端接口列表（按优先级排列） ====================

const MG_BACKENDS = [

  // === 后端1: 星海音乐源主后端（yy.zddyr.top） ===
  {
    name: '星海主后端',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://yy.zddyr.top/lx/api/?source=migu&songmid=' + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海主后端: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端2: 星海音乐源备用后端（zrcdy） ===
  {
    name: '星海备后端',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://zrcdy.dpdns.org/lx/api/api.php?source=migu&songmid=' + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      throw new Error('星海备后端: ' + (d?.msg || '无数据'))
    },
  },

  // === 后端3: 聚合API（lerd.dpdns.org） ===
  {
    name: '聚合API',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://api.music.lerd.dpdns.org/mg', {
        method: 'POST', timeout: 10000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({ musicInfo: { songmid }, type: quality }),
      })
      const d = res.body
      if (d && d.code === 200 && d.data && d.data.url) return d.data.url
      throw new Error('聚合API: 无数据')
    },
  },

  // === 后端4: GD Studio API ===
  {
    name: 'GDStudio',
    fetch: async (songmid, quality) => {
      const brMap = { '128k': '128', '320k': '320', flac: '1000' }
      const br = brMap[quality] || '128'
      const res = await httpFetch('https://music-api.gdstudio.xyz/api.php?types=url&source=migu&id=' + songmid + '&br=' + br, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.url) return d.url
      throw new Error('GDStudio: 无数据')
    },
  },

  // === 后端5: Migu直接源（Hei Music） ===
  {
    name: 'Migu直接源',
    fetch: async (songmid, quality) => {
      const level = qualityToLevel(quality)
      const res = await httpFetch('https://music.migu.cn/v3/api/music/audioPlayer/getPlayInfo?copyrightId=' + encodeURIComponent(String(songmid)) + '&level=' + level, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', Referer: 'https://music.migu.cn/' },
      })
      const d = res.body
      if (d && d.data && d.data.playUrl) return d.data.playUrl
      if (d && d.url) return d.url
      if (d && d.playUrl) return d.playUrl
      throw new Error('Migu直接源: 无数据')
    },
  },

  // === 后端6: Migu API（Hei Music） ===
  {
    name: 'Migu API',
    fetch: async (songmid, quality) => {
      const levelMap = { '128k': 'PQ', '320k': 'HQ', flac: 'SQ', flac24bit: 'ZQ' }
      const level = levelMap[quality] || 'HQ'
      const res = await httpFetch('https://app.c.nf.migu.cn/MIGUM2.0/strategy/listen-url/v2.2?copyrightId=' + encodeURIComponent(String(songmid)) + '&quality=' + level, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36', Referer: 'https://app.c.nf.migu.cn/' },
      })
      const d = res.body
      if (d && d.data && d.data.url) return d.data.url
      if (d && d.url) return d.url
      if (d && d.data && d.data.playUrl) return d.data.playUrl
      throw new Error('Migu API: 无数据')
    },
  },

  // === 后端7: 星海后端（Hei Music xhbackend） ===
  {
    name: '星海后端',
    fetch: async (songmid, quality) => {
      const level = qualityToLevel(quality)
      const res = await httpFetch('https://api.xinghai-backend.cn/migu?id=' + encodeURIComponent(String(songmid)) + '&quality=' + level, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      if (d && d.data && d.data.url) return d.data.url
      throw new Error('星海后端: 无数据')
    },
  },

  // === 后端8: 长青直链（haitangw） ===
  {
    name: '长青直链',
    fetch: async (songmid, quality) => {
      const level = qualityToLevel(quality)
      const res = await httpFetch('https://music.haitangw.cc/musicapi/mg.php?type=mp3&id=' + encodeURIComponent(String(songmid)) + '&level=' + level, {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d
      if (d && d.url) return d.url
      throw new Error('长青直链: 无数据')
    },
  },

  // === 后端9: 念心直链 ===
  {
    name: '念心直链',
    fetch: async (songmid, quality) => {
      const level = qualityToLevel(quality)
      const res = await httpFetch('http://music.nxinxz.com/mg.php?id=' + encodeURIComponent(String(songmid)) + '&level=' + level + '&type=mp3', {
        method: 'GET', timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
      const d = res.body
      if (typeof d === 'string' && (d.startsWith('http://') || d.startsWith('https://'))) return d
      if (d && d.url) return d.url
      throw new Error('念心直链: 无数据')
    },
  },

  // === 后端10: 聆澜API ===
  {
    name: '聆澜',
    fetch: async (songmid, quality) => {
      const res = await httpFetch('https://source.shiqianjiang.cn/api/music/url?source=mg&songId=' + songmid + '&quality=' + quality, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      })
      const d = res.body
      if (d && d.code === 200 && d.url) return d.url
      if (d && d.data && d.data.url) return d.data.url
      throw new Error('聆澜: 无数据')
    },
  },

  // === 后端11: HYWmusic API（白姬专用，103.79.184.97） ===
  {
    name: 'HYWmusic',
    fetch: async (songmid, quality) => {
      const res = await httpFetch(HYW_API_BASE + '/api/music/url?source=mg&songId=' + songmid + '&quality=' + quality + '&key=' + HYW_CARD_KEY, {
        method: 'GET', timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', 'X-Card-Key': HYW_CARD_KEY },
      })
      const d = res.body
      if (d && d.code === 200) {
        if (d.url) return d.url
        if (d.data && d.data.url) return d.data.url
      }
      throw new Error('HYWmusic: 无数据')
    },
  },

  // === 后端xx: 星海咪咕（通用聚合，取自星澜） ===
  { name: '星海咪咕', fetch: getXinghaiMg },
]

// ==================== 获取音乐URL（优先级窗口并发，语义与原串行一致） ====================

// 杰翔安全加速：把后端按「优先级窗口」并发请求，但只采纳「最小索引(最高优先级)成功者」。
// 这样最终返回的 URL 与「串行按优先级逐个尝试」在数学上完全一致（不会让快但失效的低优先级后端抢先），
// 仅把「逐个等」变成「每窗口并行等」，大幅缩短等待；不改变洛雪对 musicUrl 的校验语义。
// 纪律：单个后端的 fetch/签名逻辑原样调用 —— 不并发竞速(firstSuccess)、不拦 4xx、不硬拒 URL、不动 KW 索引选择。
const CONCURRENCY = 4 // 单窗口同时发起的后端数；本窗口全军覆没才降级到下一窗口，避免无效等待
const isPlayableUrl = (u) => typeof u === 'string' && /^https?:\/\//i.test(u.trim()) // 仅做「像不像直链」的兜底，不替代洛雪自身的可达性探测

const handleGetMusicUrl = async (source, musicInfo, quality) => {
  const songId = musicInfo.hash ?? musicInfo.songmid ?? musicInfo.id
  if (!songId) throw new Error('无法获取歌曲ID')

  let backends = {
    tx: TX_BACKENDS,
    wy: WY_BACKENDS,
    kw: KW_BACKENDS,
    kg: KG_BACKENDS,
    mg: MG_BACKENDS,
  }[source]

  if (!backends) throw new Error('未知音源: ' + source)

  // 酷我音乐：高音质（atmos/atmos_plus/master）走流媒体直链，普通音质走星海等其他后端（保持原版索引逻辑不变）
  if (source === 'kw') {
    const highQuality = ['atmos', 'atmos_plus', 'master']
    if (highQuality.includes(quality)) {
      backends = [backends[0]]
    } else {
      backends = backends.filter((_, i) => i !== 0)
    }
  }

  const errors = []
  const B = backends.length

  // 优先级竞价窗口：每窗口最多 CONCURRENCY 个后端并发请求，但一旦「最高优先级(最小索引)成功者」可确定就立即返回，
  // 不再等同窗口内排在它后面的慢后端——这正是此前比原版慢的根因（Promise.allSettled 会傻等窗口里最慢的那个）。
  // 返回结果与「串行按优先级逐个尝试」完全一致：只有 backends[0..i-1] 全失败且 backends[i] 成功才采用 i，不改变洛雪对 musicUrl 的校验语义。
  const raceWindow = (indices) => new Promise((resolve) => {
    const outcomes = {} // i -> url(成功) | null(失败/非直链)
    const decide = () => {
      for (const i of indices) {
        if (!(i in outcomes)) return        // 更低优先级的后端还没结果，不能下结论，继续等
        if (outcomes[i]) {                   // 当前最低优先级已成功 -> 采用它（更高优先级无需再等）
          console.log('[' + source + '] ' + backends[i].name + ' 成功')
          resolve(outcomes[i])
          return
        }
        // 当前最低优先级失败 -> 看下一个更高优先级
      }
      resolve(null) // 本窗口全部失败
    }
    indices.forEach((i) => {
      backends[i].fetch(songId, quality, musicInfo).then(
        (url) => {
          const u = isPlayableUrl(url) ? url : null
          if (!u) { errors.push(backends[i].name + ': 返回非直链'); console.log('[' + source + '] ' + backends[i].name + ' 返回非直链') }
          outcomes[i] = u
          decide()
        },
        (e) => {
          const msg = e && e.message ? e.message : String(e)
          errors.push(backends[i].name + ': ' + msg)
          console.log('[' + source + '] ' + backends[i].name + ' 失败: ' + msg)
          outcomes[i] = null
          decide()
        }
      )
    })
  })

  for (let start = 0; start < B; start += CONCURRENCY) {
    const end = Math.min(start + CONCURRENCY, B)
    const indices = []
    for (let i = start; i < end; i++) indices.push(i)
    const win = await raceWindow(indices) // 本窗口内有成功则立即返回；全失败才降级下一窗口
    if (win) return win
  }

  throw new Error('所有后端均失败（共' + B + '个）\n' + errors.join('\n'))
}

// ==================== 注册请求事件 ====================

on(EVENT_NAMES.request, ({ action, source, info }) => {
  switch (action) {
    case 'musicUrl':
      return handleGetMusicUrl(source, info.musicInfo, info.type)
        .then((data) => Promise.resolve(data))
        .catch((err) => Promise.reject(err))
    default:
      return Promise.reject('action not support: ' + action)
  }
})

// ==================== 初始化音源 ====================

const musicSources = {}
MUSIC_SOURCE.forEach((item) => {
  const nameMap = {
    tx: 'QQ音乐',
    wy: '网易云音乐',
    kw: '酷我音乐',
    kg: '酷狗音乐',
    mg: '咪咕音乐',
  }
  musicSources[item] = {
    name: nameMap[item] || item,
    type: 'music',
    actions: ['musicUrl'],
    qualitys: MUSIC_QUALITY[item],
  }
})

send(EVENT_NAMES.inited, {
  status: true,
  openDevTools: false,
  sources: musicSources,
})

console.log('[QQ音乐+网易云音乐+酷我+酷狗+咪咕聚合音源 v4.4.1] 已加载完成')
console.log('[QQ音乐] 后端数: ' + TX_BACKENDS.length + ' Cookie: ' + (HAS_TX_COOKIE ? '已配置' : '未配置'))
console.log('[网易云音乐] 后端数: ' + WY_BACKENDS.length + ' Cookie: ' + (HAS_WY_COOKIE ? '已配置' : '未配置'))
console.log('[酷我音乐] 后端数: ' + KW_BACKENDS.length)
console.log('[酷狗音乐] 后端数: ' + KG_BACKENDS.length + ' 主API: 长青海棠')
console.log('[咪咕音乐] 后端数: ' + MG_BACKENDS.length)

  })()
  // ===== end member: jiexiang =====


  // ===== member: helloworld (HelloWorld 音源) =====
  ;(function () {
    var __lx = __mkLx("helloworld")
/*!
 * @name 𝖧౿ᥣᥣ𝗈 Ԝ𝗈𝗋ᥣᑯ
 * @author hello world
 * @version 260925
 * @description 每天都要开心哦,无论如何...
 * 1004342496←有bug就说(应该没有🤓)或者催更
 */

const ENABLE_CACHE = true;
const CACHE_TTL = 20 * 60 * 1000;
const TIMEOUT = 10000;
const RACE_APIS = false;
const CONFIG = {
  kw: {
    name: '酷我音乐',
    apis: [
      {
        api: 'https://musicserver.haitangw.cc/v1/music/resolve-url',
        idField: ['hash', 'songmid', 'rid', 'id'],
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Mozilla/5.0'
        },
        body: { source: 'kw', rid: '{id}', level: '{quality}' },
        urlField: ['data.url'],
        quality: {
          atmos: 'atmos',
          atmos_plus: 'atmos_plus',
          master: 'master'
        }
      },
{
  api: 'http://nmobi.kuwo.cn/mobi.s?f=web&user=0&source=kwplayerhd_ar_1.1.4.5_tianbao_T1A_qirui.apk&type=convert_url_with_sign&rid={id}&br={quality}',
  idField: ['rid', 'hash', 'songId', 'id', 'songmid'],
  urlField: ['data.url'],
  quality: {
    '128k': '128kmp3',
    '320k': '320kmp3',
    flac: '2000kflac',
    flac24bit: '4000kflac',
    hires: '4000kflac',
    atmos: '20201kmflac',
    atmos_plus: '20501kmflac',
    master: '20900kmflac'
  },
  headers: {
    'User-Agent': 'Mozilla/5.0 (Linux; Android) AppleWebKit/537.36'
        }
      }
    ]
  },
  kg: {
    name: '酷狗音乐',
    apis: [
      {
        api: 'http://103.79.184.97/api/music/url?source=kg&songId={id}&quality={quality}&key=6C1F-53W0-GRKI-EVFG',
        idField: ['hash', 'songmid', 'id', 'rid'],
        headers: {
          'User-Agent': 'Mozilla/5.0',
          'X-Card-Key': '6C1F-53W0-GRKI-EVFG'
        },
        urlField: ['url', 'data.url'],
        quality: {
          '128k': '128k',
          '320k': '320k',
          flac: 'flac'
        }
      },
      {
        api: 'https://yy.zddyr.top/lx/api/?source=kg&quality={quality}&mainHash={id}',
        idField: ['hash', 'songmid', 'id', 'rid'],
        urlField: ['url'],
        quality: {
          '128k': '128k',
          '320k': '320k',
          flac: 'flac',
          hires: 'hires'
        },
        before: (() => {
          let deviceId = '', token = '', tokenTs = 0;
          const SCRIPT = 'YYMusicSource', VER = 'v1.0.0';
          return (params) => {
            if (!deviceId) deviceId = 'lx-online-' + Math.random().toString(36).substring(2, 8) + Date.now().toString(36).slice(-4);
            if (!token || Date.now() - tokenTs > 5 * 60 * 1000) {
              const payload = { device_id: deviceId, ip: '0.0.0.0', timestamp: Math.floor(Date.now() / 1000), random: Math.random().toString(36).substring(2, 12) };
              try {
                if (__lx?.utils?.buffer?.from) {
                  const buf = __lx.utils.buffer.from(JSON.stringify(payload), 'utf-8');
                  token = __lx.utils.buffer.bufToString(buf, 'base64');
                } else { token = btoa(unescape(encodeURIComponent(JSON.stringify(payload)))); }
              } catch (e) { token = ''; }
              tokenTs = Date.now();
            }
            params.headers = params.headers || {};
            params.headers['X-Token'] = token;
            params.headers['X-Client'] = `${SCRIPT}/${VER} (Android)`;
            return params;
          };
        })()
      },
      {
        api: 'https://musicserver.haitangw.cc/v1/music/resolve-url',
        idField: ['hash', 'songmid', 'id', 'rid'],
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: { source: 'kg', rid: '{id}', level: '{quality}' },
        urlField: ['data.url'],
        quality: {
          '128k': 'standard',
          '320k': 'exhigh',
          flac: 'lossless',
          hires: 'hires',
          atmos: 'atmos',
          master: 'clear'
        }
      }
    ]
  },
  tx: {
    name: 'QQ音乐',
    apis: [
      {
        api: 'http://103.79.184.97/api/music/url?source=tx&songId={id}&quality={quality}&key=6C1F-53W0-GRKI-EVFG',
        idField: ['songmid', 'id', 'hash'],
        headers: { 'User-Agent': 'Mozilla/5.0', 'X-Card-Key': '6C1F-53W0-GRKI-EVFG' },
        urlField: ['url', 'data.url'],
        quality: { '128k': '128k', '320k': '320k', flac: 'flac', flac24bit: 'flac24bit' }
      },
      {
        api: 'https://yy.zddyr.top/lx/api/?source=tx&songmid={id}&quality={quality}',
        idField: ['songmid', 'id', 'hash'],
        urlField: ['url'],
        quality: { '128k': '128k', '320k': '320k', flac: 'flac', hires: 'hires' },
        before: (() => {
          let deviceId = '', token = '', tokenTs = 0;
          const SCRIPT = 'YYMusicSource', VER = 'v1.0.0';
          return (params) => {
            if (!deviceId) deviceId = 'lx-online-' + Math.random().toString(36).substring(2, 8) + Date.now().toString(36).slice(-4);
            if (!token || Date.now() - tokenTs > 5 * 60 * 1000) {
              const payload = { device_id: deviceId, ip: '0.0.0.0', timestamp: Math.floor(Date.now() / 1000), random: Math.random().toString(36).substring(2, 12) };
              try {
                if (__lx?.utils?.buffer?.from) {
                  const buf = __lx.utils.buffer.from(JSON.stringify(payload), 'utf-8');
                  token = __lx.utils.buffer.bufToString(buf, 'base64');
                } else { token = btoa(unescape(encodeURIComponent(JSON.stringify(payload)))); }
              } catch (e) { token = ''; }
              tokenTs = Date.now();
            }
            params.headers = params.headers || {};
            params.headers['X-Token'] = token;
            params.headers['X-Client'] = `${SCRIPT}/${VER} (Android)`;
            return params;
          };
        })()
      },
{
  api: 'https://tang.api.s01s.cn/music_open_api.php?mid={id}',
  idField: ['songmid', 'id', 'hash'],
  urlField: ['song_play_url_pq', 'song_play_url_sq', 'song_play_url_hq', 'song_play_url_standard', 'song_play_url', 'song_play_url_fq'],
  quality: {
    '128k': 'song_play_url_standard',
    '320k': 'song_play_url_hq',
    flac: 'song_play_url_sq',
    flac24bit: 'song_play_url_pq',
    atmos: 'song_play_url_pq'
  },
  after: (data) => {
    if (!data) throw new Error('tang 无响应');
    const fields = ['song_play_url_pq', 'song_play_url_sq', 'song_play_url_hq', 'song_play_url_standard', 'song_play_url', 'song_play_url_fq'];
    for (const f of fields) {
      if (typeof data[f] === 'string' && data[f].trim()) return data[f].trim();
    }
    throw new Error('tang 无链接');
  }
},
      {
        api: 'https://musicserver.haitangw.cc/v1/music/resolve-url',
        idField: ['songmid', 'id', 'hash'],
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: { source: 'tx', rid: '{id}', level: '{quality}' },
        urlField: ['data.url'],
        quality: {
          '128k': 'standard',
          '320k': 'exhigh',
          flac: 'lossless',
          flac24bit: 'hires',
          hires: 'hires',
          atmos: '1999',
          atmos_plus: '2999',
          master: 'jymaster'
          }
        },
      {
        api: 'https://a.aa.cab/qq.music?msg={keyword}&n=1&type={quality}',
        idField: ['songmid', 'id', 'hash'],
        urlField: ['data.music', 'playUrl', 'url', 'data.url'],
        quality: { '128k': '0', '320k': '1', flac: '4', master: '5' }
      }
    ]
  },
wy: {
  name: '网易云音乐',
  apis: [
    {
      api: 'https://c.wwwweb.top/music/url',
      idField: ['hash', 'songmid'],
      urlField: ['url'],
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'lx-music-desktop/2.10.1'
      },
      body: { source: 'wy', musicId: '{id}', quality: '{quality}' },
      quality: {
        '128k': '128k',
        '320k': '320k',
        flac: 'flac',
        flac24bit: 'flac24bit',
        hires: 'hires',
        atmos: 'atmos',
        master: 'master'
      },
      after: (data) => {
        if (data.code === 200 && data.url) return data.url;
        throw new Error(data.message || '无数据');
        }
      },
    {
  api: 'https://musicserver.haitangw.cc/v1/music/resolve-url',
  idField: ['songmid', 'id', 'hash'],
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
  body: { source: 'wy', rid: '{id}', level: '{quality}' },
  urlField: ['data.url'],
  quality: {
    '128k': 'standard',
    '320k': 'exhigh',
    flac: 'lossless',
    flac24bit: 'hires',
    hires: 'hires',
    atmos: 'jyeffect',
    master: 'jymaster'
        }
      },
    {
      api: 'https://yy.zddyr.top/lx/api/?source=wy&songmid={id}&quality={quality}',
      idField: ['hash', 'songmid', 'id'],
      urlField: ['url', 'data.url'],
      quality: {
        '128k': '128k',
        '320k': '320k',
        flac: 'flac',
        hires: 'hires'
      },
      before: (() => {
        let deviceId = '', token = '', tokenTs = 0;
        const SCRIPT = 'YYMusicSource', VER = 'v1.0.0';
        return (params) => {
          if (!deviceId) deviceId = 'lx-online-' + Math.random().toString(36).substring(2, 8) + Date.now().toString(36).slice(-4);
          if (!token || Date.now() - tokenTs > 5 * 60 * 1000) {
            const payload = { device_id: deviceId, ip: '0.0.0.0', timestamp: Math.floor(Date.now() / 1000), random: Math.random().toString(36).substring(2, 12) };
            try {
              if (__lx?.utils?.buffer?.from) {
                const buf = __lx.utils.buffer.from(JSON.stringify(payload), 'utf-8');
                token = __lx.utils.buffer.bufToString(buf, 'base64');
              } else { token = btoa(unescape(encodeURIComponent(JSON.stringify(payload)))); }
            } catch (e) { token = ''; }
            tokenTs = Date.now();
          }
          params.headers = params.headers || {};
          params.headers['X-Token'] = token;
          params.headers['X-Client'] = `${SCRIPT}/${VER} (Android)`;
          return params;
        };
      })()
    },
    {
      api: 'https://mcp.nianxinxz.com/share/ceshi/wy.php?id={id}&level={quality}',
      idField: ['hash', 'songmid', 'id'],
      urlField: ['url'],
      quality: {
        '128k': 'standard',
        '320k': 'exhigh',
        flac: 'lossless',
        flac24bit: 'hires',
        hires: 'hires',
        master: 'jymaster',
        atmos: 'jyeffect'
      },
      after: (data) => {
        if (data.code === 200 && data.url) return data.url;
        throw new Error(data.message || 'mcp 无数据');
      }
    },
   {
  api: 'http://103.79.184.97/api/music/url?platform=wy&songId={id}&quality={quality}&key=6C1F-53W0-GRKI-EVFG',
  idField: ['songmid', 'songId', 'id', 'hash'],
  urlField: ['url', 'data.url', 'data'],
  quality: {
    '128k': '128k',
    '320k': '320k',
    flac: 'flac',
    flac24bit: 'flac24bit',
    hires: 'hires'
  },
  headers: {
    'User-Agent': 'lx-music-mobile/2.0.0',
    'X-Card-Key': '6C1F-53W0-GRKI-EVFG'
  }
}
  ]
},
  mg: {
    name: '咪咕音乐',
    apis: [
      {
        api: 'https://yy.zddyr.top/lx/api/?source=migu&songmid={id}&quality={quality}',
        idField: ['songmid', 'id', 'hash'],
        urlField: ['url', 'data.url'],
        quality: { '128k': '128k', '320k': '320k', flac: 'flac', hires: 'hires' },
        before: (() => {
          let deviceId = '', token = '', tokenTs = 0;
          const SCRIPT = 'YYMusicSource', VER = 'v1.0.0';
          return (params) => {
            if (!deviceId) deviceId = 'lx-online-' + Math.random().toString(36).substring(2, 8) + Date.now().toString(36).slice(-4);
            if (!token || Date.now() - tokenTs > 5 * 60 * 1000) {
              const payload = { device_id: deviceId, ip: '0.0.0.0', timestamp: Math.floor(Date.now() / 1000), random: Math.random().toString(36).substring(2, 12) };
              try {
                if (__lx?.utils?.buffer?.from) {
                  const buf = __lx.utils.buffer.from(JSON.stringify(payload), 'utf-8');
                  token = __lx.utils.buffer.bufToString(buf, 'base64');
                } else { token = btoa(unescape(encodeURIComponent(JSON.stringify(payload)))); }
              } catch (e) { token = ''; }
              tokenTs = Date.now();
            }
            params.headers = params.headers || {};
            params.headers['X-Token'] = token;
            params.headers['X-Client'] = `${SCRIPT}/${VER} (Android)`;
            return params;
          };
        })()
      },
      {
        api: 'https://oiapi.net/api/MiGu_Music?msg={keyword}&br={quality}&n=1',
        idField: ['songmid', 'id', 'hash'],
        urlField: ['data.url', 'url'],
        quality: { '128k': 'LQ', '320k': 'HQ', flac: 'SQ', hires: 'SQ' }
      }
    ]
  }
}
const { EVENT_NAMES, request, on, send } = __lx;
const cache = Object.create(null);
const sourceKeys = Object.keys(CONFIG);

const getCache = k => ENABLE_CACHE && cache[k]?.expire > Date.now() ? cache[k].data : (delete cache[k], null);
const setCache = (k, d) => ENABLE_CACHE && (cache[k] = { data: d, expire: Date.now() + CACHE_TTL });

const httpRequest = (url, options = {}) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('请求超时')), options.timeout || TIMEOUT);
  request(url, {
    method: options.method || 'GET',
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36', ...options.headers },
    ...(options.body !== undefined ? { body: options.body } : {})
  }, (err, resp) => {
    clearTimeout(timer);
    if (err) return reject(err instanceof Error ? err : new Error(String(err)));
    if (!resp) return reject(new Error('空响应'));
    resolve({ body: resp.body, statusCode: resp.statusCode || resp.status || 200, url: resp.url });
  });
});

const getField = (obj, path) => path.split('.').reduce((val, p) => val == null ? undefined
  : Array.isArray(val) ? (/^\d+$/.test(p) ? val[+p] : val.map(v => v?.[p]).find(v => v != null && v !== ''))
  : val[p], obj);

const asUrl = v => typeof v === 'string' && /^(https?:)?\/\//.test(v.trim())
  ? (v.trim().startsWith('//') ? 'https:' + v.trim() : v.trim())
  : null;

const findUrl = (data, fields) => data == null ? null : asUrl(data) || fields.map(f => asUrl(getField(data, f))).find(Boolean) || null;

const getSongId = (info, fields) => fields.map(f => getField(info, f)).find(v => v !== undefined && v !== null && v !== '')?.toString() ?? '';

const qualitys = Object.create(null);
const sources = Object.create(null);
const idFieldsBySource = Object.create(null);
sourceKeys.forEach(s => {
  const apiList = CONFIG[s].apis || [];
  const qs = [...new Set(apiList.flatMap(a => Object.keys(a.quality || {})))];
  qualitys[s] = qs.reduce((acc, q) => (acc[q] = q, acc), {});
  sources[s] = { name: CONFIG[s].name, type: 'music', actions: ['musicUrl'], qualitys: qs };
  idFieldsBySource[s] = [...new Set(apiList.flatMap(a => a.idField || []))];
});
qualitys.local = {};
sources.local = { name: '本地音乐', type: 'music', actions: ['musicUrl', 'lyric', 'pic'], qualitys: [] };

const FALLBACK = {
  master: ['master', 'atmos_plus', 'atmos', 'hires', 'flac24bit', 'flac', '320k', '128k'],
  atmos_plus: ['atmos_plus', 'atmos', 'hires', 'flac24bit', 'flac', '320k', '128k'],
  atmos: ['atmos', 'hires', 'flac24bit', 'flac', '320k', '128k'],
  hires: ['hires', 'flac24bit', 'flac', '320k', '128k'],
  flac24bit: ['flac24bit', 'flac', '320k', '128k'],
  flac: ['flac', '320k', '128k'],
  '320k': ['320k', '128k'],
  '128k': ['128k'],
};

const substitute = (val, map) => typeof val === 'string'
  ? val.replace(/\{(id|quality|keyword)\}/g, (_, k) => map[k] ?? '')
  : Array.isArray(val) ? val.map(v => substitute(v, map))
  : val && typeof val === 'object' ? Object.fromEntries(Object.entries(val).map(([k, v]) => [k, substitute(v, map)]))
  : val;

const hasPlaceholder = (api, name) => [api.api, api.body, api.headers].some(v => v && JSON.stringify(v).includes(`{${name}}`));

const resolveRedirectUrl = (resp, baseUrl) => resp.url
  ? asUrl(resp.url) || (() => { try { return new URL(resp.url, baseUrl).href; } catch { return null; } })()
  : null;

const buildParams = (api, info, quality, keyword) => {
  const needsId = hasPlaceholder(api, 'id');
  const needsKeyword = hasPlaceholder(api, 'keyword');
  const id = needsId ? getSongId(info, api.idField) : '';
  if (needsId && !id) throw new Error('缺少id字段');
  if (needsKeyword && !keyword) throw new Error('缺少歌曲名');

  const map = { id, keyword, quality: api.quality ? api.quality[quality] : quality };
  let params = {
    url: substitute(api.api, map),
    headers: api.headers ? substitute(api.headers, map) : undefined,
    body: api.body ? substitute(api.body, map) : undefined
  };
  if (typeof api.before === 'function') params = api.before(params) || params;
  if (!params.url || /\{[^}]*\}/.test(params.url)) throw new Error('URL模板未配置');
  return params;
};

const runRaw = async (api, params) => {
  if (api.followRedirect === false) return params.url;
  const tryMethod = async method => {
    const r = await httpRequest(params.url, { method, headers: params.headers, timeout: api.timeout });
    if (r.statusCode >= 400) { const err = new Error(`状态码${r.statusCode}`); err.statusCode = r.statusCode; throw err; }
    return r;
  };
  const firstMethod = api.method || 'HEAD';
  let resp;
  try { resp = await tryMethod(firstMethod); }
  catch (e) { if (firstMethod === 'GET' || e.statusCode !== 405) throw e; resp = await tryMethod('GET'); }
  if ([301, 302, 303, 307, 308].includes(resp.statusCode)) {
    const abs = resolveRedirectUrl(resp, params.url);
    if (abs) return abs;
  }
  return params.url;
};

const runStandard = async (api, params) => {
  const resp = await httpRequest(params.url, {
    method: api.method || 'GET',
    headers: params.headers,
    body: params.body,
    timeout: api.timeout
  });
  if (api.followRedirect !== false && [301, 302, 303, 307, 308].includes(resp.statusCode)) {
    const abs = resolveRedirectUrl(resp, params.url);
    if (abs) return abs;
  }
  const direct = asUrl(resp.body);
  if (direct) return direct;
  const data = typeof resp.body === 'string' ? JSON.parse(resp.body) : resp.body;
  const parsed = typeof api.after === 'function' ? api.after(data) : data;
  if (typeof parsed === 'string') { const u = asUrl(parsed); if (u) return u; }
  const result = findUrl(parsed, api.urlField || ['url', 'data.url', 'playUrl']);
  if (result) return result;
  throw new Error('响应中未找到有效链接');
};

const tryApi = async (s, info, quality) => {
  const apiList = CONFIG[s].apis;
  if (!apiList?.length) throw new Error('无API配置');
  const keyword = encodeURIComponent(info.name || info.songname || '');

  const run = async api => {
    const tag = api.api.split('?')[0].split('/').pop() || 'api';
    if (api.quality && !api.quality[quality]) throw new Error(`${tag}:不支持${quality}`);
    try {
      const params = buildParams(api, info, quality, keyword);
      return await (api.raw ? runRaw(api, params) : runStandard(api, params));
    } catch (e) {
      throw new Error(`${tag}:${e.message}`);
    }
  };

  if (RACE_APIS) {
    try { return await Promise.any(apiList.map(run)); }
    catch (agg) { throw new Error(`所有API均失败(${quality}) [${(agg.errors || [agg]).map(e => e.message || String(e)).join(' | ')}]`); }
  }

  const fails = [];
  for (const api of apiList) {
    try { return await run(api); } catch (e) { fails.push(e.message || String(e)); }
  }
  throw new Error(`所有API均失败(${quality}) [${fails.join(' | ')}]`);
};

const inflight = Object.create(null);

const apis = sourceKeys.reduce((acc, s) => {
  acc[s] = {
    async musicUrl(info, quality) {
      if (!info) throw new Error('缺少musicInfo');
      const identity = getSongId(info, idFieldsBySource[s]) || [info.name, info.singer || info.artist].filter(Boolean).join('-');
      const key = `${s}_${identity || `anon${Math.random().toString(36).slice(2)}`}_${quality}`;
      const cached = getCache(key);
      if (cached) return cached;
      if (inflight[key]) return inflight[key];

      const run = (async () => {
        const fails = [];
        for (const q of FALLBACK[quality] || [quality]) {
          if (!qualitys[s].hasOwnProperty(q)) continue;
          try {
            const result = await tryApi(s, info, q);
            if (result) { setCache(key, result); return result; }
          } catch (e) { fails.push(e.message || String(e)); }
        }
        throw new Error(fails.length ? fails.join(' || ') : '所有音质均失败');
      })();

      inflight[key] = run;
      try { return await run; } finally { delete inflight[key]; }
    }
  };
  return acc;
}, {});

on(EVENT_NAMES.request, ({ source, action, info } = {}) => {
  if (!apis[source] || action !== 'musicUrl') return Promise.reject('不支持');
  if (!qualitys[source]?.[info?.type]) return Promise.reject(`不支持的音质: ${info?.type}`);
  return apis[source].musicUrl(info.musicInfo, info.type).catch(e => Promise.reject(e.message));
});

send(EVENT_NAMES.inited, { openDevTools: false, sources });
  })()
  // ===== end member: helloworld =====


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

  var PLATFORM_NAME = { wy: '网易云', tx: '企鹅/QQ', kw: '酷我', kg: '酷狗', mg: '咪咕' }
  // 只注册“实测有成员能取到无损”的平台与档位；按能力矩阵动态生成
  function computeCaps(members) {
    var map = {}
    for (var i = 0; i < members.length; i++) {
      var m = members[i]
      if (m.lossless_ok === false) continue
      var caps = m.caps || {}
      for (var p in caps) {
        if (!Object.prototype.hasOwnProperty.call(caps, p)) continue
        if (!map[p]) map[p] = {}
        for (var j = 0; j < caps[p].length; j++) map[p][caps[p][j]] = true
      }
    }
    return map
  }
  function registerSources(caps) {
    var sources = {}
    for (var p in caps) {
      if (!Object.prototype.hasOwnProperty.call(caps, p)) continue
      var qs = Object.keys(caps[p])
      // 档位顺序：24bit 优先
      qs.sort(function (a, b) { return (a === 'flac24bit' ? -1 : b === 'flac24bit' ? 1 : 0) })
      sources[p] = {
        name: '无损·' + (PLATFORM_NAME[p] || p),
        type: 'music',
        actions: ['musicUrl'],
        qualitys: qs
      }
    }
    send(E.inited, { sources: sources })
  }
  // 某平台按档位优先级排序的候选成员（只取声明了该平台无损的成员）
  function membersFor(data, caps) {
    var p = data.source
    var q = data.info && data.info.type
    var order = active.slice()
    // 优先选声明了该平台 + 该档位的成员，其次同平台任意无损档
    var exact = order.filter(function (id) {
      var m = findMember(id)
      return m && m.caps && m.caps[p] && m.caps[p].indexOf(q) >= 0
    })
    var samePlatform = order.filter(function (id) {
      var m = findMember(id)
      return m && m.caps && m.caps[p] && m.caps[p].length
    })
    var merged = exact.concat(samePlatform.filter(function (x) { return exact.indexOf(x) < 0 }))
    return merged.length ? merged : order
  }
  function findMember(id) {
    for (var i = 0; i < EMBEDDED.members.length; i++) if (EMBEDDED.members[i].id === id) return EMBEDDED.members[i]
    return null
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

    registerSources(computeCaps(EMBEDDED.members))

    fetchFirst(function (m) {
      if (!m) return
      try {
        var ids = (m.members || []).filter(function (x) { return x.lossless_ok }).map(function (x) { return x.id })
        if (ids.length) active = ids
        // manifest 若带能力矩阵，用它刷新注册（新成员可能带来新平台无损）
        if (m.members) {
          var refined = []
          for (var i = 0; i < m.members.length; i++) {
            var x = m.members[i]
            var local = findMember(x.id)
            if (x.lossless_ok && local) refined.push(local)
          }
          if (refined.length) registerSources(computeCaps(refined))
        }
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
    var order = membersFor(data, computeCaps(EMBEDDED.members))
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
