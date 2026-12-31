// Accounts, saved farms and visits. Passwords go only to Firebase Authentication: the game never stores or logs one.
import { create } from 'zustand'
import { useGame, snapshot, saveGame, localSaveTime, clean } from '../store/gameStore.js'
import { FIREBASE, ROOT } from './firebase-config.js'

/* Claude's preview page may not talk to other servers, so accounts are off in the "share" build */
export const ONLINE = import.meta.env.MODE !== 'share'
export const useCloud = create(() => ({ user: null, ready: !ONLINE, busy: false, error: null, saved: null, hearts: 0 }))
const set = useCloud.setState
let F, auth, db, lastJson = '', lastAt = 0, timer
const DEVICE = Math.random().toString(36).slice(2, 12), OWNER = 'sci-owner'
const keep = (k, v) => { try { v === undefined ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch { /* storage blocked */ } }, kept = k => { try { return localStorage.getItem(k) } catch { return null } }

async function connect() {
  if (F) return F
  const [app, a, d] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/database')])
  const x = app.initializeApp(FIREBASE); auth = a.getAuth(x)
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('emu')) { a.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); db = d.getDatabase(x, 'http://127.0.0.1:9000?ns=test-7f3ce-default-rtdb') } else db = d.getDatabase(x)
  return (F = { ...a, ...d })
}
const at = path => F.ref(db, `${ROOT}/${path}`)

export const tidyName = n => String(n).normalize('NFKC').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 20)
/* Firebase signs people in by e-mail, so a name becomes a private made-up address that never receives mail */
async function address(name) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(tidyName(name).toLowerCase())); return `p${[...new Uint8Array(b)].slice(0, 20).map(v => v.toString(16).padStart(2, '0')).join('')}@players.supply-chain-idle.invalid` }
const SAY = {
  'auth/email-already-in-use': 'That name is taken. Choose another, or sign in if it is yours.', 'auth/invalid-credential': 'That name and password don\'t match.', 'auth/user-not-found': 'That name and password don\'t match.', 'auth/wrong-password': 'That name and password don\'t match.',
  'auth/weak-password': 'Use at least 6 characters for the password.', 'auth/too-many-requests': 'Too many tries. Wait a few minutes, then try again.', 'auth/network-request-failed': 'No connection. Check the internet and try again.', 'auth/requires-recent-login': 'Sign out, sign in again, then delete the account.',
  'auth/operation-not-allowed': 'Accounts are not switched on yet for this game.', 'auth/configuration-not-found': 'Accounts are not switched on yet for this game.', PERMISSION_DENIED: 'The game may not save here yet. Your farm is still saved on this device.',
}
const tell = e => SAY[e?.code] || (/permission/i.test(e?.message || '') ? SAY.PERMISSION_DENIED : 'Something went wrong. Please try again.')
async function run(job) { set({ busy: true, error: null }); try { await connect(); await job(); set({ busy: false }); return true } catch (e) { set({ busy: false, error: tell(e) }); return false } }

