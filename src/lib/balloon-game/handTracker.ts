import { HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision'

export interface Point {
  x: number
  y: number
}

export type Handedness = 'Left' | 'Right'

export interface HandData {
  landmarks: Point[]
  fingerTips: Point[]
  palmCenter: Point
  isGrabbing: boolean
  handedness: Handedness
}

export const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17],
]

export class HandTracker {
  private handLandmarker: HandLandmarker | null = null
  private canvasW = 0
  private canvasH = 0

  setCanvasSize(w: number, h: number): void {
    this.canvasW = w
    this.canvasH = h
  }

  async init(onProgress?: (msg: string) => void): Promise<void> {
    onProgress?.('加载 WASM 运行时...')
    const vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm',
    )

    onProgress?.('加载手势识别模型...')

    const LOCAL_MODEL = '/models/hand_landmarker.task'
    const CDN_MODEL =
      'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task'

    let modelBuffer: Uint8Array
    try {
      modelBuffer = await fetchWithProgress(CDN_MODEL, (pct) => {
        onProgress?.(`下载手势识别模型... ${pct}%`)
      })
    } catch {
      onProgress?.('CDN 不可达，尝试本地模型...')
      modelBuffer = await fetchWithProgress(LOCAL_MODEL, (pct) => {
        onProgress?.(`加载手势识别模型... ${pct}%`)
      })
    }

    onProgress?.('初始化模型...')

    try {
      this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetBuffer: modelBuffer,
          delegate: 'GPU',
        },
        numHands: 2,
        runningMode: 'VIDEO',
      })
    } catch {
      onProgress?.('GPU 不可用，使用 CPU 模式...')
      this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetBuffer: modelBuffer,
          delegate: 'CPU',
        },
        numHands: 2,
        runningMode: 'VIDEO',
      })
    }
  }

  detect(video: HTMLVideoElement, timestamp: number): HandData[] {
    if (!this.handLandmarker || video.readyState < 2) return []

    const result = this.handLandmarker.detectForVideo(video, timestamp)
    if (!result.landmarks || result.landmarks.length === 0) return []

    return result.landmarks.map((lms, idx) => {
      const landmarks: Point[] = lms.map((lm) => ({
        x: this.canvasW - lm.x * this.canvasW,
        y: lm.y * this.canvasH,
      }))

      // MediaPipe HandLandmarker assumes selfie-mode input, so its 'Left'/'Right' labels
      // already match the user's own left/right hand. Use them directly.
      const handedness: Handedness =
        (result.handednesses?.[idx]?.[0]?.categoryName as Handedness | undefined) ?? 'Left'

      const fingerTips = [landmarks[4], landmarks[8], landmarks[12], landmarks[16], landmarks[20]]

      const palmIndices = [0, 5, 9, 13, 17]
      const palmCenter: Point = {
        x: palmIndices.reduce((s, i) => s + landmarks[i].x, 0) / palmIndices.length,
        y: palmIndices.reduce((s, i) => s + landmarks[i].y, 0) / palmIndices.length,
      }

      const avgTipDist =
        fingerTips.reduce((s, tip) => {
          const dx = tip.x - palmCenter.x
          const dy = tip.y - palmCenter.y
          return s + Math.sqrt(dx * dx + dy * dy)
        }, 0) / fingerTips.length

      const grabThreshold = this.canvasH * 0.12
      const isGrabbing = avgTipDist < grabThreshold

      return { landmarks, fingerTips, palmCenter, isGrabbing, handedness }
    })
  }
}

export function drawHandSkeleton(
  ctx: CanvasRenderingContext2D,
  hand: HandData,
  color: string,
): void {
  ctx.save()

  ctx.strokeStyle = withAlpha(color, 0.6)
  ctx.lineWidth = 2
  for (const [a, b] of HAND_CONNECTIONS) {
    const pa = hand.landmarks[a]
    const pb = hand.landmarks[b]
    ctx.beginPath()
    ctx.moveTo(pa.x, pa.y)
    ctx.lineTo(pb.x, pb.y)
    ctx.stroke()
  }

  for (let i = 0; i < hand.landmarks.length; i++) {
    const p = hand.landmarks[i]
    const isTip = [4, 8, 12, 16, 20].includes(i)
    ctx.beginPath()
    ctx.arc(p.x, p.y, isTip ? 8 : 4, 0, Math.PI * 2)
    ctx.fillStyle = isTip ? withAlpha(color, 0.9) : withAlpha(color, 0.7)
    ctx.fill()
  }

  if (hand.isGrabbing) {
    ctx.beginPath()
    ctx.arc(hand.palmCenter.x, hand.palmCenter.y, 20, 0, Math.PI * 2)
    ctx.strokeStyle = withAlpha(color, 0.8)
    ctx.lineWidth = 3
    ctx.stroke()
  }

  ctx.restore()
}

function withAlpha(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `rgba(${r},${g},${b},${alpha})`
}

async function fetchWithProgress(
  url: string,
  onProgress: (pct: number) => void,
): Promise<Uint8Array> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const contentLength = Number(response.headers.get('Content-Length') || 0)

  if (!response.body || !contentLength) {
    const buf = await response.arrayBuffer()
    onProgress(100)
    return new Uint8Array(buf)
  }

  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let received = 0

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    received += value.length
    onProgress(Math.round((received / contentLength) * 100))
  }

  const result = new Uint8Array(received)
  let offset = 0
  for (const chunk of chunks) {
    result.set(chunk, offset)
    offset += chunk.length
  }
  return result
}
