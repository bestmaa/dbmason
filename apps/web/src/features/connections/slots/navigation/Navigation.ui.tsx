import type { ReactNode } from 'react'

export interface NavigationUIProps {
  panelSlot: ReactNode
}

export function NavigationUI(props: NavigationUIProps) {
  return <div className="navigation-shell">{props.panelSlot}</div>
}
