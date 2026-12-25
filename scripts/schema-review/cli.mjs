import { openSync, closeSync, readSync } from 'node:fs'
import { inspect, review } from './review.mjs'
import { snapshot } from './contract.mjs'
import { dependencies } from './model.mjs'
import { catalog as postgres } from './postgresql.mjs'
import { catalog as mysql } from './mysql.mjs'

function read(path) {
  const file = openSync(path, 'r')
  try {
    const buffer = Buffer.alloc(1_048_577)
    let size = 0
    while (size < buffer.length) {
      const n = readSync(file, buffer, size, buffer.length - size)
      if (!n) return buffer.toString('utf8', 0, size)
      size += n
    }
    throw new Error('Oversized input')
  } finally {
    closeSync(file)
  }
}
function run([mode, source, request, rules, extra, ...rest]) {
  if (mode === 'graph' && source && !request) return dependencies(snapshot(read(source)).objects)
  if (
    !rules ||
    rest.length ||
    !['preview', 'recheck', 'inspect'].includes(mode) ||
    (mode === 'preview') === Boolean(extra)
  )
    throw new Error('Invalid arguments')
  const args = [read(source), JSON.parse(read(request)), JSON.parse(read(rules))]
  if (mode === 'inspect') return inspect(...args, read(extra))
  return review(...args, extra ? JSON.parse(read(extra)) : undefined)
}

try {
  const args = process.argv.slice(2)
  if (args.length === 2 && args[0] === 'catalog' && ['mysql', 'postgresql'].includes(args[1]))
    console.log(args[1] === 'mysql' ? mysql : postgres)
  else console.log(JSON.stringify(run(args), null, 2))
} catch (error) {
  console.error(
    error.constructor === Error && !error.code
      ? error.message
      : 'Invalid or unreadable review input',
  )
  process.exitCode = 1
}
