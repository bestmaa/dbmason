import { useEffect, useState } from 'react'
import type { Translate } from '../../shared/capabilities/locale/useLocale'
import { send, readIdentity, roles } from './identity.logic'
import type { Identity, Member } from './identity.logic'

export function useIdentity(t: Translate) {
  const [screen, open] = useState<'account' | 'connections' | 'audit' | 'catalog'>('account')
  const [state, setState] = useState<Identity | null>(null)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const [challenge, setChallenge] = useState<{ secret: string; challenge: string } | null>(null)
  const [codes, setCodes] = useState<string[]>([])
  const [directory, setDirectory] = useState<{ members: Member[]; more: boolean } | null>(null)
  const [selected, edit] = useState<Member | 'new' | null>(null)
  const editing = selected === 'new' ? null : selected
  const creating = selected === 'new'
  useEffect(() => {
    const controller = new AbortController()
    readIdentity(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState(data)
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setMessage('Account service unavailable. Reload to try again.')
      })
    return () => controller.abort()
  }, [])
  function reset() {
    setMessage('')
    setDirectory(null)
    edit(null)
    setChallenge(null)
    setCodes([])
    open('account')
  }
  async function submit(action: string, fields?: FormData, after = 0) {
    if (pending) return
    setPending(true)
    setMessage('')
    try {
      const result = await send(action, fields, after, challenge?.challenge, editing?.id)
      if ('members' in result) {
        setDirectory(result)
        setChallenge(null)
      } else if ('challenge' in result) setChallenge(result)
      else {
        reset()
        if ('codes' in result) {
          setCodes(result.codes)
          setState({ mode: 'account', setup: false, user: null })
        } else {
          setState(await readIdentity())
          if ('saved' in result)
            setMessage(
              action === 'create'
                ? 'Viewer account created.'
                : 'Account access updated. Previous sessions were revoked.',
            )
        }
      }
    } catch (error) {
      try {
        const current = await readIdentity()
        if (current.mode === 'account' && !current.user) reset()
        setState(current)
      } catch {
        reset()
        setState(null)
      }
      setMessage(
        error instanceof Error && error.message === 'conflict'
          ? action === 'create'
            ? 'This email is already in use.'
            : 'Check setup status and keep at least one active owner.'
          : 'Could not complete this request. Check your credentials and try again.',
      )
    } finally {
      setPending(false)
    }
  }
  const setup = state?.mode === 'account' && state.setup
  const user = state?.mode === 'account' ? state.user : null
  const action = setup
    ? 'setup'
    : !user
      ? 'login'
      : creating
        ? 'create'
        : editing
          ? 'access'
          : user.enrolled
            ? 'disable'
            : challenge
              ? 'enable'
              : 'prepare'
  const label = t(
    {
      setup: 'Create owner',
      login: 'Sign in',
      create: 'Create viewer',
      access: 'Save access',
      disable: 'Disable two-factor login',
      enable: 'Enable two-factor login',
      prepare: 'Set up two-factor login',
    }[action],
  )
  const title = codes.length
    ? t('Save your recovery codes')
    : creating
      ? t('Create viewer')
      : editing
        ? t('Edit access')
        : directory
          ? t('Accounts')
          : (user?.name ?? t(setup ? 'Create the first owner' : 'Sign in'))
  return {
    actor: async (signal: AbortSignal) => {
      const next = await readIdentity(signal)
      return (
        next.mode === 'account' &&
        !!next.user?.catalog &&
        user?.id === next.user.id &&
        user?.roles.join() === next.user.roles.join()
      )
    },
    screen,
    open,
    action,
    label,
    title,
    state,
    roles,
    pending,
    message: message ? t(message) : '',
    submit,
    challenge,
    codes,
    directory,
    editing,
    creating,
    edit,
    reset,
  }
}
