import type { RefCallback } from 'react'
import { QueryTargetUI } from './QueryTarget.ui'
type Target = { database: string; user: string; host: string }
type Props = {
  target: Target
  mysql: boolean
  canConfirm: boolean
  confirmed: boolean
  label: string
  edit: (field: keyof Target, value: string) => void
  confirm: () => void
  attachPassword: RefCallback<HTMLInputElement>
}
export function QueryTargetConnector({
  target,
  mysql,
  canConfirm,
  confirmed,
  label,
  edit,
  confirm,
  attachPassword,
}: Props) {
  return (
    <QueryTargetUI
      fieldsSlot={
        <div className="read-pair">
          <label>
            Database
            <input
              name="database"
              value={target.database}
              onChange={(event) => edit('database', event.currentTarget.value)}
              required
              autoComplete="off"
            />
          </label>
          <label>
            Database login
            <input
              name="user"
              value={target.user}
              onChange={(event) => edit('user', event.currentTarget.value)}
              required
              autoComplete="off"
            />
          </label>
          {mysql && (
            <label>
              Account host
              <input
                name="host"
                value={target.host}
                onChange={(event) => edit('host', event.currentTarget.value)}
                required
                autoComplete="off"
              />
            </label>
          )}
        </div>
      }
      actionsSlot={
        <div className="query-actions">
          <button type="button" disabled={!canConfirm} onClick={confirm}>
            Use target
          </button>
          <span>
            {confirmed ? 'Selected target · ' : ''}
            {label}
          </span>
        </div>
      }
      passwordSlot={
        <label>
          Temporary password
          <input
            ref={attachPassword}
            name="password"
            type="password"
            autoComplete="off"
            maxLength={4096}
            required
          />
        </label>
      }
    />
  )
}
