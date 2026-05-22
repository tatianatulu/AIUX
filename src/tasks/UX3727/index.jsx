import { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { useParams, useNavigate } from 'react-router-dom'
import { Checkbox, Dropdown, Button, Banner, Icon, Alert, SegmentedControl, DEFAULT_SETTINGS_TREE_ITEMS, SettingsDialog, MainWindow, OpenProjectAlert, Popup, PopupCell, PositionedPopup, ToolbarIconButton } from '@jetbrains/int-ui-kit'
import ReactMarkdown from 'react-markdown'
import remarkBreaks from 'remark-breaks'
import '../../styles/MarkdownPage.css'
import './UX3727.css'
import DemoPlayer from '../../components/DemoPlayer'
import DialKitShell from '../../components/DialKitShell'

import overviewContent from '../../../ux-tasks/UX-3727 non-modal IDE settings dialogs/Solution overview.md?raw'

/* ────────────────────────────────────────────
   Project data
   ──────────────────────────────────────────── */

const PROJECTS = [
  { name: 'intellij', icon: 'ij', color: 'cobalt' },
  { name: 'IslandThemes', icon: 'IT', color: 'grass' },
  { name: 'common-math', icon: 'cm', color: 'violet' },
]

/** macOS project tab — full label per Int UI Kit / Figma (`project – file [module]`) */
function projectTabLabel(project, fileName = 'FunctionUtils.java') {
  return `${project.name} – ${fileName} [main]`
}

/* ────────────────────────────────────────────
   Reusable: Project icon (small, for header)
   ──────────────────────────────────────────── */

function ProjectIcon({ icon, color, size = 16 }) {
  const textSize = size <= 16 ? 9 : 12
  const radius = size <= 16 ? 3 : 4
  return (
    <div
      className={`ux3727-header-project-icon project-icon project-icon-${color}`}
      style={{ width: size, height: size }}
    >
      <div className="project-icon-background" style={{ borderRadius: radius }}>
        <span className="project-icon-text" style={{ fontSize: textSize, textTransform: 'uppercase' }}>{icon}</span>
      </div>
    </div>
  )
}

/* ────────────────────────────────────────────
   Reusable: Custom dialog header content
   with project icon + name
   ──────────────────────────────────────────── */

function SettingsHeaderContent({ projectName, projectIcon, projectColor }) {
  return (
    <div className="ux3727-header-project">
      <span className="ux3727-header-title text-ui-default-semibold">Settings</span>
      <span className="ux3727-header-separator">—</span>
      <ProjectIcon icon={projectIcon} color={projectColor} />
      <span className="ux3727-header-project-name text-ui-default">{projectName}</span>
    </div>
  )
}

/* ────────────────────────────────────────────
   Reusable: Project selector controls
   ──────────────────────────────────────────── */

function ProjectControls({ projectIndex, onProjectChange, activeProjectIndex, onActiveProjectChange, showActiveProject = false }) {
  return (
    <div className="ux3727-controls">
      <label>
        Settings project:
        <select value={projectIndex} onChange={e => onProjectChange(Number(e.target.value))}>
          {PROJECTS.map((p, i) => (
            <option key={p.name} value={i}>{p.name}</option>
          ))}
        </select>
      </label>
      {showActiveProject && (
        <label>
          Active IDE project:
          <select value={activeProjectIndex} onChange={e => onActiveProjectChange(Number(e.target.value))}>
            {PROJECTS.map((p, i) => (
              <option key={p.name} value={i}>{p.name}</option>
            ))}
          </select>
        </label>
      )}
    </div>
  )
}

/* ExternalChangesBanner removed — replaced by kit Banner inline in CustomSettingsDialog */

/* ────────────────────────────────────────────
   Project switcher dropdown (Part II)
   Uses the kit's own CSS classes so it looks identical to <Dropdown>.
   Portal-based menu to escape the dialog's overflow:hidden container.
   ──────────────────────────────────────────── */

function ProjectSwitcherDropdown({ projects, selectedIndex, onChange, hasUnsavedChanges = false }) {
  const [isOpen, setIsOpen] = useState(false)
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0, width: 0 })
  const [confirmTarget, setConfirmTarget] = useState(null)
  const triggerRef = useRef(null)
  const menuRef = useRef(null)

  useEffect(() => {
    if (!isOpen) return
    const handleOutside = (e) => {
      if (!triggerRef.current?.contains(e.target) && !menuRef.current?.contains(e.target)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [isOpen])

  const current = projects[selectedIndex]

  const openMenu = () => {
    const rect = triggerRef.current.getBoundingClientRect()
    setMenuPos({ top: rect.bottom + 4, left: rect.left, width: rect.width })
    setIsOpen(true)
  }

  const handleSelect = (i) => {
    if (i === selectedIndex) { setIsOpen(false); return }
    if (hasUnsavedChanges) {
      setIsOpen(false)
      setConfirmTarget(i)
      return
    }
    onChange(i)
    setIsOpen(false)
  }

  const confirmAlert = confirmTarget !== null ? createPortal(
    <div className="ux3727-alert-overlay">
      <Alert
        type="warning"
        title="Unsaved Changes"
        body={`You have unsaved changes in "${current.name}". What would you like to do before switching to "${projects[confirmTarget]?.name}"?`}
        buttons={[
          { label: 'Cancel', type: 'secondary' },
          { label: "Discard", type: 'secondary' },
          { label: 'Apply', type: 'primary' },
        ]}
        onButtonClick={(btn, index) => {
          if (index === 1) onChange(confirmTarget)
          if (index === 2) onChange(confirmTarget)
          setConfirmTarget(null)
        }}
      />
    </div>,
    document.body,
  ) : null

  /* Portal menu — uses kit's .dropdown-menu / .dropdown-option / .dropdown-option-icon classes */
  const menu = isOpen ? createPortal(
    <div
      ref={menuRef}
      className="dropdown-menu"
      style={{ position: 'fixed', top: menuPos.top, left: menuPos.left, width: menuPos.width, zIndex: 9999 }}
    >
      {projects.map((p, i) => (
        <div
          key={p.name}
          className={`dropdown-option text-ui-default${i === selectedIndex ? ' dropdown-option-selected' : ''}`}
          onClick={() => handleSelect(i)}
        >
          <span className="dropdown-option-icon">
            <ProjectIcon icon={p.icon} color={p.color} size={16} />
          </span>
          {p.name}
        </div>
      ))}
    </div>,
    document.body,
  ) : null

  /* Trigger — uses kit's .dropdown / .dropdown-content / .dropdown-value / .dropdown-chevron classes */
  return (
    <>
      <div className="dropdown-field-wrapper" style={{ width: '100%' }}>
        <div
          ref={triggerRef}
          className={`dropdown${isOpen ? ' dropdown-open dropdown-focused' : ''}`}
          onClick={isOpen ? () => setIsOpen(false) : openMenu}
          role="combobox"
          aria-expanded={isOpen}
          style={{ width: '100%', cursor: 'pointer' }}
        >
          <div className="dropdown-content">
            <span className="dropdown-option-icon">
              <ProjectIcon icon={current.icon} color={current.color} size={16} />
            </span>
            <span className="dropdown-value text-ui-default">{current.name}</span>
            <div className="dropdown-chevron">
              <Icon name="general/chevronDown" size={16} />
            </div>
          </div>
        </div>
        {menu}
      </div>
      {confirmAlert}
    </>
  )
}

/* ────────────────────────────────────────────
   Project switcher — SegmentedControl variant
   ──────────────────────────────────────────── */

function SegmentedProjectSwitcher({ projects, selectedIndex, onChange, hasUnsavedChanges = false }) {
  const [confirmTarget, setConfirmTarget] = useState(null)
  const current = projects[selectedIndex]

  const handleChange = (value) => {
    const i = Number(value)
    if (i === selectedIndex) return
    if (hasUnsavedChanges) { setConfirmTarget(i); return }
    onChange(i)
  }

  const confirmAlert = confirmTarget !== null ? createPortal(
    <div className="ux3727-alert-overlay">
      <Alert
        type="warning"
        title="Unsaved Changes"
        body={`You have unsaved changes in "${current.name}". What would you like to do before switching to "${projects[confirmTarget]?.name}"?`}
        buttons={[
          { label: 'Cancel', type: 'secondary' },
          { label: "Don't Save", type: 'secondary' },
          { label: 'Save', type: 'primary' },
        ]}
        onButtonClick={(btn, index) => {
          if (index === 1) onChange(confirmTarget)
          if (index === 2) onChange(confirmTarget)
          setConfirmTarget(null)
        }}
      />
    </div>,
    document.body,
  ) : null

  return (
    <>
      <SegmentedControl
        options={projects.map((p, i) => ({ value: String(i), label: p.name }))}
        value={String(selectedIndex)}
        onChange={handleChange}
        className="ux3727-segmented-switcher"
      />
      {confirmAlert}
    </>
  )
}

/* ────────────────────────────────────────────
   Full custom settings dialog

   Thin wrapper around the library SettingsDialog.
   Handles prototype-specific concerns: header
   content variants, project switcher in tree
   column, pin button, and close guard.
   banner between header and content.
   ──────────────────────────────────────────── */

/** Figma “Dialog options” header patterns (see file section Dialog options) */
const HEADER_PATTERN = {
  /** Title text only: “Settings — {project}” */
  baseline: 'baseline',
  /** Project icon, then title text (Frame 6 style) */
  iconFirst: 'icon-first',
  /** “Settings” — icon — name (SettingsHeaderContent) */
  settingsIconName: 'settings-icon-name',
  /** Window title is only “Settings”; project appears in tree column (DO4) */
  settingsOnly: 'settings-only',
}

function CustomSettingsDialog({
  project,
  activeProject,
  showIcon = false,
  headerPattern: headerPatternProp,
  projectInTreeColumn = false,
  showPinButton = false,
  onPinChange = null,
  width = 900,
  height = 700,
  onClose,
  showProjectSwitcher = false,
  switcherProjects = PROJECTS,
  switcherProjectIndex = 0,
  onSwitcherChange = null,
  hasUnsavedChanges = false,
  switcherVariant = 'dropdown',
  onDirtyChange = null,
  onApply = null,
  inactive = false,
  footerBanner = null,
}) {
  const headerPattern = headerPatternProp ?? (showIcon ? HEADER_PATTERN.settingsIconName : HEADER_PATTERN.baseline)

  const [isPinned, setIsPinned] = useState(true)
  const [showCloseAlert, setShowCloseAlert] = useState(false)
  const [isDirty, setIsDirty] = useState(false)

  const isActuallyDirty = isDirty || hasUnsavedChanges
  useEffect(() => { onDirtyChange?.(isActuallyDirty) }, [isActuallyDirty, onDirtyChange])

  const headerContent = (() => {
    if (headerPattern === HEADER_PATTERN.settingsIconName) {
      return (
        <SettingsHeaderContent
          projectName={project.name}
          projectIcon={project.icon}
          projectColor={project.color}
        />
      )
    }
    if (headerPattern === HEADER_PATTERN.iconFirst) {
      return (
        <div className="ux3727-header-icon-first">
          <ProjectIcon icon={project.icon} color={project.color} size={16} />
          <span className="text-ui-default-semibold">Settings — {project.name}</span>
        </div>
      )
    }
    if (headerPattern === HEADER_PATTERN.settingsOnly) {
      return <span className="dialog-header-title text-ui-default-semibold">Settings</span>
    }
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <ProjectIcon icon={project.icon} color={project.color} size={16} />
        <span className="dialog-header-title text-ui-default-semibold">{project.name} – Settings</span>
      </div>
    )
  })()

  const treeColumnHeader = (() => {
    if (showProjectSwitcher && switcherVariant === 'segmented') {
      return (
        <div className="ux3727-tree-segmented-switcher">
          <SegmentedProjectSwitcher
            projects={switcherProjects}
            selectedIndex={switcherProjectIndex}
            onChange={onSwitcherChange}
            hasUnsavedChanges={hasUnsavedChanges}
          />
        </div>
      )
    }
    if (showProjectSwitcher && switcherVariant === 'dropdown') {
      return (
        <div className="ux3727-tree-project-row ux3727-tree-project-row--switcher">
          <ProjectSwitcherDropdown
            projects={switcherProjects}
            selectedIndex={switcherProjectIndex}
            onChange={onSwitcherChange}
            hasUnsavedChanges={hasUnsavedChanges}
          />
        </div>
      )
    }
    if (projectInTreeColumn) {
      return (
        <div className="ux3727-tree-project-row">
          <ProjectIcon icon={project.icon} color={project.color} size={20} />
          <span className="text-ui-default-semibold">{project.name}</span>
        </div>
      )
    }
    return null
  })()

  const pinButton = showPinButton ? (
    <ToolbarIconButton
      icon="general/pin"
      type="toggle"
      toggled={isPinned}
      tooltip={isPinned ? 'Unpin window (Always on Top)' : 'Pin window (Always on Top)'}
      onClick={() => { const next = !isPinned; setIsPinned(next); onPinChange?.(next) }}
    />
  ) : null

  const handleClose = () => {
    if (isActuallyDirty) { setShowCloseAlert(true); return }
    onClose?.()
  }

  const handleApply = () => {
    const result = onApply?.()
    if (result !== false) setIsDirty(false)
  }

  const buttons = [
    { children: 'Cancel', onClick: handleClose },
    { children: 'Apply', onClick: handleApply, disabled: !isActuallyDirty },
    { children: 'OK', onClick: handleClose },
  ]

  const closeAlert = showCloseAlert ? createPortal(
    <div className="ux3727-alert-overlay">
      <Alert
        type="warning"
        title="Unsaved Changes"
        body="You have unsaved changes in Settings."
        buttons={[
          { label: 'Cancel', type: 'secondary' },
          { label: "Don't Save", type: 'secondary' },
          { label: 'Save', type: 'primary' },
        ]}
        onButtonClick={(_btn, index) => {
          if (index === 0) setShowCloseAlert(false)
          if (index === 1) { setShowCloseAlert(false); onClose?.() }
          if (index === 2) setShowCloseAlert(false)
        }}
      />
    </div>,
    document.body,
  ) : null

  return (
    <>
      <div onClickCapture={() => setIsDirty(true)}>
        <SettingsDialog
          width={width}
          height={height}
          draggable
          inactive={inactive}
          onClose={handleClose}
          headerContent={headerContent}
          treeColumnHeader={treeColumnHeader}
          headerRightContent={pinButton}
          buttons={buttons}
          footerBanner={footerBanner}
        />
      </div>
      {closeAlert}
    </>
  )
}

/* ────────────────────────────────────────────
   Sidebar nav items
   ──────────────────────────────────────────── */

/** Sidebar: Figma file structure + attribution concept pages */
const NAV_GROUPS = [
  {
    heading: null,
    items: [{ id: 'overview', label: 'Overview' }],
  },
  {
    heading: 'Agreed Solution',
    items: [
      { id: 'mismatch-scenario', label: '★ Header, Pin, Project Mismatch' },
    ],
  },
  {
    heading: 'Prototypes',
    collapsible: true,
    defaultCollapsed: true,
    items: [
      { id: 'promo-banner', label: 'Promo Banner' },
      { id: 'ide-flow', label: 'IDE Flow' },
      { id: 'baseline', label: 'Multiple windows + Project in title' },
      { id: 'external-changes', label: 'External changes banner' },
      { id: 'two-vs-one', label: 'Comparison: One vs many windows' },
      { id: 'no-always-on-top', label: 'Without Always on Top' },
      { id: 'always-on-top', label: 'With Always on Top' },
      { id: 'switcher-dropdown', label: '❌ Single window + dropdown' },
      { id: 'switcher-segmented', label: '❌ Single window + segmented control' },
    ],
  }
]

/* ────────────────────────────────────────────
   Right panel descriptions (DialKit PAGE_INFO)
   ──────────────────────────────────────────── */

const PAGE_INFO = {
  'overview':           { title: 'Overview', desc: '' },
  'ide-flow':           { title: 'IDE Flow', desc: 'Full scenario: Settings open (no dropdown) → close → Open Projects popup → alert → Settings in Project B with dropdown.' },
  'no-always-on-top':   { title: 'Without Always on Top', desc: 'Standard OS window behavior: clicking the IDE brings it to the front and hides the Settings dialog behind it. Pros and cons.' },
  'always-on-top':      { title: 'With Always on Top', desc: 'Settings dialog floats above the IDE at all times. Clicking the IDE does not hide Settings. Pros and cons.' },
  'switcher-dropdown':  { title: 'Single window + dropdown', desc: 'One Settings window for all projects. A dropdown above the tree lets the user switch between open projects. Switching with unsaved changes triggers a confirmation.' },
  'switcher-segmented': { title: 'Single window + segmented control', desc: 'Same single-window approach, but the project switcher is a segmented control (tab strip) instead of a dropdown.' },
  'two-vs-one':         { title: 'One vs many windows', desc: 'Written comparison of the two approaches — multiple independent windows vs one shared window with a project switcher.' },
  'external-changes':   { title: 'External changes banner', desc: 'When settings change outside the dialog (Search Everywhere, Gradle sync, VCS), a warning banner appears with an Update action.' },
  'figma-do-1':         { title: 'DO 1 — Baseline', desc: 'Plain "Settings" title, no project attribution. Baseline for all comparison.' },
  'figma-do-2':         { title: 'DO 2 — Icon + title', desc: 'Project icon appears in the dialog header next to the title text.' },
  'figma-do-3':         { title: 'DO 3 — Settings + icon + name', desc: 'Settings icon and project name together in the header — full attribution.' },
  'figma-do-4':         { title: 'DO 4 — Project in tree', desc: 'Project name and icon appear above the settings tree search field, inside the left column.' },
  'figma-do-5':         { title: 'DO 5 — Banner', desc: 'A warning banner is shown directly below the dialog header when settings may not apply to the current project.' },
  'figma-s1-flow':      { title: 'S1 — Flow (⌘, → IDE → tab)', desc: 'Step through the scenario: open Settings from toolbar, click IDE, switch project tab. Use the controls below.' },
  'figma-ide':          { title: 'S1 — IDE + Settings', desc: 'Floating Settings window shown alongside a multi-project IDE (Section 1, with pin).' },
  'figma-s2-ide':       { title: 'S2 — IDE only', desc: 'Single-project IDE, no Settings window open (Section 2).' },
  'figma-s2-full':      { title: 'S2 — IDE + Settings', desc: 'Floating Settings alongside a single-project IDE with the pin button (Section 2).' },
  'figma-s3-ide':       { title: 'S3 — IDE only', desc: 'Single-project IDE without the pin button (Section 3).' },
  'figma-s3-full':      { title: 'S3 — IDE + Settings', desc: 'Floating Settings alongside a single-project IDE without pin (Section 3).' },
  'baseline':           { title: 'Multiple windows + Project in title', desc: 'Each project gets its own Settings window. The window title includes the project name — "Settings — intellij" — visible in the dock, taskbar, and ⌘Tab.' },
  'pin-window':         { title: 'A + Pin Window', desc: 'Baseline plus an always-on-top pin button in the dialog header.' },
  'icon-name':          { title: 'A+B — Title + Icon', desc: 'Settings title with project icon and name. Layers A and B combined.' },
  'color-accent':       { title: 'A+B+D — Color Accent', desc: 'Adds a project-specific color strip to the header. Layers A, B, and D.' },
  'mismatch':           { title: 'E — Mismatch Warning', desc: 'A banner warns when the settings project differs from the active IDE project.' },
  'combined':           { title: 'A+B+D+E — Combined', desc: 'All attribution layers combined: title, icon, color accent, and mismatch warning.' },
  'multi-project':      { title: 'Multi-project (side by side)', desc: 'Two settings dialogs open simultaneously for different projects — comparison layout.' },
  'mismatch-scenario':  { title: '★ Header, Pin, Project Mismatch', desc: 'Settings open for Project A. Switch IDE to Project B. Click Apply — a warning alert fires before changes are committed.' },
  'promo-banner':       { title: 'Promo Banner', desc: 'First-open educational banner between settings content and footer. Announces non-modal behavior. Dismissed with ×.' },
}

function floatingSettingsOverlay(dialog) {
  return (
    <div className="ux3727-nm-overlay-root">
      <div className="ux3727-nm-settings-float">{dialog}</div>
    </div>
  )
}

function IdeFloatingSettingsPrototype({
  /** Fills `.ux3727-figma-shell`; shell sets responsive `height` / `max-height` in CSS. */
  height = '100%',
  projectTabs,
  activeProjectTab,
  onProjectTabChange,
  settingsProject,
  activeProject,
  showSettings,
  showPinButton,
  onSwitchProject,
  dialogProps = {},
  /** Called when the main toolbar Settings (gear) is clicked. Use with custom `overlays` so the gear opens your prototype. */
  onSettings,
  /** macOS window close — typically sets parent state so `showSettings` becomes false */
  onCloseSettings,
}) {
  return (
    <div
      className={
        showSettings
          ? 'ux3727-figma-shell ux3727-figma-shell--settings-open'
          : 'ux3727-figma-shell'
      }
    >
      <MainWindow
        height={height}
        projectName={activeProject.name}
        projectIcon={activeProject.icon}
        projectColor={activeProject.color}
        projectTabs={projectTabs}
        activeProjectTab={activeProjectTab}
        onProjectTabChange={onProjectTabChange}
        onSettings={onSettings}
        overlays={showSettings ? floatingSettingsOverlay(
          <CustomSettingsDialog
            project={settingsProject}
            activeProject={activeProject}
            showPinButton={showPinButton}
            onSwitchProject={onSwitchProject}
            onClose={onCloseSettings}
            {...dialogProps}
          />,
        ) : null}
      />
    </div>
  )
}

/* ────────────────────────────────────────────
   Figma — Dialog options (section “Dialog options”)
   ──────────────────────────────────────────── */

function FigmaDo1Page() {
  const [projectIndex, setProjectIndex] = useState(0)
  const project = PROJECTS[projectIndex]
  return (
    <>
      <h2 className="section-heading">DO 1 — Baseline</h2>
      <p className="section-description">
        Isolated <code className="ux3727-inline-code">Dialog / Settings</code> (e.g. Figma instance{' '}
        <code className="ux3727-inline-code">2664:37045</code>). Window title: <strong>Settings — {project.name}</strong>, no project icon in the header row.
      </p>
      <ProjectControls projectIndex={projectIndex} onProjectChange={setProjectIndex} />
      <div className="ux3727-dialog-wrapper">
        <CustomSettingsDialog
          project={project}
          activeProject={project}
          headerPattern={HEADER_PATTERN.baseline}
          showMismatchBanner={false}
        />
      </div>
    </>
  )
}

function FigmaDo2Page() {
  const [projectIndex, setProjectIndex] = useState(0)
  const project = PROJECTS[projectIndex]
  return (
    <>
      <h2 className="section-heading">DO 2 — Icon + title</h2>
      <p className="section-description">
        Header row: project icon, then <strong>Settings — {project.name}</strong> (Figma frame with “Frame 6” /{' '}
        <code className="ux3727-inline-code">2664:37987</code>).
      </p>
      <ProjectControls projectIndex={projectIndex} onProjectChange={setProjectIndex} />
      <div className="ux3727-dialog-wrapper">
        <CustomSettingsDialog
          project={project}
          activeProject={project}
          headerPattern={HEADER_PATTERN.iconFirst}
          showMismatchBanner={false}
        />
      </div>
    </>
  )
}

function FigmaDo3Page() {
  const [projectIndex, setProjectIndex] = useState(0)
  const project = PROJECTS[projectIndex]
  return (
    <>
      <h2 className="section-heading">DO 3 — Settings + icon + name</h2>
      <p className="section-description">
        <strong>Settings</strong> — project icon — <strong>{project.name}</strong> in one header strip (Figma{' '}
        <code className="ux3727-inline-code">2664:38834</code>).
      </p>
      <ProjectControls projectIndex={projectIndex} onProjectChange={setProjectIndex} />
      <div className="ux3727-dialog-wrapper">
        <CustomSettingsDialog
          project={project}
          activeProject={project}
          headerPattern={HEADER_PATTERN.settingsIconName}
          showMismatchBanner={false}
        />
      </div>
    </>
  )
}

function FigmaDo4Page() {
  const [projectIndex, setProjectIndex] = useState(0)
  const project = PROJECTS[projectIndex]
  return (
    <>
      <h2 className="section-heading">DO 4 — Project in tree column</h2>
      <p className="section-description">
        Window title is only <strong>Settings</strong>; project icon + name sit above the search field in the left tree (Figma{' '}
        <code className="ux3727-inline-code">2664:39311</code>).
      </p>
      <ProjectControls projectIndex={projectIndex} onProjectChange={setProjectIndex} />
      <div className="ux3727-dialog-wrapper">
        <CustomSettingsDialog
          project={project}
          activeProject={project}
          headerPattern={HEADER_PATTERN.settingsOnly}
          projectInTreeColumn={true}
          showMismatchBanner={false}
        />
      </div>
    </>
  )
}

function FigmaDo5Page() {
  const [projectIndex, setProjectIndex] = useState(0)
  const project = PROJECTS[projectIndex]
  return (
    <>
      <h2 className="section-heading">DO 5 — Banner under header</h2>
      <p className="section-description">
        Warning <code className="ux3727-inline-code">Banner</code> between header and content (Figma{' '}
        <code className="ux3727-inline-code">2664:42870</code>).
      </p>
      <ProjectControls projectIndex={projectIndex} onProjectChange={setProjectIndex} />
      <div className="ux3727-dialog-wrapper">
        <CustomSettingsDialog
          project={project}
          activeProject={project}
          headerPattern={HEADER_PATTERN.baseline}
          infoBannerMessage="Some settings are only available when a project is open."
          showMismatchBanner={false}
        />
      </div>
    </>
  )
}

/* ────────────────────────────────────────────
   Figma — Section 1 flow (several projects, pin)
   ──────────────────────────────────────────── */

const S1_PHASES = [
  {
    label: 'Frame 3 — IDE only',
    duration: 6000,
    caption: 'IDE only — no Settings window yet. Open it with the toolbar gear (Try it) or wait for Watch mode.',
    instruction: 'Click the Settings button (gear) in the main toolbar to open floating Settings.',
  },
  {
    label: 'Frame 1 — Settings open',
    duration: 6000,
    caption: 'Floating Settings open (pin on).',
  },
  {
    label: 'Frame 2 — Click IDE',
    duration: 6000,
    caption: 'Focus returns to the IDE; pinned Settings stays visible.',
  },
  {
    label: 'Frame 6 — Switch project',
    duration: 7000,
    caption: 'Other project tab is active; mismatch banner if the Settings project differs.',
  },
]

function Section1FlowIde({ phaseIndex, onToolbarSettings, onCloseSettings, settingsProjectIndex, setSettingsProjectIndex }) {
  const projectA = PROJECTS[0]
  const projectB = PROJECTS[1]
  const [activeProjectTab, setActiveProjectTab] = useState(0)

  useEffect(() => {
    setActiveProjectTab(phaseIndex === 3 ? 1 : 0)
  }, [phaseIndex])

  const activeProject = activeProjectTab === 0 ? projectA : projectB
  const settingsProject = PROJECTS[settingsProjectIndex]
  const showSettings = phaseIndex >= 1

  return (
    <IdeFloatingSettingsPrototype
      projectTabs={[
        { label: projectTabLabel(projectA, 'FunctionUtils.java'), closable: true },
        { label: projectTabLabel(projectB, 'AdapterScript.java'), closable: true },
      ]}
      activeProjectTab={activeProjectTab}
      onProjectTabChange={setActiveProjectTab}
      settingsProject={settingsProject}
      activeProject={activeProject}
      showSettings={showSettings}
      showPinButton={false}
      onSwitchProject={() => setSettingsProjectIndex(activeProjectTab)}
      onSettings={phaseIndex === 0 ? onToolbarSettings : undefined}
      onCloseSettings={onCloseSettings}
      dialogProps={{
        headerPattern: HEADER_PATTERN.settingsIconName,
        showMismatchBanner: true,
      }}
    />
  )
}

function FigmaSection1FlowPage({ flowPhase, setFlowPhase, settingsProjectIndex, setSettingsProjectIndex, playbackStopRef }) {
  const handleToolbarSettings = useCallback(() => {
    playbackStopRef?.current?.()
    setFlowPhase(1)
  }, [playbackStopRef, setFlowPhase])

  return (
    <div className="ux3727-section1-flow">
      <div className="ux3727-section1-ide">
        <Section1FlowIde
          phaseIndex={flowPhase}
          onToolbarSettings={handleToolbarSettings}
          onCloseSettings={() => setFlowPhase(0)}
          settingsProjectIndex={settingsProjectIndex}
          setSettingsProjectIndex={setSettingsProjectIndex}
        />
      </div>
      {/* Scenario rail hidden in DialKit context via CSS; shown in legacy context */}
      <div
        className="ux3727-section1-scenario-rail"
        role="region"
        aria-label="Step-by-step scenario"
      >
        <DemoPlayer
          phases={S1_PHASES}
          phase={flowPhase}
          onPhaseChange={setFlowPhase}
          playbackStopRef={playbackStopRef}
          hideTerminalSlot
        />
      </div>
    </div>
  )
}

/* ────────────────────────────────────────────
   Figma — Section 2 (one project, with pin)
   ──────────────────────────────────────────── */

function FigmaS2IdePage() {
  const p = PROJECTS[0]
  return (
    <>
      <h2 className="section-heading">Section 2 — One project, with pin (IDE only)</h2>
      <p className="section-description">
        Figma <strong>Frame 4</strong> — single-project Main Window, no Settings window.
      </p>
      <IdeFloatingSettingsPrototype
        settingsProject={p}
        activeProject={p}
        showSettings={false}
        showPinButton={false}
        onSwitchProject={undefined}
        dialogProps={{}}
      />
    </>
  )
}

function FigmaS2FullPage() {
  const p = PROJECTS[0]
  const [showSettings, setShowSettings] = useState(true)
  return (
    <>
      <h2 className="section-heading">Section 2 — One project, with pin (IDE + Settings)</h2>
      <p className="section-description">
        Figma <strong>Frame 5 / Frame 9</strong> — same layout as Section 1 frames, but only one project (no macOS project tabs).
      </p>
      <IdeFloatingSettingsPrototype
        settingsProject={p}
        activeProject={p}
        showSettings={showSettings}
        showPinButton={false}
        onSettings={() => setShowSettings(true)}
        onSwitchProject={undefined}
        onCloseSettings={() => setShowSettings(false)}
        dialogProps={{
          headerPattern: HEADER_PATTERN.settingsIconName,
          showMismatchBanner: false,
        }}
      />
    </>
  )
}

/* ────────────────────────────────────────────
   Figma — Section 3 (one project, no pin)
   ──────────────────────────────────────────── */

function FigmaS3IdePage() {
  const p = PROJECTS[0]
  return (
    <>
      <h2 className="section-heading">Section 3 — One project, no pin (IDE only)</h2>
      <p className="section-description">
        Figma <strong>Frame 8</strong> — IDE only, no floating Settings.
      </p>
      <IdeFloatingSettingsPrototype
        settingsProject={p}
        activeProject={p}
        showSettings={false}
        showPinButton={false}
        onSwitchProject={undefined}
        dialogProps={{}}
      />
    </>
  )
}

function FigmaS3FullPage() {
  const p = PROJECTS[0]
  const [showSettings, setShowSettings] = useState(true)
  return (
    <>
      <h2 className="section-heading">Section 3 — One project, no pin (IDE + Settings)</h2>
      <p className="section-description">
        Figma <strong>Frame 7</strong> — floating Settings <strong>without</strong> the pin control (compare with Section 2).
      </p>
      <IdeFloatingSettingsPrototype
        settingsProject={p}
        activeProject={p}
        showSettings={showSettings}
        showPinButton={false}
        onSettings={() => setShowSettings(true)}
        onSwitchProject={undefined}
        onCloseSettings={() => setShowSettings(false)}
        dialogProps={{
          headerPattern: HEADER_PATTERN.settingsIconName,
          showMismatchBanner: false,
        }}
      />
    </>
  )
}

/* ────────────────────────────────────────────
   Page: Overview
   ──────────────────────────────────────────── */

function OverviewPage() {
  return (
    <div className="markdown-page">
      <ReactMarkdown remarkPlugins={[remarkBreaks]}>{overviewContent}</ReactMarkdown>
    </div>
  )
}

/* ────────────────────────────────────────────
   Page: A — Title Only (baseline, primary)
   ──────────────────────────────────────────── */

function BaselinePage() {
  const [projectIndex, setProjectIndex] = useState(0)
  const project = PROJECTS[projectIndex]

  return (
    <>
      <h2 className="section-heading">Option A — Window Title</h2>
      <p className="section-description">
        The simplest and most important change: the dialog title bar includes the project name —
        {' '}<strong>Settings — {project.name}</strong>.
        Visible in dock, taskbar, and ⌘Tab. This is the necessary baseline.
      </p>
      <p className="section-description">
        This alone may be sufficient when combined with Pin Window to prevent the dialog
        from getting lost behind the IDE window.
      </p>

      <ProjectControls projectIndex={projectIndex} onProjectChange={setProjectIndex} />

      <div className="ux3727-dialog-wrapper">
        <CustomSettingsDialog
          project={project}
          activeProject={project}
          showIcon={false}
          showColorAccent={false}
          showMismatchBanner={false}
        />
      </div>
    </>
  )
}

/* ────────────────────────────────────────────
   Page: A + Pin Window
   ──────────────────────────────────────────── */

function PinWindowPage() {
  const [projectIndex, setProjectIndex] = useState(0)
  const project = PROJECTS[projectIndex]

  return (
    <>
      <h2 className="section-heading">Option A + Pin Window (Always on Top)</h2>
      <p className="section-description">
        The pin button in the dialog header keeps the settings window always on top of the IDE.
        This solves the core problem: the user can't accidentally hide the settings dialog
        behind the IDE window and then open a second one for a different project.
      </p>
      <p className="section-description">
        Available on macOS natively. On Windows/Linux, feasibility needs to be confirmed
        with the platform team.
      </p>

      <ProjectControls projectIndex={projectIndex} onProjectChange={setProjectIndex} />

      <div className="ux3727-dialog-wrapper">
        <CustomSettingsDialog
          project={project}
          activeProject={project}
          showIcon={false}
          showColorAccent={false}
          showMismatchBanner={false}
          showPinButton={true}
        />
      </div>
    </>
  )
}

/* ────────────────────────────────────────────
   Page: A+B — Title + Project Icon/Name
   ──────────────────────────────────────────── */

function IconNamePage() {
  const [projectIndex, setProjectIndex] = useState(0)
  const project = PROJECTS[projectIndex]

  return (
    <>
      <h2 className="section-heading">Option A+B — Title + Project Icon & Name</h2>
      <p className="section-description">
        Auto-generated project icon (1–2 letters, gradient) and project name displayed in the dialog header.
        Always visible. Same icon users see in dock and Recent Projects.
      </p>

      <ProjectControls projectIndex={projectIndex} onProjectChange={setProjectIndex} />

      <div className="ux3727-dialog-wrapper">
        <CustomSettingsDialog
          project={project}
          activeProject={project}
          showIcon={true}
          showColorAccent={false}
          showMismatchBanner={false}
          showPinButton={true}
        />
      </div>
    </>
  )
}

/* ────────────────────────────────────────────
   Page: A+B+D — Color Accent
   ──────────────────────────────────────────── */

function ColorAccentPage() {
  const [projectIndex, setProjectIndex] = useState(0)
  const project = PROJECTS[projectIndex]

  return (
    <>
      <h2 className="section-heading">Option A+B+D — Color Accent</h2>
      <p className="section-description">
        Project color as a subtle tint on the header area. Adds ambient peripheral recognition
        without requiring the user to read text. Try switching between projects to see how the
        color changes.
      </p>

      <ProjectControls projectIndex={projectIndex} onProjectChange={setProjectIndex} />

      <div className="ux3727-dialog-wrapper">
        <CustomSettingsDialog
          project={project}
          activeProject={project}
          showIcon={true}
          showColorAccent={true}
          showMismatchBanner={false}
          showPinButton={true}
        />
      </div>
    </>
  )
}

/* ────────────────────────────────────────────
   Page: E — Mismatch Warning
   ──────────────────────────────────────────── */

function MismatchPage() {
  const [projectIndex, setProjectIndex] = useState(0)
  const [activeProjectIndex, setActiveProjectIndex] = useState(1)
  const project = PROJECTS[projectIndex]
  const activeProject = PROJECTS[activeProjectIndex]

  return (
    <>
      <h2 className="section-heading">Option E — Mismatch Warning</h2>
      <p className="section-description">
        When the active IDE window is a different project than the open Settings dialog,
        a warning banner appears inside the dialog. Try setting different projects for
        "Settings project" and "Active IDE project" to see the banner.
      </p>

      <ProjectControls
        projectIndex={projectIndex}
        onProjectChange={setProjectIndex}
        activeProjectIndex={activeProjectIndex}
        onActiveProjectChange={setActiveProjectIndex}
        showActiveProject={true}
      />

      <div className="ux3727-dialog-wrapper">
        <CustomSettingsDialog
          project={project}
          activeProject={activeProject}
          showIcon={true}
          showColorAccent={false}
          showMismatchBanner={true}
          showPinButton={true}
          onSwitchProject={() => setProjectIndex(activeProjectIndex)}
        />
      </div>
    </>
  )
}

/* ────────────────────────────────────────────
   Page: Combined A+B+D+E
   ──────────────────────────────────────────── */

function CombinedPage() {
  const [projectIndex, setProjectIndex] = useState(0)
  const [activeProjectIndex, setActiveProjectIndex] = useState(1)
  const project = PROJECTS[projectIndex]
  const activeProject = PROJECTS[activeProjectIndex]

  return (
    <>
      <h2 className="section-heading">Combined A+B+D+E — Full Solution</h2>
      <p className="section-description">
        The recommended full solution: window title with project name, project icon and name
        in the header, color accent tint, pin button, and mismatch warning banner. All layers work
        together as passive, always-visible attribution.
      </p>

      <ProjectControls
        projectIndex={projectIndex}
        onProjectChange={(i) => { setProjectIndex(i) }}
        activeProjectIndex={activeProjectIndex}
        onActiveProjectChange={setActiveProjectIndex}
        showActiveProject={true}
      />

      <div className="ux3727-dialog-wrapper">
        <CustomSettingsDialog
          project={project}
          activeProject={activeProject}
          showIcon={true}
          showColorAccent={true}
          showMismatchBanner={true}
          showPinButton={true}
          onSwitchProject={() => setProjectIndex(activeProjectIndex)}
        />
      </div>
    </>
  )
}

/* ────────────────────────────────────────────
   Page: Multi-project IDE context
   Shows a MainWindow with 2 project tabs
   and a settings dialog next to it.
   ──────────────────────────────────────────── */

function MultiProjectPage() {
  const [activeProjectTab, setActiveProjectTab] = useState(0)
  const projectA = PROJECTS[0]
  const projectB = PROJECTS[1]
  const activeProject = activeProjectTab === 0 ? projectA : projectB
  const settingsProject = projectA

  return (
    <>
      <h2 className="section-heading">Multi-project IDE Window</h2>
      <p className="section-description">
        Multiple projects in one frame use the macOS projects tab bar (Int UI Kit{' '}
        <code className="ux3727-inline-code">MainWindow</code> +{' '}
        <code className="ux3727-inline-code">projectTabs</code>).
        Tab labels follow the library format:{' '}
        <strong>project – file [module]</strong>. Click a tab to change the active project;
        the settings panel on the right stays tied to <strong>{settingsProject.name}</strong> so you can see a mismatch.
      </p>

      <div className="ux3727-multi-project-layout">
        <div className="ux3727-ide-window-wrapper">
          <MainWindow
            height={500}
            projectName={activeProject.name}
            projectIcon={activeProject.icon}
            projectColor={activeProject.color}
            projectTabs={[
              { label: projectTabLabel(projectA, 'FunctionUtils.java'), closable: true },
              { label: projectTabLabel(projectB, 'AdapterScript.java'), closable: true },
            ]}
            activeProjectTab={activeProjectTab}
            onProjectTabChange={setActiveProjectTab}
          />
        </div>
        <div className="ux3727-settings-beside-ide">
          <CustomSettingsDialog
            project={settingsProject}
            activeProject={activeProject}
            showIcon={true}
            showMismatchBanner={true}
            showPinButton={false}
            onSwitchProject={() => setActiveProjectTab(0)}
          />
        </div>
      </div>
    </>
  )
}

/* ────────────────────────────────────────────
   Figma-style: MainWindow (library) + non-modal
   Settings as MainWindow overlays — no dimmed modal scrim
   ──────────────────────────────────────────── */

function FigmaIdeFloatingPage() {
  const [activeProjectTab, setActiveProjectTab] = useState(0)
  const [settingsProjectIndex, setSettingsProjectIndex] = useState(0)
  const [showSettings, setShowSettings] = useState(true)
  const projectA = PROJECTS[0]
  const projectB = PROJECTS[1]
  const activeProject = activeProjectTab === 0 ? projectA : projectB
  const settingsProject = PROJECTS[settingsProjectIndex]

  return (
    <>
      <h2 className="section-heading">Section 1 — IDE + floating Settings</h2>
      <p className="section-description">
        Static view matching Figma <strong>Frame 1</strong> ({' '}
        <code className="ux3727-inline-code">2661:37912</code>
        ): <code className="ux3727-inline-code">MainWindow</code> 1536×960, dialog at (323, 153), 891×653 —{' '}
        <a href="https://www.figma.com/design/7X5uFve55HHLvPFicNykYq/Non-modal-settings?node-id=2593-24041" target="_blank" rel="noreferrer">
          Non-modal settings
        </a>
        . Use <strong>S1 — Flow</strong> for the stepped story (⌘, → IDE → tab).
      </p>

      <div className="ux3727-controls">
        <label>
          Settings window (project):
          <select value={settingsProjectIndex} onChange={e => setSettingsProjectIndex(Number(e.target.value))}>
            {PROJECTS.map((p, i) => (
              <option key={p.name} value={i}>{p.name}</option>
            ))}
          </select>
        </label>
        <span className="ux3727-controls-hint text-ui-default">
          Active IDE project: macOS project tabs below.
        </span>
      </div>

      <IdeFloatingSettingsPrototype
        projectTabs={[
          { label: projectTabLabel(projectA, 'FunctionUtils.java'), closable: true },
          { label: projectTabLabel(projectB, 'AdapterScript.java'), closable: true },
        ]}
        activeProjectTab={activeProjectTab}
        onProjectTabChange={setActiveProjectTab}
        settingsProject={settingsProject}
        activeProject={activeProject}
        showSettings={showSettings}
        showPinButton={false}
        onSettings={() => setShowSettings(true)}
        onSwitchProject={() => setSettingsProjectIndex(activeProjectTab)}
        onCloseSettings={() => setShowSettings(false)}
        dialogProps={{
          headerPattern: HEADER_PATTERN.settingsIconName,
          showMismatchBanner: true,
        }}
      />
    </>
  )
}

/* ────────────────────────────────────────────
   Part II — Page: Project switcher dropdown
   ──────────────────────────────────────────── */

function SwitcherDropdownPage({ hasUnsavedChanges }) {
  const [switcherIndex, setSwitcherIndex] = useState(0)

  return (
    <>
      <h2 className="section-heading">Single window + switcher</h2>
      <p className="section-description">
        One Settings window serves all open projects. A dropdown above the tree search field lets
        the user switch between projects. Only one window to manage — no risk of it getting buried
        behind the IDE.
      </p>
      <p className="section-description">
        <strong>Switching behavior:</strong> Re-opening Settings from a different active project
        reuses the same window and auto-updates the switcher. Unsaved changes trigger a confirmation
        alert before the switch.
      </p>

      <div className="ux3727-dialog-wrapper">
        <CustomSettingsDialog
          project={PROJECTS[switcherIndex]}
          activeProject={PROJECTS[switcherIndex]}
          headerPattern={HEADER_PATTERN.settingsOnly}
          showProjectSwitcher={true}
          switcherProjects={PROJECTS}
          switcherProjectIndex={switcherIndex}
          onSwitcherChange={setSwitcherIndex}
          hasUnsavedChanges={hasUnsavedChanges}
          showMismatchBanner={false}
        />
      </div>
    </>
  )
}

/* ────────────────────────────────────────────
   Part II — Page: Segmented control switcher
   ──────────────────────────────────────────── */

function SegmentedSwitcherPage({ hasUnsavedChanges }) {
  const [switcherIndex, setSwitcherIndex] = useState(0)

  return (
    <>
      <h2 className="section-heading">Single window + segmented control</h2>
      <p className="section-description">
        Same single-window approach as the dropdown switcher, but the project selector is a
        segmented control — a compact tab strip that makes all open projects immediately visible
        without opening a menu.
      </p>

      <div className="ux3727-dialog-wrapper">
        <CustomSettingsDialog
          project={PROJECTS[switcherIndex]}
          activeProject={PROJECTS[switcherIndex]}
          headerPattern={HEADER_PATTERN.settingsOnly}
          showProjectSwitcher={true}
          switcherVariant="segmented"
          switcherProjects={PROJECTS}
          switcherProjectIndex={switcherIndex}
          onSwitcherChange={setSwitcherIndex}
          hasUnsavedChanges={hasUnsavedChanges}
          showMismatchBanner={false}
        />
      </div>
    </>
  )
}

/* ────────────────────────────────────────────
   Part II — Page: Two windows vs one window
   ──────────────────────────────────────────── */

const APPROACH_META = {
  two: {
    label: 'Multiple windows',
    summary: 'Each project gets its own Settings window. Windows are fully independent.',
    pros: [
      'Can compare settings of two projects side by side',
      'Each project\'s edits are isolated — no shared state',
      'Project name always visible in dock, taskbar, and ⌘Tab',
    ],
    cons: [
      'Windows can get buried behind the large IDE window',
      'Easy to accidentally open a second window for the same project',
      'Complex sync required when shared settings change in one window',
      'Window management overhead — finding the right one among many',
    ],
  },
  one: {
    label: 'Single window + switcher',
    summary: 'One Settings window for all projects. A dropdown in the tree panel lets the user switch between open projects. Proposed by Alexandr Evstigneev to avoid cross-window sync complexity.',
    pros: [
      'Only one window to manage — no risk of it getting lost behind the IDE',
      'Switching is blocked when there are unsaved changes — prevents silent data loss',
      'No cross-window sync needed — simpler implementation',
      'Re-opening Settings always brings the right window for the current project',
    ],
    cons: [
      'Cannot see two projects\' settings simultaneously',
      'Switcher takes space above the tree search — may compete with it visually',
    ],
  },
  segmented: {
    label: 'Single window + segmented control',
    summary: 'Same single-window model, but the project switcher is a segmented control — all open projects are visible at once as a compact tab strip above the settings tree.',
    pros: [
      'All open projects visible at a glance — no menu to open',
      'Fewer clicks to switch — one tap on the segment',
      'Familiar tab-like interaction that mirrors the IDE\'s project tabs',
      'Retains all single-window benefits: no sync, no duplicate windows',
    ],
    cons: [
      'Fixed-width buttons truncate long project names',
      'Does not scale well beyond 3–4 projects — segments become too narrow',
      'Takes slightly more vertical space than a compact dropdown',
    ],
  },
}

function ApproachProCon({ meta, style }) {
  return (
    <div className="ux3727-approach-procon" style={style}>
      <div>
        <div className="ux3727-approach-procon-title">Pros</div>
        <ul className="ux3727-approach-list ux3727-approach-list--pro">
          {meta.pros.map((p, i) => <li key={i}>{p}</li>)}
        </ul>
      </div>
      <div>
        <div className="ux3727-approach-procon-title">Cons</div>
        <ul className="ux3727-approach-list ux3727-approach-list--con">
          {meta.cons.map((c, i) => <li key={i}>{c}</li>)}
        </ul>
      </div>
    </div>
  )
}

function TwoVsOnePage() {
  return (
    <div className="markdown-page ux3727-text-page">
      {Object.entries(APPROACH_META).map(([key, meta]) => (
        <div key={key} className="ux3727-text-approach">
          <h2 className="ux3727-text-approach-title">{meta.label}</h2>
          <p className="ux3727-text-approach-summary">{meta.summary}</p>
          <ApproachProCon meta={meta} />
        </div>
      ))}
    </div>
  )
}

/* ────────────────────────────────────────────
   Part II — Page: External changes banner
   ──────────────────────────────────────────── */


function ExternalChangesPage({ externalBanner }) {
  return (
    <>
      <h2 className="section-heading">External changes banner</h2>
      <p className="section-description">
        When settings are changed outside the dialog — via Search Everywhere, a Gradle sync, a plugin,
        or team settings pushed from VCS — the dialog should notify the user and let them decide
        what to do with their current edits.
      </p>
      <p className="section-description">
        From the meeting: <em>"При потере фокуса обновлять все неизмененные настройки. Уведомлять о
        конфликтах при возврате фокуса."</em> — on focus loss, update unmodified settings; notify about
        conflicts when focus returns.
      </p>

      <div className="ux3727-dialog-wrapper">
        <CustomSettingsDialog
          project={PROJECTS[0]}
          activeProject={PROJECTS[0]}
          headerPattern={HEADER_PATTERN.settingsOnly}
          showProjectSwitcher={true}
          switcherProjects={PROJECTS}
          switcherProjectIndex={0}
          showMismatchBanner={false}
          externalChangeBanner={externalBanner}
        />
      </div>
    </>
  )
}

/* ────────────────────────────────────────────
   Part III — Window Visibility: pros/cons data
   ──────────────────────────────────────────── */

const WINDOW_VIS_META = {
  noAot: {
    label: 'Without Always on Top',
    summary: 'Standard OS window behavior. Clicking the IDE brings it to the front; the Settings dialog goes behind it and becomes invisible.',
    pros: [
      'Standard OS window behavior — no surprises for users',
      'Settings does not cover IDE content when you click into code',
      'Works across macOS, Windows, and Linux without platform APIs',
      'Dialog feels like a regular app window users already understand',
    ],
    cons: [
      'Clicking the IDE hides the Settings dialog completely behind it',
      'User must use ⌘Tab, the dock, or taskbar to recover the window',
      'Easy to accidentally open a second Settings dialog instead of finding the hidden one',
      'Multiple floating Settings dialogs can silently accumulate in the background',
      'Progress and unsaved changes are not obvious when the window is buried',
    ],
  },
  aot: {
    label: 'With Always on Top',
    summary: 'The Settings dialog floats above all other windows. Clicking the IDE does not push Settings behind it — both remain visible and interactive.',
    pros: [
      'Settings never gets lost behind the IDE — always visible',
      'User can navigate code and tweak settings simultaneously',
      'Eliminates accidental duplicate Settings dialogs',
      'Less context-switching — no ⌘Tab hunting needed',
    ],
    cons: [
      'Dialog covers IDE content at all times while open — must be closed or moved to see code below it',
      'Can feel intrusive on small screens',
      'Non-standard behavior for settings dialogs — may surprise some users',
      'macOS requires NSWindowLevel.floating; Windows/Linux feasibility needs platform team confirmation',
    ],
  },
}

/* ────────────────────────────────────────────
   Part III — Interactive always-on-top scene
   ──────────────────────────────────────────── */

function AlwaysOnTopScene({ alwaysOnTop = false }) {
  const [showSettings, setShowSettings] = useState(true)
  const [ideHasFocus, setIdeHasFocus] = useState(false)
  const [switcherIndex, setSwitcherIndex] = useState(0)
  const project = PROJECTS[switcherIndex]

  /**
   * When the gear icon (onSettings) fires, we must NOT also trigger the
   * ide-layer's onClick (which runs handleIdeClick). We use a ref to let
   * handleIdeClick know the gear was just clicked and skip its logic.
   */
  const gearClickedRef = useRef(false)

  const dialogBehind = showSettings && ideHasFocus && !alwaysOnTop
  const dialogZIndex = (alwaysOnTop || !ideHasFocus) ? 10 : 0
  // Dialog is visible but IDE has the focus — apply inactive chrome styling
  const dialogInactive = showSettings && ideHasFocus

  const handleIdeClick = useCallback(() => {
    if (gearClickedRef.current) {
      gearClickedRef.current = false
      return
    }
    setIdeHasFocus(true)
  }, [])

  const handleGear = useCallback(() => {
    gearClickedRef.current = true
    setShowSettings(true)
    setIdeHasFocus(false)
  }, [])

  return (
    <div className="ux3727-aot-scene">
      <div className="ux3727-aot-stage">
        {/* IDE layer — fills the stage entirely */}
        <div
          className={`ux3727-aot-ide-layer${ideHasFocus ? '' : ' ux3727-aot-ide-layer--inactive'}`}
        >
          <MainWindow
            height="100%"
            projectName={project.name}
            projectIcon={project.icon}
            projectColor={project.color}
            onSettings={handleGear}
          />
          {/* Transparent capture layer — shown when IDE is inactive so that
              clicks anywhere in the IDE (even on interactive MainWindow elements
              that stop propagation) reliably activate it */}
          {!ideHasFocus && (
            <div className="ux3727-aot-ide-click-capture" onClick={handleIdeClick} />
          )}
        </div>

        {/* Floating settings dialog */}
        {showSettings && (
          <div
            className="ux3727-aot-dialog-layer"
            style={{
              zIndex: dialogZIndex,
              pointerEvents: dialogBehind ? 'none' : 'auto',
            }}
            onClick={e => {
              e.stopPropagation()
              setIdeHasFocus(false)
            }}
          >
            <CustomSettingsDialog
              project={project}
              activeProject={project}
              headerPattern={HEADER_PATTERN.settingsOnly}
              showProjectSwitcher={true}
              switcherProjects={PROJECTS}
              switcherProjectIndex={switcherIndex}
              onSwitcherChange={setSwitcherIndex}
              showMismatchBanner={false}
              inactive={dialogInactive}
              onClose={() => { setShowSettings(false); setIdeHasFocus(true) }}
            />
          </div>
        )}
      </div>
    </div>
  )
}

/* ────────────────────────────────────────────
   Part III — Page: Without Always on Top
   ──────────────────────────────────────────── */

function NoAlwaysOnTopPage() {
  return <AlwaysOnTopScene alwaysOnTop={false} />
}

/* ────────────────────────────────────────────
   Part III — Page: With Always on Top
   ──────────────────────────────────────────── */

function WithAlwaysOnTopPage() {
  return <AlwaysOnTopScene alwaysOnTop={true} />
}

/* ────────────────────────────────────────────
   Promo Banner Scenario
   ──────────────────────────────────────────── */

function PromoBannerScenario() {
  const project = PROJECTS[0]
  const [showSettings, setShowSettings] = useState(false)
  const [bannerDismissed, setBannerDismissed] = useState(false)

  const promoBanner = (showSettings && !bannerDismissed) ? (
    <Banner
      type="info"
      showIcon={false}
      onClose={() => setBannerDismissed(true)}
    >
      Settings no longer block the IDE. Interact with the IDE without closing this dialog.
    </Banner>
  ) : undefined

  return (
    <div className="ux3727-aot-scene">
      <div className="ux3727-aot-stage">
        <div className="ux3727-aot-ide-layer">
          <MainWindow
            height="100%"
            projectName={project.name}
            projectIcon={project.icon}
            projectColor={project.color}
            onSettings={() => setShowSettings(true)}
          />
        </div>

        {showSettings && (
          <div
            className="ux3727-aot-dialog-layer"
            style={{ zIndex: 10, top: 80 }}
          >
            <CustomSettingsDialog
              project={project}
              activeProject={project}
              headerPattern={HEADER_PATTERN.baseline}
              showPinButton={true}
              footerBanner={promoBanner}
              onClose={() => setShowSettings(false)}
            />
          </div>
        )}
      </div>
    </div>
  )
}

/* ────────────────────────────────────────────
   Project Mismatch Scenario
   ──────────────────────────────────────────── */

function MismatchScenario() {
  const project = PROJECTS[0]
  const [activeProjectIndex, setActiveProjectIndex] = useState(0)
  const [showSettings, setShowSettings] = useState(true)
  const [showMismatchAlert, setShowMismatchAlert] = useState(false)
  const [ideHasFocus, setIdeHasFocus] = useState(false)
  const [isPinned, setIsPinned] = useState(true)

  const activeProject = PROJECTS[activeProjectIndex]
  const isMismatch = activeProject.name !== project.name

  const dialogBehind = showSettings && ideHasFocus && !isPinned
  const dialogZIndex = (isPinned || !ideHasFocus) ? 10 : 0
  // Dialog is visible but IDE has focus — apply inactive chrome styling
  const dialogInactive = showSettings && ideHasFocus

  const handleIdePointerDown = useCallback(() => {
    setIdeHasFocus(true)
  }, [])

  const handleGear = useCallback(() => {
    setShowSettings(true)
    setIdeHasFocus(false)
  }, [])

  const handleApply = useCallback(() => {
    if (isMismatch) {
      setShowMismatchAlert(true)
      return false  // keep dialog dirty — user hasn't actually applied yet
    }
  }, [isMismatch])

  const projectTabs = [
    { label: projectTabLabel(PROJECTS[0], 'FunctionUtils.java'), closable: true },
    { label: projectTabLabel(PROJECTS[1], 'AdapterScript.java'), closable: true },
  ]

  const mismatchAlert = showMismatchAlert ? createPortal(
    <div className="ux3727-alert-overlay">
      <Alert
        type="warning"
        title="Project Mismatch"
        body={`These settings belong to ${project.name}. The active project is ${activeProject.name}. Applying will change settings for ${project.name}.`}
        buttons={[
          { label: 'Cancel', type: 'secondary' },
          { label: 'Apply Anyway', type: 'secondary' },
          { label: 'Back to Editing', type: 'primary' },
        ]}
        onButtonClick={(_btn, index) => {
          setShowMismatchAlert(false)
          if (index === 1) setShowSettings(false)
        }}
      />
    </div>,
    document.body,
  ) : null

  return (
    <div className="ux3727-aot-scene">
      <div className="ux3727-aot-stage">
        <div
          className={`ux3727-aot-ide-layer${ideHasFocus ? '' : ' ux3727-aot-ide-layer--inactive'}`}
          onPointerDown={!ideHasFocus ? handleIdePointerDown : undefined}
        >
          <MainWindow
            height="100%"
            projectName={activeProject.name}
            projectIcon={activeProject.icon}
            projectColor={activeProject.color}
            onSettings={handleGear}
            projectTabs={projectTabs}
            activeProjectTab={activeProjectIndex}
            onProjectTabChange={setActiveProjectIndex}
          />
        </div>

        {showSettings && (
          <div
            className="ux3727-aot-dialog-layer"
            style={{
              zIndex: dialogZIndex,
              // Top offset accounts for MainToolbar (40px) + MacOsProjectsTabBar (~36px)
              // so the dialog never covers the project tab bar.
              top: 80,
              pointerEvents: dialogBehind ? 'none' : 'auto',
            }}
            onClick={e => {
              e.stopPropagation()
              setIdeHasFocus(false)
            }}
          >
            <CustomSettingsDialog
              project={project}
              activeProject={activeProject}
              headerPattern={HEADER_PATTERN.baseline}
              showPinButton={true}
              onPinChange={setIsPinned}
              onApply={handleApply}
              onClose={() => { setShowSettings(false); setIdeHasFocus(true) }}
              inactive={dialogInactive}
              height={580}
            />
          </div>
        )}
      </div>
      {mismatchAlert}
    </div>
  )
}

/* ────────────────────────────────────────────
   IDE Flow — phase data
   ──────────────────────────────────────────── */

const IDE_FLOW_PHASES = [
  {
    label: 'Settings — no dropdown',
    duration: 6000,
    caption: 'IDE + one project. Settings is open — no project switcher. Click × to close Settings.',
    instruction: 'Click the × close button in the Settings dialog.',
  },
  {
    label: 'Settings closed',
    duration: 5000,
    caption: 'Settings is closed. Click "Open Projects…" in the right panel to open another project.',
  },
  {
    label: 'Open Projects popup',
    duration: 6000,
    caption: '"Recent Projects" popup is open. Click "IntelliJIcons" to open it in this window.',
    instruction: 'Click the project name in the popup.',
  },
  {
    label: 'Open Project alert',
    duration: 10000,
    caption: 'Where would you like to open the project? Click "This Window" to open it in the same IDE window.',
    instruction: 'Click "This Window" in the alert.',
  },
  {
    label: 'Settings — with dropdown',
    duration: 0,
    caption: 'Two projects are open. Settings in Project B now shows a project switcher dropdown.',
  },
]

/* ────────────────────────────────────────────
   IDE Flow — interactive scene
   ──────────────────────────────────────────── */

function IdeFlowScene({ phase, onPhaseChange }) {
  const sceneRef = useRef(null)
  const [switcherIndex, setSwitcherIndex] = useState(0)
  const [projectsPopupRect, setProjectsPopupRect] = useState(null)

  const projectA = PROJECTS[0]
  const projectB = PROJECTS[1]

  // Phase 0: settings open, one project, no switcher
  // Phase 1: settings closed, IDE only
  // Phase 2: "Open Projects" popup visible
  // Phase 3: OpenProjectAlert visible
  // Phase 4: settings open, two projects, switcher
  const showSettings = phase === 0 || phase >= 4
  const showProjectsPopup = phase === 2
  const showOpenAlert = phase === 3
  const hasTwoProjects = phase >= 4

  useEffect(() => {
    // Switcher defaults to project B when two projects are open
    if (phase >= 4) setSwitcherIndex(1)
    else setSwitcherIndex(0)
  }, [phase])

  // Compute trigger rect for the "Open Projects" popup when it becomes visible
  useEffect(() => {
    if (phase === 2 && sceneRef.current) {
      const r = sceneRef.current.getBoundingClientRect()
      // Position popup as if it comes from the top-left toolbar area (File menu)
      setProjectsPopupRect({
        top: r.top + 36,
        bottom: r.top + 52,
        left: r.left + 60,
        right: r.left + 80,
        width: 20,
        height: 16,
        toJSON() {},
      })
    } else {
      setProjectsPopupRect(null)
    }
  }, [phase])

  const handleCloseSettings = useCallback(() => {
    onPhaseChange?.(1)
  }, [onPhaseChange])

  const handleThisWindow = useCallback(() => {
    onPhaseChange?.(4)
  }, [onPhaseChange])

  const projectTabs = hasTwoProjects ? [
    { label: projectTabLabel(projectA, 'FunctionUtils.java'), closable: true },
    { label: projectTabLabel(projectB, 'AdapterScript.java'), closable: true },
  ] : undefined

  return (
    <div className="ux3727-aot-scene" ref={sceneRef}>
      <div className="ux3727-aot-stage">
        {/* IDE */}
        <div className="ux3727-aot-ide-layer">
          <MainWindow
            height="100%"
            projectName={hasTwoProjects ? projectB.name : projectA.name}
            projectIcon={hasTwoProjects ? projectB.icon : projectA.icon}
            projectColor={hasTwoProjects ? projectB.color : projectA.color}
            projectTabs={projectTabs}
            activeProjectTab={hasTwoProjects ? 1 : undefined}
            onSettings={() => {}}
          />
        </div>

        {/* Floating Settings dialog */}
        {showSettings && (
          <div className="ux3727-aot-dialog-layer" onClick={e => e.stopPropagation()}>
            <CustomSettingsDialog
              project={hasTwoProjects ? PROJECTS[switcherIndex] : projectA}
              activeProject={hasTwoProjects ? projectB : projectA}
              headerPattern={HEADER_PATTERN.settingsOnly}
              showProjectSwitcher={hasTwoProjects}
              switcherProjects={hasTwoProjects ? [projectA, projectB] : undefined}
              switcherProjectIndex={switcherIndex}
              onSwitcherChange={setSwitcherIndex}
              showPinButton={true}
              showMismatchBanner={false}
              onClose={phase === 0 ? handleCloseSettings : undefined}
            />
          </div>
        )}

        {/* Recent Projects popup (phase 2) */}
        {showProjectsPopup && projectsPopupRect && createPortal(
          <PositionedPopup
            triggerRect={projectsPopupRect}
            onDismiss={() => onPhaseChange?.(1)}
          >
            <Popup visible>
              <PopupCell type="header">Recent Projects</PopupCell>
              <PopupCell
                icon="general/projectDirectory"
                onClick={() => onPhaseChange?.(3)}
              >
                IntelliJIcons
              </PopupCell>
              <PopupCell icon="general/projectDirectory" onClick={() => {}}>
                common-math
              </PopupCell>
            </Popup>
          </PositionedPopup>,
          document.body,
        )}

        {/* Open Project alert (phase 3) */}
        {showOpenAlert && createPortal(
          <div className="ux3727-alert-overlay">
            <OpenProjectAlert
              projectName="IntelliJIcons"
              onCancel={() => onPhaseChange?.(1)}
              onNewWindow={() => onPhaseChange?.(1)}
              onThisWindow={handleThisWindow}
            />
          </div>,
          document.body,
        )}

      </div>

    </div>
  )
}

/* ────────────────────────────────────────────
   IDE Flow — page
   ──────────────────────────────────────────── */

function IdeFlowPage({ phase, onPhaseChange, playbackStopRef }) {
  return (
    <div className="ux3727-section1-flow">
      <div className="ux3727-section1-ide">
        <IdeFlowScene phase={phase} onPhaseChange={(p) => {
          playbackStopRef?.current?.()
          onPhaseChange(p)
        }} />
      </div>
    </div>
  )
}

/* ────────────────────────────────────────────
   Main UX-3727 Task — sidebar + content
   ──────────────────────────────────────────── */

export default function UX3727Task() {
  const { page = 'overview' } = useParams()
  const navigate = useNavigate()

  // Lifted state for the Section 1 flow page (DemoPlayer lives in right panel)
  const [flowPhase, setFlowPhase] = useState(0)
  const [s1ProjectIndex, setS1ProjectIndex] = useState(0)
  const playbackStopRef = useRef(null)

  // Lifted state for the IDE flow page
  const [ideFlowPhase, setIdeFlowPhase] = useState(0)
  const ideFlowPlaybackStopRef = useRef(null)

  // Lifted state for Project switcher pages
  const [switcherHasUnsaved, setSwitcherHasUnsaved] = useState(false)
  const [segmentedHasUnsaved, setSegmentedHasUnsaved] = useState(false)

  // Lifted state for External changes banner page
  const [extBanner, setExtBanner] = useState(null)
  const [extReloadedMsg, setExtReloadedMsg] = useState('')

  const simulateExternal = useCallback(() => {
    setExtBanner({
      onReload: () => {
        setExtBanner(null)
        setExtReloadedMsg('↺ Settings reloaded')
        setTimeout(() => setExtReloadedMsg(''), 3000)
      },
    })
    setExtReloadedMsg('')
  }, [])

  const activePage = page
  const setActivePage = (id) => navigate(`/UX-3727/${id}`)

  const renderContent = (activePage) => {
    switch (activePage) {
      case 'overview':           return <OverviewPage />
      case 'no-always-on-top':   return <NoAlwaysOnTopPage />
      case 'always-on-top':      return <WithAlwaysOnTopPage />
      case 'ide-flow':           return (
        <IdeFlowPage
          phase={ideFlowPhase}
          onPhaseChange={setIdeFlowPhase}
          playbackStopRef={ideFlowPlaybackStopRef}
        />
      )
      case 'switcher-dropdown':  return <SwitcherDropdownPage hasUnsavedChanges={switcherHasUnsaved} />
      case 'switcher-segmented': return <SegmentedSwitcherPage hasUnsavedChanges={segmentedHasUnsaved} />
      case 'two-vs-one':         return <TwoVsOnePage />
      case 'external-changes':   return <ExternalChangesPage externalBanner={extBanner} />
      case 'figma-do-1':         return <FigmaDo1Page />
      case 'figma-do-2':         return <FigmaDo2Page />
      case 'figma-do-3':         return <FigmaDo3Page />
      case 'figma-do-4':         return <FigmaDo4Page />
      case 'figma-do-5':         return <FigmaDo5Page />
      case 'figma-s1-flow':      return (
        <FigmaSection1FlowPage
          flowPhase={flowPhase}
          setFlowPhase={setFlowPhase}
          settingsProjectIndex={s1ProjectIndex}
          setSettingsProjectIndex={setS1ProjectIndex}
          playbackStopRef={playbackStopRef}
        />
      )
      case 'figma-ide':          return <FigmaIdeFloatingPage />
      case 'figma-s2-ide':       return <FigmaS2IdePage />
      case 'figma-s2-full':      return <FigmaS2FullPage />
      case 'figma-s3-ide':       return <FigmaS3IdePage />
      case 'figma-s3-full':      return <FigmaS3FullPage />
      case 'baseline':           return <BaselinePage />
      case 'pin-window':         return <PinWindowPage />
      case 'icon-name':          return <IconNamePage />
      case 'color-accent':       return <ColorAccentPage />
      case 'mismatch':           return <MismatchPage />
      case 'combined':           return <CombinedPage />
      case 'multi-project':      return <MultiProjectPage />
      case 'mismatch-scenario':  return <MismatchScenario />
      case 'promo-banner':       return <PromoBannerScenario />
      default:                   return null
    }
  }

  const renderRightExtra = (activePage) => {
    if (activePage === 'ide-flow') {
      return (
        <>
          <DemoPlayer
            phases={IDE_FLOW_PHASES}
            phase={ideFlowPhase}
            onPhaseChange={setIdeFlowPhase}
            playbackStopRef={ideFlowPlaybackStopRef}
            hideTerminalSlot
          />
          {/* Phase 1: Settings is closed — let user open another project */}
          {ideFlowPhase === 1 && (
            <button
              className="ux3727-flow-btn"
              style={{ marginTop: 12 }}
              onClick={() => { ideFlowPlaybackStopRef.current?.(); setIdeFlowPhase(2) }}
            >
              Open Projects…
            </button>
          )}
        </>
      )
    }

    if (activePage === 'no-always-on-top') {
      return (
        <>
          <p className="ux3727-aot-right-hint">
            Click the IDE to focus it — Settings disappears behind it.
            Click the Settings dialog to bring it back.
            Click the ⚙ gear icon in the toolbar to open or recover Settings.
          </p>
          <ApproachProCon meta={WINDOW_VIS_META.noAot} style={{ marginTop: 12 }} />
        </>
      )
    }

    if (activePage === 'always-on-top') {
      return (
        <>
          <p className="ux3727-aot-right-hint">
            Click the IDE to focus it — Settings stays on top regardless.
            Click the Settings dialog to give it focus.
            Click the ⚙ gear icon in the toolbar to open Settings.
          </p>
          <ApproachProCon meta={WINDOW_VIS_META.aot} style={{ marginTop: 12 }} />
        </>
      )
    }

    if (activePage === 'baseline') {
      return <ApproachProCon meta={APPROACH_META.two} />
    }

    if (activePage === 'switcher-dropdown') {
      return (
        <>
          <Checkbox
            label="Simulate unsaved changes"
            checked={switcherHasUnsaved}
            onChange={setSwitcherHasUnsaved}
          />
          <ApproachProCon meta={APPROACH_META.one} style={{ marginTop: 16 }} />
        </>
      )
    }

    if (activePage === 'switcher-segmented') {
      return (
        <>
          <Checkbox
            label="Simulate unsaved changes"
            checked={segmentedHasUnsaved}
            onChange={setSegmentedHasUnsaved}
          />
          <ApproachProCon meta={APPROACH_META.segmented} style={{ marginTop: 16 }} />
        </>
      )
    }

    if (activePage === 'figma-s1-flow') {
      return (
        <>
          <Dropdown
            label="Settings window project"
            value={s1ProjectIndex}
            onChange={setS1ProjectIndex}
            options={PROJECTS.map((p, i) => ({ value: i, label: p.name }))}
          />
          <DemoPlayer
            phases={S1_PHASES}
            phase={flowPhase}
            onPhaseChange={setFlowPhase}
            playbackStopRef={playbackStopRef}
            hideTerminalSlot
          />
        </>
      )
    }

    if (activePage === 'external-changes') {
      return (
        <>
          <button className="ux3727-flow-btn" onClick={simulateExternal}>
            Simulate external change
          </button>
          {extReloadedMsg && <span className="ux3727-external-reloaded text-ui-default">{extReloadedMsg}</span>}
        </>
      )
    }

    return null
  }

  return (
    <DialKitShell
      taskId="UX-3727"
      taskTitle="Non-modal Settings"
      navGroups={NAV_GROUPS}
      pageInfo={PAGE_INFO}
      activePage={activePage}
      setActivePage={setActivePage}
      overviewPages={new Set(['overview', 'two-vs-one'])}
      renderContent={renderContent}
      renderRightExtra={renderRightExtra}
    />
  )
}
