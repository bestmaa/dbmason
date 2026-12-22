import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import mysql from 'mysql2/promise'
export async function mysqlRecovery(fixture, { name, create, call }) {
  const { username, secret, port } = fixture
  const lock = await mysql.createConnection({
    host: '127.0.0.1',
    user: username,
    password: secret,
    port,
    ssl: { rejectUnauthorized: false },
  })
  try {
    const change = { ...create, name: 'cut_' + name }
    const plan = await call(change)
    await lock.query('SELECT GET_LOCK(SHA2(?,256),1)', [change.name])
    const pending = call(change, plan.proof, 502)
    let killed = false
    for (let n = 0; n < 50 && !killed; n++) {
      await delay(10)
      const [rows] = await lock.query(
        "SELECT ID FROM information_schema.processlist WHERE ID<>CONNECTION_ID() AND STATE='User lock' AND INFO LIKE 'SELECT GET_LOCK(%'",
      )
      if (rows.length === 1 && Number.isSafeInteger(rows[0].ID)) {
        await lock.query('KILL CONNECTION ?', [rows[0].ID])
        killed = true
      }
    }
    await pending
    assert.ok(killed)
    const [rows] = await lock.query('SELECT User FROM mysql.user WHERE User=?', [change.name])
    assert.equal(rows.length, 0)
  } finally {
    await lock.end()
  }
}
