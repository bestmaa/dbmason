import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { apiPath, errorReply, isCommand, maxBody, version } from './contract.mjs'
import { createJobs, JobError } from './jobs.mjs'

async function command(request) {
  if (request.headers['content-type'] !== 'application/json') {
    throw new JobError('unsupported_media_type')
  }
  if (Number(request.headers['content-length']) > maxBody) throw new JobError('request_too_large')
  let bytes = 0
  const chunks = []
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length
    if (bytes > maxBody) throw new JobError('request_too_large')
    chunks.push(chunk)
  }
  /** @type {unknown} */
  let input
  try {
    input = JSON.parse(Buffer.concat(chunks).toString())
  } catch {
    throw new JobError('invalid_request')
  }
  if (!isCommand(input)) throw new JobError('invalid_request')
  return input
}

export async function evaluation(clock = Date.now) {
  const jobs = createJobs(clock)
  const client = await readFile(new URL('./contract.mjs', import.meta.url))
  let origin
  const server = createServer(
    { requestTimeout: 5000, headersTimeout: 5000, connectionsCheckingInterval: 1000 },
    async (req, res) => {
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('Content-Type', 'application/json')
      res.setHeader('X-Content-Type-Options', 'nosniff')
      res.setHeader('Referrer-Policy', 'no-referrer')
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'none'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'",
      )
      try {
        if (
          'http://' + req.headers.host !== origin ||
          (req.headers.origin !== undefined && req.headers.origin !== origin)
        ) {
          throw new JobError('forbidden')
        }
        if (req.method === 'GET' && req.url === apiPath + '/client.mjs') {
          res.setHeader('Content-Type', 'text/javascript; charset=utf-8')
          res.end(client)
          return
        }
        if (req.method !== 'POST' || req.url !== apiPath) throw new JobError('not_found')
        const input = await command(req)
        const data = jobs.dispatch(input, req.headers.authorization)
        res.end(JSON.stringify({ version, data }))
      } catch (error) {
        if (!req.complete) res.setHeader('Connection', 'close')
        const code = error instanceof JobError ? error.code : 'internal_error'
        res.statusCode = error instanceof JobError ? error.status : 500
        res.end(JSON.stringify(errorReply(code)))
      }
    },
  )
  server.maxConnections = 32
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  origin = 'http://127.0.0.1:' + server.address().port
  const timer = setInterval(jobs.tick, 100)
  return {
    origin,
    credentials: jobs.directory,
    tick: jobs.tick,
    close: () =>
      new Promise((resolve, reject) => {
        clearInterval(timer)
        server.close((error) => (error ? reject(error) : resolve()))
        server.closeAllConnections()
      }),
  }
}
