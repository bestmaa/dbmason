import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const secret = () => randomBytes(32).toString('hex')
const run = secret().slice(0, 12)
const engines = [
  { name: 'postgres', project: 'db-control-postgres-test', port: 55432, target: 5432 },
  { name: 'mysql', project: 'dbmason-mysql-test', port: 53306, target: 3306 },
]

const env = {
  HOME: process.env.HOME,
  PATH: process.env.PATH,
  DOCKER_HOST: process.env.DOCKER_HOST,
  CONNECTION_ENCRYPTION_KEY: secret(),
  PAYLOAD_SECRET: secret(),
  DBMASON_PUBLIC_URL: 'http://localhost:3000',
  DATABASE_HOST_ALLOWLIST: '127.0.0.1,localhost',
  DATABASE_URL: 'file:./data/check.db',
  NEXT_TELEMETRY_DISABLED: '1',
  DB_CONTROL_E2E_PORT: '29112',
  DBMASON_MYSQL_E2E_PORT: '29116',
}
const read = (tool, ...args) =>
  execFileSync(tool, args, { cwd: root, env, encoding: 'utf8' }).trim()
const docker = (...args) => read('docker', ...args)

async function preflight() {
  if (Object.keys(process.env).some((key) => /^(MYSQL|POSTGRES)_TEST_/.test(key))) {
    throw new Error('Unset inherited database test settings before running isolated checks.')
  }
  const endpoint =
    env.DOCKER_HOST || docker('context', 'inspect', '--format', '{{.Endpoints.docker.Host}}')
  if (!endpoint.startsWith('unix:///')) throw new Error('A local Docker socket is required.')
  for (const port of [
    ...engines.map((item) => item.port),
    Number(env.DB_CONTROL_E2E_PORT),
    Number(env.DBMASON_MYSQL_E2E_PORT),
  ]) {
    await new Promise((resolve, reject) => {
      const server = createServer()
      server.once('error', reject)
      server.listen(port, '127.0.0.1', () => server.close(resolve))
    })
  }
  for (const { project, name } of engines) {
    for (const kind of ['container', 'volume', 'network']) {
      const owned = docker(
        kind,
        'ls',
        ...(kind === 'container' ? ['-a'] : []),
        '-q',
        '--filter',
        'label=com.docker.compose.project=' + project,
      )
      if (owned) throw new Error('Existing Compose project found: ' + project)
    }
    const prefix = project + '_' + name + '-test-'
    if (
      docker('volume', 'ls', '-q')
        .split('\n')
        .includes(prefix + 'data') ||
      docker('network', 'ls', '--format', '{{.Name}}')
        .split('\n')
        .includes(prefix + 'network')
    ) {
      throw new Error('Unexpected test volume or network for ' + project)
    }
  }
}

function verify(engine, cwd) {
  const { name, project, port, target } = engine
  const service = name + '-test'
  const info = JSON.parse(
    docker('inspect', '--type', 'container', project + '-' + service + '-1'),
  )[0]
  const labels = info.Config.Labels
  const volume = project + '_' + service + '-data'
  const network = project + '_' + service + '-network'
  const bindings = info.HostConfig.PortBindings[target + '/tcp']
  const mount = info.Mounts.find((entry) => entry.Name === volume)
  if (
    labels['com.dbmason.purpose'] !== 'integration-testing-only' ||
    labels['com.docker.compose.project'] !== project ||
    labels['com.docker.compose.project.working_dir'] !== cwd ||
    labels['com.docker.compose.service'] !== service ||
    !info.Config.Env.includes(
      (name === 'mysql' ? 'MYSQL_DATABASE=' : 'POSTGRES_DB=') + 'dbmason_test_' + run,
    ) ||
    bindings?.length !== 1 ||
    bindings[0].HostIp !== '127.0.0.1' ||
    bindings[0].HostPort !== String(port) ||
    info.Mounts.length !== 1 ||
    mount?.Type !== 'volume' ||
    mount.Destination !== (name === 'mysql' ? '/var/lib/mysql' : '/var/lib/postgresql/data') ||
    !info.NetworkSettings.Networks[network] ||
    docker(
      'volume',
      'inspect',
      volume,
      '--format',
      '{{index .Labels "com.docker.compose.project"}}',
    ) !== project ||
    docker(
      'network',
      'inspect',
      network,
      '--format',
      '{{index .Labels "com.docker.compose.project"}}',
    ) !== project
  ) {
    throw new Error('Refusing unexpected test resources for ' + project)
  }
  return info.Id
}

function prepare(engine, cwd) {
  const { name, port } = engine
  const prefix = name.toUpperCase() + '_TEST_'
  const values = {
    HOST: '127.0.0.1',
    PORT: port,
    DATABASE: 'dbmason_test_' + run,
    USER: name === 'mysql' ? 'root' : 'dbmason_admin_' + run,
    PASSWORD: secret(),
  }
  const lines = Object.entries(values).map(([key, value]) => prefix + key + '=' + value)
  writeFileSync(join(cwd, '.env.' + name + '-test'), lines.join('\n') + '\n', {
    flag: 'wx',
    mode: 0o600,
  })
}

async function execute(cwd) {
  const pnpm = (...args) => execFileSync('pnpm', args, { cwd, env, stdio: 'inherit' })
  const started = new Map()
  try {
    pnpm('install', '--frozen-lockfile')
    pnpm('check')
    await preflight()
    for (const engine of engines) {
      prepare(engine, cwd)
      pnpm(engine.name + ':test:up')
      const id = verify(engine, cwd)
      started.set(engine, id)
      console.log(docker('exec', id, engine.name, '--version'))
    }
    for (const command of ['test:postgres', 'test:mysql', 'test:e2e:mvp', 'test:e2e:mysql']) {
      for (const [engine, id] of started) {
        if (verify(engine, cwd) !== id) throw new Error('Test container changed')
      }
      pnpm(command)
    }
  } finally {
    for (const [engine, id] of started) {
      if (verify(engine, cwd) !== id) throw new Error('Refusing cleanup of a replacement container')
      const service = engine.name + '-test'
      docker(
        'compose',
        '-p',
        engine.project,
        '--env-file',
        join(cwd, '.env.' + service),
        '-f',
        join(cwd, 'docker-compose.' + service + '.yml'),
        'down',
        '--volumes',
      )
    }
  }
}

await preflight()
const ref = process.argv[2] ?? 'HEAD'
const sha = read('git', 'rev-parse', '--verify', '--end-of-options', ref + '^{commit}')
console.log('Revision', sha, 'Node', process.version, 'pnpm', read('pnpm', '--version'))
const cwd = mkdtempSync(join(tmpdir(), 'dbmason-check-'))
try {
  read('git', 'clone', '--quiet', '--local', '--no-hardlinks', '--no-checkout', root, cwd)
  read('git', '-C', cwd, 'checkout', '--quiet', '--detach', sha)
  await execute(cwd)
} finally {
  rmSync(cwd, { recursive: true, force: true })
}
