import type { ReactNode } from 'react'

export interface IdentityUIProps {
  title: string
  subtitle: string
  message: string
  contentSlot: ReactNode
  formSlot: ReactNode
  workspaceCaption: string
  accountCaption: string
}
export function IdentityUI(props: IdentityUIProps) {
  return (
    <main>
      <header>
        <span className="brand">DBMason</span>
        <span>{props.workspaceCaption}</span>
        <span className="badge">{props.accountCaption}</span>
      </header>
      <section className="login account">
        <p className="eyebrow">{props.subtitle}</p>
        <h1>{props.title}</h1>
        {props.contentSlot}
        {props.formSlot}
        <p className="notice" role="alert">
          {props.message}
        </p>
      </section>
    </main>
  )
}
