import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkBreaks from 'remark-breaks'
import {
  MainWindow,
  defaultLeftPanelContent,
  defaultRightPanelContent,
  defaultBottomPanelContent,
  DEFAULT_EDITOR_TABS,
  DEFAULT_EDITOR_TAB_CONTENTS,
  DEFAULT_LEFT_STRIPE_ITEMS,
  DEFAULT_RIGHT_STRIPE_ITEMS,
  TerminalWindow,
  VCSLogWindow,
  VCSLogContent,
  Popup,
  PopupCell,
  PositionedPopup,
  ToolbarIconButton,
  Icon,
  Checkbox,
} from '@jetbrains/int-ui-kit'
import '../../styles/MarkdownPage.css'
import './IJPL164145.css'
import overviewMd from '../../../ux-tasks/IJPL-164145 Ability to open any tool window tab in editor/My Task Overview.md?raw'

const BASE_EDITOR_TABS = DEFAULT_EDITOR_TABS.slice(0, 2).map((tab) => ({
  ...tab,
  closable: true,
}))

const CENTER_TERMINAL_HOST_TAB = {
  id: 'ijpl-center-terminal-host',
  label: 'Terminal',
  closable: false,
}

const INITIAL_TERMINAL_TABS = [
  {
    id: 'backend',
    label: 'backend',
    closable: true,
    input: {
      path: '~/IdeaProjects/int-ui-design/backend-service',
      branch: 'main',
    },
    blocks: [
      {
        path: '~/IdeaProjects/int-ui-design/backend-service',
        lines: [
          { type: 'command', text: './gradlew :backend-service:test --tests ApiToolWindowTabsTest' },
          { type: 'output', text: 'ApiToolWindowTabsTest > movesTerminalTabToEditor PASSED' },
          { type: 'output', text: '3 actionable tasks: 3 executed' },
        ],
      },
      {
        path: '~/IdeaProjects/int-ui-design/backend-service',
        lines: [
          { type: 'command', text: './gradlew bootRun --args="--spring.profiles.active=dev"' },
          { type: 'output', text: 'Tomcat started on port 8080 (http)' },
          { type: 'output', text: 'Started BackendServiceApplication in 4.182 seconds' },
        ],
      },
    ],
  },
  {
    id: 'db-seed',
    label: 'db seed',
    closable: true,
    input: {
      path: '~/IdeaProjects/int-ui-design/scripts',
      branch: 'main',
    },
    blocks: [
      {
        path: '~/IdeaProjects/int-ui-design/scripts',
        lines: [
          { type: 'command', text: './seed-dev-db.sh --dataset demo-users' },
          { type: 'output', text: 'Applying migrations... done' },
          { type: 'output', text: 'Inserted 42 users, 18 teams, 7 demo workspaces' },
        ],
      },
      {
        path: '~/IdeaProjects/int-ui-design/scripts',
        lines: [
          { type: 'command', text: './seed-dev-db.sh --verify' },
          { type: 'output', text: 'Verification succeeded: all foreign keys resolved' },
        ],
      },
    ],
  },
  {
    id: 'logs',
    label: 'logs',
    closable: true,
    input: {
      path: '~/IdeaProjects/int-ui-design',
      branch: 'main',
    },
    blocks: [
      {
        path: '~/IdeaProjects/int-ui-design',
        lines: [
          { type: 'command', text: 'tail -f var/log/backend-dev.log' },
          { type: 'output', text: '22:43:02 INFO  HttpServer - GET /api/tool-window-tabs 200 18ms' },
          { type: 'output', text: '22:43:07 WARN  LayoutManager - editor restore target missing, fallback to terminal' },
          { type: 'output', text: '22:43:09 INFO  ToolWindowTabsService - restored terminal tab backend' },
        ],
      },
    ],
  },
]

const DRAG_EDITOR_SURFACE_ID = 'ijpl164145-editor-strip'
const DRAG_TERMINAL_SURFACE_ID = 'ijpl164145-terminal-strip'
const DRAG_VCS_SURFACE_ID = 'ijpl164145-vcs-strip'

const INITIAL_VCS_TABS = [
  {
    id: 'vcs-log',
    label: 'Log',
    closable: false,
    dragKind: 'toolwindow-tab',
    canMoveTo: ['editor'],
    originSurfaceId: DRAG_VCS_SURFACE_ID,
  },
]

// Left stripe: terminal inserted into the TOP section (before the separator) so it opens the LEFT
// panel. Order: Project → Commit → Terminal → [separator] → Structure.
// Terminal is removed from the bottom section so no empty bottom panel appears.
const LEFT_STRIPE_TERMINAL_IN_LEFT = [
  { id: 'project',      icon: 'toolwindows/project@20x20',   tooltip: 'Project',   section: 'top' },
  { id: 'commit',       icon: 'toolwindows/commit@20x20',    tooltip: 'Commit',    section: 'top' },
  { id: 'terminal',     icon: 'toolwindows/terminal@20x20',  tooltip: 'Terminal',  section: 'top' },
  { id: '_separator_1', separator: true,                                            section: 'top' },
  { id: 'structure',    icon: 'toolwindows/structure@20x20', tooltip: 'Structure', section: 'top' },
  { id: 'git',      icon: 'toolwindows/vcs@20x20',      tooltip: 'Git',      panel: 'bottom', section: 'bottom' },
  { id: 'problems', icon: 'toolwindows/problems@20x20', tooltip: 'Problems', panel: 'bottom', section: 'bottom' },
  { id: 'services', icon: 'toolwindows/services@20x20', tooltip: 'Services', panel: 'bottom', section: 'bottom' },
]

// Right stripe: terminal appended as the last item so it opens the RIGHT panel.
const RIGHT_STRIPE_WITH_TERMINAL = [
  ...DEFAULT_RIGHT_STRIPE_ITEMS,
  { id: 'terminal', icon: 'toolwindows/terminal@20x20', tooltip: 'Terminal' },
]

function buildNewTerminalTab(sessionNumber) {
  return {
    id: `session-${sessionNumber}`,
    label: `session ${sessionNumber}`,
    closable: true,
    input: {
      path: '~/IdeaProjects/int-ui-design',
      branch: 'main',
    },
    blocks: [
      {
        path: '~/IdeaProjects/int-ui-design',
        lines: [
          { type: 'command', text: `pnpm test --filter tool-window-tabs --runInBand #${sessionNumber}` },
          { type: 'output', text: 'Watching for file changes...' },
          { type: 'output', text: 'Last run: 18 passed, 0 failed' },
        ],
      },
    ],
  }
}

function buildDragEnabledTerminalTab(tab) {
  return {
    ...tab,
    dragKind: 'toolwindow-tab',
    canMoveTo: ['editor'],
    originSurfaceId: DRAG_TERMINAL_SURFACE_ID,
  }
}

function buildTerminalTabContextMenu(openAction) {
  return [
    { label: 'Open as Editor Tab', icon: 'actions/moveToWindow', onClick: openAction },
    { label: 'Rename Session' },
    { label: 'Close All Tabs' },
  ]
}

function buildBaseEditorTabContents(tabs = BASE_EDITOR_TABS) {
  const contents = {}
  for (const tab of tabs) {
    if (DEFAULT_EDITOR_TAB_CONTENTS[tab.id]) {
      contents[tab.id] = DEFAULT_EDITOR_TAB_CONTENTS[tab.id]
    }
  }
  return contents
}

function buildEditorTerminalTabContents(baseEditorTabs, editorTerminalTabs, onMoveToTerminal = null) {
  const contents = buildBaseEditorTabContents(baseEditorTabs)
  for (let i = 0; i < editorTerminalTabs.length; i++) {
    const tab = editorTerminalTabs[i]
    const moveBack = onMoveToTerminal ? () => onMoveToTerminal(i) : null
    contents[buildEditorTabForTerminal(tab).id] = {
      embeddedContent: <TerminalEditorContent tab={tab} onMoveToTerminal={moveBack} />,
      readOnly: true,
      showLineNumbers: false,
      showReaderMode: false,
    }
  }
  return contents
}

function buildDragEditorTabContents(allEditorTabs) {
  const contents = {}
  for (const tab of allEditorTabs) {
    if (tab.dragKind === 'toolwindow-hosted-in-editor' && tab.terminalTab) {
      contents[tab.id] = {
        embeddedContent: <TerminalEditorContent tab={tab.terminalTab} />,
        readOnly: true,
        showLineNumbers: false,
        showReaderMode: false,
      }
    } else if (DEFAULT_EDITOR_TAB_CONTENTS[tab.id]) {
      contents[tab.id] = DEFAULT_EDITOR_TAB_CONTENTS[tab.id]
    }
  }
  return contents
}

function buildEditorTabForTerminal(tab) {
  return {
    id: `ijpl-term-editor-${tab.id}`,
    label: tab.label,
    icon: 'toolwindows/terminal@20x20',
    closable: true,
  }
}

function buildHostedEditorTerminalTab(tab) {
  return {
    ...buildEditorTabForTerminal(tab),
    dragKind: 'toolwindow-hosted-in-editor',
    canMoveTo: ['origin-toolwindow'],
    originSurfaceId: DRAG_TERMINAL_SURFACE_ID,
    terminalSourceId: tab.id,
    terminalTab: tab,
  }
}

function buildTerminalTabFromHostedEditorTab(tab) {
  return buildDragEnabledTerminalTab(tab.terminalTab ?? {
    id: tab.terminalSourceId ?? tab.id.replace(/^ijpl-term-editor-/, ''),
    label: tab.label,
    closable: true,
    input: {
      path: '~/IdeaProjects/int-ui-design',
      branch: 'main',
    },
    blocks: [],
  })
}

function buildHostedEditorVcsTab(vcsTab) {
  return {
    id: `editor-vcs-${vcsTab.id}`,
    label: vcsTab.label,
    icon: 'toolwindows/vcs@20x20',
    closable: true,
    dragKind: 'toolwindow-hosted-in-editor',
    originSurfaceId: DRAG_VCS_SURFACE_ID,
    canMoveTo: ['origin-toolwindow'],
    vcsSourceId: vcsTab.id,
    vcsTab,
  }
}

function buildVcsTabFromHostedEditorTab(tab) {
  return tab.vcsTab ?? {
    id: tab.vcsSourceId ?? tab.id.replace(/^editor-vcs-/, ''),
    label: tab.label,
    closable: true,
    dragKind: 'toolwindow-tab',
    canMoveTo: ['editor'],
    originSurfaceId: DRAG_VCS_SURFACE_ID,
  }
}

// Renders nothing but fires onRestore() once on mount — used to add a default tab
// when a TERMINAL panel is opened while its tab list is empty.
function AutoRestoreTab({ onRestore }) {
  useEffect(() => { onRestore() }, [onRestore])
  return null
}

// Default placeholder tab kept in vcsBottomTabs when all real tabs are in the editor.
// The panel is closed while this tab exists; it is replaced by the real tab on return.
function createDefaultVcsTab() {
  return {
    ...INITIAL_VCS_TABS[0],
    id: `vcs-default-${Date.now()}`,
    isDefault: true,
  }
}

function VcsEditorContent() {
  return (
    <div className="ijpl164145-vcs-editor-host">
      <VCSLogContent />
    </div>
  )
}

function reorderTabs(tabs, fromIndex, toIndex) {
  if (fromIndex === toIndex) return tabs
  const nextTabs = [...tabs]
  const [movedTab] = nextTabs.splice(fromIndex, 1)
  nextTabs.splice(toIndex, 0, movedTab)
  return nextTabs
}

function getReorderedActiveIndex(activeIndex, fromIndex, toIndex) {
  if (activeIndex === fromIndex) return toIndex
  if (fromIndex < activeIndex && toIndex >= activeIndex) return activeIndex - 1
  if (fromIndex > activeIndex && toIndex <= activeIndex) return activeIndex + 1
  return activeIndex
}

function TerminalEditorContent({ tab, onMoveToTerminal = null }) {
  return (
    <div className="ijpl164145-editor-terminal-host">
      {onMoveToTerminal && (
        <div className="ijpl164145-editor-terminal-float-btn">
          <ToolbarIconButton icon="general/openInToolWindow" tooltip="Move back to Terminal" onClick={onMoveToTerminal} />
        </div>
      )}
      <TerminalWindow
        contentOnly
        width="100%"
        height="100%"
        tabs={[{ label: tab.label, closable: true }]}
        activeTab={0}
        blocks={tab.blocks}
        input={tab.input}
        actions={['more', 'minimize']}
        onActionClick={() => {}}
      />
    </div>
  )
}

function TerminalPanelWindow({
  width = 'auto',
  height,
  layoutMode = 'docked',
  terminalTabs,
  activeTerminalTab,
  onTerminalTabChange,
  onTerminalTabAdd,
  onTerminalTabClose,
  onTerminalTabReorder,
  onTerminalTabMove,
  terminalTabsReorderable = false,
  terminalSurfaceId = DRAG_TERMINAL_SURFACE_ID,
  terminalActions,
  terminalModeControl,
  terminalExtraMoreMenuItems,
  terminalHeaderContextMenuItems,
  terminalExtraHeaderContextMenuItems,
  focused,
  onFocus,
  onHideTerminalWindow,
  className,
}) {
  const toolbarTrailing = terminalModeControl || onHideTerminalWindow
    ? (
      <div className="ijpl164145-header-controls">
        {terminalModeControl}
        {onHideTerminalWindow && (
          <ToolbarIconButton
            icon="general/hide"
            tooltip="Hide Tool Window"
            onClick={onHideTerminalWindow}
          />
        )}
      </div>
    )
    : undefined

  return (
    <TerminalWindow
      width={width}
      height={height}
      layoutMode={layoutMode}
      tabs={terminalTabs.map(({ id, label, icon, count, closable, dragKind, canMoveTo, originSurfaceId, terminalSourceId, terminalTab }) => ({
        id,
        label,
        icon,
        count,
        closable,
        dragKind,
        canMoveTo,
        originSurfaceId,
        terminalSourceId,
        terminalTab,
      }))}
      activeTab={activeTerminalTab}
      onTabChange={onTerminalTabChange}
      onTabAdd={onTerminalTabAdd}
      onTabClose={onTerminalTabClose}
      onTabReorder={onTerminalTabReorder}
      onTabMove={onTerminalTabMove}
      reorderableTabs={terminalTabsReorderable}
      tabSurfaceId={terminalSurfaceId}
      tabSurfaceType="toolwindow"
      blocks={terminalTabs[activeTerminalTab]?.blocks ?? []}
      input={terminalTabs[activeTerminalTab]?.input}
      actions={terminalActions}
      toolbarTrailing={toolbarTrailing}
      extraMoreMenuItems={terminalExtraMoreMenuItems}
      headerContextMenuItems={terminalHeaderContextMenuItems}
      extraHeaderContextMenuItems={terminalExtraHeaderContextMenuItems}
      focused={focused}
      onFocus={onFocus}
      onActionClick={(action) => {
        if (action === 'minimize') {
          onHideTerminalWindow?.()
        }
      }}
      className={className}
    />
  )
}

const TerminalMainWindow = forwardRef(function TerminalMainWindow({
  editorTabs,
  activeEditorTab,
  onEditorTabChange,
  onEditorTabClose,
  onEditorTabReorder,
  onEditorTabMove,
  editorTabsReorderable = false,
  editorSurfaceId = DRAG_EDITOR_SURFACE_ID,
  editorTabContents,
  editorTabsTrailing,
  terminalTabs,
  activeTerminalTab,
  onTerminalTabChange,
  onTerminalTabAdd,
  onTerminalTabClose,
  onTerminalTabReorder,
  onTerminalTabMove,
  terminalTabsReorderable = false,
  terminalSurfaceId = DRAG_TERMINAL_SURFACE_ID,
  terminalHeight,
  terminalActions,
  terminalModeControl,
  terminalExtraMoreMenuItems,
  terminalHeaderContextMenuItems,
  terminalExtraHeaderContextMenuItems,
  onEditorTabsContextMenu,
  onBottomPanelHeightChange,
  wrapClassName = '',
  onHideTerminalWindow,
  showBottomTerminal = true,
  // 'bottom' | 'left' | 'right' — controls which panel the terminal is docked to
  terminalPanelPosition = 'bottom',
  // Optional override: (id, ctx) => element | null. Called before the default; null/undefined falls through.
  bottomPanelContentOverride,
}, ref) {
  const panelCtxRef = useRef(null)

  useImperativeHandle(ref, () => ({
    openVcsPanel: () => {
      const ctx = panelCtxRef.current
      if (!ctx) return
      ctx.setBottomStripeSelection?.('git')
      ctx.setShowBottomPanel?.(true)
    },
    closeVcsPanel: () => {
      panelCtxRef.current?.setShowBottomPanel?.(false)
    },
  }))

  const isLeft   = terminalPanelPosition === 'left'
  const isRight  = terminalPanelPosition === 'right'
  const isBottom = !isLeft && !isRight

  const hasTerminalTabs = terminalTabs.length > 0
  const showTerminalInBottom = isBottom && showBottomTerminal && hasTerminalTabs

  // Stripe items: move terminal icon to the correct stripe
  const leftStripeItems  = isLeft  ? LEFT_STRIPE_TERMINAL_IN_LEFT  : DEFAULT_LEFT_STRIPE_ITEMS
  const rightStripeItems = isRight ? RIGHT_STRIPE_WITH_TERMINAL     : DEFAULT_RIGHT_STRIPE_ITEMS

  // Open the appropriate panels on mount (keyed so MainWindow re-initialises on position change)
  const defaultOpenToolWindows = useMemo(() => {
    // For left mode: open terminal in the left-top panel right away (no bottom panel)
    if (isLeft)  return ['terminal', 'project']
    // For right mode: project opens left, terminal opens right
    if (isRight) return ['project', 'terminal']
    return showTerminalInBottom ? ['project', 'terminal'] : ['project']
  }, [isLeft, isRight, showTerminalInBottom])

  // Shared terminal panel renderer (used by both left and right callbacks)
  const terminalPanelProps = useMemo(() => ({
    width: 'auto',
    terminalTabs,
    activeTerminalTab,
    onTerminalTabChange,
    onTerminalTabAdd,
    onTerminalTabClose,
    onTerminalTabReorder,
    onTerminalTabMove,
    terminalTabsReorderable,
    terminalSurfaceId,
    terminalActions,
    terminalModeControl,
    terminalExtraMoreMenuItems,
    terminalHeaderContextMenuItems,
    terminalExtraHeaderContextMenuItems,
  }), [
    terminalTabs, activeTerminalTab, onTerminalTabChange, onTerminalTabAdd,
    onTerminalTabClose, onTerminalTabReorder, onTerminalTabMove, terminalTabsReorderable,
    terminalSurfaceId, terminalActions, terminalModeControl, terminalExtraMoreMenuItems,
    terminalHeaderContextMenuItems, terminalExtraHeaderContextMenuItems,
  ])

  const leftPanelContent = useCallback((id, ctx) => {
    if (isLeft && id === 'terminal') {
      return (
        <TerminalPanelWindow
          {...terminalPanelProps}
          height="100%"
          focused={ctx.focusedPanel === 'left'}
          onFocus={() => ctx.setFocusedPanel('left')}
          onHideTerminalWindow={() => ctx.setShowLeftPanel(false)}
          className="main-window-tool-window main-window-tool-window-left"
        />
      )
    }
    return defaultLeftPanelContent(id, ctx)
  }, [isLeft, terminalPanelProps])

  const rightPanelContent = useCallback((id, ctx) => {
    if (isRight && id === 'terminal') {
      return (
        <TerminalPanelWindow
          {...terminalPanelProps}
          height="100%"
          focused={ctx.focusedPanel === 'right'}
          onFocus={() => ctx.setFocusedPanel('right')}
          onHideTerminalWindow={() => ctx.setShowRightPanel(false)}
          className="main-window-tool-window main-window-tool-window-right"
        />
      )
    }
    return defaultRightPanelContent(id, ctx)
  }, [isRight, terminalPanelProps])

  const bottomPanelContent = useCallback(
    (id, ctx) => {
      panelCtxRef.current = ctx
      if (bottomPanelContentOverride) {
        const overridden = bottomPanelContentOverride(id, ctx)
        if (overridden != null) return overridden
      }

      if (id !== 'terminal') {
        return defaultBottomPanelContent(id, ctx)
      }

      if (!isBottom || !showBottomTerminal) {
        return null
      }

      if (terminalTabs.length === 0) {
        return <AutoRestoreTab onRestore={onTerminalTabAdd} />
      }

      return (
        <TerminalPanelWindow
          width="auto"
          height={terminalHeight}
          terminalTabs={terminalTabs}
          activeTerminalTab={activeTerminalTab}
          onTerminalTabChange={onTerminalTabChange}
          onTerminalTabAdd={onTerminalTabAdd}
          onTerminalTabClose={onTerminalTabClose}
          onTerminalTabReorder={onTerminalTabReorder}
          onTerminalTabMove={onTerminalTabMove}
          terminalTabsReorderable={terminalTabsReorderable}
          terminalSurfaceId={terminalSurfaceId}
          terminalActions={terminalActions}
          terminalModeControl={terminalModeControl}
          terminalExtraMoreMenuItems={terminalExtraMoreMenuItems}
          terminalHeaderContextMenuItems={terminalHeaderContextMenuItems}
          terminalExtraHeaderContextMenuItems={terminalExtraHeaderContextMenuItems}
          focused={ctx.focusedPanel === 'bottom'}
          onFocus={() => ctx.setFocusedPanel('bottom')}
          onHideTerminalWindow={() => {
            onHideTerminalWindow?.()
            ctx.setShowBottomPanel(false)
          }}
          className="main-window-tool-window main-window-tool-window-bottom"
        />
      )
    },
    [
      isBottom,
      activeTerminalTab,
      onTerminalTabMove,
      onTerminalTabReorder,
      onTerminalTabAdd,
      onTerminalTabChange,
      onTerminalTabClose,
      terminalActions,
      terminalHeaderContextMenuItems,
      terminalExtraHeaderContextMenuItems,
      terminalExtraMoreMenuItems,
      terminalHeight,
      terminalModeControl,
      terminalSurfaceId,
      terminalTabsReorderable,
      terminalTabs,
      onHideTerminalWindow,
      showBottomTerminal,
      bottomPanelContentOverride,
    ]
  )

  return (
    <div
      className={`ijpl164145-main-window-wrap ${wrapClassName}`.trim()}
      onContextMenu={onEditorTabsContextMenu}
    >
      <MainWindow
        key={`${terminalPanelPosition}${showTerminalInBottom ? '-open' : ''}`}
        height="100%"
        leftStripeItems={leftStripeItems}
        rightStripeItems={rightStripeItems}
        defaultOpenToolWindows={defaultOpenToolWindows}
        showBottomPanel={isLeft || isRight ? false : undefined}
        editorTabs={editorTabs}
        activeEditorTab={activeEditorTab}
        onEditorTabChange={onEditorTabChange}
        onEditorTabClose={onEditorTabClose}
        onEditorTabReorder={onEditorTabReorder}
        onEditorTabMove={onEditorTabMove}
        editorTabsReorderable={editorTabsReorderable}
        editorSurfaceId={editorSurfaceId}
        editorTabContents={editorTabContents}
        editorTabsTrailing={editorTabsTrailing}
        leftPanelContent={leftPanelContent}
        rightPanelContent={rightPanelContent}
        bottomPanelContent={bottomPanelContent}
        onBottomPanelHeightChange={onBottomPanelHeightChange}
      />
    </div>
  )
})

