import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export function certificates() {
  const cwd = mkdtempSync(join(tmpdir(), 'dbmason-tls-'))
  const cleanup = () => rmSync(cwd, { recursive: true, force: true })
  const openssl = (...args) => execFileSync('openssl', args, { cwd, stdio: 'ignore' })
  try {
    const req = ['req', '-new', '-newkey', 'rsa:2048', '-nodes']
    openssl(
      ...req,
      '-x509',
      '-days',
      '1',
      '-subj',
      '/CN=Local fixture CA',
      '-keyout',
      'ca.key',
      '-out',
      'ca.pem',
    )
    openssl(...req, '-subj', '/CN=localhost', '-keyout', 'server.key', '-out', 'server.csr')
    writeFileSync(
      join(cwd, 'extensions'),
      'subjectAltName=DNS:localhost\nextendedKeyUsage=serverAuth\n',
    )
    openssl(
      'x509',
      '-req',
      '-in',
      'server.csr',
      '-days',
      '1',
      '-CA',
      'ca.pem',
      '-CAkey',
      'ca.key',
      '-CAcreateserial',
      '-extfile',
      'extensions',
      '-out',
      'server.pem',
    )
    const read = (name) => readFileSync(join(cwd, name))
    return {
      ca: join(cwd, 'ca.pem'),
      cert: read('server.pem'),
      privateKey: read('server.key'),
      cleanup,
    }
  } catch (error) {
    cleanup()
    throw error
  }
}

// Only called after verifying the test container ID, labels and private volume.
export function configureTLS(execute, pg, pair) {
  if (pg) {
    const write = (file, body) =>
      execute(['sh', '-ec', 'umask 077; cat > "$1"; chown postgres "$1"', 'sh', file], body)
    write('/tmp/server.crt', pair.cert)
    write('/tmp/server.key', pair.privateKey)
    execute(
      ['psql', '-Xq', '-v', 'ON_ERROR_STOP=1', '-U', 'db_control_test_admin', '-d', 'postgres'],
      `
    ALTER SYSTEM SET ssl_cert_file='/tmp/server.crt';
    ALTER SYSTEM SET ssl_key_file='/tmp/server.key';
    ALTER SYSTEM SET ssl='on';
    SELECT pg_reload_conf();`,
    )
  } else {
    const write = (file, body) =>
      execute(['sh', '-ec', 'umask 077; cat > "$1"; chown mysql "$1"', 'sh', file], body)
    write('/var/lib/mysql/ca.pem', readFileSync(pair.ca))
    write('/var/lib/mysql/server-cert.pem', pair.cert)
    write('/var/lib/mysql/server-key.pem', pair.privateKey)
    execute(
      ['sh', '-ec', 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --user=root --batch'],
      'ALTER INSTANCE RELOAD TLS;',
    )
  }
}
