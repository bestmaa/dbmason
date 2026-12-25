import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fixture } from './fixture.mjs'
import { evaluation } from './server.mjs'

if (process.argv.length !== 3 || process.argv[2] !== '--evaluate') {
  console.error('Use --evaluate to run the temporary local display group rehearsal.')
  process.exit(1)
}
const databases = await fixture()
const directory = await mkdtemp(join(tmpdir(), 'dbmason-display-groups-'))
let app
async function close() {
  if (app) await app.close()
  await rm(directory, { recursive: true, force: true })
  await databases.close()
}
try {
  app = await evaluation(databases.catalog)
  for (const [actor, key] of app.keys) await writeFile(join(directory, actor), key, { mode: 0o600 })
  console.log('Display group rehearsal at', app.origin)
  console.log('Private login key files in', directory)
  console.log('Press Ctrl+C to discard the groups, sessions and disposable databases.')
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, async () => {
      await close()
      process.exit(0)
    })
  }
} catch {
  await close()
  console.error('Unable to start the display group rehearsal.')
  process.exitCode = 1
}
