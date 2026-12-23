import { copyFileSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { createRequire } from 'node:module'

const inventory = new Map()
const output = '/web/licenses'
mkdirSync(output)
function include(parent, name) {
  const path = realpathSync(createRequire(parent).resolve(name + '/package.json'))
  const { version, license, dependencies } = JSON.parse(readFileSync(path, 'utf8'))
  const id = name + '-' + version
  if (inventory.has(id)) return
  if (!/^[a-z0-9.-]+$/u.test(id) || license !== 'MIT') throw new Error('Review the web dependency')
  copyFileSync(join(dirname(path), 'LICENSE'), join(output, id + '.txt'))
  inventory.set(id, { name, version, license })
  for (const dep of Object.keys(dependencies ?? {})) include(path, dep)
}
const root = '/web/package.json'
for (const name of Object.keys(JSON.parse(readFileSync(root, 'utf8')).dependencies))
  include(root, name)
writeFileSync(join(output, 'packages.json'), JSON.stringify([...inventory.values()], null, 2))