function useTerminalEditorTabsState() {
  const [terminalTabs, setTerminalTabs] = useState(INITIAL_TERMINAL_TABS)
  const [activeTerminalTab, setActiveTerminalTab] = useState(0)
  const [baseEditorTabs, setBaseEditorTabs] = useState(BASE_EDITOR_TABS)
  const [editorTerminalTabs, setEditorTerminalTabs] = useState([])
  const [activeEditorTab, setActiveEditorTab] = useState(0)
  const [nextTabId, setNextTabId] = useState(4)
  const baseEditorTabCount = baseEditorTabs.length

  const moveTerminalTabToEditor = useCallback((terminalIndex) => {
    setTerminalTabs((prev) => {
      const current = prev[terminalIndex]
      if (!current) return prev

      setEditorTerminalTabs((existing) => {
        const alreadyOpenIndex = existing.findIndex((tab) => tab.id === current.id)
        if (alreadyOpenIndex >= 0) {
          setActiveEditorTab(baseEditorTabCount + alreadyOpenIndex)
          return existing
        }

        const next = [...existing, current]
        setActiveEditorTab(baseEditorTabCount + next.length - 1)
        return next
      })

      const next = prev.filter((_, index) => index !== terminalIndex)
      setActiveTerminalTab((currentIndex) => {
        if (next.length === 0) return 0
        if (currentIndex === terminalIndex) return Math.min(terminalIndex, next.length - 1)
        if (currentIndex > terminalIndex) return currentIndex - 1
        return Math.min(currentIndex, next.length - 1)
      })
      return next
    })
  }, [baseEditorTabCount])

  const openActiveTerminalTab = useCallback(() => {
    moveTerminalTabToEditor(activeTerminalTab)
  }, [activeTerminalTab, moveTerminalTabToEditor])

  const handleTerminalTabAdd = useCallback(() => {
    setTerminalTabs((prev) => {
      const next = [...prev, buildNewTerminalTab(nextTabId)]
      setActiveTerminalTab(next.length - 1)
      return next
    })
    setNextTabId((value) => value + 1)
  }, [nextTabId])

  const handleTerminalTabClose = useCallback((index) => {
    setTerminalTabs((prev) => {
      const next = prev.filter((_, tabIndex) => tabIndex !== index)
      setActiveTerminalTab((current) => {
        if (next.length === 0) return 0
        if (current === index) return Math.max(0, index - 1)
        if (current > index) return current - 1
        return Math.min(current, next.length - 1)
      })
      return next
    })
  }, [])

  const editorTabs = useMemo(
    () => [...baseEditorTabs, ...editorTerminalTabs.map(buildEditorTabForTerminal)],
    [baseEditorTabs, editorTerminalTabs]
  )

  const editorTabContents = useMemo(() => {
    const contents = buildBaseEditorTabContents(baseEditorTabs)
    for (const tab of editorTerminalTabs) {
      contents[buildEditorTabForTerminal(tab).id] = {
        embeddedContent: <TerminalEditorContent tab={tab} />,
        readOnly: true,
        showLineNumbers: false,
        showReaderMode: false,
      }
    }
    return contents
  }, [baseEditorTabs, editorTerminalTabs])

  const handleEditorTabClose = useCallback((index) => {
    if (index < baseEditorTabCount) {
      setBaseEditorTabs((prev) => {
        const next = prev.filter((_, tabIndex) => tabIndex !== index)
        setActiveEditorTab((current) => {
          if (next.length === 0 && editorTerminalTabs.length === 0) return 0
          if (current === index) return Math.max(0, index - 1)
          if (current > index) return current - 1
          return Math.min(current, next.length + editorTerminalTabs.length - 1)
        })
        return next
      })
      return
    }

    const terminalTabIndex = index - baseEditorTabCount
    setEditorTerminalTabs((prev) => {
      const removed = prev[terminalTabIndex]
      if (!removed) return prev

      const next = prev.filter((_, tabIndex) => tabIndex !== terminalTabIndex)
      setActiveEditorTab((current) => {
        if (current === index) return Math.max(0, index - 1)
        if (current > index) return current - 1
        return Math.min(current, baseEditorTabCount + next.length - 1)
      })
      return next
    })
  }, [baseEditorTabCount, editorTerminalTabs.length])

  const restoreEditorTerminalTab = useCallback((editorIndex) => {
    setEditorTerminalTabs((prev) => {
      const restored = prev[editorIndex]
      if (!restored) return prev

      setTerminalTabs((tabs) => {
        const existingIndex = tabs.findIndex((tab) => tab.id === restored.id)
        if (existingIndex >= 0) {
          setActiveTerminalTab(existingIndex)
          return tabs
        }

        const nextTabs = [...tabs, restored]
        setActiveTerminalTab(nextTabs.length - 1)
        return nextTabs
      })

      const next = prev.filter((_, tabIndex) => tabIndex !== editorIndex)
      setActiveEditorTab((current) => {
        const absoluteIndex = baseEditorTabCount + editorIndex
        if (current === absoluteIndex) return Math.max(0, absoluteIndex - 1)
        if (current > absoluteIndex) return current - 1
        return Math.min(current, baseEditorTabCount + next.length - 1)
      })
      return next
    })
  }, [baseEditorTabCount])

  return {
    baseEditorTabs,
    baseEditorTabCount,
    terminalTabs,
    activeTerminalTab,
    editorTerminalTabs,
    activeEditorTab,
    setActiveEditorTab,
    setActiveTerminalTab,
    editorTabs,
    editorTabContents,
    handleTerminalTabAdd,
    handleTerminalTabClose,
    handleEditorTabClose,
    moveTerminalTabToEditor,
    openActiveTerminalTab,
    restoreEditorTerminalTab,
  }
}

function useDragToEditorPrototypeState() {
  const [terminalTabs, setTerminalTabs] = useState(INITIAL_TERMINAL_TABS.map(buildDragEnabledTerminalTab))
  const [activeTerminalTab, setActiveTerminalTab] = useState(0)
  const [editorTabs, setEditorTabs] = useState(BASE_EDITOR_TABS)
  const [activeEditorTab, setActiveEditorTab] = useState(0)
  const [nextTabId, setNextTabId] = useState(4)

  const editorTabContents = useMemo(() => {
    const contents = buildBaseEditorTabContents(editorTabs)

    for (const tab of editorTabs) {
      if (tab.dragKind === 'toolwindow-hosted-in-editor' && tab.terminalTab) {
        contents[tab.id] = {
          embeddedContent: <TerminalEditorContent tab={tab.terminalTab} />,
          readOnly: true,
          showLineNumbers: false,
          showReaderMode: false,
        }
      }
    }

    return contents
  }, [editorTabs])

  const handleEditorTabClose = useCallback((index) => {
    setEditorTabs((prev) => {
      const next = prev.filter((_, tabIndex) => tabIndex !== index)
      setActiveEditorTab((current) => {
        if (next.length === 0) return 0
        if (current === index) return Math.max(0, Math.min(index - 1, next.length - 1))
        if (current > index) return current - 1
        return Math.min(current, next.length - 1)
      })
      return next
    })
  }, [])

  const handleEditorTabReorder = useCallback(({ fromIndex, toIndex }) => {
    setEditorTabs((prev) => reorderTabs(prev, fromIndex, toIndex))
    setActiveEditorTab((current) => getReorderedActiveIndex(current, fromIndex, toIndex))
  }, [])

  const handleTerminalTabReorder = useCallback(({ fromIndex, toIndex }) => {
    setTerminalTabs((prev) => reorderTabs(prev, fromIndex, toIndex))
    setActiveTerminalTab((current) => getReorderedActiveIndex(current, fromIndex, toIndex))
  }, [])

  const handleTerminalTabAdd = useCallback(() => {
    setTerminalTabs((prev) => {
      const next = [...prev, buildDragEnabledTerminalTab(buildNewTerminalTab(nextTabId))]
      setActiveTerminalTab(next.length - 1)
      return next
    })
    setNextTabId((value) => value + 1)
  }, [nextTabId])

  const handleTerminalTabClose = useCallback((index) => {
    setTerminalTabs((prev) => {
      const next = prev.filter((_, tabIndex) => tabIndex !== index)
      setActiveTerminalTab((current) => {
        if (next.length === 0) return 0
        if (current === index) return Math.max(0, Math.min(index - 1, next.length - 1))
        if (current > index) return current - 1
        return Math.min(current, next.length - 1)
      })
      return next
    })
  }, [])

  const handleEditorTabMove = useCallback(({ tab, fromSurfaceId, fromIndex, toIndex }) => {
    if (fromSurfaceId !== DRAG_TERMINAL_SURFACE_ID) return

    setTerminalTabs((prev) => {
      const next = prev.filter((_, index) => index !== fromIndex)
      setActiveTerminalTab((current) => {
        if (next.length === 0) return 0
        if (current === fromIndex) return Math.min(fromIndex, next.length - 1)
        if (current > fromIndex) return current - 1
        return Math.min(current, next.length - 1)
      })
      return next
    })

    setEditorTabs((prev) => {
      const next = [...prev]
      next.splice(toIndex, 0, buildHostedEditorTerminalTab(tab))
      return next
    })
    setActiveEditorTab(toIndex)
  }, [])

  const handleTerminalTabMove = useCallback(({ tab, fromSurfaceId, fromIndex, toIndex }) => {
    if (fromSurfaceId !== DRAG_EDITOR_SURFACE_ID) return

    setEditorTabs((prev) => {
      const next = prev.filter((_, index) => index !== fromIndex)
      setActiveEditorTab((current) => {
        if (next.length === 0) return 0
        if (current === fromIndex) return Math.max(0, Math.min(fromIndex - 1, next.length - 1))
        if (current > fromIndex) return current - 1
        return Math.min(current, next.length - 1)
      })
      return next
    })

    setTerminalTabs((prev) => {
      const next = [...prev]
      next.splice(toIndex, 0, buildTerminalTabFromHostedEditorTab(tab))
      return next
    })
    setActiveTerminalTab(toIndex)
  }, [])

  return {
    terminalTabs,
    activeTerminalTab,
    setActiveTerminalTab,
    editorTabs,
    activeEditorTab,
    setActiveEditorTab,
    editorTabContents,
    handleTerminalTabAdd,
    handleTerminalTabClose,
    handleTerminalTabReorder,
    handleTerminalTabMove,
    handleEditorTabClose,
    handleEditorTabReorder,
    handleEditorTabMove,
  }
}

function useUnifiedPrototypeState() {
  const [terminalTabs, setTerminalTabs] = useState(INITIAL_TERMINAL_TABS.map(buildDragEnabledTerminalTab))
  const [activeTerminalTab, setActiveTerminalTab] = useState(0)
  const [editorTabs, setEditorTabs] = useState(BASE_EDITOR_TABS)
  const [activeEditorTab, setActiveEditorTab] = useState(0)
  const [nextTabId, setNextTabId] = useState(4)

  const editorTabContents = useMemo(() => buildDragEditorTabContents(editorTabs), [editorTabs])

  const handleEditorTabClose = useCallback((index) => {
    setEditorTabs((prev) => {
      const next = prev.filter((_, tabIndex) => tabIndex !== index)
      setActiveEditorTab((current) => {
        if (next.length === 0) return 0
        if (current === index) return Math.max(0, Math.min(index - 1, next.length - 1))
        if (current > index) return current - 1
        return Math.min(current, next.length - 1)
      })
      return next
    })
  }, [])

  const handleEditorTabReorder = useCallback(({ fromIndex, toIndex }) => {
    setEditorTabs((prev) => reorderTabs(prev, fromIndex, toIndex))
    setActiveEditorTab((current) => getReorderedActiveIndex(current, fromIndex, toIndex))
  }, [])

  const handleTerminalTabReorder = useCallback(({ fromIndex, toIndex }) => {
    setTerminalTabs((prev) => reorderTabs(prev, fromIndex, toIndex))
    setActiveTerminalTab((current) => getReorderedActiveIndex(current, fromIndex, toIndex))
  }, [])

  const handleTerminalTabAdd = useCallback(() => {
    setTerminalTabs((prev) => {
      const next = [...prev, buildDragEnabledTerminalTab(buildNewTerminalTab(nextTabId))]
      setActiveTerminalTab(next.length - 1)
      return next
    })
    setNextTabId((value) => value + 1)
  }, [nextTabId])

  const handleTerminalTabClose = useCallback((index) => {
    setTerminalTabs((prev) => {
      const next = prev.filter((_, tabIndex) => tabIndex !== index)
      setActiveTerminalTab((current) => {
        if (next.length === 0) return 0
        if (current === index) return Math.max(0, Math.min(index - 1, next.length - 1))
        if (current > index) return current - 1
        return Math.min(current, next.length - 1)
      })
      return next
    })
  }, [])

  const handleEditorTabMove = useCallback(({ tab, fromSurfaceId, fromIndex, toIndex }) => {
    if (fromSurfaceId !== DRAG_TERMINAL_SURFACE_ID) return

    setTerminalTabs((prev) => {
      const next = prev.filter((_, index) => index !== fromIndex)
      setActiveTerminalTab((current) => {
        if (next.length === 0) return 0
        if (current === fromIndex) return Math.min(fromIndex, next.length - 1)
        if (current > fromIndex) return current - 1
        return Math.min(current, next.length - 1)
      })
      return next
    })

    setEditorTabs((prev) => {
      const next = [...prev]
      next.splice(toIndex, 0, buildHostedEditorTerminalTab(tab))
      return next
    })
    setActiveEditorTab(toIndex)
  }, [])

  const handleTerminalTabMove = useCallback(({ tab, fromSurfaceId, fromIndex, toIndex }) => {
    if (fromSurfaceId !== DRAG_EDITOR_SURFACE_ID) return

    setEditorTabs((prev) => {
      const next = prev.filter((_, index) => index !== fromIndex)
      setActiveEditorTab((current) => {
        if (next.length === 0) return 0
        if (current === fromIndex) return Math.max(0, Math.min(fromIndex - 1, next.length - 1))
        if (current > fromIndex) return current - 1
        return Math.min(current, next.length - 1)
      })
      return next
    })

    setTerminalTabs((prev) => {
      const next = [...prev]
      next.splice(toIndex, 0, buildTerminalTabFromHostedEditorTab(tab))
      return next
    })
    setActiveTerminalTab(toIndex)
  }, [])

  const moveTerminalTabToEditor = useCallback((tabIndex) => {
    const tab = terminalTabs[tabIndex]
    if (!tab) return

    setTerminalTabs((prevTerminal) => {
      const nextTerminal = prevTerminal.filter((_, i) => i !== tabIndex)
      setActiveTerminalTab((current) => {
        if (nextTerminal.length === 0) return 0
        if (current === tabIndex) return Math.min(tabIndex, nextTerminal.length - 1)
        if (current > tabIndex) return current - 1
        return current
      })
      return nextTerminal
    })

    setEditorTabs((prevEditor) => {
      const next = [...prevEditor, buildHostedEditorTerminalTab(tab)]
      setActiveEditorTab(next.length - 1)
      return next
    })
  }, [terminalTabs])

  const moveEditorTabToTerminal = useCallback((editorIndex) => {
    const tab = editorTabs[editorIndex]
    if (!tab || tab.dragKind !== 'toolwindow-hosted-in-editor') return

    setEditorTabs((prevEditor) => {
      const nextEditor = prevEditor.filter((_, i) => i !== editorIndex)
      setActiveEditorTab((current) => {
        if (nextEditor.length === 0) return 0
        if (current === editorIndex) return Math.max(0, Math.min(editorIndex - 1, nextEditor.length - 1))
        if (current > editorIndex) return current - 1
        return current
      })
      return nextEditor
    })

    setTerminalTabs((prevTerminal) => {
      const next = [...prevTerminal, buildTerminalTabFromHostedEditorTab(tab)]
      setActiveTerminalTab(next.length - 1)
      return next
    })
  }, [editorTabs])

  return {
    terminalTabs,
    activeTerminalTab,
    setActiveTerminalTab,
    editorTabs,
    activeEditorTab,
    setActiveEditorTab,
    editorTabContents,
    handleTerminalTabAdd,
    handleTerminalTabClose,
    handleTerminalTabReorder,
    handleTerminalTabMove,
    handleEditorTabClose,
    handleEditorTabReorder,
    handleEditorTabMove,
    moveTerminalTabToEditor,
    moveEditorTabToTerminal,
  }
}

function OpenInEditorPrototypePage() {
  const {
    baseEditorTabs,
    baseEditorTabCount,
    terminalTabs,
    activeTerminalTab,
    editorTerminalTabs,
    activeEditorTab,
    setActiveEditorTab,
    setActiveTerminalTab,
    editorTabs,
    handleTerminalTabAdd,
    handleTerminalTabClose,
    handleEditorTabClose,
    openActiveTerminalTab,
    restoreEditorTerminalTab,
  } = useTerminalEditorTabsState()
  const editorTabContents = useMemo(
    () => buildEditorTerminalTabContents(baseEditorTabs, editorTerminalTabs),
    [baseEditorTabs, editorTerminalTabs]
  )
  const [editorTabContextMenu, setEditorTabContextMenu] = useState(null)

  const openInEditorControl = useMemo(
    () => (
      <ToolbarIconButton
        icon="actions/moveToWindow"
        tooltip="Open as Editor Tab"
        onClick={openActiveTerminalTab}
      />
    ),
    [openActiveTerminalTab]
  )

  const openInEditorMenuItems = useMemo(
    () => [{ label: 'Open as Editor Tab', icon: 'actions/moveToWindow', onClick: openActiveTerminalTab }],
    [openActiveTerminalTab]
  )

  const handleEditorTabsContextMenu = useCallback((event) => {
    const tabButton = event.target.closest('button.tab')
    if (!tabButton) return

    const tabsHost = event.currentTarget.querySelector('.main-window-editor-tabs')
    if (!tabsHost || !tabsHost.contains(tabButton)) return

    const buttons = Array.from(tabsHost.querySelectorAll('button.tab'))
    const clickedIndex = buttons.indexOf(tabButton)
    if (clickedIndex < baseEditorTabCount) return

    const terminalIndex = clickedIndex - baseEditorTabCount
    const terminalTab = editorTerminalTabs[terminalIndex]
    if (!terminalTab) return

    event.preventDefault()
    setActiveEditorTab(clickedIndex)
    setEditorTabContextMenu({
      x: event.clientX,
      y: event.clientY,
      editorIndex: terminalIndex,
      label: terminalTab.label,
    })
  }, [baseEditorTabCount, editorTerminalTabs, setActiveEditorTab])

  return (
    <>
      <h2 className="section-heading">Open as Editor Tab</h2>
      <p className="section-description">
        Right-click a terminal tab and choose `Open as Editor Tab`. To return it, right-click that terminal tab in the editor and choose `Return to Terminal Tool Window`.
      </p>
      <TerminalMainWindow
        editorTabs={editorTabs}
        activeEditorTab={activeEditorTab}
        onEditorTabChange={setActiveEditorTab}
        onEditorTabClose={handleEditorTabClose}
        editorTabContents={editorTabContents}
        terminalTabs={terminalTabs}
        activeTerminalTab={activeTerminalTab}
        onTerminalTabChange={setActiveTerminalTab}
        onTerminalTabAdd={handleTerminalTabAdd}
        onTerminalTabClose={handleTerminalTabClose}
        terminalHeight={200}
        terminalActions={['more']}
        terminalModeControl={openInEditorControl}
        terminalExtraMoreMenuItems={openInEditorMenuItems}
        terminalHeaderContextMenuItems={buildTerminalTabContextMenu(openActiveTerminalTab)}
        terminalExtraHeaderContextMenuItems={[]}
        onEditorTabsContextMenu={handleEditorTabsContextMenu}
      />
      {editorTabContextMenu && (
        <>
          <div className="ijpl164145-context-overlay" onClick={() => setEditorTabContextMenu(null)} />
          <div
            className="ijpl164145-editor-tab-popup"
            style={{ left: editorTabContextMenu.x, top: editorTabContextMenu.y }}
          >
            <Popup visible>
              <PopupCell
                icon="general/openInToolWindow"
                onClick={() => {
                  restoreEditorTerminalTab(editorTabContextMenu.editorIndex)
                  setEditorTabContextMenu(null)
                }}
              >
                Return to Terminal Tool Window
              </PopupCell>
            </Popup>
          </div>
        </>
      )}
    </>
  )
}

function DragToEditorPrototypePage() {
  const {
    terminalTabs,
    activeTerminalTab,
    activeEditorTab,
    setActiveEditorTab,
    setActiveTerminalTab,
    editorTabs,
    handleTerminalTabAdd,
    handleTerminalTabClose,
    handleTerminalTabReorder,
    handleTerminalTabMove,
    handleEditorTabClose,
    handleEditorTabReorder,
    handleEditorTabMove,
  } = useDragToEditorPrototypeState()
  const editorTabContents = useMemo(
    () => buildDragEditorTabContents(editorTabs),
    [editorTabs]
  )

  return (
    <>
      <h2 className="section-heading">Drag to Editor</h2>
      <p className="section-description">
        Drag a terminal tab onto the editor tab strip to move it into the editor. Drag that tab back onto the Terminal tab strip to return it to the tool window.
      </p>
      <TerminalMainWindow
        editorTabs={editorTabs}
        activeEditorTab={activeEditorTab}
        onEditorTabChange={setActiveEditorTab}
        onEditorTabClose={handleEditorTabClose}
        onEditorTabReorder={handleEditorTabReorder}
        onEditorTabMove={handleEditorTabMove}
        editorTabsReorderable
        editorSurfaceId={DRAG_EDITOR_SURFACE_ID}
        editorTabContents={editorTabContents}
        terminalTabs={terminalTabs}
        activeTerminalTab={activeTerminalTab}
        onTerminalTabChange={setActiveTerminalTab}
        onTerminalTabAdd={handleTerminalTabAdd}
        onTerminalTabClose={handleTerminalTabClose}
        onTerminalTabReorder={handleTerminalTabReorder}
        onTerminalTabMove={handleTerminalTabMove}
        terminalTabsReorderable
        terminalSurfaceId={DRAG_TERMINAL_SURFACE_ID}
        terminalHeight={200}
        terminalActions={['more']}
        terminalModeControl={null}
        terminalExtraMoreMenuItems={[]}
        terminalExtraHeaderContextMenuItems={[]}
      />
    </>
  )
}

// Returns true if point (x, y) is inside a DOMRect
function inRect(rect, x, y) {
  return !!rect && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
}

