import { randomBytes, timingSafeEqual } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { groups } from './groups.mjs'

const assets = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.mjs': ['app.mjs', 'text/javascript; charset=utf-8'],
  '/view.mjs': ['view.mjs', 'text/javascript; charset=utf-8'],
  '/styles.css': ['styles.css', 'text/css; charset=utf-8'],
}
const deny = (response, status = 400) => reply(response, status, { error: 'Request unavailable' })
const reply = (response, status, value) => {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  response.end(JSON.stringify(value))
}

async function read(request) {
  let size = 0
  const chunks = []
  for await (const chunk of request) {
    size += chunk.length
    if (size <= 8192) chunks.push(chunk)
  }
  if (size > 8192) return null
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

export async function evaluation(catalog) {
  const store = groups()
  const keys = new Map(['owner', 'reader'].map((actor) => [actor, randomBytes(32).toString('hex')]))
  const sessions = new Map()
  let origin
  let host
  let pending = 0

  const server = createServer(async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    response.setHeader('X-Content-Type-Options', 'nosniff')
    response.setHeader('Referrer-Policy', 'no-referrer')
    response.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'",
    )
    if (request.headers.host !== host) return deny(response, 403)
    try {
      const asset = Object.hasOwn(assets, request.url) && assets[request.url]
      if (request.method === 'GET' && asset) {
        const file = await readFile(new URL(asset[0], import.meta.url))
        response.writeHead(200, { 'Content-Type': asset[1] })
        return response.end(file)
      }
      if (request.method !== 'POST' || request.url !== '/api') return deny(response, 404)
      if (
        request.headers.origin !== origin ||
        request.headers['content-type'] !== 'application/json'
      ) {
        return deny(response, 403)
      }
      if (Number(request.headers['content-length']) > 8192) return deny(response, 413)
      const input = await read(request)
      if (!input || typeof input !== 'object' || Array.isArray(input)) return deny(response)
      if (input.action === 'login') {
        const key = keys.get(input.actor)
        if (
          !key ||
          typeof input.key !== 'string' ||
          !/^[a-f0-9]{64}$/.test(input.key) ||
          !timingSafeEqual(Buffer.from(key), Buffer.from(input.key))
        )
          return deny(response, 401)
        const token = randomBytes(32).toString('hex')
        for (const [id, session] of sessions) {
          if (session.expires <= Date.now()) sessions.delete(id)
        }
        if (sessions.size >= 24) sessions.delete(sessions.keys().next().value)
        sessions.set(token, { actor: input.actor, expires: Date.now() + 3_600_000 })
        return reply(response, 200, { token })
      }
      const token =
        request.headers.authorization?.startsWith('Bearer ') &&
        request.headers.authorization.slice(7)
      const session = sessions.get(token)
      if (!session || session.expires <= Date.now()) return deny(response, 401)
      if (input.action === 'logout') {
        sessions.delete(token)
        return reply(response, 200, {})
      }
      if (!['view', 'open', 'create', 'rename', 'members', 'delete', 'move'].includes(input.action))
        return deny(response)
      if (session.actor !== 'owner' && !['view', 'open'].includes(input.action))
        return deny(response, 403)
      if (pending >= 3) return deny(response, 429)
      pending++
      try {
        const live = await catalog(session.actor)
        if (sessions.get(token) !== session || session.expires <= Date.now())
          return deny(response, 401)
        return reply(response, 200, store.run(session.actor, input, live))
      } finally {
        pending--
      }
    } catch (error) {
      return deny(response, error.status ?? (error instanceof SyntaxError ? 400 : 503))
    }
  })
  server.requestTimeout = 10_000
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  host = '127.0.0.1:' + server.address().port
  origin = 'http://' + host
  const close = () =>
    new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())))
  return { origin, keys, close }
}
