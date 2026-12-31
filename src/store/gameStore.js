// Single source of truth for the whole game. The 3D renderer and the UI only read from here.
import { create } from 'zustand'
import { RES, GOODS, CROPS, MINED, SHOPS, BATCH, FARM, MINE, SURVEY, UNDER, LAND, PLOTS, DECOR, OPENS_AT, townLevel } from '../data/economy.js'
import { isGarden, STARTER } from '../data/layout.js'

export const RULES = { startMoney: 100, prestigeBonus: .05, marketEvery: 10, marketSwing: .10 }
export const TUNING = {
  refund: .5, maxDecor: 150,          // decorations and buildings give half their price back
  ordersOn: true, orderPremium: .75, orderTime: 90, orderGap: 8, firstOrder: 6,
  prestigeFirst: 400, prestigeGrowth: 1.5, // sales needed in a loop: 400, 600, 900...
}
const r1 = n => Math.round(n * 10) / 10, r2 = n => Math.round(n * 100) / 100
export const speedOf = level => 1 + level * RULES.prestigeBonus
export const targetOf = level => Math.round(TUNING.prestigeFirst * TUNING.prestigeGrowth ** level / 10) * 10
export const kindOf = b => (b.type === 'farm' ? 'farm' : b.type === 'mine' ? 'mine' : b.type === 'rig' ? 'rig' : 'shop')
/* how a building works: time, running cost, what comes out */
export const workOf = b => (b.type === 'farm' ? { ...CROPS[b.crop], out: b.crop } : b.type === 'mine' ? (b.res ? { ...MINED[b.res], out: b.res } : null) : b.type === 'rig' ? { time: SURVEY.time, op: 0 } : SHOPS[b.type])
export const costOf = type => (type === 'farm' ? FARM.cost : type === 'mine' ? MINE.cost : type === 'rig' ? SURVEY.cost : SHOPS[type]?.cost)
/* nobody gets stuck: a player without any field who cannot pay for one gets it for what they have left */
export const priceNow = (s, type) => (type === 'farm' && s.money < FARM.cost && !s.buildings.some(b => b.type === 'farm') ? Math.max(0, Math.floor(s.money)) : costOf(type))
export const openFor = (s, id) => townLevel(s.stats.sold) >= (OPENS_AT[id === 'rig' ? 'mine' : id] || 1)
/* the biggest load a workshop can take now */
export const loadFor = (s, b) => { const w = SHOPS[b.type], n = Math.min(Math.floor((s.stock[w.in] || 0) + 1e-6), BATCH); return n - n % w.take }
export const freePlots = s => { const used = new Set(s.buildings.map(b => b.plot)), out = []; for (const d of [...s.land].sort((a, b) => a - b)) for (let k = 0; k < PLOTS; k++) if (!used.has(d * PLOTS + k) && !isGarden(d * PLOTS + k, s.decor)) out.push(d * PLOTS + k); return out }
const mixHash = (seed, p) => { let t = (seed ^ Math.imul(p + 1, 0x9E3779B1)) >>> 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 }
/* what lies under a plot never changes for one town */
export const depositAt = (seed, plot) => { let v = mixHash(seed, plot) * 100; for (const [k, w] of UNDER) { if (v < w) return k; v -= w } return null }

const fresh = () => ({
  money: RULES.startMoney, stock: {}, land: [0], seed: Math.floor(Math.random() * 1e9), found: {},
  buildings: [], // {id, type, plot, t, state: working|idle|ready|empty, batch, crop, res}
  decor: STARTER.map(([kind, x, z, r], i) => ({ id: 1000 + i, kind, x, z, r, g: 1 })), // {id, kind, x, z, r}; g: came with the town, so it has no resale value
  prices: Object.fromEntries(GOODS.map(g => [g, RES[g].base])), history: Object.fromEntries(GOODS.map(g => [g, [RES[g].base]])), marketIn: RULES.marketEvery,
  level: 0, sales: 0, runTime: 0, nextId: 2000, order: null, orderIn: TUNING.firstOrder,
  stats: { sold: 0, orders: 0, bestLoop: null }, event: null,
})

