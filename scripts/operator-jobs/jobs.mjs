import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { accounts, createLedger, Denied } from '../project-access/ledger.mjs'
import { credentialPattern, errorStatus } from './contract.mjs'

const services = {
  'orchard-runner': 'orchard',
  'orchard-secondary': 'orchard',
  'harbor-runner': 'harbor',
}
const requester = 'p1'
const minute = 60_000
const queueDelay = 1000
const hash = (credential) => createHash('sha256').update(credential).digest('hex')

export class JobError extends Error {
  constructor(code) {
    super(code)
    this.code = code
    this.status = errorStatus[code]
  }
}

export function createJobs(clock) {
  const directory = new Map()
  const credentials = new Map()
  const identities = new Map()
  const ledger = createLedger(() => {})
  const plans = new Map()
  const jobs = new Map()
  const submissions = new Map()
  const audit = []
  let now = clock()

  for (const id of [...accounts, ...Object.keys(services)]) {
    const project = services[id] ?? null
    const identity = { id, project, expires: now + (project ? 5 : 15) * minute, revoked: false }
    const credential = 'oj1.' + randomBytes(32).toString('hex')
    directory.set(id, credential)
    identities.set(id, identity)
    credentials.set(hash(credential), identity)
  }

  function time() {
    now = Math.max(now, clock())
    return now
  }

  function requireActive(identity) {
    if (identity.revoked) throw new JobError('revoked_credential')
    if (time() >= identity.expires) throw new JobError('expired_credential')
  }

  function authenticate(header) {
    const credential = typeof header === 'string' && header.startsWith('Bearer ') && header.slice(7)
    if (!credential || !credentialPattern.test(credential)) throw new JobError('invalid_credential')
    const identity = credentials.get(hash(credential))
    if (!identity) throw new JobError('invalid_credential')
    requireActive(identity)
    return identity
  }

  function run(command, actor) {
    try {
      return ledger.run(command, actor, time())
    } catch (error) {
      if (!(error instanceof Denied)) throw error
      if (error.status === 400) throw new JobError('invalid_request')
      throw new JobError(error.status === 403 ? 'forbidden' : 'plan_changed')
    }
  }

  function manage(identity, project) {
    if (identity.project) throw new JobError('forbidden')
    const rights = run({ action: 'status' }, identity.id).projects.find((row) => row.id === project)
    if (!rights?.request && !rights?.review) throw new JobError('forbidden')
  }

  function record(
    project,
    owner,
    actor,
    decision,
    { planId = null, jobId = null, error = null } = {},
  ) {
    audit.push({
      cursor: randomUUID(),
      owner,
      event: { at: time(), project, planId, jobId, actor, decision, error },
    })
    if (audit.length > 1000) audit.shift()
  }

  function findPlan(project, planId, identity) {
    const plan = plans.get(planId)
    if (
      !plan ||
      plan.project !== project ||
      (identity.project && plan.service.id !== identity.id)
    ) {
      throw new JobError('not_found')
    }
    return plan
  }

  function snapshot(plan) {
    const entry = run({ action: 'status' }, requester).plans.find((row) => row.id === plan.id)
    const { id, project, target, capability, minutes, emergency, status, reviewers, deadline } =
      entry
    return {
      id,
      project,
      target,
      capability,
      minutes,
      emergency,
      status,
      reviewers,
      deadline,
      service: plan.service.id,
    }
  }

  function requireApproved(plan) {
    const { status } = snapshot(plan)
    if (status === 'pending' || status === 'rejected') throw new JobError('approval_required')
    if (status !== 'approved') throw new JobError('plan_changed')
  }

  function propose(input, identity) {
    const { project, action, planId, target, capability, minutes, emergency } = input
    if (identity.id !== requester) throw new JobError('forbidden')
    const service = identities.get(input.service)
    if (service?.project !== project) throw new JobError('forbidden')
    requireActive(service)
    if (plans.size >= 500) throw new JobError('capacity_reached')
    const command = { action, project, target, capability, minutes, emergency }
    const previous = action === 'replace' ? findPlan(project, planId, identity) : null
    if (previous) command.id = previous.id
    const { id } = run(command, identity.id)
    const plan = { id, project, service, jobId: null }
    plans.set(id, plan)
    if (previous) record(project, previous.service.id, identity.id, 'superseded', { planId })
    record(project, service.id, identity.id, 'proposed', { planId: id })
    return { plan: snapshot(plan) }
  }

  function review(input, identity) {
    const { action, project, planId } = input
    manage(identity, project)
    const plan = findPlan(project, planId, identity)
    const ledgerAction = { reviewGrant: 'review', revokeGrant: 'revoke' }[action] ?? action
    const decision = {
      approve: 'approved',
      reject: 'rejected',
      reviewGrant: 'grant_retained',
      revokeGrant: 'grant_revoked',
    }[action]
    run({ action: ledgerAction, id: planId }, identity.id)
    record(project, plan.service.id, identity.id, decision, { planId, jobId: plan.jobId })
    return { plan: snapshot(plan) }
  }

  function submit(input, identity) {
    const { project, planId, idempotencyKey } = input
    if (!identity.project) throw new JobError('forbidden')
    const plan = findPlan(project, planId, identity)
    const key = identity.id + '/' + idempotencyKey
    const previous = submissions.get(key)
    if (previous) {
      if (previous.planId !== planId) throw new JobError('idempotency_conflict')
      return { job: previous }
    }
    if (plan.jobId) throw new JobError('plan_submitted')
    requireApproved(plan)
    const job = { id: randomUUID(), project, planId, state: 'queued', error: null }
    plan.jobId = job.id
    jobs.set(job.id, { job, plan, due: time() + queueDelay })
    submissions.set(key, job)
    record(project, identity.id, identity.id, 'queued', { planId, jobId: job.id })
    return { job }
  }

  function ownedJob({ project, jobId }, identity) {
    const entry = jobs.get(jobId)
    if (!entry || entry.job.project !== project || entry.plan.service.id !== identity.id) {
      throw new JobError('not_found')
    }
    return entry.job
  }

  function finish(job, identity, state, error = null) {
    job.state = state
    job.error = error
    record(job.project, identity.id, identity.id, state, {
      planId: job.planId,
      jobId: job.id,
      error,
    })
  }

  function tick() {
    ledger.sweep(time())
    for (const { job, plan, due } of jobs.values()) {
      if (job.state !== 'queued' || time() < due) continue
      try {
        requireActive(plan.service)
        requireApproved(plan)
        run({ action: 'execute', id: job.planId }, requester)
      } catch (error) {
        finish(
          job,
          plan.service,
          'failed',
          error instanceof JobError ? error.code : 'internal_error',
        )
        continue
      }
      finish(job, plan.service, 'succeeded')
    }
  }

  function exportAudit({ project, after, limit }, identity) {
    if (!identity.project) manage(identity, project)
    const allowed = audit.filter(
      ({ event, owner }) =>
        event.project === project && (!identity.project || owner === identity.id),
    )
    const offset = after === null ? 0 : allowed.findIndex(({ cursor }) => cursor === after) + 1
    if (after !== null && offset === 0) throw new JobError('invalid_cursor')
    const page = allowed.slice(offset, offset + limit)
    const next = offset + page.length < allowed.length ? page.at(-1).cursor : null
    return { events: page.map(({ event }) => event), next }
  }

  function dispatch(input, header) {
    const { project, action, planId } = input
    const identity = authenticate(header)
    if (identity.project && identity.project !== project) throw new JobError('forbidden')
    switch (action) {
      case 'propose':
      case 'replace':
        return propose(input, identity)
      case 'approve':
      case 'reject':
      case 'reviewGrant':
      case 'revokeGrant':
        return review(input, identity)
      case 'plan':
        if (!identity.project) manage(identity, project)
        return { plan: snapshot(findPlan(project, planId, identity)) }
      case 'submit':
        return submit(input, identity)
      case 'status':
        return { job: ownedJob(input, identity) }
      case 'cancel': {
        const job = ownedJob(input, identity)
        if (job.state === 'queued') finish(job, identity, 'cancelled')
        else if (job.state !== 'cancelled') throw new JobError('job_final')
        return { job }
      }
      case 'audit':
        return exportAudit(input, identity)
      case 'revokeIdentity': {
        if (identity.id !== requester) throw new JobError('forbidden')
        const service = identities.get(input.service)
        if (service?.project !== project) throw new JobError('not_found')
        if (!service.revoked) {
          service.revoked = true
          record(project, service.id, identity.id, 'identity_revoked')
        }
        return { revoked: true }
      }
      case 'read':
        if (identity.project) throw new JobError('forbidden')
        return { report: run({ action: 'read', project }, identity.id).report }
      default:
        throw new JobError('invalid_request')
    }
  }

  return { directory, dispatch, tick }
}
