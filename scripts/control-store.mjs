import { parseArgs } from 'node:util'
import { migrate, verifyStore } from './control-store/migrate.mjs'

try {
  const { values } = parseArgs({
    options: {
      source: { type: 'string' },
      output: { type: 'string' },
      fresh: { type: 'boolean' },
      verify: { type: 'string' },
    },
  })
  if (values.verify && Object.keys(values).length !== 1) throw new Error('Choose one mode')
  const result = values.verify ? verifyStore(values.verify) : await migrate(values)
  console.log(JSON.stringify(result))
} catch {
  console.error(
    'Control store check failed. Verify the source revision, integrity, keys and unused destination. Keep the original installation intact.',
  )
  process.exitCode = 1
}
