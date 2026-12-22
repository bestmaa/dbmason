import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { CatalogConnector } from './features/catalog/Catalog.connector'
import './styles.css'

const root = document.getElementById('root')
if (root)
  createRoot(root).render(
    <StrictMode>
      <CatalogConnector />
    </StrictMode>,
  )
