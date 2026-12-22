import { spawnSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'

describe('isolated WSL regression runner', () => {
  it.each([
    [{ POSTGRES_TEST_HOST: 'example.invalid' }, 'Unset inherited database test settings'],
    [{ MYSQL_TEST_PORT: '3306' }, 'Unset inherited database test settings'],
    [{ DOCKER_HOST: 'tcp://example.invalid:2375' }, 'A local Docker socket is required'],
  ] as const)('refuses unsafe settings before running any tools (%o)', (settings, reason) => {
    const result = spawnSync(process.execPath, ['scripts/test-wsl.mjs'], {
      encoding: 'utf8',
      env: { ...settings, NODE_ENV: 'test', PATH: '' },
    })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain(reason)
    expect(result.stdout).toBe('')
  })
})
