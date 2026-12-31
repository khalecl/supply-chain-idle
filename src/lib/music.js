// The town's own music: three original tunes, played live by small synthesized instruments (music box, marimba, plucked strings).
// All of them use the notes of C major, like the sound effects, so taps and sales always fit the tune.
import { audio } from './sound.js'

const CHORD = { C: [48, 60, 64, 67], F: [41, 60, 65, 69], G: [43, 59, 62, 67], Am: [45, 60, 64, 69], Dm: [50, 62, 65, 69], Em: [52, 59, 64, 67] }
/* one entry per bar: chord | melody in eighth notes, "-" lets the last note ring */
const A = ['C|e5 - g5 - e5 - c5 -', 'Am|a4 - c5 e5 - - c5 -', 'F|f5 - e5 - c5 - a4 -', 'G|b4 - d5 - g5 - - -', 'C|e5 - g5 - c6 - g5 -', 'Am|a5 - g5 e5 - - c5 -', 'Dm|d5 - f5 - a5 - f5 -']
const HALF = [...A, 'G|g5 - f5 d5 b4 - - -'], FULL = [...A.slice(0, 6), 'G|d5 - f5 - e5 d5 b4 -', 'C|c5 - - - - - - -']
export const SONGS = [
  { name: 'Morning in town', bpm: 96, swing: .16, style: 'bounce', bars: [...HALF, ...FULL, 'F|a5 - - f5 a5 - c6 -', 'G|b5 - - g5 d5 - - -', 'Em|g5 - - e5 g5 - b5 -', 'Am|a5 - - e5 c5 - - -', 'Dm|f5 - - d5 f5 - a5 -', 'G|g5 - f5 - d5 - b4 -', 'C|c5 - e5 - g5 - e5 -', 'C|c5 - - - - - - -', ...FULL] },
  { name: 'Market day', bpm: 126, swing: 0, style: 'waltz', bars: ['C|e5 - g5 - g5 -', 'C|e5 - c5 - - -', 'G|d5 - f5 - f5 -', 'G|d5 - b4 - - -', 'G|b4 - d5 - g5 -', 'G|f5 - e5 - d5 -', 'C|e5 - c5 - e5 -', 'C|g5 - - - - -', 'C|c6 - b5 - g5 -', 'F|a5 - f5 - - -', 'F|a5 - c6 - a5 -', 'C|g5 - e5 - - -', 'C|c5 - e5 - g5 -', 'G|f5 - d5 - - -', 'G|b4 - d5 - f5 -', 'C|c5 - - - - -'] },
  { name: 'Evening lamps', bpm: 74, swing: 0, style: 'roll', bars: ['F|c5 - - a4 c5 - - -', 'C|e5 - - - g5 - e5 -', 'Dm|d5 - - a4 d5 - - -', 'Am|c5 - - - e5 - - -', 'F|a5 - g5 - f5 - c5 -', 'C|e5 - - - c5 - - -', 'G|d5 - - b4 d5 - g5 -', 'G|d5 - - - - - - -', 'F|a5 - - - c6 - a5 -', 'G|b5 - - - g5 - d5 -', 'C|g5 - - e5 g5 - - -', 'Am|a5 - - - e5 - - -', 'Dm|f5 - - d5 a4 - - -', 'G|b4 - d5 - g5 - - -', 'C|e5 - - - g5 - - -', 'C|c5 - - - - - - -'] },
]
const STEP = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }, midi = n => STEP[n[0]] + 12 * (+n[1] + 1), hz = m => 440 * 2 ** ((m - 69) / 12)

