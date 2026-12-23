import type { RefCallback } from 'react'
import { SqlEditorUI } from './SqlEditor.ui'
import { useSqlEditor } from './useSqlEditor'
import './sqlEditor.css'

type Props = {
  value: string
  onEdit: (value: string) => void
  inputRef: RefCallback<HTMLTextAreaElement>
}
export function SqlEditorConnector({ value, onEdit, inputRef }: Props) {
  const { attachHighlight, attachInput, tokens, sync } = useSqlEditor(value, inputRef)
  return (
    <SqlEditorUI
      labelSlot={<label htmlFor="active-query-sql">SQL</label>}
      highlightSlot={
        <pre ref={attachHighlight} aria-hidden="true">
          {tokens.map((token, index) => (
            <span key={index} className={'sql-' + token.tone}>
              {token.value}
            </span>
          ))}
          {'\n'}
        </pre>
      }
      inputSlot={
        <textarea
          id="active-query-sql"
          name="sql"
          ref={attachInput}
          rows={6}
          value={value}
          onChange={(event) => onEdit(event.currentTarget.value)}
          onScroll={sync}
          maxLength={32768}
          spellCheck={false}
          wrap="off"
          required
        />
      }
    />
  )
}
