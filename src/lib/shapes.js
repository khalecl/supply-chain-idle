// Soft toy shapes built by hand: cotton, bales, looms, houses, a truck, animals, plants and the parts of the people.
import * as THREE from 'three'
import { BufferGeometryUtils } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const C = { mint: '#8fd6bd', mintD: '#5fb79a', pink: '#f7b3b4', coral: '#f28b7d', butter: '#ffd976', cream: '#fff4df', lilac: '#b9a5e2', sky: '#a5d8f0', wood: '#dba877', woodL: '#efcfa4', soil: '#a9745a', soilD: '#8f5e48', leaf: '#6fbf73', leafL: '#92d387', white: '#ffffff', plum: '#4d2f4b', grey: '#c9c3d2', blush: '#ff9c9c' }
const paint = (g, color) => {
  g = g.index ? g.toNonIndexed() : g
  const c = new THREE.Color(color).convertSRGBToLinear(), n = g.attributes.position.count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g
}
const turn = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g }
/* box with round edges: everything here is made of these */
export const soft = (w, h, d, x, y, z, c, r = .12, rx = 0, ry = 0, rz = 0, s = 3) => {
  r = Math.min(r, w / 2, h / 2, d / 2); const g = new THREE.BoxGeometry(w, h, d, s * 2 - 1, s * 2 - 1, s * 2 - 1), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), q = new THREE.Vector3(), H = [w / 2, h / 2, d / 2]
  const warp = (t, half) => { const k = (t / half + 1) / 2 * (s * 2 - 1), i = Math.round(k); return i < s ? -half + r * (1 - Math.cos(i / (s - 1) * Math.PI / 2)) * 1 : half - r * (1 - Math.cos((s * 2 - 1 - i) / (s - 1) * Math.PI / 2)) }
  for (let i = 0; i < p.count; i++) { v.set(warp(p.getX(i), H[0]), warp(p.getY(i), H[1]), warp(p.getZ(i), H[2])); q.set(Math.max(-H[0] + r, Math.min(H[0] - r, v.x)), Math.max(-H[1] + r, Math.min(H[1] - r, v.y)), Math.max(-H[2] + r, Math.min(H[2] - r, v.z))); v.sub(q).normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r).add(q); p.setXYZ(i, v.x, v.y, v.z) }
  return paint(turn(g, x, y, z, rx, ry, rz), c)
}
const ball = (r, x, y, z, c, sx = 1, sy = 1, sz = 1, seg = r < .07 ? 8 : r < .2 ? 10 : 13) => { const g = new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * .7))); g.scale(sx, sy, sz); const m = g.attributes.normal; void m; g.computeVertexNormals(); return paint(turn(g, x, y, z), c) }
const pill = (r, len, x, y, z, c, rx = 0, rz = 0, seg = 10) => { const pts = []; for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; pts.push(new THREE.Vector2(Math.sin(a) * r, -len / 2 + r - Math.cos(a) * r)) } for (let i = 5; i >= 0; i--) { const a = i / 5 * Math.PI / 2; pts.push(new THREE.Vector2(Math.sin(a) * r, len / 2 - r + Math.cos(a) * r)) } return paint(turn(new THREE.LatheGeometry(pts, seg), x, y, z, rx, 0, rz), c) }
const cyl = (r1, r2, h, x, y, z, c, seg = 16, rx = 0, rz = 0) => paint(turn(new THREE.CylinderGeometry(r1, r2, h, seg), x, y, z, rx, 0, rz), c)
const ring = (R, r, x, y, z, c, rx = 0, ry = 0, rz = 0, arc = Math.PI * 2, seg = 20) => paint(turn(new THREE.TorusGeometry(R, r, 7, seg, arc), x, y, z, rx, ry, rz), c)
const heart = (s, x, y, z, c, d = .12) => { const h = new THREE.Shape(); h.moveTo(0, -.9); h.bezierCurveTo(-1.5, .1, -.9, 1.1, 0, .45); h.bezierCurveTo(.9, 1.1, 1.5, .1, 0, -.9); const g = new THREE.ExtrudeGeometry(h, { depth: d / s, bevelEnabled: true, bevelSize: .12, bevelThickness: .1, bevelSegments: 2, curveSegments: 8 }); g.scale(s, s, s); return paint(turn(g, x, y, z), c) }
/* a gentle glow on the outline makes things look like soft vinyl */
export const toyRim = (m, extra = '') => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + extra).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float rim = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 3.); totalEmissiveRadiance += rim * .16 * (diffuseColor.rgb + .25);') }; m.customProgramCacheKey = () => 'toy' + extra.length; return m }
const M = toyRim(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: 0, envMapIntensity: .5 }))
const part = list => { list = list.flat(); return { list, parts: [{ geometry: BufferGeometryUtils.mergeBufferGeometries(list), material: M, matrix: new THREE.Matrix4() }] } }
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i))
const eyes = (x, y, z, r, gap, c = C.plum) => [-gap, gap].flatMap(k => [ball(r, x + k, y, z, c, 1, 1.25, .6, 10), ball(r * .36, x + k + r * .3, y + r * .5, z + r * .5, '#ffffff', 1, 1, .6, 7)])
const smile = (x, y, z, R, c = C.plum) => ring(R, R * .2, x, y, z, c, 0, 0, Math.PI, Math.PI, 10)
const cheeks = (x, y, z, r, gap) => [-gap, gap].map(k => ball(r, x + k, y, z, C.blush, 1, .7, .35, 9))
const scallop = (w, n, y, z, a, b, depth = 1.9) => range(n, i => { const s = w / n, x = -w / 2 + s * (i + .5), c = i % 2 ? b : a; return [soft(s * 1.02, .16, depth, x, y, z, c, .07, .34), cyl(s / 2, s / 2, .16, x, y - depth / 2 * .335, z + depth / 2 * .94, c, 14, .34)] }).flat()

