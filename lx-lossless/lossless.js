/*!
 * @name 无损聚合音源
 * @description 自校验 / 无损优先 / 自动更新（社区公益源，仅学习研究）
 * @version 943bd9e3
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
  "generated_at": 1797547194673,
  "version": "943bd9e3",
  "members": []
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
          try { send(E.updateAlert, { version: m.version, description: '检测到新的无损音源版本，建议重新导入以启用最新成员' }) } catch (e) {}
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
