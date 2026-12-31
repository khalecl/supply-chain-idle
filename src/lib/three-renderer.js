// The town. A pure view: it reads the store and draws it, and keeps no game state of its own.
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { MODELS } from './manifest.js'
import { buildShapes, toyRim, C } from './shapes.js'
import { buildToys } from './toys.js'
import { Crowd, CREW, lookOf } from './people.js'
import { freePlots, loadFor, openFor, workOf } from '../store/gameStore.js'
import { RES, SHOPS, LAND, DECOR, GOODS } from '../data/economy.js'
import { plotPos, plotAt, districtPos, canPlace, ROADS, YARD, TRUCK, ALL_PLOTS } from '../data/layout.js'

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), P = Math.PI, FRONT = .2 // FRONT: towards the camera
const lin = c => new THREE.Color(c).convertSRGBToLinear()
const mat4 = (x, y, z, ry = 0, s = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), Array.isArray(s) ? V(...s) : V(s, s, s))
const hash = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x) }
const at3 = (p, y = 0) => { const o = plotPos(p); return V(o.x, y, o.z) }

/* how each product lies on a pallet: model, scale, turn, height of one layer */
const GOODIE = Object.fromEntries(GOODS.map(g => [g, [`g_${g}`, .8, 0, .62]])); Object.assign(GOODIE, { cotton: ['bale', .85, 0, .5], cloth: ['towel_check', [3, 4.5, 3.2], 0, .3], textiles: ['fabric_floral', [1.6, 3.4, .85], P / 2, .26], wheat: ['g_wheat', .85, 0, .9], sugarcane: ['g_sugarcane', .75, 0, .9] })
/* the best plots for goods in the yard */
const SPOT = i => V(-16 + (i % 9) * 3.4, .05, i < 9 ? 9.6 : 13)

/* what stands in each kind of building: [model, x, y, z, turn, scale]. IN and OUT become the workshop's own products */
const SHELF = [['rack_long', -2.15, .17, -3.05], ['pallet_boxes', -3.2, .68, -3.05], ['pallet_green', -1.4, .68, -3.05]]
const ROOMS = {
  warehouse: [...SHELF, ['loom', -2.1, .17, 0], ['loom', 1.3, .17, 0], ['pallet_strapped', 3, .17, -2.9], ['basket', -3.6, .17, 1.9, 2, 1.15], ['table', -1.9, .17, 3], ['towel_blue', -2.7, 1.16, 3, .1, 2], ['towel_check', -2, 1.16, 3, -.1, 2], ['towel_cream', -1.2, 1.16, 3, .1, 1.8], ...[0, 1, 2].map(i => ['cloth_roll', 1.6, .33, 2.6 + i * .3, 0, 2]), ['cloth_roll', 1.6, .59, 2.75, 0, 2]],
  factory: [['conveyor_roller', -2.6, .17, .4], ['conveyor_roller', -.6, .17, .4], ['conveyor_roller', 1.4, .17, .4], ['workbench', -1.5, .17, -3, -P / 2], ['workbench', .4, .17, -3, -P / 2], ['sewing', -1.9, .84, -2.9, 0, .9], ['sewing', .1, .84, -2.9, 0, .9], ['pallet_boxes', 3.2, .17, -2.9], ['table', -1.6, .17, 3], ['fabric_floral', -2.2, 1.16, 3, P / 2, .85], ['sewing', -.95, 1.16, 3, 0, .85], ['box', 3.4, .17, .3, .1, 1.2], ['box', 3.4, .65, .3, .3, 1.2], ['pallet_blue', 1.4, .17, 2.9, .05]],
  kitchen: [...SHELF, ['machine', 1.2, .17, -2.2, 0, 1.15], ['conveyor_roller', -1.8, .17, .3], ['conveyor_roller', .2, .17, .3], ['machine', 2.7, .17, .2, 0, .85], ['IN', -3.6, .17, .3], ['IN', -3.4, .17, 1.4, .5, .9], ['table', -1.6, .17, 3], ['OUT', -2.3, 1.16, 3, .1, .62], ['OUT', -1.5, 1.16, 3, -.1, .62], ['OUT', -.8, 1.16, 3, .2, .62]],
  forge: [['machine', -2.4, .17, -2.1, 0, 1.4], ['machine', 1.6, .17, -2.1, 0, 1.4], ['conveyor_roller', -1.5, .17, .6], ['conveyor_roller', .5, .17, .6], ['IN', -3.7, .17, .4], ['IN', -3.5, .17, 1.5, 1], ['pallet', 2.9, .17, 2.8], ['OUT', 2.6, .31, 2.8, .1, .8], ['OUT', 3.3, .31, 2.8, -.2, .8], ['barrel', -3.7, .17, 2.9]],
  lab: [['workbench', -2.6, .17, -3, -P / 2], ['workbench', -.7, .17, -3, -P / 2], ['workbench', 1.2, .17, -3, -P / 2], ['OUT', -2.6, .87, -2.9, 0, .5], ['OUT', 1.2, .87, -2.9, 0, .5], ['machine', 3.2, .17, -2.6, 0, .85], ['conveyor_roller', -1.5, .17, .2], ['conveyor_roller', .5, .17, .2], ['IN', -3.6, .17, .4], ['table', -1.6, .17, 3], ['OUT', -2.2, 1.16, 3, .1, .6], ['OUT', -1, 1.16, 3, -.1, .6]],
}
const ROOM = { warehouse: 'warehouse', factory: 'factory', smelterIron: 'forge', smelterCopper: 'forge', smelterGold: 'forge', toolMaker: 'forge', ethanolPlant: 'forge', electronicsLab: 'lab', jeweler: 'lab' }
const JOB = { warehouse: 'warehouse', factory: 'factory', smelterIron: 'factory', smelterCopper: 'factory', smelterGold: 'factory', toolMaker: 'factory', ethanolPlant: 'factory', electronicsLab: 'warehouse', jeweler: 'warehouse', farm: 'farm', mine: 'factory', rig: 'factory' }
export const jobOf = b => JOB[b.type] || 'chef'
export const staffOf = (b, k = 0) => Math.floor(hash(b.id * 3.7 + k * 5) * CREW.length + k) % CREW.length
const SMOKE = { factory: 0, bakery: 1, ethanolPlant: 1, candyFactory: 1, roaster: 1, jamKitchen: 1, smelterIron: 1, smelterCopper: 1, smelterGold: 1 }
const DSCALE = { bicycle: 1.5, wheelbarrow: 1.5, cat: 1.6, duck: 1.5, tree: 1.2, blossom: 1.2, bunny: 1.5, dog: 1.5, crate_wood: 2.6, pallet_boxes: 1.5, pond: 1, hill: 1, mountain: 1, barn: 1, castle: 1, rainbow: 1, carousel: 1, flower_pink: 1.7, flower_white: 1.7, flower_lilac: 1.7, windmill: 1.2, fountain: 1.05, sheep: 1.15 }
const VOICE = { sheep: 'Baa!', duck: 'Quack!', cat: 'Meow!', dog: 'Woof!', cow: 'Moo!', bunny: 'Hop hop!', campfire: 'Crackle!', fountain: 'Splash!', pond: 'Plop!', balloon: 'Up we go!', carousel: 'Wheee!', bicycle: 'Ring ring!', well: 'Make a wish!', stall: 'Fresh today!', castle: 'Hooray!', rainbow: 'So pretty!', mountain: 'Hello-lo-lo!', rock: 'Hm?', stump: 'Hello there!', haystack: 'Achoo!', windmill: 'Whoosh!', boat: 'Ahoy!', tree: 'Rustle!', poplar: 'Rustle!', blossom: 'Petals!', pine: 'Fresh air!', palm: 'Sway!', willow: 'Swish!', patch: 'Smells nice!', bench: 'Sit a while!', lamp: 'Blink!', tent: 'Shhh!', arch: 'With love!', barn: 'Creak!', tower: 'Drip!', flag: 'Flap!', picnic: 'Yum!', mushrooms: 'Boing!', bridge: 'Clip clop!', signpost: 'This way!', wheelbarrow: 'Squeak!', barrel: 'Bonk!', crate_wood: 'Bonk!', pallet_boxes: 'Careful!', basket: 'So soft!', log: 'Knock knock!' }

