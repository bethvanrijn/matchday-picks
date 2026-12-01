import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import pg from 'pg'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))

// Minimal .env.local loader (no dotenv dependency)
if (!process.env.DATABASE_URL) {
  try {
    for (const line of readFileSync(path.join(root, '.env.local'), 'utf8').split('\n')) {
      const m = line.match(/^\s*([\w.]+)\s*=\s*(.*)\s*$/)
      if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
    }
  } catch {}
}

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set (checked env and .env.local)')
  process.exit(1)
}

const config = JSON.parse(readFileSync(path.join(root, 'tournament.json'), 'utf8'))
if (!config.fixture) {
  console.log('No fixture selected. Add matches from the admin panel or set tournament.json fixture.')
  process.exit(0)
}
const fixture = JSON.parse(readFileSync(path.resolve(root, config.fixture), 'utf8'))
const stages = [...config.groupStages, ...config.leagueStages, ...config.knockoutStages]
const ids = new Set()
for (const m of fixture) {
  if (!Number.isSafeInteger(m.matchNumber) || m.matchNumber < 1 || ids.has(m.matchNumber) ||
      !stages.includes(m.stage) || !m.homeTeam?.trim() || !m.awayTeam?.trim() ||
      !Number.isFinite(Date.parse(m.matchDate)) || (config.groupStages.includes(m.stage) && !m.group?.trim())) {
    throw new Error('Invalid fixture entry: ' + JSON.stringify(m))
  }
  ids.add(m.matchNumber)
}

for (const m of fixture) {
  for (const team of [m.homeTeam, m.awayTeam]) {
    const ref = /^(?:Ganador|Perdedor) (?:Partido (\d+)|Llave (\d+)\/(\d+))$/.exec(team)
    if (!ref) continue
    const sources = ref.slice(1).filter(Boolean).map(Number)
    if (new Set(sources).size !== sources.length || sources.some(id => !ids.has(id) || id === m.matchNumber)) {
      throw new Error(`Invalid bracket reference in match ${m.matchNumber}: ${team}`)
    }
  }
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })
const force = process.argv.includes('--force')

async function seed() {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('LOCK TABLE matches IN SHARE ROW EXCLUSIVE MODE')
    const existing = await client.query('SELECT 1 FROM matches LIMIT 1')
    if (existing.rowCount && !force) {
      await client.query('COMMIT')
      console.log('Keeping existing matches and predictions.')
      return
    }
    if (force) {
      await client.query('TRUNCATE predictions, matches RESTART IDENTITY')
    }
    for (const m of fixture) {
      await client.query(
        `INSERT INTO matches (id, "homeTeam", "awayTeam", "homeFlag", "awayFlag", "matchDate", "stage", "group", "status", "externalId")
         VALUES ($9, $1, $2, $3, $4, $5, $6, $7, 'scheduled', $8)`,
        [m.homeTeam, m.awayTeam, m.homeFlag, m.awayFlag, m.matchDate, m.stage, m.group, m.externalId ?? null, m.matchNumber]
      )
    }
    await client.query("SELECT setval(pg_get_serial_sequence('matches','id'), COALESCE(max(id),1), max(id) IS NOT NULL) FROM matches")
    await client.query('COMMIT')
    console.log(`Seeded ${fixture.length} matches.`)
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}

try {
  await seed()
} finally {
  await pool.end()
}
