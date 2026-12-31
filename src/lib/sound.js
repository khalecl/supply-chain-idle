// Small synthesized sounds, so there are no audio files to load.
let ctx, on = true
try { on = localStorage.getItem('sci-sound') !== 'off' } catch { /* storage blocked */ }
export const soundOn = () => on
export const setSound = v => { on = v; try { localStorage.setItem('sci-sound', v ? 'on' : 'off') } catch { /* storage blocked */ } }
/* one audio device for effects and music */
export function audio() { try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); return ctx } catch { return null } }
const note = (f, at, len, type = 'triangle', vol = .11) => {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + len)
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + .02)
}
const TUNES = { build: [[262, 0], [330, .07], [392, .14]], land: [[262, 0], [330, .08], [392, .16], [523, .24]], decor: [[660, 0], [880, .06]], gift: [[880, 0], [1175, .07]], survey: [[330, 0], [440, .1]], swap: [[294, 0], [370, .07]], move: [[220, 0], [294, .06]], remove: [[294, 0], [220, .08]], collect: [[520, 0], [660, .05]], load: [[196, 0], [165, .08]], sell: [[784, 0], [1047, .06]], deliver: [[523, 0], [659, .08], [784, .16], [1047, .24]], prestige: [[392, 0], [523, .1], [659, .2], [784, .3], [1047, .42]] }
export function playSound(kind) {
  if (!on || !TUNES[kind]) return
  try { if (!audio()) return; if (ctx.state === 'suspended') ctx.resume(); TUNES[kind].forEach(([f, t]) => note(f, t, kind === 'prestige' ? .5 : .18)) } catch { /* no audio on this device */ }
}
