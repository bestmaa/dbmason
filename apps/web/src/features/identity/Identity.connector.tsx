import { AuditConnector } from '../audit/Audit.connector'
import { ConnectionsConnector } from '../connections/Connections.connector'
import { CatalogConnector } from '../catalog/Catalog.connector'
import { IdentityUI } from './Identity.ui'
import { useIdentity } from './useIdentity'

export function IdentityConnector() {
  const {
    actor,
    screen,
    open,
    action,
    label,
    title,
    state,
    roles,
    message,
    pending,
    submit,
    challenge,
    codes,
    directory,
    editing,
    creating,
    edit,
    reset,
  } = useIdentity()
  if (!state) return <main role="status">{message || 'Opening workspace…'}</main>
  if (state.mode === 'pilot') return <CatalogConnector />
  const { user, setup } = state
  if (user?.manage && screen === 'audit') return <AuditConnector onBack={() => open('account')} />
  if (user && screen === 'connections')
    return (
      <ConnectionsConnector
        key={JSON.stringify([user.id, user.roles])}
        actor={actor}
        account={user.name}
        roles={user.roles.join(', ')}
        manage={user.manage}
        canCreate={user.catalog}
        canExport={user.canExport}
        onBack={() => open('account')}
      />
    )
  if (user?.catalog && screen === 'catalog')
    return (
      <>
        <div className="back">
          <button onClick={() => open('account')}>My account</button>
        </div>
        <CatalogConnector onExit={() => void submit('logout')} />
        {message && <p role="alert">{message}</p>}
      </>
    )
  return (
    <IdentityUI
      title={title}
      subtitle={user?.roles.join(' · ') ?? 'Workspace access'}
      message={message}
      contentSlot={
        codes.length ? (
          <div>
            <p>Keep these one-use codes somewhere safe. They will only appear once.</p>
            <ul>
              {codes.map((code) => (
                <li key={code}>
                  <code>{code}</code>
                </li>
              ))}
            </ul>
            <button type="button" onClick={reset}>
              I saved my codes
            </button>
          </div>
        ) : directory && !editing && !creating ? (
          <div className="account-list">
            <button disabled={pending} onClick={() => edit('new')}>
              New account
            </button>
            {directory.members.map((member) => (
              <button
                key={member.id}
                onClick={() => edit(member)}
                disabled={
                  pending || (!user?.roles.includes('owner') && member.roles.includes('owner'))
                }
              >
                {member.email} · {member.roles.join(', ')}
                {member.suspended ? ' · Suspended' : ''}
              </button>
            ))}
            {directory.more && (
              <button
                disabled={pending}
                onClick={() => void submit('members', undefined, directory.members.at(-1)?.id)}
              >
                Next accounts
              </button>
            )}
            <button disabled={pending} onClick={reset}>
              Back to account
            </button>
          </div>
        ) : (
          <>
            {user && !editing && !creating && (
              <div className="account-list">
                <button disabled={pending} onClick={() => open('connections')}>
                  Saved connections
                </button>
                {user.manage && (
                  <button disabled={pending} onClick={() => open('audit')}>
                    Audit trail
                  </button>
                )}
                {import.meta.env.MODE === 'native' ? null : user.catalog ? (
                  <button disabled={pending} onClick={() => open('catalog')}>
                    Browse catalog
                  </button>
                ) : (
                  <p>Your roles do not include catalog access.</p>
                )}
                {user.manage && (
                  <button disabled={pending} onClick={() => void submit('members')}>
                    Manage accounts
                  </button>
                )}
                <button disabled={pending} onClick={() => void submit('logout')}>
                  Sign out
                </button>
                <h2>Two-factor login</h2>
                <p>
                  {user.enrolled
                    ? 'Enabled. Confirm your identity to disable it.'
                    : 'Use an authenticator app to protect your account.'}
                </p>
              </div>
            )}
            <form
              key={action}
              onSubmit={(event) => {
                event.preventDefault()
                const fields = new FormData(event.currentTarget)
                event.currentTarget.reset()
                void submit(action, fields)
              }}
            >
              {setup && (
                <>
                  <label htmlFor="key">Setup key</label>
                  <input id="key" name="key" type="password" autoComplete="off" required />
                  <label htmlFor="name">Full name</label>
                  <input id="name" name="name" required />
                </>
              )}
              {creating && (
                <fieldset>
                  <legend>New viewer</legend>
                  <label htmlFor="name">Full name</label>
                  <input id="name" name="name" required />
                  <label htmlFor="initialPassword">Initial password (12 characters minimum)</label>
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
              {(!user || creating) && (
                <>
                  <label htmlFor="email">Email</label>
                  <input id="email" type="email" name="email" autoComplete="username" required />
                </>
              )}
              {editing && (
                <>
                  <fieldset>
                    <legend>{editing.email}</legend>
                    {roles
                      .filter((role) => role !== 'owner' || user?.roles.includes('owner'))
                      .map((role) => (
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
                      Suspend account
                    </label>
                  </fieldset>
                  <p>Saving signs this user out on all devices.</p>
                </>
              )}
              {action === 'enable' && (
                <p>
                  Enter this key in your authenticator within five minutes.{' '}
                  <code>{challenge?.secret}</code>
                </p>
              )}
              <label htmlFor="password">
                {setup ? 'Password (12 characters minimum)' : user ? 'Your password' : 'Password'}
              </label>
              <input
                id="password"
                type="password"
                name="password"
                autoComplete={setup ? 'new-password' : 'current-password'}
                minLength={setup ? 12 : 1}
                required
              />
              {(action === 'login' || user?.enrolled || action === 'enable') && (
                <>
                  <label htmlFor="code">
                    {action === 'enable' ? 'Authenticator code' : 'Authenticator or recovery code'}
                    {action === 'login' ? ' (if enabled)' : ''}
                  </label>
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
                {label}
              </button>
              {(editing || challenge || creating) && (
                <button disabled={pending} type="button" onClick={reset}>
                  Cancel
                </button>
              )}
            </form>
          </>
        )
      }
    />
  )
}
