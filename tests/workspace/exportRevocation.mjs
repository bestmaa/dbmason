import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { lock as mysqlLock } from '../mysql/readLock.mjs'
import { lock as postgresLock } from '../postgres/readLock.mjs'
import { streamJob } from './stream.mjs'
import { exportOperation } from './exportFixture.mjs'
import { exportResult } from './exportFrames.mjs'

export async function accessChange(context, sql, stream) {
  const lock = context.fixture.engine === 'postgresql' ? postgresLock : mysqlLock
  const source = {
    kind: 'page',
    schema: sql.schema,
    table: 'read_items',
    limit: 50,
    offset: 0,
    describe: false,
    columns: ['id', 'label'],
  }
  const operation = exportOperation(source, 'json', 50)
  const { file } = context.db.prepare('PRAGMA database_list').get()
  const writer = new DatabaseSync(file)
  writer.exec('PRAGMA busy_timeout=1000')
  const role = writer.prepare('UPDATE user_roles SET role=? WHERE user_id=2 AND role=?')
  let pending
  try {
    await lock(context.fixture, async (wait) => {
      const body = await stream.open('', { fields: { operation } })
      pending = { body, job: await streamJob(body) }
      await wait()
      // Downgrade the synthetic administrator while the database read is blocked,
      // keeping its fixture session to independently verify live export authorization.
      assert.equal(role.run('operator', 'admin').changes, 1)
    })
    assert.ok(pending)
    const denied = await exportResult(pending.body, operation, pending.job)
    assert.deepEqual(denied.terminal, { kind: 'error', code: '403' })
    assert.equal(denied.text, '')
  } finally {
    role.run('admin', 'operator')
    writer.close()
  }
}
