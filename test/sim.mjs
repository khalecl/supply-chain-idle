// Simulated players: is every chain worth running, how fast does the town grow, and can anyone get stuck?
import { createStore } from 'zustand/vanilla'
import { createGame, fresh, clean, loadFor, openFor, freePlots, costOf, TUNING } from '../src/store/gameStore.js'
import { RES, SHOPS, CROPS, MINED, BATCH, LAND, DECOR, LEVELS, GOODS, townLevel } from '../src/data/economy.js'
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
const med = a => [...a].sort((x, y) => x - y)[a.length >> 1], mm = t => (t == null || t > 1e8 ? '-' : `${t / 60 | 0}:${String(Math.round(t % 60)).padStart(2, '0')}`)
console.log('Full load at usual prices: value in -> value out after the running cost')
for (const [k, w] of Object.entries(SHOPS)) { const n = BATCH - BATCH % w.take, a = n * RES[w.in].base, b = n / w.take * w.give * RES[w.out].base - w.op; console.log(`  ${b > a ? 'ok  ' : 'LOSS'} ${w.name.padEnd(16)} ${String(n).padStart(2)} ${w.in.padEnd(13)} $${a.toFixed(0).padStart(4)} -> $${b.toFixed(0).padStart(4)}  (+${((b / a - 1) * 100).toFixed(0)}%)`) }
const CHAINS = [['cotton', 'warehouse', 'factory'], ['wheat', 'mill', 'bakery'], ['sugarcane', 'sugarMill', 'candyFactory'], ['coffee', 'roaster', 'packager'], ['strawberry', 'jamKitchen'], ['corn', 'feedMill']]
export function play({ seed = 1, think = 1.2, maxT = 3600, loops = 99 }) {
  const g = createStore(createGame({ ...fresh(), seed: seed * 7919 }, rng(seed))), lv = {}, times = []; let T = 0, next = 0, start = 0, low = 100
  while (T < maxT && times.length < loops) {
    g.getState().tick(.1); T += .1; if (T < next) continue; next = T + think
    const s = g.getState(), n = t => s.buildings.filter(b => b.type === t).length, crop = c => s.buildings.filter(b => b.crop === c).length; low = Math.min(low, s.money); const L = townLevel(s.stats.sold); lv[L] ??= T
    if (s.canPrestige()) { s.prestige(); times.push(T - start); start = T; continue }
    let want = null; const free = freePlots(s).length
    if (crop('cotton') < 4) want = ['farm', 'cotton']; else if (!n('warehouse')) want = ['warehouse']; else if (!n('factory')) want = ['factory']
    else if (!free) want = ['land']
    else for (const [c, a, b] of CHAINS) { if (!openFor(s, c)) continue; const cap = c === 'corn' ? 2 : 5; if (crop(c) < cap) { want = ['farm', c]; break } if (a && !n(a)) { want = [a]; break } if (b && !n(b)) { want = [b]; break } }
    const cost = want && (want[0] === 'land' ? LAND[LAND.findIndex((_, d) => !s.land.includes(d))] : costOf(want[0]))
    const shops = s.buildings.filter(b => SHOPS[b.type]), chainIn = new Set(shops.map(b => SHOPS[b.type].in)), spare = GOODS.filter(k => (s.stock[k] || 0) >= 1 && !chainIn.has(k) && !(s.order?.good === k && s.order.left > 25))
    if (s.order && (s.stock[s.order.good] || 0) >= s.order.qty) s.deliver()
    else if (want && cost && s.money >= cost + 5 && (want[0] === 'land' ? s.buyLand(LAND.findIndex((_, d) => !s.land.includes(d))) : s.build(want[0], undefined, want[1]))) { /* built */ }
    else if (shops.some(b => b.state === 'ready')) s.actAll('collect')
    else if (shops.some(b => b.state === 'idle' && loadFor(s, b) >= 5)) s.actAll('load')
    else if (spare.length) s.sell(spare.sort((a, b) => s.stock[b] * s.prices[b] - s.stock[a] * s.prices[a])[0])
    else if (s.buildings.some(b => b.state === 'ready')) s.actAll('field')
    else if (s.money < 0) { const k = Object.keys(s.stock)[0]; if (k) s.sell(k) }
  }
  const s = g.getState(); return { lv, times, low, sold: s.stats.sold, land: s.land.length }
}
if (process.argv[1].endsWith('sim.mjs')) {
  const N = 24
  for (const [name, think] of [['quick', .8], ['normal', 1.3], ['slow', 2.5]]) { const r = Array.from({ length: N }, (_, i) => play({ seed: i + 1, think })); console.log(name.padEnd(7), 'loops', [0, 1, 2, 3, 4, 5, 6].map(i => mm(med(r.map(x => x.times[i] ?? 9e9)))).join(' '), '| first', mm(Math.min(...r.map(x => x.times[0]))), '-', mm(Math.max(...r.map(x => x.times[0]))), '| town level reached at', LEVELS.map((_, i) => `${i + 1}:${mm(med(r.map(x => x.lv[i + 1] ?? 9e9)))}`).slice(1).join(' '), '| lowest cash', Math.min(...r.map(x => x.low)).toFixed(0)) }
  let bad = 0, stuck = 0, rt = 0
  for (let i = 0; i < 150; i++) {
    const R = rng(i + 999), g = createStore(createGame({ ...fresh(), seed: i }, rng(i))), any = a => a[R() * a.length | 0]; if (i % 2) g.setState({ stats: { sold: 30000, orders: 0, bestLoop: null }, money: 5000 })
    for (let t = 0; t < 4000; t++) {
      const s = g.getState(); s.tick(.1); const b = any(s.buildings), k = R() * 14 | 0
      if (R() < .4) [() => s.build(any(['farm', 'mine', 'rig', ...Object.keys(SHOPS)]), R() < .5 ? R() * 60 | 0 : undefined, any(Object.keys(CROPS))), () => b && s.act(b.id), () => b && s.act(b.id), () => s.actAll('field'), () => s.actAll('collect'), () => s.actAll('load'), () => s.sell(any(GOODS), 1 + R() * 5 | 0), () => s.deliver(), () => b && s.move(b.id, R() * 54 | 0), () => b && R() < .1 && s.removeBuilding(b.id), () => s.buyLand(R() * 9 | 0), () => b && s.swapCrop(b.id, any(Object.keys(CROPS))), () => s.placeDecor(any(Object.keys(DECOR)), 0, 28), () => s.prestige()][k]()
      const q = g.getState(), pl = q.buildings.map(x => x.plot); if (Object.values(q.stock).some(v => v < 0 || !Number.isFinite(v)) || !Number.isFinite(q.money) || new Set(pl).size !== pl.length || pl.some(p => !q.land.includes(p / 6 | 0)) || GOODS.some(x => q.prices[x] < RES[x].min || q.prices[x] > RES[x].max)) bad++
    }
    const strip = o => JSON.stringify(Object.fromEntries(Object.entries(o).filter(([k, v]) => typeof v !== 'function' && !['event', 'nextId'].includes(k)))); const a = JSON.parse(strip(g.getState())); if (JSON.stringify(clean(a).buildings) !== JSON.stringify(clean(clean(a)).buildings) || clean(a).buildings.length !== a.buildings.length || clean(a).decor.length !== a.decor.length) rt++
    for (let t = 0; t < 3000; t++) { const s = g.getState(); s.tick(.1); if (!s.buildings.some(b => b.type === 'farm')) { if (!freePlots(s).length) s.removeBuilding(s.buildings[0].id); g.getState().build('farm') } s.actAll('field'); s.actAll('collect'); for (const x of GOODS) s.sell(x) }
    const m1 = g.getState().money; for (let t = 0; t < 3000; t++) { const s = g.getState(); s.tick(.1); s.actAll('field'); for (const x of GOODS) s.sell(x) } if (g.getState().money < 50 && g.getState().money <= m1) stuck++
  }
  for (const junk of [null, 5, 'x', {}, { buildings: [null, { type: '__proto__', plot: 0 }, { type: 'farm', plot: 1e9 }], money: NaN }, { money: 5, buildings: [{ type: 'constructor', plot: 0 }, { type: 'farm', plot: 0, crop: 'toString', id: 'a' }, { type: 'farm', plot: 0 }], decor: [{ kind: 'x' }, { kind: 'tree', x: 'NaN' }], stock: { cotton: 'a', evil: 3 }, order: { good: 'evil' } }]) { const c = clean(junk); if (!Array.isArray(c.buildings) || c.stock.evil) bad++ }
  console.log('random play: rule violations', bad, '| broken saves', rt, '| dead ends', stuck)
}
