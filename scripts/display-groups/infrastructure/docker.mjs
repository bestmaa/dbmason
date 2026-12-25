import { execFile } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { setTimeout } from 'node:timers/promises'

export const secret = () => randomBytes(24).toString('hex')
export const docker = (args, env = {}, input) =>
  new Promise((resolve, reject) => {
    const child = execFile(
      'docker',
      args,
      {
        env: { ...process.env, ...env },
        timeout: 8000,
        maxBuffer: 256 * 1024,
      },
      (error, stdout) => {
        if (error) reject(new Error('Disposable database command failed.'))
        else resolve(stdout.trimEnd())
      },
    )
    child.stdin.on('error', () => {})
    child.stdin.end(input)
  })

export async function startContainer({ image, name, secretName, password, processName, ping }) {
  await docker(
    [
      'run',
      '--pull=never',
      '--detach',
      '--rm',
      '--network',
      'none',
      '--name',
      name,
      '-e',
      secretName,
      image,
    ],
    { [secretName]: password },
  )
  try {
    for (let attempt = 0; attempt < 60; attempt++) {
      try {
        if ((await docker(['exec', name, 'cat', '/proc/1/comm'])) === processName) {
          await ping()
          return
        }
      } catch {
        // The final database process can still be starting.
      }
      await setTimeout(500)
    }
    throw new Error('Disposable database startup timed out.')
  } catch (error) {
    await stopContainer(name)
    throw error
  }
}

export const stopContainer = (name) => docker(['rm', '-fv', name])
