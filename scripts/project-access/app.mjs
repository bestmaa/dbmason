const byId = (id) => document.getElementById(id)
const login = byId('login')
const form = byId('request')
const fields = form.elements
const time = (ms) => new Date(ms).toLocaleTimeString()
const change = (item) =>
  [item.project, item.target, item.capability, item.id.slice(0, 8)].join(' · ')
let token
let editing
let pending = false
let previous = ''

function add(parent, tag, text = '', style = '') {
  const node = document.createElement(tag)
  node.textContent = text
  node.className = style
  parent.append(node)
  return node
}
function button(parent, name, action, item) {
  const node = add(parent, 'button', name)
  node.onclick = () => request({ action, id: item.id })
  return node
}
function list(id, items, render) {
  const parent = byId(id)
  parent.replaceChildren()
  if (!items.length) add(parent, id === 'events' ? 'li' : 'p', 'Nothing to show.')
  items.forEach((item) => render(parent, item))
}
function edit(item) {
  editing = item?.id
  fields.project.disabled = !!editing
  byId('submit').textContent = editing ? 'Replace and reset approvals' : 'Submit request'
  byId('cancel').hidden = !editing
  if (item) {
    fields.project.value = item.project
    fields.project.onchange()
    for (const key of ['target', 'minutes', 'capability']) fields[key].value = item[key]
    fields.emergency.checked = item.emergency
    fields.target.focus()
  } else {
    form.reset()
    fields.project.onchange?.()
  }
  fields.minutes.max = fields.emergency.checked ? '15' : '240'
}
function render(state) {
  const { actor, projects, grants, events, plans } = state
  byId('actor').textContent = actor
  login.hidden = true
  byId('workspace').hidden = byId('logout').hidden = false
  const owned = projects.filter((project) => project.request)
  form.hidden = !owned.length
  const canReview = (item) =>
    item.target !== actor &&
    projects.some((project) => project.id === item.project && project.review)
  const selected = fields.project.value
  fields.project.replaceChildren(...owned.map(({ id }) => new Option(id, id)))
  if (selected) fields.project.value = selected
  fields.project.onchange = () => {
    const current = fields.target.value
    const options = owned.find(({ id }) => id === fields.project.value)?.eligible ?? []
    fields.target.replaceChildren(...options.map((id) => new Option(id, id)))
    if (options.includes(current)) fields.target.value = current
  }
  fields.project.onchange()
  list('projects', projects, (parent, project) => {
    const row = add(parent, 'article', '', 'row')
    add(row, 'b', project.id)
    if (project.request) add(row, 'span', 'Request membership', 'badge')
    if (project.review) add(row, 'span', 'Review access', 'badge')
    if (project.read) {
      const read = add(row, 'button', 'Read ' + project.id + ' report')
      read.onclick = () => request({ action: 'read', project: project.id })
    }
  })
  function card(parent, item) {
    const article = add(parent, 'article')
    const row = add(article, 'div', '', 'row')
    add(row, 'b', change(item))
    if (item.emergency) add(row, 'span', 'Emergency', 'urgent')
    add(row, 'span', item.status === 'reviewDue' ? 'Review due · suspended' : item.status, 'badge')
    return article
  }
  list('grants', [...grants].reverse(), (parent, grant) => {
    const article = card(parent, grant)
    add(
      article,
      'p',
      'Expires ' +
        time(grant.expires) +
        (grant.reviewAt < grant.expires ? ' · Review at ' + time(grant.reviewAt) : ''),
    )
    if (!canReview(grant) || !['active', 'reviewDue'].includes(grant.status)) return
    const actions = add(article, 'div', '', 'actions')
    if (grant.status === 'reviewDue') button(actions, 'Retain access', 'review', grant)
    button(actions, 'Revoke access', 'revoke', grant)
  })
  list('plans', [...plans].reverse(), (parent, plan) => {
    const article = card(parent, plan)
    add(
      article,
      'p',
      plan.minutes +
        ' min · Requested by ' +
        plan.requester +
        ' · Deadline ' +
        time(plan.deadline) +
        ' · Reviewers ' +
        (plan.reviewers.join(', ') || '—'),
    )
    if (!['pending', 'approved'].includes(plan.status)) return
    const actions = add(article, 'div', '', 'actions')
    if (actor === plan.requester) {
      add(actions, 'button', 'Edit request').onclick = () => edit(plan)
      if (plan.status === 'approved') button(actions, 'Apply membership', 'execute', plan)
    } else if (canReview(plan) && !plan.reviewers.includes(actor) && plan.status === 'pending') {
      button(actions, 'Approve', 'approve', plan)
      button(actions, 'Reject', 'reject', plan)
    }
  })
  list('events', events, (parent, event) => {
    add(
      parent,
      'li',
      [
        time(event.at),
        event.project,
        event.id.slice(0, 8),
        event.decision,
        event.actor ?? 'scheduled',
      ].join(' · '),
    )
  })
}
function clear() {
  token = undefined
  previous = ''
  edit()
  byId('workspace').hidden = byId('logout').hidden = true
  login.hidden = false
  for (const id of ['projects', 'grants', 'plans', 'events', 'actor', 'report'])
    byId(id).replaceChildren()
  fields.project.replaceChildren()
  fields.target.replaceChildren()
  fields.project.onchange = null
}
async function request(input, quiet = false) {
  if (pending) return
  pending = true
  document.body.setAttribute('aria-busy', 'true')
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = 'Bearer ' + token
  if (!quiet) byId('message').textContent = ''
  try {
    const response = await fetch('/api', {
      method: 'POST',
      headers,
      body: JSON.stringify(input),
      credentials: 'omit',
      signal: AbortSignal.timeout(5000),
    })
    if (response.status === 401 || input.action === 'logout') {
      clear()
      if (response.status === 401)
        byId('message').textContent = 'Session unavailable. Sign in again.'
      return
    }
    if (!response.ok) {
      byId('message').textContent = 'Request denied. Refresh and check permissions and deadlines.'
      return
    }
    const { token: next, report, id, ...state } = await response.json()
    if (next) token = next
    if (id) edit()
    const snapshot = JSON.stringify(state)
    if (!quiet || snapshot !== previous) {
      previous = snapshot
      byId('report').textContent = report ?? ''
      render(state)
    }
  } catch {
    clear()
    byId('message').textContent = 'Connection lost. Sign in and review the latest decisions.'
  } finally {
    pending = false
    document.body.setAttribute('aria-busy', 'false')
  }
}
login.onsubmit = (event) => {
  event.preventDefault()
  const input = Object.fromEntries(new FormData(login))
  login.reset()
  request({ action: 'login', ...input })
}
fields.emergency.onchange = () => {
  fields.minutes.max = fields.emergency.checked ? '15' : '240'
  if (fields.emergency.checked && fields.minutes.valueAsNumber > 15) fields.minutes.value = '15'
}
form.onsubmit = (event) => {
  event.preventDefault()
  request({
    action: editing ? 'replace' : 'propose',
    id: editing,
    project: fields.project.value,
    target: fields.target.value,
    capability: fields.capability.value,
    minutes: fields.minutes.valueAsNumber,
    emergency: fields.emergency.checked,
  })
}
byId('cancel').onclick = () => edit()
byId('logout').onclick = () => request({ action: 'logout' })
byId('refresh').onclick = () => request({ action: 'status' })
setInterval(() => {
  if (token && !document.hidden) request({ action: 'status' }, true)
}, 5000)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) byId('report').textContent = ''
  if (token && !document.hidden) request({ action: 'status' })
})
