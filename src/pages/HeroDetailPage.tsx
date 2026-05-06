import { useParams, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { useApp } from '../context/AppContext'
import { getCharacterById, theme } from '../config/theme'
import UltramanAvatar from '../components/shared/UltramanAvatar'
import { getEntryFor } from '../lib/balloon-game/leaderboard'

export default function HeroDetailPage() {
  const { heroId } = useParams<{ heroId: string }>()
  const navigate = useNavigate()
  const { heroStats, getRewardCardsForHero } = useApp()
  const [viewingCard, setViewingCard] = useState<string | null>(null)

  const character = heroId ? getCharacterById(heroId) : undefined
  const stat = heroStats.find(h => h.id === heroId)
  const cards = heroId ? getRewardCardsForHero(heroId) : []
  const balloon = heroId ? getEntryFor(heroId) : null

  if (!character || !heroId) {
    return (
      <div className="py-12 text-center text-gray-400">
        <p>{theme.labels.notFoundHero}</p>
        <button onClick={() => navigate('/heroes')} className="mt-4 text-[var(--color-primary)] font-bold">
          {theme.labels.backToHall}
        </button>
      </div>
    )
  }

  const nextCardAt = (cards.length + 1) * 3
  const daysToNext = nextCardAt - (stat?.daysAccompanied ?? 0)

  return (
    <div className="space-y-6 py-2 pb-8">
      {/* Back button */}
      <button
        onClick={() => navigate('/heroes')}
        className="text-sm text-gray-500 font-bold flex items-center gap-1"
      >
        {theme.labels.backToHall}
      </button>

      {/* Hero info */}
      <div className="flex flex-col items-center gap-3">
        <UltramanAvatar character={character} size="lg" />
        <h2 className="text-xl font-black text-gray-800">{character.name}</h2>
        <div className="bg-[var(--color-primary)]/10 text-[var(--color-primary)] text-sm font-bold px-4 py-1.5 rounded-full">
          陪伴了 {stat?.daysAccompanied ?? 0} 天
        </div>
      </div>

      {/* Next card progress */}
      {daysToNext > 0 && (
        <div className="bg-[var(--color-bg-warm)] rounded-2xl p-4 border border-[var(--color-border)]">
          <p className="text-sm text-gray-600 text-center">
            再陪伴 <span className="text-[var(--color-primary)] font-black">{daysToNext}</span> 天就能获得下一张卡片！
          </p>
          <div className="mt-2 h-2 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-[var(--color-primary)] rounded-full transition-all"
              style={{ width: `${Math.min(100, ((stat?.daysAccompanied ?? 0) % 3) / 3 * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Balloon game stats — wins-focused, positive only */}
      {balloon && balloon.gamesPlayed > 0 && (
        <div className="bg-[var(--color-bg-warm)] rounded-2xl p-4 border border-[var(--color-border)] space-y-3">
          <h3 className="text-base font-black text-gray-800">🎈 打气球战绩</h3>
          <div className="flex items-center justify-around text-center">
            <BalloonStat icon="🎈" value={balloon.wins} label="胜利" highlight />
            <BalloonStat icon="🎯" value={balloon.totalScore} label="抓到气球" />
            <BalloonStat icon="🎮" value={balloon.gamesPlayed} label="场次" />
          </div>
          {balloon.lastPlayed && (
            <p className="text-xs text-gray-400 text-center pt-1 border-t border-[var(--color-border)]">
              上次游玩：{balloon.lastPlayed.slice(0, 10)}
            </p>
          )}
        </div>
      )}

      {/* Reward cards */}
      <div>
        <h3 className="text-base font-black text-gray-800 mb-3">
          🃏 奖励卡片 ({cards.length})
        </h3>

        {cards.length === 0 ? (
          <div className="bg-[var(--color-bg-warm)] rounded-2xl p-8 border border-[var(--color-border)] text-center">
            <span className="text-4xl">🎴</span>
            <p className="text-sm text-gray-400 mt-2">还没有获得卡片，继续加油！</p>
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
            {cards.map(card => (
              <CardThumbnail
                key={card.level}
                imageUrl={card.imageUrl}
                level={card.level}
                heroName={character.shortName}
                onView={() => setViewingCard(card.imageUrl)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Full-screen card viewer */}
      {viewingCard && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-6"
          onClick={() => setViewingCard(null)}
        >
          <CardImage
            src={viewingCard}
            alt="奖励卡片"
            className="max-w-full max-h-[80vh] rounded-2xl shadow-2xl object-contain"
          />
        </div>
      )}
    </div>
  )
}

function BalloonStat({ icon, value, label, highlight = false }: { icon: string; value: number; label: string; highlight?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      <div className="text-2xl">{icon}</div>
      <div className={`text-2xl font-black tabular-nums ${highlight ? 'text-[var(--color-primary)]' : 'text-gray-700'}`}>
        {value}
      </div>
      <div className="text-[10px] text-gray-400 font-bold">{label}</div>
    </div>
  )
}

function CardThumbnail({ imageUrl, level, heroName, onView }: {
  imageUrl: string
  level: number
  heroName: string
  onView: () => void
}) {
  const [imgError, setImgError] = useState(false)

  return (
    <div
      className="bg-white rounded-2xl border border-[var(--color-border)] shadow-sm overflow-hidden cursor-pointer active:scale-95 transition-transform"
      onClick={onView}
    >
      <div className="aspect-square flex items-center justify-center bg-[var(--color-bg-warm)]">
        {!imgError ? (
          <img
            src={imageUrl}
            alt={`${heroName} 卡片 ${level}`}
            className="w-full h-full object-contain"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="flex flex-col items-center gap-1 text-gray-300">
            <span className="text-4xl">🃏</span>
            <span className="text-[10px]">卡片待解锁</span>
          </div>
        )}
      </div>
      <div className="px-3 py-2 text-center">
        <p className="text-xs font-bold text-gray-600">第{level}张卡片</p>
      </div>
    </div>
  )
}

function CardImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [imgError, setImgError] = useState(false)

  if (imgError) {
    return (
      <div className={`bg-[var(--color-bg-warm)] rounded-2xl p-12 flex flex-col items-center gap-3 text-gray-400 ${className}`}>
        <span className="text-6xl">🃏</span>
        <span className="text-sm">卡片图片待补充</span>
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => setImgError(true)}
    />
  )
}
