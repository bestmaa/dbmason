import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { accounts, createLedger, Denied } from './ledger.mjs'

const secret = () => randomBytes(32).toString('hex')
const assets = {
  '/': ['index.html', 'text/html'],
  '/app.mjs': ['app.mjs', 'text/javascript'],
  '/styles.css': ['styles.css', 'text/css'],
}
async function body(request) {
  if (request.headers['content-type'] !== 'application/json') throw new Denied(415)
  const chunks = []
  let length = 0
  for await (const chunk of request) {
    length += chunk.length
    if (length > 2048) throw new Denied(413)
    chunks.push(chunk)
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString())
    if (value && typeof value === 'object' && !Array.isArray(value)) return value
  } catch {
    // A malformed command has no effect.
  }
  throw new Denied(400)
}

export async function evaluation(clock = Date.now) {
  const keys = new Map(accounts.map((actor) => [actor, secret()]))
  const sessions = new Map()
  const ledger = createLedger((actor) => {
    for (const [token, session] of sessions) if (session.actor === actor) sessions.delete(token)
  })
  let origin
  let time = clock()
  function expire() {
    time = Math.max(time, clock())
    ledger.sweep(time)
    for (const [token, session] of sessions) if (time >= session.expires) sessions.delete(token)
  }
  function dispatch(input, header) {
    expire()
    if (input.action === 'login') {
      if (
        Object.keys(input).length !== 3 ||
        typeof input.key !== 'string' ||
        keys.get(input.actor) !== input.key
      )
        throw new Denied(401)
      if (sessions.size >= 100) throw new Denied(429)
      const token = secret()
      sessions.set(token, { actor: input.actor, expires: time + 15 * 60_000 })
      return { token, ...ledger.run({ action: 'status' }, input.actor, time) }
    }
    const token = /^Bearer ([0-9a-f]{64})$/u.exec(header)?.[1]
    const session = sessions.get(token)
    if (!session) throw new Denied(401)
    if (input.action === 'logout' && Object.keys(input).length === 1) {
      sessions.delete(token)
      return { signedOut: true }
    }
    return ledger.run(input, session.actor, time)
  }
  const server = createServer({ requestTimeout: 5000, headersTimeout: 5000 }, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    )
    res.setHeader('Content-Type', 'application/json')
    try {
      if (
        'http://' + req.headers.host !== origin ||
        (req.headers.origin !== undefined && req.headers.origin !== origin)
      )
        throw new Denied()
      if (req.method === 'GET' && Object.hasOwn(assets, req.url)) {
        const [path, type] = assets[req.url]
        const content = await readFile(new URL(path, import.meta.url))
        res.setHeader('Content-Type', type + '; charset=utf-8')
        res.end(content)
        return
      }
      if (req.method !== 'POST' || req.url !== '/api') throw new Denied(404)
      const input = await body(req)
      res.end(JSON.stringify(dispatch(input, req.headers.authorization)))
    } catch (error) {
      res.statusCode = error instanceof Denied ? error.status : 500
      res.end(JSON.stringify({ error: 'Request denied' }))
    }
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  origin = 'http://127.0.0.1:' + server.address().port
  const timer = setInterval(expire, 1000)
  return {
    origin,
    keys,
    close: () =>
      new Promise((resolve) => {
        clearInterval(timer)
        server.close(resolve)
        server.closeAllConnections()
      }),
  }
}
