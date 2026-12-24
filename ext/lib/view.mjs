// HTML частин вікна рядками. Усе, що ввела людина, проходить esc().
import { FIELDS, BASE_IDS } from './templates.mjs'
import { LANGS, SRD } from './texts.mjs'

export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const ICONS = {
  sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M19 5l-1.4 1.4M6.4 17.6L5 19"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', minus: '<path d="M5 12h14"/>', plus: '<path d="M5 12h14M12 5v14"/>',
  big: '<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>',
  small: '<path d="M20 10h-6V4M14 10l7-7M4 14h6v6M10 14l-7 7"/>', pen: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>',
  home: '<path d="M3 11.500L12 4l9 7.500M6 10v10h12V10M10 20v-5h4v5"/>', star: '<path d="M12 3l2.700 5.800 6.300.8-4.600 4.300 1.200 6.300L12 17.100 6.400 20.200l1.200-6.300L3 9.600l6.300-.8z"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.500 8-8 9.500C7.500 20 4 17 4 12V6z"/>',
}
export const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`
export const btn = (cls, act, body, attrs = '') => `<button type="button" class="${cls}" data-a="${act}" ${attrs}>${body}</button>`
export const label = t => `aria-label="${esc(t)}" title="${esc(t)}"`
export const range = n => Array.from({ length: n }, (_, i) => i)
export const roman = n => ['0', 'I', 'II', 'III', 'IV', 'V', 'VI'][n] ?? n

/** Назва лічильника: своя або з режиму (T — textsOf). */
export const nameOf = (x, T) => x.s || (FIELDS[x.id] && T[x.id]) || T.untitled

/** Поділки; blades — ті, що в «Класиці» намальовано лезами (ui.css), решта: ранг кружечками, гроші прямокутниками. Закриті групи грошей видно пунктиром, територія ж просто вкорочує лічильник. */
export function pips(x, name, T, edit) {
  const F = FIELDS[x.id] || {}, n = F.groups ? x.n : x.cap
  const cells = range(n).map(i => {
    const lock = i >= x.cap, cls = ['p', i < x.f && 'on', lock && 'lock', x.id === 'tier' && 'rd', F.groups && F.groups.includes(i) && 'gs'].filter(Boolean).join(' ')
    return edit ? btn(cls, 'seg', '', `data-k="${i}" ${label(lock ? T.vault : T.at(name, i + 1))} ${lock ? 'disabled' : ''}`) : `<span class="${cls}"></span>`
  }).join('')
  return `<div class="pips${x.id === 'tier' || F.groups ? '' : ' blades'}" role="${edit ? 'group' : 'img'}" aria-label="${esc(T.of(name, x.id === 'tier' ? roman(x.f) : x.f, x.id === 'tier' ? roman(x.cap) : x.cap))}">${cells}</div>`
}
const pt = (r, a) => `${(r * Math.sin(a * 2 * Math.PI)).toFixed(2)} ${(-r * Math.cos(a * 2 * Math.PI)).toFixed(2)}`
const wedge = (r, i, n) => `M0 0L${pt(r, i / n)}A${r} ${r} 0 0 1 ${pt(r, (i + 1) / n)}Z`
const BANDS = [[44, 'var(--o)'], [28, '#fff'], [20, 'var(--o)']]   // «мішень» дизайну ’68
/** Годинник, той самий, що в Simple Clocks */
export function dial({ n, f }, name, design, T, edit) {
  const all = range(n), on = all.slice(0, f), spoke = (i, color, w) => `<path d="M0 0L${pt(44, i / n)}" stroke="var(--${color})" stroke-width="${w}"/>`
  const inner = i => i < f && (i > 0 ? i - 1 : n - 1) < f   // «Класика»: спиця між двома заповненими поділками — кольором тла
  const art = design === 'funk'
    ? `<circle r="45" fill="var(--bg2)"/>${on.map(i => BANDS.map(([r, c]) => `<path d="${wedge(r, i, n)}" fill="${c}"/>`).join('')).join('')}${all.map(i => spoke(i, 'i', 2.5)).join('')}<circle r="45" stroke="var(--i)" stroke-width="4"/><circle r="6" fill="var(--i)"/>`
    : `<circle r="44" fill="var(--g)"/>${on.map(i => `<path d="${wedge(44, i, n)}" fill="var(--i)"/>`).join('')}${all.filter(inner).map(i => spoke(i, 'g', 3)).join('')}${all.filter(i => !inner(i)).map(i => spoke(i, 'i', 3)).join('')}<circle r="45" stroke="var(--i)" stroke-width="5"/>`
  const hits = edit ? all.map(i => `<path class="hit" data-a="seg" data-k="${i}" d="${wedge(45, i, n)}"/>`).join('') : ''
  return `<div class="pips"><svg class="dial" viewBox="-50 -50 100 100" role="img" aria-label="${esc(T.of(name, f, n))}">${art}${hits}</svg></div>`
}
/** Лічильник так, як його створили: годинником чи шкалою. */
export const track = (x, name, design, T, edit) => x.c ? dial(x, name, design, T, edit) : pips(x, name, T, edit)
export const pm = (x, T) => btn('pm', 'dec', icon('minus'), `${label(T.minus)} ${x.f > 0 ? '' : 'disabled'}`) + btn('pm', 'inc', icon('plus'), `${label(T.plus)} ${x.f < x.cap ? '' : 'disabled'}`)
export const isFull = x => !!FIELDS[x.id]?.reset && x.cap > 0 && x.f >= x.cap
const holdText = (hold, T) => `${T.hold}: ${T[hold.f ? 'strong' : 'weak'].toLowerCase()}`
const holdBtn = (hold, T, edit) => edit ? btn('hold', 'hold', esc(holdText(hold, T)), `aria-pressed="${!!hold.f}"`) : `<b>${esc(holdText(hold, T))}</b>`

/** Рядок лічильника в компактному вікні. hold — перемикач поруч із рангом; toWanted — чи є куди додати розшук. */
export function mini(x, { T, lang, edit, hold, toWanted, design }) {
  const name = nameOf(x, T), nm = `<span class="lb nm" lang="${lang}">${esc(name)}</span>`
  if (x.id === 'hold') return `${nm}<div class="tr">${holdBtn(x, T, edit)}</div>`
  if (x.id === 'tier') return `${nm}<div class="tr">${pips(x, name, T, edit)}${hold ? holdBtn(hold, T, edit) : ''}</div>`
  return nm + track(x, name, design, T, edit) + (edit ? `<div class="pmx">${pm(x, T)}</div>` : `<b>${x.f}</b>`)
    + (edit && isFull(x) ? `<div class="hint">${btn('b w pri', 'roll', esc(FIELDS[x.id].to && toWanted ? T.roll : T.reset))}</div>` : '')
}
/** Рядок когорти: три ступені шкоди й броня. */
export function miniCohort(k, { T, lang, edit }) {
  const name = k.s || T.untitled
  return `<span class="lb nm" lang="${lang}">${esc(name)}</span><div class="pips blades" role="group" aria-label="${esc(name)}">`
    + [1, 2, 3].map(i => { const cls = `p sq${k.h >= i ? ' on' : ''}`; return edit ? btn(cls, 'harm', '', `data-k="${i}" ${label(T.harm[i])} aria-pressed="${k.h >= i}"`) : `<span class="${cls}"></span>` }).join('')
    + `<span class="hs">${esc(T.harm[k.h])}</span></div>`
    + (edit ? btn(`ib s sh${k.a ? ' on' : ''}`, 'armor', icon('shield'), `${label(T.armor)} aria-pressed="${!!k.a}"`) : k.a ? `<b>${esc(T.armor)}</b>` : '<span></span>')
}

export const header = ({ title, kind, theme, open, started, big, T }) => `<b>${esc(title)}${kind ? ` <small>${esc(kind)}</small>` : ''}</b>${started ? btn('ib', 'big', icon(big ? 'small' : 'big'), label(big ? T.shrink : T.open)) : ''}`
  + btn('ib', 'theme', icon(theme === 'dark' ? 'sun' : 'moon'), label(theme === 'dark' ? T.light : T.dark))
  + btn('ib', 'settings', icon('gear'), `${label(T.settings)} aria-expanded="${open}"`) + btn('ib', 'close', icon('x'), label(T.close))
export const footer = T => btn('b w', 'big', esc(T.open))

export const start = (gm, T) => gm
  ? `<b>${esc(T.start)}</b>${[...BASE_IDS, 'blank'].map(k => btn('b', 'start', `${esc(T[k])}<small>${esc(T.about[k])}</small>`, `data-k="${k}"`)).join('')}`
  : `<p class="none">${esc(T.wait)}</p>`

export const pick = (act, title, items, cur, attrs = '') => `<div class="pick" role="group" aria-label="${esc(title)}">${items.map(([k, t]) => btn('', act, esc(t), `data-k="${k}" ${attrs} aria-pressed="${k === cur}"`)).join('')}</div>`
const titled = (title, body) => `<div class="lr"><span>${esc(title)}</span>${body}</div>`
export const settings = ({ gm, edit, stale, base, blank, allow, lang, hidden, share, T }) => {
  const rule = gm && !stale
  return (rule ? titled(T.mode, pick('mode', T.mode, BASE_IDS.map(k => [k, T[k]]), base)) + titled(T.fieldset, pick('fieldset', T.fieldset, [['mode', T.bymode], ['blank', T.blank]], blank ? 'blank' : 'mode'))
    + `<label class="ln"><input type="checkbox" data-a="allow" ${allow ? 'checked' : ''}>${esc(T.allow)}</label>` : '')
    + (edit && hidden.length ? titled(T.addCounter, `<div class="back">${hidden.map(x => btn('b', 'back', esc(nameOf(x, T)), `data-k="${x.id}"`)).join('')}</div>`) : '')
    + pick('lang', T.lang, Object.entries(LANGS), lang)
    + (stale ? '' : `<div class="bt">${btn('b', 'tofile', esc(T.tofile))}${rule ? btn('b', 'fromfile', esc(T.fromfile)) : ''}</div>`)
    + `<span>${esc(T.space)}: ${Math.round(share * 100)}%</span><small class="srd" lang="en">${esc(SRD)}</small>`
}
/** Файл прочитано, а в листі вже щось є: спершу запропонувати зберегти. */
export const replaceAsk = T => `<p>${esc(T.replaceAsk)}</p>${btn('b w', 'tofile', esc(T.tofile))}<div class="bt">${btn('b pri', 'replace', esc(T.replace))}${btn('b', 'cancel', esc(T.cancel))}</div>`

/** Смужки вгорі: новіша версія, мало місця, зламані розділи. */
export const warnings = ({ stale, share, warnAt, broken, edit, sure, T }) => stale ? `<div class="warn">${esc(T.stale)}</div>`
  : (share >= warnAt ? `<div class="warn">${esc(T.low(Math.round(share * 100)))}</div>` : '')
    + broken.map(s => `<div class="warn">${esc(T.broken(T.sec[s]))}${edit ? btn('b w', 'fresh', esc(sure === 'fresh:' + s ? T.sureFresh : T.fresh), `data-k="${s}"`) : ''}</div>`).join('')

/** Хвиля під шапкою ’68: колір шапки, смуга, тло вікна. */
export const wave = (() => {
  const p = y => `M0 ${y}` + range(8).map(i => `Q${i * 40 + 10} ${y - 7} ${i * 40 + 20} ${y}T${i * 40 + 40} ${y}`).join('') + 'V30H0Z'
  return `<svg viewBox="0 0 320 12" preserveAspectRatio="none" aria-hidden="true"><path d="${p(4)}" fill="var(--w)"/><path d="${p(11)}" fill="var(--g)"/></svg>`
})()
