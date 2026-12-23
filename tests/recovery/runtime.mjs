import assert from 'node:assert/strict'
import { join } from 'node:path'
import { create, docker, random, waitFor, image } from '../../scripts/native/sandbox.mjs'

export const origin = 'http://127.0.0.1:39157'
const inspect = (id, field) => docker(['inspect', '--format', '{{.' + field + '}}', id])
const flags = [
  '--cap-drop',
  'ALL',
  '--security-opt',
  'no-new-privileges',
  '--user',
  process.getuid() + ':' + process.getgid(),
]
const settings = {
  DBMASON_PUBLIC_URL: origin,
  DATABASE_HOST_ALLOWLIST: 'postgres-test,mysql-test',
  CONNECTION_ENCRYPTION_KEY: random(),
  PAYLOAD_SECRET: random(),
  DATABASE_URL: 'file:/app/data/control.db',
}
Object.assign(process.env, settings)

export async function request(path, data, cookie = '') {
  const result = await fetch(origin + path, {
    method: data ? 'POST' : 'GET',
    headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(12000),
    redirect: 'error',
  })
  return {
    status: result.status,
    cookie: result.headers.get('set-cookie')?.split(';')[0],
    body: result.ok ? await result.json() : await result.text(),
  }
}

export function resolve(ref) {
  const id = docker(['image', 'inspect', '--format', '{{.Id}}', ref])
  assert.match(id, /^sha256:[a-f0-9]{64}$/)
  return id
}

export async function boot(folder, ref, run, invalid = false) {
  const native = ref === image
  const env = native
    ? {
        DBMASON_PUBLIC_URL: origin,
        DATABASE_HOST_ALLOWLIST: settings.DATABASE_HOST_ALLOWLIST,
        DBMASON_BIND: '0.0.0.0',
        CONNECTION_ENCRYPTION_KEY: invalid ? random() : settings.CONNECTION_ENCRYPTION_KEY,
      }
    : settings
  const port = native ? '39150' : '3000'
  const privateBoot = native && !run
  const id = create(
    [
      ...flags,
      '--mount',
      'type=bind,src=' + folder + ',dst=/app/data',
      ...(privateBoot ? [] : ['--publish', '127.0.0.1:39157:' + port]),
      ref,
    ],
    env,
  )
  assert.equal(inspect(id, 'Image'), ref)
  docker(['start', id])
  if (invalid) {
    assert.equal(docker(['wait', id]), '1')
    assert.notEqual(inspect(id, 'State.Health.Status'), 'healthy')
    return
  }
  try {
    await waitFor(async () => {
      assert.equal(inspect(id, 'State.Running'), 'true')
      if (privateBoot) return inspect(id, 'State.Health.Status') === 'healthy'
      try {
        const response = await fetch(origin + '/api/health', { signal: AbortSignal.timeout(1500) })
        await response.arrayBuffer()
        return response.ok
      } catch {
        return false
      }
    })
    assert.equal(inspect(id, 'State.Running'), 'true')
    if (run) await run(join(folder, native ? 'control.sqlite' : 'control.db'))
  } finally {
    docker(['stop', '--timeout', '20', id])
    assert.equal(inspect(id, 'State.Running'), 'false')
    assert.notEqual(docker(['wait', id]), '137')
  }
}
