import type { ReactNode } from 'react'
export interface PermissionsUIProps {
  copy: {
    heading: string
    roles: string
    read: string
    manage: string
    activity: string
    description: string
  }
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
      <h2>{props.copy.heading}</h2>
      <p>
        {props.copy.roles} {props.roles}
      </p>
      <div className="rights">
        <div>
          <span>{props.copy.read}</span>
          <span>{props.read}</span>
        </div>
        <div>
          <span>{props.copy.manage}</span>
          <span>{props.manage}</span>
        </div>
        <div>
          <span>{props.copy.activity}</span>
          <span>{props.activity}</span>
        </div>
      </div>
      <p>{props.copy.description}</p>
      {props.matrixSlot}
      {props.actionSlot}
      {props.grantSlot}
      {props.inventorySlot}
    </section>
  )
}
