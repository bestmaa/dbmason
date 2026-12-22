'use client'
import { useEffect, useRef, useState } from 'react'
import type { ConnectionSummary } from '@/modules/database-manager/domain/contracts'

export function useConnectionPassword(
  connection: ConnectionSummary | null,
  currentUser: string | null,
) {
  const [password, updatePassword] = useState('')
  const pendingPassword = useRef('')
  const setPassword = (next: string) => {
    pendingPassword.current = next
    updatePassword(next)
  }
  const scope = JSON.stringify([
    connection?.id,
    connection?.engine,
    connection?.host,
    connection?.port,
    connection?.sslMode,
    connection?.externalHost,
    connection?.externalPort,
    connection?.externalSslMode,
    currentUser,
  ])
  const [previousScope, setPreviousScope] = useState(scope)
  if (previousScope !== scope) {
    setPreviousScope(scope)
    updatePassword('')
  }
  useEffect(() => {
    pendingPassword.current = ''
  }, [scope])
  return { password, setPassword, pendingPassword }
}