function UnifiedPrototypePage() {
  const {
    terminalTabs,
    activeTerminalTab,
    setActiveTerminalTab,
    editorTabs,
    activeEditorTab,
    setActiveEditorTab,
    editorTabContents,
    handleTerminalTabAdd,
    handleTerminalTabClose,
    handleTerminalTabReorder,
    handleTerminalTabMove,
    handleEditorTabClose,
    handleEditorTabReorder,
    handleEditorTabMove,
    moveTerminalTabToEditor,
    moveEditorTabToTerminal,
  } = useUnifiedPrototypeState()

  const [isDraggingTerminalTab, setIsDraggingTerminalTab] = useState(false)
  const [isDraggingEditorTerminalTab, setIsDraggingEditorTerminalTab] = useState(false)
  // Highlight zones — only true when the cursor is actually over the target area
  const [isHoveringEditorZone, setIsHoveringEditorZone] = useState(false)
  const [isHoveringTerminalZone, setIsHoveringTerminalZone] = useState(false)
  const outerWrapRef = useRef(null)
  const [editorTabContextMenu, setEditorTabContextMenu] = useState(null)

  // Cached layout rects (measured once at drag start, used during dragover/drop)
  const draggedTerminalIndexRef = useRef(null)
  const draggedEditorTerminalIndexRef = useRef(null)
  const editorAreaRectRef = useRef(null)
  const editorTabStripRectRef = useRef(null)
  const terminalPanelRectRef = useRef(null)
  // Deferred tab-move operation: set on drop, executed on dragend AFTER the library
  // has called clearTabDrag(). This prevents the TabBar from rendering with a stale
  // activeDrag.sourceIndex that is out-of-bounds in the updated tabs array.
  const pendingDragDropRef = useRef(null)

  const handleDragStart = useCallback((event) => {
    const wrap = outerWrapRef.current
    if (!wrap) return
    const tabButton = event.target.closest('button.tab')
    if (!tabButton) return

    // Cache layout rects once so we don't query the DOM on every dragover
    editorAreaRectRef.current = wrap.querySelector('.main-window-editor-area')?.getBoundingClientRect() ?? null
    editorTabStripRectRef.current = wrap.querySelector('.main-window-editor-tabs')?.getBoundingClientRect() ?? null
    terminalPanelRectRef.current = wrap.querySelector('.main-window-bottom-panel-wrap')?.getBoundingClientRect() ?? null

    const bottomPanel = wrap.querySelector('.main-window-bottom-panel-wrap')
    if (bottomPanel && bottomPanel.contains(tabButton)) {
      const buttons = Array.from(bottomPanel.querySelectorAll('button.tab'))
      const idx = buttons.indexOf(tabButton)
      if (idx >= 0) {
        draggedTerminalIndexRef.current = idx
        setIsDraggingTerminalTab(true)
      }
      return
    }

    const editorTabsHost = wrap.querySelector('.main-window-editor-tabs')
    if (editorTabsHost && editorTabsHost.contains(tabButton)) {
      const buttons = Array.from(editorTabsHost.querySelectorAll('button.tab'))
      const idx = buttons.indexOf(tabButton)
      if (idx >= 0 && editorTabs[idx]?.dragKind === 'toolwindow-hosted-in-editor') {
        draggedEditorTerminalIndexRef.current = idx
        setIsDraggingEditorTerminalTab(true)
      }
    }
  }, [editorTabs])

  const clearDragState = useCallback(() => {
    setIsDraggingTerminalTab(false)
    setIsDraggingEditorTerminalTab(false)
    setIsHoveringEditorZone(false)
    setIsHoveringTerminalZone(false)
    draggedTerminalIndexRef.current = null
    draggedEditorTerminalIndexRef.current = null
    editorAreaRectRef.current = null
    editorTabStripRectRef.current = null
    terminalPanelRectRef.current = null
  }, [])

  useEffect(() => {
    function onDragEnd() {
      clearDragState()
      // Library's handleTabDragEnd → clearTabDrag() fires on the same dragend event,
      // at the React root (before window). By the time we reach here, activeDrag is
      // already null, so the pending state mutation is safe to apply.
      const op = pendingDragDropRef.current
      pendingDragDropRef.current = null
      op?.()
    }
    window.addEventListener('dragend', onDragEnd)
    return () => window.removeEventListener('dragend', onDragEnd)
  }, [clearDragState])

  // Accept dragover in the broad zones and drive the hover-highlight state.
  // For terminal→editor: accept the content area but NOT the tab strip
  //   (the library handles tab-strip drops and inserts at the exact position).
  // For editor→terminal back-drag: accept the entire terminal panel
  //   (the library doesn't support back-drag, so we own it entirely).
  const handleWrapDragOver = useCallback((event) => {
    const x = event.clientX
    const y = event.clientY

    if (isDraggingTerminalTab) {
      const inEditor = inRect(editorAreaRectRef.current, x, y)
      const inStrip = inRect(editorTabStripRectRef.current, x, y)
      const over = inEditor && !inStrip
      setIsHoveringEditorZone(over)
      if (over) {
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
      }
    }

    if (isDraggingEditorTerminalTab) {
      const over = inRect(terminalPanelRectRef.current, x, y)
      setIsHoveringTerminalZone(over)
      if (over) {
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
      }
    }
  }, [isDraggingTerminalTab, isDraggingEditorTerminalTab])

  // Clear highlights when the cursor leaves the wrapper entirely
  const handleWrapDragLeave = useCallback((event) => {
    const wrap = outerWrapRef.current
    if (!wrap || (event.relatedTarget && wrap.contains(event.relatedTarget))) return
    setIsHoveringEditorZone(false)
    setIsHoveringTerminalZone(false)
  }, [])

  // Record a confirmed drop in pendingDragDropRef; the actual state mutation is
  // deferred to the dragend listener so the library's clearTabDrag() runs first.
  // This prevents TabBar from splicing at an out-of-bounds sourceIndex.
  const handleWrapDrop = useCallback((event) => {
    const x = event.clientX
    const y = event.clientY

    if (isDraggingTerminalTab) {
      const inEditor = inRect(editorAreaRectRef.current, x, y)
      const inStrip = inRect(editorTabStripRectRef.current, x, y)
      if (inEditor && !inStrip) {
        event.preventDefault()
        const idx = draggedTerminalIndexRef.current
        if (idx != null) pendingDragDropRef.current = () => moveTerminalTabToEditor(idx)
      }
    }

    if (isDraggingEditorTerminalTab) {
      if (inRect(terminalPanelRectRef.current, x, y)) {
        event.preventDefault()
        const idx = draggedEditorTerminalIndexRef.current
        if (idx != null) pendingDragDropRef.current = () => moveEditorTabToTerminal(idx)
      }
    }
  }, [isDraggingTerminalTab, isDraggingEditorTerminalTab, moveTerminalTabToEditor, moveEditorTabToTerminal])

  const moveActiveTerminalTabToEditor = useCallback(() => {
    moveTerminalTabToEditor(activeTerminalTab)
  }, [moveTerminalTabToEditor, activeTerminalTab])

  useEffect(() => {
    function onKeyDown(e) {
      if (e.ctrlKey && e.altKey && e.key === 'ArrowUp') {
        e.preventDefault()
        moveActiveTerminalTabToEditor()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [moveActiveTerminalTabToEditor])

  const handleEditorTabsContextMenu = useCallback((event) => {
    const tabButton = event.target.closest('button.tab')
    if (!tabButton) return

    const tabsHost = event.currentTarget.querySelector('.main-window-editor-tabs')
    if (!tabsHost || !tabsHost.contains(tabButton)) return

    const buttons = Array.from(tabsHost.querySelectorAll('button.tab'))
    const clickedIndex = buttons.indexOf(tabButton)
    const clickedTab = editorTabs[clickedIndex]
    if (!clickedTab || clickedTab.dragKind !== 'toolwindow-hosted-in-editor') return

    event.preventDefault()
    setActiveEditorTab(clickedIndex)
    setEditorTabContextMenu({
      x: event.clientX,
      y: event.clientY,
      editorIndex: clickedIndex,
    })
  }, [editorTabs, setActiveEditorTab])

  const terminalContextMenuItems = useMemo(() => [
    {
      label: 'Open as Editor Tab',
      shortcut: '⌃⌥↑',
      icon: 'actions/moveToWindow',
      onClick: moveActiveTerminalTabToEditor,
    },
    { label: 'Rename Session' },
    { label: 'Close All Tabs' },
  ], [moveActiveTerminalTabToEditor])

  const wrapClassName = [
    isHoveringEditorZone ? 'ijpl164145-main-window-wrap--drag-active' : '',
    isHoveringTerminalZone ? 'ijpl164145-main-window-wrap--editor-drag-active' : '',
  ].filter(Boolean).join(' ')

  return (
    <>
      <h2 className="section-heading">V2: Unified</h2>
      <p className="section-description">
        Drag a terminal tab onto the editor tab strip, right-click and choose "Open as Editor Tab", or press <strong>⌃⌥↑</strong>. Drag the editor tab back to the terminal strip or right-click it to return.
      </p>
      <div
        ref={outerWrapRef}
        className="ijpl164145-unified-outer"
        onDragStartCapture={handleDragStart}
        onDragOver={handleWrapDragOver}
        onDragLeave={handleWrapDragLeave}
        onDrop={handleWrapDrop}
      >
        <TerminalMainWindow
          editorTabs={editorTabs}
          activeEditorTab={activeEditorTab}
          onEditorTabChange={setActiveEditorTab}
          onEditorTabClose={handleEditorTabClose}
          onEditorTabReorder={handleEditorTabReorder}
          onEditorTabMove={handleEditorTabMove}
          editorTabsReorderable
          editorSurfaceId={DRAG_EDITOR_SURFACE_ID}
          editorTabContents={editorTabContents}
          terminalTabs={terminalTabs}
          activeTerminalTab={activeTerminalTab}
          onTerminalTabChange={setActiveTerminalTab}
          onTerminalTabAdd={handleTerminalTabAdd}
          onTerminalTabClose={handleTerminalTabClose}
          onTerminalTabReorder={handleTerminalTabReorder}
          onTerminalTabMove={handleTerminalTabMove}
          terminalTabsReorderable
          terminalSurfaceId={DRAG_TERMINAL_SURFACE_ID}
          terminalHeight={200}
          terminalActions={['more']}
          terminalExtraMoreMenuItems={[]}
          terminalHeaderContextMenuItems={terminalContextMenuItems}
          terminalExtraHeaderContextMenuItems={[]}
          wrapClassName={wrapClassName}
          onEditorTabsContextMenu={handleEditorTabsContextMenu}
        />
      </div>
      {editorTabContextMenu && (
        <>
          <div className="ijpl164145-context-overlay" onClick={() => setEditorTabContextMenu(null)} />
          <div
            className="ijpl164145-editor-tab-popup"
            style={{ left: editorTabContextMenu.x, top: editorTabContextMenu.y }}
          >
            <Popup visible>
              <PopupCell
                icon="general/openInToolWindow"
                onClick={() => {
                  moveEditorTabToTerminal(editorTabContextMenu.editorIndex)
                  setEditorTabContextMenu(null)
                }}
              >
                Return to Terminal Tool Window
              </PopupCell>
            </Popup>
          </div>
        </>
      )}
    </>
  )
}

function HoverReturnPrototypePage() {
  const {
    baseEditorTabs,
    baseEditorTabCount,
    terminalTabs,
    activeTerminalTab,
    editorTerminalTabs,
    activeEditorTab,
    setActiveEditorTab,
    setActiveTerminalTab,
    handleTerminalTabAdd,
    handleTerminalTabClose,
    handleEditorTabClose,
    openActiveTerminalTab,
    restoreEditorTerminalTab,
  } = useTerminalEditorTabsState()
  const editorTabContents = useMemo(
    () => buildEditorTerminalTabContents(baseEditorTabs, editorTerminalTabs),
    [baseEditorTabs, editorTerminalTabs]
  )
  const [hoveredReturnEditorIndex, setHoveredReturnEditorIndex] = useState(null)
  const hoveredReturnEditorIndexRef = useRef(null)
  const hoveredReturnTabButtonRef = useRef(null)
  const wrapRef = useRef(null)

  const setHoveredReturnIndex = useCallback((nextIndex) => {
    if (hoveredReturnEditorIndexRef.current === nextIndex) return
    hoveredReturnEditorIndexRef.current = nextIndex
    setHoveredReturnEditorIndex(nextIndex)
  }, [])

  const resetHoveredReturnCursor = useCallback(() => {
    if (hoveredReturnTabButtonRef.current) {
      hoveredReturnTabButtonRef.current.style.cursor = ''
      hoveredReturnTabButtonRef.current = null
    }
  }, [])

  useEffect(() => resetHoveredReturnCursor, [resetHoveredReturnCursor])

  const openInEditorControl = useMemo(
    () => (
      <ToolbarIconButton
        icon="actions/moveToWindow"
        tooltip="Open as Editor Tab"
        onClick={openActiveTerminalTab}
      />
    ),
    [openActiveTerminalTab]
  )

  const openInEditorMenuItems = useMemo(
    () => [{ label: 'Open as Editor Tab', icon: 'actions/moveToWindow', onClick: openActiveTerminalTab }],
    [openActiveTerminalTab]
  )

  const editorTabs = useMemo(
    () => [
      ...baseEditorTabs,
      ...editorTerminalTabs.map((tab, index) => ({
        ...buildEditorTabForTerminal(tab),
        icon: hoveredReturnEditorIndex === index ? 'general/openInToolWindow' : 'toolwindows/terminal@20x20',
      })),
    ],
    [baseEditorTabs, editorTerminalTabs, hoveredReturnEditorIndex]
  )

  const handleEditorTabsMouseMove = useCallback((event) => {
    const wrap = wrapRef.current
    if (!wrap) return

    const tabButton = event.target.closest('button.tab')
    if (!tabButton) {
      resetHoveredReturnCursor()
      setHoveredReturnIndex(null)
      return
    }

    const tabsHost = wrap.querySelector('.main-window-editor-tabs')
    if (!tabsHost || !tabsHost.contains(tabButton)) {
      resetHoveredReturnCursor()
      setHoveredReturnIndex(null)
      return
    }

    const buttons = Array.from(tabsHost.querySelectorAll('button.tab'))
    const clickedIndex = buttons.indexOf(tabButton)
    if (clickedIndex < baseEditorTabCount) {
      resetHoveredReturnCursor()
      setHoveredReturnIndex(null)
      return
    }

    const editorIndex = clickedIndex - baseEditorTabCount
    if (!editorTerminalTabs[editorIndex]) {
      resetHoveredReturnCursor()
      setHoveredReturnIndex(null)
      return
    }

    if (hoveredReturnTabButtonRef.current && hoveredReturnTabButtonRef.current !== tabButton) {
      hoveredReturnTabButtonRef.current.style.cursor = ''
    }

    const iconNode = tabButton.querySelector('svg')
    const iconRect = iconNode?.getBoundingClientRect()
    const hitSlop = 4
    const isOverIcon = !!iconRect &&
      event.clientX >= iconRect.left - hitSlop &&
      event.clientX <= iconRect.right + hitSlop &&
      event.clientY >= iconRect.top - hitSlop &&
      event.clientY <= iconRect.bottom + hitSlop

    tabButton.style.cursor = isOverIcon ? 'pointer' : 'default'
    hoveredReturnTabButtonRef.current = tabButton
    setHoveredReturnIndex(editorIndex)
  }, [baseEditorTabCount, editorTerminalTabs, resetHoveredReturnCursor, setHoveredReturnIndex])

  const clearHoverReturn = useCallback(() => {
    resetHoveredReturnCursor()
    setHoveredReturnIndex(null)
  }, [resetHoveredReturnCursor, setHoveredReturnIndex])

  const handleEditorTabsClickCapture = useCallback((event) => {
    const wrap = wrapRef.current
    if (!wrap) return

    const tabButton = event.target.closest('button.tab')
    if (!tabButton) return

    const tabsHost = wrap.querySelector('.main-window-editor-tabs')
    if (!tabsHost || !tabsHost.contains(tabButton)) return

    const buttons = Array.from(tabsHost.querySelectorAll('button.tab'))
    const clickedIndex = buttons.indexOf(tabButton)
    if (clickedIndex < baseEditorTabCount) return

    const editorIndex = clickedIndex - baseEditorTabCount
    if (hoveredReturnEditorIndexRef.current !== editorIndex) return

    const iconNode = tabButton.querySelector('svg')
    if (!iconNode) return

    const iconRect = iconNode.getBoundingClientRect()
    const hitSlop = 4
    const isOnIcon =
      event.clientX >= iconRect.left - hitSlop &&
      event.clientX <= iconRect.right + hitSlop &&
      event.clientY >= iconRect.top - hitSlop &&
      event.clientY <= iconRect.bottom + hitSlop

    if (!isOnIcon) return

    event.preventDefault()
    event.stopPropagation()
    restoreEditorTerminalTab(editorIndex)
  }, [baseEditorTabCount, restoreEditorTerminalTab])

  return (
    <>
      <h2 className="section-heading">Editor Tab: Hover to Return</h2>
      <p className="section-description">
        Right-click a terminal tab and choose `Open as Editor Tab`. To return it, hover the terminal tab icon in the editor and click the return affordance that appears on the icon.
      </p>
      <div
        ref={wrapRef}
        className="ijpl164145-hover-wrap"
        onMouseMove={handleEditorTabsMouseMove}
        onMouseLeave={clearHoverReturn}
        onClickCapture={handleEditorTabsClickCapture}
      >
        <TerminalMainWindow
          editorTabs={editorTabs}
          activeEditorTab={activeEditorTab}
          onEditorTabChange={setActiveEditorTab}
          onEditorTabClose={handleEditorTabClose}
          editorTabContents={editorTabContents}
          terminalTabs={terminalTabs}
          activeTerminalTab={activeTerminalTab}
          onTerminalTabChange={setActiveTerminalTab}
          onTerminalTabAdd={handleTerminalTabAdd}
          onTerminalTabClose={handleTerminalTabClose}
          terminalHeight={200}
          terminalActions={['more']}
          terminalModeControl={openInEditorControl}
          terminalExtraMoreMenuItems={openInEditorMenuItems}
          terminalHeaderContextMenuItems={buildTerminalTabContextMenu(openActiveTerminalTab)}
          terminalExtraHeaderContextMenuItems={[]}
        />
      </div>
    </>
  )
}

function FloatingReturnPrototypePage() {
  const {
    baseEditorTabs,
    baseEditorTabCount,
    terminalTabs,
    activeTerminalTab,
    editorTerminalTabs,
    editorTabs,
    activeEditorTab,
    setActiveEditorTab,
    setActiveTerminalTab,
    handleTerminalTabAdd,
    handleTerminalTabClose,
    handleEditorTabClose,
    openActiveTerminalTab,
    restoreEditorTerminalTab,
  } = useTerminalEditorTabsState()
  const editorTabContents = useMemo(
    () => buildEditorTerminalTabContents(baseEditorTabs, editorTerminalTabs, restoreEditorTerminalTab),
    [baseEditorTabs, editorTerminalTabs, restoreEditorTerminalTab]
  )
  const [editorTabContextMenu, setEditorTabContextMenu] = useState(null)

  const openInEditorControl = useMemo(
    () => (
      <ToolbarIconButton
        icon="actions/moveToWindow"
        tooltip="Open as Editor Tab"
        onClick={openActiveTerminalTab}
      />
    ),
    [openActiveTerminalTab]
  )

  const openInEditorMenuItems = useMemo(
    () => [{ label: 'Open as Editor Tab', icon: 'actions/moveToWindow', onClick: openActiveTerminalTab }],
    [openActiveTerminalTab]
  )

  const handleEditorTabsContextMenu = useCallback((event) => {
    const tabButton = event.target.closest('button.tab')
    if (!tabButton) return

    const tabsHost = event.currentTarget.querySelector('.main-window-editor-tabs')
    if (!tabsHost || !tabsHost.contains(tabButton)) return

    const buttons = Array.from(tabsHost.querySelectorAll('button.tab'))
    const clickedIndex = buttons.indexOf(tabButton)
    if (clickedIndex < baseEditorTabCount) return

    const terminalIndex = clickedIndex - baseEditorTabCount
    const terminalTab = editorTerminalTabs[terminalIndex]
    if (!terminalTab) return

    event.preventDefault()
    setActiveEditorTab(clickedIndex)
    setEditorTabContextMenu({
      x: event.clientX,
      y: event.clientY,
      editorIndex: terminalIndex,
      label: terminalTab.label,
    })
  }, [baseEditorTabCount, editorTerminalTabs, setActiveEditorTab])

  return (
    <>
      <h2 className="section-heading">Editor Tab: Floating Return</h2>
      <p className="section-description">
        Right-click a terminal tab and choose `Open as Editor Tab`. To return it, click the floating button that appears in the top-right corner of the editor tab.
      </p>
      <TerminalMainWindow
        editorTabs={editorTabs}
        activeEditorTab={activeEditorTab}
        onEditorTabChange={setActiveEditorTab}
        onEditorTabClose={handleEditorTabClose}
        editorTabContents={editorTabContents}
        terminalTabs={terminalTabs}
        activeTerminalTab={activeTerminalTab}
        onTerminalTabChange={setActiveTerminalTab}
        onTerminalTabAdd={handleTerminalTabAdd}
        onTerminalTabClose={handleTerminalTabClose}
        terminalHeight={200}
        terminalActions={['more']}
        terminalModeControl={openInEditorControl}
        terminalExtraMoreMenuItems={openInEditorMenuItems}
        terminalHeaderContextMenuItems={buildTerminalTabContextMenu(openActiveTerminalTab)}
        terminalExtraHeaderContextMenuItems={[]}
        onEditorTabsContextMenu={handleEditorTabsContextMenu}
      />
      {editorTabContextMenu && (
        <>
          <div className="ijpl164145-context-overlay" onClick={() => setEditorTabContextMenu(null)} />
          <div
            className="ijpl164145-editor-tab-popup"
            style={{ left: editorTabContextMenu.x, top: editorTabContextMenu.y }}
          >
            <Popup visible>
              <PopupCell
                icon="general/openInToolWindow"
                onClick={() => {
                  restoreEditorTerminalTab(editorTabContextMenu.editorIndex)
                  setEditorTabContextMenu(null)
                }}
              >
                Return to Terminal Tool Window
              </PopupCell>
            </Popup>
          </div>
        </>
      )}
    </>
  )
}

function TabBackActionPrototypePage() {
  const {
    baseEditorTabs,
    baseEditorTabCount,
    terminalTabs,
    activeTerminalTab,
    editorTerminalTabs,
    activeEditorTab,
    setActiveEditorTab,
    setActiveTerminalTab,
    handleTerminalTabAdd,
    handleTerminalTabClose,
    handleEditorTabClose,
    openActiveTerminalTab,
    restoreEditorTerminalTab,
  } = useTerminalEditorTabsState()

  const editorTabs = useMemo(
    () => [
      ...baseEditorTabs,
      ...editorTerminalTabs.map((tab, i) => ({
        ...buildEditorTabForTerminal(tab),
        extraAction: {
          icon: 'general/openInToolWindow',
          tooltip: 'Return to Terminal Tool Window',
          onClick: () => restoreEditorTerminalTab(i),
        },
      })),
    ],
    [baseEditorTabs, editorTerminalTabs, restoreEditorTerminalTab]
  )

  const editorTabContents = useMemo(
    () => buildEditorTerminalTabContents(baseEditorTabs, editorTerminalTabs),
    [baseEditorTabs, editorTerminalTabs]
  )

  const [editorTabContextMenu, setEditorTabContextMenu] = useState(null)

  const openInEditorControl = useMemo(
    () => (
      <ToolbarIconButton
        icon="actions/moveToWindow"
        tooltip="Open as Editor Tab"
        onClick={openActiveTerminalTab}
      />
    ),
    [openActiveTerminalTab]
  )

  const openInEditorMenuItems = useMemo(
    () => [{ label: 'Open as Editor Tab', icon: 'actions/moveToWindow', onClick: openActiveTerminalTab }],
    [openActiveTerminalTab]
  )

  const handleEditorTabsContextMenu = useCallback((event) => {
    const tabButton = event.target.closest('button.tab')
    if (!tabButton) return

    const tabsHost = event.currentTarget.querySelector('.main-window-editor-tabs')
    if (!tabsHost || !tabsHost.contains(tabButton)) return

    const buttons = Array.from(tabsHost.querySelectorAll('button.tab'))
    const clickedIndex = buttons.indexOf(tabButton)
    if (clickedIndex < baseEditorTabCount) return

    const terminalIndex = clickedIndex - baseEditorTabCount
    const terminalTab = editorTerminalTabs[terminalIndex]
    if (!terminalTab) return

    event.preventDefault()
    setActiveEditorTab(clickedIndex)
    setEditorTabContextMenu({
      x: event.clientX,
      y: event.clientY,
      editorIndex: terminalIndex,
      label: terminalTab.label,
    })
  }, [baseEditorTabCount, editorTerminalTabs, setActiveEditorTab])

  return (
    <>
      <h2 className="section-heading">Editor Tab: Back in Tab</h2>
      <p className="section-description">
        Right-click a terminal tab and choose `Open as Editor Tab`. To return it, click the return icon that appears inside the tab chip, next to the close button.
      </p>
      <TerminalMainWindow
        editorTabs={editorTabs}
        activeEditorTab={activeEditorTab}
        onEditorTabChange={setActiveEditorTab}
        onEditorTabClose={handleEditorTabClose}
        editorTabContents={editorTabContents}
        terminalTabs={terminalTabs}
        activeTerminalTab={activeTerminalTab}
        onTerminalTabChange={setActiveTerminalTab}
        onTerminalTabAdd={handleTerminalTabAdd}
        onTerminalTabClose={handleTerminalTabClose}
        terminalHeight={200}
        terminalActions={['more']}
        terminalModeControl={openInEditorControl}
        terminalExtraMoreMenuItems={openInEditorMenuItems}
        terminalHeaderContextMenuItems={buildTerminalTabContextMenu(openActiveTerminalTab)}
        terminalExtraHeaderContextMenuItems={[]}
        onEditorTabsContextMenu={handleEditorTabsContextMenu}
      />
      {editorTabContextMenu && (
        <>
          <div className="ijpl164145-context-overlay" onClick={() => setEditorTabContextMenu(null)} />
          <div
            className="ijpl164145-editor-tab-popup"
            style={{ left: editorTabContextMenu.x, top: editorTabContextMenu.y }}
          >
            <Popup visible>
              <PopupCell
                icon="general/openInToolWindow"
                onClick={() => {
                  restoreEditorTerminalTab(editorTabContextMenu.editorIndex)
                  setEditorTabContextMenu(null)
                }}
              >
                Return to Terminal Tool Window
              </PopupCell>
            </Popup>
          </div>
        </>
      )}
    </>
  )
}

function MaximizePrototypePage({
  smoothToolWindowTransitions: externalSmooth,
  setSmoothToolWindowTransitions: externalSetSmooth,
  keepMaximizedOnToolWindow: externalKeepMax,
  setKeepMaximizedOnToolWindow: externalSetKeepMax,
} = {}) {
  const [terminalTabs, setTerminalTabs] = useState(INITIAL_TERMINAL_TABS)
  const [activeTerminalTab, setActiveTerminalTab] = useState(0)
  const [activeEditorTab, setActiveEditorTab] = useState(0)
  const [nextTabId, setNextTabId] = useState(4)
  const [maximized, setMaximized] = useState(false)
  const [localSmooth, setLocalSmooth] = useState(false)
  const [localKeepMax, setLocalKeepMax] = useState(false)
  const smoothToolWindowTransitions = externalSmooth ?? localSmooth
  const setSmoothToolWindowTransitions = externalSetSmooth ?? setLocalSmooth
  const keepMaximizedOnToolWindow = externalKeepMax ?? localKeepMax
  const setKeepMaximizedOnToolWindow = externalSetKeepMax ?? setLocalKeepMax
  // Track the library's actual bottom panel height so we can sync the CSS variable
  // and avoid a height jump when smooth transitions are toggled on.
  const [bottomPanelHeight, setBottomPanelHeight] = useState(180) // matches library DEFAULT_BOTTOM_PANEL_HEIGHT

  const exitMaximizeImmediately = useCallback(() => {
    setMaximized(false)
  }, [])

  const handleWrapClickCapture = useCallback((event) => {
    if (!maximized) return
    const container = event.currentTarget
    const leftStripe = container.querySelector('.main-window-stripe-left')
    const rightStripe = container.querySelector('.main-window-stripe-right')
    const inStripe =
      (leftStripe != null && leftStripe.contains(event.target)) ||
      (rightStripe != null && rightStripe.contains(event.target))
    if (!inStripe) return
    // Always exit maximize when a stripe/tool-window button is clicked so the
    // panel can actually appear (top-row is hidden while maximized).
    exitMaximizeImmediately()
  }, [maximized, exitMaximizeImmediately])

  // Idea 2: also snap back when the user switches to an editor (file) tab.
  const handleEditorTabChange = useCallback((index) => {
    setActiveEditorTab(index)
    if (maximized && keepMaximizedOnToolWindow) {
      exitMaximizeImmediately()
    }
  }, [maximized, keepMaximizedOnToolWindow, exitMaximizeImmediately])

  const handleTerminalTabAdd = useCallback(() => {
    setTerminalTabs((prev) => {
      const next = [...prev, buildNewTerminalTab(nextTabId)]
      setActiveTerminalTab(next.length - 1)
      return next
    })
    setNextTabId((value) => value + 1)
  }, [nextTabId])

  const handleTerminalTabClose = useCallback((index) => {
    setTerminalTabs((prev) => {
      const next = prev.filter((_, tabIndex) => tabIndex !== index)
      if (next.length === 0) {
        exitMaximizeImmediately()
      }
      setActiveTerminalTab((current) => {
        if (next.length === 0) return 0
        if (current === index) return Math.max(0, index - 1)
        if (current > index) return current - 1
        return Math.min(current, next.length - 1)
      })
      return next
    })
  }, [exitMaximizeImmediately])

  const editorTabContents = useMemo(() => buildBaseEditorTabContents(), [])

  const toggleMaximized = useCallback(() => {
    setMaximized((value) => !value)
  }, [])

  const maximizeControl = useMemo(
    () => (
      <button
        type="button"
        className="ijpl164145-layout-trigger"
        title={maximized ? 'Restore Tool Window Size' : 'Maximize Tool Window'}
        onClick={toggleMaximized}
      >
        {maximized ? <IconCollapse /> : <IconExpand />}
      </button>
    ),
    [maximized, toggleMaximized]
  )

  const maximizeMenuItems = useMemo(
    () => [{
      label: maximized ? 'Restore Tool Window Size' : 'Maximize Tool Window',
      icon: maximized ? 'inline/collapse' : 'inline/expand',
      onClick: toggleMaximized,
    }],
    [maximized, toggleMaximized]
  )

  const wrapClassName = [
    smoothToolWindowTransitions ? 'ijpl164145-main-window-wrap--smooth-tool-windows' : '',
    maximized ? 'ijpl164145-main-window-wrap--maximize' : '',
  ].filter(Boolean).join(' ')
  const terminalHeight = maximized ? '100%' : 200

  // Drive --ijpl164145-terminal-height from the actual library height so toggling
  // smooth transitions doesn't cause a visible height jump.
  const smoothStyle = smoothToolWindowTransitions
    ? { '--ijpl164145-terminal-height': maximized ? '100%' : `${bottomPanelHeight}px` }
    : undefined

  return (
    <>
      <h2 className="section-heading">Maximize Tool Window</h2>
      <p className="section-description">
        Click the maximize button in the Terminal header to expand the whole tool window. Click the same button again to restore the previous layout.
      </p>
      <div onClickCapture={handleWrapClickCapture} style={smoothStyle}>
        <TerminalMainWindow
          editorTabs={BASE_EDITOR_TABS}
          activeEditorTab={activeEditorTab}
          onEditorTabChange={handleEditorTabChange}
          onEditorTabClose={() => {}}
          editorTabContents={editorTabContents}
          terminalTabs={terminalTabs}
          activeTerminalTab={activeTerminalTab}
          onTerminalTabChange={setActiveTerminalTab}
          onTerminalTabAdd={handleTerminalTabAdd}
          onTerminalTabClose={handleTerminalTabClose}
          terminalHeight={terminalHeight}
          terminalActions={['more']}
          terminalModeControl={maximizeControl}
          terminalExtraMoreMenuItems={maximizeMenuItems}
          terminalHeaderContextMenuItems={undefined}
          terminalExtraHeaderContextMenuItems={[]}
          wrapClassName={wrapClassName}
          onHideTerminalWindow={exitMaximizeImmediately}
          onBottomPanelHeightChange={setBottomPanelHeight}
        />
      </div>
      <div className="ijpl164145-maximize-controls">
        <Checkbox
          checked={smoothToolWindowTransitions}
          onChange={() => setSmoothToolWindowTransitions((value) => !value)}
          label="Use smooth tool window transitions"
        />
        <Checkbox
          checked={keepMaximizedOnToolWindow}
          onChange={() => setKeepMaximizedOnToolWindow((v) => !v)}
          label="Idea 2: also snap back when switching to a file tab (tool window click always snaps back)"
        />
      </div>
    </>
  )
}

function CenterTerminalPrototypePage() {
  const [terminalTabs, setTerminalTabs] = useState(INITIAL_TERMINAL_TABS)
  const [activeTerminalTab, setActiveTerminalTab] = useState(0)
  const [activeEditorTab, setActiveEditorTab] = useState(0)
  const [nextTabId, setNextTabId] = useState(4)
  const [centerStageMode, setCenterStageMode] = useState(false)
  const defaultEditorTabContents = useMemo(() => buildBaseEditorTabContents(), [])

  const exitCenterStageMode = useCallback(() => {
    setCenterStageMode(false)
  }, [])

  const handleProjectFileDblClick = useCallback((event) => {
    if (!centerStageMode) return
    const treeNode = event.target.closest('.tree-node')
    if (!treeNode) return
    const container = treeNode.closest('.tree-node-container')
    if (!container) return
    // Leaf nodes (files) have no toggle button; folders do
    if (container.querySelector('.tree-node-toggle')) return
    exitCenterStageMode()
  }, [centerStageMode, exitCenterStageMode])

  const toggleCenterStageMode = useCallback(() => {
    setCenterStageMode((value) => !value)
  }, [])

  const centerTerminalControl = useMemo(
    () => (
      <button
        type="button"
        className="ijpl164145-layout-trigger"
        title={centerStageMode ? 'Decenter' : 'Center Terminal'}
        onClick={toggleCenterStageMode}
      >
        {centerStageMode ? <IconDecenter /> : <IconCenterTerminal />}
      </button>
    ),
    [centerStageMode, toggleCenterStageMode]
  )

  const centerTerminalMenuItems = useMemo(
    () => [{
      label: centerStageMode ? 'Decenter' : 'Center Terminal',
      icon: centerStageMode ? 'inline/collapse' : 'inline/expand',
      onClick: toggleCenterStageMode,
    }],
    [centerStageMode, toggleCenterStageMode]
  )

  const handleTerminalTabAdd = useCallback(() => {
    setTerminalTabs((prev) => {
      const next = [...prev, buildNewTerminalTab(nextTabId)]
      setActiveTerminalTab(next.length - 1)
      return next
    })
    setNextTabId((value) => value + 1)
  }, [nextTabId])

  const handleTerminalTabClose = useCallback((index) => {
    setTerminalTabs((prev) => {
      const next = prev.filter((_, tabIndex) => tabIndex !== index)
      if (next.length === 0) {
        exitCenterStageMode()
      }
      setActiveTerminalTab((current) => {
        if (next.length === 0) return 0
        if (current === index) return Math.max(0, index - 1)
        if (current > index) return current - 1
        return Math.min(current, next.length - 1)
      })
      return next
    })
  }, [exitCenterStageMode])

  const centerStageEditorTabContents = useMemo(
    () => ({
      [CENTER_TERMINAL_HOST_TAB.id]: {
        embeddedContent: (
          <div className="ijpl164145-center-stage-host">
            <TerminalPanelWindow
              width="100%"
              height="100%"
              terminalTabs={terminalTabs}
              activeTerminalTab={activeTerminalTab}
              onTerminalTabChange={setActiveTerminalTab}
              onTerminalTabAdd={handleTerminalTabAdd}
              onTerminalTabClose={handleTerminalTabClose}
              terminalActions={['more']}
              terminalModeControl={centerTerminalControl}
              terminalExtraMoreMenuItems={centerTerminalMenuItems}
              terminalExtraHeaderContextMenuItems={[]}
              focused
              onFocus={() => {}}
              onHideTerminalWindow={exitCenterStageMode}
              className="ijpl164145-center-stage-terminal"
            />
          </div>
        ),
        readOnly: true,
        showLineNumbers: false,
        showReaderMode: false,
      },
    }),
    [
      activeTerminalTab,
      centerTerminalControl,
      centerTerminalMenuItems,
      exitCenterStageMode,
      handleTerminalTabAdd,
      handleTerminalTabClose,
      terminalTabs,
    ]
  )

  const editorTabs = centerStageMode ? [CENTER_TERMINAL_HOST_TAB] : BASE_EDITOR_TABS
  const editorTabContents = centerStageMode ? centerStageEditorTabContents : defaultEditorTabContents

  return (
    <>
      <h2 className="section-heading">Center Terminal</h2>
      <p className="section-description">
        Use the layout control to swap the editor-centered workspace into a Terminal-centered one. Terminal keeps its own tabs and becomes the primary surface while the editor is temporarily displaced.
      </p>
      <div onDoubleClick={handleProjectFileDblClick}>
        <TerminalMainWindow
          editorTabs={editorTabs}
          activeEditorTab={centerStageMode ? 0 : activeEditorTab}
          onEditorTabChange={centerStageMode ? () => {} : setActiveEditorTab}
          onEditorTabClose={() => {}}
          editorTabContents={editorTabContents}
          terminalTabs={terminalTabs}
          activeTerminalTab={activeTerminalTab}
          onTerminalTabChange={setActiveTerminalTab}
          onTerminalTabAdd={handleTerminalTabAdd}
          onTerminalTabClose={handleTerminalTabClose}
          terminalHeight={200}
          terminalActions={['more']}
          terminalModeControl={centerTerminalControl}
          terminalExtraMoreMenuItems={centerTerminalMenuItems}
          terminalHeaderContextMenuItems={undefined}
          terminalExtraHeaderContextMenuItems={[]}
          wrapClassName={centerStageMode ? 'ijpl164145-main-window-wrap--center-terminal' : ''}
          showBottomTerminal={!centerStageMode}
          onHideTerminalWindow={exitCenterStageMode}
        />
      </div>
    </>
  )
}

// Figma node 12:5344 — expand arrows for the Maximize prototype button.
// Figma node 29:7105 — expand (outward arrows, bottom-left + top-right)
function IconExpand() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M6.5 9.5L3 13M6.5 13.5H2.5V9.5" stroke="var(--icon-default-stroke, #CED0D6)" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M9.5 6.5L13 3M9.5 2.5H13.5V6.5" stroke="var(--icon-default-stroke, #CED0D6)" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// Figma node 29:7106 — collapse (inward arrows, rotate-180 of expand)
function IconCollapse() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M2.5 13.5L6 10M2.5 9.5H6.5V13.5" stroke="var(--icon-default-stroke, #CED0D6)" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M13.5 2.5L10 6M13.5 6.5H9.5V2.5" stroke="var(--icon-default-stroke, #CED0D6)" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// Figma node 15:5691 — "Center Terminal": window frame + large centered block.
// Shown when terminal is NOT centered (click to center it).
function IconCenterTerminal() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Outer rounded rectangle: inset-[12.5%_6.25%] → x=1,y=2,w=14,h=12 */}
      <rect x="1" y="2" width="14" height="12" rx="2" stroke="var(--icon-default-stroke, #ced0d6)" strokeWidth="1" />
      {/* Large centered block: top-1/4(4px) to bottom-1/4(12px), left/right=18.75%(3px) */}
      <rect x="3" y="4" width="10" height="8" rx="1" fill="var(--icon-secondary-stroke, #868a91)" />
    </svg>
  )
}

// Figma node 8:5193 — "Decenter": window frame + small bar at bottom.
// Shown when terminal IS centered (click to return to bottom panel).
function IconDecenter() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Outer rounded rectangle: inset-[12.5%_6.25%] → x=1,y=2,w=14,h=12 */}
      <rect x="1" y="2" width="14" height="12" rx="2" stroke="var(--icon-default-stroke, #ced0d6)" strokeWidth="1" />
      {/* Small bar at bottom: top-[56.25%](9px) to bottom-1/4(12px), left/right=18.75%(3px) */}
      <rect x="3" y="9" width="10" height="3" rx="1" fill="var(--icon-secondary-stroke, #868a91)" />
    </svg>
  )
}

