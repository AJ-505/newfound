const hz = n => 440 * 2 ** ((n - 69) / 12)
async function compose(w) {
  const rate = 32000, step = 60 / w.bpm / 4, length = Math.round(64 * step * rate), tail = rate * 1.5
  const o = new OfflineAudioContext(2, length + tail, rate)
  const hits = []
  const master = o.createDynamicsCompressor(); master.threshold.value = -16; master.ratio.value = 3; master.connect(o.destination)
  const room = o.createConvolver(), ir = o.createBuffer(2, rate * 1.1, rate)
  for (const ch of [0, 1]) { const d = ir.getChannelData(ch); for (let k = 0; k < d.length; k++) d[k] = (Math.random() * 2 - 1) * (1 - k / d.length) ** 4 * .16 }
  room.buffer = ir; room.connect(master)
  const hiss = o.createBuffer(1, rate, rate); { const d = hiss.getChannelData(0); for (let k = 0; k < rate; k++) d[k] = Math.random() * 2 - 1 }
  const at = s => (s + (s % 2 ? .16 : 0)) * step
  const env = (t, g, d, wet = 0, pan = 0, attack = .003) => {
    const a = o.createGain(), p = o.createStereoPanner(); p.pan.value = pan
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + attack); a.gain.exponentialRampToValueAtTime(.0004, t + d)
    a.connect(p); p.connect(master)
    if (wet) { const s = o.createGain(); s.gain.value = wet; p.connect(s); s.connect(room) }
    return a
  }
  const osc = (t, f, d, out, type = 'sine', from = f, glide = .05) => {
    const v = o.createOscillator(); v.type = type; v.frequency.setValueAtTime(from, t); v.frequency.exponentialRampToValueAtTime(f, t + glide); v.connect(out); v.start(t); v.stop(t + d); return v
  }
  const noise = (s, d, g, type, f, q = .7, pan = 0, wet = 0) => {
    const t = at(s), n = o.createBufferSource(), b = o.createBiquadFilter(); n.buffer = hiss; b.type = type; b.frequency.value = f; b.Q.value = q
    n.connect(b); b.connect(env(t, g, d, wet, pan)); n.start(t, (s * .137) % .6); n.stop(t + d)
  }
  const kick = (s, g = .9) => { const t = at(s); osc(t, 46, .34, env(t, g, .32), 'sine', 150, .07); hits.push([t, 'k']) }
  const rim = (s, g = .3) => { const t = at(s); osc(t, 420, .07, env(t, g, .06, .5, .1), 'triangle', 760, .015); noise(s, .11, g * .9, 'bandpass', 2300, 1.200, .1, .35); hits.push([t, 's']) }
  const conga = (s, f, g = .3, pan = -.3) => { const t = at(s); osc(t, f, .24, env(t, g, .22, .25, pan), 'sine', f * 1.350, .03) }
  const wood = (s, g = .16) => { const t = at(s); osc(t, 1180, .06, env(t, g, .05, .4, .45), 'sine', 1300, .01) }
  const shaker = (g, accents) => { for (let s = 0; s < 64; s++) noise(s, accents.includes(s % 4) ? .07 : .035, accents.includes(s % 4) ? g : g * .42, 'highpass', 6200, .7, .28) }
  const bass = (s, n, len, g = .42) => { const t = at(s), d = len * step + .06, f = o.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 620; f.connect(env(t, g, d)); osc(t, hz(n + key), d, f, 'triangle'); osc(t, hz(n + key), d, f, 'sawtooth').detune.value = 5 }
  const string = (s, n, g, d = .9, pan = 0, wet = .3) => {
    const t = at(s), f = hz(n + key), size = Math.round(rate / f), b = o.createBuffer(1, Math.round(rate * d), rate), y = b.getChannelData(0)
    for (let k = 0; k < y.length; k++) y[k] = k < size ? (Math.random() * 2 - 1) * .7 + (k / size - .5) * .6 : (y[k - size] * .5 + y[k - size + (k > size ? -1 : 0)] * .5) * .9955
    const v = o.createBufferSource(), tone = o.createBiquadFilter(); v.buffer = b; tone.type = 'peaking'; tone.frequency.value = 1900; tone.gain.value = 5
    v.playbackRate.value = f * (size + .5) / rate; v.connect(tone); tone.connect(env(t, g, d, wet, pan)); v.start(t)
  }
  const keys = (s, notes, len, g) => notes.forEach((n, k) => { const t = at(s), d = len * step + .25, a = env(t, g, d, .35, k * .2 - .3, .008); osc(t, hz(n + key), d, a); const bell = env(t, g * .28, .3, .3, k * .2 - .3); osc(t, hz(n + 12 + key), .3, bell, 'triangle') })
  const flute = (s, n, len, g = .13) => { const t = at(s), d = len * step + .2, v = osc(t, hz(n + key), d, env(t, g, d, .9, -.15, .05), 'triangle', hz(n + key - 1), .06), lfo = o.createOscillator(), depth = o.createGain(); lfo.frequency.value = 5.300; depth.gain.value = 5; lfo.connect(depth); depth.connect(v.detune); lfo.start(t); lfo.stop(t + d); hits.push([t, 'm']) }
  const drive = o.createWaveShaper(); drive.curve = Float32Array.from({ length: 257 }, (_, k) => Math.tanh((k / 128 - 1) * 2.600)); drive.connect(master)
  const log = (s, n, g = .5) => { const t = at(s), a = o.createGain(); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .004); a.gain.exponentialRampToValueAtTime(.001, t + .46); a.connect(drive); osc(t, hz(n + key), .5, a, 'sine', hz(n + key + 11), .06); const c = o.createGain(); c.gain.value = .3; c.connect(a); osc(t, hz(n + 12 + key), .5, c, 'triangle'); hits.push([t, 'l']) }
  const key = w.key, turn = s => (s + (w.turn || 0)) % 64
  const bars = fn => { for (let b = 0; b < 4; b++) fn(b, b * 16) }

  const styles = {
    afro() {
      const chords = [[54,57,61,64],[52,56,59,64],[57,61,64,66],[56,59,61,64]], roots = [38,37,42,40]
      bars((b, s) => {
        for (const k of b % 2 ? [0,7,8,10] : [0,8,10]) kick(s + k, k === 7 ? .5 : .85)
        for (const k of [3,6,11,14]) rim(s + k, k === 11 ? .36 : .27)
        for (const [k, f] of [[2,210],[5,280],[7,210],[9,340],[13,280],[15,210]]) conga(s + k, f, .2)
        for (const [k, i, l] of [[0,0,3],[3,0,2],[6,7,3],[10,0,3],[14,12,2]]) bass(s + k, roots[b] + i, l)
        keys(s, chords[b], 5, .075); keys(s + 6, chords[b], 2, .06); keys(s + 11, chords[b], 3, .06)
      })
      shaker(.075, [0,2])
      for (const [k, n] of [[0,76],[3,73],[6,71],[8,73],[11,69],[14,71],[16,73],[19,71],[22,68],[26,64],[28,68],[30,71],[32,69],[35,73],[38,76],[40,78],[43,76],[46,73],[48,71],[51,71],[54,73],[58,71],[60,68]]) { string(turn(k), n, .5, .8, .12, .5); hits.push([at(turn(k)), 'm']) }
      flute(turn(24), 81, 5, .07); flute(turn(56), 80, 6, .07)
    },
    highlife() {
      const chords = [[55,59,62],[55,60,64],[57,62,66],[55,59,62]], roots = [43,36,38,43]
      const third = { 67:64, 69:66, 71:67, 72:69, 74:71, 76:72, 78:74, 79:76 }
      bars((b, s) => {
        kick(s, .7); kick(s + 8, .7); kick(s + 14, .35)
        for (const k of [0,3,6,10,12]) wood(s + k)
        for (const k of [2,6,10,14]) noise(s + k, .09, .1, 'highpass', 7000, .7, -.3)
        for (const [k, f] of [[4,230],[6,330],[7,330],[12,230],[14,330],[15,300]]) conga(s + k, f, .24)
        for (const [k, i] of [[0,0],[4,4],[6,7],[8,12],[11,9],[12,7],[14,4]]) bass(s + k, roots[b] + i, 2, .36)
        ;[0,2,1,2,0,2,1,2].forEach((i, k) => string(s + k * 2 + 1, chords[b][i], .3, .4, -.5, .15))
      })
      shaker(.04, [2])
      for (const [k, n] of [[0,71],[2,74],[4,79],[6,76],[7,74],[10,71],[12,74],[14,71],[16,76],[18,72],[20,76],[22,79],[24,76],[26,72],[28,74],[30,76],[32,78],[34,74],[36,78],[38,76],[39,74],[42,69],[44,74],[46,72],[48,71],[51,74],[54,71],[56,67],[58,71],[60,74],[62,71]]) { string(turn(k), n, .52, .7, .2); string(turn(k), third[n], .34, .7, .3); hits.push([at(turn(k)), 'm']) }
    },
    piano() {
      const chords = [[51,55,58,62],[51,56,60,67],[53,56,60,67],[53,58,62,65]]
      bars((b, s) => {
        for (const k of [0,4,8,12]) kick(s + k, .5)
        for (const k of [3,6,11,14]) rim(s + k, .17)
        for (const k of [2,6,10,14]) noise(s + k, .13, .07, 'highpass', 5500, .7, -.25)
        keys(s, chords[b], 9, .085); keys(s + 10, chords[b], 4, .07)
      })
      shaker(.1, [0,2])
      for (const [k, n] of [[3,36],[6,36],[7,39],[10,43],[13,41],[14,36],[16,32],[19,32],[22,44],[25,39],[27,32],[30,34],[35,41],[38,41],[40,48],[42,41],[45,39],[46,36],[48,43],[51,43],[54,38],[55,41],[58,43],[60,46],[62,47]]) log(turn(k), n)
      for (const [k, n, l] of [[8,79,3],[11,77,1],[12,75,5],[24,75,3],[28,72,4],[40,80,3],[43,79,1],[44,77,5],[56,74,7]]) flute(turn(k), n, l)
    },
  }
  styles[w.base]()
  const full = await o.startRendering(), loop = new AudioBuffer({ numberOfChannels: 2, length, sampleRate: rate })
  let peak = 0
  for (const ch of [0, 1]) { const from = full.getChannelData(ch), to = loop.getChannelData(ch); for (let k = 0; k < length; k++) { to[k] = from[k] + (k < tail ? from[length + k] : 0); peak = Math.max(peak, Math.abs(to[k])) } }
  for (const ch of [0, 1]) { const to = loop.getChannelData(ch); for (let k = 0; k < length; k++) to[k] *= .82 / peak }
  return { buffer: loop, hits: hits.sort((a, b) => a[0] - b[0]) }
}
