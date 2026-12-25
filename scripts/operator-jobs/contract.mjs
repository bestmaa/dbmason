// @ts-check

export const version = 1
export const apiPath = '/operator-jobs/v1'
export const maxBody = 4096
export const maxPage = 25
export const maxResponse = 16384
export const credentialPattern = /^oj1\.[0-9a-f]{64}$/u

/** @typedef {'orchard' | 'harbor'} Project */
/** @typedef {'read' | 'review'} Capability */
/** @typedef {{ project: Project, service: string, target: string, capability: Capability, minutes: number, emergency: boolean }} Proposal */
/** @typedef {{ project: Project, planId: string }} PlanRef */
/** @typedef {{ project: Project, jobId: string }} JobRef */
/** @typedef {{ action: 'propose' } & Proposal
 * | ({ action: 'replace' } & Proposal & PlanRef)
 * | ({ action: 'approve' | 'reject' | 'plan' | 'reviewGrant' | 'revokeGrant' } & PlanRef)
 * | ({ action: 'submit', idempotencyKey: string } & PlanRef)
 * | ({ action: 'status' | 'cancel' } & JobRef)
 * | { action: 'audit', project: Project, limit: number, after: string | null }
 * | { action: 'revokeIdentity', project: Project, service: string }
 * | { action: 'read', project: Project }} Command */
/** @typedef {'queued' | 'succeeded' | 'cancelled' | 'failed'} JobState */
/** @typedef {'pending' | 'approved' | 'rejected' | 'superseded' | 'expired' | 'invalidated' | 'executed'} PlanState */
/** @typedef {{ id: string, project: Project, planId: string, state: JobState, error: ErrorCode | null }} Job */
/** @typedef {Proposal & { id: string, status: PlanState, reviewers: string[], deadline: number }} Plan */
/** @typedef {{ at: number, project: Project, planId: string | null, jobId: string | null, actor: string, decision: string, error: ErrorCode | null }} AuditEvent */
/** @typedef {{ job: Job } | { plan: Plan } | { events: AuditEvent[], next: string | null } | { revoked: true } | { report: string }} Result */

export const errorStatus = Object.freeze({
  invalid_request: 400,
  invalid_cursor: 400,
  invalid_credential: 401,
  expired_credential: 401,
  revoked_credential: 401,
  forbidden: 403,
  not_found: 404,
  approval_required: 409,
  plan_changed: 409,
  plan_submitted: 409,
  idempotency_conflict: 409,
  job_final: 409,
  request_too_large: 413,
  unsupported_media_type: 415,
  capacity_reached: 429,
  internal_error: 500,
})

/** @typedef {keyof typeof errorStatus} ErrorCode */
/** @typedef {{ version: 1, data: Result } | { version: 1, error: { code: ErrorCode | 'unavailable', status: number } }} Reply */

const id = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u
const service = /^[a-z][a-z-]{0,31}$/u
/** @param {unknown} value @returns {value is Record<string, unknown>} */
const record = (value) => !!value && typeof value === 'object' && !Array.isArray(value)
/** @param {unknown} value */
const isId = (value) => typeof value === 'string' && id.test(value)
/** @param {unknown} value */
const isService = (value) => typeof value === 'string' && service.test(value)
/** @param {unknown} value */
const isProject = (value) => value === 'orchard' || value === 'harbor'
/** @param {unknown} value @param {number} min @param {number} max */
const within = (value, min, max) =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
/** @param {Record<string, unknown>} value @param {string[]} fields */
const exact = (value, fields) =>
  Object.keys(value).length === fields.length + 2 &&
  Object.hasOwn(value, 'project') &&
  fields.every((key) => Object.hasOwn(value, key))

/** @param {unknown} value @returns {value is Command} */
export function isCommand(value) {
  if (!record(value) || !Object.hasOwn(value, 'action') || !isProject(value.project)) return false
  switch (value.action) {
    case 'propose':
    case 'replace': {
      const fields = ['service', 'target', 'capability', 'minutes', 'emergency']
      if (value.action === 'replace') {
        if (!isId(value.planId)) return false
        fields.push('planId')
      }
      return (
        exact(value, fields) &&
        isService(value.service) &&
        typeof value.target === 'string' &&
        /^p[1-6]$/u.test(value.target) &&
        (value.capability === 'read' || value.capability === 'review') &&
        typeof value.emergency === 'boolean' &&
        within(value.minutes, 1, value.emergency ? 15 : 240)
      )
    }
    case 'approve':
    case 'reject':
    case 'plan':
    case 'reviewGrant':
    case 'revokeGrant':
      return exact(value, ['planId']) && isId(value.planId)
    case 'submit':
      return (
        exact(value, ['planId', 'idempotencyKey']) &&
        isId(value.planId) &&
        isId(value.idempotencyKey)
      )
    case 'status':
    case 'cancel':
      return exact(value, ['jobId']) && isId(value.jobId)
    case 'audit':
      return (
        exact(value, ['limit', 'after']) &&
        within(value.limit, 1, maxPage) &&
        (value.after === null || isId(value.after))
      )
    case 'revokeIdentity':
      return exact(value, ['service']) && isService(value.service)
    case 'read':
      return exact(value, [])
    default:
      return false
  }
}

