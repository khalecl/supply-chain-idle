import { useEffect, useRef, useState } from 'react'
import { useGame, TUNING, speedOf, targetOf, workOf, kindOf, costOf, priceNow, openFor, loadFor, freePlots } from '../store/gameStore.js'
import { RES, GOODS, CROPS, SHOPS, BATCH, FARM, MINE, SURVEY, LEVELS, LAND, DECOR, OPENS_AT, townLevel } from '../data/economy.js'
import { useUI } from '../store/uiStore.js'
import { staffOf } from '../lib/three-renderer.js'
import { CREW } from '../lib/people.js'
import { AccountForm, Neighbors, VisitBar, CloudNote } from './Social.jsx'
import { useCloud } from '../lib/cloud.js'
import { soundOn, setSound } from '../lib/sound.js'
import { musicOn, setMusic } from '../lib/music.js'
import { NVIDIA_ASSETS } from '../lib/credits.js'

export const usd = (n, d = 2) => `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })}`
const qty = n => (Number.isInteger(n) ? n : n.toFixed(1)), low = g => RES[g].name.toLowerCase(), setUI = useUI.setState, G = useGame.getState
export const Pic = ({ src, cls = '' }) => (src ? <img className={`pic ${cls}`} src={src} alt="" /> : <span className={`pic ${cls}`} />)
const nameOf = id => (CROPS[id] ? `${RES[id].name} farm` : SHOPS[id]?.name || { mine: 'Mine', rig: 'Survey rig', land: 'More land' }[id])
const makes = s => new Set(s.buildings.map(b => workOf(b)?.out).filter(Boolean))
export function Sheet({ title, children, wide, extra }) { // a panel that slides over the town
  const ref = useRef(null); useEffect(() => { ref.current?.focus({ preventScroll: true }) }, [])
  return <section className={`panel sheet ${wide ? 'wide' : ''}`} ref={ref} tabIndex={-1} aria-label={title}><header><h2>{title}</h2>{extra}<button className="x" aria-label="Close" onClick={() => setUI({ panel: null, plot: undefined })}>Close</button></header>{children}</section>
}
const Tabs = ({ list, at, set }) => <div className="tabs" role="tablist">{list.map(t => <button key={t} role="tab" aria-selected={t === at} onClick={() => set(t)}>{t}</button>)}</div>

function Top() {
  const s = useGame(), l = townLevel(s.stats.sold), a = LEVELS[l - 1], n = LEVELS[l]
  return (
    <div className="top">
      <div className="panel cash"><b className={s.money < 0 ? 'owe' : ''}>{usd(s.money)}</b></div>
      <button className="panel town" onClick={() => setUI({ panel: 'town', sel: null })} aria-label="Town level"><span className="lv">{l}</span><span><b>{a.name}</b><span className="fill thin"><i style={{ width: n ? `${(s.stats.sold - a.at) / (n.at - a.at) * 100}%` : '100%' }} /></span><small>{n ? `${usd(n.at - s.stats.sold, 0)} to level ${l + 1}` : 'Top level'}</small></span></button>
    </div>
  )
}

