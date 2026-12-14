import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type Ref, type RefObject } from 'react'
import './stickman.css'

export type Mood = 'idle' | 'happy' | 'scared' | 'confused' | 'think' | 'panic' | 'win' | 'lose'

// Cada erro derruba um pedaço da cadeira (step = em qual erro cai).
// `to` é onde o pedaço para no chão, a partir da posição original.
const CHAIR: { step: number; d: string; to: string; seat?: boolean }[] = [
  { step: 1, d: 'M238 330 L240 268 M248 330 L250 266 M236 270 Q245 262 254 268 M239 292 L249 291', to: 'translate(44px, 80px) rotate(86deg)' },
  { step: 2, d: 'M185 360 L235 360', to: 'translate(-68px, 21px) rotate(-6deg)' },
  { step: 3, d: 'M193 337 L195 372', to: 'translate(-96px, 24px) rotate(-84deg)' },
  { step: 4, d: 'M184 337 L180 382', to: 'translate(-34px, 18px) rotate(94deg)' },
  { step: 5, d: 'M229 337 L227 372', to: 'translate(76px, 26px) rotate(80deg)' },
  { step: 6, d: 'M236 337 L240 382', to: 'translate(30px, 18px) rotate(-74deg)' },
  { step: 6, d: 'M176 328 L244 328 L238 337 L182 337 Z', to: 'translate(2px, 46px) rotate(3deg)', seat: true },
]
// Quanto a cadeira entorta conforme perde pernas (gira no pé da última perna).
const CHAIR_TILT = [0, 0, 0, -3, -8, -11]

type Limbs = { armL: string; armR: string; legL: string; legR: string }

// Pernas tortas com pezão: ele é feio de propósito.
const LEGS = { legL: 'M210 250 L196 288 L192 324 L178 326', legR: 'M210 250 L226 288 L230 324 L244 325' }
const POSES: Record<'idle' | 'up' | 'scared' | 'shrug' | 'think' | 'droop' | 'kick', Limbs> = {
  idle: { armL: 'M210 172 L174 224', armR: 'M210 172 L246 224', ...LEGS },
  up: { armL: 'M210 172 L170 126', armR: 'M210 172 L250 126', ...LEGS },
  scared: { armL: 'M210 172 L180 162 L168 130', armR: 'M210 172 L240 162 L252 130', ...LEGS },
  shrug: { armL: 'M210 172 L180 192 L160 172', armR: 'M210 172 L240 192 L260 172', ...LEGS },
  think: { armL: 'M210 172 L174 224', armR: 'M210 172 L248 158 L236 104', ...LEGS },
  droop: { armL: 'M210 172 L198 236', armR: 'M210 172 L222 236', legL: 'M210 250 L203 322 L196 330', legR: 'M210 250 L217 322 L226 328' },
  // chutando a cadeira: braços abertos pra equilibrar, perna direita esticada
  // chute frontal: joelho sobe, pé vai pra frente na cadeira; braços pra trás de impulso
  kick: { armL: 'M210 172 L180 196 L160 214', armR: 'M210 172 L238 154 L254 130', legL: 'M210 250 L202 288 L198 324 L184 326', legR: 'M210 250 L242 232 L274 244 L282 236' },
}
const MOOD_POSE: Record<Mood, keyof typeof POSES> = {
  idle: 'idle', happy: 'up', scared: 'scared', panic: 'scared', confused: 'shrug', think: 'think', win: 'up', lose: 'droop',
}

const TOOTH = ' M205 138 l1 5 l5 -1 l-1 -4'
const MOUTHS: Record<Mood, string> = {
  idle: 'M196 135 Q210 142 224 133' + TOOTH,
  happy: 'M194 132 Q210 150 226 131 Z' + TOOTH,
  win: 'M192 131 Q210 154 228 130 Z' + TOOTH,
  scared: 'M203 138 a6 7 0 1 0 12 0 a6 7 0 1 0 -12 0',
  panic: 'M195 140 q3 -5 6 0 t6 0 t6 0 t6 0 t6 0',
  confused: 'M199 140 L221 134',
  think: 'M202 139 Q212 133 222 140',
  // língua de fora: cômico, não macabro
  lose: 'M198 139 Q210 133 222 139 M207 138 q1 11 8 7 l-1 -7',
}

