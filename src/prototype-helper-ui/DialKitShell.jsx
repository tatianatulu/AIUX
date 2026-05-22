import { useState, useRef, useEffect, Fragment } from 'react'
import { motion } from 'motion/react'
import { useNavigate } from 'react-router-dom'
import './DialKit.css'

const CARD_MARGIN  = 12
const NAV_DEFAULT  = 224
const DIAL_DEFAULT = 280
const NAV_MIN      = 160
const NAV_MAX      = 400
const DIAL_MIN     = 200
const DIAL_MAX     = 480
const STRIP_WIDTH  = 36
const SPRING       = { type: 'spring', visualDuration: 0.32, bounce: 0 }

const PANEL_BG = '#212121'

/* ─── Shared icons ─────────────────────────────────────────── */

const IconChevron = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className="dt-nav__group-chevron">
    <path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const IconSidebarLeft = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
    <rect x="1.75" y="2.75" width="12.5" height="10.5" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
    <line x1="5.5" y1="2.75" x2="5.5" y2="13.25" stroke="currentColor" strokeWidth="1.3" />
  </svg>
)

const IconSidebarRight = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
    <rect x="1.75" y="2.75" width="12.5" height="10.5" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
    <line x1="10.5" y1="2.75" x2="10.5" y2="13.25" stroke="currentColor" strokeWidth="1.3" />
  </svg>
)

/* ─── Narrow strip (collapsed panel placeholder) ───────────── */

function SideStrip({ side, onClick }) {
  return (
    <button
      className={`dt-strip dt-strip--${side}`}
      onClick={onClick}
      title={`Show ${side} panel`}
    >
      {side === 'left' ? <IconSidebarLeft /> : <IconSidebarRight />}
    </button>
  )
}

/* ─── Left nav panel ───────────────────────────────────────── */

