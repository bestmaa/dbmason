import { mkdtempSync, rmSync, rmdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { evaluation } from './server.mjs'

if (process.argv.length !== 3 || process.argv[2] !== '--evaluate') {
  console.error('Use --evaluate to start the temporary local operator jobs API.')
  process.exit(1)
}

const files = []
try {
  const directory = mkdtempSync(join(tmpdir(), 'dbmason-jobs-'))
  process.on('exit', () => {
    for (const file of files) rmSync(file, { force: true })
    rmdirSync(directory)
  })
  const app = await evaluation()
  for (const [id, credential] of app.credentials) {
    const file = join(directory, id)
    writeFileSync(file, credential, { mode: 0o600, flag: 'wx' })
    files.push(file)
  }
  app.credentials.clear()
  console.log('Operator jobs API at', app.origin)
  console.log('Private credential files in', directory)
  for (const signal of ['SIGTERM', 'SIGINT']) {
    process.once(signal, async () => {
      try {
        await app.close()
      } finally {
        process.exit(0)
      }
    })
  }
} catch {
  console.error('Local operator jobs API could not start.')
  process.exit(1)
}
