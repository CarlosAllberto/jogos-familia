// Sons sintetizados com Web Audio (sem arquivos, sem direitos autorais).
// O áudio só liga depois de unlock(), chamado pelo botão "Começar".

export type SoundName = 'correct' | 'wrong' | 'repeat' | 'hint' | 'panic' | 'win' | 'lose' | 'pen' | 'page' | 'crack' | 'fart' | 'fartLong' | 'fartShort' | 'fartSqueak'

const MAX_VOICES = 4
const PREFS_KEY = 'jf-sound'

type Recipe = (ctx: AudioContext, out: AudioNode, t: number, noise: AudioBuffer) => number

function env(ctx: AudioContext, out: AudioNode, t: number, dur: number, peak = 0.5, attack = 0.01) {
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(peak, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  g.connect(out)
  return g
}

function osc(ctx: AudioContext, type: OscillatorType, out: AudioNode, t: number, dur: number, freqs: [number, number][]) {
  const o = ctx.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(freqs[0][1], t)
  for (const [at, f] of freqs.slice(1)) o.frequency.exponentialRampToValueAtTime(f, t + at)
  o.connect(out)
  o.start(t)
  o.stop(t + dur + 0.05)
  return o
}

function vibrato(ctx: AudioContext, target: AudioParam, t: number, dur: number, rate: number, depth: number) {
  const lfo = ctx.createOscillator()
  const g = ctx.createGain()
  lfo.frequency.value = rate
  g.gain.value = depth
  lfo.connect(g).connect(target)
  lfo.start(t)
  lfo.stop(t + dur + 0.05)
}

function noiseBurst(ctx: AudioContext, out: AudioNode, t: number, dur: number, buf: AudioBuffer, filter: BiquadFilterType, f0: number, f1 = f0, q = 1) {
  const src = ctx.createBufferSource()
  src.buffer = buf
  const bq = ctx.createBiquadFilter()
  bq.type = filter
  bq.Q.value = q
  bq.frequency.setValueAtTime(f0, t)
  bq.frequency.exponentialRampToValueAtTime(f1, t + dur)
  src.connect(bq).connect(out)
  src.start(t, Math.random())
  src.stop(t + dur + 0.05)
}

type FartShape = { dur: number; f0: number; f1: number; res: number; damp: number; sputter: boolean }

// Pum de verdade é uma vibração irregular: cada "batida" é um estalo que ressoa grave
// e morre rápido; o ritmo (f) e a força variam um pouco a cada batida. Montado amostra a amostra.
function playFart(ctx: AudioContext, out: AudioNode, t: number, o: FartShape) {
  const sr = ctx.sampleRate
  const buf = ctx.createBuffer(1, Math.floor(sr * o.dur), sr)
  const d = buf.getChannelData(0)
  let i = 0
  let peak = 0
  while (i < d.length) {
    const p = i / d.length
    let f = o.f0 + (o.f1 - o.f0) * p
    f *= 1 + 0.1 * Math.sin(p * 23) + (Math.random() - 0.5) * 0.18
    if (o.sputter && p > 0.78) f *= 0.45 + Math.random() * 0.3 // final engasgado: "pft... pft"
    const period = Math.max(8, Math.floor(sr / f))
    const fade = Math.min(1, p / 0.04) * Math.min(1, (1 - p) / 0.12)
    const amp = (0.55 + Math.random() * 0.45) * fade
    const res = o.res * (0.85 + Math.random() * 0.3)
    for (let k = 0; k < period && i < d.length; k++, i++) {
      const x = k / sr
      const v = amp * (Math.exp(-x * o.damp) * Math.sin(2 * Math.PI * res * x) + 0.6 * Math.exp(-x * 900))
      d[i] = v + (Math.random() - 0.5) * 0.05 * amp
      peak = Math.max(peak, Math.abs(d[i]))
    }
  }
  for (let k = 0; k < d.length; k++) d[k] /= peak || 1
  const src = ctx.createBufferSource()
  src.buffer = buf
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = o.res * 3.5
  const g = ctx.createGain()
  g.gain.value = 0.9
  src.connect(lp).connect(g).connect(out)
  src.start(t)
  return o.dur
}

const recipes: Record<SoundName, Recipe> = {
  // "pop" alegre + "plim"
  correct(ctx, out, t) {
    osc(ctx, 'sine', env(ctx, out, t, 0.09, 0.5), t, 0.09, [[0, 380], [0.06, 950]])
    osc(ctx, 'triangle', env(ctx, out, t + 0.08, 0.45, 0.35), t + 0.08, 0.45, [[0, 1320]])
    osc(ctx, 'sine', env(ctx, out, t + 0.08, 0.45, 0.2), t + 0.08, 0.45, [[0, 1980]])
    return 0.6
  },
  // "boing" de mola
  wrong(ctx, out, t) {
    const o = osc(ctx, 'sine', env(ctx, out, t, 0.6, 0.6, 0.005), t, 0.6, [[0, 320], [0.55, 70]])
    vibrato(ctx, o.frequency, t, 0.6, 14, 35)
    osc(ctx, 'square', env(ctx, out, t, 0.12, 0.08), t, 0.12, [[0, 160], [0.1, 120]])
    return 0.7
  },
  // "hã?" subindo, com filtro de vogal
  repeat(ctx, out, t) {
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 900
    bp.Q.value = 4
    bp.connect(env(ctx, out, t, 0.45, 0.9, 0.04))
    osc(ctx, 'sawtooth', bp, t, 0.45, [[0, 170], [0.4, 290]])
    return 0.5
  },
  // lâmpada: clique + brilho subindo
  hint(ctx, out, t, n) {
    noiseBurst(ctx, env(ctx, out, t, 0.03, 0.5, 0.001), t, 0.03, n, 'highpass', 3000)
    osc(ctx, 'sine', env(ctx, out, t + 0.05, 0.6, 0.3, 0.05), t + 0.05, 0.6, [[0, 660], [0.5, 1760]])
    osc(ctx, 'triangle', env(ctx, out, t + 0.25, 0.5, 0.15), t + 0.25, 0.5, [[0, 2637]])
    return 0.8
  },
  // tremedeira de pânico
  panic(ctx, out, t) {
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 1800
    lp.connect(env(ctx, out, t, 0.9, 0.25, 0.02))
    const o = osc(ctx, 'square', lp, t, 0.9, [[0, 520], [0.85, 760]])
    vibrato(ctx, o.frequency, t, 0.9, 22, 90)
    return 1
  },
  // fanfarra + apito de festa
  win(ctx, out, t) {
    const notes = [523, 659, 784, 1047]
    notes.forEach((f, i) => osc(ctx, 'triangle', env(ctx, out, t + i * 0.11, 0.2, 0.35), t + i * 0.11, 0.2, [[0, f]]))
    for (const f of [523, 659, 784, 1047]) osc(ctx, 'triangle', env(ctx, out, t + 0.48, 0.55, 0.16), t + 0.48, 0.55, [[0, f]])
    const w = osc(ctx, 'sine', env(ctx, out, t + 1.05, 0.55, 0.22, 0.03), t + 1.05, 0.55, [[0, 1400], [0.4, 2600]])
    vibrato(ctx, w.frequency, t + 1.05, 0.55, 30, 60)
    return 1.7
  },
  // trombone triste cômico: "uá uá uá uááá"
  lose(ctx, out, t) {
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 1100
    lp.connect(out)
    const notes: [number, number][] = [[311, 0.32], [294, 0.32], [277, 0.32], [262, 0.85]]
    let at = t
    notes.forEach(([f, d], i) => {
      const o = osc(ctx, 'sawtooth', env(ctx, lp, at, d, 0.35, 0.04), at, d, [[0, f], [d, f * 0.97]])
      if (i === notes.length - 1) vibrato(ctx, o.frequency, at, d, 6, 6)
      at += d
    })
    return 1.85
  },
  // pum: um dos três tipos, sorteado (nunca sai dois iguais)
  fart(ctx, out, t, n) {
    const pick = (['fartLong', 'fartShort', 'fartSqueak'] as const)[Math.floor(Math.random() * 3)]
    return recipes[pick](ctx, out, t, n)
  },
  fartLong: (ctx, out, t) => playFart(ctx, out, t, { dur: 1.1, f0: 85, f1: 55, res: 190, damp: 70, sputter: true }),
  fartShort: (ctx, out, t) => playFart(ctx, out, t, { dur: 0.42, f0: 120, f1: 95, res: 260, damp: 95, sputter: false }),
  fartSqueak: (ctx, out, t) => playFart(ctx, out, t, { dur: 0.85, f0: 230, f1: 150, res: 520, damp: 150, sputter: true }),
  // créc de madeira quebrando + pedaço batendo no chão
  crack(ctx, out, t, n) {
    for (const at of [0, 0.045, 0.08]) noiseBurst(ctx, env(ctx, out, t + at, 0.05, 0.7, 0.002), t + at, 0.05, n, 'bandpass', 1800, 900, 2)
    osc(ctx, 'sine', env(ctx, out, t + 0.5, 0.18, 0.6, 0.005), t + 0.5, 0.18, [[0, 140], [0.15, 60]])
    noiseBurst(ctx, env(ctx, out, t + 0.5, 0.12, 0.3, 0.003), t + 0.5, 0.12, n, 'lowpass', 600)
    return 0.7
  },
  // risco de caneta no papel
  pen(ctx, out, t, n) {
    noiseBurst(ctx, env(ctx, out, t, 0.28, 0.25, 0.02), t, 0.28, n, 'bandpass', 2600, 4200, 1.2)
    return 0.3
  },
  // virar a página
  page(ctx, out, t, n) {
    noiseBurst(ctx, env(ctx, out, t, 0.4, 0.4, 0.08), t, 0.4, n, 'bandpass', 500, 3200, 0.8)
    return 0.45
  },
}

function loadPrefs(): { muted: boolean; volume: number } {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '')
    if (typeof p.muted === 'boolean' && typeof p.volume === 'number') return p
  } catch {
    /* sem preferência salva */
  }
  return { muted: false, volume: 0.8 }
}

