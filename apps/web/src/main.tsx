import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { IdentityConnector } from './features/identity/Identity.connector'
import { LocaleProvider } from './LocaleProvider'
import './styles.css'
import './connections.css'
import './features/connections/slots/doctor/doctor.css'
import './workspace.css'
import './navigation.css'
import './features/connections/slots/permissions/permissions.css'
import './features/connections/slots/permissions/parts/matrix/matrix.css'
import './features/connections/slots/permissions/parts/profiles/profiles.css'
import './features/audit/audit.css'

const root = document.getElementById('root')
if (root)
  createRoot(root).render(
    <StrictMode>
      <LocaleProvider>
        <IdentityConnector />
      </LocaleProvider>
    </StrictMode>,
  )