function LeftNav({ taskTitle, navGroups, activePage, onPageChange, onHide, width }) {
  const navigate = useNavigate()

  const [collapsed, setCollapsed] = useState(() =>
    navGroups.map((g) => !!(g.collapsible && g.defaultCollapsed))
  )

  function toggleGroup(gi) {
    setCollapsed((prev) => prev.map((v, i) => (i === gi ? !v : v)))
  }

  return (
    <div className="dt-nav" style={{ background: PANEL_BG, width }}>
      <div className="dt-nav__inner">

        <div className="dt-nav__header">
          <div className="dt-nav__header-row">
            <button className="dt-nav__back" onClick={() => navigate('/')}>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path d="M8.5 2.5L4 7l4.5 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              All Tasks
            </button>
            <button className="dt-nav__close" onClick={onHide} title="Hide left panel">
              <IconSidebarLeft />
            </button>
          </div>
          <h1 className="dt-nav__title">{taskTitle}</h1>
        </div>

        <div className="dt-nav__divider" />

        <div className="dt-nav__pages-scroll">
          {navGroups.map((group, gi) => (
            <Fragment key={gi}>
              {group.heading && (
                <>
                  {gi > 0 && <div className="dt-nav__divider" style={{ margin: '4px 0' }} />}
                  {group.collapsible ? (
                    <button
                      className="dt-nav__group-label dt-nav__group-label--collapsible"
                      onClick={() => toggleGroup(gi)}
                    >
                      {group.heading}
                      <span className={`dt-nav__group-chevron-wrap${collapsed[gi] ? ' is-collapsed' : ''}`}>
                        <IconChevron />
                      </span>
                    </button>
                  ) : (
                    <div className="dt-nav__group-label">{group.heading}</div>
                  )}
                </>
              )}
              {!collapsed[gi] && (
                <div className="dt-nav__pages">
                  {group.items.map((item) => (
                    <button
                      key={item.id}
                      className={`dt-nav__page-item${activePage === item.id ? ' is-active' : ''}`}
                      onClick={() => onPageChange(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </Fragment>
          ))}
        </div>

      </div>
    </div>
  )
}

/* ─── Right description / dial panel ──────────────────────── */

function RightPanel({ pageInfo, activePage, onHide, renderRightExtra }) {
  const info = pageInfo[activePage] ?? { title: activePage, desc: '' }
  const extra = renderRightExtra ? renderRightExtra(activePage) : null

  return (
    <div className="dt-rp" style={{ background: PANEL_BG }}>

      <div className="dt-nav__header">
        <div className="dt-nav__header-row">
          <span className="dt-rp__title">{info.title}</span>
          <button className="dt-nav__close" onClick={onHide} title="Hide right panel">
            <IconSidebarRight />
          </button>
        </div>
        {info.desc && <p className="dt-rp__desc">{info.desc}</p>}
      </div>

      {extra && (
        <>
          <div className="dt-nav__divider" />
          <div className="dt-rp__controls">
            {extra}
          </div>
        </>
      )}

    </div>
  )
}

/* ─── IDE / center area ────────────────────────────────────── */

function IDEArea({ activePage, isOverview, renderContent }) {
  return (
    <div className={`dt-ide-wrap${isOverview ? ' dt-ide-wrap--overview' : ''}`}>
      <div className="dt-ide-content">
        {renderContent(activePage)}
      </div>
    </div>
  )
}

/* ─── Shell ────────────────────────────────────────────────── */

/**
 * DialKitShell — generic three-column prototype shell.
 *
 * @param {string}   taskId           - Route prefix, e.g. "UX-3727" (informational)
 * @param {string}   taskTitle        - Title shown in the left nav header
 * @param {Array}    navGroups        - [{ heading?: string, collapsible?: boolean, defaultCollapsed?: boolean, items: [{ id, label }] }]
 * @param {object}   pageInfo         - { [pageId]: { title, desc } } — right panel content
 * @param {string}   activePage       - Currently active page id
 * @param {Function} setActivePage    - (id) => void
 * @param {Set}      overviewPages    - Page IDs that use the scrollable text-island mode (right panel hidden)
 * @param {Function} renderContent    - (activePage) => JSX — center IDE content
 * @param {Function} renderRightExtra - (activePage) => JSX|null — optional extra controls in right panel
 */
export default function DialKitShell({
  taskId,
  taskTitle,
  navGroups,
  pageInfo,
  activePage,
  setActivePage,
  overviewPages = new Set(['overview']),
  renderContent,
  renderRightExtra,
}) {
  useEffect(() => {
    const pageTitle = pageInfo[activePage]?.title ?? activePage
    const base = `${taskId}: ${pageTitle}`
    document.title = import.meta.env.DEV ? `💻 ${base}` : base
  }, [activePage, pageInfo, taskId])

  const [leftVisible,  setLeftVisible]  = useState(true)
  const [rightVisible, setRightVisible] = useState(true)
  const [navWidth,  setNavWidth]  = useState(NAV_DEFAULT)
  const [dialWidth, setDialWidth] = useState(DIAL_DEFAULT)

  // Suppresses spring during drag; checked at render time (each setNavWidth/setDialWidth
  // call during mousemove triggers a re-render that reads the current ref value).
  const isResizingRef = useRef(false)

  const isOverview    = overviewPages.has(activePage)
  const navSlotWidth  = navWidth  + CARD_MARGIN * 2
  const dialSlotWidth = dialWidth + CARD_MARGIN * 2
  const rightWidth    = isOverview ? 0 : (rightVisible ? dialSlotWidth : STRIP_WIDTH)
  const transition    = isResizingRef.current ? { duration: 0 } : SPRING

  function makeResizeStart(setter, startWidth, min, max, direction = 1) {
    return (e) => {
      e.preventDefault()
      isResizingRef.current = true
      const startX = e.clientX

      const onMove = (ev) => {
        setter(Math.max(min, Math.min(max, startWidth + direction * (ev.clientX - startX))))
      }

      const onUp = () => {
        isResizingRef.current = false
        document.removeEventListener('mousemove', onMove)
        document.removeEventListener('mouseup', onUp)
      }

      document.addEventListener('mousemove', onMove)
      document.addEventListener('mouseup', onUp)
    }
  }

  return (
    <div className="dt-page">

      {/* Left slot */}
      <motion.div
        className="dt-nav-slot"
        style={{ position: 'relative' }}
        initial={false}
        animate={{ width: leftVisible ? navSlotWidth : STRIP_WIDTH }}
        transition={transition}
      >
        {leftVisible
          ? <>
              <LeftNav
                taskTitle={taskTitle}
                navGroups={navGroups}
                activePage={activePage}
                onPageChange={setActivePage}
                onHide={() => { setLeftVisible(false); setRightVisible(false) }}
                width={navWidth}
              />
              <div
                className="dt-resize-handle dt-resize-handle--right"
                onMouseDown={makeResizeStart(setNavWidth, navWidth, NAV_MIN, NAV_MAX)}
              />
            </>
          : <SideStrip
              side="left"
              onClick={() => { setLeftVisible(true); setRightVisible(true) }}
            />
        }
      </motion.div>

      {/* Center IDE area */}
      <IDEArea
        activePage={activePage}
        isOverview={isOverview}
        renderContent={renderContent}
      />

      {/* Right slot — hidden on overview pages */}
      <motion.div
        className="dt-dial-slot"
        style={{ position: 'relative', overflow: 'hidden' }}
        initial={false}
        animate={{ width: rightWidth }}
        transition={transition}
      >
        {!isOverview && (
          rightVisible
            ? <>
                <div
                  className="dt-resize-handle dt-resize-handle--left"
                  onMouseDown={makeResizeStart(setDialWidth, dialWidth, DIAL_MIN, DIAL_MAX, -1)}
                />
                <div className="dt-dial-inner" style={{ width: dialWidth }}>
                  <RightPanel
                    pageInfo={pageInfo}
                    activePage={activePage}
                    onHide={() => setRightVisible(false)}
                    renderRightExtra={renderRightExtra}
                  />
                </div>
              </>
            : <SideStrip side="right" onClick={() => setRightVisible(true)} />
        )}
      </motion.div>

    </div>
  )
}
