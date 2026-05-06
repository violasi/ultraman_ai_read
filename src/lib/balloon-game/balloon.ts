const BALLOON_COLORS = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#96E6A1', '#FFD93D',
  '#FF8A5B', '#A78BFA', '#F472B6', '#34D399', '#60A5FA',
]

export interface Balloon {
  id: number
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  color: string
  char: string
  pinyin: string
  alive: boolean
  opacity: number
  wobblePhase: number
  spawnTime: number
}

export interface BalloonEntry {
  char: string
  pinyin: string
}

let nextId = 0

export function createBalloon(canvasW: number, canvasH: number, entry: BalloonEntry): Balloon {
  const radius = 55 + Math.random() * 20
  const edge = Math.floor(Math.random() * 4)
  let x: number, y: number, vx: number, vy: number

  const speed = 30 + Math.random() * 50

  switch (edge) {
    case 0:
      x = radius + Math.random() * (canvasW - 2 * radius)
      y = -radius
      vx = (Math.random() - 0.5) * speed
      vy = speed * (0.5 + Math.random() * 0.5)
      break
    case 1:
      x = radius + Math.random() * (canvasW - 2 * radius)
      y = canvasH + radius
      vx = (Math.random() - 0.5) * speed
      vy = -speed * (0.5 + Math.random() * 0.5)
      break
    case 2:
      x = -radius
      y = radius + Math.random() * (canvasH - 2 * radius)
      vx = speed * (0.5 + Math.random() * 0.5)
      vy = (Math.random() - 0.5) * speed
      break
    default:
      x = canvasW + radius
      y = radius + Math.random() * (canvasH - 2 * radius)
      vx = -speed * (0.5 + Math.random() * 0.5)
      vy = (Math.random() - 0.5) * speed
      break
  }

  return {
    id: nextId++,
    x, y, vx, vy,
    radius,
    color: BALLOON_COLORS[Math.floor(Math.random() * BALLOON_COLORS.length)],
    char: entry.char,
    pinyin: entry.pinyin,
    alive: true,
    opacity: 0,
    wobblePhase: Math.random() * Math.PI * 2,
    spawnTime: performance.now(),
  }
}

export function updateBalloon(ball: Balloon, dt: number, canvasW: number, canvasH: number): void {
  ball.x += ball.vx * dt
  ball.y += ball.vy * dt

  ball.wobblePhase += dt * 2
  ball.x += Math.sin(ball.wobblePhase) * 0.3
  ball.y += Math.cos(ball.wobblePhase * 0.7) * 0.3

  if (ball.opacity < 1) {
    ball.opacity = Math.min(1, ball.opacity + dt * 2)
  }

  const r = ball.radius
  if (ball.x - r < 0) { ball.x = r; ball.vx = Math.abs(ball.vx) }
  if (ball.x + r > canvasW) { ball.x = canvasW - r; ball.vx = -Math.abs(ball.vx) }
  if (ball.y - r < 0) { ball.y = r; ball.vy = Math.abs(ball.vy) }
  if (ball.y + r > canvasH) { ball.y = canvasH - r; ball.vy = -Math.abs(ball.vy) }
}

export function drawBalloon(
  ctx: CanvasRenderingContext2D,
  ball: Balloon,
  flashUntil = 0,
  now = 0,
): void {
  ctx.save()
  ctx.globalAlpha = ball.opacity

  const grad = ctx.createRadialGradient(
    ball.x - ball.radius * 0.3, ball.y - ball.radius * 0.3, ball.radius * 0.1,
    ball.x, ball.y, ball.radius,
  )
  grad.addColorStop(0, lightenColor(ball.color, 40))
  grad.addColorStop(0.7, ball.color)
  grad.addColorStop(1, darkenColor(ball.color, 30))

  ctx.shadowColor = 'rgba(0,0,0,0.3)'
  ctx.shadowBlur = 12
  ctx.shadowOffsetY = 4

  ctx.beginPath()
  ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2)
  ctx.fillStyle = grad
  ctx.fill()

  ctx.shadowColor = 'transparent'
  const hlGrad = ctx.createRadialGradient(
    ball.x - ball.radius * 0.25, ball.y - ball.radius * 0.35, 0,
    ball.x - ball.radius * 0.25, ball.y - ball.radius * 0.35, ball.radius * 0.5,
  )
  hlGrad.addColorStop(0, 'rgba(255,255,255,0.4)')
  hlGrad.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.beginPath()
  ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2)
  ctx.fillStyle = hlGrad
  ctx.fill()

  if (flashUntil > now) {
    const remain = (flashUntil - now) / 400
    ctx.lineWidth = 6
    ctx.strokeStyle = `rgba(239, 68, 68, ${Math.min(1, remain)})`
    ctx.beginPath()
    ctx.arc(ball.x, ball.y, ball.radius + 3, 0, Math.PI * 2)
    ctx.stroke()
  }

  const fontSize = Math.round(ball.radius * 0.9)
  ctx.font = `bold ${fontSize}px "PingFang SC", "Microsoft YaHei", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#fff'
  ctx.shadowColor = 'rgba(0,0,0,0.5)'
  ctx.shadowBlur = 4
  ctx.fillText(ball.char, ball.x, ball.y + 2)

  ctx.restore()
}

function lightenColor(hex: string, amount: number): string {
  const r = Math.min(255, parseInt(hex.slice(1, 3), 16) + amount)
  const g = Math.min(255, parseInt(hex.slice(3, 5), 16) + amount)
  const b = Math.min(255, parseInt(hex.slice(5, 7), 16) + amount)
  return `rgb(${r},${g},${b})`
}

function darkenColor(hex: string, amount: number): string {
  const r = Math.max(0, parseInt(hex.slice(1, 3), 16) - amount)
  const g = Math.max(0, parseInt(hex.slice(3, 5), 16) - amount)
  const b = Math.max(0, parseInt(hex.slice(5, 7), 16) - amount)
  return `rgb(${r},${g},${b})`
}
