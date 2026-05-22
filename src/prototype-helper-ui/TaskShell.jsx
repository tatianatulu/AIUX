import { useState, useEffect, cloneElement, isValidElement } from 'react'

const STORAGE_KEY = 'int-ui-prototypes-sidebar-open'

function readStoredOpen() {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    if (v === null) return true
    return v === 'true'
  } catch {
    return true
  }
}

/**
 * Shared prototype layout: fixed sidebar + main content, with hide/show toggle.
 * Persists open state in localStorage (STORAGE_KEY).
 */
export default function TaskShell({ className = '', sidebar, children }) {
  const [sidebarOpen, setSidebarOpen] = useState(readStoredOpen)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, String(sidebarOpen))
    } catch {
      /* ignore quota / private mode */
    }
  }, [sidebarOpen])

  const rootClass = ['app-layout', className, sidebarOpen ? '' : 'sidebar-collapsed']
    .filter(Boolean)
    .join(' ')

  const sidebarNode = isValidElement(sidebar)
    ? cloneElement(sidebar, {
        id: 'prototype-task-sidebar',
        'aria-hidden': sidebarOpen ? undefined : true,
      })
    : sidebar

  return (
    <div className={rootClass}>
      <button
        type="button"
        className="sidebar-toggle"
        onClick={() => setSidebarOpen((o) => !o)}
        aria-expanded={sidebarOpen}
        aria-controls="prototype-task-sidebar"
        title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
      >
        {sidebarOpen ? '«' : '»'}
      </button>
      {sidebarNode}
      <main className="content">{children}</main>
    </div>
  )
}
