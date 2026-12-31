// The crew. Who they are (names, skin, hair, hijab, beard) and how they move come from Khaled's patent2glb people engine;
// people.json holds twelve invented people and ten recorded movements. Nobody here is a real person.
import * as THREE from 'three'
import DATA from './people.json'
import { buildPeopleParts, C } from './shapes.js'

export const CREW = DATA.crew
const CLIPS = DATA.clips, NB = DATA.bones.length, BI = Object.fromEntries(DATA.bones.map((b, i) => [b, i]))
const lin = c => new THREE.Color(c).convertSRGBToLinear(), rgb = (a, k = 1, add = 0) => new THREE.Color(...a.map(v => Math.min(1, (v * k + add) / 255))).convertSRGBToLinear()
const JOBS = { // what each job wears
  farm: { suit: ['#7db8e8', '#8fd0b0', '#f2a7a0'], shirt: ['#fff2c9', '#ffd0d5', '#d8ecff'], hat: 'hat_straw' },
  warehouse: { suit: ['#6fc3a8', '#86b7e6', '#c3aee8'], shirt: ['#fff6e6', '#ffe0a8', '#fff'], apron: '#fff6e6' },
  factory: { suit: ['#f2968a', '#f4b56a', '#a793dc'], shirt: ['#fff6e6', '#d4f0e4', '#ffe1e4'], hat: 'hat_hard', hatColor: '#ffd55e' },
  chef: { suit: ['#ff9fb4', '#ffb37a', '#86c7ee', '#9ad6a6'], shirt: ['#fff', '#fff6e6', '#ffe9f0'], apron: '#ffffff', hat: 'hat_chef' },
  driver: { suit: ['#5fa9d8', '#ef8f80'], shirt: ['#fff6e6', '#fff6e6'], hat: 'hat_cap', hatColor: '#ffd55e' },
}
export function lookOf(person, job, n = 0) {
  const p = CREW[person % CREW.length], j = JOBS[job], st = p.style, hair = p.hair[0] > 195 ? rgb([238, 232, 226]) : rgb(p.hair, 1.15, 22)
  const looks = { skin: rgb(p.skin, 1.1, 22), hair, suit: lin(j.suit[n % j.suit.length]), shirt: lin(j.shirt[n % j.shirt.length]), shoe: lin('#8a5a52'), parts: [] }
  const st2 = j.hat === 'hat_straw' && /bun|tied/.test(st) && st !== 'tied back' ? 'short' : st
  const tight = j.hat && j.hat !== 'hat_straw' // little hair shows under a helmet or cap
  if (p.hijab) looks.parts.push(['hijab', rgb(p.hijab, 1.35, 45)])
  else if (tight && st !== 'bald') { looks.parts.push(['hair_thin', hair]); if (st === 'tied back') looks.parts.push(['tails', hair]) }
  else if (st !== 'bald') looks.parts.push([{ curly: 'hair_curly', 'curly tied': 'hair_curly', bun: 'hair_bun', 'tied back': 'hair_tails', 'thin on top': 'hair_thin' }[st2] || 'hair_short', hair])
  if (/full|short beard/.test(p.beard)) looks.parts.push(['beard', hair]); if (p.beard === 'moustache') looks.parts.push(['tash', hair])
  if (j.hat) looks.parts.push([j.hat, lin(j.hatColor || '#fff')])
  looks.apron = j.apron && lin(j.apron); looks.name = p.name; return looks
}