/* A saved town can come from this device, the cloud or another player, so only known, sensible values pass. */
const num = (v, a, b, d) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d), has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k), arr = (v, n) => (Array.isArray(v) ? v.slice(0, n) : [])
export function clean(s) {
  const f = fresh(); if (!s || typeof s !== 'object' || !Array.isArray(s.buildings) || !Number.isFinite(s.money)) return f
  const ids = new Set(), plots = new Set(), id = v => { let k = Math.round(num(v, 1, 1e9, 1)); while (ids.has(k)) k++; ids.add(k); return k }
  const land = [...new Set([0, ...arr(s.land, 9).filter(d => Number.isInteger(d) && d >= 0 && d < LAND.length)])], seed = Math.round(num(s.seed, 0, 1e9, 1))
  const buildings = arr(s.buildings, 60).flatMap(b => {
    if (!b || !(has(SHOPS, b.type) || ['farm', 'mine', 'rig'].includes(b.type)) || !Number.isInteger(b.plot) || plots.has(b.plot) || !land.includes(Math.floor(b.plot / PLOTS))) return []
    plots.add(b.plot); const o = { id: id(b.id), type: b.type, plot: b.plot, t: 0, state: 'working', batch: 0 }
    if (b.type === 'farm') o.crop = has(CROPS, b.crop) ? b.crop : 'cotton'
    if (b.type === 'mine') { o.res = depositAt(seed, b.plot); if (!o.res) return [{ ...o, state: 'empty' }] }
    if (has(SHOPS, b.type)) { const w = SHOPS[b.type]; o.batch = Math.round(num(b.batch, 0, BATCH, 0)); o.batch -= o.batch % w.take; if (!o.batch) return [{ ...o, state: 'idle' }] }
    o.t = num(b.t, 0, workOf(o).time, 0); if (b.state === 'ready') o.state = 'ready'; return [o]
  })
  const decor = arr(s.decor, TUNING.maxDecor).flatMap(d => (d && has(DECOR, d.kind) ? [{ id: id(d.id), kind: d.kind, x: num(d.x, -80, 80, 0), z: num(d.z, -100, 60, 20), r: num(d.r, -7, 7, 0), ...(d.g ? { g: 1 } : {}) }] : []))
  const stock = {}; for (const g of GOODS) { const v = r1(num(s.stock?.[g], 0, 1e7, 0)); if (v) stock[g] = v }
  const found = {}; for (const [k, v] of Object.entries(s.found || {}).slice(0, 60)) if (Number.isInteger(+k) && +k >= 0 && +k < LAND.length * PLOTS && v) found[+k] = depositAt(seed, +k) || 'none'
  const o = s.order && has(RES, s.order.good) ? { good: s.order.good, qty: Math.round(num(s.order.qty, 1, 9999, 1)), pays: num(s.order.pays, 0, 1e6, 0), left: num(s.order.left, 0, 600, 0) } : null
  return {
    ...f, money: num(s.money, -1e6, 1e10, 100), stock, land, seed, found, buildings, decor, nextId: Math.max(2000, ...ids) + 1,
    prices: Object.fromEntries(GOODS.map(g => [g, num(s.prices?.[g], RES[g].min, RES[g].max, RES[g].base)])), history: Object.fromEntries(GOODS.map(g => { const h = arr(s.history?.[g], 16).filter(Number.isFinite).map(v => num(v, RES[g].min, RES[g].max, 1)); return [g, h.length ? h : [RES[g].base]] })),
    marketIn: num(s.marketIn, 0, 10, 10), level: Math.round(num(s.level, 0, 1e4, 0)), sales: num(s.sales, 0, 1e10, 0), runTime: num(s.runTime, 0, 1e9, 0), order: o, orderIn: num(s.orderIn, 0, 600, TUNING.firstOrder),
    stats: { sold: num(s.stats?.sold, 0, 1e12, 0), orders: Math.round(num(s.stats?.orders, 0, 1e9, 0)), bestLoop: Number.isFinite(s.stats?.bestLoop) ? num(s.stats.bestLoop, 1, 1e7, null) : null },
  }
}

