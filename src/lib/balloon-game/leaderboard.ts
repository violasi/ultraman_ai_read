import { KEYS, getItem, setItem } from '../storage'
import { CHARACTERS } from '../../config/theme'

export interface LeaderboardEntry {
  characterId: string
  wins: number
  losses: number
  ties: number
  gamesPlayed: number
  totalScore: number
  lastPlayed: string
}

const KEY = KEYS.BALLOON_LEADERBOARD

function emptyEntry(characterId: string): LeaderboardEntry {
  return {
    characterId,
    wins: 0,
    losses: 0,
    ties: 0,
    gamesPlayed: 0,
    totalScore: 0,
    lastPlayed: '',
  }
}

export function getLeaderboard(): LeaderboardEntry[] {
  return getItem<LeaderboardEntry[]>(KEY, [])
}

function saveLeaderboard(entries: LeaderboardEntry[]): void {
  setItem(KEY, entries)
}

function upsert(entries: LeaderboardEntry[], characterId: string): LeaderboardEntry {
  let found = entries.find(e => e.characterId === characterId)
  if (!found) {
    found = emptyEntry(characterId)
    entries.push(found)
  }
  return found
}

export function recordGame(
  p1CharacterId: string,
  p1Score: number,
  p2CharacterId: string,
  p2Score: number,
): void {
  const entries = getLeaderboard()
  const now = new Date().toISOString()
  const a = upsert(entries, p1CharacterId)
  const b = upsert(entries, p2CharacterId)

  a.gamesPlayed += 1
  b.gamesPlayed += 1
  a.totalScore += p1Score
  b.totalScore += p2Score
  a.lastPlayed = now
  b.lastPlayed = now

  if (p1Score > p2Score) { a.wins += 1; b.losses += 1 }
  else if (p2Score > p1Score) { b.wins += 1; a.losses += 1 }
  else { a.ties += 1; b.ties += 1 }

  saveLeaderboard(entries)
}

/** Sort: wins desc, then totalScore desc, then gamesPlayed desc. */
export function sortedLeaderboard(): LeaderboardEntry[] {
  const all = getLeaderboard()
  const seen = new Set(all.map(e => e.characterId))
  for (const c of CHARACTERS) {
    if (!seen.has(c.id)) all.push(emptyEntry(c.id))
  }
  return all.sort((x, y) => {
    if (y.wins !== x.wins) return y.wins - x.wins
    if (y.totalScore !== x.totalScore) return y.totalScore - x.totalScore
    return y.gamesPlayed - x.gamesPlayed
  })
}

/** Returns stats for a single character, or zero entry if never played. */
export function getEntryFor(characterId: string): LeaderboardEntry {
  const all = getLeaderboard()
  return all.find(e => e.characterId === characterId) ?? emptyEntry(characterId)
}