// Figma node 29:7109 — toolbar state icon when Narrow mode is active
// Active state: bright frame (default stroke) + dim inner fill (secondary stroke)
function IconLayoutModeNarrow() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="2" width="14" height="12" rx="2" stroke="var(--icon-default-stroke, #CED0D6)" strokeWidth="1" />
      <rect x="4" y="8" width="8" height="4" rx="1" fill="var(--icon-secondary-stroke, #868A91)" />
    </svg>
  )
}

// Figma node 29:7110 — toolbar state icon when Maximize mode is active
// Active state: bright frame (default stroke) + dim inner fill (secondary stroke)
function IconLayoutModeMaximize() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="2" width="14" height="12" rx="2" stroke="var(--icon-default-stroke, #CED0D6)" strokeWidth="1" />
      <rect x="3" y="4" width="10" height="8" rx="1" fill="var(--icon-secondary-stroke, #868A91)" />
    </svg>
  )
}

// Custom icon from Figma node 8:5193 — rectangle outline with filled bottom bar,
// representing the IDE layout with a bottom tool-window panel.
function IconLayoutMode() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Outer rounded rectangle: inset-[12.5%_6.25%] → x=1,y=2,w=14,h=12 */}
      <rect x="1" y="2" width="14" height="12" rx="2" stroke="var(--icon-default-stroke, #ced0d6)" strokeWidth="1" />
      {/* Filled bar: top=56.25%(9px), bottom=25%(4px from bottom=12px), left/right=18.75%(3/13px) */}
      <rect x="3" y="9" width="10" height="3" rx="1" fill="var(--icon-secondary-stroke, #868a91)" />
    </svg>
  )
}

// Figma node 29:7107 — popup cell icon: Narrow layout (inactive, secondary stroke frame)
function IconNarrow() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="2" width="14" height="12" rx="2" stroke="var(--icon-secondary-stroke, #868A91)" strokeWidth="1" />
      <rect x="4" y="8" width="8" height="4" rx="1" fill="var(--icon-default-stroke, #CED0D6)" />
    </svg>
  )
}

// Figma node 29:7108 — popup cell icon: Maximize layout (inactive, secondary stroke frame)
function IconMaximize() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="2" width="14" height="12" rx="2" stroke="var(--icon-secondary-stroke, #868A91)" strokeWidth="1" />
      <rect x="3" y="4" width="10" height="8" rx="1" fill="var(--icon-default-stroke, #CED0D6)" />
    </svg>
  )
}

// Figma node 29:7111 — popup cell icon: Editor Tab layout (inactive, secondary stroke frame)
function IconEditorTab() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="2" width="14" height="12" rx="2" stroke="var(--icon-secondary-stroke, #868A91)" strokeWidth="1" />
      <rect x="3" y="4" width="6" height="3" rx="1" fill="var(--icon-default-stroke, #CED0D6)" />
    </svg>
  )
}

const LAYOUT_MODE_CELLS = [
  { id: 'narrow', label: 'Narrow', Icon: IconNarrow },
  { id: 'maximize', label: 'Maximize', Icon: IconMaximize },
  { id: 'editorTab', label: 'Editor Tab', Icon: IconEditorTab },
]

const LAYOUT_MODE_POPUP_CELLS = [
  { id: 'narrow',    label: 'Narrow',     icon: undefined,              Icon: IconNarrow    },
  { id: 'maximize',  label: 'Maximize',   icon: 'inline/expand',        Icon: IconMaximize  },
  { id: 'editorTab', label: 'Editor Tab', icon: 'actions/moveToWindow', Icon: IconEditorTab },
]

// ── V2 Layout Management icons ───────────────────────────────────────────────
// All icons reconstructed from Figma asset paths (node 97:7102).

// V2 Row 1 — Editor Tab: general/openNewTab (Subtract + Union plus sign)
function IconEditorTabV2() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <g transform="translate(1, 3)">
        <path d="M6 1H2C1.44772 1 1 1.44772 1 2V8C1 8.55228 1.44772 9 2 9H10C10.5523 9 11 8.55228 11 8V6H12V8C12 9.10457 11.1046 10 10 10H2C0.895431 10 0 9.10457 0 8V2C0 0.964349 0.787223 0.113005 1.7959 0.0107422L2 0H6V1Z" fill="var(--icon-default-stroke, #CED0D6)" />
      </g>
      <g transform="translate(9, 0)">
        <path d="M3.5 0C3.77614 0 4 0.223858 4 0.5V3H6.5C6.77614 3 7 3.22386 7 3.5C7 3.77614 6.77614 4 6.5 4H4V6.5C4 6.77614 3.77614 7 3.5 7C3.22386 7 3 6.77614 3 6.5V4H0.5C0.223858 4 0 3.77614 0 3.5C0 3.22386 0.223858 3 0.5 3H3V0.5C3 0.223858 3.22386 0 3.5 0Z" fill="var(--icon-default-stroke, #CED0D6)" />
      </g>
    </svg>
  )
}

// V2 Row 1 — Maximize: expand icon (two diagonal corner arrows)
function IconMaximizeV2() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <g transform="translate(2.5, 9.5) scale(0.8)">
        <path d="M4.5 0.5L1 4M4.5 4.5H0.5V0.5" stroke="var(--icon-default-stroke, #CED0D6)" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <g transform="translate(9.5, 2.5) scale(0.8)">
        <path d="M0.5 4.5L4 1M0.5 0.5L4.5 0.5V4.5" stroke="var(--icon-default-stroke, #CED0D6)" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  )
}

