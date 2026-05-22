import { useCallback, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Checkbox, Popup, PopupCell } from '@jetbrains/int-ui-kit'
import {
  OverviewPage,
  UnifiedPrototypePage,
  OpenInEditorPrototypePage,
  HoverReturnPrototypePage,
  FloatingReturnPrototypePage,
  TabBackActionPrototypePage,
  DragToEditorPrototypePage,
  CenterTerminalPrototypePage,
  MaximizePrototypePage,
  LayoutManagementPrototypePage,
  LayoutManagementV2PrototypePage,
  AgreedSolutionUnifiedPlusPrototypePage,
  AgreedSolutionLayoutManagementV2PrototypePage,
  PlusInEditorPrototypePage,
  PlusButtonPrototypePage,
  DragZoneExperimentPrototypePage,
  ContextMenuFlowPage,
  DragFlowPage,
  PlusButtonFlowPage,
} from '.'
import DemoPlayer from '../../components/DemoPlayer'
import './IJPL164145.css'
import '../../styles/MarkdownPage.css'
import DialKitShell from '../../components/DialKitShell'
import './IJPL164145Prototype.css'

/* ─── Nav pages ────────────────────────────────────────────── */

const NAV_GROUPS = [
  {
    heading: null,
    items: [
      { id: 'overview', label: 'Overview' },
    ],
  },
  {
    heading: 'Agreed Solution',
    items: [
      { id: 'plus-in-editor',       label: '★ Plus in Editor (AIA + Terminal)' },
    ],
  },
  {
    heading: 'Flows',
    collapsible: true,
    defaultCollapsed: true,
    items: [
      { id: 'flow-context-menu', label: 'Flow: Context Menu' },
      { id: 'flow-drag',         label: 'Flow: Drag to Editor' },
      { id: 'flow-plus-button',  label: 'Flow: Plus Button' },
    ],
  },
  {
    heading: 'Handoff',
    collapsible: true,
    defaultCollapsed: true,
    items: [
      { id: 'handoff', label: 'Handoff' },
    ],
  },
  {
    heading: 'Future Version',
    collapsible: true,
    defaultCollapsed: true,
    items: [
      { id: 'agreed-layout-v2',     label: 'Concept: Big Layout Management' },
    ],
  },
  {
    heading: 'Prototypes',
    collapsible: true,
    defaultCollapsed: true,
    items: [
      { id: 'agreed-unified-plus',  label: 'Plus, Drag and Context Menu' },
      { id: 'prototype',                   label: '★ Editor Tab: Context Menu' },
      { id: 'prototype-hover-return',      label: 'Editor Tab: Context + Hover to Return' },
      { id: 'prototype-floating-return',   label: 'Editor Tab: Context + Floating Return' },
      { id: 'prototype-tab-back-action',   label: 'Editor Tab: Context + Back in Tab' },
      { id: 'prototype-drag',              label: '★ Editor Tab: Drag to Editor' },
      { id: 'prototype-v2-unified',        label: '★ V2: Unified (Drag + Menu)' },
      { id: 'prototype-drag-zone',         label: 'Drag Zone Experiment' },
      { id: 'prototype-plus-button',       label: 'Editor Toolbar: Plus Button' },
      { id: 'prototype-maximize',             label: 'Concept: Maximize Tool Window' },
      { id: 'prototype-center-terminal',      label: 'Concept: Center Tool Window' },
      { id: 'prototype-layout-management',    label: 'Concept: Layout Management' },
      { id: 'prototype-layout-management-v2', label: '★ Concept: Layout Management V2' },
    ],
  },
]

/* ─── Right panel descriptions per page ───────────────────── */

