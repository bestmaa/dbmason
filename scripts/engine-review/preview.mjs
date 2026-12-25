import { randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import { qualification } from './contract.mjs'

const page = `<!doctype html>
<html lang="en"><meta charset="utf-8"><title>Database qualification</title>
<main><h1>Database qualification</h1><p>Isolated evaluation · No release approval</p>
<p id="engine"></p><section></section><output aria-live="polite"></output></main>
<script src="/review.js"></script></html>`

const script = `
const actions = document.querySelector('section')
const output = document.querySelector('output')
async function load(path) {
  const response = await fetch(path, { cache: 'no-store', redirect: 'error' })
  if (!response.ok) throw new Error()
  return response.json()
}
function unavailable() {
  actions.replaceChildren()
  output.textContent = 'Unavailable'
}
async function catalog() {
  output.textContent = ''
  try {
    const result = await load('/catalog')
    output.textContent = result.tables.join(', ')
  } catch { unavailable() }
}
load('/capabilities').then(({ engine, version, operations }) => {
  document.querySelector('#engine').textContent = engine + ' · ' + version
  if (!operations.includes('catalog')) return unavailable()
  const button = document.createElement('button')
  button.textContent = 'List visible tables'
  button.onclick = catalog
  actions.append(button)
}).catch(unavailable)
`

// The harness injects this session only into its own temporary browser.
export async function preview(adapter) {
  const run = qualification(adapter)
  const authorization = 'Bearer ' + randomBytes(32).toString('hex')
  let origin
  let reading = false
  const server = createServer({ requestTimeout: 5000, headersTimeout: 5000 }, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'",
    )
    const send = (code, type, body) => {
      res.writeHead(code, { 'Content-Type': type + '; charset=utf-8' })
      res.end(body)
    }
    const deny = () => send(403, 'application/json', '{"error":"unavailable"}')
    if (
      'http://' + req.headers.host !== origin ||
      (req.headers.origin !== undefined && req.headers.origin !== origin) ||
      req.headers.authorization !== authorization ||
      req.method !== 'GET' ||
      req.headers['transfer-encoding'] ||
      req.headers['content-length']
    )
      return deny()
    if (req.url === '/') return send(200, 'text/html', page)
    if (req.url === '/review.js') return send(200, 'text/javascript', script)
    if (reading || !['/capabilities', '/catalog'].includes(req.url)) return deny()
    reading = true
    try {
      const result = await run(req.url.slice(1))
      if (!result) return deny()
      send(200, 'application/json', JSON.stringify(result))
    } finally {
      reading = false
    }
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  origin = 'http://127.0.0.1:' + server.address().port
  return {
    origin,
    authorization,
    close: () =>
      new Promise((resolve) => {
        server.close(resolve)
        server.closeAllConnections()
      }),
  }
}
