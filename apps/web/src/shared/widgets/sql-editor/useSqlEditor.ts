import { useCallback, useLayoutEffect, useMemo, useRef } from 'react'
import type { RefCallback } from 'react'
import { highlightSql } from './sqlEditor.logic'

export function useSqlEditor(value: string, onInput: RefCallback<HTMLTextAreaElement>) {
  const highlightRef = useRef<HTMLPreElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const tokens = useMemo(() => highlightSql(value), [value])
  const attachHighlight = useCallback((node: HTMLPreElement | null) => {
    highlightRef.current = node
  }, [])
  const attachInput = useCallback(
    (node: HTMLTextAreaElement | null) => {
      inputRef.current = node
      onInput(node)
    },
    [onInput],
  )
  const sync = useCallback(() => {
    if (highlightRef.current && inputRef.current) {
      highlightRef.current.scrollTop = inputRef.current.scrollTop
      highlightRef.current.scrollLeft = inputRef.current.scrollLeft
    }
  }, [])
  useLayoutEffect(sync, [sync, value])
  return { attachHighlight, attachInput, tokens, sync }
}
