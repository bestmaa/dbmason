import { mysqlMatrix } from '../connections/matrix.mjs'
import assert from 'node:assert/strict'
import { actionCheck } from '../connections/actionCheck.mjs'

export async function mysqlActions(
  request,
  base,
  sql,
  password,
  operator,
  viewer,
  temporary,
  limitedDatabase,
) {
  sql(`CREATE USER 'action_case'@'%' IDENTIFIED BY '${password}', 'action_case'@'localhost' IDENTIFIED BY '${password}';
 GRANT SELECT ON access_demo.orders TO 'action_case'@'%';
 GRANT INSERT ON access_demo.orders TO 'action_case'@'localhost';`)
  const snapshot = () =>
    sql(`SHOW DATABASES;
 SHOW FULL TABLES FROM access_demo;
 SELECT COUNT(*) FROM access_demo.orders;`)
  const before = snapshot()
  await mysqlMatrix(request, viewer, base, sql)
  const target = { ...base, user: 'action_case', column: '', routine: '' }
  const check = actionCheck(request, operator, target)
  await actionCheck(request, viewer, target)('select', null, {}, 403)
  const host = { host: 'localhost' }
  const allowed = await check('select', 'Allowed')
  assert.equal(allowed.evidence.at(-1).source, 'Table')
  assert.equal(allowed.application.manage, false)
  await check('select', 'Denied', host)
  await check('insert', 'Allowed', host)
  await check('insert', 'Denied')
  await check('login', 'Denied', { user: 'grant_demo' })
  await check('createTable', 'Allowed', { user: 'grant_demo', ...host })
  await check('select', 'Unknown', { table: 'missing' })
  await check('select', 'Unknown', { user: 'wild_demo' })
  await check('select', 'Unknown', { user: 'role_demo' })
  await check('select', 'Unknown', { connection: temporary, database: limitedDatabase })
  for (const op of ['connect', 'createSchema', 'useSchema', 'nextValue', 'insertWithSequence'])
    await check(op, null, {}, 400)
  sql("REVOKE SELECT ON access_demo.orders FROM 'action_case'@'%'")
  try {
    await check('select', 'Denied')
  } finally {
    sql("GRANT SELECT ON access_demo.orders TO 'action_case'@'%'")
  }
  assert.equal(snapshot(), before)
  console.log(
    'MySQL table action, exact host, incomplete visibility and external revocation passed.',
  )
}