// V2 Row 1 — Narrow: general/collapseAll rotated 90° CW.
// Reconstructed precisely from the Figma arrowDown asset (viewBox 8×4.5):
//   Top chevron at (4.5, 2.5) rendered 7×3.5, pointing down
//   Bottom chevron at (4.5, 10) rendered 7×3.5, pointing up (flipped)
//   Entire icon rotated 90° CW around center (8, 8)
function IconNarrowV2() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <g transform="rotate(90, 8, 8)">
        <g transform="translate(4.5, 2.5) scale(0.875, 0.7778)">
          <path d="M0.5 0.5L4 4L7.5 0.5" stroke="var(--icon-default-stroke, #CED0D6)" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <g transform="translate(4.5, 13.5) scale(0.875, -0.7778)">
          <path d="M0.5 0.5L4 4L7.5 0.5" stroke="var(--icon-default-stroke, #CED0D6)" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>
    </svg>
  )
}

// V2 toolbar trigger: general/layout icon (12×12 at offset 2,2, rotated 90° CW).
// SVG path from Figma node 61:3174 "general / layout" — "square split".
function IconLayoutTriggerV2() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <g transform="translate(8, 8) rotate(90) translate(-6, -6)">
        <path d="M10.2041 0.0107422C11.1457 0.106202 11.8938 0.854349 11.9893 1.7959L12 2V10C12 11.0356 11.2128 11.887 10.2041 11.9893L10 12H2C0.895451 12 3.30658e-05 11.1045 0 10V2L0.0107422 1.7959C0.113005 0.787223 0.964349 7.5474e-08 2 0H10L10.2041 0.0107422ZM1 7V10C1.00003 10.5176 1.39335 10.9438 1.89746 10.9951L2 11H10C10.5523 11 11 10.5523 11 10V7H1ZM2 1C1.48232 1 1.05621 1.39333 1.00488 1.89746L1 2V6H5V1H2ZM6 6H11V2C11 1.44772 10.5523 1 10 1H6V6Z" fill="var(--icon-default-stroke, #CED0D6)" />
      </g>
    </svg>
  )
}

// V2 Row 2 — Left: panel docked to left side (exact Figma path from node 97:7121)
function IconNarrowLeft() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" fill="none" stroke="var(--icon-secondary-stroke, #868A91)" />
      <path d="M3 5C3 4.44772 3.44772 4 4 4H4.5H5C5.55228 4 6 4.44772 6 5V11C6 11.5523 5.55228 12 5 12H4C3.44772 12 3 11.5523 3 11V5Z" fill="var(--icon-default-stroke, #CED0D6)" />
    </svg>
  )
}

// V2 Row 2 — Bottom: panel docked to bottom (exact Figma path from node 97:7127)
function IconNarrowBottom() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" fill="none" stroke="var(--icon-secondary-stroke, #868A91)" />
      <path d="M3 10C3 9.44772 3.44772 9 4 9H8H12C12.5523 9 13 9.44772 13 10V11C13 11.5523 12.5523 12 12 12H4C3.44772 12 3 11.5523 3 11V10Z" fill="var(--icon-default-stroke, #CED0D6)" />
    </svg>
  )
}

// V2 Row 2 — Right: panel docked to right side (exact Figma path from node 97:7133)
function IconNarrowRight() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" fill="none" stroke="var(--icon-secondary-stroke, #868A91)" />
      <path d="M10 5C10 4.44772 10.4477 4 11 4H11.5H12C12.5523 4 13 4.44772 13 5V11C13 11.5523 12.5523 12 12 12H11C10.4477 12 10 11.5523 10 11V5Z" fill="var(--icon-default-stroke, #CED0D6)" />
    </svg>
  )
}

// Toolbar trigger icon when Left mode is active
function IconLayoutModeLeft() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="2" width="14" height="12" rx="2" stroke="var(--icon-default-stroke, #CED0D6)" strokeWidth="1" />
      <rect x="1" y="4" width="4" height="8" rx="1" fill="var(--icon-secondary-stroke, #868A91)" />
    </svg>
  )
}

// Toolbar trigger icon when Right mode is active
function IconLayoutModeRight() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="2" width="14" height="12" rx="2" stroke="var(--icon-default-stroke, #CED0D6)" strokeWidth="1" />
      <rect x="11" y="4" width="4" height="8" rx="1" fill="var(--icon-secondary-stroke, #868A91)" />
    </svg>
  )
}

// V2 popup rows: top row = layout actions, bottom row = panel position modes
const LAYOUT_MODE_V2_ROW1 = [
  { id: 'editorTab', label: 'Editor Tab', Icon: IconEditorTabV2 },
  { id: 'maximize',  label: 'Maximize',   Icon: IconMaximizeV2  },
  { id: 'narrow',    label: 'Narrow',     Icon: IconNarrowV2    },
]

const LAYOUT_MODE_V2_ROW2 = [
  { id: 'left',   label: 'Left',   Icon: IconNarrowLeft   },
  { id: 'bottom', label: 'Bottom', Icon: IconNarrowBottom },
  { id: 'right',  label: 'Right',  Icon: IconNarrowRight  },
]

