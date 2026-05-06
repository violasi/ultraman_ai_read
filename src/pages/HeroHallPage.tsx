import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { getCharacterById } from '../config/theme'
import type { ThemeCharacter } from '../config/theme'
import UltramanAvatar from '../components/shared/UltramanAvatar'
import { getEntryFor } from '../lib/balloon-game/leaderboard'

interface RankedHero {
  id: string
  character: ThemeCharacter
  readingDays: number
  balloonWins: number
  cardCount: number
  score: number
  stars: number
}

function getScore(h: Pick<RankedHero, 'readingDays' | 'balloonWins' | 'cardCount'>): number {
  return h.readingDays * 2 + h.balloonWins + h.cardCount * 5
}

function starsFor(score: number): number {
  if (score >= 30) return 5
  if (score >= 20) return 4
  if (score >= 10) return 3
  if (score >= 5) return 2
  if (score >= 1) return 1
  return 0
}

export default function HeroHallPage() {
  const { heroStats, rewardCards } = useApp()
  const navigate = useNavigate()

  const ranked: RankedHero[] = heroStats
    .map(hero => {
      const character = getCharacterById(hero.id)
      if (!character) return null
      const balloon = getEntryFor(hero.id)
      const readingDays = hero.daysAccompanied
      const balloonWins = balloon.wins
      const cardCount = rewardCards.filter(c => c.heroId === hero.id).length
      const score = getScore({ readingDays, balloonWins, cardCount })
      return {
        id: hero.id,
        character,
        readingDays,
        balloonWins,
        cardCount,
        score,
        stars: starsFor(score),
      }
    })
    .filter((h): h is RankedHero => h !== null)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      if (b.readingDays !== a.readingDays) return b.readingDays - a.readingDays
      if (b.balloonWins !== a.balloonWins) return b.balloonWins - a.balloonWins
      return b.cardCount - a.cardCount
    })

  return (
    <div
      className="-mx-4 md:-mx-12 lg:-mx-24 -mt-5 px-3 md:px-12 lg:px-24 pt-6 pb-6"
      style={{
        background: 'linear-gradient(180deg,#fff7e8 0%,#fff2dc 45%,#fef8ef 100%)',
      }}
    >
      <div className="text-center">
        <h2
          className="text-[22px] font-black"
          style={{ color: '#5b3414', textShadow: '0 2px 0 rgba(255,255,255,.8)' }}
        >
          🏆 奥特英雄榜
        </h2>
        <p className="text-[13px] mt-1" style={{ color: '#9b6a2f' }}>
          谁是今天最闪耀的英雄？
        </p>
      </div>

      <div className="mt-6 space-y-2">
        {ranked.map((hero, idx) => (
          <HeroRow
            key={hero.id}
            rank={idx + 1}
            hero={hero}
            onClick={() => navigate(`/heroes/${hero.id}`)}
          />
        ))}
      </div>
    </div>
  )
}

function HeroRow({ rank, hero, onClick }: { rank: number; hero: RankedHero; onClick: () => void }) {
  const tier = TIER_STYLES[rank] ?? TIER_STYLES.default
  const isChampion = rank === 1
  const dim = hero.score === 0

  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 rounded-3xl active:scale-[0.99] transition-transform text-left ${
        isChampion ? 'p-3.5' : 'p-2.5'
      } ${dim ? 'opacity-55' : ''}`}
      style={{
        background: tier.bg,
        border: `${isChampion ? 3 : 2}px solid ${tier.border}`,
        boxShadow: isChampion
          ? '0 10px 22px rgba(255, 174, 41, .35), inset 0 2px 0 rgba(255,255,255,.65)'
          : '0 6px 14px rgba(117, 78, 30, .12)',
        minHeight: isChampion ? 100 : 78,
      }}
    >
      <RankBadge rank={rank} />
      <AvatarWrap character={hero.character} big={isChampion} dim={dim} />
      <div className="flex-1 min-w-0 flex flex-col gap-1.5">
        <div className="flex items-center gap-2 flex-wrap">
          <h3
            className={`font-black truncate ${isChampion ? 'text-xl' : 'text-base'}`}
            style={{ color: isChampion ? '#5b3414' : '#263244' }}
          >
            {hero.character.shortName}
          </h3>
          {isChampion && (
            <span
              className="text-[10px] font-black px-2 py-0.5 rounded-full whitespace-nowrap"
              style={{ background: '#fff5d4', color: '#a36b00', border: '1px solid #f0c247' }}
            >
              今日冠军
            </span>
          )}
          {hero.stars > 0 && <Stars n={hero.stars} dim={dim} />}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <Pill icon="📖" value={`${hero.readingDays}天`} />
          <Pill icon="🎈" value={`${hero.balloonWins}胜`} />
          <Pill icon="🃏" value={hero.cardCount} />
        </div>
      </div>
    </button>
  )
}

function RankBadge({ rank }: { rank: number }) {
  if (rank <= 3) {
    const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : '🥉'
    return <div className={`w-9 text-center shrink-0 ${rank === 1 ? 'text-3xl' : 'text-2xl'} leading-none`}>{medal}</div>
  }
  return (
    <div className="w-9 shrink-0 flex justify-center">
      <div
        className="w-8 h-8 rounded-full flex items-center justify-center text-base font-black"
        style={{ background: '#f1f5f9', color: '#8a9aad' }}
      >
        {rank}
      </div>
    </div>
  )
}

function AvatarWrap({ character, big, dim }: { character: ThemeCharacter; big: boolean; dim: boolean }) {
  const wrapSize = big ? 72 : 60
  return (
    <div
      className="rounded-full shrink-0 flex items-center justify-center"
      style={{
        width: wrapSize,
        height: wrapSize,
        background: 'rgba(255,255,255,.78)',
        boxShadow: 'inset 0 2px 6px rgba(255,255,255,.8), 0 4px 10px rgba(0,0,0,.1)',
      }}
    >
      <UltramanAvatar character={character} size={big ? 'lg' : 'md'} dimmed={dim} />
    </div>
  )
}

function Stars({ n, dim }: { n: number; dim: boolean }) {
  if (dim) return null
  return (
    <span className="text-[13px] tracking-wide leading-none" aria-label={`${n} 星`}>
      {'⭐'.repeat(n)}
    </span>
  )
}

function Pill({ icon, value }: { icon: string; value: string | number }) {
  return (
    <span
      className="inline-flex items-center justify-center gap-0.5 h-7 px-2.5 rounded-full text-[14px] font-black whitespace-nowrap"
      style={{
        background: 'rgba(255,255,255,.78)',
        color: '#4b5563',
        boxShadow: 'inset 0 -1px 0 rgba(0,0,0,.06)',
        minWidth: 56,
      }}
    >
      <span>{icon}</span>
      <span>{value}</span>
    </span>
  )
}

const TIER_STYLES: Record<number | 'default', { bg: string; border: string }> = {
  1: {
    bg: 'linear-gradient(135deg, #fff3a8 0%, #ffd45c 45%, #ffb83d 100%)',
    border: '#ffcf48',
  },
  2: {
    bg: 'linear-gradient(135deg, #f8fbff 0%, #dfe9f7 100%)',
    border: '#c7d6ea',
  },
  3: {
    bg: 'linear-gradient(135deg, #fff1e6 0%, #ffcfa8 100%)',
    border: '#eeb27d',
  },
  default: {
    bg: 'rgba(255,255,255,.86)',
    border: 'rgba(255, 214, 143, .55)',
  },
}
