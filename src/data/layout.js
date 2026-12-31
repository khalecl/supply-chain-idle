// Where things are, in metres. Nine districts of 3 x 2 plots with roads between them; the yard and the meadow lie in front.
import { LAND, PLOTS, DECOR } from './economy.js'
export const districtPos = d => ({ x: [0, -35, 35][d % 3], z: -9.75 - 24.5 * Math.floor(d / 3) })
export const plotPos = p => { const d = districtPos(Math.floor(p / PLOTS)), k = p % PLOTS; return { x: d.x + (k % 3 - 1) * 10, z: d.z + (k < 3 ? 4.75 : -4.75) } }
export const ALL_PLOTS = Array.from({ length: LAND.length * PLOTS }, (_, i) => i)
export const YARD = { x: -1, z: 11.4, w: 36, d: 8 }, TRUCK = { x: 25, z: 11.4 }
export const ROADS = [[0, 4, 112, 5], [0, -22, 112, 4.6], [0, -46.5, 112, 4.6], [-17.5, -33.5, 4.6, 75], [17.5, -33.5, 4.6, 75]] // x, z, width, depth
export const plotAt = (x, z, m = .2) => ALL_PLOTS.find(p => { const o = plotPos(p); return Math.abs(x - o.x) < 4.55 + m && Math.abs(z - o.z) < 4.05 + m })
/* free ground for a decoration: the meadow, the verges, and empty plots the player owns */
export function canPlace(x, z, r, s) {
  if (x < -54 || x > 54 || z < -74 || z > 34) return false
  const hit = (cx, cz, w, d) => Math.abs(x - cx) < w / 2 + r * .7 && Math.abs(z - cz) < d / 2 + r * .7
  if (ROADS.some(q => hit(...q)) || hit(YARD.x, YARD.z, YARD.w, YARD.d) || hit(TRUCK.x + 1, TRUCK.z, 15, YARD.d)) return false
  for (let d = 0; d < LAND.length; d++) { const o = districtPos(d); if (!s.land.includes(d) && hit(o.x, o.z, 31, 19)) return false }
  return !s.buildings.some(b => { const o = plotPos(b.plot); return hit(o.x, o.z, 9.2, 8.2) })
}
/* an empty plot with something on it is a garden, not a building place */
export const isGarden = (p, decor) => { const o = plotPos(p); return decor.some(d => DECOR[d.kind] && Math.abs(d.x - o.x) < 4.5 + DECOR[d.kind].r * .5 && Math.abs(d.z - o.z) < 4 + DECOR[d.kind].r * .5) }
export const STARTER = [['pond', -32, 17, 0], ['duck', -31, 17.6, .6], ['duck', -33.4, 16.6, .2], ['sheep', -13, 20, .5], ['sheep', 3, 21.5, -.4], ['tree', -21, 21, 0], ['blossom', 13, 21, 0], ['patch', -6, 19.5, 0], ['patch', 8.5, 19, 1], ['bush', 20, 19.5, 0], ['cat', -20, 14, .5], ['flower_pink', -16, 18.5, 0], ['flower_white', -2, 18.4, 0], ['flower_lilac', 5.5, 18, 0]]