class Sfx {
  private ctx?: AudioContext
  private master?: GainNode
  private noise?: AudioBuffer
  private voices = 0
  prefs = loadPrefs()
  private listeners = new Set<() => void>()

  get unlocked() {
    return !!this.ctx
  }

  // Cria o contexto e o buffer de ruído uma vez ("pré-carrega" os sons).
  unlock() {
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.master = this.ctx.createGain()
      this.master.connect(this.ctx.destination)
      const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate)
      const d = buf.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      this.noise = buf
      this.applyVolume()
    }
    void this.ctx.resume()
    this.emit()
  }

  play(name: SoundName) {
    if (!this.ctx || !this.master || !this.noise || this.prefs.muted || this.voices >= MAX_VOICES) return
    this.voices++
    const dur = recipes[name](this.ctx, this.master, this.ctx.currentTime + 0.01, this.noise)
    setTimeout(() => this.voices--, dur * 1000)
  }

  setMuted(muted: boolean) {
    this.save({ ...this.prefs, muted })
  }

  setVolume(volume: number) {
    this.save({ ...this.prefs, volume: Math.min(1, Math.max(0, volume)) })
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn)
    return () => void this.listeners.delete(fn)
  }

  private save(p: { muted: boolean; volume: number }) {
    this.prefs = p
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(p))
    } catch {
      /* modo privado: segue sem salvar */
    }
    this.applyVolume()
    this.emit()
  }

  private applyVolume() {
    if (this.master) this.master.gain.value = this.prefs.muted ? 0 : this.prefs.volume
  }

  private emit() {
    this.listeners.forEach((fn) => fn())
  }
}

export const sfx = new Sfx()
