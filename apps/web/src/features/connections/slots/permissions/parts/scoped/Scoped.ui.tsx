import type { ReactNode } from 'react'
interface ScopedUIProps {
  mysql: boolean
  formSlot: ReactNode
  resultSlot: ReactNode
  error: string
}
export function ScopedUI(props: ScopedUIProps) {
  return (
    <section>
      {props.mysql ? (
        <p>
          Review up to 12 direct changes for one account and database. Database rights cover all its
          tables. Enter the exact host stored with the account.
        </p>
      ) : (
        <p>
          Review up to 12 direct changes for one role in one database. For future objects, enter the
          role that will create them. Other creators keep their defaults.
        </p>
      )}
      <p>
        Steps run in order. If a step fails, earlier changes may remain. Check each result before
        retrying.
      </p>
      {props.formSlot}
      <p role="alert">{props.error}</p>
      {props.resultSlot}
    </section>
  )
}
