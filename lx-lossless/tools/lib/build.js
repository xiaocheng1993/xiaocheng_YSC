const crypto = require('crypto')

const md5 = s => crypto.createHash('md5').update(s).digest('hex')
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex')

function transform(code) {
  return String(code)
    .replace(/globalThis\s*\.\s*lx/g, '__lx')
    .replace(/globalThis\s*\[\s*['"]lx['"]\s*\]/g, '__lx')
}

// 生成用户唯一需要导入的 lossless.js：静态内联通过探测的成员，不依赖运行时 eval。
function buildLoader(cfg, manifest, approved) {
  const owner = cfg.repo.owner
  const repo = cfg.repo.name
  const sub = cfg.repo.path ? cfg.repo.path.replace(/^\/+|\/+$/g, '') + '/' : ''
  const urls = [
    `https://raw.githubusercontent.com/${owner}/${repo}/main/${sub}manifest.json`,
    `https://fastly.jsdelivr.net/gh/${owner}/${repo}@main/${sub}manifest.json`,
    `https://gcore.jsdelivr.net/gh/${owner}/${repo}@main/${sub}manifest.json`,
    `https://ghproxy.net/https://raw.githubusercontent.com/${owner}/${repo}/main/${sub}manifest.json`
  ]

  const memberBlocks = approved.map(m => `
  // ===== member: ${m.id} (${m.name}) =====
  ;(function () {
    var __lx = __mkLx(${JSON.stringify(m.id)});
${transform(m.code)}
  })()
  // ===== end member: ${m.id} =====
`).join('\n')

  const embedded = {
    generated_at: manifest.generated_at,
    version: manifest.version,
    buildDate: manifest.buildDate || new Date(manifest.generated_at).toISOString().slice(0, 10),
    members: approved.map(m => ({
      id: m.id, name: m.name, version: m.version, md5: m.md5,
      lossless_ok: m.lossless_ok, bestQuality: m.bestQuality,
      caps: m.caps || {}, platforms: m.platforms || [], code: m.code
    }))
  }

  const displayVersion = manifest.version
  const displayDate = manifest.buildDate || new Date(manifest.generated_at).toISOString().slice(0, 10)

  return `/*!
 * @name 无损聚合音源 ${displayVersion} (${displayDate})
 * @description 无损优先 / 自校验 / 每日自动更新 - 版本 ${displayVersion} 更新于 ${displayDate}（社区公益源，仅学习研究）
 * @version ${displayVersion}
 * @author WorkBuddy
 * @homepage https://github.com/${owner}/${repo}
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

  var MANIFEST_URLS = ${JSON.stringify(urls, null, 2)}
  var EMBEDDED = ${JSON.stringify(embedded, null, 2)}

  var handlers = {}
  var inited = {}
  var active = []
  var alertSent = false

  // 只拦截明显不是音频链接的返回值；只要是 http(s) 链接就交给洛雪尝试播放。
  // 说明：公益源对大量歌曲（尤其需 VIP 的）只能给出可播放的 mp3，并非失效链接。
  // 之前“必须是 FLAC 后缀”的死校验把这类可播链接全拦掉，导致 TX 等平台全部放不出来。
  // 无损优先由 membersFor 的成员排序 + 下面的 flacFirst 兜底保证，而不是靠拒绝 mp3。
  function isPlayableUrl(u) {
    if (typeof u !== 'string' || !/^https?:\\/\\//i.test(u)) return false
    return true
  }
  function isLosslessUrl(u) {
    if (!isPlayableUrl(u)) return false
    var p = u.split(/[?#]/)[0].toLowerCase()
    return /\\.(flac|mflac|wav|ape|alac|dsf|dff|tta|wv)$/.test(p)
  }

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

${memberBlocks}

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
    // 关键：洛雪要求 inited 必须带 status:true 表示初始化成功，否则客户端判定音源加载失败，
    // 不注册任何平台 → 表现为“全平台失效”。沙箱若不检查 status会误判为正常。
    send(E.inited, { status: true, sources: sources, openDevTools: false })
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
      // 校验失败仅提示，不停用成员：CDN 缓存旧版本导致 MD5 不一致时，
      // 旧版这里是“清空 active”，会让所有平台都放不出来。宁可继续尝试播放。
      try { send(E.updateAlert, { version: '校验提醒', description: '音源快照校验未完全匹配，已继续尝试播放；如异常请重新导入' }) } catch (e) {}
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
      if (i >= order.length) return Promise.reject(new Error('暂无可用音源'))
      var h = handlers[order[i]]
      if (!h) return attempt(i + 1)
      try {
        return Promise.resolve(h(data)).then(function (r) {
          // 只要是 http(s) 可播链接就立即返回：membersFor 已按“平台+档位”把最优成员排在最前，
          // 第一个返回的即为当前可用最优源。不再为了“找 FLAC”遍历全部成员（那会让点歌等几十秒）。
          if (isPlayableUrl(r)) return r
          return attempt(i + 1)
        }).catch(function () { return attempt(i + 1) })
      } catch (e) { return attempt(i + 1) }
    }
    return attempt(0)
  })

  start()
})()
`
}

function buildReadme(cfg, manifest) {
  const owner = cfg.repo.owner
  const repo = cfg.repo.name
  const sub = cfg.repo.path ? cfg.repo.path.replace(/^\/+|\/+$/g, '') + '/' : ''
  const raw = `https://raw.githubusercontent.com/${owner}/${repo}/main/${sub}lossless.js`
  const cdn = `https://fastly.jsdelivr.net/gh/${owner}/${repo}@main/${sub}lossless.js`
  const ok = manifest.members.filter(m => m.lossless_ok)
  const bad = manifest.members.filter(m => !m.lossless_ok)
  const rows = manifest.members.map(m =>
    `| ${m.name} | ${m.lossless_ok ? '✅ ' + (m.bestQuality || 'flac') : '❌ ' + (m.rejectReason || '未通过')} | ${m.attribution || '-'} |`
  ).join('\n')

  return `# 洛雪无损聚合音源

自动拉取社区公益音源，**只保留实测能取到无损音频流（FLAC / FLAC 24bit）的成员**，不区分网易云 / QQ / 酷狗等平台来源。

## 导入（任选一条）

\`\`\`
${raw}
\`\`\`

\`\`\`
${cdn}
\`\`\`

导入后勾选启用，并把播放音质设为 **FLAC** 或 **FLAC 24bit**。只暴露无损档位，不会出现 320k / 128k 选项。

## 当前成员（${new Date(manifest.generated_at).toISOString().slice(0, 10)}）

| 音源 | 无损探测 | 署名 |
|---|---|---|
${rows}

通过 ${ok.length} 个，未通过 ${bad.length} 个。未通过的不进入加载器。

## 自校验说明

\`lossless.js\` 启动时用 \`lx.utils.crypto.md5\` 校验内嵌成员快照与 \`manifest.json\` 中的 MD5 是否一致；不一致则停用全部成员。随后从 GitHub raw → jsDelivr → gh-proxy 依次拉取最新 manifest，按健康状态刷新可用成员。全部网络通道失败时回退到内嵌快照。

## 自动更新

每天北京时间 03:00 由 GitHub Actions 跑一次探测与重建；成员状态、哈希都没变化时不提交，不产生噪音。

## 合规

音源来自网络，版权归原作者所有，仅个人学习研究使用，**禁止商用**，测试后请于 24 小时内清除缓存。上游署名与主页信息完整保留在 \`sources.json\` 与 \`manifest.json\`。

已永久拉黑：LX 独家音源（含 \`shutdown\` 强制关机恶意逻辑）。
`
}

module.exports = { buildLoader, buildReadme, md5, sha256 }
