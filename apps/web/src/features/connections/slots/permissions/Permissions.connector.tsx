import { PermissionsUI } from './Permissions.ui'
import type { Saved } from '../../connections.logic'
import { permissions, type Access } from '../../connections.logic'
export function PermissionsConnector(props: Access & { row: Saved; roles: string }) {
  const allowed = permissions(props.row, props)
  const describe = (value: boolean) => (value ? 'Allowed' : 'Unavailable')
  return (
    <PermissionsUI
      roles={props.roles}
      manage={describe(allowed.manage)}
      read={describe(allowed.read)}
      activity={describe(allowed.activity)}
    />
  )
}
