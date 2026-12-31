import { useEffect, useState } from 'react'
import { useUI } from '../store/uiStore.js'
import { useCloud, ONLINE, signUp, signIn, signOut, deleteAccount, neighbors, heartsOf, sendHeart, tidyName } from '../lib/cloud.js'
import { LEVELS, townLevel } from '../data/economy.js'
import { Sheet, usd } from './GameUI.jsx'

const setUI = useUI.setState, ago = t => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 2 ? 'here now' : m < 60 ? `${m} minutes ago` : m < 1440 ? `${Math.round(m / 60)} hours ago` : `${Math.round(m / 1440)} days ago` }
const OFF = 'Accounts and neighbors work on the game\'s own website. On this preview page the town is saved on this device only.'

export function CloudNote() {
  const c = useCloud(), [sure, ask] = useState(false)
  if (!ONLINE) return <p className="note">{OFF}</p>
  if (!c.user) return <div className="note"><p>Your town is saved on this device. With an account it follows you to any device, and neighbors can visit it.</p><button className="main" onClick={() => setUI({ panel: 'account' })}>Make an account or sign in</button></div>
  return <div className="note"><p>Signed in as <b>{c.user.name}</b>. {c.error || (c.saved ? 'Your town is saved online.' : 'Saving your town.')} {c.hearts > 0 && `Neighbors gave it ${c.hearts} heart${c.hearts > 1 ? 's' : ''}.`}</p><div className="row"><button disabled={c.busy} onClick={signOut}>Sign out</button><button disabled={c.busy} className={sure ? 'warn' : ''} onClick={() => (sure ? deleteAccount() : ask(true))}>{sure ? 'Delete account and online town?' : 'Delete account'}</button></div></div>
}

export function AccountForm() {
  const c = useCloud(), [make, setMake] = useState(true), [name, setName] = useState(''), [pw, setPw] = useState('')
  useEffect(() => { if (c.user) setUI({ panel: 'menu' }) }, [c.user])
  if (!ONLINE) return <Sheet title="Account"><p>{OFF}</p></Sheet>
  const ok = tidyName(name).length >= 2 && pw.length >= 6
  return (
    <Sheet title={make ? 'Make an account' : 'Sign in'}>
      <div className="tabs"><button aria-selected={make} onClick={() => setMake(true)}>New account</button><button aria-selected={!make} onClick={() => setMake(false)}>Sign in</button></div>
      <form onSubmit={async e => { e.preventDefault(); if (ok && !c.busy && await (make ? signUp : signIn)(name, pw)) setPw('') }}>
        <label htmlFor="acc-name">Name</label><input id="acc-name" name="username" autoComplete="username" maxLength={20} value={name} onChange={e => setName(e.target.value)} />
        <label htmlFor="acc-pass">Password</label><input id="acc-pass" name="password" type="password" autoComplete={make ? 'new-password' : 'current-password'} value={pw} onChange={e => setPw(e.target.value)} />
        <p className="muted">{make ? 'Neighbors see your name, so a nickname is best. The password needs at least 6 characters. Write it down: it can\'t be reset, because the game doesn\'t ask for an e-mail.' : 'Signing in opens the town saved under this name, in place of the one on this device.'}</p>
        {c.error && <p className="error" role="alert">{c.error}</p>}
        <button className="main" disabled={!ok || c.busy}>{c.busy ? 'One moment' : make ? 'Make my account' : 'Sign in'}</button>
      </form>
    </Sheet>
  )
}

export function Neighbors({ pics }) {
  const user = useCloud(c => c.user), [list, set] = useState(null), [bad, fail] = useState(false), [find, setFind] = useState('')
  useEffect(() => { if (!ONLINE) return; let on = true; neighbors().then(l => on && set(l)).catch(() => on && fail(true)); return () => { on = false } }, [])
  if (!ONLINE) return <Sheet title="Neighbors"><p>{OFF}</p></Sheet>
  const show = list?.filter(n => n.name.toLowerCase().includes(find.toLowerCase()))
  return (
    <Sheet title="Neighbors" wide>
      {!user && <p className="note">You can look around freely. <button className="link" onClick={() => setUI({ panel: 'account' })}>Make an account</button> so neighbors can visit you too.</p>}
      {bad ? <p>The neighbors can't be reached right now.</p> : !list ? <p>Looking down the road.</p> : !list.length ? <p>No neighbors yet. Share the game with a friend, and their town will show up here.</p> : <>
        {list.length > 6 && <input id="find-neighbor" aria-label="Find a neighbor by name" placeholder="Find a name" value={find} onChange={e => setFind(e.target.value)} />}
        <ul className="people">{show.map((n, i) => <li key={n.uid}><img className="pic face" src={pics.faces[(n.name.length * 7 + n.name.charCodeAt(0)) % 12]} alt="" /><div><b>{n.name}</b><span className="muted">{LEVELS[townLevel(n.sold) - 1].name}, prestige {n.level}, {ago(n.at)}</span></div><button className="main" onClick={() => setUI({ visit: n, mode: 'visit', panel: null, sel: null })}>Visit</button></li>)}</ul></>}
    </Sheet>
  )
}

export function VisitBar() {
  const v = useUI(s => s.visit), user = useCloud(c => c.user), [h, set] = useState(null)
  useEffect(() => { let on = true; set(null); heartsOf(v.uid).then(x => on && set(x)).catch(() => {}); return () => { on = false } }, [v.uid])
  return (
    <section className="panel visitbar" aria-label={`Visiting ${v.name}`}>
      <div><h2>{v.name}'s town</h2><span className="muted">{LEVELS[townLevel(v.sold) - 1].name}, {usd(v.sold, 0)} sold, {v.farm.buildings.length} buildings, {v.farm.decor.length} decorations</span></div>
      <button disabled={!user || !h || h.mine} title={user ? '' : 'Sign in to give a heart'} onClick={async () => { if (await sendHeart(v.uid)) set({ n: h.n + 1, mine: true }) }}>{h?.mine ? 'Heart given' : 'Give a heart'}{h?.n ? ` (${h.n})` : ''}</button>
      <button className="main" onClick={() => setUI({ mode: 'play', visit: null, panel: 'neighbors' })}>Go home</button>
    </section>
  )
}
