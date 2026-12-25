import { get, render } from './view.mjs'

let token
let state = { data: null, selected: null, query: '', detail: null }
let sequence = 0
let searchTimer
let editing
const editor = get('editor')
const editorForm = get('editor-form')
const status = (message = '') => {
  get('status').textContent = message
}
const paint = () => render(state, actions)

async function api(input, auth = token) {
  const headers = { 'Content-Type': 'application/json' }
  if (auth) headers.Authorization = 'Bearer ' + auth
  const response = await fetch('/api', { method: 'POST', headers, body: JSON.stringify(input) })
  if (!response.ok) throw new Error(String(response.status))
  return response.json()
}

function account(actor) {
  get('workspace').hidden = !actor
  get('login').hidden = !!actor
  document.querySelector('.session').hidden = !actor
  get('actor').textContent = actor === 'owner' ? 'Owner' : 'Restricted reader'
}

async function load(input = { action: 'view' }) {
  clearTimeout(searchTimer)
  const current = ++sequence
  state.detail = null
  status('Checking live catalog…')
  try {
    const data = await api(input)
    if (current !== sequence) return
    state.data = data
    state.selected = data.selected ?? state.selected
    if (!data.groups.some((group) => group.id === state.selected)) state.selected = null
    status(input.action === 'view' ? '' : 'Group updated.')
  } catch {
    if (current !== sequence) return
    state.data = null
    status('Could not complete the request. Refresh the catalog to continue.')
  }
  paint()
}

function update(group, input) {
  return load({ group: group.id, revision: group.revision, ...input })
}

function members(group, entries) {
  return update(group, { action: 'members', entries })
}

const actions = {
  navigate(id) {
    state.selected = id
    state.data = null
    state.detail = null
    paint()
    void load()
  },
  async open(entry) {
    const current = ++sequence
    state.detail = null
    paint()
    status('Resolving resource…')
    try {
      const result = await api({ action: 'open', target: entry.id })
      if (current !== sequence) return
      const { entry: opened, ...data } = result
      state.data = data
      if (!data.groups.some((group) => group.id === state.selected)) state.selected = null
      state.detail = opened
      status()
      paint()
    } catch {
      if (current !== sequence) return
      state.data = null
      paint()
      await load()
      if (current + 1 === sequence) status('Resource is no longer available.')
    }
  },
  edit(action, group) {
    editing = { action, group }
    const deleting = action === 'delete'
    get('editor-title').textContent = deleting
      ? 'Delete group'
      : group
        ? 'Rename group'
        : 'New group'
    get('editor-label').hidden = deleting
    editorForm.elements.name.required = !deleting
    editorForm.elements.name.value = group?.name ?? ''
    get('editor-note').textContent = deleting ? 'This removes the group from navigation.' : ''
    get('confirm').textContent = deleting ? 'Delete group' : 'Save group'
    editor.showModal()
  },
  moveGroup(group, direction) {
    void update(group, { action: 'move', direction, order: state.data.order })
  },
  moveEntry(group, index, direction) {
    const entries = group.entries.map((entry) => entry.id)
    const [entry] = entries.splice(index, 1)
    entries.splice(index + direction, 0, entry)
    void members(group, entries)
  },
  addEntry(group, id) {
    void members(group, [...group.entries.map((entry) => entry.id), id])
  },
  removeEntry(group, entry) {
    void members(
      group,
      group.entries.filter((item) => item !== entry).map((item) => item.id),
    )
  },
}

get('create').addEventListener('click', () => actions.edit('create'))
get('catalog').addEventListener('click', () => actions.navigate(null))
get('refresh').addEventListener('click', () => actions.navigate(state.selected))
get('cancel').addEventListener('click', () => editor.close())
editorForm.addEventListener('submit', (event) => {
  event.preventDefault()
  const { action, group } = editing
  const name = editorForm.elements.name.value
  editor.close()
  if (action === 'create') void load({ action, name, entries: [] })
  else void update(group, { action, name })
})
get('search').addEventListener('input', (event) => {
  state.query = event.target.value.trim().toLowerCase()
  sequence++
  state.data = null
  state.detail = null
  paint()
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => void load(), 200)
})
get('login-form').addEventListener('submit', async (event) => {
  event.preventDefault()
  const form = event.currentTarget
  const { actor, key } = Object.fromEntries(new FormData(form))
  const submit = form.querySelector('button')
  form.elements.key.value = ''
  submit.disabled = true
  try {
    const result = await api({ action: 'login', actor, key })
    token = result.token
    account(actor)
    await load()
  } catch {
    status('Sign-in unavailable. Check the local account and key.')
  } finally {
    submit.disabled = false
  }
})
get('signout').addEventListener('click', () => {
  const previous = token
  token = undefined
  sequence++
  clearTimeout(searchTimer)
  editor.close()
  editing = undefined
  editorForm.reset()
  get('editor-title').textContent = ''
  get('editor-note').textContent = ''
  state = { data: null, selected: null, query: '', detail: null }
  get('search').value = ''
  paint()
  status()
  account()
  void api({ action: 'logout' }, previous).catch(() => {})
})
