import { useState } from 'react'
import type { Saved } from '../../connections.logic'
import { engineLabel, label, pages, type Access, type Page } from '../../connections.logic'
import type { Translate } from '../../../../shared/capabilities/locale/locale.types'
type Node = { key: string; row: Saved; page?: Page; name: string }
export function useExplorer(
  rows: Saved[],
  access: Access,
  selected: Saved | undefined,
  t: Translate,
) {
  const [search, update] = useState('')
  const [focus, setFocus] = useState('')
  const [expanded, expand] = useState('')
  const nodes: Node[] = []
  for (const row of rows) {
    const environment = label(row.environment)
    const text = [row.name, engineLabel(row), environment, t(environment)].join(' ').toLowerCase()
    if (!text.includes(search.trim().toLowerCase())) continue
    nodes.push({ key: row.id, row, name: row.name })
    if (expanded === row.id) {
      for (const [page, name] of pages(row, access))
        nodes.push({ key: row.id + '/' + page, row, page, name: t(name) })
    }
  }
  const current =
    nodes.find((n) => n.key === focus) ?? nodes.find((n) => n.key === selected?.id) ?? nodes[0]
  function move(index: number, key: string, tree: HTMLElement) {
    const item = nodes[index]
    if (!item) return
    const parent = item.row.id
    let next = index
    if (key === 'ArrowRight' && !item.page) {
      if (expanded !== parent) {
        expand(parent)
        return
      }
      next++
    } else if (key === 'ArrowLeft') {
      if (item.page) next = nodes.findIndex((n) => n.key === parent)
      else {
        expand('')
        return
      }
    } else if (key === 'Home') next = 0
    else if (key === 'End') next = nodes.length - 1
    else if (key === 'ArrowDown') next++
    else if (key === 'ArrowUp') next--
    tree.querySelectorAll<HTMLButtonElement>('[role=treeitem]')[next]?.focus()
  }
  function setSearch(value: string) {
    setFocus('')
    expand('')
    update(value)
  }
  return { nodes, current, move, search, setSearch, setFocus, expanded, expand }
}
