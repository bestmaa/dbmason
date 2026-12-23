import pg from 'pg'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
export async function lock({ username, user, database, port, secret }, during) {
  const owner = new pg.Client({
    host: '127.0.0.1',
    port,
    user: username,
    password: secret,
    database,
    ssl: false,
  })
  await owner.connect()
  try {
    await owner.query('BEGIN')
    await owner.query('LOCK TABLE public.read_items IN ACCESS EXCLUSIVE MODE')
    await during(async (expected = 1) => {
      for (let i = 0; i < 80; i++) {
        await owner.query('SELECT pg_stat_clear_snapshot()')
        const result = await owner.query(
          'SELECT pid FROM pg_stat_activity WHERE usename=$1 AND pg_backend_pid()=ANY(pg_blocking_pids(pid))',
          [user],
        )
        if (result.rowCount === expected) return
        await delay(10)
      }
      assert.fail('Expected PostgreSQL blocked-reader count ' + expected)
    })
  } finally {
    await owner.query('ROLLBACK')
    await owner.end()
  }
}