const PAGE_INFO = {
  'overview': {
    title: 'Overview',
    desc: 'Task background, design brief, and scope. Covers the four tool windows in the allowlist: Terminal, VCS Log, Run, and Services.',
  },
  'handoff': {
    title: 'Handoff',
    desc: 'V3 context menu structure, return label decision, drag highlight colors, keyboard shortcut.',
  },
  'flow-context-menu': {
    title: 'Flow: Context Menu',
    desc: 'Right-click a tool window tab to move it to the editor. Right-click the editor tab to return it.',
  },
  'flow-drag': {
    title: 'Flow: Drag to Editor',
    desc: 'Drag a terminal tab onto the editor area. Editor gets a blue tint on drag start; deepens on hover.',
  },
  'flow-plus-button': {
    title: 'Flow: Plus Button',
    desc: 'Click "+" at the far right of the editor tab strip to open a new terminal or AI Chat session in the editor.',
  },
  'agreed-unified-plus': {
    title: 'Agreed Solution: Unified + Plus Button',
    desc: 'Combines drag-to-editor, right-click "Move Tab to Editor", and ⌃⌥↑ keyboard shortcut with a + button in the editor tab strip to open new terminal sessions or AI chats directly in the editor.',
  },
  'plus-in-editor': {
    title: '★ Plus in Editor',
    desc: 'Click + in the editor strip to open a new AI chat (no Extended mode), a new terminal, or a terminal AI agent session. All agents shown in a flat list in last-used order.',
  },
  'agreed-layout-v2': {
    title: 'Agreed Solution: Layout Management V2',
    desc: 'Extended layout control with a two-row popup. Row 1: Editor Tab, Maximize, Narrow. Row 2: Left, Bottom, Right panel-position modes. The toolbar icon reflects the active mode.',
  },
  'prototype-v2-unified': {
    title: 'V2: Unified',
    desc: 'Drag a terminal tab anywhere onto the editor area, right-click and choose "Open as Editor Tab", or press ⌃⌥↑. Drag back or right-click the editor tab to return it to the tool window.',
  },
  'prototype': {
    title: 'Editor Tab',
    desc: 'Use "Open as Editor Tab" from the terminal toolbar or tab context menu. The tab moves from the Terminal tool window into the Editor Toolbar.',
  },
  'prototype-hover-return': {
    title: 'Hover to Return',
    desc: 'Hover over the terminal editor tab title to reveal a "Return to Terminal" button. Click it to move the tab back to the tool window.',
  },
  'prototype-floating-return': {
    title: 'Floating Return',
    desc: 'A floating "Move back to Terminal" button appears inside the terminal content area. Click it to restore the tab to the tool window.',
  },
  'prototype-tab-back-action': {
    title: 'Back in Tab',
    desc: 'A return icon appears inside the editor tab chip itself, next to the close button. Click it to move the tab back to the Terminal tool window.',
  },
  'prototype-drag': {
    title: 'Drag to Editor',
    desc: 'Drag a terminal tab from the tool window header onto the editor tab strip to move it. Drag it back to return it to the terminal.',
  },
  'prototype-center-terminal': {
    title: 'Center Terminal',
    desc: 'Open a terminal session as a centered floating window inside the editor area — like an editor tab but with its own floating chrome.',
  },
  'prototype-maximize': {
    title: 'Maximize',
    desc: 'Click the maximize button in the Terminal toolbar to expand the panel. Click again to restore.',
  },
  'prototype-layout-management': {
    title: 'Layout Management',
    desc: 'One toolbar button consolidates all layout options: Open in Editor Tab, Maximize, and Narrow. Tap the icon to open the layout dropdown.',
  },
  'prototype-layout-management-v2': {
    title: 'Layout Management V2',
    desc: 'Extended layout control with a two-row popup. Row 1: Editor Tab, Maximize, Narrow. Row 2: Left, Bottom, Right panel-position modes. The toolbar icon reflects the active mode.',
  },
  'prototype-plus-button': {
    title: 'Editor Toolbar: + Button',
    desc: 'Press + in the editor tab strip to choose which tool window tab to open as an editor tab. Select Terminal or AI Assistant — New Chat from the popup.',
  },
  'prototype-drag-zone': {
    title: 'Drag Zone Experiment',
    desc: 'Drop zone appears as soon as you start dragging a tab — neutral when outside the target area, active (blue) when hovering over it.',
  },
}

/* ─── Flow phase data ──────────────────────────────────────── */

