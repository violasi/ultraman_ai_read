import { HandTracker, drawHandSkeleton, type HandData } from './handTracker'
import {
  type Balloon, type BalloonEntry,
  createBalloon, updateBalloon, drawBalloon,
} from './balloon'
import { checkCollisions, handToPlayerId, type PlayerId } from './collision'
import {
  type Particle, type PopText,
  spawnParticles, createPopText,
  updateParticles, updatePopTexts,
  drawParticles, drawPopTexts,
} from './particles'
import { tts } from '../tts'

export const DEFAULT_PLAYER_COLORS: [string, string] = ['#FF6B6B', '#60A5FA']
export const WIN_SCORE = 10

export type EngineStatus = 'playing' | 'ended'

export interface EngineCallbacks {
  onScoresChange?: (scores: [number, number]) => void
  onTargetChange?: (entry: BalloonEntry | null) => void
  onWrong?: (playerId: PlayerId) => void
  onEnded?: (winner: PlayerId | 'tie', scores: [number, number]) => void
}

export class Engine {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private video: HTMLVideoElement
  private handTracker: HandTracker
  private vocab: BalloonEntry[]
  private playerColors: [string, string]
  private callbacks: EngineCallbacks

  private balls: Balloon[] = []
  private particles: Particle[] = []
  private popTexts: PopText[] = []
  private scores: [number, number] = [0, 0]
  private targetEntry: BalloonEntry | null = null
  private lastTarget: string | null = null
  private status: EngineStatus = 'playing'

  private lastTimestamp = 0
  private spawnTimer = 0
  private nextTargetTimer = 0
  private wrongFlash = new Map<number, number>()

  private running = false
  private resizeHandler = () => this.resizeCanvas()

  private settings = {
    maxBalls: 8,
    spawnIntervalMs: 1500,
    nextTargetDelayMs: 1000,
    ttsRate: 0.7,
  }

