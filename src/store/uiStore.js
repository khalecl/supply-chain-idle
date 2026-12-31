// What the player is looking at. Never saved.
import { create } from 'zustand'
// mode: play | place (choose a plot for `place`) | decorate | visit; sel: {what: building|decor, id}; panel: market | build | town | account | neighbors
export const useUI = create(() => ({ mode: 'play', sel: null, panel: null, good: null, place: null, visit: null }))
