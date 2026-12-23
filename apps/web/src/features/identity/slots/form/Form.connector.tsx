import type { FormEventHandler } from 'react'
import type { Translate } from '../../../../shared/capabilities/locale/locale.types'
import { FormUI } from './Form.ui'
import './form.css'

interface Props {
  t: Translate
  action: string
  label: string
  setup: boolean
  creating: boolean
  hasUser: boolean
  enrolled: boolean
  editing: { email: string; roles: readonly string[]; suspended: boolean } | null
  editableRoles: readonly string[]
  challengeSecret: string
  cancellable: boolean
  pending: boolean
  onSubmit: FormEventHandler<HTMLFormElement>
  onCancel: () => void
}

export function FormConnector(props: Props) {
  const { t, action, setup, creating, hasUser, enrolled, editing, pending } = props
  const codeLabel =
    action === 'enable'
      ? 'Authenticator code'
      : action === 'login'
        ? 'Authenticator or recovery code (if enabled)'
        : 'Authenticator or recovery code'
  return (
    <FormUI
      formSlot={
        <form key={action} onSubmit={props.onSubmit}>
          {setup && (
            <>
              <label htmlFor="key">{t('Setup key')}</label>
              <input id="key" name="key" type="password" autoComplete="off" required />
              <label htmlFor="name">{t('Full name')}</label>
              <input id="name" name="name" required />
            </>
          )}
          {creating && (
            <fieldset>
              <legend>{t('New viewer')}</legend>
              <label htmlFor="name">{t('Full name')}</label>
              <input id="name" name="name" required />
              <label htmlFor="initialPassword">
                {t('Initial password (12 characters minimum)')}
              </label>
              <input
                type="password"
                id="initialPassword"
                name="initialPassword"
                minLength={12}
                autoComplete="new-password"
                required
              />
            </fieldset>
          )}
          {(!hasUser || creating) && (
            <>
              <label htmlFor="email">{t('Email')}</label>
              <input id="email" type="email" name="email" autoComplete="username" required />
            </>
          )}
          {editing && (
            <>
              <fieldset>
                <legend>{editing.email}</legend>
                {props.editableRoles.map((role) => (
                  <label key={role}>
                    <input
                      type="checkbox"
                      name="roles"
                      defaultChecked={editing.roles.includes(role)}
                      value={role}
                    />
                    {role}
                  </label>
                ))}
                <label>
                  <input type="checkbox" name="suspended" defaultChecked={editing.suspended} />
                  {t('Suspend account')}
                </label>
              </fieldset>
              <p>{t('Saving signs this user out on all devices.')}</p>
            </>
          )}
          {action === 'enable' && (
            <p>
              {t('Enter this key in your authenticator within five minutes.')}{' '}
              <code>{props.challengeSecret}</code>
            </p>
          )}
          <label htmlFor="password">
            {t(setup ? 'Password (12 characters minimum)' : hasUser ? 'Your password' : 'Password')}
          </label>
          <input
            id="password"
            type="password"
            name="password"
            autoComplete={setup ? 'new-password' : 'current-password'}
            minLength={setup ? 12 : 1}
            required
          />
          {(action === 'login' || enrolled || action === 'enable') && (
            <>
              <label htmlFor="code">{t(codeLabel)}</label>
              <input
                id="code"
                name="code"
                type="password"
                autoComplete="one-time-code"
                required={action !== 'login'}
              />
            </>
          )}
          <button type="submit" disabled={pending}>
            {props.label}
          </button>
          {props.cancellable && (
            <button disabled={pending} type="button" onClick={props.onCancel}>
              {t('Cancel')}
            </button>
          )}
        </form>
      }
    />
  )
}
