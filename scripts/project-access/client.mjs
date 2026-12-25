import { readFile } from 'node:fs/promises'
import { basename } from 'node:path'
import { createInterface } from 'node:readline'

const [, , origin, path] = process.argv
if (!/^http:\/\/127\.0\.0\.1:[0-9]{1,5}$/u.test(origin) || !path) {
  console.error('Pass the printed loopback URL and the path to one private key file.')
  process.exit(1)
}
let token
async function send(input) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = 'Bearer ' + token
  const response = await fetch(origin + '/api', {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
    redirect: 'error',
  })
  if (!response.ok) throw new Error('Request denied (' + response.status + ')')
  return response.json()
}
try {
  const login = await send({
    action: 'login',
    actor: basename(path),
    key: await readFile(path, 'utf8'),
  })
  token = login.token
  for await (const line of createInterface({ input: process.stdin })) {
    if (!line.trim()) continue
    const command = JSON.parse(line)
    if (['login', 'logout'].includes(command.action)) throw new Error('Invalid command')
    console.log(JSON.stringify(await send(command)))
  }
} catch {
  console.error('Command failed. Check the session, command and current permissions.')
  process.exitCode = 1
} finally {
  if (token) await send({ action: 'logout' }).catch(() => {})
}
