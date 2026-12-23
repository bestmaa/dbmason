import type { ReactNode } from 'react'
interface ProfilesUIProps {
  copy: { truncated: string }
  menuSlot: ReactNode
  detailSlot: ReactNode
  truncated: boolean
}
export function ProfilesUI(props: ProfilesUIProps) {
  return (
    <section className="grant-profiles">
      {props.menuSlot}
      {props.truncated && <p>{props.copy.truncated}</p>}
      {props.detailSlot}
    </section>
  )
}
