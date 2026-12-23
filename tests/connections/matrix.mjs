import assert from 'node:assert/strict'
const cell = (row, op) => row.cells.find((c) => c.operation === op)
function compare(request, viewer) {
  return async (targets, status = 200) => {
    const reply = await request(viewer, { action: 'matrix', targets }, status)
    if (status !== 200) return
    assert.equal(reply.rows.length, targets.length)
    assert.doesNotMatch(
      JSON.stringify(reply),
      /inspector|root@|GRANT |switch_role|hidden_access_role|management|password_hash|defaultRole|sessionRoles/,
    )
    for (const [i, row] of reply.rows.entries()) {
      assert.deepEqual(row.identity, {
        user: targets[i].role ?? targets[i].user,
        host: targets[i].host ?? null,
      })
      assert.ok(row.observedAt <= Date.now() && row.observedAt > Date.now() - 20000)
      for (const c of row.cells) {
        assert.ok(c.evidence.length > 0)
        assert.equal(
          c.decision,
          c.evidence.some((e) => e.met === null)
            ? 'Unknown'
            : c.missing.length
              ? 'Denied'
              : 'Allowed',
        )
      }
    }
    return reply.rows
  }
}
export async function postgresMatrix(request, viewer, base, sql) {
  const { connection, database } = base
  sql(`CREATE ROLE matrix_reader LOGIN;
 CREATE ROLE matrix_additions;
 GRANT CONNECT ON DATABASE ${database} TO matrix_reader;
 GRANT USAGE ON SCHEMA app_data TO matrix_reader;
 GRANT SELECT ON app_data.items TO matrix_reader;
 GRANT SELECT ON SEQUENCE app_data.items_id_seq TO matrix_reader;
 GRANT UPDATE ON app_data.items TO matrix_additions;
 GRANT matrix_additions TO matrix_reader WITH INHERIT TRUE, SET FALSE;
 GRANT switch_role TO matrix_reader WITH INHERIT FALSE, SET TRUE;`)
  const run = compare(request, viewer)
  const target = (role) => ({
    connection,
    database,
    role,
    schema: 'app_data',
    relation: 'items',
    sequence: 'items_id_seq',
  })
  const list = ['matrix_reader', 'app_runtime', 'crowded', 'app_migration'].map(target)
  const [direct, app, clipped, owner] = await run(list)
  assert.equal(direct.profile, 'Read')
  assert.match(direct.reason, /membership/)
  assert.match(cell(direct, 'select').evidence.at(-1).source, /Direct/)
  assert.match(cell(direct, 'connect').evidence.at(-1).source, /PUBLIC/)
  assert.equal(cell(direct, 'update').decision, 'Allowed')
  assert.match(cell(direct, 'update').evidence.at(-1).source, /Inherited/)
  assert.equal(cell(direct, 'createSchema').decision, 'Denied')
  assert.match(cell(direct, 'createSchema').evidence.at(-1).source, /SET ROLE only/)
  assert.match(cell(owner, 'insert').evidence.at(-1).source, /Owner ACL/)
  assert.equal(cell(app, 'nextValue').decision, 'Denied')
  assert.equal(clipped.profile, 'Unknown')
  assert.match(clipped.reason, /budget/)
  assert.ok(clipped.cells.every((c) => c.decision === 'Unknown'))
  await run([], 400)
  await run([list[0], list[0]], 400)
  await run(
    Array.from({ length: 9 }, (_, i) => target('item_' + i)),
    400,
  )
  await run([list[0], { ...list[1], schema: 'public' }], 400)
  await run([{ ...list[0], connection: { ...connection, revision: 'stale' } }], 409)
  sql('GRANT INSERT ON app_data.items TO matrix_reader')
  try {
    const [extra] = await run([list[0]])
    assert.equal(extra.profile, 'Custom')
    assert.match(extra.reason, /Extra table grants/)
    assert.equal(cell(extra, 'insert').decision, 'Allowed')
  } finally {
    sql('REVOKE INSERT ON app_data.items FROM matrix_reader')
  }
  sql('GRANT SELECT ON app_data.items TO matrix_reader WITH GRANT OPTION')
  try {
    const [delegable] = await run([list[0]])
    assert.equal(delegable.profile, 'Custom')
    assert.match(cell(delegable, 'select').evidence.at(-1).source, /Direct grant option/)
  } finally {
    sql('REVOKE GRANT OPTION FOR SELECT ON app_data.items FROM matrix_reader')
  }
  console.log(
    'Direct Read, extra grants, inherited and conditional rights, clipping and stale revisions passed.',
  )
}
export async function mysqlMatrix(request, viewer, base, sql) {
  const { connection, database, table } = base
  const run = compare(request, viewer)
  const target = (user, host = '%') => ({
    connection,
    database,
    table,
    user,
    host,
    column: '',
    routine: '',
    routineType: 'PROCEDURE',
  })
  const list = [target('action_case'), target('action_case', 'localhost'), target('role_demo')]
  const [remote, local, role] = await run(list)
  assert.equal(remote.profile, 'Custom')
  assert.match(remote.reason, /separate table grant/)
  assert.equal(cell(remote, 'select').decision, 'Allowed')
  assert.equal(cell(local, 'select').decision, 'Denied')
  assert.equal(cell(local, 'insert').decision, 'Allowed')
  assert.equal(role.profile, 'Unknown')
  assert.equal(cell(role, 'select').decision, 'Unknown')
  assert.match(cell(role, 'select').evidence.at(-1).source, /Role activation/)
  assert.equal(remote.cells.length, 6)
  sql(
    "CREATE USER 'matrix_base'@'%' ACCOUNT LOCK; GRANT SELECT, SHOW VIEW ON `access\\_demo`.* TO 'matrix_base'@'%'",
  )
  assert.equal((await run([target('matrix_base')]))[0].profile, 'Read')
  sql("GRANT INSERT ON access_demo.orders TO 'matrix_base'@'%'")
  const [custom] = await run([target('matrix_base')])
  assert.equal(custom.profile, 'Custom')
  assert.match(custom.reason, /separate table grant/)
  assert.equal(cell(custom, 'insert').evidence.at(-1).source, 'Table')
  console.log('Independent hosts, direct database pattern and additional MySQL table grant passed.')
}
