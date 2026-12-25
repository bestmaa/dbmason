import { createInterface } from 'node:readline'
import { fork } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { baselines, stageLabel, stages } from '../tests/release/matrix.mjs'

const args = process.argv.slice(2)
if (args.length > 1 || (args.length && !baselines.has(args[0]))) {
  console.error('Blocked · expected one known release baseline or no arguments')
  process.exit(1)
}

async function check(name) {
  const required = Object.keys(stages)
  let next = 0
  let valid = true
  let earlyCleanup = false
  console.log('Upgrade from ' + name)
  const child = fork('scripts/test-catalog.mjs', [name], {
    env: { ...process.env, CONNECTION_ENCRYPTION_KEY: randomBytes(32).toString('hex') },
    stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
  })
  // Keep database values and credentials out of reports, even on assertion failures.
  const locations = new Set()
  const frames = createInterface({ input: child.stderr })
  frames.on('line', (line) => {
    const frame = line.match(
      /^\s+at .+\/tests\/(workspace|connections|mysql|postgres)\/([a-zA-Z]+)\.mjs:(\d{1,4}):\d+\)?$/,
    )
    if (frame && locations.size < 4) locations.add(frame[1] + '/' + frame[2] + '.mjs:' + frame[3])
  })
  child.on('message', (message) => {
    const { id, values } = message ?? {}
    const label = stageLabel(id, values)
    if (id === 'cleanup' && next < required.length - 1) {
      earlyCleanup = true
      return
    }
    if (!label || earlyCleanup || !valid || next >= required.length || required[next] !== id) {
      valid = false
      return
    }
    console.log('Passed · ' + label)
    next++
  })
  const [code] = await once(child, 'close')
  if (valid && code === 0 && next === required.length) return true
  for (const frame of locations) console.error('Test location · ' + frame)
  const status = next === 0 || !valid || code === 0 || code === null ? 'Blocked' : 'Failed'
  console.error(status + ' · ' + (stages[required[next]] ?? 'process exit'))
  for (const id of required.slice(next + 1)) {
    if (id === 'cleanup' && earlyCleanup) console.log('Passed · ' + stages[id])
    else console.error('Skipped · ' + stages[id])
  }
  return false
}

for (const name of args.length ? args : baselines.keys()) {
  try {
    if (await check(name)) continue
  } catch {
    console.error('Blocked · unable to run release checks')
  }
  process.exitCode = 1
}
