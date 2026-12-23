import type { Translate } from '../../../../shared/capabilities/locale/useLocale'
import type { Saved } from '../../connections.logic'
import { copy, inspect, type Checks } from './doctor.api'
type Step = Exclude<keyof Checks, 'issue'>
const connection: Step[] = [
  'policy',
  'reachable',
  'certificate',
  'login',
  'database',
  'identity',
  'metadata',
  'writable',
]
const postgres: Step[] = ['schema', 'usage', 'createTable', 'sequence', 'createSchema']
const mysql: Step[] = ['createTable', 'alter', 'insert', 'index']
const labels: Record<Step, string> = {
  policy: 'Host policy',
  reachable: 'Server reachable',
  certificate: 'Certificate and hostname',
  login: 'Authentication',
  database: 'Database access',
  identity: 'Session identity',
  metadata: 'Permission metadata',
  schema: 'Schema exists',
  usage: 'Schema usage',
  createSchema: 'Create a schema',
  createTable: 'Create tables',
  sequence: 'Use sequence',
  writable: 'Writable server',
  alter: 'Alter tables',
  insert: 'Insert data',
  index: 'Create indexes',
  migration: 'Migration prerequisites',
}
const suggestions: Record<Step, string> = {
  policy: 'Ask the operator to check the saved destination against the database host allowlist.',
  reachable: 'Check name resolution, the database listener and the network route.',
  certificate: 'Verify the trusted CA and match the saved hostname to the certificate.',
  login: 'Check the login, password and server authentication policy.',
  database: 'Review access to the selected database separately from the password.',
  identity:
    'Check the effective login. On MySQL, match the exact account host selected by the server.',
  metadata:
    'Inspect catalog visibility with a database administrator. No missing grant can be inferred.',
  writable: 'Check whether this server or login defaults to read-only transactions.',
  schema: 'Have an authorized administrator provision this schema once with its intended owner.',
  usage: 'Review USAGE on this schema for the selected role.',
  createSchema:
    'Provision the schema once in Permissions, then run schema DDL in a separate deployment migration. Disable startup schema creation for the runtime login.',
  createTable: 'Review table creation for the migration login in this scope.',
  sequence: 'Check the sequence name and USAGE in this schema. No value was consumed.',
  alter: 'Review ALTER for the migration account.',
  insert: 'Review INSERT for the migration account before altering tables.',
  index: 'Review INDEX for migrations that create indexes.',
  migration: 'Review the failed prerequisites before running migrations.',
}
function hint(key: Step, c: Checks, pg: boolean) {
  const status = c[key]
  if (status === 'passed') return ''
  if (key === 'database' && c.issue === 'missing')
    return 'The database was not found. Check the selected database name.'
  if (key === 'database' && c.issue === 'denied')
    return pg
      ? 'The server denied database access. Review CONNECT for this role.'
      : 'The server denied database access. Check the database name and grants for the exact account host.'
  if (key === 'certificate' && status === 'skipped' && c.reachable === 'passed')
    return 'The saved TLS mode does not verify the server identity. Use verify-full.'
  if (key === 'login' && c.issue === 'host')
    return 'The server refused this client host. Check the MySQL account host rules.'
  if (key === 'identity' && c.issue === 'identity') return suggestions.identity
  if (key === 'sequence' && c.usage === 'passed' && status === 'skipped')
    return 'No sequence was requested.'
  if (status === 'skipped') return ''
  if (status === 'unknown' && c.issue === 'timeout')
    return 'Check timed out. Retry after checking server load.'
  if (status === 'unknown' && key !== 'metadata')
    return 'The server did not provide enough evidence.'
  return suggestions[key]
}
export async function diagnose(row: Saved, data: FormData, signal: AbortSignal) {
  const checks = await inspect(row, data, signal)
  const pg = row.engine === 'postgresql'
  const steps: Step[] = [...connection, ...(pg ? postgres : mysql), 'migration']
  const rows = steps.map((key) => ({
    key,
    label: pg && key === 'migration' ? 'Migration prerequisites (existing schema)' : labels[key],
    status: checks[key],
    hint: hint(key, checks, pg),
  }))
  const failed = rows.find((r) => r.status === 'failed' || r.status === 'unknown')
  const separate = pg && checks.createTable === 'passed' && checks.createSchema === 'failed'
  const title = separate
    ? 'Table creation and schema creation need different permissions'
    : failed
      ? 'Review ' + failed.label.toLowerCase()
      : 'Completed checks passed'
  const advice = separate
    ? suggestions.createSchema
    : (failed?.hint ?? 'Check application-specific migrations separately.')
  const scope = pg
    ? 'Checks an existing schema for USAGE and CREATE. Object ownership, new schemas and optional sequences are separate.'
    : 'Checks database-wide CREATE, ALTER, INSERT and INDEX. Object-specific rights may differ.'
  const engine = pg ? 'PostgreSQL' : 'MySQL'
  const mode = data.get('mode') === 'application' ? 'Application login' : 'Saved management login'
  const heading = engine + ' · ' + mode
  return {
    rows,
    title,
    advice,
    scope,
    heading,
    engine,
    mode,
    review: separate ? '' : (failed?.label ?? ''),
  }
}
export function displayReport(
  report: Awaited<ReturnType<typeof diagnose>>,
  locale: string,
  t: Translate,
) {
  return {
    ...report,
    rows: report.rows.map((row) => ({ ...row, label: t(row.label), hint: t(row.hint) })),
    title:
      report.review && locale !== 'en'
        ? t('Review {step}', { step: t(report.review) })
        : t(report.title),
    advice: t(report.advice),
    scope: t(report.scope),
    heading: report.engine + ' · ' + t(report.mode),
  }
}
export function copyReport(report: ReturnType<typeof displayReport>, t: Translate) {
  return copy(
    [
      report.heading,
      report.title,
      report.advice,
      report.scope,
      ...report.rows.map((r) => [r.label, t(r.status), r.hint].filter(Boolean).join(' · ')),
    ].join('\n'),
  )
}
