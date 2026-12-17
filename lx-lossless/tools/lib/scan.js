'use strict'

const crypto = require('node:crypto')

// 危险模式：命中任一条即拒收。LX 独家音源的 shutdown 就在这里被挡掉。
const DANGEROUS = [
  { re: /\bshutdown\s*\(/, name: 'shutdown' },
  { re: /\bprocess\s*\.\s*exit\s*\(/, name: 'process.exit' },
  { re: /\bchild_process\b/, name: 'child_process' },
  { re: /require\s*\(\s*['"]fs['"]\s*\)/, name: "require('fs')" },
  { re: /require\s*\(\s*['"]child_process['"]\s*\)/, name: "require('child_process')" },
  { re: /\bnew\s+Function\s*\(/, name: 'new Function' },
  { re: /(^|[^.\w])eval\s*\(/, name: 'eval' },
  { re: /\bglobalThis\s*\.\s*process\b/, name: 'globalThis.process' }
]

function parseHeader(code) {
  const head = String(code).slice(0, 3000)
  const get = (key) => {
    const m = head.match(new RegExp('@' + key + '\\s+([^\\r\\n*]+)', 'i'))
    return m ? m[1].trim() : null
  }
  return {
    name: get('name'),
    version: get('version'),
    author: get('author'),
    homepage: get('homepage')
  }
}

function scan(code) {
  const hits = []
  for (const rule of DANGEROUS) {
    if (rule.re.test(code)) hits.push(rule.name)
  }
  const header = parseHeader(code)
  const missing = ['name', 'version'].filter(k => !header[k])
  return {
    ok: hits.length === 0 && missing.length === 0,
    hits,
    missingHeader: missing,
    header,
    size: Buffer.byteLength(code, 'utf8')
  }
}

module.exports = { scan, parseHeader, DANGEROUS }
