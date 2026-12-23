import type { ReactNode } from 'react'
export interface MysqlUIProps {
  formSlot: ReactNode
  resultSlot: ReactNode
  error: string
}
export function MysqlUI(props: MysqlUIProps) {
  return (
    <section className="pg-privileges">
      <h3>MySQL privileges</h3>
      <p>
        Inspection only. Enter the exact user and account host stored on the server. The saved login
        reads the grant tables.
      </p>
      <p>
        Connect means authentication only. Developer grants ALL PRIVILEGES on one database. A
        database and a schema are the same scope in MySQL.
      </p>
      {props.formSlot}
      <p role="alert">{props.error}</p>
      {props.resultSlot}
    </section>
  )
}
