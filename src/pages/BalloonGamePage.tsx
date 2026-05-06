import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import { useApp } from '../context/AppContext'
import { Engine, WIN_SCORE } from '../lib/balloon-game/engine'
import { getCamera } from '../lib/balloon-game/camera'
import type { BalloonEntry } from '../lib/balloon-game/balloon'
import type { PlayerId } from '../lib/balloon-game/collision'
import { CHARACTERS, theme } from '../config/theme'
import type { UltramanCharacter } from '../data/ultramanCharacters'
import UltramanAvatar from '../components/shared/UltramanAvatar'
import { recordGame } from '../lib/balloon-game/leaderboard'

type Status =
  | 'idle'
  | 'select-p1'
  | 'select-p2'
  | 'loading'
  | 'playing'
  | 'ended'
  | 'error'

export default function BalloonGamePage() {
  const navigate = useNavigate()
  const { vocab, isKnownChar } = useApp()
  const playable: BalloonEntry[] = vocab
    .filter(v => !isKnownChar(v.char))
    .map(v => ({ char: v.char, pinyin: v.pinyin }))

  const [status, setStatus] = useState<Status>('idle')
  const [scores, setScores] = useState<[number, number]>([0, 0])
  const [target, setTarget] = useState<BalloonEntry | null>(null)
  const [winner, setWinner] = useState<PlayerId | 'tie' | null>(null)
  const [loadingMsg, setLoadingMsg] = useState('')
  const [error, setError] = useState('')
  const [p1Char, setP1Char] = useState<UltramanCharacter | null>(null)
  const [p2Char, setP2Char] = useState<UltramanCharacter | null>(null)
  const recordedRef = useRef(false)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const engineRef = useRef<Engine | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const cleanup = () => {
    engineRef.current?.stop()
    engineRef.current = null
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
    if (videoRef.current) videoRef.current.srcObject = null
  }

  useEffect(() => () => cleanup(), [])

  const beginSelect = () => {
    setError('')
    setP1Char(null)
    setP2Char(null)
    setStatus('select-p1')
  }

  const onP1Pick = (c: UltramanCharacter) => {
    setP1Char(c)
    setStatus('select-p2')
  }

  const onP2Pick = (c: UltramanCharacter) => {
    setP2Char(c)
    void startGame(p1Char!, c)
  }

  const startGame = async (p1: UltramanCharacter, p2: UltramanCharacter) => {
    setError('')
    setWinner(null)
    setScores([0, 0])
    setTarget(null)
    recordedRef.current = false
    setStatus('loading')
    setLoadingMsg('正在打开摄像头...')

    try {
      const stream = await getCamera()
      streamRef.current = stream
      if (!videoRef.current || !canvasRef.current) {
        throw new Error('页面尚未就绪')
      }
      videoRef.current.srcObject = stream
      await videoRef.current.play()

      const engine = new Engine(
        canvasRef.current,
        videoRef.current,
        playable,
        [p1.fallbackColor, p2.fallbackColor],
        {
          onScoresChange: setScores,
          onTargetChange: setTarget,
          onEnded: (w, finalScores) => {
            setWinner(w)
            setStatus('ended')
            if (!recordedRef.current) {
              recordedRef.current = true
              recordGame(p1.id, finalScores[0], p2.id, finalScores[1])
            }
          },
        },
      )
      engineRef.current = engine
      await engine.init((msg) => setLoadingMsg(msg))
      engine.start()
      setStatus('playing')
    } catch (e) {
      cleanup()
      setError(e instanceof Error ? e.message : String(e))
      setStatus('error')
    }
  }

  const handleReplaySameChars = () => {
    if (!p1Char || !p2Char) return
    if (!engineRef.current) {
      void startGame(p1Char, p2Char)
      return
    }
    setWinner(null)
    setScores([0, 0])
    setTarget(null)
    recordedRef.current = false
    setStatus('playing')
    engineRef.current.start()
  }

  const handleChangeChars = () => {
    cleanup()
    setWinner(null)
    setScores([0, 0])
    setTarget(null)
    setP1Char(null)
    setP2Char(null)
    setStatus('select-p1')
  }

  const handleExit = () => {
    cleanup()
    navigate('/vocab')
  }

  const handleViewHall = () => {
    cleanup()
    navigate('/heroes')
  }

  const isNative = Capacitor.isNativePlatform()
  const tooFewChars = playable.length < 2

  return (
    <div className="fixed inset-0 z-50 bg-[#0a0a1e] overflow-hidden">
      <video ref={videoRef} className="hidden" playsInline muted />
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {(status === 'playing' || status === 'ended') && (
        <div className="absolute top-0 left-0 right-0 z-10 flex items-start justify-between p-4 pointer-events-none">
          <button
            onClick={handleExit}
            className="pointer-events-auto px-3 py-2 rounded-full bg-black/40 text-white text-sm font-bold backdrop-blur active:scale-95"
          >
            ← 返回
          </button>

          <div className="flex items-center gap-4">
            {p1Char && (
              <PlayerHud character={p1Char} hand="左手" score={scores[0]} />
            )}
            {target && status === 'playing' && (
              <button
                onClick={() => engineRef.current?.speakTarget()}
                className="pointer-events-auto px-5 py-2 rounded-2xl bg-white/10 backdrop-blur text-white text-center active:scale-95"
              >
                <div className="text-3xl font-black leading-tight">{target.char}</div>
                <div className="text-xs opacity-80">{target.pinyin} 🔊</div>
              </button>
            )}
            {p2Char && (
              <PlayerHud character={p2Char} hand="右手" score={scores[1]} />
            )}
          </div>

          <div className="w-16" />
        </div>
      )}

      {status === 'idle' && (
        <CenterPanel>
          <div className="space-y-5 text-center max-w-md">
            <div className="text-5xl">🎈</div>
            <h1 className="text-3xl font-black text-white">听音抓气球</h1>
            <p className="text-white/70 text-sm leading-relaxed">
              听到字 → 用手伸到镜头前碰到对应气球<br />
              先抓到 {WIN_SCORE} 个的玩家获胜
            </p>
            <p className="text-white/60 text-xs leading-relaxed">
              <span className="font-bold text-white">双人对战</span>：先选两个奥特曼，<br />
              一人用左手，一人用右手
            </p>
            {isNative ? (
              <p className="text-amber-300 text-sm">请在浏览器里打开使用</p>
            ) : tooFewChars ? (
              <p className="text-amber-300 text-sm">至少需要 2 个生字才能开始</p>
            ) : (
              <>
                <button
                  onClick={beginSelect}
                  className="px-8 py-3 rounded-full bg-[var(--color-primary)] text-white text-lg font-black active:scale-95 shadow-lg"
                >
                  选角色开始
                </button>
                <p className="text-white/40 text-xs pt-1">战绩可在 {theme.labels.heroHall} 查看</p>
              </>
            )}
          </div>
        </CenterPanel>
      )}

      {(status === 'select-p1' || status === 'select-p2') && (
        <CenterPanel>
          <CharacterPicker
            title={status === 'select-p1' ? 'P1 请选你的奥特曼' : 'P2 请选你的奥特曼'}
            subtitle={status === 'select-p1' ? '左手玩家' : '右手玩家'}
            disabledIds={status === 'select-p2' && p1Char ? [p1Char.id] : []}
            onPick={status === 'select-p1' ? onP1Pick : onP2Pick}
            onCancel={() => setStatus('idle')}
          />
        </CenterPanel>
      )}

      {status === 'loading' && (
        <CenterPanel>
          <div className="text-center space-y-4">
            <div className="text-5xl animate-pulse">🤲</div>
            <p className="text-white text-base">{loadingMsg || '加载中...'}</p>
            <p className="text-white/50 text-xs">第一次加载需要下载 5–10MB 模型</p>
          </div>
        </CenterPanel>
      )}

      {status === 'error' && (
        <CenterPanel>
          <div className="text-center space-y-4 max-w-md">
            <div className="text-5xl">⚠️</div>
            <p className="text-white whitespace-pre-line">{error}</p>
            <div className="flex gap-3 justify-center">
              {p1Char && p2Char && (
                <button
                  onClick={() => void startGame(p1Char, p2Char)}
                  className="px-6 py-2 rounded-full bg-[var(--color-primary)] text-white font-bold active:scale-95"
                >
                  重试
                </button>
              )}
              <button
                onClick={handleExit}
                className="px-6 py-2 rounded-full bg-white/10 text-white font-bold active:scale-95"
              >
                返回
              </button>
            </div>
          </div>
        </CenterPanel>
      )}

      {status === 'ended' && winner !== null && p1Char && p2Char && (
        <CenterPanel>
          <div className="text-center space-y-5 max-w-md">
            <div className="text-6xl">{winner === 'tie' ? '🤝' : '🏆'}</div>
            {winner === 'tie' ? (
              <h2 className="text-3xl font-black text-white">平局！</h2>
            ) : (
              <div className="space-y-2">
                <div className="flex justify-center">
                  <UltramanAvatar character={winner === 0 ? p1Char : p2Char} size="lg" />
                </div>
                <h2
                  className="text-3xl font-black"
                  style={{ color: (winner === 0 ? p1Char : p2Char).fallbackColor }}
                >
                  {(winner === 0 ? p1Char : p2Char).name} 获胜！
                </h2>
              </div>
            )}
            <div className="flex justify-center items-center gap-4 text-white">
              <ResultPlayer character={p1Char} score={scores[0]} hand="左手" />
              <span className="text-white/40 text-xl font-bold">vs</span>
              <ResultPlayer character={p2Char} score={scores[1]} hand="右手" />
            </div>
            <div className="flex flex-wrap gap-3 justify-center pt-2">
              <button
                onClick={handleReplaySameChars}
                className="px-5 py-2.5 rounded-full bg-[var(--color-primary)] text-white font-black active:scale-95"
              >
                再来一局
              </button>
              <button
                onClick={handleChangeChars}
                className="px-5 py-2.5 rounded-full bg-white/15 text-white font-bold active:scale-95"
              >
                换角色
              </button>
              <button
                onClick={handleViewHall}
                className="px-5 py-2.5 rounded-full bg-white/15 text-white font-bold active:scale-95"
              >
                🏆 {theme.labels.heroHall}
              </button>
              <button
                onClick={handleExit}
                className="px-5 py-2.5 rounded-full bg-white/10 text-white font-bold active:scale-95"
              >
                返回
              </button>
            </div>
          </div>
        </CenterPanel>
      )}

    </div>
  )
}