  constructor(
    canvas: HTMLCanvasElement,
    video: HTMLVideoElement,
    vocab: BalloonEntry[],
    playerColors: [string, string] = DEFAULT_PLAYER_COLORS,
    callbacks: EngineCallbacks = {},
  ) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')!
    this.video = video
    this.vocab = vocab
    this.playerColors = playerColors
    this.handTracker = new HandTracker()
    this.callbacks = callbacks
  }

  async init(onProgress?: (msg: string) => void): Promise<void> {
    this.resizeCanvas()
    window.addEventListener('resize', this.resizeHandler)
    await this.handTracker.init(onProgress)
  }

  private resizeCanvas(): void {
    const dpr = window.devicePixelRatio || 1
    this.canvas.width = window.innerWidth * dpr
    this.canvas.height = window.innerHeight * dpr
    this.canvas.style.width = window.innerWidth + 'px'
    this.canvas.style.height = window.innerHeight + 'px'
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.handTracker.setCanvasSize(window.innerWidth, window.innerHeight)
  }

  start(): void {
    this.running = true
    this.status = 'playing'
    this.lastTimestamp = performance.now()
    this.spawnTimer = 0
    this.nextTargetTimer = 0
    this.scores = [0, 0]
    this.balls = []
    this.particles = []
    this.popTexts = []
    this.lastTarget = null
    this.targetEntry = null
    this.callbacks.onScoresChange?.([0, 0])

    for (let i = 0; i < Math.min(4, this.settings.maxBalls); i++) {
      this.spawnBalloon()
    }
    this.pickNextTarget()

    requestAnimationFrame((t) => this.loop(t))
  }

  stop(): void {
    this.running = false
    window.removeEventListener('resize', this.resizeHandler)
    tts.stop()
  }

  speakTarget(): void {
    if (this.targetEntry) tts.speak(this.targetEntry.char, this.settings.ttsRate)
  }

  private loop(timestamp: number): void {
    if (!this.running) return

    const dt = Math.min((timestamp - this.lastTimestamp) / 1000, 0.1)
    this.lastTimestamp = timestamp

    const hands = this.status === 'playing' ? this.handTracker.detect(this.video, timestamp) : []

    const w = window.innerWidth
    const h = window.innerHeight

    for (const ball of this.balls) {
      if (ball.alive) updateBalloon(ball, dt, w, h)
    }

    if (this.status === 'playing') {
      const hits = checkCollisions(hands, this.balls, timestamp)
      for (const hit of hits) {
        this.onHit(hit.ball, hit.playerId)
        if (this.status !== 'playing') break
      }
    }

    this.balls = this.balls.filter((b) => b.alive)

    if (this.status === 'playing') {
      this.spawnTimer += dt * 1000
      if (this.spawnTimer >= this.settings.spawnIntervalMs && this.balls.length < this.settings.maxBalls) {
        this.spawnBalloon()
        this.spawnTimer = 0
      }

      if (this.nextTargetTimer > 0) {
        this.nextTargetTimer -= dt * 1000
        if (this.nextTargetTimer <= 0) this.pickNextTarget()
      }
    }

    updateParticles(this.particles, dt)
    updatePopTexts(this.popTexts, dt)

    this.render(hands)

    requestAnimationFrame((t) => this.loop(t))
  }

  private render(hands: HandData[]): void {
    const ctx = this.ctx
    const w = window.innerWidth
    const h = window.innerHeight
    ctx.clearRect(0, 0, w, h)

    ctx.fillStyle = '#0a0a1e'
    ctx.fillRect(0, 0, w, h)

    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)'
    for (let i = 0; i < 80; i++) {
      const sx = (i * 137.5) % w
      const sy = (i * 97.3) % h
      ctx.beginPath()
      ctx.arc(sx, sy, 1.5, 0, Math.PI * 2)
      ctx.fill()
    }

    const now = performance.now()
    for (const ball of this.balls) {
      const flashUntil = this.wrongFlash.get(ball.id) ?? 0
      drawBalloon(ctx, ball, flashUntil, now)
    }

    drawParticles(ctx, this.particles)
    drawPopTexts(ctx, this.popTexts)

    for (const hand of hands) {
      const playerId = handToPlayerId(hand)
      drawHandSkeleton(ctx, hand, this.playerColors[playerId])
    }
  }

  private onHit(ball: Balloon, playerId: PlayerId): void {
    if (!this.targetEntry) return

    if (ball.char === this.targetEntry.char) {
      ball.alive = false
      const color = this.playerColors[playerId]
      this.particles.push(...spawnParticles(ball.x, ball.y, color))
      this.popTexts.push(createPopText(ball.x, ball.y, '✓', ball.pinyin, color))

      this.scores[playerId] += 1
      this.callbacks.onScoresChange?.([...this.scores] as [number, number])

      if (this.scores[playerId] >= WIN_SCORE) {
        this.endGame()
        return
      }

      this.targetEntry = null
      this.callbacks.onTargetChange?.(null)
      this.nextTargetTimer = this.settings.nextTargetDelayMs
    } else {
      this.wrongFlash.set(ball.id, performance.now() + 400)
      this.callbacks.onWrong?.(playerId)
    }
  }

  private endGame(): void {
    this.status = 'ended'
    this.targetEntry = null
    this.callbacks.onTargetChange?.(null)
    let winner: PlayerId | 'tie'
    if (this.scores[0] > this.scores[1]) winner = 0
    else if (this.scores[1] > this.scores[0]) winner = 1
    else winner = 'tie'
    tts.stop()
    this.callbacks.onEnded?.(winner, [this.scores[0], this.scores[1]])
  }

  private pickNextTarget(): void {
    if (this.vocab.length === 0) return
    const candidates = this.vocab.filter(v => v.char !== this.lastTarget)
    const pool = candidates.length > 0 ? candidates : this.vocab
    const entry = pool[Math.floor(Math.random() * pool.length)]
    this.targetEntry = entry
    this.lastTarget = entry.char
    this.callbacks.onTargetChange?.(entry)

    const onScreen = this.balls.some(b => b.alive && b.char === entry.char)
    if (!onScreen) {
      const ball = createBalloon(window.innerWidth, window.innerHeight, entry)
      this.balls.push(ball)
    }

    tts.speak(entry.char, this.settings.ttsRate)
  }

  private spawnBalloon(): void {
    if (this.vocab.length === 0) return
    const visible = new Set(this.balls.filter(b => b.alive).map(b => b.char))

    let entry: BalloonEntry | undefined
    if (this.targetEntry && !visible.has(this.targetEntry.char)) {
      entry = this.targetEntry
    } else {
      const available = this.vocab.filter(v => !visible.has(v.char))
      const pool = available.length > 0 ? available : this.vocab
      entry = pool[Math.floor(Math.random() * pool.length)]
    }

    const ball = createBalloon(window.innerWidth, window.innerHeight, entry)
    this.balls.push(ball)
  }
}
