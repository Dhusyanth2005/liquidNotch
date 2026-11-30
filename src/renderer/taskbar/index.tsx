import React from 'react'
import ReactDOM from 'react-dom/client'
import { Taskbar } from './Taskbar'
import './taskbar.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Taskbar />
  </React.StrictMode>
)
