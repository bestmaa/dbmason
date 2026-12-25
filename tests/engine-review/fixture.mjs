import { execFile } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import { candidate } from '../../scripts/engine-review/contract.mjs'
import {
  adapter,
  prohibited,
  revoke,
  setup,
} from '../../scripts/engine-review/infrastructure/mariadb.mjs'

function docker(args, env = {}, sql = '', timeout = 8000) {
  return new Promise((resolve, reject) => {
    const child = execFile(
      'docker',
      args,
      {
        env: { PATH: process.env.PATH, ...env },
        timeout,
        maxBuffer: 4096,
      },
      (error, output, diagnostics) => {
        if (error && /ERROR 1142 \(42000\)/.test(diagnostics))
          reject(new Error('Permission denied'))
        else if (error) reject(new Error('Isolated fixture command failed'))
        else resolve(output)
      },
    )
    child.stdin.on('error', () => {})
    child.stdin.end(sql)
  })
}

export async function fixture(t) {
  const admin = randomBytes(24).toString('hex')
  const secret = randomBytes(24).toString('hex')
  const name = 'dbmason-review-' + randomBytes(10).toString('hex')
  const id = (
    await docker(
      [
        'run',
        '--rm',
        '-d',
        '--pull=never',
        '--network=none',
        '--name',
        name,
        '-e',
        'MARIADB_ROOT_PASSWORD',
        candidate.image,
        '--skip-networking',
      ],
      { MARIADB_ROOT_PASSWORD: admin },
      '',
      30000,
    )
  ).trim()
  if (!/^[0-9a-f]{64}$/.test(id)) throw new Error('No fixture ID')
  t.after(() => docker(['rm', '-fv', id], {}, '', 30000))

  const query = (sql, root = false) =>
    docker(
      [
        'exec',
        '-i',
        '-e',
        'MYSQL_PWD',
        id,
        'mariadb',
        '--no-defaults',
        '--protocol=socket',
        '--batch',
        '--raw',
        '--skip-column-names',
        '--local-infile=0',
        ...(root ? ['-uroot'] : ['-ureview_reader', 'demo']),
      ],
      { MYSQL_PWD: root ? admin : secret },
      sql,
    )

  for (let retry = 0; retry < 90; retry++) {
    const command = await docker(['exec', id, 'cat', '/proc/1/comm']).catch(() => '')
    if (command.trim() === 'mariadbd' && (await query('SELECT 1', true).catch(() => ''))) {
      await query(setup(secret), true)
      return {
        adapter: adapter((sql) => query(sql)),
        revoke: () => query(revoke, true),
        denied: prohibited.map((sql) => () => query(sql)),
      }
    }
    await delay(1000)
  }
  throw new Error('Fixture startup timed out')
}
