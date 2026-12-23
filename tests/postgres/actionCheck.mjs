import { postgresMatrix } from '../connections/matrix.mjs'
import assert from 'node:assert/strict'
import { actionCheck } from '../connections/actionCheck.mjs'

export async function postgresActions(request, base, sql, operator, viewer, owner) {
  const check = actionCheck(request, operator, base)
  const snapshot = () =>
    sql(`SELECT n.nspname,c.relname FROM pg_class c
 JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN ('public','app_data') ORDER BY 1,2;
 SELECT last_value,is_called FROM app_data.items_id_seq;
 SELECT count(*) FROM app_data.items;`)
  const before = snapshot()
  await postgresMatrix(request, viewer, base, sql)
  await actionCheck(request, viewer, base)('login', null, {}, 403)
  await check('login', null, { connection: { ...base.connection, revision: 'old' } }, 409)
  assert.equal((await check('login', 'Allowed')).application.manage, false)
  assert.equal(
    (await actionCheck(request, owner, base)('connect', 'Allowed')).application.manage,
    true,
  )
  await check('createTable', 'Allowed')
  assert.deepEqual((await check('createSchema', 'Denied')).missing, ['database CREATE'])
  await check('createSchema', 'Denied', { role: 'cluster_builder' })
  await check('createTable', 'Unknown', { schema: 'missing' })
  await check('select', 'Unknown', { relation: 'missing' })
  await check('nextValue', null, {}, 400)
  const app = { role: 'app_runtime', schema: 'app_data', sequence: 'items_id_seq' }
  await check('useSchema', 'Allowed', app)
  await check('createTable', 'Denied', app)
  await check('insert', 'Allowed', app)
  await check('nextValue', 'Denied', app)
  assert.deepEqual((await check('insertWithSequence', 'Denied', app)).missing, [
    'sequence USAGE or UPDATE',
  ])
  sql('GRANT UPDATE ON SEQUENCE app_data.items_id_seq TO app_runtime')
  try {
    await check('nextValue', 'Allowed', app)
    await check('insertWithSequence', 'Allowed', app)
  } finally {
    sql('REVOKE UPDATE ON SEQUENCE app_data.items_id_seq FROM app_runtime')
  }
  assert.match((await check('createSchema', 'Denied', app)).evidence.at(-1).source, /SET ROLE only/)
  await check('login', 'Unknown', { role: 'crowded' })
  await check('connect', 'Unknown', { database: 'blocked_inventory' })
  await check('select', 'Allowed')
  sql('REVOKE SELECT ON public.items FROM app_developer')
  try {
    await check('select', 'Denied')
  } finally {
    sql('GRANT SELECT ON public.items TO app_developer')
  }
  assert.equal(snapshot(), before)
  console.log(
    'PostgreSQL role actions, independent scopes, live revocation and unchanged sequence passed.',
  )
}
