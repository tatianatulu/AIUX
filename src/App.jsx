import { Routes, Route, Navigate, Link } from 'react-router-dom'
import UX3730Task from './tasks/UX3730'
import './App.css'

/* ────────────────────────────────────────────
   Task registry — home grid order = completion order (oldest → newest).
   Append new prototypes at the end; do not sort by ticket id.
   ──────────────────────────────────────────── */

const TASKS = [
  {
    id: 'AIUX',
    title: 'TUI + GUI entry point',
    description: 'Main app window prototype.',
    path: '/AIUX/prototype',
    component: UX3730Task,
  },
]

/* ────────────────────────────────────────────
   Home page — task card grid
   ──────────────────────────────────────────── */

function HomePage() {
  return (
    <div className="home">
      <div className="home-header">
        <h1 className="home-title">Int UI Prototypes</h1>
        <p className="home-subtitle">Interactive prototypes for JetBrains IDE features</p>
      </div>
      <div className="home-grid">
        {TASKS.map(task => (
          <Link
            key={task.id}
            className="task-card"
            to={task.path ?? `/${task.id}/overview`}
          >
            <span className="task-card-badge">{task.id}</span>
            <h2 className="task-card-title">{task.title}</h2>
            <p className="task-card-description">{task.description}</p>
            <span className="task-card-arrow">→</span>
          </Link>
        ))}
      </div>
    </div>
  )
}

/* ────────────────────────────────────────────
   App — URL-based routing
   ──────────────────────────────────────────── */

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/AIUX" element={<Navigate to="/AIUX/prototype" replace />} />
      <Route path="/AIUX/:page" element={<UX3730Task />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