function Market({ pics }) {
  const s = useGame(), { panel, good } = useUI(), made = makes(s), rows = GOODS.filter(g => s.stock[g] || made.has(g)), all = GOODS.reduce((a, g) => a + (s.stock[g] || 0) * s.prices[g], 0), box = useRef(null)
  const list = rows.length ? rows : ['cotton']
  useEffect(() => { if (good) box.current?.querySelector(`[data-g="${good}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [good])
  return (
    <section className={`panel market ${panel === 'market' ? 'open' : ''}`} aria-label="Stock and market">
      <header><h2>Market</h2><span className="next" title="Time until prices change"><i style={{ width: `${s.marketIn * 10}%` }} /></span><button className="x only-small" onClick={() => setUI({ panel: null, good: null })}>Close</button></header>
      <div className="goods" ref={box}>
        {list.map(g => {
          const h = s.history[g], was = h.at(-2) ?? s.prices[g], p = s.prices[g], dir = p > was ? 'up' : p < was ? 'down' : '', vs = Math.round((p / RES[g].base - 1) * 100), n = s.stock[g] || 0
          return (
            <div className={`good ${g === good ? 'on' : ''}`} key={g} data-g={g}>
              <Pic src={pics.goods[g]} /><div className="name"><b>{RES[g].name}</b><span>{qty(n)} in stock</span></div>
              <div className={`price ${dir}`}><b><small aria-label={dir === 'up' ? 'rising' : dir === 'down' ? 'falling' : ''}>{dir === 'up' ? '▲' : dir === 'down' ? '▼' : ''}</small>{usd(p)}</b><span>{vs === 0 ? 'usual price' : `${Math.abs(vs)}% ${vs > 0 ? 'above' : 'below'}`}</span></div>
              <div className="sell"><button disabled={!n} onClick={() => s.sell(g, 1)} aria-label={`Sell 1 ${low(g)}`}>Sell 1</button><button disabled={!n} onClick={() => s.sell(g)} aria-label={`Sell all ${low(g)}`}>{n > 0 ? `All ${usd(n * p, 0)}` : 'All'}</button></div>
            </div>
          )
        })}
      </div>
      {rows.length > 1 && <button className="allsell" disabled={all <= 0} onClick={() => rows.forEach(g => G().sell(g))}>Sell everything {usd(all, 0)}</button>}
    </section>
  )
}

function Side({ pics }) {
  const s = useGame(), o = s.order, target = targetOf(s.level), can = s.canPrestige(); if (!s.buildings.length && !s.level) return null
  const who = o && (o.qty * 5 + o.pays) % CREW.length, have = o && Math.min(o.qty, s.stock[o.good] || 0), extra = o && Math.round(o.pays - o.qty * s.prices[o.good])
  return (
    <div className="side">
      {o ? (
        <section className="panel order" aria-label="Customer order">
          <header><Pic src={pics.faces[who]} cls="face" /><h2>{CREW[who].name} wants {o.qty} {low(o.good)}</h2><b>{usd(o.pays, 0)}</b></header>
          <div className="fill"><i style={{ width: `${have / o.qty * 100}%` }} /><span>{qty(have)} of {o.qty}</span></div>
          <div className="foot"><p>{extra > 0 ? `${usd(extra, 0)} over market` : 'Below market now'}, {Math.ceil(o.left)}s left</p><button onClick={s.skipOrder}>Skip</button><button className="main" disabled={have < o.qty} onClick={s.deliver}>Deliver</button></div>
        </section>
      ) : <section className="panel order"><p>The next customer is on the way.</p></section>}
      <section className="panel prestige" aria-label="Prestige">
        <header><h2>Prestige {s.level || ''}</h2><span>Speed +{Math.round((speedOf(s.level) - 1) * 100)}%</span></header>
        <div className="fill"><i style={{ width: `${Math.min(100, s.sales / target * 100)}%` }} /><span>{usd(s.sales, 0)} of {usd(target, 0)} sales</span></div>
        {can ? <button className="gold" onClick={s.prestige}>Prestige for +5% speed</button> : s.sales >= target && <p>Build two workshops to unlock it.</p>}
      </section>
    </div>
  )
}

function Card({ pics, world }) { // the chosen building
  const s = useGame(), { sel, mode } = useUI(), [sure, ask] = useState(false), b = mode === 'play' && sel?.what === 'building' && s.buildings.find(x => x.id === sel.id)
  useEffect(() => ask(false), [sel?.id]); if (!b) return null
  const w = workOf(b), shop = SHOPS[b.type], kind = kindOf(b), n = shop ? loadFor(s, b) : 0, full = BATCH - (shop ? BATCH % shop.take : 0), made = k => qty(Math.round(k / shop.take * shop.give * 10) / 10), left = w ? Math.max(1, Math.ceil((w.time - b.t) / speedOf(s.level))) : 0
  const title = kind === 'farm' ? `${RES[b.crop].name} farm` : kind === 'mine' ? (b.res ? `${RES[b.res].name} ${['oil', 'gas'].includes(b.res) ? 'well' : 'mine'}` : 'Empty mine') : nameOf(b.type)
  const status = b.state === 'empty' ? 'There is nothing under this plot. Survey a plot first to be sure.' : b.state === 'working' ? `Ready in ${left}s` : b.state === 'ready' ? 'Ready to collect' : n ? `Can take ${n} ${low(shop.in)} now` : `Waiting for ${shop.take > 1 ? `${shop.take} ` : ''}${low(shop.in)}`
  return (
    <section className="panel card" aria-label={title}>
      <header><span className="team">{[0, ...(shop ? [1] : [])].map(k => <Pic key={k} src={pics.faces[staffOf(b, k)]} cls="face" />)}</span><div><h2>{title}</h2><span>{CREW[staffOf(b)].name}{shop ? ` and ${CREW[staffOf(b, 1)].name}` : ''} {shop ? 'work' : 'works'} here</span></div><button className="x" onClick={() => setUI({ sel: null })}>Close</button></header>
      {shop && <div className="recipe"><Pic src={pics.goods[shop.in]} /><b>{full} {low(shop.in)}</b><span className="arrow" aria-label="become">→</span><Pic src={pics.goods[shop.out]} /><b>{made(full)} {low(shop.out)}</b><span>{usd(shop.op, 0)} a run, {shop.time}s</span></div>}
      {!shop && w?.out && <div className="recipe"><Pic src={pics.goods[w.out]} /><b>1 {low(w.out)}</b><span>every {w.time}s, costs {usd(w.op, 0)}</span></div>}
      {b.state === 'working' && <div className="fill thin"><i style={{ width: `${b.t / w.time * 100}%` }} /></div>}<p>{status}</p>
      {kind === 'farm' && <div className="crops"><span>Change crop, {usd(FARM.swap, 0)}</span>{Object.keys(CROPS).filter(c => c !== b.crop && openFor(s, c)).map(c => <button key={c} disabled={s.money < FARM.swap} onClick={() => s.swapCrop(b.id, c)}><Pic src={pics.goods[c]} />{RES[c].name}</button>)}</div>}
      <div className="row">
        {(b.state === 'ready' || shop) && <button className="main" disabled={b.state === 'working' || (b.state === 'idle' && !n)} onClick={() => s.act(b.id)}>{b.state === 'ready' ? 'Collect' : n ? `Load ${n} ${low(shop.in)}` : 'Load'}</button>}
        {kind !== 'mine' && kind !== 'rig' && <button onClick={() => { setUI({ mode: 'decorate', panel: null }); world.current?.look(0, 0) }}>Move</button>}
        <button className={sure ? 'warn' : ''} onClick={() => { if (sure) { s.removeBuilding(b.id); setUI({ sel: null }) } else ask(true) }}>{sure ? `Remove for ${usd(costOf(b.type) * TUNING.refund, 0)}?` : 'Remove'}</button>
      </div>
    </section>
  )
}

function Build({ pics }) {
  const s = useGame(), { plot } = useUI(), [tab, set] = useState('Farms'), free = freePlots(s).length, lv = townLevel(s.stats.sold)
  const start = (type, crop) => { if (plot !== undefined && s.build(type, plot, crop) !== null) setUI({ panel: null, plot: undefined }); else setUI({ mode: 'place', place: { type, crop }, panel: null, plot: undefined, sel: null }) }
  const item = (id, type, crop, text) => { const at = OPENS_AT[id === 'rig' ? 'mine' : id] || 1, open = lv >= at, cost = priceNow(s, type); return <button className="item" key={id} disabled={!open || !free || (s.money < cost && cost > 0)} onClick={() => start(type, crop)}><Pic src={pics.houses[id]} /><b>{crop ? RES[crop].name : nameOf(id)}</b><small>{open ? text : `Opens at town level ${at}`}</small><span className="cost">{usd(cost, 0)}</span></button> }
  return (
    <Sheet title="Build" wide extra={<span className="muted">{free ? `${free} free plot${free > 1 ? 's' : ''}` : 'No free plots. Buy land or remove something.'}</span>}>
      <Tabs list={['Farms', 'Workshops', 'Mines', 'Land']} at={tab} set={set} />
      <div className="shelf">
        {tab === 'Farms' && Object.entries(CROPS).map(([c, v]) => item(c, 'farm', c, `${v.time}s, sells around ${usd(RES[c].base)}`))}
        {tab === 'Workshops' && Object.entries(SHOPS).map(([k, v]) => item(k, k, undefined, `${RES[v.in].name} into ${low(v.out)}`))}
        {tab === 'Mines' && [item('rig', 'rig', undefined, 'Shows what lies under a plot'), item('mine', 'mine', undefined, 'Digs up what is under its plot')]}
        {tab === 'Land' && <LandList pics={pics} />}
      </div>
    </Sheet>
  )
}
function LandList({ pics }) {
  const s = useGame(), open = openFor(s, 'land'), where = ['Center', 'West', 'East', 'North', 'Northwest', 'Northeast', 'Far north', 'Far northwest', 'Far northeast']
  return LAND.map((c, d) => (s.land.includes(d) ? null : <button className="item" key={d} disabled={!open || s.money < c} onClick={() => { s.buyLand(d); setUI({ panel: null }) }}><Pic src={pics.houses.land} /><b>{where[d]} district</b><small>{open ? '6 new plots' : `Opens at town level ${OPENS_AT.land}`}</small><span className="cost">{usd(c, 0)}</span></button>))
}

function Town({ pics }) {
  const s = useGame(), l = townLevel(s.stats.sold), decorAt = i => Object.entries(DECOR).filter(([, d]) => d.lv === i).map(([, d]) => d.name)
  return (
    <Sheet title="Town level" wide extra={<span className="muted">{usd(s.stats.sold, 0)} sold so far, {s.stats.orders} orders</span>}>
      <ol className="levels">{LEVELS.map((v, i) => <li key={i} className={i + 1 < l ? 'done' : i + 1 === l ? 'now' : ''}><span className="lv">{i + 1}</span><div><b>{v.name}</b> <span className="muted">{i ? `${usd(v.at, 0)} sold` : 'the start'}</span><div className="opens">{v.opens.map(o => <span key={o}><Pic src={pics.houses[o]} />{nameOf(o)}</span>)}</div>{decorAt(i + 1).length > 0 && <small>To decorate: {decorAt(i + 1).join(', ')}</small>}</div></li>)}</ol>
    </Sheet>
  )
}

function Decorate({ pics, world }) {
  const s = useGame(), { sel } = useUI(), groups = [...new Set(Object.values(DECOR).map(d => d.g))], [tab, set] = useState(groups[0]), [msg, tell] = useState(null), lv = townLevel(s.stats.sold), d = sel?.what === 'decor' && s.decor.find(x => x.id === sel.id), b = sel?.what === 'building' && s.buildings.find(x => x.id === sel.id)
  const add = k => { const at = world.current?.freeSpot(DECOR[k].r); if (!at) return tell('No free place here. Move the view and try again.'); const id = s.placeDecor(k, at.x, at.z); if (id) { tell(null); setUI({ sel: { what: 'decor', id } }) } }
  return (
    <section className="panel sheet decorate" aria-label="Decorate">
      <header><h2>Decorate</h2><span className="muted">{s.decor.length} of {TUNING.maxDecor}</span><button className="main" onClick={() => setUI({ mode: 'play', sel: null })}>Done</button></header>
      {d ? <div className="row tool"><Pic src={pics.decor[d.kind]} /><b>{DECOR[d.kind].name}</b><button onClick={() => s.editDecor(d.id, { r: (d.r + Math.PI / 4) % (Math.PI * 2) })}>Turn</button><button disabled={s.money < DECOR[d.kind].cost} onClick={() => add(d.kind)}>One more {usd(DECOR[d.kind].cost, 0)}</button><button onClick={() => { s.removeDecor(d.id); setUI({ sel: null }) }}>Remove{d.g ? '' : ` for ${usd(DECOR[d.kind].cost * TUNING.refund)}`}</button></div>
        : <p className="muted">{msg || (b ? (['mine', 'rig'].includes(b.type) ? 'Mines stay where their ore is.' : 'Drag the building to any plot you own. Dropped on another one, they change places.') : 'Tap something to buy it, then drag it where you like. Buildings can be dragged too.')}</p>}
      <Tabs list={groups} at={tab} set={set} />
      <div className="shelf">{Object.entries(DECOR).filter(([, v]) => v.g === tab).map(([k, v]) => <button className="item small" key={k} disabled={lv < v.lv || s.money < v.cost || s.decor.length >= TUNING.maxDecor} onClick={() => add(k)}><Pic src={pics.decor[k]} /><b>{v.name}</b><span className="cost">{lv < v.lv ? `Level ${v.lv}` : usd(v.cost, 0)}</span></button>)}</div>
    </section>
  )
}

function hint(s, u) {
  const has = t => s.buildings.some(b => b.type === t), ready = s.buildings.some(b => b.state === 'ready'), k = s.stock
  if (u.mode === 'place') return null
  if (s.money < 0) return 'Cash is below zero. Sell something to get back above it.'
  if (s.canPrestige()) return s.level ? 'Sales target reached. Prestige now, or keep earning first.' : 'Sales target reached. Prestige empties cash and stock, keeps the whole town, and makes it 5% faster.'
  if (!has('farm')) return 'Press Build, pick a cotton farm, then tap a plot.'
  if (!has('warehouse') && !s.level) return s.money >= 100 ? 'You can afford a weaving house. It turns cotton into cloth, which sells for more.' : ready && !k.cotton ? 'The cotton is ready. Tap the field to harvest it.' : k.cotton ? 'Sell cotton at a good price, or save it for the order. A weaving house costs $100.' : 'Cotton takes 5 seconds to grow.'
  if (!has('factory') && !s.level) return s.money >= 200 ? 'You can afford a sewing factory. It turns cloth into textiles.' : 'Bigger loads pay: a run costs $2 whether you load 1 cotton or 10.'
  const fresh = LEVELS[townLevel(s.stats.sold) - 1].opens.filter(o => (CROPS[o] ? !s.buildings.some(b => b.crop === o) : o === 'land' ? s.land.length < 2 : !has(o)))[0]; if (fresh) return `New in town: ${nameOf(fresh).toLowerCase()}. ${fresh === 'land' ? 'Find it under Build, Land.' : 'Find it under Build.'}`
  const hot = GOODS.filter(g => k[g] >= 3 && s.prices[g] >= RES[g].base * 1.2).sort((a, b) => k[b] * s.prices[b] - k[a] * s.prices[a])[0]; if (hot) return `${RES[hot].name}: ${Math.round((s.prices[hot] / RES[hot].base - 1) * 100)}% above the usual price.`
  return null
}

function Dock() {
  const s = useGame(), u = useUI(), user = useCloud(c => c.user), n = f => s.buildings.filter(f).length, field = n(b => b.state === 'ready' && !SHOPS[b.type]), coll = n(b => b.state === 'ready' && SHOPS[b.type]), load = n(b => b.state === 'idle' && loadFor(s, b) > 0), open = p => setUI({ panel: u.panel === p ? null : p, sel: null, plot: undefined })
  return (
    <nav className="dock" aria-label="Actions">
      <div className="work">{[['field', 'Harvest', field, 1], ['collect', 'Collect', coll, 2], ['load', 'Load', load, 3]].map(([k, t, c, key]) => <button key={k} className="main" disabled={!c} onClick={() => s.actAll(k)} title={`Key ${key}`}>{t}{c ? ` ${c}` : ''}</button>)}</div>
      <div className="menus"><button className="only-small" onClick={() => open('market')}>Market</button><button className="gold" onClick={() => open('build')}>Build</button><button onClick={() => setUI({ mode: 'decorate', panel: null, sel: null })}>Decorate</button><button onClick={() => open('neighbors')}>Neighbors</button><button onClick={() => open('menu')}>{user ? user.name : 'Menu'}</button></div>
    </nav>
  )
}

function Menu({ world }) {
  useUI(u => u.music); const music = musicOn(), [snd, set] = useState(soundOn()), [sure, ask] = useState(false), { stats, reset } = useGame()
  return (
    <Sheet title="Menu">
      <CloudNote />
      <ul><li>Tap a building to harvest, collect or load it. Tap people, animals and things to say hello.</li><li>Keys 1, 2 and 3 harvest, collect and load everywhere. B opens Build, M turns the music on or off.</li><li>Drag to move, scroll or pinch to zoom, right-drag or twist to turn.</li></ul>
      {stats.bestLoop && <p>Fastest prestige: {Math.floor(stats.bestLoop / 60)}m {stats.bestLoop % 60}s.</p>}
      <div className="row"><button onClick={() => { world.current?.view(); setUI({ panel: null }) }}>See the whole town</button><button aria-pressed={music} onClick={() => { setMusic(!music); setUI({ music: !music }) }}>Music {music ? 'on' : 'off'}</button><button aria-pressed={snd} onClick={() => { setSound(!snd); set(!snd) }}>Sounds {snd ? 'on' : 'off'}</button><button className={sure ? 'warn' : ''} onClick={() => { if (sure) { reset(); setUI({ panel: null, sel: null }) } else ask(true) }}>{sure ? 'Erase the whole town?' : 'Start over'}</button></div>
      <details><summary>Credits</summary><p>{NVIDIA_ASSETS.length} models from <a href="https://huggingface.co/datasets/nvidia/simready-assets" target="_blank" rel="noreferrer">NVIDIA SimReady Assets</a>, © NVIDIA, licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. Changed for this game: converted to GLB, simplified, smaller textures and softer colors. NVIDIA does not endorse this game.</p><p>The people are invented. Their looks and movements come from <a href="https://github.com/khalecl/patent2glb" target="_blank" rel="noreferrer">Patent2GLB</a>, redrawn as toys.</p><p className="names">{NVIDIA_ASSETS.join(', ')}</p></details>
    </Sheet>
  )
}

export default function GameUI({ pics, flat, world }) {
  const s = useGame(), u = useUI(), tip = hint(s, u), [cheer, say] = useState(null), lv = townLevel(s.stats.sold), was = useRef(lv)
  useEffect(() => { if (lv > was.current) { say(lv); const t = setTimeout(() => say(null), 6500); was.current = lv; return () => clearTimeout(t) } was.current = lv }, [lv])
  if (u.mode === 'visit') return <div className="hud"><VisitBar pics={pics} /></div>
  if (u.mode === 'decorate') return <div className="hud"><Top /><Decorate pics={pics} world={world} /></div>
  const place = u.mode === 'place' && u.place
  return (
    <div className="hud">
      <Top /><Market pics={pics} /><Side pics={pics} />
      {cheer && <button className="panel levelup" onClick={() => { say(null); setUI({ panel: 'town' }) }}><span className="lv">{cheer}</span><span><b>{LEVELS[cheer - 1].name}!</b>{LEVELS[cheer - 1].opens.length ? `New: ${LEVELS[cheer - 1].opens.map(o => nameOf(o).toLowerCase()).join(', ')}` : 'New things to decorate with'}</span></button>}
      <div className="base">
        {(flat || tip || place) && !u.panel && !(u.sel && !place) && <p className="hint" role="status">{flat ? '3D is not available on this device. The game still plays with the buttons.' : place ? `Tap a plot for the ${nameOf(place.crop || place.type).toLowerCase()}, ${usd(priceNow(s, place.type), 0)}.` : tip}</p>}
        <Card pics={pics} world={world} />
        {u.panel === 'build' && <Build pics={pics} />}{u.panel === 'land' && <Sheet title="More land" wide><div className="shelf"><LandList pics={pics} /></div></Sheet>}{u.panel === 'town' && <Town pics={pics} />}{u.panel === 'menu' && <Menu world={world} />}{u.panel === 'account' && <AccountForm />}{u.panel === 'neighbors' && <Neighbors pics={pics} />}
        {place ? <nav className="dock"><button onClick={() => setUI({ mode: 'play', place: null })}>Done building</button>{flat && <button className="main" onClick={() => { s.build(place.type, undefined, place.crop); setUI({ mode: 'play', place: null }) }}>Build it</button>}</nav> : <Dock />}
      </div>
    </div>
  )
}