function CenterPanel({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/60 backdrop-blur-sm overflow-y-auto py-6">
      {children}
    </div>
  )
}

function PlayerHud({ character, hand, score }: { character: UltramanCharacter; hand: string; score: number }) {
  return (
    <div
      className="flex items-center gap-2 px-3 py-1.5 rounded-2xl text-white shadow-lg"
      style={{ background: character.fallbackColor }}
    >
      <UltramanAvatar character={character} size="sm" />
      <div className="text-left">
        <div className="text-[10px] leading-tight opacity-80">{hand}</div>
        <div className="text-2xl font-black leading-tight tabular-nums">
          {score}
          <span className="text-xs opacity-60">/{WIN_SCORE}</span>
        </div>
      </div>
    </div>
  )
}

function ResultPlayer({ character, score, hand }: { character: UltramanCharacter; score: number; hand: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <UltramanAvatar character={character} size="md" />
      <div className="text-xs text-white/60">{hand}</div>
      <div
        className="text-3xl font-black tabular-nums"
        style={{ color: character.fallbackColor }}
      >
        {score}
      </div>
    </div>
  )
}

function CharacterPicker({
  title,
  subtitle,
  disabledIds,
  onPick,
  onCancel,
}: {
  title: string
  subtitle: string
  disabledIds: string[]
  onPick: (c: UltramanCharacter) => void
  onCancel: () => void
}) {
  return (
    <div className="space-y-4 max-w-2xl px-4">
      <div className="text-center space-y-1">
        <h2 className="text-2xl font-black text-white">{title}</h2>
        <p className="text-white/60 text-sm">{subtitle}</p>
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
        {CHARACTERS.map(c => {
          const disabled = disabledIds.includes(c.id)
          return (
            <button
              key={c.id}
              disabled={disabled}
              onClick={() => onPick(c)}
              className={`flex flex-col items-center gap-1.5 p-2 rounded-2xl transition-all ${
                disabled ? 'opacity-30 cursor-not-allowed' : 'bg-white/5 hover:bg-white/15 active:scale-95'
              }`}
              style={!disabled ? { boxShadow: `0 0 0 2px ${c.fallbackColor}40` } : undefined}
            >
              <UltramanAvatar character={c} size="md" />
              <span className="text-white text-xs font-bold">{c.shortName}</span>
            </button>
          )
        })}
      </div>
      <div className="flex justify-center pt-2">
        <button
          onClick={onCancel}
          className="px-5 py-2 rounded-full bg-white/10 text-white text-sm active:scale-95"
        >
          取消
        </button>
      </div>
    </div>
  )
}

