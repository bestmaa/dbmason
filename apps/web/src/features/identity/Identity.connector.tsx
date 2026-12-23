import { AuditConnector } from '../audit/Audit.connector'
import { ConnectionsConnector } from '../connections/Connections.connector'
import { CatalogConnector } from '../catalog/Catalog.connector'
import { useLocale } from '../../shared/capabilities/locale/useLocale'
import { IdentityUI } from './Identity.ui'
import { FormConnector } from './slots/form/Form.connector'
import { useIdentity } from './useIdentity'

export function IdentityConnector() {
  const { t } = useLocale()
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
  } = useIdentity(t)
  if (!state) return <main role="status">{message || t('Opening workspace…')}</main>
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
          <button onClick={() => open('account')}>{t('My account')}</button>
        </div>
        <CatalogConnector onExit={() => void submit('logout')} />
        {message && <p role="alert">{message}</p>}
      </>
    )
  return (
    <IdentityUI
      workspaceCaption={t('Local workspace')}
      accountCaption={t('Account')}
      title={title}
      subtitle={user?.roles.join(' · ') ?? t('Workspace access')}
      message={message}
      formSlot={
        codes.length || (directory && !editing && !creating) ? null : (
          <FormConnector
            t={t}
            action={action}
            label={label}
            setup={setup}
            creating={creating}
            hasUser={!!user}
            enrolled={user?.enrolled ?? false}
            editing={editing}
            editableRoles={roles.filter(
              (role) => role !== 'owner' || user?.roles.includes('owner'),
            )}
            challengeSecret={challenge?.secret ?? ''}
            cancellable={!!(editing || challenge || creating)}
            pending={pending}
            onCancel={reset}
            onSubmit={(event) => {
              event.preventDefault()
              const fields = new FormData(event.currentTarget)
              event.currentTarget.reset()
              void submit(action, fields)
            }}
          />
        )
      }
      contentSlot={
        codes.length ? (
          <div>
            <p>{t('Keep these one-use codes somewhere safe. They will only appear once.')}</p>
            <ul>
              {codes.map((code) => (
                <li key={code}>
                  <code>{code}</code>
                </li>
              ))}
            </ul>
            <button type="button" onClick={reset}>
              {t('I saved my codes')}
            </button>
          </div>
        ) : directory && !editing && !creating ? (
          <div className="account-list">
            <button disabled={pending} onClick={() => edit('new')}>
              {t('New account')}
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
                {member.suspended ? ` · ${t('Suspended')}` : ''}
              </button>
            ))}
            {directory.more && (
              <button
                disabled={pending}
                onClick={() => void submit('members', undefined, directory.members.at(-1)?.id)}
              >
                {t('Next accounts')}
              </button>
            )}
            <button disabled={pending} onClick={reset}>
              {t('Back to account')}
            </button>
          </div>
        ) : (
          <>
            {user && !editing && !creating && (
              <div className="account-list">
                <button disabled={pending} onClick={() => open('connections')}>
                  {t('Saved connections')}
                </button>
                {user.manage && (
                  <button disabled={pending} onClick={() => open('audit')}>
                    {t('Audit trail')}
                  </button>
                )}
                {import.meta.env.MODE === 'native' ? null : user.catalog ? (
                  <button disabled={pending} onClick={() => open('catalog')}>
                    {t('Browse catalog')}
                  </button>
                ) : (
                  <p>{t('Your roles do not include catalog access.')}</p>
                )}
                {user.manage && (
                  <button disabled={pending} onClick={() => void submit('members')}>
                    {t('Manage accounts')}
                  </button>
                )}
                <button disabled={pending} onClick={() => void submit('logout')}>
                  {t('Sign out')}
                </button>
                <h2>{t('Two-factor login')}</h2>
                <p>
                  {t(
                    user.enrolled
                      ? 'Enabled. Confirm your identity to disable it.'
                      : 'Use an authenticator app to protect your account.',
                  )}
                </p>
              </div>
            )}
          </>
        )
      }
    />
  )
}