// Cabeça de batata, orelhas de abano, três fios de cabelo, nariz de tomada e monocelha.
const HEAD = 'M206 87 C226 84 243 98 241 119 C240 139 228 151 209 150 C189 151 177 138 179 117 C180 100 190 88 206 87 Z'
const HEAD_EXTRAS =
  'M180 108 q-14 -4 -13 9 q1 11 13 8 M240 106 q15 -6 15 8 q-1 13 -14 9 M201 88 q-6 -11 1 -18 M210 87 q3 -14 -3 -21 M218 88 q8 -9 4 -17'
const FACE_FIXED = 'M191 101 q9 -6 18 0 q7 -5 16 1 M213 111 q15 8 5 18 q-5 3 -9 -1'

function Eyes({ mood }: { mood: Mood }) {
  if (mood === 'happy' || mood === 'win')
    return <path d="M192 113 Q198 104 205 113 M219 113 Q224 107 229 113" />
  if (mood === 'lose') return <path d="M193 106 L205 116 M205 106 L193 116 M219 108 L227 116 M227 108 L219 116" />
  if (mood === 'scared' || mood === 'panic')
    return (
      <g>
        <circle cx="198" cy="111" r="9" />
        <circle cx="224" cy="112" r="6" />
        <circle cx="201" cy="113" r="2.5" className="sm-fill" />
        <circle cx="222" cy="111" r="2" className="sm-fill" />
      </g>
    )
  // olhos desiguais: um grandão vesgo e um pequenininho
  return (
    <g className="sm-blink">
      <circle cx="198" cy="111" r="6" />
      <circle cx="201" cy="113" r="2.6" className="sm-fill" />
      <circle cx="224" cy="113" r="2.8" className="sm-fill" />
      {mood === 'confused' && <path d="M218 99 L230 94" />}
    </g>
  )
}

const CONFETTI = Array.from({ length: 22 }, (_, i) => ({
  x: 15 + ((i * 53) % 290),
  delay: (i % 7) * 0.18,
  rot: (i * 37) % 180,
  color: ['var(--color-ink)', 'var(--color-ink-red)', 'var(--color-marker)', 'var(--color-ink-green)'][i % 4],
}))

// Dança da vitória: pulinhos no lugar, braços balançando por cima da cabeça,
// uma perna chutando de cada vez e cabeça gingando. Quadros A ↔ B animados com SMIL no `d`.
const DANCE = {
  torso: ['M209 150 Q199 200 210 250', 'M209 150 Q221 200 210 250'],
  // braços curtos e abertos, mãos sempre fora do rosto
  armL: ['M210 172 L174 160 L146 134', 'M210 172 L174 156 L160 120'],
  armR: ['M210 172 L246 156 L260 120', 'M210 172 L246 160 L274 134'],
  legL: ['M210 250 L190 282 L196 322 L182 324', 'M210 250 L180 274 L156 296 L148 288'],
  legR: ['M210 250 L242 274 L266 296 L274 288', 'M210 250 L230 282 L224 322 L238 324'],
}
const DANCE_BEAT = '0.6s'
// SMIL não respeita o CSS de prefers-reduced-motion, então checa na mão
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches

function Morph({ d }: { d: string[] }) {
  return (
    <path d={d[0]} className="sm-ink">
      {!REDUCED && <animate attributeName="d" values={`${d[0]};${d[1]};${d[0]}`} dur={DANCE_BEAT} repeatCount="indefinite" />}
    </path>
  )
}

const PUFF = 'M-12 4 q-7 -10 4 -12 q4 -9 13 -2 q10 -2 8 8 q7 6 -2 10 q-6 7 -13 2 q-8 4 -10 -6 Z'

const STAR = 'M0 -9 L2.5 -2.5 L9 0 L2.5 2.5 L0 9 L-2.5 2.5 L-9 0 L-2.5 -2.5 Z'

type Props = {
  errors: number
  mood: Mood
  /** Muda a cada reação para reiniciar as animações de uma vez só. */
  beat?: number
  className?: string
  /** Ponto invisível na boca, para o balão de fala mirar. */
  mouthRef?: Ref<SVGCircleElement>
  /** Chamado na vitória, no instante em que ele chuta a cadeira (para tocar um som). */
  onKick?: () => void
  /** Chamado quando ele solta o pum, um tempo depois do erro (para tocar o som junto). */
  onFart?: () => void
}

