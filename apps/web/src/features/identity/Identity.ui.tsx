import type { ReactNode } from 'react'

export interface IdentityUIProps {
  title: string
  subtitle: string
  message: string
  contentSlot: ReactNode
}
export function IdentityUI(props: IdentityUIProps) {
  return (
    <main>
      <header>
        <span className="brand">DBMason</span>
        <span>Local workspace</span>
        <span className="badge">Account</span>
      </header>
      <section className="login account">
        <p className="eyebrow">{props.subtitle}</p>
        <h1>{props.title}</h1>
        {props.contentSlot}
        <p className="notice" role="alert">
          {props.message}
        </p>
      </section>
    </main>
  )
}
