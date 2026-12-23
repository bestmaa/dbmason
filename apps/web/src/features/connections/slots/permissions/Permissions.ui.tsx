import type { ReactNode } from 'react'
export interface PermissionsUIProps {
  grantSlot: ReactNode
  matrixSlot: ReactNode
  actionSlot: ReactNode
  inventorySlot: ReactNode
  roles: string
  manage: string
  read: string
  activity: string
}
export function PermissionsUI(props: PermissionsUIProps) {
  return (
    <section>
      <h2>Workspace permissions</h2>
      <p>Application roles · {props.roles}</p>
      <div className="rights">
        <div>
          <span>Restricted data and metadata</span>
          <span>{props.read}</span>
        </div>
        <div>
          <span>Manage databases and logins</span>
          <span>{props.manage}</span>
        </div>
        <div>
          <span>Server activity</span>
          <span>{props.activity}</span>
        </div>
      </div>
      <p>
        Database grants are checked separately for each login. Workspace access alone does not grant
        access to a table.
      </p>
      {props.matrixSlot}
      {props.actionSlot}
      {props.grantSlot}
      {props.inventorySlot}
    </section>
  )
}