// O pum vem depois do susto, não junto com a peça da cadeira quebrando.
const FART_DELAY = 1500

type WinPhase = 'drop' | 'kick' | 'dance'

export function Stickman({ errors, mood, beat = 0, className, mouthRef, onKick, onFart }: Props) {
  // vitória em 3 tempos: desce da cadeira, chuta ela pra longe, rebola
  const free = mood === 'win'
  const [winPhase, setWinPhase] = useState<WinPhase>('drop')
  const kickRef = useRef(onKick)
  kickRef.current = onKick
  useEffect(() => {
    if (mood !== 'win') return
    setWinPhase('drop')
    const kick = setTimeout(() => {
      setWinPhase('kick')
      kickRef.current?.()
    }, 750)
    const dance = setTimeout(() => setWinPhase('dance'), 1350)
    return () => {
      clearTimeout(kick)
      clearTimeout(dance)
    }
  }, [mood, beat])

  // erro: o pum sai FART_DELAY depois; não cancela se o humor mudar no meio (ex.: vira pânico)
  const [fartBeat, setFartBeat] = useState(0)
  const fartRef = useRef(onFart)
  fartRef.current = onFart
  const moodRef = useRef(mood)
  moodRef.current = mood
  useEffect(() => {
    if (moodRef.current !== 'scared') return
    const t = setTimeout(() => {
      setFartBeat((b) => b + 1)
      fartRef.current?.()
    }, FART_DELAY)
    return () => clearTimeout(t)
  }, [beat])
  const phase: WinPhase | null = free ? winPhase : null
  const dancing = phase === 'dance'
  const pose = POSES[phase === 'kick' ? 'kick' : MOOD_POSE[mood]]
  const hanging = mood === 'lose'
  const balancing = !free && !hanging && errors >= 3
  const fallen = CHAIR.filter((c) => c.step <= errors)
  const standing = CHAIR.filter((c) => c.step > errors)

  return (
    <svg viewBox="0 0 320 400" className={className} role="img" aria-label={`Cadeira com ${Math.min(errors, 6)} de 6 pedaços caídos`}>
      <defs>
        <filter id="sm-wobble">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="3" />
          <feDisplacementMap in="SourceGraphic" scale="3.2" />
        </filter>
      </defs>

      <g filter="url(#sm-wobble)" className="sm-root">
        {/* forca */}
        <path d="M24 382 Q110 376 196 383 M62 382 L60 32 M48 40 Q140 36 232 41 M60 92 L112 40" className="sm-gallows" />
        {/* corda: no pescoço; na vitória fica só o laço vazio balançando */}
        {free && <path d="M210 40 L211 96 M211 96 q-13 2 -12 8 q1 6 12 5 q12 -1 11 -7 q-1 -6 -11 -6" className="sm-rope" />}


        {/* cadeira: o que ainda está em pé entorta; o que caiu fica jogado no chão */}
        <g className="sm-chair">
          <g className={phase === 'kick' || dancing ? 'sm-kicked' : undefined}>
            <g
              className={`sm-chair-tilt ${errors === 5 && !free ? 'is-wobbly' : ''}`}
              style={{ transform: `rotate(${CHAIR_TILT[Math.min(errors, 5)]}deg)` }}
            >
              {standing.map((c) => (
                <path key={c.d} d={c.d} className={c.seat ? 'sm-seat' : undefined} />
              ))}
            </g>
          </g>
          {fallen.map((c) => (
            <path
              key={c.d}
              d={c.d}
              className={`sm-piece ${c.seat ? 'sm-seat' : ''}`}
              style={{ '--to': c.to } as CSSProperties}
            />
          ))}
        </g>

        <g className={`sm-swing ${hanging ? '' : 'is-still'}`}>
          {/* na vitória ele desce ao lado da cadeira, pra poder chutar */}
          <g className="sm-drop" style={{ transform: free ? 'translate(-60px, 58px)' : undefined }}>
            <circle ref={mouthRef} cx="210" cy="132" r="1" stroke="none" />
            {phase === 'kick' && (
              <path d="M282 236 l8 -16 l2 14 l14 -8 l-6 14 l16 2 l-14 8 l10 12 l-15 -4 l-2 15 l-8 -13 l-10 10 l1 -15 l-15 0 l12 -9 l-10 -11 l15 2 Z" className="sm-pow" />
            )}
            {/* fundo do laço: fica atrás do pescoço e escondido sob o queixo */}
            {!free && <path d="M199 155 Q210 147 224 154" className="sm-rope" />}
            {/* erro: ele solta um pum (nuvenzinhas atrás dele, por isso antes do corpo) */}
            {fartBeat > 0 && !free && (
              <g key={fartBeat} className="sm-fart">
                {[[234, 262, 0], [252, 250, 0.12], [262, 272, 0.24]].map(([x, y, delay]) => (
                  <g key={x} transform={`translate(${x} ${y})`}>
                    <path d={PUFF} style={{ animationDelay: `${delay}s` }} />
                  </g>
                ))}
                <path d="M286 238 q5 -6 0 -12 t0 -12 M298 252 q5 -6 0 -12 t0 -12 M276 226 q5 -6 0 -12 t0 -12" className="sm-stink" />
              </g>
            )}
            <g className={balancing ? 'sm-balance' : phase === 'kick' ? 'sm-kick-lean' : dancing ? 'sm-hop' : undefined}>
            <g key={beat} className={`sm-body mood-${mood}`}>
              {/* na dança a cabeça ginga de um lado pro outro */}
              <g>
                {dancing && !REDUCED && (
                  <animateTransform attributeName="transform" type="rotate" values="-9 209 150;9 209 150;-9 209 150" dur={DANCE_BEAT} repeatCount="indefinite" />
                )}
                <path d={HEAD} className="sm-ink sm-head" />
                <path d={HEAD_EXTRAS} className="sm-ink" />
                <g className="sm-face">
                  <Eyes mood={mood} />
                  <path d={FACE_FIXED} />
                  <path d={MOUTHS[mood]} />
                </g>
              </g>

              {dancing ? (
                <>
                  <Morph d={DANCE.torso} />
                  <Morph d={DANCE.armL} />
                  <Morph d={DANCE.armR} />
                  <Morph d={DANCE.legL} />
                  <Morph d={DANCE.legR} />
                </>
              ) : (
                <>
                  <path d="M209 150 Q217 200 210 250" className="sm-ink" />
                  <path d={pose.armR} className={`sm-ink ${mood === 'think' ? 'sm-scratch' : ''}`} />
                  <path d={pose.armL} className="sm-ink" />
                  <path d={pose.legL} className="sm-ink" />
                  <path d={pose.legR} className="sm-ink" />
                </>
              )}

              {(mood === 'scared' || mood === 'panic') && (
                <g className={`sm-sweat ${mood === 'panic' ? 'is-loop' : ''}`}>
                  <path d="M244 100 q6 8 0 12 q-6 -4 0 -12 Z" />
                  <path d="M176 96 q6 8 0 12 q-6 -4 0 -12 Z" />
                </g>
              )}
              {mood === 'happy' && (
                <g className="sm-sparks">
                  <g transform="translate(150 98)"><path d={STAR} /></g>
                  <g transform="translate(272 98)"><path d={STAR} style={{ animationDelay: '0.1s' }} /></g>
                </g>
              )}
              {mood === 'think' && (
                <g className="sm-bulb">
                  <path d="M262 62 a14 14 0 1 1 18 0 q-3 4 -3 9 h-12 q0 -5 -3 -9 Z M267 76 h10 M268 81 h8" />
                  <path d="M271 36 v-8 M252 46 l-6 -5 M290 46 l6 -5" className="sm-rays" />
                </g>
              )}
              {mood === 'confused' && (
                <text x="246" y="86" className="sm-mark">?</text>
              )}
              {mood === 'panic' && (
                <g className="sm-shout">
                  <path d="M246 60 q0 -18 26 -18 q26 0 26 18 q0 18 -26 18 l-14 10 l3 -12 q-15 -4 -15 -16 Z" />
                  <text x="258" y="70" className="sm-mark-small">!!</text>
                </g>
              )}
            </g>
            </g>
            {/* frente do laço: passa por cima do pescoço; corda desce pela bochecha até o nó */}
            {!free && (
              <g className="sm-rope">
                <path d="M210 40 Q232 62 236 100 Q238 126 229 141" />
                <path d="M199 155 Q210 163 224 154" />
                <path d="M223 142 L232 142 L233 162 L224 162 Z" className="sm-knot" />
                <path d="M224 147 L233 147 M224 152 L233 152 M224 157 L233 157" className="sm-coils" />
                <path d="M229 162 Q232 170 227 178" />
              </g>
            )}
          </g>
        </g>

        {mood === 'lose' && (
          <g transform="translate(210 112)">
            {/* a alma é o próprio boneco, transparente, de auréola e dando tchau */}
            <g className="sm-soul">
              <g transform="scale(0.5) translate(-210 -150)">
                <ellipse cx="210" cy="72" rx="24" ry="7" className="sm-halo" />
                {/* asinhas batendo, atrás do corpo */}
                <path d="M206 172 C184 124 136 106 112 134 C134 138 126 154 144 160 C128 170 138 186 158 182 C164 198 192 196 206 180 Z" className="sm-wing sm-wing-l" />
                <path d="M214 172 C236 124 284 106 308 134 C286 138 294 154 276 160 C292 170 282 186 262 182 C256 198 228 196 214 180 Z" className="sm-wing sm-wing-r" />
                <path d={HEAD} className="sm-soul-body" />
                <path
                  d={`${HEAD_EXTRAS} ${FACE_FIXED} M192 113 Q198 106 205 113 M219 113 Q224 108 229 113 M196 135 Q210 144 224 133${TOOTH} M209 150 Q217 200 210 250 M210 172 L174 224 M210 172 L246 150 L258 116 ${LEGS.legL} ${LEGS.legR}`}
                  className="sm-soul-face"
                />
              </g>
            </g>
          </g>
        )}

      </g>

      {free && (
        <g className="sm-win-fx">
          {/* estrelas só no espaço livre à direita, nunca na frente dele */}
          {[[252, 118], [294, 176], [250, 246], [296, 300]].map(([x, y], i) => (
            <g key={i} transform={`translate(${x} ${y}) scale(1.3)`}>
              <path d={STAR} className="sm-star" style={{ animationDelay: `${i * 0.15}s` }} />
            </g>
          ))}
          {CONFETTI.map((c, i) => (
            <rect
              key={i}
              x={c.x}
              y={-10}
              width="7"
              height="12"
              fill={c.color}
              className="sm-confetti"
              style={{ animationDelay: `${c.delay}s`, transformOrigin: `${c.x + 3}px -4px`, rotate: `${c.rot}deg` }}
            />
          ))}
        </g>
      )}
    </svg>
  )
}

