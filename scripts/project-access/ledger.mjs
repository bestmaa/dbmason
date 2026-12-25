import { randomUUID } from 'node:crypto'

export const accounts = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6']
const teams = [
  { id: 'orchard', owner: 'p1', reviewers: ['p2', 'p3'], report: 'Orchard · 24 active jobs' },
  { id: 'harbor', owner: 'p1', reviewers: ['p2', 'p4'], report: 'Harbor · 12 active jobs' },
]
const minute = 60_000
const approvalWindow = 5 * minute
const interval = (emergency) => (emergency ? 2 : 60) * minute
const inReview = (plan) => ['pending', 'approved'].includes(plan.status)
const current = (grant) => ['active', 'reviewDue'].includes(grant.status)
const exact = (input, fields) =>
  Object.keys(input).length === fields.length + 1 &&
  Object.hasOwn(input, 'action') &&
  fields.every((key) => Object.hasOwn(input, key))

export class Denied extends Error {
  constructor(status = 403) {
    super('Request denied')
    this.status = status
  }
}

export function createLedger(invalidate) {
  const plans = []
  const grants = []
  const events = []
  const versions = new Map()
  const version = (project, actor) => versions.get(project + '/' + actor) ?? 0
  const team = (id) => teams.find((item) => item.id === id)
  function record(now, decision, actor, item) {
    events.push({ at: now, project: item.project, id: item.id, decision, actor })
    if (events.length > 1000) events.shift()
  }
  function access(actor, project, capability) {
    const group = team(project)
    if (!group) return false
    if (capability === 'request') return actor === group.owner
    return (
      group.reviewers.includes(actor) ||
      grants.some(
        (grant) =>
          grant.project === project &&
          grant.target === actor &&
          grant.status === 'active' &&
          grant.capability === capability,
      )
    )
  }
  function valid(plan) {
    return (
      access(plan.requester, plan.project, 'request') &&
      version(plan.project, plan.target) === plan.targetVersion &&
      plan.approvals.every(
        (vote) =>
          access(vote.actor, plan.project, 'review') &&
          version(plan.project, vote.actor) === vote.version,
      )
    )
  }
  function changed(item) {
    const { project, target } = item
    versions.set(project + '/' + target, version(project, target) + 1)
    invalidate(target)
  }
  function finish(item, status, actor, now) {
    item.status = status
    record(now, status, actor, item)
  }
  function sweep(now) {
    for (const grant of grants) {
      if (!current(grant)) continue
      if (now >= grant.expires) finish(grant, 'expired', null, now)
      else if (grant.status === 'active' && now >= grant.reviewAt)
        finish(grant, 'reviewDue', null, now)
      else continue
      changed(grant)
    }
    for (const plan of plans) {
      if (!inReview(plan)) continue
      if (now >= plan.deadline) finish(plan, 'expired', null, now)
      else if (!valid(plan)) finish(plan, 'invalidated', null, now)
    }
  }
  function propose(input, actor, now) {
    const { project, target, capability, minutes, emergency } = input
    const replacing = input.action === 'replace'
    const fields = ['project', 'target', 'capability', 'minutes', 'emergency']
    if (replacing) fields.push('id')
    if (
      !exact(input, fields) ||
      !accounts.includes(target) ||
      !['read', 'review'].includes(capability) ||
      typeof emergency !== 'boolean' ||
      !Number.isInteger(minutes) ||
      minutes < 1 ||
      minutes > (emergency ? 15 : 240)
    )
      throw new Denied(400)
    if (
      !access(actor, project, 'request') ||
      actor === target ||
      team(project).reviewers.includes(target)
    )
      throw new Denied()
    if (
      plans.length >= 500 ||
      grants.some((grant) => grant.project === project && grant.target === target && current(grant))
    )
      throw new Denied(409)
    if (replacing) {
      const old = plans.find((item) => item.id === input.id)
      if (!old || old.project !== project || old.requester !== actor || !inReview(old))
        throw new Denied(409)
      finish(old, 'superseded', actor, now)
    }
    const plan = {
      id: randomUUID(),
      requester: actor,
      project,
      target,
      capability,
      minutes,
      emergency,
      deadline: now + approvalWindow,
      targetVersion: version(project, target),
      approvals: [],
      status: 'pending',
    }
    plans.push(plan)
    record(now, 'proposed', actor, plan)
    return plan.id
  }
  function decide(input, actor, now) {
    const plan = plans.find((item) => item.id === input.id)
    if (plan && plan.requester !== actor && !access(actor, plan.project, 'review'))
      throw new Denied()
    if (!plan || !inReview(plan) || !valid(plan) || now >= plan.deadline) throw new Denied(409)
    if (input.action === 'execute') {
      if (actor !== plan.requester || plan.status !== 'approved' || plan.approvals.length !== 2)
        throw new Denied()
      const { id, target, project, capability, emergency, minutes } = plan
      const expires = now + minutes * minute
      const grant = {
        id,
        project,
        target,
        capability,
        emergency,
        status: 'active',
        expires,
        reviewAt: Math.min(expires, now + interval(emergency)),
      }
      grants.push(grant)
      changed(grant)
      finish(plan, 'executed', actor, now)
      return
    }
    if (
      actor === plan.requester ||
      actor === plan.target ||
      plan.status !== 'pending' ||
      !access(actor, plan.project, 'review') ||
      plan.approvals.some((vote) => vote.actor === actor)
    )
      throw new Denied()
    if (input.action === 'reject') return finish(plan, 'rejected', actor, now)
    plan.approvals.push({ actor, version: version(plan.project, actor) })
    if (plan.approvals.length === 2) plan.status = 'approved'
    record(now, 'approved', actor, plan)
  }
  function review(input, actor, now) {
    const grant = grants.find((item) => item.id === input.id)
    if (!grant || !current(grant)) throw new Denied(409)
    if (actor === grant.target || !access(actor, grant.project, 'review')) throw new Denied()
    if (input.action === 'revoke') finish(grant, 'revoked', actor, now)
    else {
      if (grant.status !== 'reviewDue') throw new Denied(409)
      grant.reviewAt = Math.min(grant.expires, now + interval(grant.emergency))
      grant.status = 'active'
      record(now, 'reviewed', actor, grant)
    }
    changed(grant)
  }
  function snapshot(actor) {
    const projects = teams
      .map(({ id }) => ({
        id,
        request: access(actor, id, 'request'),
        eligible: access(actor, id, 'request')
          ? accounts.filter(
              (candidate) => candidate !== actor && !team(id).reviewers.includes(candidate),
            )
          : [],
        review: access(actor, id, 'review'),
        read: access(actor, id, 'read'),
      }))
      .filter((item) => item.request || item.review || item.read)
    const manage = (item) =>
      access(actor, item.project, 'request') || access(actor, item.project, 'review')
    return {
      actor,
      projects,
      grants: grants.filter((item) => manage(item) || item.target === actor),
      plans: plans.filter(manage).map(({ targetVersion: _version, approvals, ...plan }) => ({
        ...plan,
        reviewers: approvals.map((vote) => vote.actor),
      })),
      events: events.filter(manage).slice(-100).reverse(),
    }
  }
  function run(input, actor, now) {
    sweep(now)
    const { action, project } = input
    let id, report
    if (action === 'read' && exact(input, ['project'])) {
      if (!access(actor, project, 'read')) throw new Denied()
      report = team(project).report
    } else if (['propose', 'replace'].includes(action)) id = propose(input, actor, now)
    else if (['approve', 'reject', 'execute'].includes(action) && exact(input, ['id']))
      decide(input, actor, now)
    else if (['review', 'revoke'].includes(action) && exact(input, ['id']))
      review(input, actor, now)
    else if (action !== 'status' || !exact(input, [])) throw new Denied(400)
    sweep(now)
    return { ...snapshot(actor), id, report }
  }
  return { run, sweep }
}
