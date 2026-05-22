import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ThemeProvider } from '@jetbrains/int-ui-kit'
import { DialRoot } from 'dialkit'
import './styles/fonts.css'
// Must be imported before styles.css and via its own alias — do not remove.
// Rolldown drops Themes.css when it arrives through styles.js; see the
// @jetbrains/int-ui-kit/themes.css alias in vite.config.js for the full note.
import '@jetbrains/int-ui-kit/themes.css'
import '@jetbrains/int-ui-kit/styles.css'
import 'dialkit/styles.css'
import './index.css'
import App from './App.jsx'

// Must match Vite `base` so routes work on GitHub Pages (subpath deploy).
const routerBasename =
  import.meta.env.BASE_URL.replace(/\/$/, '') || undefined

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter basename={routerBasename}>
      <ThemeProvider>
        <App />
        <DialRoot />
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>,
)
