import { perform, readIdentity, roles } from './identity.api'
export { readIdentity, roles }
export type { Identity, Member } from './identity.api'
export function send(
  action: string,
  fields: FormData | undefined,
  after: number,
  challenge: string | undefined,
  id: number | undefined,
) {
  const command: Record<string, unknown> = { action }
  if (action === 'members') command.after = after
  if (fields) {
    command.password = fields.get('password')
    if (fields.has('code')) command.code = fields.get('code')
    if (fields.has('email')) command.email = fields.get('email')
    if (action === 'create') {
      command.name = fields.get('name')
      command.initialPassword = fields.get('initialPassword')
    }
    if (action === 'setup') {
      command.name = fields.get('name')
      command.key = fields.get('key')
    }
    if (action === 'enable') command.challenge = challenge
    if (action === 'access') {
      command.id = id
      command.roles = fields.getAll('roles')
      command.suspended = fields.has('suspended')
    }
  }
  return perform(command)
}