const cone = (r, h, x, y, z, c, rx = 0, rz = 0, seg = 12) => paint(turn(new THREE.ConeGeometry(r, h, seg), x, y, z, rx, 0, rz), c)
/* the same tools for toys.js */
export const kit = { part, soft, ball, pill, cyl, ring, heart, eyes, smile, cheeks, cone, paint, turn, range }

export function buildShapes() {
  const S = {}
  /* ---- cotton ---- */
  S.plant = part([pill(.06, .6, 0, .3, 0, '#8a9b57'), ball(.34, 0, .3, 0, C.leaf, 1, .62, 1, 9), ball(.24, .24, .46, .06, C.leafL, 1, .6, 1, 8), ball(.24, -.22, .48, -.08, C.leafL, 1, .6, 1, 8)])
  const fluff = (r, x, y, z) => [ball(r, x, y, z, '#ffffff', 1, 1, 1, 8), ...range(4, i => ball(r * .6, x + Math.cos(i * 1.57 + .8) * r * .62, y + (i % 2 ? .22 : -.12) * r, z + Math.sin(i * 1.57 + .8) * r * .62, '#ffffff', 1, 1, 1, 6))]
  S.bolls = part([...fluff(.25, 0, .84, 0), ...[-.085, .085].map(x => ball(.036, x, .85, .285, C.plum, 1, 1.3, .6, 6)), paint(turn(new THREE.TorusGeometry(.032, .009, 4, 6, Math.PI), 0, .81, .3, 0, 0, Math.PI), C.plum), ...[-.145, .145].map(x => ball(.036, x, .795, .27, C.blush, 1, .7, .4, 6)), ball(.2, .32, .58, .12, '#fff', 1, .9, 1, 7), ball(.19, -.31, .62, .05, '#fff', 1, .9, 1, 7)])
  S.bale = part([soft(.94, .56, .64, 0, .28, 0, '#fffdf8', .2), ring(.3, .035, 0, .28, 0, C.pink, 0, Math.PI / 2, 0).scale(1, .97, 1.12), ball(.075, 0, .6, .07, C.coral, 1, .7, 1.1), ball(.075, 0, .6, -.07, C.coral, 1, .7, 1.1), ball(.045, 0, .6, 0, '#e06f63')])
  S.puff = part([ball(.16, 0, 0, 0, '#ffffff'), ball(.11, .12, .03, 0, '#ffffff'), ball(.1, -.11, .02, .04, '#ffffff')])
  S.heart = part([heart(.2, 0, 0, 0, C.coral, .08)])

  /* ---- houses ---- */
  const picket = (x, z, ry) => [soft(.17, .8, .1, x, .5, z, C.cream, .04, 0, ry, 0, 2), ball(.1, x, .92, z, C.cream, 1, 1, 1, 6)]
  S.shell_farm = part([
    soft(9.1, .3, 8.1, 0, .02, 0, '#c39071', .14), ...range(5, i => soft(7.5, .34, .95, -.5, .2, -2.9 + i * 1.3, C.soil, .17)),
    ...range(9, i => picket(-4.4, -3.85 + i * .95, Math.PI / 2)).flat(), ...range(10, i => picket(-4.4 + i * .97, -3.95, 0)).flat(), ...[.42, .7].flatMap(y => [soft(.07, .1, 7.8, -4.4, y, 0, C.cream, .03), soft(8.9, .1, .07, 0, y, -3.95, C.cream, .03)]),
    pill(.07, 1.1, 3.8, .6, -3, C.wood), soft(1.25, .8, .14, 3.8, 1.25, -3, C.woodL, .12), heart(.24, 3.8, 1.27, -2.9, C.coral, .05),
  ])
  const house = (wall, trim, a, b, base) => [
    soft(9.1, .3, 8.1, 0, .02, 0, base, .14), soft(9.1, 3.6, .4, 0, 1.9, -3.85, wall, .18), soft(.4, 3.6, 3.9, -4.36, 1.9, -2.1, wall, .18), soft(9.2, .5, .48, 0, .4, -3.83, trim, .16), soft(.48, .5, 4, -4.34, .4, -2.1, trim, .16),
    ...scallop(9.6, 9, 3.85, -3.15, a, b), ...[-2.6, 0, 2.6].flatMap(x => [cyl(.52, .52, .1, x, 2.75, -3.62, C.cream, 22, Math.PI / 2), cyl(.42, .42, .12, x, 2.75, -3.6, C.sky, 22, Math.PI / 2), soft(.07, .8, .05, x, 2.75, -3.52, C.cream, .02), soft(.8, .07, .05, x, 2.75, -3.52, C.cream, .02)]),
    ...[-4.1, 4.1].flatMap(x => [cyl(.36, .27, .5, x, .42, 3.4, C.coral, 14), ball(.42, x, .9, 3.4, C.leaf, 1, .85, 1), ball(.12, x + .2, 1.15, 3.6, C.pink), ball(.12, x - .18, 1.1, 3.65, C.butter), ball(.11, x, 1.25, 3.45, '#fff')]),
  ]
  /* a ball of yarn on the weaving house, a spool of thread on the sewing house */
  S.shell_warehouse = part([...house(C.cream, C.mint, C.mint, '#ffffff', '#ead9c0'), ball(1.15, 2.6, 5.35, -3.6, C.sky, 1, 1, 1, 22), ...range(5, i => ring(1.13, .07, 2.6, 5.35, -3.6, '#7fc2e4', .5 + i * .16, .3 + i * .35, 0, Math.PI * 2, 30)), pill(.08, 2.6, 1.9, 6.1, -3.4, C.wood, .2, .75), pill(.08, 2.6, 3.3, 6.1, -3.4, C.wood, .2, -.75), ball(.17, 1.02, 7, -3.22, C.coral), ball(.17, 4.18, 7, -3.22, C.coral), ...eyes(2.6, 5.4, -2.48, .13, .34), smile(2.6, 5.2, -2.44, .13), ...cheeks(2.6, 5.17, -2.5, .13, .56)])
  S.shell_factory = part([...house('#fbd3cf', C.coral, C.coral, C.cream, '#e6d3da'),
    cyl(1.05, 1.05, .3, -2.4, 4.75, -3.6, C.woodL, 24), cyl(.82, .82, 1.5, -2.4, 5.6, -3.6, C.lilac, 24), ...range(6, i => ring(.83, .06, -2.4, 4.98 + i * .25, -3.6, '#a28bd3', Math.PI / 2, 0, 0, Math.PI * 2, 26)), cyl(1.05, 1.05, .3, -2.4, 6.45, -3.6, C.woodL, 24), ...eyes(-2.4, 5.65, -2.78, .12, .3), smile(-2.4, 5.45, -2.74, .12), ...cheeks(-2.4, 5.42, -2.8, .12, .5),
    pill(.6, 5, 3.4, 5, -4.3, C.pink, 0, 0, 18), ring(.62, .14, 3.4, 7.2, -4.3, C.cream, Math.PI / 2), ring(.6, .1, 3.4, 5.9, -4.3, C.cream, Math.PI / 2)])
  S.loom = part([
    ...[[-1, -.6], [1, -.6], [-1, .6], [1, .6]].map(([x, z]) => pill(.1, 1.5, x, .75, z, C.wood)), pill(.1, 2.4, 0, 1.5, 0, C.wood, 0, Math.PI / 2), ...[-.6, .6].map(z => pill(.08, 2.2, 0, .55, z, C.woodL, 0, Math.PI / 2)), ...[-1, 1].map(x => pill(.08, 1.4, x, 1.4, 0, C.wood, Math.PI / 2)),
    cyl(.24, .24, 1.75, 0, .68, -.62, '#fff', 18, 0, Math.PI / 2), ...range(7, i => soft(.25, .05, 1.3, -.78 + i * .26, .92, 0, i % 2 ? '#fff' : C.sky, .02)), ...[-1.1, 1.1].map(x => ball(.14, x, 1.5, 0, C.coral)),
  ])
  S.shuttle = part([pill(.09, .42, 0, 0, 0, C.coral, 0, Math.PI / 2)])
  S.sewing = part([soft(1, .14, .5, 0, .07, 0, C.mintD, .06), soft(.2, .62, .3, .36, .4, 0, C.mint, .1), soft(.92, .24, .3, 0, .66, 0, C.mint, .11), soft(.2, .3, .24, -.36, .5, 0, C.mint, .09), cyl(.03, .03, .2, -.36, .28, 0, C.grey, 8), cyl(.17, .17, .1, .56, .55, 0, C.cream, 16, 0, Math.PI / 2), cyl(.08, .08, .18, 0, .88, 0, C.coral, 12), heart(.07, 0, .67, .15, C.coral, .02)])
  S.basket = part([cyl(.4, .3, .5, 0, .25, 0, C.woodL, 18), ring(.4, .06, 0, .5, 0, C.wood, Math.PI / 2), ring(.36, .035, 0, .3, 0, C.wood, Math.PI / 2), ...fluff(.24, .12, .55, .04), ...fluff(.22, -.16, .55, .08), ...fluff(.2, 0, .6, -.16)])

  /* ---- yard ---- */
  const wheel = (x, z) => [cyl(.52, .52, .4, x, .52, z, '#6b4a66', 20, Math.PI / 2), cyl(.27, .27, .44, x, .52, z, C.cream, 16, Math.PI / 2)]
  S.truck_body = part([soft(6.4, .42, 2.4, -.7, .98, 0, C.mintD, .16), ...[1.15, -1.15].map(z => soft(6.3, .42, .16, -.7, 1.35, z, C.mint, .08)), soft(.18, .9, 2.4, 2.3, 1.55, 0, C.mint, .08),
    soft(2.1, 2.3, 2.4, 3.4, 1.85, 0, C.coral, .5, 0, 0, 0, 4), soft(1.1, .85, 2.46, 3.6, 2.35, 0, C.sky, .3), soft(.3, .9, 1.9, 4.34, 2.35, 0, C.sky, .14), soft(.35, .4, 2.3, 4.35, .9, 0, C.cream, .16), ...[.75, -.75].flatMap(z => [ball(.26, 4.42, 1.5, z, '#fff'), ball(.13, 4.62, 1.52, z, C.plum)]), ring(.24, .045, 4.62, 1.32, 0, C.plum, Math.PI, Math.PI / 2, 0, Math.PI, 14),
    ...[-2.7, -1.4, 3.3].flatMap(x => [...wheel(x, 1.05), ...wheel(x, -1.05)]), heart(.28, -.9, 1.36, 1.24, C.coral, .04)])
  const tree = (a, b) => part([pill(.24, 2, 0, .9, 0, '#a97b5b'), ball(1.35, 0, 2.7, 0, a, 1, .95, 1, 16), ball(.95, .8, 2.3, .35, b, 1, .95, 1, 14), ball(.9, -.72, 3.2, .3, b, 1, .95, 1, 14)])
  S.tree = tree('#7fcb85', '#9adb95'); S.blossom = tree('#ffc4cf', '#ffd9de'); S.poplar = part([pill(.18, 1.2, 0, .5, 0, '#a97b5b'), ball(.95, 0, 2.7, 0, '#8fd49a', 1, 1.95, 1, 16)])
  S.bush = part([ball(.62, 0, .36, 0, '#8fd18a', 1, .8, 1), ball(.45, .52, .28, .12, '#a5dd9a', 1, .8, 1), ball(.09, .1, .8, .25, C.pink), ball(.09, -.25, .62, .4, '#fff'), ball(.08, .5, .6, .3, C.butter)])
  const flower = c => part([cyl(.025, .03, .34, 0, .17, 0, '#74b96c', 4), ...range(5, i => cyl(.085, .06, .05, Math.cos(i * 1.257) * .105, .36, Math.sin(i * 1.257) * .105, c, 6)), cyl(.05, .07, .07, 0, .39, 0, C.butter, 6)])
  S.flower_pink = flower('#ffb0c0'); S.flower_white = flower('#ffffff'); S.flower_lilac = flower('#cdbdf0')
  S.barn = part([soft(7, 3.4, 6, 0, 1.7, 0, C.coral, .5), soft(4.7, .5, 7, -1.9, 4.35, 0, C.cream, .22, 0, 0, .6), soft(4.7, .5, 7, 1.9, 4.35, 0, C.cream, .22, 0, 0, -.6), soft(4.6, 1.9, 5.7, 0, 3.8, 0, C.coral, .4), soft(2.6, 2.6, .3, 0, 1.4, 3, C.cream, .3), soft(2.1, 2.2, .34, 0, 1.25, 3.02, '#d9705f', .25), heart(.5, 0, 4.15, 2.85, C.cream, .1)])
  S.pond = part([cyl(4.4, 4.4, .12, 0, .03, 0, '#e8d6b4', 40), cyl(4, 4, .12, 0, .06, 0, '#9fdcf0', 40), cyl(2.6, 2.6, .12, .3, .07, .2, '#b8e8f7', 36), ...[[2.4, 1.6], [-2.2, -1.4], [-1.5, 2.3]].flatMap(([x, z]) => [cyl(.5, .5, .06, x, .15, z, C.leaf, 16), ball(.16, x, .27, z, C.pink, 1, .8, 1)])])
  S.duck = part([ball(.36, 0, .3, 0, '#ffe28a', .85, .75, 1.15), ball(.25, 0, .72, .26, '#ffe28a'), soft(.17, .07, .17, 0, .69, .52, '#ff9f5a', .03), ...eyes(0, .77, .48, .035, .1), ball(.14, 0, .42, -.4, '#ffe28a', .8, .7, 1), ball(.17, .27, .34, -.05, '#ffd566', .4, .7, 1.2), ball(.17, -.27, .34, -.05, '#ffd566', .4, .7, 1.2)])
  S.sheep = part([ball(.6, 0, .82, 0, '#fffaf2', .9, .85, 1.15), ...range(10, i => ball(.3, Math.cos(i * .63) * .42, .85 + (i % 3) * .14, Math.sin(i * .63) * .6, '#fffaf2', 1, 1, 1, 9)), ...[[-.25, .35], [.25, .35], [-.25, -.35], [.25, -.35]].map(([x, z]) => pill(.09, .5, x, .25, z, '#7a5a70')), ball(.32, 0, 1.12, .78, '#f7d9c8', .95, 1, .8), ball(.22, 0, 1.42, .68, '#fffaf2'), ball(.15, .17, 1.38, .66, '#fffaf2'), ball(.15, -.17, 1.38, .66, '#fffaf2'), ball(.12, .34, 1.17, .7, '#f0c4b0', 1.2, .6, .6), ball(.12, -.34, 1.17, .7, '#f0c4b0', 1.2, .6, .6), ...eyes(0, 1.17, 1.02, .045, .12), smile(0, 1.05, 1.05, .05), ...cheeks(0, 1.06, .99, .055, .2)])
  S.cat = part([ball(.34, 0, .32, 0, '#f9b872', .9, 1, 1), ball(.2, 0, .3, .2, '#fff1dc', .8, 1.1, .7), ball(.3, 0, .8, .1, '#f9b872', 1.1, .92, .95), ...[-.17, .17].map(x => paint(turn(new THREE.ConeGeometry(.11, .2, 8), x, 1.08, .08), '#f9b872')), ...eyes(0, .83, .37, .04, .12), ball(.028, 0, .76, .4, C.coral), ...cheeks(0, .74, .35, .045, .19), pill(.06, .6, .3, .16, -.2, '#f9b872', 1.2, .6), pill(.075, .22, .12, .1, .28, '#fff1dc', 1.57), pill(.075, .22, -.12, .1, .28, '#fff1dc', 1.57)])
  /* ---- things to decorate with ---- */
  const bloom = (x, z, c, h = .3) => [cyl(.02, .025, h, x, h / 2, z, '#74b96c', 4), ...range(5, i => ball(.075, x + Math.cos(i * 1.257) * .09, h + .02, z + Math.sin(i * 1.257) * .09, c, 1, .55, 1, 6)), ball(.06, x, h + .05, z, C.butter, 1, .7, 1, 6)]
  S.patch = part([cyl(.98, 1.02, .08, 0, .04, 0, '#8fd18a', 24), ...range(11, i => { const a = i * 2.4, r = .22 + Math.sqrt(i / 11) * .58; return bloom(Math.cos(a) * r, Math.sin(a) * r, ['#ffb0c0', '#ffffff', '#cdbdf0', '#ffd0a0'][i % 4], .26 + (i % 3) * .08) }).flat()])
  S.mushrooms = part([[0, 0, .5, .4], [.42, .18, .32, .26], [-.3, .32, .26, .22]].flatMap(([x, z, h, r]) => [pill(r * .36, h, x, h / 2, z, C.cream), ball(r, x, h, z, C.coral, 1, .68, 1, 14), ...range(4, i => ball(r * .16, x + Math.cos(i * 1.57 + .5) * r * .62, h + r * .5, z + Math.sin(i * 1.57 + .5) * r * .62, '#fff', 1, .6, 1, 6))]).concat(eyes(0, .3, .15, .03, .06)))
  S.bench = part([soft(1.8, .12, .5, 0, .5, 0, C.woodL, .06), soft(1.8, .34, .1, 0, .88, -.24, C.woodL, .05), heart(.12, 0, .9, -.18, C.coral, .02), ...[-.72, .72].flatMap(x => [soft(.12, .5, .44, x, .25, 0, C.mintD, .05), soft(.1, .5, .1, x, .72, -.24, C.mintD, .04)])])
  S.lamp = part([cyl(.24, .3, .16, 0, .08, 0, C.mintD, 16), pill(.07, 2.5, 0, 1.3, 0, C.mintD), ball(.32, 0, 2.7, 0, '#fff1b8', 1, 1.05, 1, 16), cyl(.13, .3, .16, 0, 3.02, 0, C.mintD, 16), ball(.08, 0, 3.14, 0, C.coral)])
  S.picnic = part([...range(5, i => range(4, k => soft(.6, .05, .6, -1.2 + i * .6, .03, -.9 + k * .6, (i + k) % 2 ? '#fff' : '#ff9f9f', .02, 0, 0, 0, 2))).flat(), soft(.7, .4, .46, -.6, .26, -.3, C.woodL, .12), ring(.24, .035, -.6, .46, -.3, C.wood), cyl(.26, .26, .05, .5, .08, .3, '#fff', 18), ball(.12, .45, .16, .3, C.coral), ball(.1, .6, .15, .36, C.butter), cyl(.09, .07, .22, .9, .16, -.4, C.sky, 12), cyl(.09, .07, .22, .15, .16, .75, C.mint, 12)])
  S.fountain = part([cyl(1.7, 1.8, .5, 0, .25, 0, C.cream, 32), cyl(1.45, 1.45, .06, 0, .5, 0, '#9fdcf0', 32), ring(1.6, .13, 0, .5, 0, '#fff', Math.PI / 2, 0, 0, Math.PI * 2, 32), pill(.2, 1.4, 0, .9, 0, C.cream), cyl(.8, .4, .24, 0, 1.4, 0, C.cream, 24), cyl(.68, .68, .05, 0, 1.53, 0, '#9fdcf0', 24), ball(.24, 0, 1.75, 0, '#c4edf9', 1, 1.3, 1), ...range(8, i => ball(.09, Math.cos(i * .785) * .92, 1.15 - (i % 2) * .3, Math.sin(i * .785) * .92, '#c4edf9')), heart(.2, 0, 2.05, -.05, C.pink, .08)])
  S.arch = part([...[-1.15, 1.15].map(x => pill(.13, 2.2, x, 1.1, 0, C.cream)), ring(1.15, .13, 0, 2.1, 0, C.cream, 0, 0, 0, Math.PI, 24), ...range(13, i => { const a = i / 12 * Math.PI; return ball(.17, Math.cos(a) * 1.18, 2.1 + Math.sin(a) * 1.2, .08, ['#ffb0c0', '#ffffff', '#ff9f9f', C.leafL][i % 4], 1, 1, 1, 9) }), ...[-1.15, 1.15].flatMap(x => range(5, i => ball(.14, x + (i % 2 ? .1 : -.1), .25 + i * .4, .1, [C.leafL, '#ffb0c0', C.leaf][i % 3], 1, 1, 1, 8))), heart(.34, 0, 3.6, -.08, C.coral, .16)])
  S.windmill = part([cyl(.75, 1.25, 3.4, 0, 1.7, 0, C.cream, 20), ball(.86, 0, 3.4, 0, C.coral, 1, .85, 1, 18), soft(.7, 1.1, .2, 0, .55, 1.16, C.wood, .1), cyl(.24, .24, .1, 0, 2.2, .98, C.sky, 16, Math.PI / 2), ball(.2, 0, 3.3, .95, C.butter), ...range(4, i => { const a = i * Math.PI / 2 + .5, x = -Math.sin(a), y = Math.cos(a); return [soft(.1, 1.9, .08, x * .95, 3.3 + y * .95, .98, C.wood, .03, 0, 0, a), soft(.5, 1.35, .06, x * 1.2 + y * .2, 3.3 + y * 1.2 - x * .2, 1, '#fff', .03, 0, 0, a)] }).flat()])
  S.balloon = part([ball(1.5, 0, 4.4, 0, C.coral, 1, 1.12, 1, 24), ...range(6, i => { const a = i * 1.047, g = new THREE.SphereGeometry(1.52, 5, 14, a, .52); g.scale(1, 1.12, 1); return paint(turn(g, 0, 4.4, 0), C.cream) }), ...eyes(0, 4.5, 1.47, .13, .4), smile(0, 4.22, 1.5, .16), ...cheeks(0, 4.18, 1.44, .15, .7), soft(1, .7, 1, 0, 1.5, 0, C.woodL, .2), ring(.5, .07, 0, 1.85, 0, C.wood, Math.PI / 2), ...[[-.4, .4], [.4, .4], [-.4, -.4], [.4, -.4]].map(([x, z]) => cyl(.02, .02, 1.3, x * 1.05, 2.5, z * 1.05, C.plum, 5)), cyl(.03, .03, 1.2, 0, .6, 0, C.wood, 6), cyl(.4, .45, .12, 0, .06, 0, C.mintD, 16)])
  return S
}