let seq = 0
export const createGame = (initial, rnd = Math.random) => (set, get) => {
  const emit = (kind, data) => ({ event: { n: ++seq, kind, ...data } })
  const patch = (id, p) => get().buildings.map(b => (b.id === id ? { ...b, ...p } : b)), find = id => get().buildings.find(b => b.id === id)
  const add = (stock, g, n) => { const o = { ...stock }, v = r1((o[g] || 0) + n); if (v > 0) o[g] = v; else delete o[g]; return o }
  /* money from a sale also grows the town */
  const earn = (s, got) => { const stats = { ...s.stats, sold: r2(s.stats.sold + got) }, up = townLevel(stats.sold) > townLevel(s.stats.sold); return { money: r2(s.money + got), sales: r2(s.sales + got), stats, up: up ? townLevel(stats.sold) : 0 } }

  return {
    ...initial,

    build(type, plot, crop = 'cotton') {
      const s = get(), cost = priceNow(s, type), free = freePlots(s)
      if (cost === undefined || (s.money < cost && cost > 0) || !openFor(s, type) || (type === 'farm' && (!CROPS[crop] || !openFor(s, crop))) || !free.length) return null
      const p = plot ?? free[0]; if (!free.includes(p)) return null
      const b = { id: s.nextId, type, plot: p, t: 0, batch: 0, state: SHOPS[type] ? 'idle' : 'working' }
      if (type === 'farm') b.crop = crop
      const more = {}; if (type === 'mine') { b.res = depositAt(s.seed, p); if (!b.res) b.state = 'empty'; more.found = { ...s.found, [p]: b.res || 'none' } }
      set({ money: r2(s.money - cost), buildings: [...s.buildings, b], nextId: s.nextId + 1, ...more, ...emit('build', { id: b.id, type, res: b.res, empty: b.state === 'empty' }) }); return b.id
    },
    buyLand(d) {
      const s = get(); if (!LAND[d] || s.land.includes(d) || s.money < LAND[d] || !openFor(s, 'land')) return false
      set({ money: r2(s.money - LAND[d]), land: [...s.land, d], ...emit('land', { d }) }); return true
    },
    swapCrop(id, crop) {
      const s = get(), b = find(id); if (b?.type !== 'farm' || b.crop === crop || !CROPS[crop] || !openFor(s, crop) || s.money < FARM.swap) return false
      set({ money: r2(s.money - FARM.swap), buildings: patch(id, { crop, t: 0, state: 'working' }), ...emit('swap', { id }) }); return true
    },
    move(id, plot) { // to a free plot, or change places. Mines stay: their ore does not move
      const s = get(), b = find(id), o = s.buildings.find(x => x.plot === plot); if (!b || plot === b.plot || b.type === 'mine' || b.type === 'rig' || o?.type === 'mine' || o?.type === 'rig' || (!o && isGarden(plot, s.decor)) || !s.land.includes(Math.floor(plot / PLOTS))) return false
      set({ buildings: s.buildings.map(x => (x.id === id ? { ...x, plot } : x === o ? { ...x, plot: b.plot } : x)), ...emit('move', { id }) }); return true
    },
    removeBuilding(id) { const s = get(), b = find(id); if (!b) return false; set({ money: r2(s.money + costOf(b.type) * TUNING.refund), buildings: s.buildings.filter(x => x.id !== id), ...emit('remove', {}) }); return true },

    // Send stock into an idle workshop. One load = one running cost, so full loads pay best.
    load(id) {
      const s = get(), b = find(id); if (!b || b.state !== 'idle' || !SHOPS[b.type]) return false
      const n = loadFor(s, b), w = SHOPS[b.type]; if (n < 1) return false
      set({ stock: add(s.stock, w.in, -n), buildings: patch(id, { state: 'working', t: 0, batch: n }), ...emit('load', { id, good: w.in, n }) }); return true
    },
    // Harvest, dig up or collect. The running cost is paid here; cash may dip below zero, so a player can always sell and recover.
    collect(id) {
      const s = get(), b = find(id); if (!b || b.state !== 'ready') return false
      if (b.type === 'rig') { const res = depositAt(s.seed, b.plot); set({ found: { ...s.found, [b.plot]: res || 'none' }, buildings: s.buildings.filter(x => x.id !== id), ...emit('survey', { plot: b.plot, res }) }); return true }
      const w = workOf(b), n = SHOPS[b.type] ? r1(b.batch / w.take * w.give) : 1
      set({ money: r2(s.money - w.op), stock: add(s.stock, w.out, n), buildings: patch(id, { state: SHOPS[b.type] ? 'idle' : 'working', t: 0, batch: 0 }), ...emit('collect', { id, good: w.out, n }) }); return true
    },
    act(id) { const b = find(id); return !!b && (b.state === 'ready' ? get().collect(id) : b.state === 'idle' ? get().load(id) : false) },
    // The same for many buildings at once: 'field' (farms, mines, rigs), 'collect' or 'load' (workshops). Always the player's own decision.
    actAll(what) {
      const pick = { field: b => b.state === 'ready' && !SHOPS[b.type], collect: b => b.state === 'ready' && SHOPS[b.type], load: b => b.state === 'idle' }[what]
      return get().buildings.filter(pick).map(b => b.id).filter(id => get().act(id)).length
    },

    sell(good, qty = Infinity) {
      const s = get(), n = r1(Math.min(qty, s.stock[good] || 0)); if (n <= 0) return 0
      const got = r2(n * s.prices[good]), { up, ...e } = earn(s, got); set({ ...e, stock: add(s.stock, good, -n), ...emit('sell', { good, n, got, up }) }); return got
    },
    deliver() {
      const s = get(), o = s.order; if (!o || (s.stock[o.good] || 0) < o.qty) return false
      const { up, ...e } = earn(s, o.pays); set({ ...e, stats: { ...e.stats, orders: s.stats.orders + 1 }, stock: add(s.stock, o.good, -o.qty), order: null, orderIn: TUNING.orderGap, ...emit('deliver', { good: o.good, n: o.qty, got: o.pays, up }) }); return true
    },
    skipOrder() { if (!get().order) return false; set({ order: null, orderIn: 20, ...emit('skip') }); return true },
    gift(n, x, z) { const s = get(); set({ money: r2(s.money + n), ...emit('gift', { n, x, z }) }) }, // small finds when playing with things in town

    placeDecor(kind, x, z, r = 0) {
      const s = get(), d = DECOR[kind]; if (!d || s.money < d.cost || s.decor.length >= TUNING.maxDecor || townLevel(s.stats.sold) < d.lv) return null
      set({ money: r2(s.money - d.cost), decor: [...s.decor, { id: s.nextId, kind, x: r2(x), z: r2(z), r }], nextId: s.nextId + 1, ...emit('decor', { x, z }) }); return s.nextId
    },
    editDecor(id, p) { set({ decor: get().decor.map(d => (d.id === id ? { ...d, ...p } : d)) }) },
    removeDecor(id) { const s = get(), d = s.decor.find(x => x.id === id); if (!d) return false; set({ money: r2(s.money + (d.g ? 0 : DECOR[d.kind].cost * TUNING.refund)), decor: s.decor.filter(x => x.id !== id), ...emit('remove', {}) }); return true },

    canPrestige: () => { const s = get(); return s.sales >= targetOf(s.level) && s.buildings.filter(b => SHOPS[b.type]).length >= 2 },
    prestige() { // cash and stock start again; land, buildings, finds, decorations and the town level stay
      const s = get(); if (!s.canPrestige()) return false
      set({
        money: RULES.startMoney, stock: {}, sales: 0, runTime: 0, order: null, orderIn: TUNING.firstOrder, level: s.level + 1,
        buildings: s.buildings.map(b => ({ ...b, t: 0, batch: 0, state: b.state === 'empty' ? 'empty' : SHOPS[b.type] ? 'idle' : 'working' })),
        stats: { ...s.stats, bestLoop: Math.min(s.stats.bestLoop ?? Infinity, Math.round(s.runTime)) }, ...emit('prestige', { level: s.level + 1 }),
      }); return true
    },

    tick(dt) {
      const s = get(), sp = speedOf(s.level), out = { runTime: s.runTime + dt }; let changed = false
      const buildings = s.buildings.map(b => { if (b.state !== 'working') return b; changed = true; const T = workOf(b).time, t = b.t + dt * sp; return t >= T ? { ...b, t: T, state: 'ready' } : { ...b, t } })
      if (changed) out.buildings = buildings
      let m = s.marketIn - dt
      if (m <= 0) {
        let { prices, history } = s
        for (; m <= 0; m += RULES.marketEvery) {
          const p = {}, h = {}
          for (const g of GOODS) { const { min, max, base } = RES[g], step = Math.max(-RULES.marketSwing, Math.min(RULES.marketSwing, (rnd() * 2 - 1) * RULES.marketSwing + (base - prices[g]) / base * .06)); p[g] = r2(Math.max(min, Math.min(max, prices[g] * (1 + step)))); h[g] = [...history[g], p[g]].slice(-16) }
          prices = p; history = h
        }
        out.prices = prices; out.history = history
      }
      out.marketIn = m
      if (TUNING.ordersOn && s.order) { const left = s.order.left - dt; out.order = left > 0 ? { ...s.order, left } : null; if (left <= 0) out.orderIn = TUNING.orderGap }
      else if (TUNING.ordersOn && s.buildings.length) {
        out.orderIn = s.orderIn - dt
        if (out.orderIn <= 0 && !s.buildings.some(b => workOf(b)?.out)) out.orderIn = 5
        else if (out.orderIn <= 0) { // customers ask for something the town makes, mostly the more finished goods
          const makes = {}; for (const b of s.buildings) { const w = workOf(b); if (w?.out) makes[w.out] = (makes[w.out] || 0) + (SHOPS[b.type] ? 0 : BATCH / 10) }
          const rank = { finished: 6, made: 2, mined: 2, raw: 1 }, list = Object.keys(makes), top = Math.max(...list.map(g => rank[RES[g].kind])); let v = rnd() * list.reduce((a, g) => a + rank[RES[g].kind], 0), good = list[0]; for (const g of list) { v -= rank[RES[g].kind]; if (v <= 0) { good = g; break } }
          const fields = s.buildings.filter(b => !SHOPS[b.type]).length, only = top === 1 ? 1.1 : 1, qty = Math.max(2, Math.round({ raw: 6, mined: 4, made: 2.6, finished: 1.2 }[RES[good].kind] * (1 + Math.min(fields, 14) * .5) * (.8 + rnd() * .4) * only * (RES[good].base > 20 ? .5 : 1)))
          out.order = { good, qty, pays: Math.round(qty * RES[good].base * (1 + TUNING.orderPremium)), left: TUNING.orderTime }
        }
      }
      set(out)
    },
    restore(data) { set({ ...clean(data), ...emit('restore') }) },
    reset() { set({ ...fresh(), ...emit('reset') }) },
  }
}

const SAVE = 'supply-chain-idle-v3'
const load = () => { try { return clean(JSON.parse(localStorage.getItem(SAVE))) } catch { return fresh() } }
export const useGame = create(createGame(load()))
export function snapshot() { const out = { at: Date.now() }; for (const [k, v] of Object.entries(useGame.getState())) if (typeof v !== 'function' && k !== 'event') out[k] = v; return out }
export function saveGame() { try { localStorage.setItem(SAVE, JSON.stringify(snapshot())) } catch { /* storage blocked: the game still plays, it just won't resume */ } }
export const localSaveTime = () => { try { return JSON.parse(localStorage.getItem(SAVE))?.at || 0 } catch { return 0 } }
export { fresh }
