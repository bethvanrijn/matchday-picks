const KEY = process.env.THESPORTSDB_KEY || '3'
const LEAGUE = process.env.THESPORTSDB_LEAGUE
const SEASON = process.env.THESPORTSDB_SEASON
const BASE = process.env.THESPORTSDB_BASE || 'https://www.thesportsdb.com/api/v1/json'

// strStatus values that mean the match is over.
const FINISHED = new Set(['FT', 'AET', 'PEN', 'Match Finished', 'AOT'])

export type Fixture = {
  fixtureId: number // idEvent
  date: string // kickoff ISO (used to match by day)
  homeName: string
  awayName: string
  status: string
  finished: boolean
  homeScore: number | null
  awayScore: number | null
  homePenalties: number | null
  awayPenalties: number | null
}

type RawEvent = {
  idEvent: string
  strSeason?: string
  idLeague: string
  strTimestamp: string | null
  dateEvent: string | null
  strHomeTeam: string
  strAwayTeam: string
  intHomeScore: string | null
  intAwayScore: string | null
  strStatus: string | null
}

const toInt = (v: string | null): number | null => {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

async function fetchDay(day: string): Promise<RawEvent[]> {
  if (!LEAGUE) throw new Error('Configure THESPORTSDB_LEAGUE before syncing results')
  const url = `${BASE}/${KEY}/eventsday.php?d=${encodeURIComponent(day)}&l=${encodeURIComponent(LEAGUE)}`
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) {
    throw new Error(`TheSportsDB ${res.status} for ${day}: ${await res.text()}`)
  }
  const body = (await res.json()) as { events: RawEvent[] | null }
  // The `l` filter is unreliable on the free tier, so also filter by idLeague.
  return (body.events || []).filter((e) => e.idLeague === LEAGUE && (!SEASON || e.strSeason === SEASON))
}

function normalize(e: RawEvent): Fixture {
  const status = e.strStatus || ''
  return {
    fixtureId: Number(e.idEvent),
    date: e.strTimestamp || `${e.dateEvent}T00:00:00+00:00`,
    homeName: e.strHomeTeam,
    awayName: e.strAwayTeam,
    status,
    finished: FINISHED.has(status),
    homeScore: toInt(e.intHomeScore),
    awayScore: toInt(e.intAwayScore),
    // No penalty field on the free tier.
    homePenalties: null,
    awayPenalties: null,
  }
}

// Fetch and normalize fixtures for the given UTC days (deduped). Days are
// fetched sequentially to stay gentle on the free-tier rate limit. A failed day
// (e.g. a 429 rate-limit) is skipped rather than failing the whole run — those
// matches just sync on a later run, or get entered by hand. Throws only if
// every day failed (so a totally broken feed still surfaces).
export async function fetchFixturesForDays(
  days: string[]
): Promise<{ fixtures: Fixture[]; failedDays: number }> {
  const unique = [...new Set(days)]
  const out: Fixture[] = []
  let failedDays = 0
  let lastError: unknown = null
  for (const day of unique) {
    try {
      const events = await fetchDay(day)
      for (const e of events) out.push(normalize(e))
    } catch (e) {
      failedDays++
      lastError = e
    }
  }
  if (failedDays === unique.length && unique.length > 0) {
    throw lastError instanceof Error ? lastError : new Error(String(lastError))
  }
  return { fixtures: out, failedDays }
}
