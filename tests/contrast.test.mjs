// Контраст тексту в обох дизайнах і темах: кольори беремо просто з ui.css (WCAG AA: 4.5 для тексту, 3 для ліній).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const css = readFileSync(new URL('../ext/ui.css', import.meta.url), 'utf8')
const vars = sel => Object.fromEntries([...css.match(new RegExp('^' + sel.replace(/\./g, '\\.') + '\\{(.*)\\}$', 'm'))[1].matchAll(/--(\w+):(#[0-9a-f]{3,6})\b/g)].map(m => [m[1], m[2]]))
const lum = h => { const x = h.length === 4 ? [...h.slice(1)].map(c => c + c) : h.slice(1).match(/../g); const [r, g, b] = x.map(c => { const v = parseInt(c, 16) / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }); return .2126 * r + .7152 * g + .0722 * b }
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05) }
for (const s of ['.classic.light', '.classic.dark', '.funk.light', '.funk.dark']) test('контраст ' + s, () => {
  const v = vars(s)
  if (s.startsWith('.funk')) assert.ok(ratio('#0c2350', '#f58220') >= 4.5, 'смужка попередження')
  const pf = s.startsWith('.funk') ? ['#f58220', '#0c2350'] : [v.i, v.g]; assert.ok(ratio(...pf) >= 4.5, 'поставлена шкода й узятий квадрат')
  for (const [a, b, min] of [['i', 'g', 4.5], ['i', 'bg2', 4.5], ['hi', 'hb', 4.5]]) assert.ok(ratio(v[a], v[b]) >= min, `${a}/${b} ${ratio(v[a], v[b]).toFixed(2)}`)
})
test('«Класика» без зовнішньої рамки: Owlbear скруглює кути вікна й обрізав би її', () => {
  for (const s of ['.sc', '.classic', '.classic.light', '.classic.dark']) {
    const rule = css.match(new RegExp('^' + s.replace(/\./g, '\\.') + '\\{(.*)\\}$', 'm'))[1]
    assert.doesNotMatch(rule, /(^|;)(border|outline|box-shadow)\b/, s)
  }
})
