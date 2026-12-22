// @vitest-environment jsdom

import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import type { MouseEvent } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useDatabaseManager } from '@/features/database-manager/hooks/useDatabaseManager'
import { databaseManagerClient } from '@/features/database-manager/services/databaseManagerClient'
import type { ConnectionSummary, ServerSnapshot } from '@/modules/database-manager/domain/contracts'

const connection = (id: string): ConnectionSummary => ({
  engine: 'mysql',
  externalHost: null,
  externalPort: null,
  externalSslMode: null,
  host: 'localhost',
  id,
  lastCheckedAt: null,
  lastLatencyMs: null,
  name: id,
  port: 3306,
  serverVersion: null,
  sslMode: 'verify-full',
  status: 'online',
})

function snapshot(currentUser: string): ServerSnapshot {
  return {
    capabilities: {
      accessLevels: ['read'],
      canCreateDatabase: false,
      canCreatePrincipal: false,
      supportsDatabaseOwners: false,
      supportsDefaultPrivileges: false,
      supportsObservability: true,
      supportsReadOnlyWorkspace: true,
      supportsSchemas: false,
    },
    currentUser,
    databases: [],
    engine: 'mysql',
    principals: [],
    serverVersion: '8.4',
  }
}

function renderManager() {
  vi.spyOn(databaseManagerClient, 'listConnections').mockResolvedValue([
    connection('a'),
    connection('b'),
  ])
  const { result } = renderHook(() =>
    useDatabaseManager({ email: 'viewer@example.test', name: 'Viewer', roles: ['viewer'] }),
  )
  const select = (connectionId: string) => {
    const currentTarget = document.createElement('button')
    currentTarget.dataset.connectionId = connectionId
    act(() =>
      result.current.actions.selectConnection({ currentTarget } as MouseEvent<HTMLButtonElement>),
    )
  }
  return { result, select }
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('connection selection', () => {
  it('keeps the ready catalog on reselection and ignores a late response after switching back', async () => {
    let finish: (value: ServerSnapshot) => void = () => {}
    const pending = new Promise<ServerSnapshot>((resolve) => {
      finish = resolve
    })
    const load = vi
      .spyOn(databaseManagerClient, 'getSnapshot')
      .mockResolvedValueOnce(snapshot('first'))
      .mockReturnValueOnce(pending)
      .mockResolvedValueOnce(snapshot('returned'))
    const { result, select } = renderManager()
    await waitFor(() => expect(result.current.model.state).toBe('ready'))
    select('a')
    expect(result.current.model.snapshot?.currentUser).toBe('first')
    expect(load).toHaveBeenCalledTimes(1)
    select('b')
    expect(result.current.model.snapshot).toBeNull()
    select('a')
    await waitFor(() => expect(result.current.model.snapshot?.currentUser).toBe('returned'))
    await act(async () => {
      finish(snapshot('late'))
    })
    expect(result.current.model.snapshot?.currentUser).toBe('returned')
  })

  it('recovers an offline connection in place without displaying stale data', async () => {
    vi.spyOn(databaseManagerClient, 'getSnapshot')
      .mockResolvedValueOnce(snapshot('first'))
      .mockRejectedValueOnce(new Error('Offline'))
      .mockResolvedValueOnce(snapshot('recovered'))
    const { result, select } = renderManager()
    await waitFor(() => expect(result.current.model.state).toBe('ready'))
    select('b')
    await waitFor(() => expect(result.current.model.state).toBe('error'))
    expect(result.current.model.snapshot).toBeNull()
    act(() => result.current.actions.refresh())
    await waitFor(() => expect(result.current.model.snapshot?.currentUser).toBe('recovered'))
    expect(result.current.model.error).toBeNull()
  })
})