/* figure 1 unit tall: hips .27, shoulders .47, head centre .74 */
const HIP = .25, SEG = .11, ARM = .1, V = (x, y, z) => new THREE.Vector3(x, y, z), RQ = [new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 35 * Math.PI / 180), new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -35 * Math.PI / 180)]
const Q = Array.from({ length: NB }, () => new THREE.Quaternion()), tq = new THREE.Quaternion(), ONE = V(1, 1, 1), M4 = new THREE.Matrix4(), P0 = V(0, 0, 0)
export function sample(name, t) { // fills Q with the turn of every joint, gives the height of the hips
  const c = CLIPS[name], f = (t / c.T % 1 + 1) % 1 * c.n, a = Math.floor(f) % c.n, b = (a + 1) % c.n, u = c.n > 1 ? f - Math.floor(f) : 0
  for (let i = 0; i < NB; i++) { const j = (a * NB + i) * 4, k = (b * NB + i) * 4, q = c.q; Q[i].set(q[j], q[j + 1], q[j + 2], q[j + 3]).normalize(); tq.set(q[k], q[k + 1], q[k + 2], q[k + 3]).normalize(); Q[i].slerp(tq, u) }
  return c.y[a] + (c.y[b] - c.y[a]) * u
}
/* calls put(part, matrix, colour) for each part of one person */
export function pose(look, clip, t, root, put, glad) {
  const y = sample(clip, t), chest = Q[BI.chest], hips = Q[BI.hips], legs = []
  let low = 9
  for (const [k, s] of [[1, 'L'], [-1, 'R']]) {
    const h = V(k * .072, 0, 0).applyQuaternion(hips), kn = h.clone().add(V(0, -SEG, 0).applyQuaternion(Q[BI['thigh' + s]])), an = kn.clone().add(V(0, -SEG, 0).applyQuaternion(Q[BI['shin' + s]]))
    low = Math.min(low, an.y); legs.push([h, Q[BI['thigh' + s]], kn, Q[BI['shin' + s]], an, Q[BI['foot' + s]]])
  }
  const base = V(0, clip === 'sit' ? .2 : .045 - low + Math.max(0, y - 1.02) * 1.1, 0)
  const at = (p, pos, q, c, s = ONE) => put(p, M4.compose(P0.copy(pos).add(base), q, s).premultiply(root), c)
  at('torso', V(0, 0, 0), chest, look.suit); if (look.apron) at('apron', V(0, 0, 0), chest, look.apron)
  for (const [h, qt, kn, qs, an, qf] of legs) { at('leg', h, qt, look.suit); at('leg', kn, qs, look.suit); at('shoe', an, qf, look.shoe) }
  const hands = [[1, 'L', 0], [-1, 'R', 1]].map(([k, s, i]) => {
    const sh = V(k * .125, .2, 0).applyQuaternion(chest), qu = Q[BI['upperArm' + s]].clone().multiply(RQ[i]), qf = Q[BI['foreArm' + s]].clone().multiply(RQ[i]), el = sh.clone().add(V(0, -ARM, 0).applyQuaternion(qu)), ha = el.clone().add(V(0, -ARM * 1.05, 0).applyQuaternion(qf))
    at('arm', sh, qu, look.shirt); at('arm', el, qf, look.shirt, V(.92, .8, .92)); at('hand', ha, qf, look.skin); return ha.add(base)
  })
  const hd = V(0, .47, .005).applyQuaternion(chest), qh = Q[BI.head]
  at('head', hd, qh, look.skin); at(glad ? 'glad' : 'face', hd, qh, WHITE); for (const [p, c] of look.parts) at(p, hd, qh, c)
  return hands
}
const WHITE = new THREE.Color(1, 1, 1)

export class Crowd {
  constructor(scene, cap = 40) {
    this.parts = buildPeopleParts(); this.pools = {}; this.n = {}
    for (const [k, a] of Object.entries(this.parts)) { const m = new THREE.InstancedMesh(a.parts[0].geometry, a.parts[0].material, cap * (/arm|leg/.test(k) ? 4 : /hand|shoe/.test(k) ? 2 : 1)); m.castShadow = !/face|glad/.test(k); m.receiveShadow = false; m.frustumCulled = false; m.setColorAt(0, WHITE); m.count = 0; scene.add(m); this.pools[k] = m }
    this.put = (p, m, c) => { const pool = this.pools[p], i = this.n[p]++; pool.setMatrixAt(i, m); pool.setColorAt(i, c) }
    this.root = new THREE.Matrix4(); this.yaw = new THREE.Quaternion()
  }
  begin() { for (const k in this.pools) this.n[k] = 0 }
  /* one person: x, y, z, direction, movement and its time; returns the middle between the hands */
  draw(look, x, y, z, turn, clip, t, glad, size = 2.35, squash = 1) {
    this.root.compose(V(x, y, z), this.yaw.setFromAxisAngle(V(0, 1, 0), turn), V(size / Math.sqrt(squash), size * squash, size / Math.sqrt(squash)))
    const h = pose(look, clip, t, this.root, this.put, glad || (t * .37 + x) % 1 < .025); return h[0].add(h[1]).multiplyScalar(.5).applyMatrix4(this.root)
  }
  end() { for (const k in this.pools) { const m = this.pools[k]; m.count = this.n[k]; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true } }
  /* small round pictures of the crew for the panels */
  portraits(renderer, env, jobs) {
    const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .1, 10), N = 144, rt = new THREE.WebGLRenderTarget(N, N); rt.texture.encoding = THREE.sRGBEncoding
    s.environment = env; s.add(new THREE.HemisphereLight('#fff', '#f3d9e0', .75)); const l = new THREE.DirectionalLight('#fff', .95); l.position.set(1.5, 2, 3); s.add(l); cam.position.set(.35, .82, 2.05); cam.lookAt(0, .73, 0)
    return jobs.map(([person, job, n, bg]) => {
      const g = new THREE.Group(); pose(lookOf(person, job, n), 'ease', .5, new THREE.Matrix4(), (p, m, c) => { const a = this.parts[p].parts[0], mt = a.material.clone(); mt.onBeforeCompile = a.material.onBeforeCompile; mt.customProgramCacheKey = a.material.customProgramCacheKey; mt.color = c; const o = new THREE.Mesh(a.geometry, mt); o.applyMatrix4(m); g.add(o) }, true)
      s.add(g); s.background = lin(bg); renderer.setRenderTarget(rt); renderer.render(s, cam); const b = new Uint8Array(N * N * 4); renderer.readRenderTargetPixels(rt, 0, 0, N, N, b); renderer.setRenderTarget(null); s.remove(g)
      const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), im = x.createImageData(N, N); for (let y = 0; y < N; y++) im.data.set(b.subarray((N - 1 - y) * N * 4, (N - y) * N * 4), y * N * 4); x.putImageData(im, 0, 0); return c.toDataURL('image/png')
    })
  }
}