const FLOW_CONTEXT_MENU_PHASES = [
  {
    label: 'Terminal in bottom panel — three sessions open',
    duration: 2500,
    caption: 'Three terminal sessions docked at the bottom. The "backend" session is active.',
  },
  {
    label: 'Right-click "backend" tab → context menu appears',
    duration: 3000,
    caption: '"Move Tab to Editor" sits between the close group and the navigation group. Shortcut: ⌃O.',
  },
  {
    label: '"backend" session moves to editor as a tab',
    duration: 2500,
    caption: 'The tab leaves the tool window and opens in the editor strip. Session history is preserved. Terminal keeps the remaining sessions.',
  },
  {
    label: 'Right-click the editor tab → return action',
    duration: 2500,
    caption: '"Return Tab to Terminal" appears in place of "Move Tab to Editor". Same position, same shortcut.',
  },
]

const FLOW_DRAG_PHASES = [
  {
    label: 'Three terminal sessions in bottom panel',
    duration: 2500,
    caption: 'Starting state. All tabs in the tool window.',
  },
  {
    label: 'Drag starts — editor area gets blue hint tint',
    duration: 3000,
    caption: '10% opacity blue (#366ACF1A). New theme token: ToolWindow.DragAndDrop.editorHintBackground. Indicates the editor area is a valid drop target before the user aims.',
  },
  {
    label: 'Tab over editor area — active drop zone',
    duration: 2500,
    caption: '30% opacity blue (#366ACF4D). Existing token: ToolWindow.DragAndDrop.areaBackground. Confirms the drop will succeed.',
  },
  {
    label: '"backend" tab released — appears in editor',
    duration: 2500,
    caption: 'Tab opens in the editor strip with the terminal icon and same label. Session continues uninterrupted.',
  },
]

const FLOW_PLUS_BUTTON_PHASES = [
  {
    label: 'Editor strip shows "+" button in the trailing area',
    duration: 2500,
    caption: 'The + button sits at the far right, pinned outside the scrollable tab area. Always visible regardless of how many tabs are open.',
  },
  {
    label: '"+" popup lists available tool windows',
    duration: 3000,
    caption: 'Two options: Terminal (new empty session) and AI Chat (new chat). Each click creates a fresh session — the tool window is unaffected.',
  },
  {
    label: 'Terminal session opens as editor tab',
    duration: 2500,
    caption: 'New empty terminal tab in the editor. The bottom Terminal tool window keeps its existing sessions independently.',
  },
]

/* ─── Static menu showcase (handoff only) ──────────────────── */
// Uses plain HTML so the popup never fights position:absolute CSS.

function StaticMenuSeparator() {
  return <div className="ijpl-static-menu-sep" />
}

function StaticMenuItem({ label, shortcut, icon, highlighted = false }) {
  return (
    <div className={`ijpl-static-menu-item${highlighted ? ' ijpl-static-menu-item--highlighted' : ''}`}>
      <span className={`ijpl-static-menu-item-icon${icon ? ` ijpl-static-menu-item-icon--${icon}` : ' ijpl-static-menu-item-icon--empty'}`} />
      <span className="ijpl-static-menu-item-label">{label}</span>
      {shortcut && <span className="ijpl-static-menu-item-shortcut">{shortcut}</span>}
    </div>
  )
}

function StaticMenu({ children }) {
  return <div className="ijpl-static-menu">{children}</div>
}

/* ─── Handoff page ─────────────────────────────────────────── */

