export interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  color: string
  life: number
  decay: number
}

export interface PopText {
  x: number
  y: number
  char: string
  pinyin: string
  life: number
  color: string
}

export function spawnParticles(x: number, y: number, color: string): Particle[] {
  const particles: Particle[] = []
  const count = 18 + Math.floor(Math.random() * 8)
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2
    const speed = 120 + Math.random() * 200
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 3 + Math.random() * 6,
      color,
      life: 1,
      decay: 0.8 + Math.random() * 0.6,
    })
  }
  return particles
}

export function createPopText(x: number, y: number, char: string, pinyin: string, color: string): PopText {
  return { x, y, char, pinyin, life: 1, color }
}

export function updateParticles(particles: Particle[], dt: number): void {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.vy += 250 * dt
    p.life -= p.decay * dt
    if (p.life <= 0) particles.splice(i, 1)
  }
}

export function updatePopTexts(popTexts: PopText[], dt: number): void {
  for (let i = popTexts.length - 1; i >= 0; i--) {
    const pt = popTexts[i]
    pt.life -= dt * 0.6
    pt.y -= 30 * dt
    if (pt.life <= 0) popTexts.splice(i, 1)
  }
}

export function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
  for (const p of particles) {
    ctx.save()
    ctx.globalAlpha = p.life
    ctx.beginPath()
    ctx.arc(p.x, p.y, p.radius * p.life, 0, Math.PI * 2)
    ctx.fillStyle = p.color
    ctx.fill()
    ctx.restore()
  }
}

export function drawPopTexts(ctx: CanvasRenderingContext2D, popTexts: PopText[]): void {
  for (const pt of popTexts) {
    ctx.save()
    ctx.globalAlpha = pt.life

    const scale = 1 + (1 - pt.life) * 0.3
    ctx.font = `bold ${Math.round(72 * scale)}px "PingFang SC", "Microsoft YaHei", sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    ctx.strokeStyle = 'rgba(0,0,0,0.6)'
    ctx.lineWidth = 4
    ctx.strokeText(pt.char, pt.x, pt.y)

    ctx.fillStyle = pt.color
    ctx.fillText(pt.char, pt.x, pt.y)

    ctx.font = `bold ${Math.round(24 * scale)}px sans-serif`
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'
    ctx.lineWidth = 3
    ctx.strokeText(pt.pinyin, pt.x, pt.y + 50 * scale)
    ctx.fillStyle = '#fff'
    ctx.fillText(pt.pinyin, pt.x, pt.y + 50 * scale)

    ctx.restore()
  }
}
