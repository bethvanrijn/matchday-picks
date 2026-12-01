import { hasPlaceholderTeams } from './match-utils'

type Leg = {
  homeTeam: string
  awayTeam: string
  homeFlag: string | null
  awayFlag: string | null
  homeScore: number | null
  awayScore: number | null
  homePenalties: number | null
  awayPenalties: number | null
  status: string
}

function knockoutOutcome(m: Leg): {
  winner: { team: string
  flag: string | null }
  loser: { team: string
  flag: string | null }
} | null {
  if (hasPlaceholderTeams(m) || m.status !== 'finished' || m.homeScore == null || m.awayScore == null) {
    return null
  }
  const home = { team: m.homeTeam, flag: m.homeFlag }
  const away = { team: m.awayTeam, flag: m.awayFlag }

  let homeWins: boolean
  if (m.homeScore !== m.awayScore) {
    homeWins = m.homeScore > m.awayScore
  } else if (m.homePenalties != null && m.awayPenalties != null) {
    if (m.homePenalties === m.awayPenalties) return null
    homeWins = m.homePenalties > m.awayPenalties
  } else {
    return null
  }
  return homeWins
    ? { winner: home, loser: away }
    : { winner: away, loser: home }
}

// IDs in a two-leg reference are in playing order. Penalties belong to leg two.
export function resolveResultSlot(label: string, matches: Map<number, Leg>) {
  const ref = /^(Ganador|Perdedor) (?:Partido (\d+)|Llave (\d+)\/(\d+))$/.exec(label)
  if (!ref) return null
  const last = matches.get(Number(ref[2] ?? ref[4]))
  if (!last) return null
  let result = last
  if (ref[3]) {
    const first = matches.get(Number(ref[3]))
    if (!first || first.status !== 'finished' || first.homeScore == null || first.awayScore == null ||
        last.homeScore == null || last.awayScore == null ||
        first.homeTeam !== last.awayTeam || first.awayTeam !== last.homeTeam) return null
    result = { ...last, homeScore: last.homeScore + first.awayScore, awayScore: last.awayScore + first.homeScore }
  }
  const outcome = knockoutOutcome(result)
  return outcome?.[ref[1] === 'Ganador' ? 'winner' : 'loser'] ?? null
}