/* ---- the parts of the people. Plain white parts take each person's own colour ---- */
export function buildPeopleParts() {
  const W = '#ffffff', S = {}, HR = .25
  const front = (x, y, d = 0) => { const k = Math.max(0, 1 - (x / HR) ** 2 - (y / .235) ** 2); return .235 * Math.sqrt(k) + d }
  S.head = part([ball(HR, 0, 0, 0, W, 1, .94, .94, 24), ball(.05, .245, -.02, 0, W, .6, 1, .8, 9), ball(.05, -.245, -.02, 0, W, .6, 1, .8, 9), ball(.026, 0, -.03, .236, W, 1.1, .8, .8, 8)])
  const blush = [-.15, .15].map(x => ball(.038, x, -.062, front(x, -.062, -.006), C.blush, 1.1, .7, .4, 10))
  S.face = part([...[-.09, .09].flatMap(x => [ball(.036, x, .012, front(x, .012, -.004), '#3b2437', .85, 1.25, .5, 12), ball(.012, x + .011, .032, front(x, .03, .012), '#fff', 1, 1, .6, 7)]), ...blush, ring(.032, .0075, 0, -.072, front(0, -.08, .002), '#7c3f47', 0, 0, Math.PI, Math.PI, 12)])
  S.glad = part([...[-.09, .09].map(x => ring(.032, .0095, x, .002, front(x, .01, .002), '#3b2437', 0, 0, 0, Math.PI, 12)), ...blush, ball(.036, 0, -.088, front(0, -.088, -.006), '#8e3d48', 1.05, .85, .5, 12), ball(.02, 0, -.104, front(0, -.1, .004), '#ff9a9a', 1, .55, .5, 9)])
  const cap = (k, y0 = .02, z = -.028) => { const g = new THREE.SphereGeometry(HR * k, 22, 12, 0, Math.PI * 2, 0, Math.PI * .56); g.scale(1, .97, .98); g.rotateX(-.36); return paint(turn(g, 0, y0, z), W) }
  const fringe = [[-.13, .155, .155, .075], [-.03, .185, .165, .08], [.08, .175, .16, .08], [.16, .13, .135, .065]].map(([x, y, z, r]) => ball(r, x, y, z, W, 1.15, .72, .75, 10))
  S.hair_short = part([cap(1.07), ...fringe])
  S.hair_curly = part([cap(1.04), ...range(26, i => { const a = i * 2.4, t = i / 26, y = .27 - t * .22, r = Math.sqrt(Math.max(.02, 1 - ((y - .02) / .3) ** 2)) * .24, z = Math.sin(a) * r - .03; return ball(.075, Math.cos(a) * r, z > .1 && y < .15 ? .17 : y, z, W, 1, 1, 1, 8) })])
  S.hair_bun = part([cap(1.07), ...fringe, ball(.12, 0, .3, -.08, W, 1, .9, 1, 14), ball(.05, .235, -.02, .05, W, .6, 1.6, .8, 8), ball(.05, -.235, -.02, .05, W, .6, 1.6, .8, 8)])
  S.hair_tails = part([cap(1.07), ...fringe, ...[-1, 1].flatMap(k => [ball(.09, k * .29, .04, -.07, W, 1, 1, 1, 10), ball(.075, k * .33, -.08, -.07, W, .9, 1.3, .9, 10)])])
  S.tails = part([-1, 1].flatMap(k => [ball(.09, k * .29, .0, -.07, W, 1, 1, 1, 10), ball(.075, k * .33, -.12, -.07, W, .9, 1.3, .9, 10)]))
  S.hair_thin = part([...[-1, 1].flatMap(k => [ball(.085, k * .215, .04, -.06, W, .7, 1.1, 1.1, 10), ball(.09, k * .15, .0, -.18, W, 1, 1.1, .8, 10)]), ball(.1, 0, -.01, -.2, W, 1.2, 1, .6, 10)])
  S.beard = part([ball(.15, 0, -.155, .095, W, 1.18, .72, .82, 14), ball(.07, .165, -.08, .1, W, .6, 1.2, .8, 9), ball(.07, -.165, -.08, .1, W, .6, 1.2, .8, 9), ball(.035, .035, -.052, .222, W, 1.3, .6, .7, 8), ball(.035, -.035, -.052, .222, W, 1.3, .6, .7, 8)])
  S.tash = part([ball(.04, .04, -.052, .226, W, 1.3, .6, .7, 9), ball(.04, -.04, -.052, .226, W, 1.3, .6, .7, 9)])
  { const g = new THREE.SphereGeometry(HR * 1.1, 26, 20, Math.PI / 2 + .84, Math.PI * 2 - 1.68); const h = new THREE.SphereGeometry(HR * 1.1, 26, 8, 0, Math.PI * 2, 0, .82); S.hijab = part([paint(turn(g, 0, .004, -.012), W), paint(turn(h, 0, .004, -.012), W), ring(.2, .036, 0, -.005, .165, W, 0, 0, 0, Math.PI * 2, 26), ball(.19, 0, -.24, .02, W, 1, .62, .9, 16), ball(.1, .07, -.29, .1, W, 1, .9, .6, 10)]); S.hijab.parts[0].material = M.clone(); S.hijab.parts[0].material.side = THREE.DoubleSide; toyRim(S.hijab.parts[0].material) }
  S.hat_straw = part([cyl(.43, .45, .03, 0, .17, -.02, '#f6d58c', 28, -.12), cyl(.2, .25, .17, 0, .26, -.035, '#f6d58c', 22, -.12), ring(.245, .022, 0, .195, -.025, C.coral, Math.PI / 2 - .12, 0, 0, Math.PI * 2, 24)])
  { const g = new THREE.SphereGeometry(HR * 1.16, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2); S.hat_hard = part([paint(turn(g, 0, .075, -.01), W), cyl(.3, .305, .03, 0, .08, .02, W, 26), soft(.07, .05, .46, 0, .345, -.01, W, .025)]) }
  { const g = new THREE.SphereGeometry(HR * 1.13, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2); S.hat_cap = part([paint(turn(g, 0, .07, -.02), W), ball(.17, 0, .1, .24, W, 1.05, .16, 1, 14), ball(.035, 0, .345, -.02, W)]) }
  S.hat_chef = part([cyl(.2, .2, .13, 0, .2, -.02, W, 18), ...[[0, .34, 0, .15], [.13, .31, .02, .12], [-.13, .31, .02, .12], [.02, .31, .12, .12], [-.02, .31, -.13, .12]].map(([x, y, z, r]) => ball(r, x, y, z, W, 1, .85, 1, 10))])
  S.torso = part([ball(.15, 0, .02, 0, W, 1.02, .8, .88, 16), ball(.14, 0, .13, 0, W, 1, 1.05, .82, 16)])
  S.apron = part([soft(.19, .15, .04, 0, .15, .108, W, .03, -.12), soft(.23, .13, .04, 0, .02, .128, W, .035), ...[-.075, .075].flatMap(x => [pill(.014, .16, x, .25, .06, W, -.75, 0, 6), ball(.015, x, .205, .124, C.coral, 1, 1, .6, 7)])])
  S.arm = part([pill(.056, .17, 0, -.05, 0, W)]); S.hand = part([ball(.053, 0, 0, 0, W, 1, 1.05, .95, 10)])
  S.leg = part([pill(.066, .19, 0, -.055, 0, W)]); S.shoe = part([ball(.075, 0, -.005, .028, W, .95, .7, 1.35, 12)])
  /* r128 keeps one program per material, so parts with a colour per person need a material of their own */
  const own = toyRim(M.clone()); for (const k in S) if (k !== 'hijab') S[k].parts[0].material = own
  return S
}