function HandoffPage() {
  return (
    <div className="markdown-page ijpl-handoff">
      <h1>Handoff — V3: Context Menu Design</h1>
      <p className="ijpl-handoff-intro">
        Spec for the context menu structure, return label decision, drag highlight colors, and keyboard shortcut.{' '}
        <a
          href="https://www.figma.com/design/0B2CxIGV2YMsfFL8nBPJkN/Tool-window-Tab-in-Editor?node-id=179-4695"
          target="_blank"
          rel="noreferrer"
        >
          Figma — Tool window Tab in Editor ↗
        </a>
      </p>

      <h2>Context Menu Structure</h2>
      <p>
        Both menus share the same 7-item structure. The middle group is the only thing that changes
        between moving and returning.
      </p>
      <div className="ijpl-handoff-menus-row">
        <div className="ijpl-handoff-menu-card">
          <div className="ijpl-handoff-menu-label">Tool window tab → right-click</div>
          <StaticMenu>
            <StaticMenuItem label="Close All Tabs" />
            <StaticMenuItem label="Close Other Tabs" />
            <StaticMenuSeparator />
            <StaticMenuItem label="Move Tab to Editor" shortcut="⌃O" icon="move" highlighted />
            <StaticMenuSeparator />
            <StaticMenuItem label="Select Next Tab" shortcut="⇧⌘]" />
            <StaticMenuItem label="Select Previous Tab" shortcut="⇧⌘[" />
          </StaticMenu>
        </div>

        <div className="ijpl-handoff-menu-card">
          <div className="ijpl-handoff-menu-label">Editor-hosted tab → right-click</div>
          <StaticMenu>
            <StaticMenuItem label="Close All Tabs" />
            <StaticMenuItem label="Close Other Tabs" />
            <StaticMenuSeparator />
            <StaticMenuItem label="Return Tab to Terminal" shortcut="⌃O" icon="return" highlighted />
            <StaticMenuSeparator />
            <StaticMenuItem label="Select Next Tab" shortcut="⇧⌘]" />
            <StaticMenuItem label="Select Previous Tab" shortcut="⇧⌘[" />
          </StaticMenu>
        </div>

        <div className="ijpl-handoff-menu-card">
          <div className="ijpl-handoff-menu-label">VCS Log editor tab → right-click</div>
          <StaticMenu>
            <StaticMenuItem label="Close All Tabs" />
            <StaticMenuItem label="Close Other Tabs" />
            <StaticMenuSeparator />
            <StaticMenuItem label="Return Tab to VCS Log" shortcut="⌃O" icon="return" highlighted />
            <StaticMenuSeparator />
            <StaticMenuItem label="Select Next Tab" shortcut="⇧⌘]" />
            <StaticMenuItem label="Select Previous Tab" shortcut="⇧⌘[" />
          </StaticMenu>
        </div>
      </div>

      <h2>Return Label — Specific vs Generic</h2>
      <p>
        Ship specific labels. The return destination varies per tool window, so naming it directly
        reduces ambiguity. "Return Tab to Terminal" is unambiguous; "Return Tab to Tool Window" is not.
      </p>
      <div className="ijpl-handoff-labels-row">
        <div className="ijpl-handoff-label-card ijpl-handoff-label-card--shipped">
          <div className="ijpl-handoff-label-header">
            <span className="ijpl-handoff-badge ijpl-handoff-badge--shipped">Shipped</span>
            <span className="ijpl-handoff-label-title">Specific label</span>
          </div>
          <div className="ijpl-handoff-label-examples">
            <code>Return Tab to Terminal</code>
            <code>Return Tab to VCS Log</code>
            <code>Return Tab to AI Chat</code>
          </div>
          <p className="ijpl-handoff-label-note">The label names the exact surface the tab came from.</p>
        </div>
        <div className="ijpl-handoff-label-card">
          <div className="ijpl-handoff-label-header">
            <span className="ijpl-handoff-badge">Prototype option</span>
            <span className="ijpl-handoff-label-title">Generic label</span>
          </div>
          <div className="ijpl-handoff-label-examples">
            <code>Return Tab to Tool Window</code>
          </div>
          <p className="ijpl-handoff-label-note">
            Toggle available in the ★ V3 prototype right panel for comparison testing.
          </p>
        </div>
      </div>

      <h2>Drag Highlight Colors — Island Dark</h2>
      <p>
        Two states during drag. Only the second (<code>areaBackground</code>) exists today — the
        first requires a new theme token.
      </p>
      <div className="ijpl-handoff-colors-row">
        <div className="ijpl-handoff-color-card">
          <div className="ijpl-handoff-swatch" style={{ background: 'rgba(54, 106, 207, 0.10)' }} />
          <div className="ijpl-handoff-color-info">
            <div className="ijpl-handoff-color-hex">#366ACF1A</div>
            <div className="ijpl-handoff-color-desc">Drag started — not yet over editor</div>
            <div className="ijpl-handoff-color-key">
              <span className="ijpl-handoff-badge ijpl-handoff-badge--new">New token</span>
              <code>ToolWindow.DragAndDrop.editorHintBackground</code>
            </div>
          </div>
        </div>
        <div className="ijpl-handoff-color-card">
          <div className="ijpl-handoff-swatch" style={{ background: 'rgba(54, 106, 207, 0.30)' }} />
          <div className="ijpl-handoff-color-info">
            <div className="ijpl-handoff-color-hex">#366ACF4D</div>
            <div className="ijpl-handoff-color-desc">Tab over editor — active drop zone</div>
            <div className="ijpl-handoff-color-key">
              <span className="ijpl-handoff-badge ijpl-handoff-badge--exists">Exists</span>
              <code>ToolWindow.DragAndDrop.areaBackground</code>
            </div>
          </div>
        </div>
      </div>
      <p>
        No text labels — color only. The entire editor area and editor toolbar are highlighted
        (no need to aim at the tab strip precisely).
      </p>

      <h2>Keyboard Shortcut</h2>
      <table className="ijpl-handoff-table">
        <thead>
          <tr>
            <th>Action</th>
            <th>Shortcut</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Move Tab to Editor / Return Tab to Tool Window</td>
            <td><kbd>⌃O</kbd></td>
            <td>Used in V3 prototype</td>
          </tr>
          <tr>
            <td>Alternative — repurpose "stretch to bottom"</td>
            <td><kbd>⌃⌥↑</kbd></td>
            <td>Needs platform team sign-off</td>
          </tr>
        </tbody>
      </table>

      <h2>Tab Appearance in Editor</h2>
      <ul>
        <li>
          <strong>Label:</strong> same as in the tool window (e.g. <code>backend</code>,{' '}
          <code>Git Log</code>)
        </li>
        <li>
          <strong>Icon:</strong> tool window icon — <code>toolwindows/terminal@20x20</code> for
          Terminal, <code>toolwindows/vcs@20x20</code> for VCS Log
        </li>
        <li>
          <strong>Closable:</strong> yes — closing removes the tab (same as a normal terminal close)
        </li>
        <li>
          <strong>Content:</strong> tool window content hosted in the editor frame; no toolbar chrome
        </li>
        <li>
          <strong>Context menu:</strong> tool window tab menu (not the standard file tab menu — no
          Copy Path, Split Right, Override File Type, etc.)
        </li>
      </ul>
    </div>
  )
}

