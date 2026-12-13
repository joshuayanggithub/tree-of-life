import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import CustomProto from './proto-custom/CustomProto'
import './base.css'

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <CustomProto />
  </StrictMode>,
)
