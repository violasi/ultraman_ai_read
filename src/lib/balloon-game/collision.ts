import type { HandData } from './handTracker'
import type { Balloon } from './balloon'

export type PlayerId = 0 | 1
export interface Hit { ball: Balloon; playerId: PlayerId }

const TOUCH_PADDING = 40
const COOLDOWN_MS = 300

const lastTouchTime = new Map<number, number>()

export function handToPlayerId(hand: HandData): PlayerId {
  return hand.handedness === 'Left' ? 0 : 1
}

export function checkCollisions(
  hands: HandData[],
  balls: Balloon[],
  now: number,
): Hit[] {
  const hits: Hit[] = []

  for (const hand of hands) {
    const playerId = handToPlayerId(hand)
    const checkPoints = hand.landmarks

    for (const ball of balls) {
      if (!ball.alive) continue

      const last = lastTouchTime.get(ball.id)
      if (last && now - last < COOLDOWN_MS) continue

      for (const point of checkPoints) {
        const dx = point.x - ball.x
        const dy = point.y - ball.y
        const dist = Math.sqrt(dx * dx + dy * dy)

        if (dist < ball.radius + TOUCH_PADDING) {
          lastTouchTime.set(ball.id, now)
          hits.push({ ball, playerId })
          break
        }
      }
    }
  }

  if (lastTouchTime.size > 100) {
    for (const [id, time] of lastTouchTime) {
      if (now - time > 5000) lastTouchTime.delete(id)
    }
  }

  return hits
}