/* ─── Content renderer ─────────────────────────────────────── */

function renderContent(activePage, maxState, layoutState, dragZoneState, agreedUnifiedState, flowPhase) {
  switch (activePage) {
    case 'overview':                    return <OverviewPage />
    case 'handoff':                     return <HandoffPage />
    case 'flow-context-menu':           return <ContextMenuFlowPage phase={flowPhase} />
    case 'flow-drag':                   return <DragFlowPage phase={flowPhase} />
    case 'flow-plus-button':            return <PlusButtonFlowPage phase={flowPhase} />
    case 'agreed-unified-plus':         return <AgreedSolutionUnifiedPlusPrototypePage useGenericReturnLabel={agreedUnifiedState.useGenericReturnLabel} />
    case 'plus-in-editor':              return <PlusInEditorPrototypePage />
    case 'agreed-layout-v2':            return <AgreedSolutionLayoutManagementV2PrototypePage />
    case 'prototype-v2-unified':        return <UnifiedPrototypePage />
    case 'prototype':                   return <OpenInEditorPrototypePage />
    case 'prototype-hover-return':      return <HoverReturnPrototypePage />
    case 'prototype-floating-return':   return <FloatingReturnPrototypePage />
    case 'prototype-tab-back-action':   return <TabBackActionPrototypePage />
    case 'prototype-drag':              return <DragToEditorPrototypePage />
    case 'prototype-center-terminal':   return <CenterTerminalPrototypePage />
    case 'prototype-maximize':          return <MaximizePrototypePage {...maxState} />
    case 'prototype-layout-management':    return <LayoutManagementPrototypePage {...layoutState} />
    case 'prototype-layout-management-v2': return <LayoutManagementV2PrototypePage />
    case 'prototype-plus-button':          return <PlusButtonPrototypePage />
    case 'prototype-drag-zone':            return <DragZoneExperimentPrototypePage {...dragZoneState} />
    default:                            return null
  }
}

/* ─── Right panel extra controls renderer ──────────────────── */

