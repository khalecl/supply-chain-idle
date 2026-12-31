import { useEffect, useRef, useState } from 'react'
import { createStore } from 'zustand/vanilla'
import { useGame, saveGame, createGame, costOf, freePlots } from '../store/gameStore.js'
import { useUI } from '../store/uiStore.js'
import { startCloud } from '../lib/cloud.js'
import { loadAssets, World } from '../lib/three-renderer.js'
import { RES, SHOPS, CROPS, DECOR } from '../data/economy.js'
import { CREW } from '../lib/people.js'
import { playSound } from '../lib/sound.js'
import { initMusic, musicOn, setMusic } from '../lib/music.js'
import GameUI from './GameUI.jsx'

const ui = useUI.getState, setUI = useUI.setState, FACES = CREW.map((_, i) => [i, i % 3 === 0 ? 'farm' : i % 3 === 1 ? 'chef' : 'driver', i, ['#ffe9b8', '#e2d8f7', '#cdebfa', '#d9f2c9'][i % 4]])
const GOOD_PIC = { cotton: 'bale', cloth: 'towel_check', textiles: 'fabric_floral' }
/* one tap on anything in town */
export function pick(q) {
  const g = useGame.getState(), u = ui()
  if (u.mode === 'visit') return
  if (u.mode === 'place') { if (q?.what === 'plot') { g.build(u.place.type, q.plot, u.place.crop); const s = useGame.getState(); if (s.money < costOf(u.place.type) || !freePlots(s).length || u.place.type === 'rig') setUI({ mode: 'play', place: null }) } return }
  if (!q) return setUI({ sel: null, panel: null })
  if (q.what === 'person' && q.b) q = { what: 'building', id: q.b }
  if (q.what === 'building') { const b = g.buildings.find(x => x.id === q.id); if (g.act(q.id)) setUI({ panel: null }); else if (b) setUI({ sel: { what: 'building', id: q.id }, panel: null }) }
  if (q.what === 'goods') setUI({ panel: 'market', good: q.good, sel: null })
  if (q.what === 'plot') setUI({ panel: 'build', plot: q.plot, sel: null })
  if (q.what === 'land') setUI({ panel: 'land', landPick: q.d, sel: null })
}
let assetsOnce // models load a single time, before the world is built and before the clock starts
export default function Game3D() {
  const host = useRef(null), world = useRef(null), [progress, setProgress] = useState(0), [phase, setPhase] = useState('loading'), [pics, setPics] = useState({ faces: [], goods: {}, houses: {}, decor: {} }), visit = useUI(s => s.visit), mode = useUI(s => s.mode)

  useEffect(() => {
    let dead = false, timer, saver, last
    const begin = p => { last = performance.now(); setPhase(p); timer = setInterval(() => { const now = performance.now(); useGame.getState().tick(Math.min(30, (now - last) / 1000)); last = now }, 100); saver = setInterval(saveGame, 3000); startCloud() }
    assetsOnce = assetsOnce || loadAssets(p => window.__progress?.(p)); window.__progress = setProgress
    Promise.all([assetsOnce, Promise.race([document.fonts?.ready, new Promise(ok => setTimeout(ok, 2500))])]).then(([{ assets, failed }]) => {
      if (dead) return; if (failed) console.warn(`${failed} models could not be loaded; plain blocks are shown instead`)
      try {
        const w = world.current = new World(host.current, assets, useGame, useUI, { onPick: pick }); if (import.meta.env.DEV) window.__world = w
        setPics({ faces: w.faces(FACES), goods: w.thumbs(Object.keys(RES).map(g => [g, GOOD_PIC[g] || `g_${g}`])), houses: w.thumbs([...Object.keys(SHOPS).map(k => [k, `h_${k}`]), ...Object.keys(CROPS).map(c => [c, c === 'cotton' ? ['plant', 'bolls'] : [`c_${c}`, `f_${c}`]]), ['mine', 'mine'], ['rig', 'rig'], ['land', 'forsale']]), decor: {} }); begin('play')
      } catch (e) { console.error(e); begin('flat') }
    })
    const unsub = useGame.subscribe((s, p) => { if (s.event && s.event !== p.event) playSound(s.event.up ? 'prestige' : s.event.kind) })
    const key = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,textarea,dialog')) return
      if (e.key === 'm') { setMusic(!musicOn()); setUI({ music: musicOn() }) }
      if (e.key === 'Escape') setUI({ mode: ui().mode === 'visit' ? 'visit' : 'play', place: null, sel: null, panel: null }); if (ui().mode !== 'play') return
      const what = { 1: 'field', 2: 'collect', 3: 'load' }[e.key]; if (what) useGame.getState().actAll(what); if (e.key === 'b') setUI({ panel: 'build', plot: undefined })
    }
    const hush = initMusic(); addEventListener('keydown', key); addEventListener('pagehide', saveGame); document.addEventListener('visibilitychange', saveGame); if (import.meta.env.DEV) { window.__game = useGame; window.__ui = useUI }
    return () => { dead = true; hush(); clearInterval(timer); clearInterval(saver); unsub(); removeEventListener('keydown', key); removeEventListener('pagehide', saveGame); document.removeEventListener('visibilitychange', saveGame); world.current?.dispose(); world.current = null }
  }, [])

  // Decoration pictures are made the first time they are needed
  useEffect(() => { const w = world.current; if (mode === 'decorate' && w && !Object.keys(pics.decor).length) setPics(p => ({ ...p, decor: w.thumbs(Object.keys(DECOR).map(k => [k, k])) })) }, [mode, pics.decor])
  // A neighbor's town plays as a little loop of its own; nothing in it can be changed
  useEffect(() => {
    const w = world.current; if (!visit || !w) return
    const st = createStore(createGame(visit.farm)), t = setInterval(() => { st.getState().tick(.1); const s = st.getState(); if (s.buildings.some(b => b.state === 'ready') && Math.random() < .02) st.setState({ buildings: s.buildings.map(b => (b.state === 'ready' && b.type !== 'rig' ? { ...b, t: 0, state: 'working' } : b)) }) }, 100)
    st.setState({ orderIn: 1e9 }); w.show(st); return () => { clearInterval(t); w.show(useGame) }
  }, [visit])

  return (
    <main>
      <div ref={host} className="world" />
      {phase === 'loading' ? <div className="loading"><h1>Supply Chain Idle</h1><p>Waking up the town</p><div className="bar" role="progressbar" aria-label="Loading" aria-valuenow={Math.round(progress * 100)}><i style={{ width: `${progress * 100}%` }} /></div></div>
        : <GameUI pics={pics} flat={phase === 'flat'} world={world} />}
    </main>
  )
}
