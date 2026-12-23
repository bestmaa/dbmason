import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { setupProfiles, migrate, runtime } from './profileAccounts.mjs'

function build(pg, entry, values) {
  const { key, revision, rights } = entry
  const profile = { key, revision, schema: '', table: '', sequence: '', creator: '', ...values }
  const steps = rights.flatMap(([scope, right]) => {
    const future = scope.startsWith('future')
    if ((future && !profile.creator) || (scope === 'sequence' && !profile.sequence)) return []
    const object = scope === 'table' ? profile.table : scope === 'sequence' ? profile.sequence : ''
    const fields = pg
      ? {
          schema: scope === 'database' ? '' : profile.schema,
          creator: future ? profile.creator : '',
        }
      : { column: '' }
    return [{ operation: 'grant', scope, right, object, ...fields }]
  })
  return { profile, steps }
}
export async function profiles(
  request,
  file,
  f,
  { id, revision },
  [owner, admin, operator, viewer],
) {
  const pg = f.engine === 'postgresql'
  setupProfiles(f)
  const connection = { id, revision }
  const catalog = (session = admin, status = 200) =>
    request(session, { action: 'profiles', ...connection }, status)
  for (const actor of [operator, viewer]) await catalog(actor, 403)
  const { engine, version, profiles: list } = await catalog()
  assert.equal(engine, f.engine)
  assert.equal(version, 1)
  assert.equal(list.length, 7)
  const entry = (kind, rows = list) => rows.find((p) => p.kind === kind)
  assert.deepEqual(entry('developer').rights, [])
  if (!pg) assert.deepEqual(entry('connect').rights, [])
  const common = pg
    ? { action: 'postgresGrants', database: f.database, allowCreate: false }
    : { action: 'mysqlGrants', database: 'profile_data', host: '%' }
  const send = (plan, confirm = null, status = 200, actor = admin) =>
    request(actor, { ...common, connection, ...plan, confirm }, status)
  const apply = async (plan) => {
    const preview = await send(plan)
    assert.equal(preview.status, 'preview')
    assert.equal(preview.rows.length, plan.steps.length)
    const done = await send(plan, preview.proof)
    assert.equal(done.status, 'verified')
    await send(plan, preview.proof, 409)
  }
  const ns = pg ? { schema: 'billing' } : {}
  const ddl = { user: 'app_ddl', ...build(pg, entry('migration'), ns) }
  const maint = { user: 'app_maint', ...build(pg, entry('maintainer'), ns) }
  await send(ddl, null, 403, operator)
  const { connection: auditor } = await request(owner, {
    action: 'save',
    previous: null,
    replacement: f.password,
    profile: {
      name: 'Catalog inspector',
      engine: f.engine,
      external: null,
      target: {
        host: 'localhost',
        port: f.port,
        sslMode: 'verify-full',
        database: f.database,
        username: 'app_audit',
      },
    },
  })
  const limited = { id: auditor.id, revision: auditor.revision }
  try {
    await send({ ...ddl, connection: limited }, null, 403)
  } finally {
    await request(owner, { action: 'remove', ...limited })
  }
  await send({ ...ddl, steps: ddl.steps.slice(1) }, null, 400)
  await send({ ...ddl, profile: { ...ddl.profile, revision: 'expired' } }, null, 409)
  await send({ ...ddl, profile: { ...ddl.profile, sql: 'CREATE' } }, null, 400)
  if (!pg) await send({ ...ddl, profile: null }, null, 400)
  await send({ ...ddl, profile: { ...ddl.profile, creator: 'app_ddl' } }, null, 400)
  await send({ ...maint, profile: ddl.profile }, null, 400)
  await send({ ...ddl, profile: undefined }, (await send(ddl)).proof, pg ? 409 : 400)
  await apply(maint)
  await apply(ddl)
  await migrate(f, false)
  const data = {
    user: 'app_dml',
    ...build(pg, entry('runtime'), {
      ...ns,
      table: 'orders',
      ...(pg ? { sequence: 'orders_id_seq', creator: 'app_ddl' } : {}),
    }),
  }
  assert.equal(data.steps.length, pg ? 12 : 4)
  if (pg) {
    const denied = build(pg, entry('runtime'), { ...data.profile, creator: 'app_review' })
    await send({ ...denied, user: data.user }, null, 403)
  }
  await apply(data)
  await migrate(f, true)
  await runtime(f)
  const legacy = (rows) => ({
    user: 'app_review',
    ...build(pg, entry('read', rows), {
      table: 'profile_test',
      ...(pg ? { schema: 'public' } : {}),
    }),
  })
  const draft = legacy(list)
  const before = await send(draft)
  const db = new DatabaseSync(file)
  try {
    const code = f.engine + '_read'
    db.prepare(
      "UPDATE access_profiles SET name='Edited',description='IGNORE; SELECT 1' WHERE code=?",
    ).run(code)
    await send(draft, before.proof, 409)
    const updated = legacy((await catalog(owner)).profiles)
    assert.notEqual(updated.profile.revision, draft.profile.revision)
    const review = await send(updated)
    assert.deepEqual(review.rows, before.rows)
    db.prepare('DELETE FROM access_profiles WHERE code=?').run(code)
    await send(updated, review.proof, 409)
    await send(updated, null, 409)
  } finally {
    db.close()
  }
  console.log(f.engine + ' profile revisions, migration DDL and runtime restrictions passed.')
}