/* ---------- model loading ---------- */
const fallback = id => { const [, w, h, d] = MODELS[id], g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); return { parts: [{ geometry: g, material: new THREE.MeshStandardMaterial({ color: lin('#e5c49a') }), matrix: new THREE.Matrix4() }] } } // the game stays playable without a model
// `npm run build:share` packs each model as JSON text, for hosts that will not serve .glb files to public visitors
const PACKED = import.meta.env.MODE === 'share'
async function fetchModel(id) {
  const res = await fetch(`${import.meta.env.BASE_URL}models/${id}.${PACKED ? 'json' : 'glb'}`); if (!res.ok) throw new Error(res.status)
  return PACKED ? Uint8Array.from(atob((await res.json()).glb), c => c.charCodeAt(0)).buffer : res.arrayBuffer()
}
export async function loadAssets(onProgress) {
  const assets = { ...buildShapes() }, toys = buildToys(); for (const k in toys) if (toys[k]) assets[k] = toys[k]
  const ids = Object.keys(MODELS), total = ids.reduce((s, i) => s + MODELS[i][0], 0), loader = new GLTFLoader(); let got = 0, failed = 0
  loader.register(p => { p.textureLoader = new THREE.TextureLoader(p.options.manager); return { name: 'IMG_TEXTURES' } }) // <img> decoding also works where fetch() of blob: links is blocked
  await Promise.all(ids.map(async id => {
    try {
      const bytes = await fetchModel(id), gltf = await new Promise((ok, no) => loader.parse(bytes, '', ok, no)), parts = []
      gltf.scene.updateMatrixWorld(true)
      gltf.scene.traverse(o => {
        if (!o.isMesh) return
        // Turn NVIDIA's realistic finish into soft vinyl: no metal, no fine relief, lighter darks, happier colours
        const m = o.material; m.envMapIntensity = .45; m.normalMap = m.metalnessMap = m.roughnessMap = null; m.metalness = 0; m.roughness = .75
        toyRim(m, 'float lum = dot(diffuseColor.rgb, vec3(.3, .59, .11)); diffuseColor.rgb = clamp(mix(vec3(lum), diffuseColor.rgb, 1.45), 0., 1.); diffuseColor.rgb = diffuseColor.rgb * .84 + vec3(.13, .085, .13) * (1. - lum * .6);')
        if (m.map) m.map.anisotropy = 4; if (m.transparent) { m.depthWrite = false; m.opacity = Math.min(m.opacity, .4) }
        parts.push({ geometry: o.geometry, material: m, matrix: o.matrixWorld.clone() })
      }); assets[id] = { parts }
    } catch { failed++; assets[id] = fallback(id) }
    got += MODELS[id][0]; onProgress?.(got / total)
  })); return { assets, failed }
}

/* ---------- instancing: many copies of one model in one draw call per material ---------- */
const TMP = new THREE.Matrix4(), PV = new THREE.Vector3(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0)
class Pool {
  constructor(scene, asset, cap, cast = true) { Object.assign(this, { scene, asset, cap, cast, n: 0, meshes: [] }); this.make() }
  make() { this.meshes = this.asset.parts.map(p => { const m = new THREE.InstancedMesh(p.geometry, p.material, this.cap); m.castShadow = this.cast && !p.material.transparent; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; this.scene.add(m); return m }) }
  set(i, m) { this.asset.parts.forEach((p, k) => this.meshes[k].setMatrixAt(i, TMP.multiplyMatrices(m, p.matrix))) }
  put(m) { if (this.n < this.cap) this.set(this.n++, m) }
  end() { for (const m of this.meshes) { m.count = this.n; m.instanceMatrix.needsUpdate = true } this.n = 0 }
  dispose() { for (const m of this.meshes) { this.scene.remove(m); m.dispose?.() } }
}

export class World {
  constructor(host, assets, store, ui, { onPick } = {}) {
    Object.assign(this, { host, assets, store, ui, home: store, onPick }); this.small = Math.min(innerWidth, innerHeight) < 600
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    r.outputEncoding = THREE.sRGBEncoding; r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; this.beat = 0
    this.ratio = Math.min(devicePixelRatio || 1, this.small ? 1.5 : 2); r.setPixelRatio(this.ratio); r.domElement.setAttribute('aria-hidden', 'true'); host.append(r.domElement)
    this.tagLayer = document.createElement('div'); this.tagLayer.className = 'tags'; host.append(this.tagLayer)
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(30, 1, 1, 500); this.clock = new THREE.Clock()
    Object.assign(this, { tags: new Map(), floats: [], flights: [], jobs: [], puffList: [], dyn: {}, sets: {}, bounces: new Map(), crew: new Map(), folkAt: [], time: 0, slow: 0, lastGift: -99 })
    this.sky(); this.ground(); this.crowd = new Crowd(this.scene, 34); this.controls(); this.vehicles(); this.editing()
    this.resize = this.resize.bind(this); this.ro = new ResizeObserver(this.resize); this.ro.observe(host); this.resize(); this.show(store)
    this.unUI = ui.subscribe((s, p) => { if (s.mode !== p.mode || s.sel !== p.sel || s.place !== p.place) { this.mark(); this.tagT = 0 } })
    this.frame = this.frame.bind(this); r.setAnimationLoop(this.frame)
  }

  /* pools that are rebuilt when something changes, and pools that are refilled every frame */
  build(set, items) {
    this.sets[set]?.forEach(p => p.dispose()); const by = {}; for (const [id, m] of items) if (this.assets[id]) (by[id] = by[id] || []).push(m)
    this.sets[set] = Object.entries(by).map(([id, list]) => { const p = new Pool(this.scene, this.assets[id], list.length); list.forEach(m => p.put(m)); p.end(); return p })
  }
  live(id, m, cap = 48, cast = true) { const p = this.dyn[id] || (this.dyn[id] = new Pool(this.scene, this.assets[id], cap, cast)); p.put(m) }