function LayoutModeDropdown({ activeMode, onOpenInEditor, onMaximize, onNarrow, fancyPopup = true }) {
  const [open, setOpen] = useState(false)
  const [popupPos, setPopupPos] = useState({ x: 0, y: 0 })
  const [triggerRect, setTriggerRect] = useState(null)
  const triggerRef = useRef(null)

  const handleToggle = useCallback(() => {
    if (!open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect()
      setPopupPos({ x: rect.right, y: rect.bottom + 2 })
      setTriggerRect(rect)
    }
    setOpen((v) => !v)
  }, [open])

  const actions = { narrow: onNarrow, maximize: onMaximize, editorTab: onOpenInEditor }

  return (
    <div ref={triggerRef} style={{ display: 'inline-flex' }}>
      <button
        type="button"
        className="ijpl164145-layout-trigger"
        title="Layout Mode"
        aria-expanded={open}
        onClick={handleToggle}
      >
        {activeMode === 'narrow' ? <IconLayoutModeNarrow /> : activeMode === 'maximize' ? <IconLayoutModeMaximize /> : <IconLayoutMode />}
      </button>
      {open && (
        <>
          {fancyPopup && <div className="ijpl164145-context-overlay" onClick={() => setOpen(false)} />}
          {fancyPopup ? (
            <div
              className="ijpl164145-layout-popup"
              style={{ left: popupPos.x, top: popupPos.y }}
            >
              {LAYOUT_MODE_CELLS.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  className={`ijpl164145-layout-popup-cell${activeMode === id ? ' ijpl164145-layout-popup-cell--active' : ''}`}
                  onClick={() => { actions[id]?.(); setOpen(false) }}
                >
                  <Icon />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          ) : (
            <PositionedPopup triggerRect={triggerRect} onDismiss={() => setOpen(false)}>
              <Popup visible>
                {LAYOUT_MODE_CELLS.map(({ id, label, Icon }) => (
                  <PopupCell
                    key={id}
                    onClick={() => { actions[id]?.(); setOpen(false) }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Icon />
                      {label}
                    </span>
                  </PopupCell>
                ))}
              </Popup>
            </PositionedPopup>
          )}
        </>
      )}
    </div>
  )
}

function LayoutManagementPrototypePage({
  fancyPopup: externalFancyPopup,
  setFancyPopup: externalSetFancyPopup,
} = {}) {
  const {
    baseEditorTabs,
    terminalTabs,
    activeTerminalTab,
    editorTerminalTabs,
    activeEditorTab,
    setActiveEditorTab,
    setActiveTerminalTab,
    editorTabs,
    handleTerminalTabAdd,
    handleTerminalTabClose,
    handleEditorTabClose,
    openActiveTerminalTab,
    restoreEditorTerminalTab,
  } = useTerminalEditorTabsState()

  const [activeMode, setActiveMode] = useState(null)
  const [localFancyPopup, setLocalFancyPopup] = useState(true)
  const fancyPopup = externalFancyPopup ?? localFancyPopup
  const setFancyPopup = externalSetFancyPopup ?? setLocalFancyPopup

  const editorTabContents = useMemo(
    () => buildEditorTerminalTabContents(baseEditorTabs, editorTerminalTabs, restoreEditorTerminalTab),
    [baseEditorTabs, editorTerminalTabs, restoreEditorTerminalTab]
  )

  const handleOpenInEditor = useCallback(() => {
    setActiveMode(null)
    openActiveTerminalTab()
  }, [openActiveTerminalTab])

  const handleMaximize = useCallback(() => {
    setActiveMode((m) => m === 'maximize' ? null : 'maximize')
  }, [])

  const handleNarrow = useCallback(() => {
    setActiveMode((m) => m === 'narrow' ? null : 'narrow')
  }, [])

  const layoutDropdown = useMemo(
    () => (
      <LayoutModeDropdown
        activeMode={activeMode}
        onOpenInEditor={handleOpenInEditor}
        onMaximize={handleMaximize}
        onNarrow={handleNarrow}
        fancyPopup={fancyPopup}
      />
    ),
    [activeMode, handleOpenInEditor, handleMaximize, handleNarrow, fancyPopup]
  )

  const maximized = activeMode === 'maximize'
  const narrow = activeMode === 'narrow'

  const wrapClassName = [
    maximized ? 'ijpl164145-main-window-wrap--maximize' : '',
    narrow ? 'ijpl164145-main-window-wrap--narrow' : '',
  ].filter(Boolean).join(' ')

  return (
    <>
      <h2 className="section-heading">Concept: Layout Management</h2>
      <p className="section-description">
        One button in the terminal toolbar consolidates all layout options. The dropdown offers: Open in Editor Tab, Maximize, and Narrow (bottom panel aligned to editor width, side panels full height).
      </p>
      <TerminalMainWindow
        editorTabs={editorTabs}
        activeEditorTab={activeEditorTab}
        onEditorTabChange={setActiveEditorTab}
        onEditorTabClose={handleEditorTabClose}
        editorTabContents={editorTabContents}
        terminalTabs={terminalTabs}
        activeTerminalTab={activeTerminalTab}
        onTerminalTabChange={setActiveTerminalTab}
        onTerminalTabAdd={handleTerminalTabAdd}
        onTerminalTabClose={handleTerminalTabClose}
        terminalHeight={maximized ? '100%' : 200}
        terminalActions={['more']}
        terminalModeControl={layoutDropdown}
        terminalExtraMoreMenuItems={[]}
        terminalHeaderContextMenuItems={[]}
        terminalExtraHeaderContextMenuItems={[]}
        wrapClassName={wrapClassName}
      />
    </>
  )
}

// ── Layout Management V2 ─────────────────────────────────────────────────────

function LayoutModeV2Dropdown({ activeMode, onEditorTab, onMaximize, onNarrow, onLeft, onBottom, onRight }) {
  const [open, setOpen] = useState(false)
  const [popupPos, setPopupPos] = useState({ x: 0, y: 0 })
  const triggerRef = useRef(null)

  const handleToggle = useCallback(() => {
    if (!open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect()
      setPopupPos({ x: rect.right, y: rect.bottom + 2 })
    }
    setOpen((v) => !v)
  }, [open])

  const actions = {
    editorTab: onEditorTab,
    maximize:  onMaximize,
    narrow:    onNarrow,
    left:      onLeft,
    bottom:    onBottom,
    right:     onRight,
  }

  // V2 always shows the general/layout icon; active mode is indicated by the popup selection highlight
  const TriggerIcon = <IconLayoutTriggerV2 />

  return (
    <div ref={triggerRef} style={{ display: 'inline-flex' }}>
      <button
        type="button"
        className="ijpl164145-layout-trigger"
        title="Layout Mode"
        aria-expanded={open}
        onClick={handleToggle}
      >
        {TriggerIcon}
      </button>
      {open && (
        <>
          <div className="ijpl164145-context-overlay" onClick={() => setOpen(false)} />
          <div
            className="ijpl164145-layout-popup-v2"
            style={{ left: popupPos.x, top: popupPos.y }}
          >
            <div className="ijpl164145-layout-popup-v2-row">
              {LAYOUT_MODE_V2_ROW1.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  className={`ijpl164145-layout-popup-cell${activeMode === id ? ' ijpl164145-layout-popup-cell--active' : ''}`}
                  onClick={() => { actions[id]?.(); setOpen(false) }}
                >
                  <Icon />
                  <span>{label}</span>
                </button>
              ))}
            </div>
            <div className="ijpl164145-layout-popup-v2-divider" />
            <div className="ijpl164145-layout-popup-v2-row">
              {LAYOUT_MODE_V2_ROW2.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  className={`ijpl164145-layout-popup-cell${activeMode === id ? ' ijpl164145-layout-popup-cell--active' : ''}`}
                  onClick={() => { actions[id]?.(); setOpen(false) }}
                >
                  <Icon />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function LayoutManagementV2PrototypePage() {
  const {
    baseEditorTabs,
    terminalTabs,
    activeTerminalTab,
    editorTerminalTabs,
    activeEditorTab,
    setActiveEditorTab,
    setActiveTerminalTab,
    editorTabs,
    handleTerminalTabAdd,
    handleTerminalTabClose,
    handleEditorTabClose,
    openActiveTerminalTab,
    restoreEditorTerminalTab,
  } = useTerminalEditorTabsState()

  const [activeMode, setActiveMode] = useState(null)

  const editorTabContents = useMemo(
    () => buildEditorTerminalTabContents(baseEditorTabs, editorTerminalTabs, restoreEditorTerminalTab),
    [baseEditorTabs, editorTerminalTabs, restoreEditorTerminalTab]
  )

  const handleEditorTab = useCallback(() => {
    setActiveMode(null)
    openActiveTerminalTab()
  }, [openActiveTerminalTab])

  const handleMaximize = useCallback(() => {
    setActiveMode((m) => m === 'maximize' ? null : 'maximize')
  }, [])

  const handleNarrow = useCallback(() => {
    setActiveMode((m) => m === 'narrow' ? null : 'narrow')
  }, [])

  const handleLeft = useCallback(() => {
    setActiveMode((m) => m === 'left' ? null : 'left')
  }, [])

  const handleBottom = useCallback(() => {
    setActiveMode((m) => m === 'bottom' ? null : 'bottom')
  }, [])

  const handleRight = useCallback(() => {
    setActiveMode((m) => m === 'right' ? null : 'right')
  }, [])

  const layoutDropdown = useMemo(
    () => (
      <LayoutModeV2Dropdown
        activeMode={activeMode}
        onEditorTab={handleEditorTab}
        onMaximize={handleMaximize}
        onNarrow={handleNarrow}
        onLeft={handleLeft}
        onBottom={handleBottom}
        onRight={handleRight}
      />
    ),
    [activeMode, handleEditorTab, handleMaximize, handleNarrow, handleLeft, handleBottom, handleRight]
  )

  const terminalPanelPosition = activeMode === 'left' ? 'left' : activeMode === 'right' ? 'right' : 'bottom'

  // V2 uses leftPanelContent/rightPanelContent props — do NOT apply the old
  // CSS-grid panel-left/panel-right classes; those rely on bottom-panel-wrap
  // being in the DOM as a grid item, which conflicts with the new approach.
  const wrapClassName = [
    activeMode === 'maximize' ? 'ijpl164145-main-window-wrap--maximize' : '',
    activeMode === 'narrow'   ? 'ijpl164145-main-window-wrap--narrow'   : '',
  ].filter(Boolean).join(' ')

  const terminalHeight = activeMode === 'maximize' ? '100%' : 200

  return (
    <>
      <h2 className="section-heading">Concept: Layout Management V2</h2>
      <p className="section-description">
        Extended layout control. The dropdown now has two rows separated by a divider: the top row offers Editor Tab, Maximize, and Narrow; the bottom row offers Left, Bottom, and Right panel-position modes. The toolbar icon reflects the active mode.
      </p>
      <TerminalMainWindow
        editorTabs={editorTabs}
        activeEditorTab={activeEditorTab}
        onEditorTabChange={setActiveEditorTab}
        onEditorTabClose={handleEditorTabClose}
        editorTabContents={editorTabContents}
        terminalTabs={terminalTabs}
        activeTerminalTab={activeTerminalTab}
        onTerminalTabChange={setActiveTerminalTab}
        onTerminalTabAdd={handleTerminalTabAdd}
        onTerminalTabClose={handleTerminalTabClose}
        terminalHeight={terminalHeight}
        terminalActions={['more']}
        terminalModeControl={layoutDropdown}
        terminalExtraMoreMenuItems={[]}
        terminalHeaderContextMenuItems={[]}
        terminalExtraHeaderContextMenuItems={[]}
        terminalPanelPosition={terminalPanelPosition}
        wrapClassName={wrapClassName}
      />
    </>
  )
}

function AiChatEditorContent() {
  return (
    <div className="ijpl164145-ai-chat-host">
      <div className="ijpl164145-ai-chat-messages">
        <div className="ijpl164145-ai-chat-message ijpl164145-ai-chat-message--user">
          <span className="ijpl164145-ai-chat-bubble">
            What does <code>MoveToolWindowTabToEditorAction</code> do?
          </span>
        </div>
        <div className="ijpl164145-ai-chat-message ijpl164145-ai-chat-message--ai">
          <span className="ijpl164145-ai-chat-bubble">
            <code>MoveToolWindowTabToEditorAction</code> moves the active tool window tab into the editor area as a virtual editor tab, backed by a <code>ToolWindowTabFile</code>. The tab persists until the user explicitly closes it or returns it to the tool window.
          </span>
        </div>
        <div className="ijpl164145-ai-chat-message ijpl164145-ai-chat-message--user">
          <span className="ijpl164145-ai-chat-bubble">
            How does restore work after IDE restart?
          </span>
        </div>
        <div className="ijpl164145-ai-chat-message ijpl164145-ai-chat-message--ai">
          <span className="ijpl164145-ai-chat-bubble">
            The generic shared flow does not persist tabs across restart. Terminal has dedicated restore logic via <code>TerminalInEditorSupport</code> which saves the working directory and session name, then recreates the tab on startup.
          </span>
        </div>
      </div>
      <div className="ijpl164145-ai-chat-input-row">
        <input
          className="ijpl164145-ai-chat-input"
          placeholder="Ask AI Assistant…"
          readOnly
        />
      </div>
    </div>
  )
}

function EditorStripPlusButtonDropdown({ triggerRect, onClose, onOpenTerminal, onOpenVcs, onOpenAiChat }) {
  return (
    <PositionedPopup triggerRect={triggerRect} onDismiss={onClose}>
      <Popup visible>
        <PopupCell
          icon="toolwindows/terminal@20x20"
          onClick={() => { onOpenTerminal(); onClose() }}
        >
          Terminal
        </PopupCell>
        <PopupCell
          icon="toolwindows/vcs@20x20"
          onClick={() => { onOpenVcs(); onClose() }}
        >
          Git Log
        </PopupCell>
        <PopupCell
          icon="aiAssistant/toolWindowChat@20x20"
          onClick={() => { onOpenAiChat(); onClose() }}
        >
          AI Chat
        </PopupCell>
      </Popup>
    </PositionedPopup>
  )
}

const AI_CHAT_EDITOR_TAB = {
  id: 'ijpl-ai-chat-editor',
  label: 'New Chat',
  icon: 'aiAssistant/toolWindowChat@20x20',
  closable: true,
}

function PlusButtonPrototypePage() {
  // Terminal tool window — display only in this prototype, not moved to editor
  const [terminalTabs, setTerminalTabs] = useState(INITIAL_TERMINAL_TABS)
  const [activeTerminalTab, setActiveTerminalTab] = useState(0)
  const [nextTabId, setNextTabId] = useState(4)

  // Unified ordered list of tabs opened via the + button.
  // Each entry: { type: 'terminal', id, label } | { type: 'ai-chat' }
  // Order reflects creation order, mixing terminal and chat tabs freely.
  const [dynamicTabs, setDynamicTabs] = useState([])
  const [activeEditorTab, setActiveEditorTab] = useState(0)
  const [nextSessionId, setNextSessionId] = useState(1)
  const [nextChatId, setNextChatId] = useState(1)

  const [plusTriggerRect, setPlusTriggerRect] = useState(null)
  const plusButtonRef = useRef(null)

  const baseEditorTabCount = BASE_EDITOR_TABS.length

  const editorTabs = useMemo(() => [
    ...BASE_EDITOR_TABS,
    ...dynamicTabs.map((t) =>
      t.type === 'terminal'
        ? { id: t.id, label: t.label, icon: 'toolwindows/terminal@20x20', closable: true }
        : { id: t.id, label: t.label, icon: 'aiAssistant/toolWindowChat@20x20', closable: true }
    ),
  ], [dynamicTabs])

  const editorTabContents = useMemo(() => {
    const contents = buildBaseEditorTabContents()
    for (const entry of dynamicTabs) {
      if (entry.type === 'terminal') {
        contents[entry.id] = {
          embeddedContent: (
            <TerminalEditorContent
              tab={{ label: entry.label, blocks: [], input: { path: '~/IdeaProjects/int-ui-design', branch: 'main' } }}
            />
          ),
          readOnly: true,
          showLineNumbers: false,
          showReaderMode: false,
        }
      } else {
        contents[entry.id] = {
          embeddedContent: <AiChatEditorContent />,
          readOnly: true,
          showLineNumbers: false,
          showReaderMode: false,
        }
      }
    }
    return contents
  }, [dynamicTabs])

  const handleEditorTabClose = useCallback((index) => {
    if (index < baseEditorTabCount) return
    const dynamicIndex = index - baseEditorTabCount
    setDynamicTabs((prev) => {
      const next = prev.filter((_, i) => i !== dynamicIndex)
      setActiveEditorTab((current) => {
        if (current === index) return Math.max(0, index - 1)
        if (current > index) return current - 1
        return Math.min(current, baseEditorTabCount + next.length - 1)
      })
      return next
    })
  }, [baseEditorTabCount])

  // Opens a new empty terminal session directly in the editor (not from tool window).
  const openTerminalInEditor = useCallback(() => {
    const id = `ijpl-plus-terminal-${nextSessionId}`
    const label = nextSessionId === 1 ? 'Local' : `Local (${nextSessionId})`
    setDynamicTabs((prev) => {
      const next = [...prev, { type: 'terminal', id, label }]
      setActiveEditorTab(baseEditorTabCount + next.length - 1)
      return next
    })
    setNextSessionId((n) => n + 1)
  }, [nextSessionId, baseEditorTabCount])

  const openAiChatInEditor = useCallback(() => {
    const id = `ijpl-plus-ai-chat-${nextChatId}`
    const label = nextChatId === 1 ? 'New Chat' : `New Chat (${nextChatId})`
    setDynamicTabs((prev) => {
      const next = [...prev, { type: 'ai-chat', id, label }]
      setActiveEditorTab(baseEditorTabCount + next.length - 1)
      return next
    })
    setNextChatId((n) => n + 1)
  }, [nextChatId, baseEditorTabCount])

  const handleTerminalTabAdd = useCallback(() => {
    setTerminalTabs((prev) => {
      const next = [...prev, buildNewTerminalTab(nextTabId)]
      setActiveTerminalTab(next.length - 1)
      return next
    })
    setNextTabId((n) => n + 1)
  }, [nextTabId])

  const handleTerminalTabClose = useCallback((index) => {
    setTerminalTabs((prev) => {
      const next = prev.filter((_, i) => i !== index)
      setActiveTerminalTab((current) => {
        if (next.length === 0) return 0
        if (current === index) return Math.max(0, index - 1)
        if (current > index) return current - 1
        return Math.min(current, next.length - 1)
      })
      return next
    })
  }, [])

  const editorTabsTrailing = useMemo(() => (
    <>
      <div ref={plusButtonRef} style={{ display: 'inline-flex' }}>
        <ToolbarIconButton
          icon="general/add"
          pressed={!!plusTriggerRect}
          tooltip="Open Tool Window Tab in Editor"
          onClick={() => setPlusTriggerRect(
            plusTriggerRect ? null : plusButtonRef.current?.getBoundingClientRect() ?? null
          )}
        />
      </div>
      <ToolbarIconButton
        icon="general/moreVertical"
        tooltip="Recent Files"
        onClick={() => {}}
      />
    </>
  ), [plusTriggerRect])

  return (
    <>
      <h2 className="section-heading">Editor Strip: + Button</h2>
      <p className="section-description">
        Press <strong>+</strong> in the editor tab strip to choose which tool window tab to open as an editor tab. The <strong>⋯</strong> button is the standard editor "Recent Files / More" control.
      </p>
      <TerminalMainWindow
        editorTabs={editorTabs}
        activeEditorTab={activeEditorTab}
        onEditorTabChange={setActiveEditorTab}
        onEditorTabClose={handleEditorTabClose}
        editorTabContents={editorTabContents}
        editorTabsTrailing={editorTabsTrailing}
        terminalTabs={terminalTabs}
        activeTerminalTab={activeTerminalTab}
        onTerminalTabChange={setActiveTerminalTab}
        onTerminalTabAdd={handleTerminalTabAdd}
        onTerminalTabClose={handleTerminalTabClose}
        terminalHeight={200}
        terminalActions={['more']}
        terminalExtraMoreMenuItems={[]}
        terminalHeaderContextMenuItems={[]}
        terminalExtraHeaderContextMenuItems={[]}
      />
      {plusTriggerRect && (
        <EditorStripPlusButtonDropdown
          triggerRect={plusTriggerRect}
          onClose={() => setPlusTriggerRect(null)}
          onOpenTerminal={openTerminalInEditor}
          onOpenAiChat={openAiChatInEditor}
        />
      )}
    </>
  )
}

// ── Drag Zone Experiment ─────────────────────────────────────────────────────
// Icon matching "general / openNewTab" from Figma (also used in LayoutManagementV2)
function IconOpenInEditor({ size = 32 }) {
  const scale = size / 16
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <g transform="translate(1, 3)">
        <path
          d="M6 1H2C1.44772 1 1 1.44772 1 2V8C1 8.55228 1.44772 9 2 9H10C10.5523 9 11 8.55228 11 8V6H12V8C12 9.10457 11.1046 10 10 10H2C0.895431 10 0 9.10457 0 8V2C0 0.964349 0.787223 0.113005 1.7959 0.0107422L2 0H6V1Z"
          fill="currentColor"
        />
      </g>
      <g transform="translate(9, 0)">
        <path
          d="M3.5 0C3.77614 0 4 0.223858 4 0.5V3H6.5C6.77614 3 7 3.22386 7 3.5C7 3.77614 6.77614 4 6.5 4H4V6.5C4 6.77614 3.77614 7 3.5 7C3.22386 7 3 6.77614 3 6.5V4H0.5C0.223858 4 0 3.77614 0 3.5C0 3.22386 0.223858 3 0.5 3H3V0.5C3 0.223858 3.22386 0 3.5 0Z"
          fill="currentColor"
        />
      </g>
    </svg>
  )
}

function DragZoneOverlay({ isHovering, blueTintIdle, label }) {
  const idleClass = blueTintIdle
    ? 'ijpl164145-drag-zone-inner--blue-tint-idle'
    : 'ijpl164145-drag-zone-inner--v1-idle'
  const idleFrameClass = blueTintIdle
    ? 'ijpl164145-drag-zone-frame--blue-tint-idle'
    : 'ijpl164145-drag-zone-frame--v1-idle'

  return (
    <div
      className={[
        'ijpl164145-drag-zone-frame',
        isHovering ? 'ijpl164145-drag-zone-frame--blue' : idleFrameClass,
      ].join(' ')}
    >
      <div
        className={[
          'ijpl164145-drag-zone-inner',
          isHovering ? 'ijpl164145-drag-zone-inner--blue' : idleClass,
        ].join(' ')}
      >
        <span className="ijpl164145-drag-zone-icon">
          <IconOpenInEditor size={24} />
        </span>
        <span className="ijpl164145-drag-zone-label">{label}</span>
      </div>
    </div>
  )
}

function DragZoneExperimentPrototypePage({ blueTintIdle = false }) {
  const {
    terminalTabs,
    activeTerminalTab,
    setActiveTerminalTab,
    editorTabs,
    activeEditorTab,
    setActiveEditorTab,
    editorTabContents,
    handleTerminalTabAdd,
    handleTerminalTabClose,
    handleTerminalTabReorder,
    handleTerminalTabMove,
    handleEditorTabClose,
    handleEditorTabReorder,
    handleEditorTabMove,
    moveTerminalTabToEditor,
    moveEditorTabToTerminal,
  } = useUnifiedPrototypeState()

  const [isDraggingTerminalTab, setIsDraggingTerminalTab] = useState(false)
  const [isDraggingEditorTerminalTab, setIsDraggingEditorTerminalTab] = useState(false)
  const [isHoveringEditorZone, setIsHoveringEditorZone] = useState(false)
  const [isHoveringTerminalZone, setIsHoveringTerminalZone] = useState(false)

  const outerWrapRef = useRef(null)
  const draggedTerminalIndexRef = useRef(null)
  const draggedEditorTerminalIndexRef = useRef(null)
  const editorAreaRectRef = useRef(null)
  const editorTabStripRectRef = useRef(null)
  const terminalPanelRectRef = useRef(null)
  const pendingDragDropRef = useRef(null)
  const [overlayStyle, setOverlayStyle] = useState(null)
  const [terminalOverlayStyle, setTerminalOverlayStyle] = useState(null)

  const handleDragStart = useCallback((event) => {
    const wrap = outerWrapRef.current
    if (!wrap) return
    const tabButton = event.target.closest('button.tab')
    if (!tabButton) return

    editorAreaRectRef.current = wrap.querySelector('.main-window-editor-area')?.getBoundingClientRect() ?? null
    editorTabStripRectRef.current = wrap.querySelector('.main-window-editor-tabs')?.getBoundingClientRect() ?? null
    terminalPanelRectRef.current = wrap.querySelector('.main-window-bottom-panel-wrap')?.getBoundingClientRect() ?? null

    const outerRect = wrap.getBoundingClientRect()

    const bottomPanel = wrap.querySelector('.main-window-bottom-panel-wrap')
    if (bottomPanel && bottomPanel.contains(tabButton)) {
      const buttons = Array.from(bottomPanel.querySelectorAll('button.tab'))
      const idx = buttons.indexOf(tabButton)
      if (idx >= 0) {
        draggedTerminalIndexRef.current = idx
        setIsDraggingTerminalTab(true)

        // Calculate editor area position + border-radius relative to the outer wrapper
        const editorEl = wrap.querySelector('.main-window-editor-area')
        if (editorEl) {
          const editorRect = editorEl.getBoundingClientRect()
          const borderRadius = window.getComputedStyle(editorEl).borderRadius || '0'
          setOverlayStyle({
            position: 'absolute',
            top: editorRect.top - outerRect.top,
            left: editorRect.left - outerRect.left,
            width: editorRect.width,
            height: editorRect.height,
            borderRadius,
            overflow: 'hidden',
            pointerEvents: 'none',
            zIndex: 10,
            display: 'flex',
          })
        }
      }
      return
    }

    const editorTabsHost = wrap.querySelector('.main-window-editor-tabs')
    if (editorTabsHost && editorTabsHost.contains(tabButton)) {
      const buttons = Array.from(editorTabsHost.querySelectorAll('button.tab'))
      const idx = buttons.indexOf(tabButton)
      if (idx >= 0 && editorTabs[idx]?.dragKind === 'toolwindow-hosted-in-editor') {
        draggedEditorTerminalIndexRef.current = idx
        setIsDraggingEditorTerminalTab(true)

        // Calculate terminal tool-window position + border-radius relative to the outer wrapper
        const terminalEl = wrap.querySelector('.main-window-bottom-panel-wrap .main-window-tool-window')
                        ?? wrap.querySelector('.main-window-bottom-panel-wrap')
        if (terminalEl) {
          const terminalRect = terminalEl.getBoundingClientRect()
          const borderRadius = window.getComputedStyle(terminalEl).borderRadius || '0'
          setTerminalOverlayStyle({
            position: 'absolute',
            top: terminalRect.top - outerRect.top,
            left: terminalRect.left - outerRect.left,
            width: terminalRect.width,
            height: terminalRect.height,
            borderRadius,
            overflow: 'hidden',
            pointerEvents: 'none',
            zIndex: 10,
            display: 'flex',
          })
        }
      }
    }
  }, [editorTabs])

  const clearDragState = useCallback(() => {
    setIsDraggingTerminalTab(false)
    setIsDraggingEditorTerminalTab(false)
    setIsHoveringEditorZone(false)
    setIsHoveringTerminalZone(false)
    setOverlayStyle(null)
    setTerminalOverlayStyle(null)
    draggedTerminalIndexRef.current = null
    draggedEditorTerminalIndexRef.current = null
    editorAreaRectRef.current = null
    editorTabStripRectRef.current = null
    terminalPanelRectRef.current = null
  }, [])

  useEffect(() => {
    function onDragEnd() {
      clearDragState()
      const op = pendingDragDropRef.current
      pendingDragDropRef.current = null
      op?.()
    }
    window.addEventListener('dragend', onDragEnd)
    return () => window.removeEventListener('dragend', onDragEnd)
  }, [clearDragState])

  const handleWrapDragOver = useCallback((event) => {
    const x = event.clientX
    const y = event.clientY

    if (isDraggingTerminalTab) {
      const inEditor = inRect(editorAreaRectRef.current, x, y)
      const inStrip = inRect(editorTabStripRectRef.current, x, y)
      const over = inEditor && !inStrip
      setIsHoveringEditorZone(over)
      if (over) {
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
      }
    }

    if (isDraggingEditorTerminalTab) {
      const over = inRect(terminalPanelRectRef.current, x, y)
      setIsHoveringTerminalZone(over)
      if (over) {
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
      }
    }
  }, [isDraggingTerminalTab, isDraggingEditorTerminalTab])

  const handleWrapDragLeave = useCallback((event) => {
    const wrap = outerWrapRef.current
    if (!wrap || (event.relatedTarget && wrap.contains(event.relatedTarget))) return
    setIsHoveringEditorZone(false)
    setIsHoveringTerminalZone(false)
  }, [])

  const handleWrapDrop = useCallback((event) => {
    const x = event.clientX
    const y = event.clientY

    if (isDraggingTerminalTab) {
      const inEditor = inRect(editorAreaRectRef.current, x, y)
      const inStrip = inRect(editorTabStripRectRef.current, x, y)
      if (inEditor && !inStrip) {
        event.preventDefault()
        const idx = draggedTerminalIndexRef.current
        if (idx != null) pendingDragDropRef.current = () => moveTerminalTabToEditor(idx)
      }
    }

    if (isDraggingEditorTerminalTab) {
      if (inRect(terminalPanelRectRef.current, x, y)) {
        event.preventDefault()
        const idx = draggedEditorTerminalIndexRef.current
        if (idx != null) pendingDragDropRef.current = () => moveEditorTabToTerminal(idx)
      }
    }
  }, [isDraggingTerminalTab, isDraggingEditorTerminalTab, moveTerminalTabToEditor, moveEditorTabToTerminal])

  const moveActiveTerminalTabToEditor = useCallback(() => {
    moveTerminalTabToEditor(activeTerminalTab)
  }, [moveTerminalTabToEditor, activeTerminalTab])

  const terminalContextMenuItems = useMemo(() => [
    {
      label: 'Open as Editor Tab',
      shortcut: '⌃⌥↑',
      icon: 'actions/moveToWindow',
      onClick: moveActiveTerminalTabToEditor,
    },
  ], [moveActiveTerminalTabToEditor])

  return (
    <>
      <h2 className="section-heading">Drag Zone Experiment</h2>
      <p className="section-description">
        Drop zone appears as soon as you start dragging a tab — neutral when dragging outside the target, active when hovering over it.
      </p>
      <div
        ref={outerWrapRef}
        className="ijpl164145-unified-outer"
        onDragStartCapture={handleDragStart}
        onDragOver={handleWrapDragOver}
        onDragLeave={handleWrapDragLeave}
        onDrop={handleWrapDrop}
      >
        <TerminalMainWindow
          editorTabs={editorTabs}
          activeEditorTab={activeEditorTab}
          onEditorTabChange={setActiveEditorTab}
          onEditorTabClose={handleEditorTabClose}
          onEditorTabReorder={handleEditorTabReorder}
          onEditorTabMove={handleEditorTabMove}
          editorTabsReorderable
          editorSurfaceId={DRAG_EDITOR_SURFACE_ID}
          editorTabContents={editorTabContents}
          terminalTabs={terminalTabs}
          activeTerminalTab={activeTerminalTab}
          onTerminalTabChange={setActiveTerminalTab}
          onTerminalTabAdd={handleTerminalTabAdd}
          onTerminalTabClose={handleTerminalTabClose}
          onTerminalTabReorder={handleTerminalTabReorder}
          onTerminalTabMove={handleTerminalTabMove}
          terminalTabsReorderable
          terminalSurfaceId={DRAG_TERMINAL_SURFACE_ID}
          terminalHeight={200}
          terminalActions={['more']}
          terminalExtraMoreMenuItems={[]}
          terminalHeaderContextMenuItems={terminalContextMenuItems}
          terminalExtraHeaderContextMenuItems={[]}
        />
        {isDraggingTerminalTab && overlayStyle && (
          <div style={overlayStyle}>
            <DragZoneOverlay isHovering={isHoveringEditorZone} blueTintIdle={blueTintIdle} label="Move to Editor" />
          </div>
        )}
        {isDraggingEditorTerminalTab && terminalOverlayStyle && (
          <div style={terminalOverlayStyle}>
            <DragZoneOverlay isHovering={isHoveringTerminalZone} blueTintIdle={blueTintIdle} label="Move to Terminal" />
          </div>
        )}
      </div>
    </>
  )
}

// ── Agreed Solution ───────────────────────────────────────────────────────────

function useAgreedSolutionState({ vcsPanelRef } = {}) {
  const [terminalTabs, setTerminalTabs] = useState(INITIAL_TERMINAL_TABS.map(buildDragEnabledTerminalTab))
  const [activeTerminalTab, setActiveTerminalTab] = useState(0)
  const [vcsBottomTabs, setVcsBottomTabs] = useState(INITIAL_VCS_TABS)
  const [activeVcsTab, setActiveVcsTab] = useState(0)
  const [editorTabs, setEditorTabs] = useState(BASE_EDITOR_TABS)
  const [activeEditorTab, setActiveEditorTab] = useState(0)
  const [nextTabId, setNextTabId] = useState(4)
  const [nextSessionId, setNextSessionId] = useState(1)
  const [nextChatId, setNextChatId] = useState(1)
  const [nextVcsId, setNextVcsId] = useState(1)

  const editorTabContents = useMemo(() => {
    const contents = {}
    for (const tab of editorTabs) {
      if (tab.dragKind === 'toolwindow-hosted-in-editor' && tab.originSurfaceId === DRAG_VCS_SURFACE_ID) {
        contents[tab.id] = {
          embeddedContent: <VcsEditorContent />,
          readOnly: true, showLineNumbers: false, showReaderMode: false,
        }
      } else if (tab.dragKind === 'toolwindow-hosted-in-editor' && tab.terminalTab) {
        contents[tab.id] = {
          embeddedContent: <TerminalEditorContent tab={tab.terminalTab} />,
          readOnly: true, showLineNumbers: false, showReaderMode: false,
        }
      } else if (tab.plusKind === 'terminal') {
        contents[tab.id] = {
          embeddedContent: (
            <TerminalEditorContent
              tab={{ label: tab.label, blocks: [], input: { path: '~/IdeaProjects/int-ui-design', branch: 'main' } }}
            />
          ),
          readOnly: true, showLineNumbers: false, showReaderMode: false,
        }
      } else if (tab.plusKind === 'vcs') {
        contents[tab.id] = {
          embeddedContent: <VcsEditorContent />,
          readOnly: true, showLineNumbers: false, showReaderMode: false,
        }
      } else if (tab.plusKind === 'ai-chat') {
        contents[tab.id] = {
          embeddedContent: <AiChatEditorContent />,
          readOnly: true, showLineNumbers: false, showReaderMode: false,
        }
      } else if (DEFAULT_EDITOR_TAB_CONTENTS[tab.id]) {
        contents[tab.id] = DEFAULT_EDITOR_TAB_CONTENTS[tab.id]
      }
    }
    return contents
  }, [editorTabs])

  const handleEditorTabClose = useCallback((index) => {
    setEditorTabs((prev) => {
      const next = prev.filter((_, tabIndex) => tabIndex !== index)
      setActiveEditorTab((current) => {
        if (next.length === 0) return 0
        if (current === index) return Math.max(0, Math.min(index - 1, next.length - 1))
        if (current > index) return current - 1
        return Math.min(current, next.length - 1)
      })
      return next
    })
  }, [])

  const handleEditorTabReorder = useCallback(({ fromIndex, toIndex }) => {
    setEditorTabs((prev) => reorderTabs(prev, fromIndex, toIndex))
    setActiveEditorTab((current) => getReorderedActiveIndex(current, fromIndex, toIndex))
  }, [])

  const handleTerminalTabReorder = useCallback(({ fromIndex, toIndex }) => {
    setTerminalTabs((prev) => reorderTabs(prev, fromIndex, toIndex))
    setActiveTerminalTab((current) => getReorderedActiveIndex(current, fromIndex, toIndex))
  }, [])

  const handleTerminalTabAdd = useCallback(() => {
    setTerminalTabs((prev) => {
      const next = [...prev, buildDragEnabledTerminalTab(buildNewTerminalTab(nextTabId))]
      setActiveTerminalTab(next.length - 1)
      return next
    })
    setNextTabId((value) => value + 1)
  }, [nextTabId])

  const handleTerminalTabClose = useCallback((index) => {
    setTerminalTabs((prev) => {
      const next = prev.filter((_, tabIndex) => tabIndex !== index)
      setActiveTerminalTab((current) => {
        if (next.length === 0) return 0
        if (current === index) return Math.max(0, Math.min(index - 1, next.length - 1))
        if (current > index) return current - 1
        return Math.min(current, next.length - 1)
      })
      return next
    })
  }, [])

  const handleEditorTabMove = useCallback(({ tab, fromSurfaceId, fromIndex, toIndex }) => {
    if (fromSurfaceId === DRAG_TERMINAL_SURFACE_ID) {
      setTerminalTabs((prev) => {
        const next = prev.filter((_, index) => index !== fromIndex)
        setActiveTerminalTab((current) => {
          if (next.length === 0) return 0
          if (current === fromIndex) return Math.min(fromIndex, next.length - 1)
          if (current > fromIndex) return current - 1
          return Math.min(current, next.length - 1)
        })
        return next
      })
      setEditorTabs((prev) => {
        const next = [...prev]
        next.splice(toIndex, 0, buildHostedEditorTerminalTab(tab))
        return next
      })
      setActiveEditorTab(toIndex)
    } else if (fromSurfaceId === DRAG_VCS_SURFACE_ID) {
      setVcsBottomTabs((prev) => {
        const filtered = prev.filter((_, index) => index !== fromIndex)
        const next = filtered.length === 0 ? [createDefaultVcsTab()] : filtered
        setActiveVcsTab(0)
        if (filtered.length === 0) vcsPanelRef?.current?.closeVcsPanel()
        return next
      })
      setEditorTabs((prev) => {
        const next = [...prev]
        next.splice(toIndex, 0, buildHostedEditorVcsTab(tab))
        return next
      })
      setActiveEditorTab(toIndex)
    }
  }, [])

  const handleTerminalTabMove = useCallback(({ tab, fromSurfaceId, fromIndex, toIndex }) => {
    if (fromSurfaceId !== DRAG_EDITOR_SURFACE_ID) return
    setEditorTabs((prev) => {
      const next = prev.filter((_, index) => index !== fromIndex)
      setActiveEditorTab((current) => {
        if (next.length === 0) return 0
        if (current === fromIndex) return Math.max(0, Math.min(fromIndex - 1, next.length - 1))
        if (current > fromIndex) return current - 1
        return Math.min(current, next.length - 1)
      })
      return next
    })
    setTerminalTabs((prev) => {
      const next = [...prev]
      next.splice(toIndex, 0, buildTerminalTabFromHostedEditorTab(tab))
      return next
    })
    setActiveTerminalTab(toIndex)
  }, [])

  const handleVcsTabReorder = useCallback(({ fromIndex, toIndex }) => {
    setVcsBottomTabs((prev) => reorderTabs(prev, fromIndex, toIndex))
    setActiveVcsTab((current) => getReorderedActiveIndex(current, fromIndex, toIndex))
  }, [])

  const handleVcsTabMove = useCallback(({ tab, fromSurfaceId, fromIndex, toIndex }) => {
    if (fromSurfaceId !== DRAG_EDITOR_SURFACE_ID) return
    setEditorTabs((prev) => {
      const next = prev.filter((_, index) => index !== fromIndex)
      setActiveEditorTab((current) => {
        if (next.length === 0) return 0
        if (current === fromIndex) return Math.max(0, Math.min(fromIndex - 1, next.length - 1))
        if (current > fromIndex) return current - 1
        return Math.min(current, next.length - 1)
      })
      return next
    })
    setVcsBottomTabs((prev) => {
      const returnedTab = buildVcsTabFromHostedEditorTab(tab)
      const defaultIdx = prev.findIndex(t => t.isDefault)
      if (defaultIdx >= 0) {
        const next = [...prev]
        next[defaultIdx] = returnedTab
        setActiveVcsTab(defaultIdx)
        return next
      }
      const next = [...prev]
      next.splice(Math.min(toIndex, next.length), 0, returnedTab)
      setActiveVcsTab(Math.min(toIndex, next.length - 1))
      return next
    })
    vcsPanelRef?.current?.openVcsPanel()
  }, [vcsPanelRef])

  const moveTerminalTabToEditor = useCallback((tabIndex) => {
    const tab = terminalTabs[tabIndex]
    if (!tab) return
    setTerminalTabs((prevTerminal) => {
      const nextTerminal = prevTerminal.filter((_, i) => i !== tabIndex)
      setActiveTerminalTab((current) => {
        if (nextTerminal.length === 0) return 0
        if (current === tabIndex) return Math.min(tabIndex, nextTerminal.length - 1)
        if (current > tabIndex) return current - 1
        return current
      })
      return nextTerminal
    })
    setEditorTabs((prevEditor) => {
      const next = [...prevEditor, buildHostedEditorTerminalTab(tab)]
      setActiveEditorTab(next.length - 1)
      return next
    })
  }, [terminalTabs])

  const moveEditorTabToTerminal = useCallback((editorIndex) => {
    const tab = editorTabs[editorIndex]
    if (!tab || tab.dragKind !== 'toolwindow-hosted-in-editor') return
    setEditorTabs((prevEditor) => {
      const nextEditor = prevEditor.filter((_, i) => i !== editorIndex)
      setActiveEditorTab((current) => {
        if (nextEditor.length === 0) return 0
        if (current === editorIndex) return Math.max(0, Math.min(editorIndex - 1, nextEditor.length - 1))
        if (current > editorIndex) return current - 1
        return current
      })
      return nextEditor
    })
    setTerminalTabs((prevTerminal) => {
      const next = [...prevTerminal, buildTerminalTabFromHostedEditorTab(tab)]
      setActiveTerminalTab(next.length - 1)
      return next
    })
  }, [editorTabs])

  const moveVcsTabToEditor = useCallback((tabIndex) => {
    const tab = vcsBottomTabs[tabIndex]
    if (!tab) return
    setVcsBottomTabs((prev) => {
      const filtered = prev.filter((_, i) => i !== tabIndex)
      const next = filtered.length === 0 ? [createDefaultVcsTab()] : filtered
      setActiveVcsTab(0)
      if (filtered.length === 0) vcsPanelRef?.current?.closeVcsPanel()
      return next
    })
    setEditorTabs((prevEditor) => {
      const next = [...prevEditor, buildHostedEditorVcsTab(tab)]
      setActiveEditorTab(next.length - 1)
      return next
    })
  }, [vcsBottomTabs, vcsPanelRef])

  const moveEditorTabToVcs = useCallback((editorIndex) => {
    const tab = editorTabs[editorIndex]
    if (!tab || tab.originSurfaceId !== DRAG_VCS_SURFACE_ID) return
    setEditorTabs((prevEditor) => {
      const nextEditor = prevEditor.filter((_, i) => i !== editorIndex)
      setActiveEditorTab((current) => {
        if (nextEditor.length === 0) return 0
        if (current === editorIndex) return Math.max(0, Math.min(editorIndex - 1, nextEditor.length - 1))
        if (current > editorIndex) return current - 1
        return current
      })
      return nextEditor
    })
    setVcsBottomTabs((prev) => {
      const returnedTab = buildVcsTabFromHostedEditorTab(tab)
      const defaultIdx = prev.findIndex(t => t.isDefault)
      if (defaultIdx >= 0) {
        const next = [...prev]
        next[defaultIdx] = returnedTab
        setActiveVcsTab(defaultIdx)
        return next
      }
      const next = [...prev, returnedTab]
      setActiveVcsTab(next.length - 1)
      return next
    })
    vcsPanelRef?.current?.openVcsPanel()
  }, [editorTabs, vcsPanelRef])

  const openTerminalInEditor = useCallback(() => {
    const id = `ijpl-agreed-terminal-${nextSessionId}`
    const label = nextSessionId === 1 ? 'Local' : `Local (${nextSessionId})`
    setEditorTabs((prev) => {
      const next = [...prev, { id, label, icon: 'toolwindows/terminal@20x20', closable: true, plusKind: 'terminal' }]
      setActiveEditorTab(next.length - 1)
      return next
    })
    setNextSessionId((n) => n + 1)
  }, [nextSessionId])

  const openAiChatInEditor = useCallback(() => {
    const id = `ijpl-agreed-ai-chat-${nextChatId}`
    const label = nextChatId === 1 ? 'New Chat' : `New Chat (${nextChatId})`
    setEditorTabs((prev) => {
      const next = [...prev, { id, label, icon: 'aiAssistant/toolWindowChat@20x20', closable: true, plusKind: 'ai-chat' }]
      setActiveEditorTab(next.length - 1)
      return next
    })
    setNextChatId((n) => n + 1)
  }, [nextChatId])

  const openVcsInEditor = useCallback(() => {
    const id = `ijpl-agreed-vcs-${nextVcsId}`
    const label = nextVcsId === 1 ? 'Git Log' : `Git Log (${nextVcsId})`
    setEditorTabs((prev) => {
      const next = [...prev, { id, label, icon: 'toolwindows/vcs@20x20', closable: true, plusKind: 'vcs' }]
      setActiveEditorTab(next.length - 1)
      return next
    })
    setNextVcsId((n) => n + 1)
  }, [nextVcsId])

  const restoreDefaultVcsTab = useCallback(() => {
    setVcsBottomTabs(INITIAL_VCS_TABS)
    setActiveVcsTab(0)
  }, [])

  return {
    terminalTabs, activeTerminalTab, setActiveTerminalTab,
    vcsBottomTabs, activeVcsTab, setActiveVcsTab,
    editorTabs, activeEditorTab, setActiveEditorTab,
    editorTabContents,
    handleTerminalTabAdd, handleTerminalTabClose, handleTerminalTabReorder, handleTerminalTabMove,
    handleVcsTabReorder, handleVcsTabMove,
    handleEditorTabClose, handleEditorTabReorder, handleEditorTabMove,
    moveTerminalTabToEditor, moveEditorTabToTerminal,
    moveVcsTabToEditor, moveEditorTabToVcs,
    openTerminalInEditor, openAiChatInEditor, openVcsInEditor,
    restoreDefaultVcsTab,
  }
}

function AgreedSolutionUnifiedPlusPrototypePage({ useGenericReturnLabel = false } = {}) {
  const terminalWindowRef = useRef(null)

  const {
    terminalTabs,
    activeTerminalTab,
    setActiveTerminalTab,
    vcsBottomTabs,
    activeVcsTab,
    setActiveVcsTab,
    editorTabs,
    activeEditorTab,
    setActiveEditorTab,
    editorTabContents,
    handleTerminalTabAdd,
    handleTerminalTabClose,
    handleTerminalTabReorder,
    handleTerminalTabMove,
    handleVcsTabReorder,
    handleVcsTabMove,
    handleEditorTabClose,
    handleEditorTabReorder,
    handleEditorTabMove,
    moveTerminalTabToEditor,
    moveEditorTabToTerminal,
    moveVcsTabToEditor,
    moveEditorTabToVcs,
    openTerminalInEditor,
    openAiChatInEditor,
    openVcsInEditor,
    restoreDefaultVcsTab,
  } = useAgreedSolutionState({ vcsPanelRef: terminalWindowRef })

  const [isDraggingBottomPanelTab, setIsDraggingBottomPanelTab] = useState(false)
  const [isDraggingEditorToolWindowTab, setIsDraggingEditorToolWindowTab] = useState(false)
  const [isHoveringEditorZone, setIsHoveringEditorZone] = useState(false)
  const [isHoveringTerminalZone, setIsHoveringTerminalZone] = useState(false)
  const outerWrapRef = useRef(null)
  const [editorTabContextMenu, setEditorTabContextMenu] = useState(null)
  const [vcsContextMenu, setVcsContextMenu] = useState(null)
  const [plusTriggerRect, setPlusTriggerRect] = useState(null)
  const plusButtonRef = useRef(null)
  const lastFocusedBottomPanelRef = useRef('terminal')

  const draggedBottomTabIndexRef = useRef(null)
  const draggedBottomTabTypeRef = useRef(null)
  const draggedEditorToolWindowTabIndexRef = useRef(null)
  const editorAreaRectRef = useRef(null)
  const editorTabStripRectRef = useRef(null)
  const terminalPanelRectRef = useRef(null)
  const pendingDragDropRef = useRef(null)

  const handleDragStart = useCallback((event) => {
    const wrap = outerWrapRef.current
    if (!wrap) return
    const tabButton = event.target.closest('button.tab')
    if (!tabButton) return

    editorAreaRectRef.current = wrap.querySelector('.main-window-editor-area')?.getBoundingClientRect() ?? null
    editorTabStripRectRef.current = wrap.querySelector('.main-window-editor-tabs')?.getBoundingClientRect() ?? null
    terminalPanelRectRef.current = wrap.querySelector('.main-window-bottom-panel-wrap')?.getBoundingClientRect() ?? null

    const bottomPanel = wrap.querySelector('.main-window-bottom-panel-wrap')
    if (bottomPanel && bottomPanel.contains(tabButton)) {
      const buttons = Array.from(bottomPanel.querySelectorAll('button.tab'))
      const idx = buttons.indexOf(tabButton)
      if (idx >= 0) {
        const vcsWindow = bottomPanel.querySelector('.vcs-log-window')
        const type = vcsWindow && vcsWindow.contains(tabButton) ? 'vcs' : 'terminal'
        draggedBottomTabIndexRef.current = idx
        draggedBottomTabTypeRef.current = type
        setIsDraggingBottomPanelTab(true)
      }
      return
    }

    const editorTabsHost = wrap.querySelector('.main-window-editor-tabs')
    if (editorTabsHost && editorTabsHost.contains(tabButton)) {
      const buttons = Array.from(editorTabsHost.querySelectorAll('button.tab'))
      const idx = buttons.indexOf(tabButton)
      if (idx >= 0 && editorTabs[idx]?.dragKind === 'toolwindow-hosted-in-editor') {
        draggedEditorToolWindowTabIndexRef.current = idx
        setIsDraggingEditorToolWindowTab(true)
      }
    }
  }, [editorTabs])

  const clearDragState = useCallback(() => {
    setIsDraggingBottomPanelTab(false)
    setIsDraggingEditorToolWindowTab(false)
    setIsHoveringEditorZone(false)
    setIsHoveringTerminalZone(false)
    draggedBottomTabIndexRef.current = null
    draggedBottomTabTypeRef.current = null
    draggedEditorToolWindowTabIndexRef.current = null
    editorAreaRectRef.current = null
    editorTabStripRectRef.current = null
    terminalPanelRectRef.current = null
  }, [])

  useEffect(() => {
    function onDragEnd() {
      clearDragState()
      const op = pendingDragDropRef.current
      pendingDragDropRef.current = null
      op?.()
    }
    window.addEventListener('dragend', onDragEnd)
    return () => window.removeEventListener('dragend', onDragEnd)
  }, [clearDragState])

  const handleWrapDragOver = useCallback((event) => {
    const x = event.clientX
    const y = event.clientY

    if (isDraggingBottomPanelTab) {
      const inEditor = inRect(editorAreaRectRef.current, x, y)
      const inStrip = inRect(editorTabStripRectRef.current, x, y)
      const over = inEditor && !inStrip
      setIsHoveringEditorZone(over)
      if (over) {
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
      }
    }

    if (isDraggingEditorToolWindowTab) {
      const over = inRect(terminalPanelRectRef.current, x, y)
      setIsHoveringTerminalZone(over)
      if (over) {
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
      }
    }
  }, [isDraggingBottomPanelTab, isDraggingEditorToolWindowTab])

  const handleWrapDragLeave = useCallback((event) => {
    const wrap = outerWrapRef.current
    if (!wrap || (event.relatedTarget && wrap.contains(event.relatedTarget))) return
    setIsHoveringEditorZone(false)
    setIsHoveringTerminalZone(false)
  }, [])

  const handleWrapDrop = useCallback((event) => {
    const x = event.clientX
    const y = event.clientY

    if (isDraggingBottomPanelTab) {
      const inEditor = inRect(editorAreaRectRef.current, x, y)
      const inStrip = inRect(editorTabStripRectRef.current, x, y)
      if (inEditor && !inStrip) {
        event.preventDefault()
        const idx = draggedBottomTabIndexRef.current
        const type = draggedBottomTabTypeRef.current
        if (idx != null) {
          pendingDragDropRef.current = type === 'vcs'
            ? () => moveVcsTabToEditor(idx)
            : () => moveTerminalTabToEditor(idx)
        }
      }
    }

    if (isDraggingEditorToolWindowTab) {
      if (inRect(terminalPanelRectRef.current, x, y)) {
        event.preventDefault()
        const idx = draggedEditorToolWindowTabIndexRef.current
        if (idx != null) {
          const tab = editorTabs[idx]
          pendingDragDropRef.current = tab?.originSurfaceId === DRAG_VCS_SURFACE_ID
            ? () => moveEditorTabToVcs(idx)
            : () => moveEditorTabToTerminal(idx)
        }
      }
    }
  }, [isDraggingBottomPanelTab, isDraggingEditorToolWindowTab, moveTerminalTabToEditor, moveEditorTabToTerminal, moveVcsTabToEditor, moveEditorTabToVcs, editorTabs])

  const moveActiveBottomTabToEditor = useCallback(() => {
    if (lastFocusedBottomPanelRef.current === 'vcs') {
      moveVcsTabToEditor(activeVcsTab)
    } else {
      moveTerminalTabToEditor(activeTerminalTab)
    }
  }, [moveTerminalTabToEditor, activeTerminalTab, moveVcsTabToEditor, activeVcsTab])

  useEffect(() => {
    function onKeyDown(e) {
      if (e.ctrlKey && e.altKey && e.key === 'ArrowUp') {
        e.preventDefault()
        moveActiveBottomTabToEditor()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [moveActiveBottomTabToEditor])

  const handleWrapContextMenu = useCallback((event) => {
    const tabButton = event.target.closest('button.tab')
    if (!tabButton) return

    const wrap = event.currentTarget
    const editorTabsHost = wrap.querySelector('.main-window-editor-tabs')
    const bottomPanelWrap = wrap.querySelector('.main-window-bottom-panel-wrap')

    if (editorTabsHost && editorTabsHost.contains(tabButton)) {
      const buttons = Array.from(editorTabsHost.querySelectorAll('button.tab'))
      const clickedIndex = buttons.indexOf(tabButton)
      const clickedTab = editorTabs[clickedIndex]
      if (!clickedTab || clickedTab.dragKind !== 'toolwindow-hosted-in-editor') return
      event.preventDefault()
      setActiveEditorTab(clickedIndex)
      setEditorTabContextMenu({
        x: event.clientX,
        y: event.clientY,
        editorIndex: clickedIndex,
        isVcs: clickedTab.originSurfaceId === DRAG_VCS_SURFACE_ID,
      })
      return
    }

    if (bottomPanelWrap && bottomPanelWrap.contains(tabButton)) {
      const vcsWindow = bottomPanelWrap.querySelector('.vcs-log-window')
      if (vcsWindow && vcsWindow.contains(tabButton)) {
        const buttons = Array.from(vcsWindow.querySelectorAll('button.tab'))
        const clickedIndex = buttons.indexOf(tabButton)
        if (clickedIndex < 0) return
        event.preventDefault()
        setActiveVcsTab(clickedIndex)
        setVcsContextMenu({
          x: event.clientX,
          y: event.clientY,
          vcsTabIndex: clickedIndex,
        })
      }
    }
  }, [editorTabs, setActiveEditorTab, setActiveVcsTab])

  const terminalContextMenuItems = useMemo(() => [
    { label: 'Close All Tabs' },
    { label: 'Close Other Tabs' },
    { type: 'separator' },
    {
      label: 'Move Tab to Editor',
      shortcut: '⌃O',
      icon: 'actions/moveToWindow',
      onClick: () => {
        lastFocusedBottomPanelRef.current = 'terminal'
        moveTerminalTabToEditor(activeTerminalTab)
      },
    },
    { type: 'separator' },
    { label: 'Select Next Tab', shortcut: '⇧⌘]' },
    { label: 'Select Previous Tab', shortcut: '⇧⌘[' },
  ], [moveTerminalTabToEditor, activeTerminalTab])

  const wrapClassName = [
    isHoveringEditorZone
      ? 'ijpl164145-main-window-wrap--drag-active'
      : isDraggingBottomPanelTab
        ? 'ijpl164145-main-window-wrap--drag-hint'
        : '',
    isHoveringTerminalZone
      ? 'ijpl164145-main-window-wrap--editor-drag-active'
      : isDraggingEditorToolWindowTab
        ? 'ijpl164145-main-window-wrap--editor-drag-hint'
        : '',
  ].filter(Boolean).join(' ')

  const bottomPanelVcsOverride = useCallback((id, ctx) => {
    if (id !== 'git') return null
    return (
      <VCSLogWindow
        tabs={vcsBottomTabs}
        activeTab={activeVcsTab}
        onTabChange={setActiveVcsTab}
        onTabReorder={handleVcsTabReorder}
        onTabMove={handleVcsTabMove}
        tabSurfaceId={DRAG_VCS_SURFACE_ID}
        tabSurfaceType="toolwindow"
        focused={ctx.focusedPanel === 'bottom'}
        onFocus={() => {
          ctx.setFocusedPanel('bottom')
          lastFocusedBottomPanelRef.current = 'vcs'
        }}
        onActionClick={(action) => { if (action === 'minimize') ctx.setShowBottomPanel(false) }}
        layoutMode="docked"
        className="main-window-tool-window main-window-tool-window-bottom"
      />
    )
  }, [vcsBottomTabs, activeVcsTab, setActiveVcsTab, handleVcsTabReorder, handleVcsTabMove])

  const editorTabsTrailing = useMemo(() => (
    <>
      <div ref={plusButtonRef} style={{ display: 'inline-flex' }}>
        <ToolbarIconButton
          icon="general/add"
          dropdown
          pressed={!!plusTriggerRect}
          tooltip="Open Tool Window Tab in Editor"
          onClick={() => setPlusTriggerRect(
            plusTriggerRect ? null : plusButtonRef.current?.getBoundingClientRect() ?? null
          )}
        />
      </div>
      <ToolbarIconButton
        icon="general/moreVertical"
        tooltip="Recent Files"
        onClick={() => {}}
      />
    </>
  ), [plusTriggerRect])

  return (
    <>
      <h2 className="section-heading">Agreed Solution: Unified (Drag + Menu) + Editor Toolbar: Plus Button</h2>
      <p className="section-description">
        Drag a Terminal or Git tab onto the editor, right-click it and choose "Move Tab to Editor", or press <strong>⌃O</strong>. <strong>Terminal:</strong> the session moves — TW tab disappears. <strong>Git Log:</strong> the view moves — if no other tabs remain, the TW closes. Return any editor tab via right-click or drag it back.
      </p>
      <div
        ref={outerWrapRef}
        className="ijpl164145-unified-outer"
        onDragStartCapture={handleDragStart}
        onDragOver={handleWrapDragOver}
        onDragLeave={handleWrapDragLeave}
        onDrop={handleWrapDrop}
      >
        <TerminalMainWindow
          editorTabs={editorTabs}
          activeEditorTab={activeEditorTab}
          onEditorTabChange={setActiveEditorTab}
          onEditorTabClose={handleEditorTabClose}
          onEditorTabReorder={handleEditorTabReorder}
          onEditorTabMove={handleEditorTabMove}
          editorTabsReorderable
          editorSurfaceId={DRAG_EDITOR_SURFACE_ID}
          editorTabContents={editorTabContents}
          editorTabsTrailing={editorTabsTrailing}
          terminalTabs={terminalTabs}
          activeTerminalTab={activeTerminalTab}
          onTerminalTabChange={(idx) => {
            setActiveTerminalTab(idx)
            lastFocusedBottomPanelRef.current = 'terminal'
          }}
          onTerminalTabAdd={handleTerminalTabAdd}
          onTerminalTabClose={handleTerminalTabClose}
          onTerminalTabReorder={handleTerminalTabReorder}
          onTerminalTabMove={handleTerminalTabMove}
          terminalTabsReorderable
          terminalSurfaceId={DRAG_TERMINAL_SURFACE_ID}
          terminalHeight={200}
          terminalActions={['more']}
          terminalExtraMoreMenuItems={[]}
          terminalHeaderContextMenuItems={terminalContextMenuItems}
          terminalExtraHeaderContextMenuItems={[]}
          wrapClassName={wrapClassName}
          onEditorTabsContextMenu={handleWrapContextMenu}
          bottomPanelContentOverride={bottomPanelVcsOverride}
          ref={terminalWindowRef}
        />
      </div>
      {editorTabContextMenu && (
        <>
          <div className="ijpl164145-context-overlay" onClick={() => setEditorTabContextMenu(null)} />
          <div
            className="ijpl164145-editor-tab-popup"
            style={{ left: editorTabContextMenu.x, top: editorTabContextMenu.y }}
          >
            <Popup visible>
              <PopupCell onClick={() => setEditorTabContextMenu(null)}>Close All Tabs</PopupCell>
              <PopupCell onClick={() => setEditorTabContextMenu(null)}>Close Other Tabs</PopupCell>
              <PopupCell type="separator" />
              <PopupCell
                icon="general/openInToolWindow"
                shortcut="⌃O"
                onClick={() => {
                  if (editorTabContextMenu.isVcs) {
                    moveEditorTabToVcs(editorTabContextMenu.editorIndex)
                  } else {
                    moveEditorTabToTerminal(editorTabContextMenu.editorIndex)
                  }
                  setEditorTabContextMenu(null)
                }}
              >
                {useGenericReturnLabel
                  ? 'Return Tab to Tool Window'
                  : (editorTabContextMenu.isVcs ? 'Return Tab to VCS Log' : 'Return Tab to Terminal')}
              </PopupCell>
              <PopupCell type="separator" />
              <PopupCell shortcut="⇧⌘]" onClick={() => setEditorTabContextMenu(null)}>Select Next Tab</PopupCell>
              <PopupCell shortcut="⇧⌘[" onClick={() => setEditorTabContextMenu(null)}>Select Previous Tab</PopupCell>
            </Popup>
          </div>
        </>
      )}
      {vcsContextMenu && (
        <>
          <div className="ijpl164145-context-overlay" onClick={() => setVcsContextMenu(null)} />
          <div
            className="ijpl164145-editor-tab-popup"
            style={{ left: vcsContextMenu.x, top: vcsContextMenu.y }}
          >
            <Popup visible>
              <PopupCell onClick={() => setVcsContextMenu(null)}>Close All Tabs</PopupCell>
              <PopupCell onClick={() => setVcsContextMenu(null)}>Close Other Tabs</PopupCell>
              <PopupCell type="separator" />
              <PopupCell
                icon="actions/moveToWindow"
                shortcut="⌃O"
                onClick={() => {
                  moveVcsTabToEditor(vcsContextMenu.vcsTabIndex)
                  setVcsContextMenu(null)
                }}
              >
                Move Tab to Editor
              </PopupCell>
              <PopupCell type="separator" />
              <PopupCell shortcut="⇧⌘]" onClick={() => setVcsContextMenu(null)}>Select Next Tab</PopupCell>
              <PopupCell shortcut="⇧⌘[" onClick={() => setVcsContextMenu(null)}>Select Previous Tab</PopupCell>
            </Popup>
          </div>
        </>
      )}
      {plusTriggerRect && (
        <EditorStripPlusButtonDropdown
          triggerRect={plusTriggerRect}
          onClose={() => setPlusTriggerRect(null)}
          onOpenTerminal={openTerminalInEditor}
          onOpenVcs={openVcsInEditor}
          onOpenAiChat={openAiChatInEditor}
        />
      )}
    </>
  )
}

function AgreedSolutionLayoutManagementV2PrototypePage() {
  return <LayoutManagementV2PrototypePage />
}

function OverviewPage() {
  return (
    <div className="markdown-page">
      <ReactMarkdown remarkPlugins={[remarkBreaks]}>{overviewMd}</ReactMarkdown>
    </div>
  )
}

// ── Flow Pages ────────────────────────────────────────────────────────────────
// Static snapshot renders driven by a `phase` index.
// Each component is imported by IJPL164145Prototype.jsx and used with DemoPlayer
// (controlled mode, URL-driven step via ?step=N query param).

function ContextMenuFlowPage({ phase = 0 }) {
  const terminalTabsAll = INITIAL_TERMINAL_TABS.map(buildDragEnabledTerminalTab)
  const terminalTabsAfterMove = INITIAL_TERMINAL_TABS.slice(1).map(buildDragEnabledTerminalTab)

  const backendEditorTab = {
    id: 'ijpl-flow-cm-backend',
    label: 'backend',
    icon: 'toolwindows/terminal@20x20',
    closable: true,
  }

  const editorTabsAfterMove = [...BASE_EDITOR_TABS, backendEditorTab]

  const editorContentsInitial = buildBaseEditorTabContents(BASE_EDITOR_TABS)
  const editorContentsAfterMove = {
    ...buildBaseEditorTabContents(BASE_EDITOR_TABS),
    [backendEditorTab.id]: {
      embeddedContent: <TerminalEditorContent tab={INITIAL_TERMINAL_TABS[0]} />,
      readOnly: true,
      showLineNumbers: false,
      showReaderMode: false,
    },
  }

  // Phases 0–1: backend still in terminal. Phases 2–3: backend in editor.
  const inTerminal = phase <= 1

  // Measure the target tab's position so the popup overlay sits exactly under it.
  const outerRef = useRef(null)
  const [popupStyle, setPopupStyle] = useState(null)

  useLayoutEffect(() => {
    if (phase !== 1 && phase !== 3) {
      setPopupStyle(null)
      return
    }
    const outer = outerRef.current
    if (!outer) return

    // data-tab-id is set by TabBar on every tab element.
    const tabSelector = phase === 1
      ? '[data-tab-id="backend"]'
      : '[data-tab-id="ijpl-flow-cm-backend"]'

    const measure = () => {
      const tabEl = outer.querySelector(tabSelector)
      if (!tabEl) return
      const outerRect = outer.getBoundingClientRect()
      const tabRect  = tabEl.getBoundingClientRect()
      if (phase === 1) {
        // Terminal tab bar is at the bottom → menu opens above the tab.
        setPopupStyle({
          left:   tabRect.left   - outerRect.left,
          bottom: outerRect.bottom - tabRect.top,
        })
      } else {
        // Editor tab strip is at the top → menu opens below the tab.
        setPopupStyle({
          left: tabRect.left - outerRect.left,
          top:  tabRect.bottom - outerRect.top,
        })
      }
    }

    const raf = requestAnimationFrame(measure)
    return () => cancelAnimationFrame(raf)
  }, [phase])

  return (
    <div className="ijpl-flow-outer" ref={outerRef}>
      <TerminalMainWindow
        editorTabs={inTerminal ? BASE_EDITOR_TABS : editorTabsAfterMove}
        activeEditorTab={inTerminal ? 0 : editorTabsAfterMove.length - 1}
        onEditorTabChange={() => {}}
        onEditorTabClose={() => {}}
        editorTabContents={inTerminal ? editorContentsInitial : editorContentsAfterMove}
        terminalTabs={inTerminal ? terminalTabsAll : terminalTabsAfterMove}
        activeTerminalTab={0}
        onTerminalTabChange={() => {}}
        onTerminalTabAdd={() => {}}
        onTerminalTabClose={() => {}}
        terminalHeight={200}
        terminalActions={['more']}
      />
      {phase === 1 && popupStyle && (
        <div className="ijpl-flow-popup" style={popupStyle}>
          <Popup visible>
            <PopupCell>Close All Tabs</PopupCell>
            <PopupCell>Close Other Tabs</PopupCell>
            <PopupCell type="separator" />
            <PopupCell icon="actions/moveToWindow" shortcut="⌃O">Move Tab to Editor</PopupCell>
            <PopupCell type="separator" />
            <PopupCell shortcut="⇧⌘]">Select Next Tab</PopupCell>
            <PopupCell shortcut="⇧⌘[">Select Previous Tab</PopupCell>
          </Popup>
        </div>
      )}
      {phase === 3 && popupStyle && (
        <div className="ijpl-flow-popup" style={popupStyle}>
          <Popup visible>
            <PopupCell>Close All Tabs</PopupCell>
            <PopupCell>Close Other Tabs</PopupCell>
            <PopupCell type="separator" />
            <PopupCell icon="general/openInToolWindow" shortcut="⌃O">Return Tab to Terminal</PopupCell>
            <PopupCell type="separator" />
            <PopupCell shortcut="⇧⌘]">Select Next Tab</PopupCell>
            <PopupCell shortcut="⇧⌘[">Select Previous Tab</PopupCell>
          </Popup>
        </div>
      )}
    </div>
  )
}

function DragFlowPage({ phase = 0 }) {
  const terminalTabsAll = INITIAL_TERMINAL_TABS.map(buildDragEnabledTerminalTab)
  const terminalTabsAfterMove = INITIAL_TERMINAL_TABS.slice(1).map(buildDragEnabledTerminalTab)

  const backendEditorTab = {
    id: 'ijpl-flow-drag-backend',
    label: 'backend',
    icon: 'toolwindows/terminal@20x20',
    closable: true,
    dragKind: 'toolwindow-hosted-in-editor',
    originSurfaceId: DRAG_TERMINAL_SURFACE_ID,
  }

  const moved = phase >= 3
  const editorTabs = moved ? [...BASE_EDITOR_TABS, backendEditorTab] : BASE_EDITOR_TABS
  const editorTabContents = moved
    ? {
        ...buildBaseEditorTabContents(BASE_EDITOR_TABS),
        [backendEditorTab.id]: {
          embeddedContent: <TerminalEditorContent tab={INITIAL_TERMINAL_TABS[0]} />,
          readOnly: true,
          showLineNumbers: false,
          showReaderMode: false,
        },
      }
    : buildBaseEditorTabContents(BASE_EDITOR_TABS)

  const wrapClassName =
    phase === 1 ? 'ijpl164145-main-window-wrap--drag-hint' :
    phase === 2 ? 'ijpl164145-main-window-wrap--drag-active' :
    ''

  return (
    <div className="ijpl-flow-outer">
      <TerminalMainWindow
        editorTabs={editorTabs}
        activeEditorTab={moved ? editorTabs.length - 1 : 0}
        onEditorTabChange={() => {}}
        onEditorTabClose={() => {}}
        editorTabContents={editorTabContents}
        terminalTabs={moved ? terminalTabsAfterMove : terminalTabsAll}
        activeTerminalTab={0}
        onTerminalTabChange={() => {}}
        onTerminalTabAdd={() => {}}
        onTerminalTabClose={() => {}}
        terminalHeight={200}
        terminalActions={['more']}
        wrapClassName={wrapClassName}
      />
    </div>
  )
}

function PlusButtonFlowPage({ phase = 0 }) {
  const newTerminalTab = {
    id: 'ijpl-flow-plus-terminal',
    label: 'session 1',
    icon: 'toolwindows/terminal@20x20',
    closable: true,
  }

  const opened = phase >= 2
  const editorTabs = opened ? [...BASE_EDITOR_TABS, newTerminalTab] : BASE_EDITOR_TABS
  const editorTabContents = opened
    ? {
        ...buildBaseEditorTabContents(BASE_EDITOR_TABS),
        [newTerminalTab.id]: {
          embeddedContent: (
            <TerminalEditorContent
              tab={{ label: 'session 1', blocks: [], input: { path: '~/IdeaProjects/int-ui-design', branch: 'main' } }}
            />
          ),
          readOnly: true,
          showLineNumbers: false,
          showReaderMode: false,
        },
      }
    : buildBaseEditorTabContents(BASE_EDITOR_TABS)

  const editorTabsTrailing = (
    <div className="ijpl-flow-plus-trailing">
      <ToolbarIconButton icon="general/add" tooltip="Open Tool Window Tab in Editor" />
    </div>
  )

  // Measure the trailing "+" button so the popup drops directly below it.
  const outerRef = useRef(null)
  const [popupStyle, setPopupStyle] = useState(null)

  useLayoutEffect(() => {
    if (phase !== 1) {
      setPopupStyle(null)
      return
    }
    const outer = outerRef.current
    if (!outer) return

    const measure = () => {
      const trailingEl = outer.querySelector('.main-window-editor-tabs-trailing')
      if (!trailingEl) return
      const outerRect = outer.getBoundingClientRect()
      const btnRect   = trailingEl.getBoundingClientRect()
      // The .popup div grows to the right from its wrapper. Shift the wrapper left
      // by ~200px (the popup min-width) so the popup's right edge aligns with the button.
      const popupMinWidth = 200
      setPopupStyle({
        left: Math.max(0, btnRect.right - outerRect.left - popupMinWidth),
        top:  btnRect.bottom - outerRect.top,
      })
    }

    const raf = requestAnimationFrame(measure)
    return () => cancelAnimationFrame(raf)
  }, [phase])

  return (
    <div className="ijpl-flow-outer" ref={outerRef}>
      <TerminalMainWindow
        editorTabs={editorTabs}
        activeEditorTab={opened ? editorTabs.length - 1 : 0}
        onEditorTabChange={() => {}}
        onEditorTabClose={() => {}}
        editorTabContents={editorTabContents}
        editorTabsTrailing={editorTabsTrailing}
        terminalTabs={INITIAL_TERMINAL_TABS}
        activeTerminalTab={0}
        onTerminalTabChange={() => {}}
        onTerminalTabAdd={() => {}}
        onTerminalTabClose={() => {}}
        terminalHeight={200}
        terminalActions={['more']}
      />
      {phase === 1 && popupStyle && (
        <div className="ijpl-flow-popup" style={popupStyle}>
          <Popup visible>
            <PopupCell icon="toolwindows/terminal@20x20">Terminal</PopupCell>
            <PopupCell icon="aiAssistant/toolWindowChat@20x20">AI Chat — New Chat</PopupCell>
          </Popup>
        </div>
      )}
    </div>
  )
}

// ── Plus in Editor ────────────────────────────────────────────────────────────
// V4 agreed behavior: + opens AI chat (no Extended mode) or a clean terminal,
// plus terminal AI agents listed by last-used order (flat list — no submenu).

const _claudeIconUrl  = new URL('../../assets/claude.svg',  import.meta.url).href
const _junieIconUrl   = new URL('../../assets/junie.svg',   import.meta.url).href
const _openAIIconUrl  = new URL('../../assets/openAI.svg',  import.meta.url).href
const _geminiIconUrl  = new URL('../../assets/gemini.svg',  import.meta.url).href

const PLUS_AGENTS = [
  {
    id: 'junie',
    label: 'Junie',
    tabLabel: 'Junie',
    tabIcon: () => <img src={_junieIconUrl}  width={16} height={16} alt="" />,
    icon:    () => <img src={_junieIconUrl}  width={16} height={16} alt="" />,
    startBlocks: [
      { path: '~/IdeaProjects/my-project', lines: [{ type: 'command', text: 'junie' }] },
      { path: '', lines: [
        { type: 'output', text: '  Junie AI — v2.1.0' },
        { type: 'output', text: '' },
        { type: 'output', text: '> Analyzing project structure…' },
        { type: 'output', text: '  Reading src/auth/login.ts' },
      ]},
    ],
  },
  {
    id: 'claude',
    label: 'Claude Code',
    // Claude Code: ✳ in title is the visual indicator — no icon in tab (UX-3732 spec)
    tabLabel: '✳ Claude Code',
    tabIcon: null,
    icon: () => <img src={_claudeIconUrl} width={16} height={16} alt="" />,
    startBlocks: [
      { path: '~/IdeaProjects/my-project', lines: [{ type: 'command', text: 'claude' }] },
      { path: '', lines: [
        { type: 'output', text: '╭──────────────────────────────────────╮' },
        { type: 'output', text: '│  Claude Code         v1.0.32        │' },
        { type: 'output', text: '╰──────────────────────────────────────╯' },
        { type: 'output', text: '' },
        { type: 'output', text: '> Ready. What would you like to do?' },
      ]},
    ],
  },
  {
    id: 'codex',
    label: 'Codex',
    tabLabel: 'Codex',
    tabIcon: () => <img src={_openAIIconUrl} width={16} height={16} alt="" />,
    icon:    () => <img src={_openAIIconUrl} width={16} height={16} alt="" />,
    startBlocks: [
      { path: '~/IdeaProjects/my-project', lines: [{ type: 'command', text: 'codex' }] },
      { path: '', lines: [
        { type: 'output', text: '  Codex CLI  v0.1.0' },
        { type: 'output', text: '' },
        { type: 'output', text: '> Ready. What would you like to do?' },
      ]},
    ],
  },
  {
    id: 'gemini',
    label: 'Gemini CLI',
    tabLabel: 'Gemini CLI',
    tabIcon: () => <img src={_geminiIconUrl} width={16} height={16} alt="" />,
    icon:    () => <img src={_geminiIconUrl} width={16} height={16} alt="" />,
    startBlocks: [
      { path: '~/IdeaProjects/my-project', lines: [{ type: 'command', text: 'gemini' }] },
      { path: '', lines: [
        { type: 'output', text: '  Gemini CLI  v0.1.0' },
        { type: 'output', text: '' },
        { type: 'output', text: '> Hello! How can I help you today?' },
      ]},
    ],
  },
]

function PlusInEditorDropdown({ triggerRect, onClose, onOpenAiChat, onOpenTerminal, onOpenAgentTerminal, lastUsedOrder }) {
  const orderedAgents = lastUsedOrder
    .map((id) => PLUS_AGENTS.find((a) => a.id === id))
    .filter(Boolean)

  return (
    <PositionedPopup triggerRect={triggerRect} onDismiss={onClose}>
      <Popup visible style={{ position: 'static' }}>
        <PopupCell
          icon="toolwindows/terminal@20x20"
          onClick={() => { onOpenTerminal(); onClose(); }}
        >
          New Terminal Session
        </PopupCell>
        <PopupCell
          icon="aiAssistant/toolWindowChat@20x20"
          onClick={() => { onOpenAiChat(); onClose(); }}
        >
          New AI Assistant Chat
        </PopupCell>
        <PopupCell type="separator" text="Terminal AI Agents" />
        {orderedAgents.map((agent) => {
          const AgentIcon = agent.icon
          return (
            <PopupCell
              key={agent.id}
              icon={<AgentIcon />}
              onClick={() => { onOpenAgentTerminal(agent.id); onClose(); }}
            >
              {agent.label}
            </PopupCell>
          )
        })}
      </Popup>
    </PositionedPopup>
  )
}

function PlusInEditorPrototypePage() {
  const [terminalTabs, setTerminalTabs] = useState(INITIAL_TERMINAL_TABS)
  const [activeTerminalTab, setActiveTerminalTab] = useState(0)
  const [nextTabId, setNextTabId] = useState(4)

  const [dynamicTabs, setDynamicTabs] = useState([])
  const [activeEditorTab, setActiveEditorTab] = useState(0)
  const [nextChatId, setNextChatId] = useState(1)
  const [nextTerminalId, setNextTerminalId] = useState(1)

  // Most-recently-used agent ordering — clicking an agent bumps it to front.
  const [lastUsedOrder, setLastUsedOrder] = useState(() => PLUS_AGENTS.map((a) => a.id))

  const [plusTriggerRect, setPlusTriggerRect] = useState(null)
  const plusButtonRef = useRef(null)

  const baseEditorTabCount = BASE_EDITOR_TABS.length

  const editorTabs = useMemo(() => [
    ...BASE_EDITOR_TABS,
    ...dynamicTabs.map((t) => {
      if (t.type === 'ai-chat') {
        return { id: t.id, label: t.label, icon: 'aiAssistant/toolWindowChat@20x20', closable: true }
      }
      // Agent tabs: tabIcon=function → agent icon, tabIcon=null → no icon (e.g. Claude Code), tabIcon=undefined → generic terminal icon
      const TabIcon = t.tabIcon
      return {
        id: t.id,
        label: t.label,
        icon: TabIcon === undefined ? 'toolwindows/terminal@20x20' : TabIcon ? <TabIcon /> : undefined,
        closable: true,
      }
    }),
  ], [dynamicTabs])

  const editorTabContents = useMemo(() => {
    const contents = buildBaseEditorTabContents()
    for (const entry of dynamicTabs) {
      if (entry.type === 'ai-chat') {
        contents[entry.id] = {
          embeddedContent: (
            <div className="ijpl164145-ai-chat-host">
              <div className="ijpl164145-ai-chat-messages" />
              <div className="ijpl164145-ai-chat-input-row">
                <input className="ijpl164145-ai-chat-input" placeholder="Ask AI Assistant…" readOnly />
              </div>
            </div>
          ),
          readOnly: true,
          showLineNumbers: false,
          showReaderMode: false,
        }
      } else {
        contents[entry.id] = {
          embeddedContent: (
            <TerminalEditorContent
              tab={{
                label: entry.label,
                blocks: entry.blocks ?? [],
                input: { path: '~/IdeaProjects/my-project', branch: 'main' },
              }}
            />
          ),
          readOnly: true,
          showLineNumbers: false,
          showReaderMode: false,
        }
      }
    }
    return contents
  }, [dynamicTabs])

  const handleEditorTabClose = useCallback((index) => {
    if (index < baseEditorTabCount) return
    const dynamicIndex = index - baseEditorTabCount
    setDynamicTabs((prev) => {
      const next = prev.filter((_, i) => i !== dynamicIndex)
      setActiveEditorTab((current) => {
        if (current === index) return Math.max(0, index - 1)
        if (current > index) return current - 1
        return Math.min(current, baseEditorTabCount + next.length - 1)
      })
      return next
    })
  }, [baseEditorTabCount])

  const openAiChatInEditor = useCallback(() => {
    const id = `ijpl-pie-ai-chat-${nextChatId}`
    const label = nextChatId === 1 ? 'New Chat' : `New Chat (${nextChatId})`
    setDynamicTabs((prev) => {
      const next = [...prev, { type: 'ai-chat', id, label }]
      setActiveEditorTab(baseEditorTabCount + next.length - 1)
      return next
    })
    setNextChatId((n) => n + 1)
  }, [nextChatId, baseEditorTabCount])

  const openTerminalInEditor = useCallback(() => {
    const id = `ijpl-pie-terminal-${nextTerminalId}`
    const label = nextTerminalId === 1 ? 'Local' : `Local (${nextTerminalId})`
    setDynamicTabs((prev) => {
      const next = [...prev, { type: 'terminal', id, label, blocks: [] }]
      setActiveEditorTab(baseEditorTabCount + next.length - 1)
      return next
    })
    setNextTerminalId((n) => n + 1)
  }, [nextTerminalId, baseEditorTabCount])

  const openAgentTerminalInEditor = useCallback((agentId) => {
    const agent = PLUS_AGENTS.find((a) => a.id === agentId)
    if (!agent) return
    const id = `ijpl-pie-agent-${agentId}-${Date.now()}`
    setDynamicTabs((prev) => {
      const next = [...prev, { type: 'terminal', id, label: agent.tabLabel, tabIcon: agent.tabIcon, blocks: agent.startBlocks }]
      setActiveEditorTab(baseEditorTabCount + next.length - 1)
      return next
    })
    setLastUsedOrder((prev) => [agentId, ...prev.filter((x) => x !== agentId)])
  }, [baseEditorTabCount])

  const handleTerminalTabAdd = useCallback(() => {
    setTerminalTabs((prev) => {
      const next = [...prev, buildNewTerminalTab(nextTabId)]
      setActiveTerminalTab(next.length - 1)
      return next
    })
    setNextTabId((n) => n + 1)
  }, [nextTabId])

  const handleTerminalTabClose = useCallback((index) => {
    setTerminalTabs((prev) => {
      const next = prev.filter((_, i) => i !== index)
      setActiveTerminalTab((current) => {
        if (next.length === 0) return 0
        if (current === index) return Math.max(0, index - 1)
        if (current > index) return current - 1
        return Math.min(current, next.length - 1)
      })
      return next
    })
  }, [])

  const editorTabsTrailing = useMemo(() => (
    <>
      <div ref={plusButtonRef} style={{ display: 'inline-flex' }}>
        <ToolbarIconButton
          icon="general/add"
          dropdown
          pressed={!!plusTriggerRect}
          tooltip="New Tab"
          onClick={() => setPlusTriggerRect(
            plusTriggerRect ? null : plusButtonRef.current?.getBoundingClientRect() ?? null
          )}
        />
      </div>
      <ToolbarIconButton
        icon="general/moreVertical"
        tooltip="Recent Files"
        onClick={() => {}}
      />
    </>
  ), [plusTriggerRect])

  return (
    <>
      <h2 className="section-heading">Plus in Editor</h2>
      <p className="section-description">
        Press <strong>+</strong> in the editor strip to open a new AI chat, a new terminal, or start a terminal AI agent session in the editor. All agents are listed in a flat list in last-used order.
      </p>
      <TerminalMainWindow
        editorTabs={editorTabs}
        activeEditorTab={activeEditorTab}
        onEditorTabChange={setActiveEditorTab}
        onEditorTabClose={handleEditorTabClose}
        editorTabContents={editorTabContents}
        editorTabsTrailing={editorTabsTrailing}
        terminalTabs={terminalTabs}
        activeTerminalTab={activeTerminalTab}
        onTerminalTabChange={setActiveTerminalTab}
        onTerminalTabAdd={handleTerminalTabAdd}
        onTerminalTabClose={handleTerminalTabClose}
        terminalHeight={200}
        terminalActions={['more']}
        terminalExtraMoreMenuItems={[]}
        terminalHeaderContextMenuItems={[]}
        terminalExtraHeaderContextMenuItems={[]}
      />
      {plusTriggerRect && (
        <PlusInEditorDropdown
          triggerRect={plusTriggerRect}
          onClose={() => setPlusTriggerRect(null)}
          onOpenAiChat={openAiChatInEditor}
          onOpenTerminal={openTerminalInEditor}
          onOpenAgentTerminal={openAgentTerminalInEditor}
          lastUsedOrder={lastUsedOrder}
        />
      )}
    </>
  )
}

export {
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
  PlusButtonPrototypePage,
  DragZoneExperimentPrototypePage,
  AgreedSolutionUnifiedPlusPrototypePage,
  AgreedSolutionLayoutManagementV2PrototypePage,
  PlusInEditorPrototypePage,
  ContextMenuFlowPage,
  DragFlowPage,
  PlusButtonFlowPage,
}
