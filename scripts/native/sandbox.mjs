import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'

export const random = () => randomBytes(32).toString('hex')
export const origin = 'http://127.0.0.1:39156'
export const image = process.argv[2]
export const project = 'dbmason-native-' + random().slice(0, 16)
const label = 'com.dbmason.rehearsal=' + project
const cleanup = []

export function docker(args, input, settings = {}) {
  return execFileSync('docker', args, {
    encoding: 'utf8',
    input,
    timeout: 120000,
    env: { ...process.env, ...settings },
    stdio: ['pipe', 'pipe', 'pipe'],
  }).trim()
}

export async function waitFor(test) {
  for (let i = 0; i < 180; i++) {
    if (await test()) return
    await delay(500)
  }
  assert.fail('Readiness deadline')
}

function resource(kind, name) {
  assert.ok(!docker([kind, 'ls', '--filter', 'name=' + name, '-q']))
  docker([kind, 'create', '--label', label, name])
  cleanup.push(() => {
    assert.equal(
      docker([kind, 'ls', '--filter', 'label=' + label, '--format', '{{.Name}}'])
        .split('\n')
        .includes(name),
      true,
    )
    docker([kind, 'rm', name])
  })
  return name
}

export function begin() {
  assert.match(image, /^sha256:[0-9a-f]{64}$/)
  const endpoint =
    process.env.DOCKER_HOST ||
    docker(['context', 'inspect', '--format', '{{.Endpoints.docker.Host}}'])
  assert.ok(endpoint.startsWith('unix:///') && !process.env.DOCKER_CONTEXT)
  resource('network', project)
}

export function volume(name) {
  return resource('volume', project + '-' + name)
}

export function create(args, settings = {}) {
  const env = Object.keys(settings).flatMap((name) => ['--env', name])
  const id = docker(
    ['create', '--network', project, '--label', label, ...env, ...args],
    undefined,
    settings,
  )
  assert.match(id, /^[a-f0-9]{64}$/)
  cleanup.push(() => {
    const owner = docker([
      'inspect',
      '--format',
      '{{index .Config.Labels "com.dbmason.rehearsal"}}',
      id,
    ])
    assert.equal(owner, project)
    docker(['rm', '-fv', id])
  })
  return id
}

export function finish() {
  const errors = []
  for (const stop of cleanup.reverse()) {
    try {
      stop()
    } catch {
      errors.push('cleanup')
    }
  }
  assert.equal(errors.length, 0)
}

export function databaseImage(engine) {
  const compose = readFileSync('docker-compose.' + engine + '-test.yml', 'utf8')
  const ref = compose.match(/^    image: (.+)$/mu)?.[1]
  assert.ok(ref?.startsWith(engine + ':') && /@sha256:[a-f0-9]{64}$/u.test(ref))
  return ref
}