  sky() {
    const s = this.scene; s.fog = new THREE.Fog(lin('#ffeae0'), 120, 290)
    s.add(new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color('#ffe9e4') }, b: { value: new THREE.Color('#9fdcf5') } }, vertexShader: 'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float h;uniform vec3 a,b;void main(){gl_FragColor=vec4(mix(a,b,smoothstep(-.02,.45,h)),1.);}' })))
    // Standard materials only: r128 encodes this map itself, and a raw shader would skip that step
    const env = new THREE.Scene(), g = new THREE.SphereGeometry(50, 32, 16), q = g.attributes.position, col = new Float32Array(q.count * 3), lo = new THREE.Color(.52, .47, .46), hi = new THREE.Color(.55, .6, .66)
    for (let i = 0; i < q.count; i++) lo.clone().lerp(hi, THREE.MathUtils.smoothstep(q.getY(i) / 50, -.1, .3)).toArray(col, i * 3)
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); env.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }))); s.environment = new THREE.PMREMGenerator(this.renderer).fromScene(env, .03).texture
    s.add(new THREE.HemisphereLight(lin('#ffffff'), lin('#e9cfe0'), .4))
    const sun = this.sun = new THREE.DirectionalLight(lin('#fff3e0'), .74); sun.castShadow = true; sun.shadow.mapSize.setScalar(this.small ? 1536 : 2560); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; s.add(sun, sun.target)
  }
  ground() {
    const s = this.scene, cv = document.createElement('canvas'); cv.width = cv.height = 512; const x = cv.getContext('2d'); x.fillStyle = '#a9dc98'; x.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 90; i++) { x.fillStyle = ['rgba(142,205,128,.45)', 'rgba(196,236,176,.45)'][i % 2]; x.beginPath(); x.arc(hash(i) * 512, hash(i + .5) * 512, 5 + hash(i * 3) * 20, 0, 7); x.fill() }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(36, 36); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8
    const flat = (w, d, px, y, pz, m) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); o.rotation.x = -P / 2; o.position.set(px, y, pz); o.receiveShadow = true; s.add(o); return o }, std = (color, o = {}) => new THREE.MeshStandardMaterial({ color: lin(color), roughness: 1, envMapIntensity: .4, ...o })
    flat(700, 700, 0, 0, 0, new THREE.MeshStandardMaterial({ map: t, roughness: 1, envMapIntensity: .5 }))
    const road = std('#f0d6b8'), line = std('#ffffff'); ROADS.forEach(([a, b, w, d], i) => flat(w, d, a, .02 + i * .003, b, road)); flat(16, YARD.d, TRUCK.x + 1, .028, TRUCK.z, road); flat(YARD.w, YARD.d, YARD.x, .03, YARD.z, std('#fbe9d2'))
    const dots = new THREE.InstancedMesh(new THREE.CircleGeometry(.26, 14), line, 130); let n = 0; const dot = (a, b) => { const m = new THREE.Matrix4().makeRotationX(-P / 2); m.setPosition(a, .045, b); dots.setMatrixAt(n++, m) }
    for (const z of [4, -22, -46.5]) for (let i = 0; i < 27; i++) if (Math.abs(Math.abs(-54 + i * 4.15) - 17.5) > 2.5) dot(-54 + i * 4.15, z + (i % 2 ? .14 : -.14)); for (const a of [-17.5, 17.5]) for (let i = 0; i < 17; i++) { const z = 1 - i * 4.2; if (![4, -22, -46.5].some(q => Math.abs(z - q) < 2.6)) dot(a + (i % 2 ? .14 : -.14), z) } dots.count = n; dots.receiveShadow = true; dots.frustumCulled = false; s.add(dots)
    const c = document.createElement('canvas'); c.width = 1024; c.height = 228; const k = c.getContext('2d'), rr = (a, q) => { k.beginPath(); k.moveTo(a + q, a); k.arcTo(1024 - a, a, 1024 - a, 228 - a, q); k.arcTo(1024 - a, 228 - a, a, 228 - a, q); k.arcTo(a, 228 - a, a, a, q); k.arcTo(a, a, 1024 - a, a, q); k.closePath() }
    k.fillStyle = '#f9e2c2'; rr(4, 40); k.fill(); k.strokeStyle = '#e59a80'; k.lineWidth = 4; k.setLineDash([18, 11]); rr(11, 34); k.stroke(); const tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 8; flat(35, 7.6, YARD.x, .05, YARD.z, new THREE.MeshStandardMaterial({ map: tx, transparent: true, roughness: 1, envMapIntensity: .4 }))
    // far trees around the town never change
    const far = []; for (let i = 0; i < 170; i++) { const h = hash(i), side = i % 4, a = side === 0 ? -62 - h * 50 : side === 1 ? 62 + h * 50 : -90 + hash(i + .3) * 180, b = side < 2 ? -95 + hash(i + .7) * 135 : side === 2 ? -80 - h * 45 : 40 + h * 22; far.push([['tree', 'poplar', 'blossom', 'pine', 'tree'][Math.floor(hash(i * 3) * 5)], mat4(a, 0, b, h * 6, 1.1 + hash(i * 5) * .8)]) }
    for (let i = 0; i < 6; i++) far.push(['hill', mat4(-100 + i * 42, -.5, -112 - (i % 2) * 14, i, 5 + hash(i) * 3)], ['mountain', mat4(-80 + i * 38, -1, -140 - (i % 3) * 8, 0, 6 + hash(i * 2) * 3)])
    far.push(['crate_plywood', mat4(18.6, 0, 14, .1)], ['basket', mat4(18, 0, 9.2, 0, 1.3)]); this.build('far', far)
    const pc = document.createElement('canvas'); pc.width = 576; pc.height = 512; const q = pc.getContext('2d'); q.fillStyle = 'rgba(255,255,255,.2)'; q.fillRect(14, 14, 548, 484); q.strokeStyle = '#fff'; q.lineWidth = 11; q.setLineDash([34, 22]); q.strokeRect(14, 14, 548, 484); const pm = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(pc), transparent: true, depthWrite: false })
    const pg = new THREE.PlaneGeometry(9, 8); pg.rotateX(-P / 2); this.plots = new THREE.InstancedMesh(pg, pm, ALL_PLOTS.length); this.plots.count = 0; this.plots.frustumCulled = false; s.add(this.plots)
    this.ring = new THREE.Mesh(new THREE.RingGeometry(.88, 1, 44), new THREE.MeshBasicMaterial({ transparent: true, opacity: .95, depthTest: false })); this.ring.rotation.x = -P / 2; this.ring.renderOrder = 5; this.ring.visible = false; s.add(this.ring)
  }

  /* ---------- store -> town ---------- */
  show(store) { // the player's own town, or a neighbor's
    this.unsub?.(); this.store = store; this.crew.clear(); this.flights = []; this.puffList = []; this.jobs = []; this.floats.forEach(f => f.e.remove()); this.floats = []; for (const t of this.tags.values()) t.e.remove(); this.tags.clear()
    this.lifts.forEach((l, i) => { l.path = []; l.job = null; l.cargo = null; l.g.position.copy(l.home) }); this.loadLevel = 0; this.trip = null; this.truck.position.x = TRUCK.x; this.crates.forEach(c => { c.visible = false })
    this.unsub = store.subscribe((s, p) => this.sync(s, p)); this.sync(store.getState(), {}); this.view(true)
  }
  sync(s, p) {
    const plan = s.buildings === p.buildings ? this.plan : s.buildings.map(b => `${b.id}:${b.plot}:${b.crop || b.res || ''}`).join()
    if (plan !== this.plan || !p.buildings) { this.plan = plan; this.crew.clear(); this.furnish(s); this.mark() }
    if (s.land !== p.land || s.found !== p.found) this.wild(s)
    if (s.decor !== p.decor) { this.arrange(s.decor); this.mark() }
    if (s.stock !== p.stock) this.stockUp(s.stock)
    if (s.event && s.event !== p.event) { if (p.event !== undefined) this.play(s.event, s); if (s.event.kind === 'reset' || s.event.kind === 'restore') this.view() }
  }
  furnish(s) {
    const out = []
    for (const b of s.buildings) {
      const o = plotPos(b.plot), put = (id, x, y, z, r, k) => out.push([id, mat4(o.x + x, y, o.z + z, r, k)])
      if (b.type === 'farm') { put('field', 0, 0, 0); put('wheelbarrow', 3.75, .17, 2.3, -.5, 1.5); for (const [x, z, k] of [[3.85, .5, .95], [3.8, -.7, .85]]) { const [id, sc, tr] = GOODIE[b.crop]; put(b.crop === 'cotton' ? 'basket' : id, x, .17, z, tr, b.crop === 'cotton' ? k * 1.15 : Array.isArray(sc) ? sc : k) } put('crate_wood', 3.8, .17, -1.9, .2, 2.4) }
      else if (b.type === 'mine') { put(b.res === 'oil' || b.res === 'gas' ? 'well_oil' : 'mine', 0, 0, 0); if (b.res) { put(`g_${b.res}`, 3.4, .17, 3, .3, 1.1); put(`g_${b.res}`, 2.4, .17, 3.2, 1, .85) } else put('nothing', 2.6, .17, 3, FRONT, 1.5) }
      else if (b.type === 'rig') put('rig', 0, 0, 0, FRONT, 1.6)
      else { put(`h_${b.type}`, 0, 0, 0); const w = SHOPS[b.type]; for (const [id, x, y, z, r, k = 1] of ROOMS[ROOM[b.type] || 'kitchen']) { if (id === 'IN' || id === 'OUT') { const [m, sc, tr] = GOODIE[id === 'IN' ? w.in : w.out]; put(m, x, y, z, (r || 0) + tr, Array.isArray(sc) ? sc.map(v => v * k * .8) : k) } else put(id, x, y, z, r, k) } }
    }
    this.build('houses', out)
  }
  wild(s) { // land that is still for sale, and signs with what was found under a plot
    const out = []; LAND.forEach((_, d) => { if (s.land.includes(d)) return; const o = districtPos(d); out.push(['forsale', mat4(o.x, 0, o.z + 9.2, FRONT, 1.5)]); for (let i = 0; i < 26; i++) { const h = hash(i + d * 40), x = o.x - 14 + hash(i * 3 + d) * 28, z = o.z - 9 + h * 16.5; out.push([['tree', 'pine', 'blossom', 'poplar', 'bush', 'bush', 'rocks'][Math.floor(hash(i * 7 + d) * 7)], mat4(x, 0, z, h * 6, .9 + hash(i * 5 + d) * .5)]) } })
    for (const [p, res] of Object.entries(s.found)) if (!s.buildings.some(b => b.plot === +p)) { const o = plotPos(+p); out.push(['nothing', mat4(o.x - 3.6, 0, o.z + 2.9, FRONT, res === 'none' ? 1.3 : 0)]); if (res !== 'none') out.push([`g_${res}`, mat4(o.x - 3.5, 0, o.z + 2.8, FRONT, 1.2)]) }
    this.build('wild', out)
  }
  arrange(decor) {
    this.sets.decor?.forEach(p => p.dispose()); this.sets.decor = []; this.decorAt = new Map(); const by = {}; for (const d of decor) (by[d.kind] = by[d.kind] || []).push(d)
    for (const [k, list] of Object.entries(by)) { const p = new Pool(this.scene, this.assets[k], list.length); list.forEach((d, i) => { this.decorAt.set(d.id, [p, i, d]); p.put(mat4(d.x, 0, d.z, d.r, DSCALE[k] || 1.25)) }); p.end(); this.sets.decor.push(p) }
  }
  stockUp(stock) { // the yard shows the goods in stock, most valuable first
    const list = Object.keys(stock).sort((a, b) => stock[b] * RES[b].base - stock[a] * RES[a].base).slice(0, 18).sort((a, b) => GOODS.indexOf(a) - GOODS.indexOf(b)), out = []; this.yard = list
    list.forEach((g, i) => { const o = SPOT(i), n = stock[g], c = n <= 1 ? 1 : n <= 4 ? 2 : n <= 10 ? 3 : n <= 25 ? 4 : 5, [id, sc, tr, h] = GOODIE[g]; out.push(['pallet', mat4(o.x, .05, o.z, 0, [1.65, 1.1, 1.75])]); for (let k = 0; k < c; k++) out.push([id, mat4(o.x + (k === 4 ? 0 : k % 2 ? .48 : c === 1 ? 0 : -.48), .2 + (k >> 1) * h, o.z, tr + hash(k + i) * .3 - .15, sc)]) })
    this.build('yard', out)
  }

  /* ---------- camera and clicks ---------- */
  insets() { return this.W > 1000 && this.H > 620 ? { l: 292, r: 80, t: 0, b: 128 } : this.W > 820 ? { l: 0, r: 0, t: 90, b: 100 } : { l: 0, r: 0, t: 190, b: 130 } }
  view(now) {
    const s = this.store.getState(), narrow = this.W < 620, used = s.buildings.map(b => plotPos(b.plot)), xs = [-15.5, 15.5, ...used.flatMap(o => [o.x - 5, o.x + 5])], back = Math.min(-9.5, ...used.map(o => o.z - 5)), left = narrow ? -11 : Math.min(...xs), right = narrow ? 11 : Math.max(...xs), i = this.insets()
    const fw = (this.W - i.l - i.r) / this.W, fh = Math.max(.3, (this.H - i.t - i.b) / this.H), k = 2 * Math.tan(P / 12), d = Math.min(narrow ? 100 : 150, Math.max(narrow ? 0 : 66, (right - left) * 1.02 / fw / (k * this.camera.aspect), ((15 - back) * .64 + 3) / fh / k)), target = V((left + right) / 2, 0, (19 + back) / 2), pos = target.clone().add(V(narrow ? .12 : .2, .8, 1).normalize().multiplyScalar(d))
    if (now) { this.camera.position.copy(pos); this.orbit.target.copy(target); this.orbit.update(); this.goal = null } else this.goal = { pos, target }
  }
  look(x, z, d = 34) { const target = V(x, 0, z), dir = this.camera.position.clone().sub(this.orbit.target).normalize(); this.goal = { target, pos: target.clone().addScaledVector(dir, Math.min(d, this.camera.position.distanceTo(this.orbit.target))) } }
  resize() { const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1; this.W = w; this.H = h; this.camera.aspect = w / h; this.renderer.setSize(w, h); const i = this.insets(); this.camera.setViewOffset(w, h, (i.r - i.l) / 2, (i.b - i.t) / 2, w, h) }
  groundAt(e, y = 0) { const b = this.renderer.domElement.getBoundingClientRect(), r = this.ray || (this.ray = new THREE.Raycaster()); r.setFromCamera({ x: (e.clientX - b.left) / b.width * 2 - 1, y: -(e.clientY - b.top) / b.height * 2 + 1 }, this.camera); return r.ray.intersectPlane(new THREE.Plane(UP, -y), V(0, 0, 0)) }
  near(e, x, y, z, px) { const b = this.renderer.domElement.getBoundingClientRect(), q = PV.set(x, y, z).project(this.camera); if (q.z > 1) return Infinity; const d = Math.hypot((q.x + 1) / 2 * this.W - (e.clientX - b.left), (1 - q.y) / 2 * this.H - (e.clientY - b.top)); return d < px ? d : Infinity }
  size(m) { return m / this.camera.position.distanceTo(this.orbit.target) * this.H / (2 * Math.tan(P / 12)) } // metres -> pixels near the middle
  pick(e) { // what is under the pointer: people first, then goods, things, buildings, land
    const s = this.store.getState(), best = (list, f) => { let r = null, d = Infinity; for (const q of list) { const v = f(q); if (v < d) { d = v; r = q } } return r }
    const man = best(this.folkAt, q => this.near(e, q.x, 1.5, q.z, Math.max(13, this.size(1)))); if (man) return { what: 'person', ...man }
    const i = (this.yard || []).findIndex((_, k) => { const o = SPOT(k); return this.near(e, o.x, .7, o.z, Math.max(15, this.size(1.2))) < Infinity }); if (i >= 0) return { what: 'goods', good: this.yard[i] }
    if (this.near(e, this.truck.position.x, 1.2, TRUCK.z, this.size(3.2)) < Infinity) return { what: 'truck' }
    const lift = this.lifts.find(l => this.near(e, l.g.position.x, 1.2, l.g.position.z, this.size(1.7)) < Infinity); if (lift) return { what: 'lift', x: lift.g.position.x, z: lift.g.position.z }
    const d = best(s.decor, q => this.near(e, q.x, Math.min(1.5, DECOR[q.kind].r * .8), q.z, Math.max(13, this.size(DECOR[q.kind].r * 1.15)))); if (d) return { what: 'decor', id: d.id, kind: d.kind, x: d.x, z: d.z }
    const g = this.groundAt(e, .8); if (!g) return null; const p = plotAt(g.x, g.z)
    if (p !== undefined && s.land.includes(Math.floor(p / 6))) { const b = s.buildings.find(q => q.plot === p); return b ? { what: 'building', id: b.id } : { what: 'plot', plot: p } }
    const land = LAND.findIndex((_, k) => { const o = districtPos(k); return !s.land.includes(k) && Math.abs(g.x - o.x) < 15 && Math.abs(g.z - o.z) < 10.5 }); return land > 0 ? { what: 'land', d: land } : null
  }
  controls() {
    const c = this.orbit = new OrbitControls(this.camera, this.renderer.domElement), el = this.renderer.domElement
    Object.assign(c, { enableDamping: true, dampingFactor: .08, minPolarAngle: .4, maxPolarAngle: 1.25, minDistance: 13, maxDistance: 150, screenSpacePanning: false, zoomSpeed: .8 }); c.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }; c.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE }
    let down = null, moveT = 0
    el.addEventListener('pointerdown', e => { down = e.button ? null : [e.clientX, e.clientY]; this.goal = null }); el.addEventListener('wheel', () => { this.goal = null }, { passive: true })
    el.addEventListener('pointerup', e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 7 && this.ui.getState().mode !== 'decorate') { const q = this.pick(e); if (q) { this.react(q); this.onPick?.(q) } else this.onPick?.(null) } down = null })
    el.addEventListener('pointermove', e => { if (down || e.pointerType !== 'mouse' || performance.now() - moveT < 60) return; moveT = performance.now(); const q = this.pick(e); el.style.cursor = q && q.what !== 'plot' ? 'pointer' : this.ui.getState().mode === 'place' && q ? 'pointer' : 'grab' })
  }
  say(at, text, cls = 'say') { this.float(at, text, cls, 2.4) }
  react(q) { // everything answers when it is touched
    const s = this.store.getState(), at = V(q.x, 2.6, q.z)
    if (q.what === 'person') { const a = this.crew.get(q.key); if (a) a.hop = 1.5; this.puff(V(q.x, 2.6, q.z), 4, .8, true); const b = s.buildings.find(k => k.id === q.b), o = b && workOf(b), name = CREW[q.n].name, thing = o?.out && RES[o.out].name.toLowerCase(); this.say(V(q.x, 4.1, q.z), !b ? `Hi, I'm ${name}!` : b.state === 'ready' ? `The ${thing || 'survey'} ${thing && /s$/.test(thing) ? 'are' : 'is'} ready!` : b.state === 'idle' ? `Bring me some ${RES[SHOPS[b.type].in].name.toLowerCase()}, please!` : b.state === 'empty' ? 'Nothing here but dirt.' : [`Hi, I'm ${name}!`, `Making ${thing || 'holes'}!`, 'What a lovely day!', 'I love this town!'][Math.floor(hash(this.time) * 4)]) }
    if (q.what === 'truck') { this.say(at.set(this.truck.position.x + 2, 4, TRUCK.z), 'Beep beep!'); this.bounceTruck = .6 }
    if (q.what === 'lift') { this.say(at, 'Honk!'); this.puff(at, 3, .6) }
    if (q.what === 'goods') { const i = this.yard.indexOf(q.good), o = SPOT(i); this.puff(V(o.x, 1.2, o.z), 4, .7) }
    if (q.what === 'decor') { this.bounces.set(q.id, 0); const v = VOICE[q.kind]; if (v) this.say(at, v); this.puff(V(q.x, 1.6, q.z), 5, 1, true); if (this.store === this.home && this.time - this.lastGift > 60 && hash(this.time * 3.3) < .35) { this.lastGift = this.time; s.gift(1 + Math.floor(hash(this.time) * 3), q.x, q.z) } }
    if (q.what === 'land') { const o = districtPos(q.d); this.puff(V(o.x, 2.4, o.z + 9), 6, 1.2) }
    if (q.what === 'building') { const b = s.buildings.find(k => k.id === q.id), o = b && at3(b.plot, 2); if (o) this.puff(o, 3, 1.4) }
  }

  /* ---------- decorating and placing ---------- */
  mark() {
    const { mode, sel, place } = this.ui.getState(), s = this.store.getState(), show = mode === 'place' || (mode === 'decorate' && (this.drag?.what === 'building')) ? freePlots(s) : mode === 'play' ? freePlots(s) : []
    if (mode === 'place' && this.placing !== place && show.length && !show.some(p => { const o = plotPos(p), q = PV.set(o.x, 0, o.z).project(this.camera); return Math.abs(q.x) < .7 && Math.abs(q.y) < .6 })) { const o = plotPos(show[0]); this.look(o.x, o.z) }
    this.placing = place
    show.forEach((p, i) => { const o = plotPos(p); this.plots.setMatrixAt(i, mat4(o.x, .06, o.z)) }); this.plots.count = show.length; this.plots.instanceMatrix.needsUpdate = true
    const d = sel && mode !== 'visit' && (sel.what === 'decor' ? s.decor : s.buildings).find(q => q.id === sel.id); this.ring.visible = !!d; if (!d) return
    const o = this.drag?.at || (sel.what === 'decor' ? d : plotPos(d.plot)); this.ring.position.set(o.x, .13, o.z); this.ring.scale.setScalar(sel.what === 'decor' ? DECOR[d.kind].r * 1.35 + .25 : 5.9); this.ring.material.color.set(this.drag && !this.drag.ok ? '#d4574f' : '#ffffff')
  }
  freeSpot(r) { // the free place nearest to the middle of the screen
    const b = this.renderer.domElement.getBoundingClientRect(), i = this.insets(), s = this.store.getState(), c = this.groundAt({ clientX: b.left + i.l + (this.W - i.l - i.r) / 2, clientY: b.top + i.t + (this.H - i.t - i.b) * .55 }) || V(0, 0, 22)
    for (let k = 0; k < 1500; k++) { const a = k * 2.4, q = Math.sqrt(k) * .9, x = c.x + Math.cos(a) * q, z = c.z + Math.sin(a) * q; if (canPlace(x, z, r, s) && s.decor.every(d => Math.hypot(d.x - x, d.z - z) > (DECOR[d.kind].r + r) * .95)) return { x, z } } return null
  }
  editing() {
    const el = this.renderer.domElement, on = () => this.ui.getState().mode === 'decorate' && this.store === this.home
    this.host.addEventListener('pointerdown', e => {
      if (!on() || e.target !== el || !e.isPrimary || e.button) return
      const s = this.store.getState(), g = this.groundAt(e, .3); if (!g) return; let best = null, bd = Infinity
      for (const d of s.decor) { const q = this.near(e, d.x, Math.min(1.4, DECOR[d.kind].r * .7), d.z, Math.max(18, this.size(DECOR[d.kind].r * 1.2))); if (q < bd) { bd = q; best = d } }
      const p = plotAt(g.x, g.z), h = !best && s.buildings.find(b => b.plot === p); if (!best && !h) { this.ui.setState({ sel: null }); return }
      const what = best ? 'decor' : 'building', o = best || plotPos(h.plot); this.orbit.enabled = false; this.goal = null
      this.drag = { what, id: (best || h).id, kind: best?.kind, dx: o.x - g.x, dz: o.z - g.z, at: { x: o.x, z: o.z }, from: { x: o.x, z: o.z }, ok: true, start: [e.clientX, e.clientY], moved: false }; try { el.setPointerCapture(e.pointerId) } catch { /* not needed everywhere */ }
      this.ui.setState({ sel: { what, id: this.drag.id } }); this.mark()
    }, true)
    el.addEventListener('pointermove', e => {
      const d = this.drag; if (!d || !e.isPrimary || (!d.moved && Math.hypot(e.clientX - d.start[0], e.clientY - d.start[1]) < 5)) return
      const g = this.groundAt(e, .3); if (!g) return; d.moved = true; d.at = { x: g.x + d.dx, z: g.z + d.dz }; const s = this.store.getState()
      if (d.what === 'decor') { d.ok = canPlace(d.at.x, d.at.z, DECOR[d.kind].r, s); s.editDecor(d.id, { x: d.at.x, z: d.at.z }) } else { d.plot = plotAt(d.at.x, d.at.z, .8); d.ok = d.plot !== undefined && s.land.includes(Math.floor(d.plot / 6)) } this.mark()
    })
    const drop = () => { const d = this.drag; if (!d) return; this.drag = null; const s = this.store.getState(); if (d.moved && d.what === 'decor') s.editDecor(d.id, d.ok ? { x: Math.round(d.at.x * 100) / 100, z: Math.round(d.at.z * 100) / 100 } : d.from); if (d.moved && d.what === 'building' && d.ok) s.move(d.id, d.plot); setTimeout(() => { this.orbit.enabled = true }, 0); this.mark() }
    el.addEventListener('pointerup', drop); el.addEventListener('pointercancel', drop)
  }

  /* ---------- forklifts and truck ---------- */
  vehicles() {
    const group = id => { const g = new THREE.Group(); for (const p of this.assets[id].parts) { const m = new THREE.Mesh(p.geometry, p.material); m.applyMatrix4(p.matrix); m.castShadow = true; g.add(m) } return g }
    this.lifts = [['forklift', -4.5], ['forklift_blue', 5.5]].map(([id, x]) => { const g = group(id); g.scale.set(1.38, 1.26, 1.08); g.position.set(x, 0, 5.4); g.rotation.y = P / 2; this.scene.add(g); return { g, home: V(x, 0, 5.4), path: [], job: null, cargo: null } })
    this.truck = group('truck_body'); this.truck.position.set(TRUCK.x, 0, TRUCK.z); this.scene.add(this.truck); this.crates = [-2.2, -.9, .4, 1.7].map((x, i) => { const k = group(['pallet_strapped', 'pallet_boxes', 'pallet_strapped', 'pallet_boxes_low'][i]); k.position.set(x - .7, 1.2, 0); k.scale.setScalar(1.25); k.visible = false; this.truck.add(k); return k }); this.loadLevel = 0; this.trip = null
  }
  pallet(good) { const i = (this.yard || []).indexOf(good); return i >= 0 ? SPOT(i) : V(-1, 0, 9.6) }
  assign(job) { // a load is driven from the yard to its workshop
    const free = this.lifts.filter(l => !l.job); if (!free.length) { if (this.jobs.length < 3) this.jobs.push(job); else this.toss(job.good, job.from, job.to, Math.min(4, job.n)); return }
    const l = free.sort((a, b) => a.g.position.distanceTo(job.from) - b.g.position.distanceTo(job.from))[0], f = job.from, t = job.to, go = (x, z, on) => ({ p: V(x, 0, z), on }), path = [go(f.x - 2, 5.2), go(f.x, 6.6, () => { l.cargo = job.good }), go(f.x + 2, 4.6)], drop = () => { l.cargo = null; this.puff(V(t.x, 1, t.z + 2), 4) }; l.job = job
    if (t.z > -7) path.push(go(t.x + 1, 3.6), go(t.x, 1.4, drop), go(t.x + 2, 4)); else { const lane = Math.abs(t.x) < 17 ? (t.x < 0 ? -17.5 : 17.5) : Math.sign(t.x) * 17.5, side = Math.sign(t.x - lane) * 1.6; path.push(go(lane, 4), go(lane, t.z + 1), go(lane + side, t.z, drop), go(lane, t.z + 2), go(lane, 4)) }
    path.push(go(l.home.x, l.home.z, () => { l.job = null; const n = this.jobs.shift(); if (n) this.assign(n) })); l.path = path
  }
  drive(l, dt) {
    const n = l.path[0]; if (!n) return; const p = l.g.position, dx = n.p.x - p.x, dz = n.p.z - p.z, d = Math.hypot(dx, dz), da0 = Math.atan2(dx, dz) - l.g.rotation.y, da = Math.atan2(Math.sin(da0), Math.cos(da0)); l.g.rotation.y += Math.max(-7 * dt, Math.min(7 * dt, da))
    const step = (13 + this.jobs.length * 4) * dt * (Math.abs(da) > 1 ? .45 : 1); if (d <= step + .15) { p.x = n.p.x; p.z = n.p.z; l.path.shift(); n.on?.() } else { p.x += dx / d * step; p.z += dz / d * step }
  }

  /* ---------- feedback ---------- */
  toss(good, from, to, n = 1) { if (this.flights.length < 60) for (let i = 0; i < n; i++) this.flights.push({ good, a: V(from.x + hash(i + this.time) - .5, 1, from.z + hash(i * 3 + this.time) - .5), b: V(to.x + hash(i + 9) - .5, 1, to.z + hash(i + 5) * .8 - .4), t: -i * .08, d: .7 + Math.min(1, Math.hypot(from.x - to.x, from.z - to.z) * .013) }) }
  puff(at, n = 6, spread = 1, love = false) { for (let i = 0; i < n && this.puffList.length < 80; i++) { const h = hash(this.time * 9 + i); this.puffList.push({ p: at.clone(), v: V((h - .5) * 3 * spread, 1.4 + hash(h) * 2, (hash(h * 7) - .5) * 3 * spread), t: 0, d: .8 + h * .5, s: 1 + h, heart: love && i % 2 === 0 }) } }
  float(at, text, cls = '', life = 1.5) { if (this.floats.length > 12) return; const e = document.createElement('span'); e.className = `float ${cls}`; e.textContent = text; this.tagLayer.append(e); this.floats.push({ e, at: at.clone(), t: 0, life, up: cls === 'say' ? 8 : 42 }) }
  cheer(id) { for (const k of [`${id}a`, `${id}b`]) { const a = this.crew.get(k); if (a) a.hop = 1.5 } }
  play(ev, s) {
    const b = s.buildings.find(q => q.id === ev.id), o = b && at3(b.plot), many = this.time - (this.lastEv || 0) < .05; this.lastEv = this.time
    if (ev.kind === 'decor') this.puff(V(ev.x, .8, ev.z), 8, 1.4, true)
    if (ev.kind === 'gift') this.float(V(ev.x, 3.4, ev.z), `Found $${ev.n}!`, 'cash')
    if (['build', 'move', 'swap'].includes(ev.kind) && o) { this.puff(o.clone().add(V(0, .6, 2)), 14, 3, true); this.cheer(b.id); if (ev.empty) this.say(o.clone().add(V(0, 4, 0)), 'Nothing here. Try surveying first.'); else if (ev.res) this.say(o.clone().add(V(0, 4, 0)), `Found ${RES[ev.res].name.toLowerCase()}!`) }
    if (ev.kind === 'land') { const q = districtPos(ev.d); for (let i = 0; i < 4; i++) this.puff(V(q.x - 9 + i * 6, 1, q.z), 7, 3, true); this.look(q.x, q.z, 60) }
    if (ev.kind === 'survey') { const q = at3(ev.plot, 3.4); this.puff(q, 8, 2); this.say(q, ev.res ? `${RES[ev.res].name} down there!` : 'Nothing under this plot.') }
    if (ev.kind === 'collect') { this.toss(ev.good, o, this.pallet(ev.good), Math.min(many ? 1 : 4, Math.ceil(ev.n))); this.puff(o.clone().add(V(-.5, 1.6, 1.5)), many ? 3 : 8, 2, true); this.float(o.clone().add(V(0, 3.4, 0)), `+${ev.n} ${RES[ev.good].name.toLowerCase()}`); this.cheer(b.id) }
    if (ev.kind === 'load') this.assign({ good: ev.good, n: ev.n, from: this.pallet(ev.good), to: o })
    if (ev.kind === 'sell' || ev.kind === 'deliver') {
      const from = this.pallet(ev.good), away = this.trip; if (!away) this.toss(ev.good, from, V(TRUCK.x - 1, 0, TRUCK.z), Math.min(6, Math.ceil(ev.n))); this.float(from.clone().add(V(0, 2.6, 0)), `+$${ev.got.toFixed(2)}`, 'cash')
      if (!away) { this.loadLevel += ev.kind === 'deliver' ? 4 : ev.got / 15; this.crates.forEach((c, i) => { c.visible = i < this.loadLevel }); if (this.loadLevel >= 4) this.trip = { t: -1.1 } }
      if (ev.up) for (const q of s.buildings.slice(0, 14)) { this.puff(at3(q.plot, 3), 4, 3, true); this.cheer(q.id) }
    }
    if (ev.kind === 'prestige') { for (const q of s.buildings) { this.puff(at3(q.plot, 2), 4, 3, true); this.cheer(q.id) } this.float(V(0, 5, 2), 'The whole town works 5% faster', 'cash') }
  }

  /* ---------- people ---------- */
  folk(s, dt) {
    const C0 = this.crowd; C0.begin(); this.folkAt = []; const cam = this.camera.position, seen = []
    for (const b of s.buildings) { const o = plotPos(b.plot), q = PV.set(o.x, 1, o.z + 2).project(this.camera); if (Math.abs(q.x) < 1.15 && Math.abs(q.y) < 1.2 && q.z < 1) seen.push([Math.hypot(o.x - cam.x, o.z - cam.z), b, o]) } seen.sort((a, b) => a[0] - b[0]); let left = 30
    const who = (key, n, job, i, x, z) => { let a = this.crew.get(key); if (!a) this.crew.set(key, a = { n, look: lookOf(n, job, i), x, z, tx: x, turn: FRONT, clip: 'ease', t: hash(i * 7 + n) * 10, wait: 1 + hash(i + n) * 3, hop: 0 }); return a }
    const step = (key, a, want, face, happy, b) => { if (a.hop > 0) { a.hop -= dt; a.clip = 'jump'; a.t = 2.35 - a.hop; happy = true } else { if (a.clip !== want) { a.clip = want; a.t = want === 'jump' ? .8 : 0 } a.t += dt } const d = Math.atan2(Math.sin(face - a.turn), Math.cos(face - a.turn)); a.turn += d * Math.min(1, dt * 9); left--; this.folkAt.push({ key, n: a.n, b, x: a.x, z: a.z }); return C0.draw(a.look, a.x, .17, a.z, a.turn, a.clip, a.t, happy, 2.9) }
    for (const [, b, o] of seen) {
      if (left < 2) break; const ready = b.state === 'ready', on = b.state === 'working', job = jobOf(b), k = `${b.id}a`, i = b.id
      if (!SHOPS[b.type]) {
        const a = who(k, staffOf(b), job, i, o.x + (b.type === 'farm' ? 0 : -2.6), o.z + 3.4); let clip = 'ease', face = FRONT
        if (ready) clip = 'wave'; else if (b.type === 'farm' && (a.wait -= dt) < 0) { const d = a.tx - a.x; if (Math.abs(d) > .1) { a.x += Math.sign(d) * Math.min(Math.abs(d), 1.9 * dt); clip = 'walk'; face = Math.sign(d) * P / 2 } else { a.wait = 1.2 + hash(this.time) * 2.5; a.tx = o.x - 3.3 + hash(this.time * 3 + b.id) * 6 } } else if (on && b.type !== 'farm') { clip = 'valve'; face = FRONT + .7 }
        step(k, a, clip, face, ready, b.id)
      } else {
        const w = b.type === 'warehouse', a = who(k, staffOf(b), job, i, o.x + (w ? -.4 : -2.6), o.z + (w ? 1.5 : 1.75)); step(k, a, ready ? 'wave' : on ? 'valve' : 'ease', ready || !on ? FRONT : FRONT + (w ? .9 : .5), ready, b.id)
        const c = who(`${b.id}b`, staffOf(b, 1), job, i + 1, o.x + (w ? 3.3 : 2.2), o.z + (w ? 1.6 : 1.9)), h = step(`${b.id}b`, c, ready ? 'clap' : on ? 'lift' : 'ease', ready || !on ? FRONT : FRONT - .5, ready, b.id); if (on && c.clip === 'lift') { const [id, sc, tr] = GOODIE[SHOPS[b.type].in]; this.live(id, mat4(h.x, h.y - .35, h.z, c.turn + tr, Array.isArray(sc) ? sc.map(v => v * .7) : .65)) }
      }
    }
    this.lifts.forEach((l, i) => { l.g.updateMatrixWorld(); const a = who(`lift${i}`, [3, 7][i], 'driver', i, 0, 0), p = V(0, .62, -.2).applyMatrix4(l.g.matrixWorld); C0.draw(a.look, p.x, p.y, p.z, l.g.rotation.y, 'sit', 0, !!l.job, 1.8); if (l.cargo) { const c = V(0, .16, 1.75).applyMatrix4(l.g.matrixWorld), [id, sc, tr, h] = GOODIE[l.cargo]; this.live('pallet', mat4(c.x, c.y, c.z, l.g.rotation.y, 1.35)); for (let k = 0; k < 3; k++) { const q = V(k === 2 ? 0 : k ? .32 : -.32, .28 + (k === 2 ? h : 0), 1.75).applyMatrix4(l.g.matrixWorld); this.live(id, mat4(q.x, q.y, q.z, l.g.rotation.y + tr, sc)) } } })
    { const a = who('loader', 9, 'driver', 0, 20.4, 14.6); step('loader', a, this.trip ? 'wave' : this.flights.length ? 'clap' : 'ease', FRONT, !!this.trip || this.flights.length > 0) } C0.end()
  }
  faces(list) { try { return this.crowd.portraits(this.renderer, this.scene.environment, list) } catch { return [] } }
  thumbs(ids) { // little pictures for the menus
    try {
      const N = 112, s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, .1, 200), rt = new THREE.WebGLRenderTarget(N, N), out = {}; rt.texture.encoding = THREE.sRGBEncoding; s.environment = this.scene.environment; s.background = lin('#fff1e4'); s.add(new THREE.HemisphereLight('#fff', '#f3d9e0', .45)); const l = new THREE.DirectionalLight('#fff', .75); l.position.set(3, 6, 5); s.add(l)
      for (const [key, id] of ids) {
        const g = new THREE.Group(), add = (k, m) => { for (const p of this.assets[k].parts) { const o = new THREE.Mesh(p.geometry, p.material); o.applyMatrix4(m); o.applyMatrix4(p.matrix.clone().premultiply(m).multiply(m.clone().invert())); g.add(o) } }; for (const k of [].concat(id)) add(k, new THREE.Matrix4()); s.add(g)
        const b = new THREE.Box3().setFromObject(g), c = b.getCenter(V(0, 0, 0)), z = b.getSize(V(0, 0, 0)).length(); cam.position.copy(c).add(V(.45, .5, 1).normalize().multiplyScalar(z * 2.05)); cam.lookAt(c); this.renderer.setRenderTarget(rt); this.renderer.render(s, cam); const d = new Uint8Array(N * N * 4); this.renderer.readRenderTargetPixels(rt, 0, 0, N, N, d); this.renderer.setRenderTarget(null); s.remove(g)
        const cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'), im = x.createImageData(N, N); for (let y = 0; y < N; y++) im.data.set(d.subarray((N - 1 - y) * N * 4, (N - y) * N * 4), y * N * 4); x.putImageData(im, 0, 0); out[key] = cv.toDataURL()
      } rt.dispose(); return out
    } catch { return {} }
  }

  /* ---------- tags over the buildings ---------- */
  updateTags(s) {
    const live = new Set(), mode = this.ui.getState().mode, far = this.camera.position.distanceTo(this.orbit.target) > 118
    const tag = (key, at, state, text, frac, label, q) => { live.add(key); let t = this.tags.get(key); if (!t) { const e = document.createElement('button'); e.type = 'button'; e.innerHTML = '<i></i><span></span>'; t = { e, i: e.firstChild, s: e.lastChild }; this.tags.set(key, t); this.tagLayer.append(e) } t.at = at; const k = `${state}|${text}`; if (t.k !== k) { t.k = k; t.e.className = `tag ${state}${text || state === 'busy' ? '' : ' dot'}`; t.s.textContent = text; t.e.setAttribute('aria-label', label); t.e.onclick = q ? () => this.onPick?.(q) : null; t.e.tabIndex = q ? 0 : -1 } if (frac !== null) t.i.style.setProperty('--p', `${Math.round(frac * 100)}%`) }
    if (mode === 'play') for (const b of s.buildings) {
      const at = at3(b.plot, SHOPS[b.type] ? 4.4 : 2.8), q = { what: 'building', id: b.id }, w = workOf(b), o = w?.out && RES[w.out].name; if (!SHOPS[b.type]) at.z -= 1
      if (b.state === 'ready') tag(b.id, at, 'ready', far ? '' : b.type === 'rig' ? 'Look' : o, 1, `Collect ${o || 'survey'}`, q)
      else if (b.state === 'idle') { const g = SHOPS[b.type].in, can = loadFor(s, b) > 0; tag(b.id, at, can ? 'idle' : 'wait', far ? '' : can ? `Load ${RES[g].name.toLowerCase()}` : `Needs ${RES[g].name.toLowerCase()}`, 0, `${SHOPS[b.type].name}: ${can ? 'load' : 'needs'} ${RES[g].name}`, can ? q : null) }
      else if (b.state === 'working') tag(b.id, at, 'busy', '', b.t / w.time, 'Working', null)
    }
    if (mode === 'play' && openFor(s, 'land')) LAND.forEach((c, d) => { if (s.land.includes(d)) return; const o = districtPos(d); if (s.money >= c) tag(`land${d}`, V(o.x, 4.4, o.z + 9), 'buy', far ? `$${c}` : `New land $${c}`, null, `Buy land for $${c}`, { what: 'land', d }) })
    for (const [k, t] of this.tags) if (!live.has(k)) { t.e.remove(); this.tags.delete(k) }
  }
  project(at, e, dy = 0) { const q = PV.copy(at).project(this.camera), off = q.z > 1 || Math.abs(q.x) > 1.05 || Math.abs(q.y) > 1.05; e.style.visibility = off ? 'hidden' : ''; if (!off) e.style.transform = `translate(${((q.x + 1) / 2 * this.W).toFixed(1)}px,${((1 - q.y) / 2 * this.H - dy).toFixed(1)}px) translate(-50%,-50%)` }

  frame() {
    const raw = this.clock.getDelta(), dt = Math.min(raw, .1), s = this.store.getState(); this.time += dt
    this.slow = raw > .034 ? this.slow + 1 : Math.max(0, this.slow - 2) // on slow devices: lower resolution first, then still shadows
    if (this.slow > 50) { this.slow = 0; if (this.ratio > 1) { this.ratio = Math.max(1, this.ratio - .5); this.renderer.setPixelRatio(this.ratio) } else if (!this.lite) { this.lite = true; this.renderer.shadowMap.enabled = false; this.sun.castShadow = false; this.scene.traverse(o => { if (o.material) o.material.needsUpdate = true }) } }
    if (this.goal) { const k = 1 - Math.exp(-3 * dt); this.camera.position.lerp(this.goal.pos, k); this.orbit.target.lerp(this.goal.target, k); if (this.camera.position.distanceTo(this.goal.pos) < .1) this.goal = null }
    const T = this.orbit.target, ox = Math.max(-55, Math.min(55, T.x)) - T.x, oz = Math.max(-76, Math.min(32, T.z)) - T.z; if (ox || oz) { T.x += ox; T.z += oz; this.camera.position.x += ox; this.camera.position.z += oz } T.y = 0; this.orbit.update()
    const reach = Math.round(Math.max(26, Math.min(80, this.camera.position.distanceTo(T) * .72)) / 6) * 6, sx = Math.round(T.x / 4) * 4, sz = Math.round((T.z - reach * .12) / 4) * 4
    if (this.sunAt !== `${sx},${sz},${reach}`) { this.sunAt = `${sx},${sz},${reach}`; this.sun.target.position.set(sx, 0, sz); this.sun.position.set(sx + 28, 48, sz + 32); const c = this.sun.shadow.camera; c.left = c.bottom = -reach; c.right = c.top = reach; c.near = 1; c.far = 62 + reach * 2; c.updateProjectionMatrix() }

    this.renderer.shadowMap.needsUpdate = this.beat++ % (this.small ? 3 : 2) === 0 // shadows are redrawn less often than the picture
    for (const b of s.buildings) {
      const o = plotPos(b.plot); if (b.type === 'farm') {
        const q = PV.set(o.x, 0, o.z).project(this.camera); if (Math.abs(q.x) > 1.25 || Math.abs(q.y) > 1.35) continue
        const f = Math.min(1, b.t / workOf(b).time), g = .5 + .6 * Math.min(1, f * 1.5), pop = b.state === 'ready' ? 1.12 + Math.sin(this.time * 5 + b.id) * .07 : Math.max(0, (f - .5) * 2), cot = b.crop === 'cotton', ids = cot ? ['plant', 'bolls'] : [`c_${b.crop}`, `f_${b.crop}`]
        for (let i = 0; i < 20; i++) { const h = hash(i + b.id * 50), m = mat4(o.x - 3.6 + (i % 5) * 1.52 + (h - .5) * .2, .34, o.z - 2.75 + Math.floor(i / 5) * 1.55, FRONT + (h - .5) * .7 + Math.sin(this.time * 1.6 + i) * .06, g * (1.02 + h * .2)); this.live(ids[0], m, 720); if (pop > .02) this.live(ids[1], m.clone().multiply(mat4(0, .3 * (1 - pop), 0, 0, Math.min(1.15, pop))), 720, false) }
      }
      const on = b.state === 'working'; if (b.type === 'warehouse') for (const x of [-2.1, 1.3]) this.live('shuttle', mat4(o.x + x + (on ? Math.sin(this.time * 7 + x) * .75 : -.6), 1.23, o.z + .2), 110)
      if (b.type === 'mine' && on && b.res && !['oil', 'gas'].includes(b.res)) this.live('minecart', mat4(o.x - .6, .14, o.z + .4 + (Math.sin(this.time * 1.4 + b.id) + 1) * 1.3, 0, 1)); else if (b.type === 'mine' && b.res && !['oil', 'gas'].includes(b.res)) this.live('minecart', mat4(o.x - .6, .14, o.z + 3, 0, 1))
      if (SHOPS[b.type] && b.type !== 'warehouse' && on) { const w = SHOPS[b.type], lab = ROOM[b.type]; for (let i = 0; i < 4; i++) { const u = (i / 4 + this.time * .14) % 1, [id, sc, tr] = GOODIE[u < .5 ? w.in : w.out], z = lab === 'forge' ? .6 : lab === 'lab' ? .2 : lab ? .4 : .3, L = b.type === 'factory' ? 5.8 : 3.9; this.live(id, mat4(o.x + (b.type === 'factory' ? -3.4 : -2.4) + u * L, .97, o.z + z, tr, Array.isArray(sc) ? sc.map(v => v * .55) : sc * .62)) } }
      if (on && b.type in SMOKE && Math.random() < dt * 3 && this.puffList.length < 60) this.puffList.push({ p: V(o.x - 3, 6.8, o.z - 4), v: V(.5, 1.3, 0), t: 0, d: 2.6, s: 1.6 + Math.random() * 1.2, rise: true, heart: Math.random() < .35 })
    }
    this.folk(s, dt); for (const l of this.lifts) this.drive(l, dt)
    if (this.trip) { const t = this.trip.t += dt, k = Math.max(0, t); this.truck.position.x = TRUCK.x + (t < 2.4 ? k * k * 7 : t < 5 ? Math.max(0, (5 - t) ** 2 * 6) : 0); if (t >= 2.4 && this.loadLevel) { this.loadLevel = 0; this.crates.forEach(c => { c.visible = false }) } if (t >= 5) this.trip = null }
    if (this.bounceTruck > 0) { this.bounceTruck -= dt; this.truck.position.y = Math.max(0, Math.sin(this.bounceTruck * 21) * .25 * this.bounceTruck) }
    for (const [id, t0] of this.bounces) { const e = this.decorAt.get(id), t = t0 + dt; if (!e || t > .7) { this.bounces.delete(id); if (e) { const [p, i, d] = e; p.set(i, mat4(d.x, 0, d.z, d.r, DSCALE[d.kind] || 1.25)); p.meshes.forEach(m => { m.instanceMatrix.needsUpdate = true }) } continue } this.bounces.set(id, t); const [p, i, d] = e, k = DSCALE[d.kind] || 1.25, w = Math.sin(t / .7 * P * 3) * (1 - t / .7) * .22; p.set(i, mat4(d.x, Math.max(0, Math.sin(t / .7 * P)) * .5, d.z, d.r + w, [k * (1 - w), k * (1 + w), k * (1 - w)])); p.meshes.forEach(m => { m.instanceMatrix.needsUpdate = true }) }
    this.flights = this.flights.filter(f => { f.t += dt / f.d; if (f.t >= 1) return false; if (f.t > 0) { const k = f.t, y = Math.sin(k * P) * (3 + f.a.distanceTo(f.b) * .1), [id, sc, tr] = GOODIE[f.good]; this.live(id, mat4(f.a.x + (f.b.x - f.a.x) * k, 1 + y, f.a.z + (f.b.z - f.a.z) * k, k * 5 + tr, sc)) } return true })
    this.puffList = this.puffList.filter(q => { q.t += dt; if (q.t > q.d) return false; q.p.addScaledVector(q.v, dt); if (!q.rise) q.v.y -= 4 * dt; const k = q.t / q.d, z = q.s * (q.rise ? .5 + k * 1.2 : 1) * Math.min(1, (1 - k) * 2.5); this.live(q.heart ? 'heart' : 'puff', mat4(q.p.x, q.p.y, q.p.z, q.heart ? FRONT + Math.sin(q.t * 5) * .3 : k, z), 90, false); return true })
    for (const k in this.dyn) this.dyn[k].end()
    if ((this.tagT = (this.tagT || 0) - dt) <= 0) { this.tagT = .1; this.updateTags(s) } for (const t of this.tags.values()) this.project(t.at, t.e)
    this.floats = this.floats.filter(f => { f.t += dt; if (f.t > f.life) { f.e.remove(); return false } this.project(f.at, f.e, f.t * f.up); f.e.style.opacity = Math.min(1, (f.life - f.t) * 2.5); return true })
    this.renderer.render(this.scene, this.camera); this.frames = (this.frames || 0) + 1
  }
  dispose() { this.renderer.setAnimationLoop(null); this.unsub(); this.unUI(); this.ro.disconnect(); this.orbit.dispose(); this.renderer.dispose(); this.host.replaceChildren() }
}
