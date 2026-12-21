/*!
 * @name 无损聚合音源 v2.1 诊断版 (2026-12-21)
 * @description 歌名搜索直连 / 全音质档位 / 内置自检弹窗（社区公益接口，仅学习研究）
 * @version v2.1
 * @author WorkBuddy
 * @homepage https://github.com/xiaocheng1993/xiaocheng_YSC
 */
;(function () {
  var lx = globalThis.lx
  var E = lx.EVENT_NAMES
  var request = lx.request
  var on = lx.on
  var send = lx.send

  // ---- 自检弹窗：把真实运行环境与收到的音乐信息弹出来，仅第一次 ----
  var diagSent = false
  function diag(msg) {
    if (diagSent) return
    diagSent = true
    try { send(E.updateAlert, { log: String(msg).slice(0, 900) }) } catch (e) {}
  }

  function httpRaw(url, options, timeout) {
    return new Promise(function (resolve, reject) {
      var opt = options || {}
      opt.timeout = timeout || 8000
      var done = false
      var timer = setTimeout(function () { if (!done) { done = true; reject(new Error('超时')) } }, (timeout || 8000) + 800)
      try {
        request(url, opt, function (err, resp) {
          if (done) return
          done = true
          clearTimeout(timer)
          if (err) return reject(err)
          resolve(resp || {})
        })
      } catch (e) { clearTimeout(timer); reject(e) }
    })
  }
  async function http(url, options, timeout) {
    var resp = await httpRaw(url, options, timeout)
    return resp.body
  }
  function parse(body) {
    if (body == null) return null
    if (typeof body === 'object') return body
    try { return JSON.parse(body) } catch (e) { return null }
  }

  // ===== 腾讯 QQ：歌名搜索拿 mid → 带 mid 取链（零 ID 字段依赖）=====
  async function txBySearch(mi) {
    var word = ((mi.name || '') + ' ' + (mi.singer || '')).trim()
    if (!word) throw new Error('无歌名')
    var s = parse(await http('https://api.vkeys.cn/v2/music/tencent?word=' +
      encodeURIComponent(word) + '&quality=2', { method: 'GET' }, 8000))
    var arr = Array.isArray(s && s.data) ? s.data : (s && s.data ? [s.data] : [])
    if (!arr.length) throw new Error('搜索无结果')
    var hit = arr.find(function (d) { return d.song === mi.name }) || arr[0]
    if (!hit || !hit.mid) throw new Error('搜索无 mid')
    var d = parse(await http('https://api.vkeys.cn/v2/music/tencent?word=' +
      encodeURIComponent(word) + '&quality=2&mid=' + encodeURIComponent(hit.mid), { method: 'GET' }, 8000))
    var u = d && d.data && (d.data.url || (Array.isArray(d.data) && d.data[0] && d.data[0].url))
    if (!u || !/^https?:/.test(u)) throw new Error('取链无 url')
    return u
  }

  // 若 musicInfo 自带 mid，可直接取链（更快）；失败则回退到歌名搜索
  async function fromTx(mi) {
    var mid = mi && (mi.songmid || mi.mid || mi.strMediaMid || mi.mediaMid)
    if (mid) {
      try {
        var word = ((mi.name || '') + ' ' + (mi.singer || '')).trim() || 'music'
        var d = parse(await http('https://api.vkeys.cn/v2/music/tencent?word=' +
          encodeURIComponent(word) + '&quality=2&mid=' + encodeURIComponent(mid), { method: 'GET' }, 8000))
        var u = d && d.data && (d.data.url || (Array.isArray(d.data) && d.data[0] && d.data[0].url))
        if (u && /^https?:/.test(u)) return u
      } catch (e) {}
    }
    return txBySearch(mi)
  }

  // ===== 网易云：歌名搜索拿 id → outer/url 取链 =====
  async function fromWy(mi) {
    var id = mi && (mi.songId || mi.id || mi.musicId)
    if (!id || !/^\d+$/.test(String(id))) {
      var word = ((mi && mi.name || '') + ' ' + (mi && mi.singer || '')).trim()
      if (!word) throw new Error('无关键词')
      var s = parse(await http('https://music.163.com/api/search/get/web?s=' +
        encodeURIComponent(word) + '&type=1&limit=1&offset=0', { method: 'GET' }, 8000))
      var songs = s && s.result && s.result.songs
      if (!songs || !songs.length) throw new Error('网易搜索无结果')
      id = songs[0].id
    }
    var resp = await httpRaw('https://music.163.com/song/media/outer/url?id=' + id + '.mp3', { method: 'GET' }, 8000)
    var sc = resp.statusCode || 0
    var loc = resp.headers && (resp.headers.location || resp.headers.Location)
    if (loc && /^https?:/.test(loc)) return loc
    if (sc >= 200 && sc < 300 && typeof resp.body === 'string' && /^https?:/.test(resp.body)) return resp.body.trim()
    if (sc >= 200 && sc < 300) return 'https://music.163.com/song/media/outer/url?id=' + id + '.mp3'
    throw new Error('网易无链接')
  }

  async function getUrl(data) {
    var source = data.source
    var mi = data.info && data.info.musicInfo
    // 自检：弹窗显示洛雪真实传入的数据
    var fields = ''
    try {
      fields = Object.keys(mi || {}).map(function (k) {
        return k + '=' + String(mi[k]).slice(0, 30)
      }).join('; ').slice(0, 600)
    } catch (e) { fields = '(字段读取失败)' }
    diag('【音源自检 v2.1】\n环境=' + lx.env + ' API=' + lx.version +
      '\n平台=' + source + ' 音质=' + (data.info && data.info.type) +
      '\n歌名=' + (mi && mi.name) + ' 歌手=' + (mi && mi.singer) +
      '\n真实字段:\n' + (fields || '(空)'))

    if (!mi) throw new Error('无音乐信息')
    if (source === 'tx') return fromTx(mi)
    if (source === 'wy') return fromWy(mi)
    throw new Error('不支持的平台: ' + source)
  }

  on(E.request, function (data) {
    if (data.action !== 'musicUrl') return Promise.reject(new Error('不支持的操作'))
    return getUrl(data)
  })

  send(E.inited, {
    openDevTools: false,
    sources: {
      wy: { name: '无损·网易云', type: 'music', actions: ['musicUrl'], qualitys: ['128k', '320k', 'flac', 'flac24bit'] },
      tx: { name: '无损·企鹅QQ', type: 'music', actions: ['musicUrl'], qualitys: ['128k', '320k', 'flac', 'flac24bit'] }
    }
  })
})()
