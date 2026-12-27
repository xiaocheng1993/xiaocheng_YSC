'use strict'
// 把多条实测可用的社区音源合并为一个统一的洛雪自定义音源。
// 原理：每条源用自己的 IIFE 包裹，把代码里的 globalThis.lx 文本替换成本地代理变量，
// 代理拦截 send(inited) 与 on(request)，最后统一对外注册一个源；
// 注意：洛雪/梁音 QuickJS 沙箱会冻结 globalThis（lx 不可写），
// 旧版给 globalThis.lx 赋值静默失败，三条源直接抢注 inited、合并槽位全空，取链必失效。
// 播放请求五条内部源同时并行竞速，按链接音质打分取最高档，低档只作保底等高档。
const fs = require('fs')
const path = require('path')

const ROOT = path.resolve(__dirname, '..')
const DANGER = /shutdown|process\.exit|child_process|require\(['"]fs['"]\)|new Function|eval\(/

const VERSION = 'V.261227a' // 版本号：V. + 6位日期(YYMMDD) + abc 当日修订字母
const DISPLAY_NAME = '三日不绝'

// 顺序即优先级：越靠前越优先尝试
// 主力 allinone（仓库音源整合，内部已多来源竞速）+ 最稳 4 条备份并行竞速。
// 不再堆 17 条：野花/野草停更异常且混淆、HYW 远程代码执行、其余重复或失效，一并剔除。
const SOURCES = [
  { key: 'allinone', file: 'sources/allinone.js', label: '仓库音源整合', priority: 1 },
  { key: 'xinglan', file: 'sources/xinglan.js', label: '星澜', priority: 2 },
  { key: 'jiexiang', file: 'sources/jiexiang.js', label: '杰翔', priority: 3 },
  { key: 'fish', file: 'sources/fish.js', label: 'fish_music', priority: 4 },
  { key: 'qdy', file: 'sources/qdy.js', label: '全豆要', priority: 5 }
]

// 平台 -> 优先尝试的内部源顺序（覆盖默认顺序）
const PLATFORM_ORDER = {
  tx: ['allinone', 'jiexiang', 'xinglan', 'fish', 'qdy'],
  wy: ['allinone', 'fish', 'jiexiang', 'xinglan', 'qdy'],
  kg: ['allinone', 'jiexiang', 'xinglan', 'qdy', 'fish'],
  kw: ['allinone', 'jiexiang', 'xinglan', 'fish', 'qdy'],
  mg: ['allinone', 'jiexiang', 'xinglan', 'qdy', 'fish'],
  qs: ['allinone', 'jiexiang', 'xinglan', 'fish', 'qdy']
}

const QUALITY_ORDER = ['128k', '320k', 'flac', 'flac24bit']

function guard(code, label) {
  if (!code || code.length < 5000) throw new Error(label + ' 内容过短')
  if (DANGER.test(code)) throw new Error(label + ' 安全扫描发现危险调用')
  if (!/EVENT_NAMES/.test(code)) throw new Error(label + ' 缺少 EVENT_NAMES')
  if (!/inited/.test(code)) throw new Error(label + ' 缺少 inited 事件')
  if (!/request/.test(code)) throw new Error(label + ' 缺少 request 事件')
}

function readSource(s) {
  const p = path.join(ROOT, s.file)
  const code = fs.readFileSync(p, 'utf8')
  guard(code, s.label)
  return code
}

function buildHeader() {
  const d = new Date().toISOString().slice(0, 10)
  return `/*!
 * @name ${DISPLAY_NAME}
 * @description 余音绕梁，三日不绝。allinone 主力 + 星澜、杰翔、fish_music、全豆要四条最稳备份并行竞速，按最高音质取链。
 * @version ${VERSION}
 * @build ${d}
 * @homepage https://github.com/xiaocheng1993/xiaocheng_YSC/tree/main/lx-lossless
 * @updateUrl https://raw.githubusercontent.com/xiaocheng1993/xiaocheng_YSC/main/lx-lossless/lossless.js
 */
`
}

function buildBoot() {
  return `
;(function () {
  var __lxReal = globalThis.lx
  var __lxE = __lxReal.EVENT_NAMES
  var __lxSlots = []
  var __lxName = ${JSON.stringify(DISPLAY_NAME)}
  var __lxOrder = ${JSON.stringify(PLATFORM_ORDER)}
  var __lxQualityOrder = ${JSON.stringify(QUALITY_ORDER)}

  function __lxSlot(key, label, priority) {
    var s = { key: key, label: label, priority: priority, sources: null, handler: null }
    __lxSlots.push(s)
    return s
  }

  function __lxProxy(slot) {
    var p = {}
    try {
      for (var k in __lxReal) p[k] = __lxReal[k]
    } catch (_) {}
    p.EVENT_NAMES = __lxE
    p.request = function () { return __lxReal.request.apply(__lxReal, arguments) }
    p.on = function (ev, h) {
      if (ev === __lxE.request || ev === 'request') slot.handler = h
      return Promise.resolve()
    }
    p.send = function (ev, d) {
      if (ev === __lxE.inited || ev === 'inited') slot.sources = d && d.sources
      // updateAlert 等内部事件吞掉，不让内部源抢着弹窗/抢注
      return Promise.resolve()
    }
    return p
  }

  function __lxValid(r) {
    return typeof r === 'string' && r.length <= 2048 && /^https?:/.test(r)
  }

  // 无损特征识别：flac 文件头后缀、lossless 参数、母带/高解析标识
  function __lxIsLossless(url) {
    if (!__lxValid(url)) return false
    return /\\.(flac|ape|wav)(\\?|$)/i.test(url) ||
      /flac|lossless|24bit|hi-?res|sq\\b|bitrate\\$?(?:900|1[0-9]{3}|2[0-9]{3}|3[0-9]{3})/i.test(url)
  }

  // 链接音质打分：24bit=4 无损=3 320k=2 128k/未知可播=1
  function __lxScore(url) {
    if (!__lxValid(url)) return 0
    var u = url.toLowerCase()
    var isFlacFile = /\\.(flac|ape|wav)(\\?|&|$)/.test(u)
    // 代理接口写着 level=lossless 却 type=mp3 的是假无损（实测重定向为空），不许抢跑
    if (!isFlacFile && /(?:type|format)=mp3|\\.mp3(\\?|&|$)/.test(u)) return 2
    if (isFlacFile && /24bit|hi-?res|master|bitrate\\$?(?:2[0-9]{3}|3[0-9]{3})/.test(u)) return 4
    if (isFlacFile || /bitrate\\$?(?:900|1[0-9]{3}|2[0-9]{3})/.test(u)) return 3
    if (/\\.(m4a|aac|ogg)(\\?|&|$)/.test(u) || /320k|bitrate\\$?320/.test(u)) return 2
    // 看不出格式的代理链只作保底，等真无损直链
    return 1
  }
  function __lxWantScore(type) {
    if (type === 'flac24bit') return 4
    if (type === 'flac') return 3
    if (type === '320k') return 2
    return 1
  }
  // 某源只声明到 flac 时，要 24bit 就按 flac 问它，避免直接报错丢一条竞速
  function __lxParamsFor(slot, plat, params) {
    var type = params && params.info && params.info.type
    var declared = slot.sources && slot.sources[plat] && slot.sources[plat].qualitys
    if (!type || !declared || !declared.length) return params
    if (declared.indexOf(type) >= 0) return params
    var want = __lxQualityOrder.indexOf(type)
    var best = null
    declared.forEach(function (q) {
      var i = __lxQualityOrder.indexOf(q)
      if (i >= 0 && i <= want && (!best || i > __lxQualityOrder.indexOf(best))) best = q
    })
    if (!best) best = declared[0]
    var info = {}
    for (var k in params.info) info[k] = params.info[k]
    info.type = best
    var out = {}
    for (var k2 in params) out[k2] = params[k2]
    out.info = info
    return out
  }

  function __lxTimeout(ms) {
    return new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')) }, ms) })
  }
`
}

function buildSourceBlock(s, code) {
  const slotVar = '__lxSlot_' + s.key
  const proxyVar = '__lxProxy_' + s.key
  // 沙箱冻结 globalThis，不能赋值换 lx；把源代码访问 lx 的写法文本替换成本地代理变量。
  // 各上游都只用 globalThis.lx / globalThis['lx'] 解构取 EVENT_NAMES/request/on/send/utils。
  const replaced = code
    .replace(/globalThis\s*\.\s*lx\b/g, proxyVar)
    .replace(/globalThis\s*\[\s*(['"])lx\1\s*\]/g, proxyVar)
  if (replaced === code) throw new Error(s.label + ' 未找到 globalThis.lx 访问，合并方式失效，拒绝生成')
  if (/globalThis\s*(?:\.\s*lx\b|\[\s*['"]lx['"]\s*\])/.test(replaced)) {
    throw new Error(s.label + ' 仍残留 globalThis.lx 访问，拒绝生成')
  }
  return `
  var ${slotVar} = __lxSlot(${JSON.stringify(s.key)}, ${JSON.stringify(s.label)}, ${s.priority})
  ;(function (${proxyVar}) {
${replaced}
  })(__lxProxy(${slotVar}))
`
}

// 生成前在「冻结 globalThis」沙箱里真加载一遍（复刻洛雪/梁音 QuickJS preload：
// lx 不可写、send(inited) 只能成功一次）。旧合并法在这里会 4 次抢注、槽位全空；
// 校验不过直接抛错、不写文件，保住上一版可用产物。
function verifyFrozen(out) {
  const vm = require('vm')
  const crypto = require('crypto')
  let handler = null
  let inited = null
  let initedCount = 0
  const lx = {
    EVENT_NAMES: { request: 'request', inited: 'inited', updateAlert: 'updateAlert' },
    request: function (url, options, cb) {
      if (typeof options === 'function') { cb = options }
      if (cb) cb(new Error('verify: no network'), null, null)
      return function () {}
    },
    send: function (ev, data) {
      return new Promise(function (resolve, reject) {
        if (ev === 'inited') {
          initedCount++
          if (inited) return reject(new Error('Script is inited'))
          inited = data
        }
        resolve()
      })
    },
    on: function (ev, h) {
      if (ev === 'request') handler = h
      return Promise.resolve()
    },
    utils: {
      crypto: {
        md5: function (str) { return crypto.createHash('md5').update(encodeURIComponent(String(str))).digest('hex') },
        aesEncrypt: function () { throw new Error('verify stub') },
        rsaEncrypt: function () { throw new Error('verify stub') },
        randomBytes: function (n) { return crypto.randomBytes(n) }
      },
      buffer: {
        from: function (i, e) { return Buffer.from(i, e) },
        bufToString: function (b, f) { return Buffer.from(b).toString(f || 'utf8') }
      }
    },
    currentScriptInfo: { name: DISPLAY_NAME, version: VERSION, rawScript: '' },
    version: '2.0.0',
    env: 'mobile'
  }
  const sandbox = {
    console,
    setTimeout: function (fn, ms) { const t = setTimeout(fn, ms); if (t.unref) t.unref(); return t },
    clearTimeout,
    setInterval: function () { return 0 },
    clearInterval: function () {}
  }
  sandbox.globalThis = sandbox
  Object.defineProperty(sandbox, 'lx', { value: lx, writable: false, configurable: false, enumerable: true })
  Object.freeze(lx)
  vm.runInNewContext(out, sandbox, { timeout: 15000, filename: 'lossless.js' })
  if (initedCount !== 1) throw new Error('冻结沙箱校验失败：inited 次数=' + initedCount + '（应为 1）')
  if (!inited || !inited.sources || !Object.keys(inited.sources).length) {
    throw new Error('冻结沙箱校验失败：未注册任何平台')
  }
  if (typeof handler !== 'function') throw new Error('冻结沙箱校验失败：未注册 request handler')
  console.log('VERIFY frozen-sandbox ok platforms=' + Object.keys(inited.sources).join(','))
}

function buildTail() {
  return `
  // ---- 合并各源的注册信息，对外只暴露一个源 ----
  var __lxMerged = {}
  __lxSlots.forEach(function (s) {
    var ss = s.sources || {}
    Object.keys(ss).forEach(function (plat) {
      var cfg = ss[plat] || {}
      if (!__lxMerged[plat]) {
        __lxMerged[plat] = { name: __lxName, type: 'music', actions: ['musicUrl'], qualitys: [] }
      }
      var qs = cfg.qualitys || []
      qs.forEach(function (q) {
        if (__lxMerged[plat].qualitys.indexOf(q) < 0) __lxMerged[plat].qualitys.push(q)
      })
    })
  })

  // 兜底：确保常见平台存在，且四档音质齐全（缺档会导致洛雪跳过该档）
  ;['tx', 'wy', 'kg', 'kw', 'mg', 'qs'].forEach(function (plat) {
    if (!__lxMerged[plat]) {
      __lxMerged[plat] = { name: __lxName, type: 'music', actions: ['musicUrl'], qualitys: [] }
    }
    __lxQualityOrder.forEach(function (q) {
      if (__lxMerged[plat].qualitys.indexOf(q) < 0) __lxMerged[plat].qualitys.push(q)
    })
    __lxMerged[plat].qualitys.sort(function (a, b) {
      var ia = __lxQualityOrder.indexOf(a), ib = __lxQualityOrder.indexOf(b)
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
    })
  })
  __lxReal.send(__lxE.inited, {
    status: true,
    openDevTools: false,
    sources: __lxMerged
  })

  // ---- 统一请求入口：五条同时并行竞速，按最高音质取链 ----
  __lxReal.on(__lxE.request, function (params) {
    var plat = params && params.source
    var order = __lxOrder[plat] || ['allinone', 'xinglan', 'jiexiang', 'fish', 'qdy']
    var chain = order.map(function (k) {
      return __lxSlots.filter(function (s) { return s.key === k })[0]
    }).filter(Boolean)
    __lxSlots.forEach(function (s) {
      if (chain.indexOf(s) < 0) chain.push(s)
    })
    chain = chain.filter(function (s) {
      return s.handler && !(s.sources && !s.sources[plat])
    })
    var want = __lxWantScore(params && params.info && params.info.type)

    return new Promise(function (resolve) {
      var settled = false
      var bestUrl = null
      var bestScore = 0
      var pending = chain.length
      var timers = []
      var graceTimer = null

      function finish(url) {
        if (settled) return
        settled = true
        timers.forEach(clearTimeout)
        if (graceTimer) clearTimeout(graceTimer)
        resolve(url)
      }
      function doneOne() {
        pending--
        if (pending <= 0) finish(bestUrl || undefined)
      }
      if (!pending) { finish(undefined); return }

      chain.forEach(function (s) {
        var r
        try { r = s.handler(__lxParamsFor(s, plat, params)) } catch (e) { doneOne(); return }
        // 单条 15 秒封顶，慢源不拖整体
        var timedOut = false
        var t = setTimeout(function () { timedOut = true; doneOne() }, 15000)
        timers.push(t)
        Promise.resolve(r).then(function (url) {
          if (timedOut || settled) return
          clearTimeout(t)
          var score = __lxScore(url)
          if (score > bestScore) { bestScore = score; bestUrl = url }
          if (bestScore >= want) { finish(bestUrl); return }
          // 已有低档保底：再给高档 4 秒宽限，到了就用保底不干等
          if (bestUrl && !graceTimer) {
            graceTimer = setTimeout(function () { finish(bestUrl || undefined) }, want >= 4 && bestScore >= 3 ? 3000 : want >= 3 ? 7000 : 2500)
          }
          doneOne()
        }).catch(function () {
          if (timedOut || settled) return
          clearTimeout(t)
          doneOne()
        })
      })
      timers.push(setTimeout(function () { finish(bestUrl || undefined) }, 16000))
    })
  })
})()
`
}

function main() {
  let out = buildHeader() + buildBoot()
  SOURCES.forEach(function (s) {
    out += buildSourceBlock(s, readSource(s))
  })
  out += buildTail()
  if (DANGER.test(out)) throw new Error('合并结果安全扫描发现危险调用')
  verifyFrozen(out)
  const dest = path.join(ROOT, 'lossless.js')
  fs.writeFileSync(dest, out)
  console.log('MERGED ' + dest + ' bytes=' + Buffer.byteLength(out) + ' version=' + VERSION)
}

main()