/* the part of a farm that visitors see */
const publicFarm = s => JSON.stringify({ v: 3, b: s.buildings.map(b => [b.type, b.plot, b.crop || 0, b.batch]), d: s.decor.map(d => [d.kind, d.x, d.z, Math.round(d.r * 100) / 100]), k: s.stock, a: s.land, s: s.seed, f: Object.keys(s.found) })
export function readFarm(json) { // another player's farm is untrusted: clean() lets only known, sensible values through
  let o; try { o = JSON.parse(json) || {} } catch { o = {} }
  let id = 1; const arr = v => (Array.isArray(v) ? v : [])
  return clean({ money: 0, land: o.a, seed: o.s, found: Object.fromEntries(arr(o.f).map(p => [p, 1])), buildings: arr(o.b).map(b => ({ id: id++, type: b?.[0], plot: b?.[1], crop: b?.[2], batch: b?.[3], state: 'working', t: 0 })), decor: arr(o.d).map(d => ({ id: id++, kind: d?.[0], x: d?.[1], z: d?.[2], r: d?.[3] })), stock: o.k })
}
export async function saveCloud(force) {
  const u = useCloud.getState().user; if (!u || !F) return
  const s = snapshot(), json = JSON.stringify({ ...s, at: 0 }); if (!force && json === lastJson) return
  try {
    await F.set(at(`saves/${u.uid}`), { json: JSON.stringify(s), at: F.serverTimestamp(), device: DEVICE }); lastJson = json; lastAt = Date.now()
    await F.set(at(`farms/${u.uid}`), { name: u.name, level: s.level, sold: Math.round(s.stats.sold), at: F.serverTimestamp(), json: publicFarm(s) }); set({ saved: Date.now(), error: null })
  } catch (e) { set({ error: tell(e) }) }
}
async function follow(u) { // after sign-in: load the farm of this account
  const snap = await F.get(at(`saves/${u.uid}`)), v = snap.val(), mine = kept(OWNER) === u.uid
  if (v?.json && (!mine || v.at > localSaveTime() + 2000)) { if (!mine) keep('sci-guest-backup', JSON.stringify(snapshot())); useGame.getState().restore(JSON.parse(v.json)); saveGame() }
  keep(OWNER, u.uid); await saveCloud(true)
  clearInterval(timer); timer = setInterval(saveCloud, 15000)
  F.get(at(`hearts/${u.uid}`)).then(h => set({ hearts: h.size })).catch(() => {})
}
export async function startCloud() { // stay signed in between visits; people who never signed in load nothing extra
  if (!ONLINE) return
  if (!kept(OWNER)) return set({ ready: true })
  try {
    await connect(); await auth.authStateReady(); const u = auth.currentUser
    if (u) { const user = { uid: u.uid, name: u.displayName }; set({ user }); await follow(user) }
  } catch (e) { set({ error: tell(e) }) } set({ ready: true })
}
export const signUp = (name, pw) => run(async () => {
  const c = await F.createUserWithEmailAndPassword(auth, await address(name), pw), n = tidyName(name)
  await F.updateProfile(c.user, { displayName: n }); await c.user.getIdToken(true); const user = { uid: c.user.uid, name: n }; keep(OWNER, user.uid); set({ user }); await follow(user)
})
export const signIn = (name, pw) => run(async () => { const c = await F.signInWithEmailAndPassword(auth, await address(name), pw), user = { uid: c.user.uid, name: c.user.displayName || tidyName(name) }; set({ user }); await follow(user) })
export const signOut = () => run(async () => { await saveCloud(true); clearInterval(timer); await F.signOut(auth); keep(OWNER); set({ user: null, saved: null, hearts: 0 }) })
export const deleteAccount = () => run(async () => { const u = auth.currentUser; clearInterval(timer); await F.remove(at(`farms/${u.uid}`)); await F.remove(at(`saves/${u.uid}`)); await F.deleteUser(u); keep(OWNER); set({ user: null, saved: null, hearts: 0 }) })
export async function neighbors() { // the 40 farms that were active last
  await connect(); const s = await F.get(F.query(at('farms'), F.orderByChild('at'), F.limitToLast(40))), out = [], me = useCloud.getState().user?.uid
  s.forEach(c => { const v = c.val(); if (c.key !== me && typeof v?.json === 'string') out.push({ uid: c.key, name: tidyName(v.name) || 'A farmer', level: Math.max(0, v.level | 0), sold: Number(v.sold) || 0, at: Number(v.at) || 0, farm: readFarm(v.json) }) })
  return out.reverse()
}
export async function heartsOf(uid) { await connect(); const h = await F.get(at(`hearts/${uid}`)), me = useCloud.getState().user?.uid; return { n: h.size, mine: !!me && h.child(me).exists() } }
export async function sendHeart(uid) { const me = useCloud.getState().user; if (!me) return false; try { await F.set(at(`hearts/${uid}/${me.uid}`), true); return true } catch (e) { set({ error: tell(e) }); return false } }
/* leaving the page saves; coming back loads a newer farm that was played on another device */
if (ONLINE && typeof document !== 'undefined') document.addEventListener('visibilitychange', async () => {
  const u = useCloud.getState().user; if (!u) return
  if (document.hidden) return saveCloud(true)
  try { const v = (await F.get(at(`saves/${u.uid}`))).val(); if (v && v.device !== DEVICE && v.at > lastAt + 1000) { useGame.getState().restore(JSON.parse(v.json)); saveGame() } } catch { /* offline: keep playing */ }
})
