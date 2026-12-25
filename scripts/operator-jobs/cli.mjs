import { readFile } from 'node:fs/promises'
import { request } from 'node:http'
import {
  createClient,
  errorReply,
  isCommand,
  isLoopbackOrigin,
  maxBody,
  maxResponse,
} from './contract.mjs'

function localRequest(url, options) {
  // Connect directly so operator credentials stay out of environment-configured proxies.
  return new Promise((resolve, reject) => {
    const req = request(
      url,
      {
        agent: false,
        method: options.method,
        headers: options.headers,
        signal: options.signal,
      },
      async (res) => {
        try {
          let bytes = 0
          const chunks = []
          for await (const chunk of res) {
            bytes += chunk.length
            if (bytes > maxResponse) throw new Error('Response limit exceeded')
            chunks.push(chunk)
          }
          resolve(new Response(Buffer.concat(chunks), { status: res.statusCode }))
        } catch (error) {
          reject(error)
        }
      },
    )
    req.once('error', reject)
    req.end(options.body)
  })
}

async function main() {
  const [, , origin, file, extra] = process.argv
  if (!origin || !isLoopbackOrigin(origin) || !file || extra !== undefined) {
    return errorReply('invalid_request')
  }
  let bytes = 0
  const chunks = []
  for await (const chunk of process.stdin) {
    bytes += chunk.length
    if (bytes > maxBody) return errorReply('request_too_large')
    chunks.push(chunk)
  }
  /** @type {unknown} */
  let input
  try {
    input = JSON.parse(Buffer.concat(chunks).toString())
  } catch {
    return errorReply('invalid_request')
  }
  if (!isCommand(input)) return errorReply('invalid_request')
  let credential
  try {
    credential = (await readFile(file, 'utf8')).trim()
  } catch {
    return errorReply('invalid_credential')
  }
  return createClient(origin, credential, localRequest)(input)
}

const reply = await main().catch(() => errorReply('unavailable'))
console.log(JSON.stringify(reply))
process.exitCode = reply.error ? 1 : 0
