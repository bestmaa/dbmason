import assert from 'node:assert/strict'
import pg from 'pg'
import { randomBytes } from 'node:crypto'
import { protect, redacted } from '../identity/fixture.mjs'
import { client } from '../workspace/client.mjs'

export function enableChanges(local, fixture, id, revision) {
  const user = 'writer_' + randomBytes(6).toString('hex')
  const password = randomBytes(20).toString('hex')
  protect(password)
  fixture.writer = { user, password }
  local.DBMASON_RECORD_GRANTS = JSON.stringify(
    ['edit_items', 'edit_pair', 'edit_unsafe'].map((table) => ({
      actor: 1,
      connection: { id, revision },
      database: fixture.database,
      user,
      schema: 'public',
      table,
      operations:
        table === 'edit_pair'
          ? ['insert', 'update', 'delete']
          : ['insert', 'update', 'delete', 'import'],
    })),
  )
}

export async function recordChanges(request, fixture, original, sessions, db) {
  const {
    database,
    username,
    execute,
    writer: { user, password },
  } = fixture
  const sql = (text) =>
    execute(['psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-U', username, '-d', database], text)
  sql(`CREATE ROLE ${user} LOGIN PASSWORD '${password}';
    CREATE TABLE edit_items(id int PRIMARY KEY, label text);
    CREATE TABLE edit_pair(id int, part int, label text, PRIMARY KEY(id,part));
    CREATE TABLE edit_unsafe(id int, label text);
    INSERT INTO edit_pair VALUES(1,1,'unselected');
    GRANT SELECT, INSERT, UPDATE, DELETE ON edit_items, edit_pair, edit_unsafe TO ${user};
    GRANT SELECT(id,label) ON edit_items,edit_unsafe TO ${user};
    GRANT SELECT(id,part,label) ON edit_pair TO ${user};`)
  const [owner, admin, operator, viewer] = sessions
  const connection = { id: original.id, revision: original.revision }
  const row = { id: '1', label: 'नमस्ते' }
  const base = {
    action: 'recordChange',
    connection,
    database,
    user,
    password,
    schema: 'public',
    table: 'edit_items',
    operation: 'insert',
    rows: [row],
    duplicates: 'reject',
  }
  const send = (fields, status = 200, actor = owner) =>
    request(actor, { ...base, ...fields }, status)
  const preview = async (fields) => {
    const plan = await send(fields)
    assert.equal(plan.status, 'preview')
    assert.equal(plan.proof.length, 64)
    return { ...fields, confirm: plan.proof }
  }
  const apply = async (fields) => {
    const confirmed = await preview(fields)
    const done = await send(confirmed)
    assert.equal(done.status, 'verified')
    await send(confirmed, 409)
    return done.results
  }
  for (const session of [admin, operator, viewer]) await send({}, 403, session)
  await send({ user: fixture.user, password: fixture.password }, 403)
  await send({ table: 'edit_unsafe' }, 403)
  await send({ table: 'edit_pair', operation: 'import' }, 403)
  await send({ table: 'projects' }, 403)
  await client(fixture, original, owner)({ kind: 'recordChange' }, 400)
  assert.deepEqual(await apply({}), ['inserted'])
  assert.equal(sql('SELECT label FROM edit_items'), row.label)
  const edit = { operation: 'update', rows: [{ id: '1', label: 'after' }] }
  const stale = await preview(edit)
  sql("UPDATE edit_items SET label='concurrent' WHERE id=1")
  await send(stale, 409)
  assert.equal(sql('SELECT label FROM edit_items'), 'concurrent')
  const changed = await preview(edit)
  await send({ ...changed, rows: [{ id: '1', label: 'tampered' }] }, 409)
  assert.deepEqual(await apply(edit), ['updated'])
  const pair = { table: 'edit_pair', rows: [{ ...row, part: '2' }] }
  assert.deepEqual(await apply(pair), ['inserted'])
  assert.equal((await send({ ...edit, table: 'edit_pair' })).status, 'blocked')
  const missing = await preview({ ...pair, operation: 'delete', rows: [{ id: '1', part: '2' }] })
  sql('DELETE FROM edit_pair WHERE id=1 AND part=2')
  await send(missing, 409)
  assert.equal(sql('SELECT label FROM edit_pair'), 'unselected')
  assert.deepEqual(await apply(pair), ['inserted'])
  assert.deepEqual(await apply({ ...pair, operation: 'delete', rows: [{ id: '1', part: '2' }] }), [
    'deleted',
  ])
  assert.equal(sql('SELECT label FROM edit_pair'), 'unselected')
  const batch = {
    operation: 'import',
    duplicates: 'skipExact',
    rows: [
      { id: '2', label: null },
      { id: '3', label: '東京' },
    ],
  }
  const blocked = await send({ ...batch, rows: [...batch.rows, { id: '01', label: null }, row] })
  assert.equal(blocked.status, 'blocked')
  assert.deepEqual(blocked.results, ['ready', 'ready', 'invalid', 'conflict'])
  assert.ok(!blocked.proof)
  assert.equal(sql('SELECT count(*) FROM edit_items'), '1')
  const staleSchema = await preview(batch)
  for (const session of [admin, operator, viewer]) await send(staleSchema, 403, session)
  assert.equal(sql('SELECT count(*) FROM edit_items'), '1')
  sql('ALTER TABLE edit_items ADD COLUMN extra text')
  await send(staleSchema, 403)
  sql('ALTER TABLE edit_items DROP COLUMN extra')
  sql(`REVOKE UPDATE, DELETE ON edit_items FROM ${user}`)
  assert.deepEqual(await apply({ ...batch, rows: [...batch.rows, batch.rows[0]] }), [
    'inserted',
    'inserted',
    'skipped',
  ])
  // Insert-only logins cannot pin a pre-existing row. Never widen their privileges.
  await send(batch, 403)
  sql(`GRANT UPDATE(label) ON edit_items TO ${user};
    ALTER ROLE ${user} SET default_transaction_isolation = 'repeatable read'`)
  assert.deepEqual(await apply(batch), ['skipped', 'skipped'])
  assert.equal(sql('SELECT count(*) FROM edit_items'), '3')
  // A concurrent insert holds the second key. The first insert must roll back on lock timeout.
  const partial = {
    ...batch,
    rows: [
      { id: '4', label: 'pending' },
      { id: '5', label: 'other' },
    ],
  }
  const ticket = await preview(partial)
  const other = new pg.Client({
    host: '127.0.0.1',
    port: fixture.port,
    user: username,
    password: fixture.secret,
    database,
    ssl: false,
  })
  await other.connect()
  try {
    await other.query('BEGIN')
    await other.query("INSERT INTO edit_items VALUES(5,'other')")
    await send(ticket, 409)
    await other.query('COMMIT')
    assert.equal(sql('SELECT count(*) FROM edit_items WHERE id=4'), '0')
    assert.deepEqual(await apply(partial), ['inserted', 'skipped'])
    assert.equal(sql('SELECT count(*) FROM edit_items WHERE id IN (4,5)'), '2')
    const mixed = {
      ...batch,
      rows: [batch.rows[0], { id: '6', label: 'first' }, { id: '7', label: 'last' }],
    }
    const locked = await preview(mixed)
    await other.query('BEGIN')
    await other.query("INSERT INTO edit_items VALUES(7,'busy')")
    const pending = send(locked, 403)
    try {
      const limit = Date.now() + 3000
      while (true) {
        const { rowCount } = await other.query(
          'SELECT 1 FROM pg_stat_activity WHERE usename=$1 AND pg_backend_pid()=ANY(pg_blocking_pids(pid))',
          [user],
        )
        if (rowCount) break
        assert.ok(Date.now() < limit, 'Import did not wait for the competing insert')
        await other.query('SELECT pg_stat_clear_snapshot(),pg_sleep(0.02)')
      }
      await other.query('SAVEPOINT competing')
      await assert.rejects(other.query('SELECT id FROM edit_items WHERE id=2 FOR UPDATE NOWAIT'), {
        code: '55P03',
      })
      await other.query('ROLLBACK TO competing')
      sql(`SET lock_timeout='400ms'; REVOKE SELECT(label) ON edit_items FROM ${user}`)
    } finally {
      await other.query('ROLLBACK')
      await pending
    }
    assert.equal(sql('SELECT count(*) FROM edit_items WHERE id IN (6,7)'), '0')
    sql(`GRANT SELECT(label) ON edit_items TO ${user}`)
    await other.query('BEGIN')
    await other.query('LOCK TABLE edit_items IN ACCESS EXCLUSIVE MODE')
    await send(batch, 502)
    await other.query('ROLLBACK')
    const idle = await other.query(
      'SELECT 1 FROM pg_stat_activity WHERE usename=$1 AND xact_start IS NOT NULL',
      [user],
    )
    assert.equal(idle.rowCount, 0)
  } finally {
    await other.end()
  }
  sql(`GRANT DELETE ON edit_items TO ${user}`)
  assert.deepEqual(await apply({ operation: 'delete', rows: [{ id: '1' }] }), ['deleted'])
  sql(`REVOKE SELECT(label) ON edit_items FROM ${user}`)
  await send({}, 403)
  sql(`GRANT SELECT(label) ON edit_items TO ${user};
    ALTER TABLE edit_unsafe ADD PRIMARY KEY(id);
    ALTER TABLE edit_unsafe ADD COLUMN derived int GENERATED ALWAYS AS (id+1) STORED;
    GRANT SELECT(derived) ON edit_unsafe TO ${user}`)
  await send({ table: 'edit_unsafe' }, 403)
  sql('ALTER TABLE edit_items ENABLE ROW LEVEL SECURITY')
  await send({}, 403)
  sql('ALTER TABLE edit_items DISABLE ROW LEVEL SECURITY')
  const entries = db.prepare("SELECT * FROM audit_events WHERE action LIKE 'records.%'").all()
  const log = JSON.stringify(entries)
  redacted(log)
  for (const value of [row.label, '東京', 'edit_items', user, stale.confirm])
    assert.ok(!log.includes(value))
  for (const operation of ['insert', 'update', 'delete', 'import'])
    assert.ok(
      entries.some(
        (e) => e.action === 'records.' + operation && JSON.parse(e.message).reason === 'verified',
      ),
    )
}
