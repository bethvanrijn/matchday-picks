import { db } from '@/lib/db'
import { matches as matchesTable } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import { isPlaceholderTeam } from '@/lib/match-utils'
import { simulateGroups, simulateKnockouts } from '@/lib/simulation'

import { resolveResultSlot } from './knockout'

type SlotPatch = { homeTeam?: string; homeFlag?: string | null; awayTeam?: string; awayFlag?: string | null }

/**
 * Recompute knockout team assignments from current results and persist any
 * newly resolved slots. Safe to call repeatedly and after every result update.
 * Returns the ids of matches whose teams changed.
 */
export async function resolveBracket(): Promise<number[]> {
  const rows = await db.select().from(matchesTable)
  const byId = new Map(rows.map((m) => [m.id, { ...m }]))
  // Accumulated patches per match id; applied to the in-memory copy as we go
  // so chained rounds (final depends on semis depends on quarters) resolve in
  // a single fixpoint loop.
  const patches = new Map<number, SlotPatch>()

  const applyPatch = (id: number, patch: SlotPatch) => {
    const m = byId.get(id)
    if (!m) return
    const existing = patches.get(id) ?? {}
    Object.assign(existing, patch)
    patches.set(id, existing)
    Object.assign(m, patch)
  }

  const sim = rows.map((m) => ({
    ...m,
    matchDate: new Date(m.matchDate),
  }))
  const groups = simulateGroups(sim, [], 'actual')

  for (const match of simulateKnockouts(sim, groups, false)) {
    const current = byId.get(match.id)
    if (!current) continue
    if (match.home.team && isPlaceholderTeam(current.homeTeam)) {
      applyPatch(match.id, { homeTeam: match.home.team, homeFlag: match.home.flag })
    }
    if (match.away.team && isPlaceholderTeam(current.awayTeam)) {
      applyPatch(match.id, { awayTeam: match.away.team, awayFlag: match.away.flag })
    }
  }

  // 2) Propagate winners/losers into later rounds. Loop to a fixpoint so a
  //    chain of finished matches resolves end to end.
  let changed = true
  while (changed) {
    changed = false
    for (const m of byId.values()) {
      for (const side of ['home', 'away'] as const) {
        const label = side === 'home' ? m.homeTeam : m.awayTeam
        if (!isPlaceholderTeam(label)) continue
        const pick = resolveResultSlot(label, byId)
        if (!pick) continue
        const patch: SlotPatch =
          side === 'home'
            ? { homeTeam: pick.team, homeFlag: pick.flag }
            : { awayTeam: pick.team, awayFlag: pick.flag }
        applyPatch(m.id, patch)
        changed = true
      }
    }
  }

  // Persist
  const ids: number[] = []
  for (const [id, patch] of patches) {
    await db.update(matchesTable).set(patch).where(eq(matchesTable.id, id))
    ids.push(id)
  }
  return ids
}
