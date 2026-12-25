import { mkdtempSync, rmSync, rmdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { evaluation } from './server.mjs'

if (process.argv.length !== 3 || process.argv[2] !== '--evaluate') {
  console.error('Use --evaluate to start a temporary local project access workspace.')
  process.exit(1)
}
const app = await evaluation()
const directory = mkdtempSync(join(tmpdir(), 'dbmason-access-'))
process.on('exit', () => {
  for (const actor of app.keys.keys()) rmSync(join(directory, actor), { force: true })
  rmdirSync(directory)
})
for (const [actor, key] of app.keys) writeFileSync(join(directory, actor), key, { mode: 0o600 })
console.log('Project access evaluation at', app.origin)
console.log('Private login key files in', directory)
console.log('Press Ctrl+C to discard all sessions, memberships and decisions.')
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, async () => {
    await app.close()
    process.exit(0)
  })
}