function renderRightExtra(activePage, maxState, layoutState, dragZoneState, agreedUnifiedState, flowPhase, setFlowPhase) {
  if (activePage === 'flow-context-menu') {
    return (
      <DemoPlayer
        phases={FLOW_CONTEXT_MENU_PHASES}
        phase={flowPhase}
        onPhaseChange={setFlowPhase}
        hideTerminalSlot
      />
    )
  }
  if (activePage === 'flow-drag') {
    return (
      <DemoPlayer
        phases={FLOW_DRAG_PHASES}
        phase={flowPhase}
        onPhaseChange={setFlowPhase}
        hideTerminalSlot
      />
    )
  }
  if (activePage === 'flow-plus-button') {
    return (
      <DemoPlayer
        phases={FLOW_PLUS_BUTTON_PHASES}
        phase={flowPhase}
        onPhaseChange={setFlowPhase}
        hideTerminalSlot
      />
    )
  }
  if (activePage === 'prototype-maximize') {
    return (
      <>
        <Checkbox
          checked={maxState.smoothToolWindowTransitions}
          onChange={() => maxState.setSmoothToolWindowTransitions((v) => !v)}
          label="Smooth tool window transitions"
        />
        <Checkbox
          checked={maxState.keepMaximizedOnToolWindow}
          onChange={() => maxState.setKeepMaximizedOnToolWindow((v) => !v)}
          label="Also snap back when switching to a file tab"
        />
      </>
    )
  }
  if (activePage === 'prototype-layout-management') {
    return (
      <Checkbox
        checked={layoutState.fancyPopup}
        onChange={() => layoutState.setFancyPopup((v) => !v)}
        label="Fancy popup"
      />
    )
  }
  if (activePage === 'prototype-drag-zone') {
    return (
      <Checkbox
        checked={dragZoneState.blueTintIdle}
        onChange={() => dragZoneState.setBlueTintIdle((v) => !v)}
        label="Blue tint when idle"
      />
    )
  }
  if (activePage === 'agreed-unified-plus') {
    return (
      <Checkbox
        checked={agreedUnifiedState.useGenericReturnLabel}
        onChange={() => agreedUnifiedState.setUseGenericReturnLabel((v) => !v)}
        label='Generic label: "Return Tab to Tool Window"'
      />
    )
  }
  return null
}

/* ─── Task root ────────────────────────────────────────────── */

const FLOW_PAGES = new Set(['flow-context-menu', 'flow-drag', 'flow-plus-button'])

export default function IJPL164145Task() {
  const { page = 'overview' } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  // URL-driven flow step: ?step=N makes each step a shareable link.
  const flowPhase = Math.max(0, parseInt(searchParams.get('step') ?? '0', 10) || 0)
  const setFlowPhase = useCallback((next) => {
    setSearchParams(next > 0 ? { step: String(next) } : {}, { replace: true })
  }, [setSearchParams])

  const [smoothToolWindowTransitions, setSmoothToolWindowTransitions] = useState(false)
  const [keepMaximizedOnToolWindow,   setKeepMaximizedOnToolWindow]   = useState(false)
  const maxState = {
    smoothToolWindowTransitions,
    setSmoothToolWindowTransitions,
    keepMaximizedOnToolWindow,
    setKeepMaximizedOnToolWindow,
  }

  const [fancyPopup, setFancyPopup] = useState(true)
  const layoutState = { fancyPopup, setFancyPopup }

  const [blueTintIdle, setBlueTintIdle] = useState(false)
  const dragZoneState = { blueTintIdle, setBlueTintIdle }

  const [useGenericReturnLabel, setUseGenericReturnLabel] = useState(false)
  const agreedUnifiedState = { useGenericReturnLabel, setUseGenericReturnLabel }

  return (
    <DialKitShell
      taskId="IJPL-164145"
      taskTitle="Tool Window → Editor Tab"
      navGroups={NAV_GROUPS}
      pageInfo={PAGE_INFO}
      activePage={page}
      overviewPages={new Set(['overview', 'handoff'])}
      setActivePage={(id) => navigate(`/IJPL-164145/${id}`)}
      renderContent={(activePage) => renderContent(activePage, maxState, layoutState, dragZoneState, agreedUnifiedState, flowPhase)}
      renderRightExtra={(activePage) => renderRightExtra(activePage, maxState, layoutState, dragZoneState, agreedUnifiedState, flowPhase, setFlowPhase)}
    />
  )
}
