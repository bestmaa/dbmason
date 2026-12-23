import assert from 'node:assert/strict'
import { generateTotpCode, generateTotpSecret } from '../../src/auth/two-factor/totp.ts'
import { random } from '../../scripts/native/sandbox.mjs'
import { request } from './runtime.mjs'

const user = { email: 'recovery@fixture.test', password: random() + 'Aa1!' }
export const secret = generateTotpSecret()
const identity = '/api/v1/identity'

export async function bootstrap(enrolled) {
  const owner = { ...user, name: 'Recovery owner' }
  const result = enrolled
    ? await request('/api/users/two-factor/bootstrap', { ...owner, confirmPassword: user.password })
    : await request('/api/users/first-register', owner)
  assert.ok([200, 201].includes(result.status))
}

export async function legacyLogin(enrolled) {
  let result
  if (enrolled) {
    const challenge = await request('/api/users/two-factor/start', user)
    assert.equal(challenge.status, 200)
    assert.equal(challenge.body.mode, 'verify')
    assert.ok(!challenge.cookie)
    result = await request('/api/users/two-factor/complete', {
      ...user,
      challenge: challenge.body.challenge,
      code: generateTotpCode(secret),
    })
  } else result = await request('/api/users/login', user)
  assert.equal(result.status, 200)
  assert.ok(result.cookie)
  const me = await request('/api/users/me', undefined, result.cookie)
  assert.equal(me.body.user.email, user.email)
  assert.deepEqual(me.body.user.roles, ['owner'])
  assert.equal((await request('/api/users/init')).body.initialized, true)
}

export async function candidateLogin(enrolled, ids) {
  const data = { action: 'login', ...user, code: '' }
  assert.equal((await request(identity)).body.setup, false)
  if (enrolled) {
    assert.equal((await request(identity, data)).status, 401)
    data.code = generateTotpCode(secret)
  }
  const session = await request(identity, data)
  assert.equal(session.status, 200)
  assert.ok(session.cookie)
  const { body } = await request(identity, undefined, session.cookie)
  assert.deepEqual(body.user.roles, ['owner'])
  assert.equal(body.user.enrolled, enrolled)
  const list = await request('/api/v1/connections', { action: 'list' }, session.cookie)
  assert.equal(list.status, 200)
  assert.deepEqual(list.body.connections.map((c) => c.id).sort(), ids)
}
