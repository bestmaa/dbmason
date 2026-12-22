import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { migrate } from '../scripts/control-store/migrate.mjs'

const image =
  'ghcr.io/bestmaa/dbmason@sha256:5721f21d9460f8691161d43316f3b3a6273b00780870242497aa98e97af729e3'
const random = () => randomBytes(32).toString('hex')
const password = random() + 'aA9!'
const env = {
  ...process.env,
  PAYLOAD_SECRET: random(),
  CONNECTION_ENCRYPTION_KEY: random(),
  DATABASE_URL: 'file:/app/data/control.db',
  DBMASON_PUBLIC_URL: 'http://127.0.0.1:3000',
}
Object.assign(process.env, {
  CONNECTION_ENCRYPTION_KEY: env.CONNECTION_ENCRYPTION_KEY,
  PAYLOAD_SECRET: env.PAYLOAD_SECRET,
  DATABASE_URL: env.DATABASE_URL,
})
const docker = (args, input) =>
  execFileSync('docker', args, {
    env,
    input,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
  }).trim()
const endpoint =
  env.DOCKER_HOST || docker(['context', 'inspect', '--format', '{{.Endpoints.docker.Host}}'])
assert.ok(!env.DOCKER_CONTEXT && endpoint.startsWith('unix:///') && process.getuid() > 0)
const root = mkdtempSync(join(tmpdir(), 'dbmason-restore-'))
async function start(folder, action) {
  const id = docker([
    'run',
    '--detach',
    '--network',
    'none',
    '--cap-drop=ALL',
    '--security-opt',
    'no-new-privileges',
    '--user',
    process.getuid() + ':' + process.getgid(),
    '--mount',
    'type=bind,src=' + folder + ',dst=/app/data',
    '-e',
    'PAYLOAD_SECRET',
    '-e',
    'CONNECTION_ENCRYPTION_KEY',
    '-e',
    'DATABASE_URL',
    '-e',
    'DBMASON_PUBLIC_URL',
    image,
  ])
  assert.match(id, /^[a-f0-9]{64}$/u)
  try {
    const probe = (code) => docker(['exec', '-i', id, 'node', '--input-type=module', '-'], code)
    let ready = false
    for (let i = 0; i < 30; i++) {
      await delay(1000)
      if (
        probe(
          "console.log(await fetch('http://127.0.0.1:3000/api/health').then(r=>r.ok).catch(()=>false))",
        ) === 'true'
      ) {
        ready = true
        break
      }
    }
    assert.ok(ready, 'Release health check failed')
    const data = { email: 'owner@fixture.test', name: 'Fixture owner', password }
    const response = probe(`
      const origin=process.env.DBMASON_PUBLIC_URL
      const r=await fetch(origin+'/api/users/${action}',{
        method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(${JSON.stringify(data)})
      })
      const body=await r.json()
      console.log(r.status,body.user?.roles?.includes('owner')===true)
    `)
    assert.match(response, /^20[01] true$/u)
  } finally {
    docker(['stop', '--time', '8', id])
    docker(['rm', id])
  }
}
try {
  const initial = join(root, 'initial')
  const output = join(root, 'upgrade')
  const restore = join(root, 'restore')
  mkdirSync(initial)
  mkdirSync(restore)
  await start(initial, 'first-register')
  const result = await migrate({ source: join(initial, 'control.db'), output })
  assert.equal(result.users, 1)
  copyFileSync(join(output, 'previous.sqlite'), join(restore, 'control.db'))
  await start(restore, 'login')
  console.log('Release owner recovered using the original image and restored backup.')
} finally {
  rmSync(root, { recursive: true, force: true })
}
