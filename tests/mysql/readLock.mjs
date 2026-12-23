import mysql from 'mysql2/promise'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
export async function lock({ username, user, database, port, secret }, during) {
  const options = {
    host: '127.0.0.1',
    port,
    user: username,
    password: secret,
    database,
    ssl: { rejectUnauthorized: false },
  }
  const owner = await mysql.createConnection(options)
  const observer = await mysql.createConnection(options)
  try {
    await owner.query('LOCK TABLES read_items WRITE')
    await during(async (expected = 1) => {
      for (let i = 0; i < 80; i++) {
        const [rows] = await observer.query(
          "SELECT ID FROM information_schema.processlist WHERE USER=? AND STATE LIKE 'Waiting for%lock%'",
          [user],
        )
        if (rows.length === expected) return
        await delay(10)
      }
      assert.fail('Expected MySQL blocked-reader count ' + expected)
    })
  } finally {
    await owner.end()
    await observer.end()
  }
}
