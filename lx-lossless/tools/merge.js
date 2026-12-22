'use strict'
// 把多条实测可用的社区音源合并为一个统一的洛雪自定义音源。
// 原理：每条源用自己的 IIFE 包裹，执行期间把 globalThis.lx 临时换成代理，
// 代理拦截 send(inited) 与 on(request)，最后统一对外注册一个源；
// 播放请求按平台优先级分发给内部各源的 handler，取第一个合规直链。
const fs = require('fs')
const path = require('path')

const ROOT = path.resolve(__dirname, '..')
const DANGER = /shutdown|process\.exit|child_process|require\(['"]fs['"]\)|new Function|eval\(/

const VERSION = '4.0.0'
const DISPLAY_NAME = '犬子无损聚合 v4.0'

// 顺序即优先级：越靠前越优先尝试
const SOURCES = [
  { key: 'xinglan', file: 'sources/xinglan.js', label: '星澜', priority: 1 },
  { key: 'jiexiang', file: 'sources/jiexiang.js', label: '杰翔', priority: 2 },
  { key: 'fish', file: 'sources/fish.js', label: 'fish_music', priority: 3 }
]

// 平台 -> 优先尝试的内部源顺序（覆盖默认顺序）
const PLATFORM_ORDER = {
  tx: ['jiexiang', 'xinglan', 'fish'],
  wy: ['fish', 'jiexiang', 'xinglan'],
  kg: ['jiexiang', 'xinglan', 'fish'],
  kw: ['jiexiang', 'xinglan', 'fish'],
  mg: ['jiexiang', 'xinglan', 'fish'],
  qs: ['jiexiang', 'xinglan', 'fish']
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
 * @description 将星澜、杰翔、fish_music 三条实测可用音源合并为单一入口；按平台自动选择能出链的后端，优先无损。
 * @version ${VERSION}
 * @build ${d}
 * @homepage https://github.com/xiaocheng1993/xiaocheng_YSC/tree/main/lx-lossless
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
    }
    p.send = function (ev, d) {
      if (ev === __lxE.inited || ev === 'inited') slot.sources = d && d.sources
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

  function __lxTimeout(ms) {
    return new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')) }, ms) })
  }
`
}

function buildSourceBlock(s, code) {
  const slotVar = '__lxSlot_' + s.key
  return `
  var ${slotVar} = __lxSlot(${JSON.stringify(s.key)}, ${JSON.stringify(s.label)}, ${s.priority})
  ;(function () {
    var __lxPrev = globalThis.lx
    globalThis.lx = __lxProxy(${slotVar})
    try {
${code}
    } finally {
      globalThis.lx = __lxPrev
    }
  })()
`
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

  // ---- 统一请求入口：按平台优先级瀑布式分发，谁先出合规链用谁 ----
  __lxReal.on(__lxE.request, function (params) {
    var plat = params && params.source
    var order = __lxOrder[plat] || ['xinglan', 'jiexiang', 'fish']
    var chain = order.map(function (k) {
      return __lxSlots.filter(function (s) { return s.key === k })[0]
    }).filter(Boolean)
    __lxSlots.forEach(function (s) {
      if (chain.indexOf(s) < 0) chain.push(s)
    })

    var wantLossless = params && params.info && /^(flac|flac24bit)$/.test(params.info.type || '')

    return new Promise(function (resolve) {
      var settled = false
      var fallbackUrl = null       // 可播放但非无损的结果，留作保底
      var fallbackTimer = null
      var timers = []

      function finish(url) {
        if (settled) return
        settled = true
        timers.forEach(clearTimeout)
        if (fallbackTimer) clearTimeout(fallbackTimer)
        resolve(url)
      }

      chain.forEach(function (s, i) {
        if (!s.handler) return
        if (s.sources && !s.sources[plat]) return
        // 瀑布式：第 1 个立即，后续每级延迟 2.5 秒，避免慢源拖垮整体
        var delay = i === 0 ? 0 : i * 2500
        var t = setTimeout(function () {
          if (settled) return
          var r
          try { r = s.handler(params) } catch (e) { return }
          Promise.resolve(r).then(function (url) {
            if (settled || !__lxValid(url)) return
            if (!wantLossless || __lxIsLossless(url)) {
              // 不需要无损，或识别出无损特征 → 立即采用
              finish(url)
            } else if (!fallbackUrl) {
              // 可播但看不出无损 → 记为保底，继续等后续源
              fallbackUrl = url
              if (!fallbackTimer) {
                fallbackTimer = setTimeout(function () {
                  if (!settled && fallbackUrl) finish(fallbackUrl)
                }, 6000)
              }
            }
          }).catch(function () {})
        }, delay)
        timers.push(t)
      })
      // 全部超时：有保底用保底，否则空手
      var guard = setTimeout(function () {
        finish(fallbackUrl || undefined)
      }, 30000)
      timers.push(guard)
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
  const dest = path.join(ROOT, 'lossless.js')
  fs.writeFileSync(dest, out)
  console.log('MERGED ' + dest + ' bytes=' + Buffer.byteLength(out) + ' version=' + VERSION)
}

main()
