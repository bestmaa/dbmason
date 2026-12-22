import { afterEach, expect, it, vi } from 'vitest'
import { lookup } from 'node:dns/promises'
import {
  resolveAllowedDatabaseHost,
  DatabaseHostPolicyError,
} from '@/modules/database-manager/infrastructure/network/databaseHostPolicy'
vi.mock('node:dns/promises', () => ({ lookup: vi.fn() }))
vi.mock('@/config/env', () => ({
  getServerEnv: () => ({ DATABASE_HOST_ALLOWLIST: 'slow.fixture.test' }),
}))
afterEach(() => vi.useRealTimers())

it('ends a stalled lookup before opening a database socket', async () => {
  vi.useFakeTimers()
  vi.mocked(lookup).mockImplementationOnce(() => new Promise(() => {}))
  const request = expect(resolveAllowedDatabaseHost('slow.fixture.test')).rejects.toBeInstanceOf(
    DatabaseHostPolicyError,
  )
  await vi.advanceTimersByTimeAsync(2000)
  await request
  expect(vi.getTimerCount()).toBe(0)
})
