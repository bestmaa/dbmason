import assert from 'node:assert/strict'
export function actionCheck(request, session, base) {
  const { connection, ...fields } = base
  return async (operation, decision, overrides = {}, code = 200) => {
    const target = { connection, ...fields, ...overrides }
    delete target.action
    const before = Date.now()
    const reply = await request(session, { action: 'checkAction', target, operation }, code)
    if (code !== 200) return
    assert.equal(reply.operation, operation)
    assert.equal(reply.decision, decision, operation + ' ' + JSON.stringify(reply.evidence))
    assert.deepEqual(reply.identity, {
      user: target.role ?? target.user,
      host: target.host ?? null,
    })
    assert.ok(reply.observedAt >= before && reply.observedAt <= Date.now())
    assert.equal(reply.application.inspect, true)
    assert.ok(reply.evidence.length > 0)
    assert.deepEqual(
      reply.missing,
      reply.evidence.filter((row) => row.met === false).map((row) => row.requirement),
    )
    assert.equal(
      reply.evidence.some((row) => row.met === null),
      decision === 'Unknown',
    )
    assert.ok(
      !JSON.stringify(reply).match(
        /inspector|root@|management|password_hash|GRANT |switch_role|defaultRole/,
      ),
    )
    return reply
  }
}