type BubbleProps = { text: string; tone?: 'normal' | 'nervous'; targetRef: RefObject<Element | null> }

export function SpeechBubble({ text, tone = 'normal', targetRef }: BubbleProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [tail, setTail] = useState({ x: 40, h: 40, skew: 0 })

  useLayoutEffect(() => {
    const place = () => {
      const el = ref.current
      const parent = el?.offsetParent
      const target = targetRef.current
      if (!el || !parent || !target) return
      // offset* ignora o transform da animação de entrada, então mede a posição final
      const p = parent.getBoundingClientRect()
      const t = target.getBoundingClientRect()
      const left = p.left + el.offsetLeft
      const bottom = p.top + el.offsetTop + el.offsetHeight
      const hx = t.left + t.width / 2
      const pad = Math.min(36, el.offsetWidth / 2)
      const x = Math.min(Math.max(hx - left, pad), el.offsetWidth - pad)
      const dx = hx - (left + x)
      const dy = Math.max(t.top + t.height / 2 - bottom, 1)
      // ponta curta: aponta para a boca mas para antes do rosto
      const h = Math.min(Math.max(dy * 0.35, 18), 40)
      const skew = Math.max(-60, Math.min(60, (Math.atan2(dx, dy) * 180) / Math.PI))
      setTail({ x, h, skew })
    }
    place()
    // o boneco desce pro chão na vitória (transição de 0,7s): mede de novo quando termina
    const t = window.setTimeout(place, 800)
    window.addEventListener('resize', place)
    return () => {
      clearTimeout(t)
      window.removeEventListener('resize', place)
    }
  }, [text, targetRef])

  return (
    <div ref={ref} key={text} className={`sm-bubble ${tone === 'nervous' ? 'is-nervous' : ''}`} role="status" aria-live="polite">
      {text}
      <span className="sm-tail" aria-hidden style={{ left: tail.x, height: tail.h, transform: `skewX(${tail.skew}deg)` }} />
    </div>
  )
}
