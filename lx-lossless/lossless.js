/*!
 * @name 无损聚合音源 v2.0 (2026-12-21)
 * @description 简洁直连音源 / 每日自动更新（社区公益接口，仅学习研究）
 * @version v2.0
 * @author WorkBuddy
 * @homepage https://github.com/xiaocheng1993/xiaocheng_YSC
 */
;(function () {
  var lx = globalThis.lx
  var E = lx.EVENT_NAMES
  var request = lx.request
  var on = lx.on
  var send = lx.send

  // 返回完整响应对象 {statusCode, headers, body}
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

  function txMid(mi) {
    return mi && (mi.songmid || mi.mid || mi.strMediaMid || mi.mediaMid ||
      (typeof mi.id === 'string' && /^[0-9A-Za-z]{10,22}$/.test(mi.id) ? mi.id : '') || '') || ''
  }

  // ===== 腾讯 QQ：vkeys mid 直取（当前稳定） =====
  async function fromVkeysTx(mi) {
    var mid = txMid(mi)
    if (!mid) throw new Error('无 mid')
    var word = ((mi.name || '') + ' ' + (mi.singer || '')).trim() || 'music'
    var url = 'https://api.vkeys.cn/v2/music/tencent?word=' + encodeURIComponent(word) +
      '&quality=2&mid=' + encodeURIComponent(mid)
    var data = parse(await http(url, { method: 'GET' }, 8000))
    var d = data && data.data
    var u = d && (d.url || (Array.isArray(d) && d[0] && d[0].url))
    if (!u || !/^https?:\/\//.test(u)) throw new Error('vkeys 无链接')
    return u
  }

  // ===== 腾讯 QQ：官方 vkey 尝试 FLAC（部分歌可取无损） =====
  async function fromQQOfficial(mi) {
    var mid = txMid(mi)
    if (!mid) throw new Error('无 mid')
    var body = {
      req_0: { module: 'vkey.GetVkeyServer', method: 'CgiGetVkey', param: {
        filename: ['F000' + mid + '.flac'], guid: '10000', songmid: [mid],
        songtype: [0], uin: '0', loginflag: 1, platform: '20'
      } },
      comm: { uin: '0', format: 'json', ct: 24, cv: 0 }
    }
    var data = parse(await http('https://u.y.qq.com/cgi-bin/musicu.fcg', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Referer': 'https://y.qq.com/' },
      body: JSON.stringify(body)
    }, 8000))
    var k = data && data.req_0 && data.req_0.data
    var info = k && k.midurlinfo && k.midurlinfo[0]
    if (!info || !info.purl || !/\.flac/i.test(info.purl)) throw new Error('官方无 FLAC')
    return info.purl
  }

  // ===== 网易云：官方 outer/url（歌名搜索 → id → 取链） =====
  async function wyId(mi) {
    var id = mi && (mi.songId || mi.id || mi.musicId)
    if (id && /^\d+$/.test(String(id))) return String(id)
    var word = ((mi && mi.name || '') + ' ' + (mi && mi.singer || '')).trim()
    if (!word) throw new Error('无关键词')
    var data = parse(await http('https://music.163.com/api/search/get/web?s=' +
      encodeURIComponent(word) + '&type=1&limit=1&offset=0', { method: 'GET' }, 8000))
    var songs = data && data.result && data.result.songs
    if (!songs || !songs.length) throw new Error('网易搜索无结果')
    return String(songs[0].id)
  }
  async function fromNetease(mi) {
    var id = await wyId(mi)
    var resp = await httpRaw('https://music.163.com/song/media/outer/url?id=' + id + '.mp3',
      { method: 'GET' }, 8000)
    var sc = resp.statusCode || 0
    var loc = resp.headers && (resp.headers.location || resp.headers.Location)
    if (loc && /^https?:\/\//.test(loc)) return loc
    if (sc >= 200 && sc < 300 && typeof resp.body === 'string' && /^https?:\/\//.test(resp.body)) return resp.body.trim()
    // 有些宿主自动跟随跳转，body 直接是音频
    if (sc >= 200 && sc < 300) return 'https://music.163.com/song/media/outer/url?id=' + id + '.mp3'
    throw new Error('网易无链接')
  }

  async function getUrl(data) {
    var source = data.source
    var mi = data.info && data.info.musicInfo
    if (!mi) throw new Error('无音乐信息')
    var tries = source === 'tx' ? [fromQQOfficial, fromVkeysTx]
      : source === 'wy' ? [fromNetease] : []
    if (!tries.length) throw new Error('不支持的平台: ' + source)
    var lastErr = null
    for (var i = 0; i < tries.length; i++) {
      try { return await tries[i](mi) } catch (e) { lastErr = e }
    }
    throw lastErr || new Error('暂无可用音源')
  }

  on(E.request, function (data) {
    if (data.action !== 'musicUrl') return Promise.reject(new Error('不支持的操作'))
    return getUrl(data)
  })

  send(E.inited, {
    openDevTools: false,
    sources: {
      wy: { name: '无损·网易云', type: 'music', actions: ['musicUrl'], qualitys: ['flac', 'flac24bit'] },
      tx: { name: '无损·企鹅QQ', type: 'music', actions: ['musicUrl'], qualitys: ['flac', 'flac24bit'] }
    }
  })
})()