/** @param {unknown} code @returns {code is ErrorCode} */
export function isErrorCode(code) {
  return typeof code === 'string' && Object.hasOwn(errorStatus, code)
}

/** @param {unknown} value @param {string[]} fields @returns {value is Record<string, unknown>} */
function shape(value, fields) {
  return (
    record(value) &&
    Object.keys(value).length === fields.length &&
    fields.every((key) => Object.hasOwn(value, key))
  )
}

/** @param {unknown} value */
const reference = (value) => value === null || isId(value)
/** @param {unknown} value */
const safeCode = (value) => value === null || isErrorCode(value)

/** @param {Command['action']} action @param {unknown} value @returns {value is Result} */
function isResult(action, value) {
  switch (action) {
    case 'propose':
    case 'replace':
    case 'plan':
    case 'approve':
    case 'reject':
    case 'reviewGrant':
    case 'revokeGrant': {
      if (!shape(value, ['plan'])) return false
      const plan = value.plan
      return (
        shape(plan, [
          'id',
          'project',
          'target',
          'capability',
          'minutes',
          'emergency',
          'status',
          'reviewers',
          'deadline',
          'service',
        ]) &&
        isId(plan.id) &&
        isCommand({
          action: 'propose',
          project: plan.project,
          service: plan.service,
          target: plan.target,
          capability: plan.capability,
          minutes: plan.minutes,
          emergency: plan.emergency,
        }) &&
        [
          'pending',
          'approved',
          'rejected',
          'superseded',
          'expired',
          'invalidated',
          'executed',
        ].some((state) => state === plan.status) &&
        Array.isArray(plan.reviewers) &&
        plan.reviewers.length <= 2 &&
        plan.reviewers.every((actor) => typeof actor === 'string' && /^p[1-6]$/u.test(actor)) &&
        typeof plan.deadline === 'number' &&
        Number.isSafeInteger(plan.deadline)
      )
    }
    case 'submit':
    case 'status':
    case 'cancel': {
      if (!shape(value, ['job'])) return false
      const job = value.job
      return (
        shape(job, ['id', 'project', 'planId', 'state', 'error']) &&
        isId(job.id) &&
        isProject(job.project) &&
        isId(job.planId) &&
        ['queued', 'succeeded', 'cancelled', 'failed'].some((state) => state === job.state) &&
        safeCode(job.error)
      )
    }
    case 'audit':
      return (
        shape(value, ['events', 'next']) &&
        reference(value.next) &&
        Array.isArray(value.events) &&
        value.events.length <= maxPage &&
        value.events.every(
          (event) =>
            shape(event, ['at', 'project', 'planId', 'jobId', 'actor', 'decision', 'error']) &&
            typeof event.at === 'number' &&
            Number.isSafeInteger(event.at) &&
            isProject(event.project) &&
            reference(event.planId) &&
            reference(event.jobId) &&
            typeof event.actor === 'string' &&
            /^[a-z][a-z0-9-]{0,31}$/u.test(event.actor) &&
            typeof event.decision === 'string' &&
            /^[a-z_]{1,32}$/u.test(event.decision) &&
            safeCode(event.error),
        )
      )
    case 'revokeIdentity':
      return shape(value, ['revoked']) && value.revoked === true
    case 'read':
      return (
        shape(value, ['report']) && typeof value.report === 'string' && value.report.length <= 256
      )
  }
}

/** @param {ErrorCode | 'unavailable'} code @returns {Reply} */
export function errorReply(code) {
  return { version, error: { code, status: code === 'unavailable' ? 503 : errorStatus[code] } }
}

/** @param {string} origin */
export function isLoopbackOrigin(origin) {
  try {
    const url = new URL(origin)
    return (
      /^http:\/\/127\.0\.0\.1:[0-9]{1,5}$/u.test(origin) &&
      url.origin === origin &&
      Number(url.port) > 0
    )
  } catch {
    return false
  }
}

/**
 * @param {string} origin
 * @param {string} credential
 * @param {typeof fetch} [transport]
 * @returns {(input: Command) => Promise<Reply>}
 */
export function createClient(origin, credential, transport = fetch) {
  return async (input) => {
    if (!isLoopbackOrigin(origin) || !isCommand(input)) return errorReply('invalid_request')
    if (!credentialPattern.test(credential)) return errorReply('invalid_credential')
    try {
      const response = await transport(origin + apiPath, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + credential },
        body: JSON.stringify(input),
        credentials: 'omit',
        redirect: 'error',
        signal: AbortSignal.timeout(5000),
      })
      /** @type {unknown} */
      const output = await response.json()
      if (!record(output) || output.version !== version) return errorReply('unavailable')
      if (response.status === 200 && isResult(input.action, output.data)) {
        return { version, data: output.data }
      }
      if (record(output.error) && isErrorCode(output.error.code)) {
        if (response.status === errorStatus[output.error.code]) return errorReply(output.error.code)
      }
    } catch {
      // Keep transport details and credentials out of client errors.
    }
    return errorReply('unavailable')
  }
}