/* instruments: [overtone, share, type] */
const VOICE = { box: { len: 1.5, parts: [[1, 1, 'sine'], [3, .2, 'sine'], [5.4, .07, 'sine']] }, marimba: { len: .7, parts: [[1, 1, 'triangle'], [4, .16, 'sine']] }, pluck: { len: .34, parts: [[1, .8, 'triangle'], [2, .25, 'sine']] }, bass: { len: .55, parts: [[1, 1, 'triangle'], [2, .3, 'sine']] } }
function play(ctx, out, voice, m, t, vol) {
  const v = VOICE[voice]; for (const [k, share, type] of v.parts) {
    const o = ctx.createOscillator(), g = ctx.createGain(), len = v.len / (k > 2 ? 2.5 : 1); o.type = type; o.frequency.value = hz(m) * k
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * share, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02)
  }
}
/* a warm filter and a soft echo that everything goes through */
export function room(ctx, dest) {
  const inp = ctx.createGain(), warm = ctx.createBiquadFilter(), wet = ctx.createDelay(1), back = ctx.createGain(), send = ctx.createGain()
  warm.type = 'lowpass'; warm.frequency.value = 5200; wet.delayTime.value = .29; back.gain.value = .26; send.gain.value = .22
  inp.connect(warm).connect(dest); warm.connect(send).connect(wet).connect(dest); wet.connect(back).connect(wet); return inp
}
/* writes one bar at time t and returns when the next one starts. Round 0 is played by the music box, round 1 by the marimba with a high sparkle */
export function writeBar(ctx, out, song, i, round, t) {
  const [chord, tune] = song.bars[i].split('|'), notes = tune.split(' '), e = 30 / song.bpm, at = k => t + (k + (k % 2 ? song.swing : 0)) * e, [low, ...up] = CHORD[chord], soft = song.style === 'roll' ? .8 : 1
  notes.forEach((n, k) => { if (n === '-') return; const m = midi(n), v = (.082 + (k ? 0 : .014)) * soft; if (round) { play(ctx, out, 'marimba', m, at(k), v); if (k % 4 === 0) play(ctx, out, 'box', m + 12, at(k), v * .22) } else play(ctx, out, 'box', m, at(k), v) })
  if (song.style === 'bounce') { play(ctx, out, 'bass', low, at(0), .075); play(ctx, out, 'bass', low + 7, at(4), .055); for (const k of [2, 6, ...(round ? [7] : [])]) up.forEach((m, j) => play(ctx, out, 'pluck', m, at(k) + j * .012, k === 7 ? .014 : .024)) }
  if (song.style === 'waltz') { play(ctx, out, 'bass', low, at(0), .075); for (const k of [2, 4]) up.forEach((m, j) => play(ctx, out, 'pluck', m, at(k) + j * .01, .023)) }
  if (song.style === 'roll') { play(ctx, out, 'bass', low, at(0), .06); [0, 1, 2, 1, 0, 1, 2, 1].forEach((j, k) => k && play(ctx, out, 'pluck', up[j], at(k), .026)) }
  return t + notes.length * e
}

let on = true, ready = false, ctx, out, vol, timer, next = 0, pos = { song: 0, round: 0, bar: 0 }
try { on = localStorage.getItem('sci-music') !== 'off' } catch { /* storage blocked */ }
export const musicOn = () => on
function step() { // keeps about a second of music written ahead
  if (ctx.state !== 'running') return
  if (next < ctx.currentTime) next = ctx.currentTime + .15
  while (next < ctx.currentTime + 1.3) {
    const s = SONGS[pos.song]; next = writeBar(ctx, out, s, pos.bar, pos.round, next)
    if (++pos.bar >= s.bars.length) { pos.bar = 0; if (++pos.round > 1) { pos = { song: (pos.song + 1) % SONGS.length, round: 0, bar: 0 }; next += 5 } } // a short silence between tunes
  }
}
function run() {
  if (!on || !ready) return; ctx = audio(); if (!ctx) return
  if (!out) { vol = ctx.createGain(); vol.connect(ctx.destination); out = room(ctx, vol) }
  vol.gain.cancelScheduledValues(ctx.currentTime); vol.gain.setTargetAtTime(1.5, ctx.currentTime, .4); clearInterval(timer); timer = setInterval(step, 250); step()
}
export function setMusic(v) {
  on = v; try { localStorage.setItem('sci-music', v ? 'on' : 'off') } catch { /* storage blocked */ }
  if (v) { ready = true; run() } else { clearInterval(timer); if (vol) vol.gain.setTargetAtTime(0, ctx.currentTime, .12) }
}
/* browsers allow sound only after the first tap or key, so the music waits for it. It rests while the game is out of sight */
export function initMusic() {
  const wake = () => { ready = true; const a = on && audio(); if (a) a.resume().then(() => { if (!timer) run(); stop() }).catch(() => {}); else if (!on) stop() }
  const kinds = ['pointerup', 'touchend', 'click', 'keydown'], stop = () => kinds.forEach(k => removeEventListener(k, wake, true)); kinds.forEach(k => addEventListener(k, wake, true))
  const rest = () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume() }; document.addEventListener('visibilitychange', rest)
  return () => { stop(); document.removeEventListener('visibilitychange', rest); clearInterval(timer); timer = null }
}
