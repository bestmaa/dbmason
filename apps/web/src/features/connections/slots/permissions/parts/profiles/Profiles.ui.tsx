import type { ReactNode } from 'react'
interface ProfilesUIProps {
  menuSlot: ReactNode
  detailSlot: ReactNode
  truncated: boolean
}
export function ProfilesUI(props: ProfilesUIProps) {
  return (
    <section className="grant-profiles">
      {props.menuSlot}
      {props.truncated && <p>Only the first 64 saved profiles are listed.</p>}
      {props.detailSlot}
    </section>
  )
}
