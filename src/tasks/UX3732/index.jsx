import { useState, useRef, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { TerminalWindow, Popup, PopupCell, Icon, IconButton, ToolbarDropdown, MainWindow, DEFAULT_EDITOR_TABS, Button, Banner, BadgeNew, Tooltip, StripeContainer, StripeIconButton, positionPopup, PositionedPopup } from '@jetbrains/int-ui-kit'
import ReactMarkdown from 'react-markdown'
import remarkBreaks from 'remark-breaks'
import DemoPlayer from '../../components/DemoPlayer'
import TaskShell from '../../components/TaskShell'
import '../../styles/MarkdownPage.css'
import './UX3732.css'

import ArchiveV1Page from './v1'
import ArchiveV2Page from './v2'

const claudeIconUrl = new URL('../../assets/claude.svg', import.meta.url).href
const junieIconUrl = new URL('../../assets/junie.svg', import.meta.url).href
const openAIIconUrl = new URL('../../assets/openAI.svg', import.meta.url).href

/* ────────────────────────────────────────────
   Icons
   ──────────────────────────────────────────── */

const junieIcon = <img src={junieIconUrl} width={16} height={16} alt="" />
const claudeIcon = <img src={claudeIconUrl} width={16} height={16} alt="" />
const codexIcon = <img src={openAIIconUrl} width={16} height={16} alt="" />

/* ────────────────────────────────────────────
   Agent Registry
   ──────────────────────────────────────────── */

const DEFAULT_CONFIG = [
  { name: 'Claude Code', command: 'claude' },
  { name: 'Junie', command: 'junie' },
]

const PRESET_CONFIGS = {
  nothing: {
    label: 'Nothing installed',
    config: [],
  },
  something: {
    label: 'Something installed (Claude Code, Codex)',
    config: [
      { name: 'Claude Code', command: 'claude' },
      { name: 'Codex', command: 'codex' },
    ],
  },
  'junie-installed': {
    label: 'Junie installed (with Claude Code, Codex)',
    config: [
      { name: 'Junie', command: 'junie' },
      { name: 'Claude Code', command: 'claude' },
      { name: 'Codex', command: 'codex' },
    ],
  },
}

function agentIconForCommand(command) {
  if (command === 'claude') return claudeIcon
  if (command === 'junie') return junieIcon
  if (command === 'codex') return codexIcon
  return <Icon name="general/pluginUpdate" size={16} />
}

/** Figma Solution — Terminal toolbar tooltips */
const TOOLTIP_AI_AGENTS_DROPDOWN = 'Choose AI Agent to start a new session'
const TOOLTIP_AGENT_CHEVRON = 'Choose AI agent'

function agentToolbarTooltip(label) {
  return `Start new ${label} session`
}

/** Junie first when installed (promo); otherwise alpha; Install Junie row is appended when not installed */
function orderAgentsForPopup(config) {
  const list = [...config]
  const junie = list.find((a) => a.command === 'junie')
  const rest = list.filter((a) => a.command !== 'junie').sort((a, b) => a.name.localeCompare(b.name))
  if (junie) return [junie, ...rest]
  return rest
}

const AGENTS = {
  junie: { label: 'Junie', icon: junieIcon, installed: true, blocks: [
    { path: '~/IdeaProjects/my-app', lines: [{ type: 'command', text: 'junie' }] },
    { path: '', lines: [
      { type: 'output', text: '  Junie AI — v2.1.0' },
      { type: 'output', text: '' },
      { type: 'output', text: '> Analyzing project structure…' },
      { type: 'output', text: '  Reading src/auth/login.ts' },
      { type: 'output', text: '  Reading src/auth/session.ts' },
    ]},
  ]},
  claude: { label: 'Claude Code', tabLabel: '✳ Claude Code', tabIcon: null, icon: claudeIcon, installed: true, blocks: [
    { path: '~/IdeaProjects/my-app', lines: [{ type: 'command', text: 'claude' }] },
    { path: '', lines: [
      { type: 'output', text: '╭──────────────────────────────────────────╮' },
      { type: 'output', text: '│  Claude Code         v1.0.32            │' },
      { type: 'output', text: '╰──────────────────────────────────────────╯' },
      { type: 'output', text: '' },
      { type: 'output', text: '> Ready. What would you like to do?' },
    ]},
  ]},
  codex: { label: 'Codex', icon: codexIcon, installed: true, blocks: [
    { path: '~/IdeaProjects/my-app', lines: [{ type: 'command', text: 'codex' }] },
    { path: '', lines: [
      { type: 'output', text: '  Codex CLI  v0.1.0' },
      { type: 'output', text: '' },
      { type: 'output', text: '> Ready. What would you like to do?' },
    ]},
  ]},
}

const installedAgents = Object.entries(AGENTS).filter(([, a]) => a.installed)

const idleBlocks = [
  { path: '~/IdeaProjects/my-app', lines: [{ type: 'output', text: '' }] },
]
const idleInput = { path: '~/IdeaProjects/my-app', branch: 'main' }

const junieInstallProgressBlocks = [
  { path: '~/IdeaProjects/my-app', lines: [
    { type: 'command', text: 'curl -fsSL https://junie.jetbrains.com/install.sh | sh' },
  ]},
  { path: '', lines: [
    { type: 'output', text: '  Downloading Junie CLI...' },
    { type: 'output', text: '  ████████████░░░░░░░░  62%' },
  ]},
]

const junieInstallDoneBlocks = [
  { path: '~/IdeaProjects/my-app', lines: [
    { type: 'command', text: 'curl -fsSL https://junie.jetbrains.com/install.sh | sh' },
  ]},
  { path: '', lines: [
    { type: 'output', text: '  Downloading Junie CLI...' },
    { type: 'output', text: '  ████████████████████  100%' },
    { type: 'output', text: '' },
    { type: 'output', text: '  ✓ Junie CLI v2.1.0 installed successfully' },
  ]},
]

const junieAutoStartBlocks = [
  { path: '~/IdeaProjects/my-app', lines: [
    { type: 'command', text: 'curl -fsSL https://junie.jetbrains.com/install.sh | sh' },
  ]},
  { path: '', lines: [
    { type: 'output', text: '  Downloading Junie CLI...' },
    { type: 'output', text: '  ████████████████████  100%' },
    { type: 'output', text: '' },
    { type: 'output', text: '  ✓ Junie CLI v2.1.0 installed successfully' },
    { type: 'output', text: '' },
    { type: 'output', text: '  Starting Junie...' },
    { type: 'output', text: '' },
    { type: 'output', text: '  Junie AI — v2.1.0' },
    { type: 'output', text: '' },
    { type: 'output', text: '> Analyzing project structure…' },
    { type: 'output', text: '  Reading src/auth/login.ts' },
  ]},
]

/* ────────────────────────────────────────────
   AgentToolbarButton — Int UI Kit Tooltip (not native title)
   ──────────────────────────────────────────── */

function AgentToolbarButton({ icon, label, onClick, pinTooltip = false }) {
  return (
    <Tooltip text={agentToolbarTooltip(label)} placement="top" alwaysVisible={pinTooltip}>
      <button type="button" className="agent-toolbar-btn" onClick={onClick}>
        {icon && <span className="agent-toolbar-btn-icon">{icon}</span>}
        <span className="agent-toolbar-btn-label">{label}</span>
      </button>
    </Tooltip>
  )
}

/* ────────────────────────────────────────────
   AIAgentsDropdownButton
   ──────────────────────────────────────────── */

function AIAgentsDropdownButton({ onClick, isOpen, pinTooltip = false }) {
  return (
    <Tooltip text={TOOLTIP_AI_AGENTS_DROPDOWN} placement="top" alwaysVisible={pinTooltip}>
      <ToolbarDropdown
        text="AI Agents"
        onClick={onClick}
        className={isOpen ? 'toolbar-dropdown-pressed' : ''}
      />
    </Tooltip>
  )
}

/* ────────────────────────────────────────────
   AgentChevronIconButton — chevron uses kit Tooltip (IconButton is title-only)
   ──────────────────────────────────────────── */

function AgentChevronIconButton({ onClick, toggled, pinTooltip = false }) {
  return (
    <Tooltip text={TOOLTIP_AGENT_CHEVRON} placement="top" alwaysVisible={pinTooltip}>
      <IconButton icon="general/chevronDown" onClick={onClick} toggled={toggled} />
    </Tooltip>
  )
}

/* ────────────────────────────────────────────
   AIAgentsPopup — no Edit option (Spec v3)
   ──────────────────────────────────────────── */

function AIAgentsPopup({ onSelect, config = [], showNewBadge = false }) {
  const junieInConfig = config.some(a => a.command === 'junie')
  const orderedAgents = orderAgentsForPopup(config)

  return (
    <Popup visible>
      {orderedAgents.map((agent, i) => (
        <PopupCell
          key={i}
          icon={agentIconForCommand(agent.command)}
          hint={agent.command === 'junie' ? 'by JetBrains' : undefined}
          onClick={() => onSelect?.(`agent-${agent.command}`)}
        >
          {agent.name}
        </PopupCell>
      ))}
      {!junieInConfig && (
        <PopupCell icon={junieIcon} onClick={() => onSelect?.('install-junie')}>
          <span className="popup-cell-promo-install">
            <span className="popup-cell-promo-install-primary">Install Junie</span>
            <span className="popup-cell-inline-hint">by JetBrains</span>
            {showNewBadge && <BadgeNew />}
          </span>
        </PopupCell>
      )}
    </Popup>
  )
}

/* ────────────────────────────────────────────
   ThreeDotsMenu — fixed to match Spec v3
   context menus image.
   "Show AI Agents in Toolbar" is in the top
   group between Terminal Engine and Settings.
   ──────────────────────────────────────────── */

function ThreeDotsMenu({ agentsVisible = true, onToggleAgents }) {
  return (
    <Popup visible>
      <PopupCell iconGap submenu onClick={() => {}}>Terminal Engine</PopupCell>
      <PopupCell
        icon={agentsVisible ? 'actions/checked' : undefined}
        iconGap={!agentsVisible}
        onClick={onToggleAgents}
      >
        Show AI Agents in Toolbar
      </PopupCell>
      <PopupCell icon="general/settings" onClick={() => {}}>Settings</PopupCell>
      <PopupCell type="separator" />
      <PopupCell iconGap onClick={() => {}}>Close All</PopupCell>
      <PopupCell icon="actions/checked" onClick={() => {}}>Show Toolbar</PopupCell>
      <PopupCell iconGap submenu onClick={() => {}}>View Mode</PopupCell>
      <PopupCell iconGap submenu onClick={() => {}}>Move to</PopupCell>
      <PopupCell iconGap submenu onClick={() => {}}>Resize</PopupCell>
      <PopupCell type="separator" />
      <PopupCell iconGap onClick={() => {}}>Remove from Sidebar</PopupCell>
    </Popup>
  )
}

/* ────────────────────────────────────────────
   ToolbarContextMenu — right-click on empty
   toolbar space (Spec v3 context menus image)
   ──────────────────────────────────────────── */

function ToolbarContextMenu({ agentsVisible = true, onToggleAgents }) {
  return (
    <Popup visible>
        <PopupCell iconGap onClick={() => {}}>Rename Session</PopupCell>
        <PopupCell iconGap onClick={() => {}}>Move to Editor</PopupCell>
        <PopupCell iconGap submenu onClick={() => {}}>Terminal Engine</PopupCell>
        <PopupCell
          icon={agentsVisible ? 'actions/checked' : undefined}
          iconGap={!agentsVisible}
          onClick={onToggleAgents}
        >
          Show AI Agents in Toolbar
        </PopupCell>
        <PopupCell icon="general/settings" onClick={() => {}}>Settings</PopupCell>
        <PopupCell type="separator" />
        <PopupCell iconGap onClick={() => {}}>Close All</PopupCell>
        <PopupCell icon="actions/checked" onClick={() => {}}>Show Toolbar</PopupCell>
        <PopupCell iconGap onClick={() => {}}>Group Tabs</PopupCell>
        <PopupCell iconGap submenu onClick={() => {}}>View Mode</PopupCell>
        <PopupCell iconGap submenu onClick={() => {}}>Move to</PopupCell>
        <PopupCell iconGap submenu onClick={() => {}}>Resize</PopupCell>
        <PopupCell type="separator" />
        <PopupCell iconGap onClick={() => {}}>Remove from Sidebar</PopupCell>
        <PopupCell type="separator" />
        <PopupCell iconGap onClick={() => {}}>Hide</PopupCell>
      </Popup>
  )
}

/* ────────────────────────────────────────────
   IDEContext — static MainWindow preview
   ──────────────────────────────────────────── */

function IDEContext() {
  return (
    <div className="ide-context-wrap">
      <MainWindow
        projectName="my-app"
        projectIcon="IJ"
        projectColor="cobalt"
        branchName="main"
        runConfig="my-app"
        defaultOpenToolWindows={['project', 'terminal']}
      />
    </div>
  )
}

/* ────────────────────────────────────────────
   VariantTerminal
   ──────────────────────────────────────────── */

function VariantTerminal({
  state = 'first-time',
  selectedAgent = null,
  tabs, activeTab, blocks, input,
  height = 280,
  onButtonClick, onChevronClick, onMainClick, onActionClick, onTabChange = undefined,
}) {
  const agent = selectedAgent ? AGENTS[selectedAgent] : null
  const isPickerOpen = state === 'picker-open'
  const noop = () => {}

  let buttonEl = null

  if (state === 'hidden' || state === 'unsupported') {
    buttonEl = null
  } else if (state === 'first-time' || (state === 'picker-open' && !agent)) {
    buttonEl = <AIAgentsDropdownButton onClick={onButtonClick || noop} isOpen={isPickerOpen} />
  } else if (agent) {
    buttonEl = (
      <div className="agent-btn-pair">
        <AgentToolbarButton icon={agent.icon} label={agent.label} onClick={onMainClick || noop} />
        <AgentChevronIconButton onClick={onChevronClick || noop} toggled={isPickerOpen} />
      </div>
    )
  }

  return (
    <TerminalWindow width="100%" height={height}
      tabs={tabs} activeTab={activeTab}
      blocks={blocks} input={input}
      actions={['more', 'minimize']} focused
      onActionClick={onActionClick}
      onTabChange={onTabChange}
      toolbarExtra={buttonEl}
    />
  )
}

/* ────────────────────────────────────────────
   DemoTerminalWithPopup
   ──────────────────────────────────────────── */

function DemoTerminalWithPopup(p) {
  const trigger = p.trigger
  const onAdvance = p.onAdvance

  const handlePopupSelect = (id) => {
    if (trigger && id === trigger) onAdvance?.()
  }

  const handleButtonClick = () => {
    if (trigger === 'open-picker') onAdvance?.()
  }

  const handleTerminalClick = () => {
    if (trigger === 'click') onAdvance?.()
  }

  return (
    <div className="demo-terminal-wrap" onClick={handleTerminalClick} style={trigger === 'click' ? { cursor: 'pointer' } : undefined}>
      <VariantTerminal
        state={p.state}
        selectedAgent={p.selectedAgent}
        tabs={p.tabs} activeTab={p.activeTab}
        blocks={p.blocks} input={p.input}
        onButtonClick={handleButtonClick}
        onMainClick={handleButtonClick}
      />
      {p.state === 'picker-open' && (
        <div className="demo-overlay-popup demo-overlay-popup-right">
          <AIAgentsPopup
            config={p.config ?? DEFAULT_CONFIG}
            showNewBadge={p.showNewBadge}
            onSelect={handlePopupSelect}
          />
        </div>
      )}
      {p.state === 'hidden' && (
        <div className="demo-overlay-popup demo-overlay-popup-more">
          <ThreeDotsMenu agentsVisible={false} />
        </div>
      )}
    </div>
  )
}

function DemoIDETerminal(p) {
  return <DemoTerminalWithPopup {...p} />
}

/* ────────────────────────────────────────────
   Phase data — AI Agents button flow
   ──────────────────────────────────────────── */

const FLOW_PHASES = [
  {
    label: 'First time — "AI Agents" dropdown button visible',
    duration: 2500,
    instruction: 'Click the "AI Agents" button to open the picker.',
    state: 'first-time',
    trigger: 'open-picker',
    tabs: [{ label: 'Local', closable: true }], activeTab: 0,
    blocks: idleBlocks, input: idleInput,
  },
  {
    label: 'Picker opens — shows available agents',
    duration: 3000,
    instruction: 'Click "Claude Code" to select it.',
    state: 'picker-open',
    config: [{ name: 'Claude Code', command: 'claude' }],
    trigger: 'agent-claude',
    tabs: [{ label: 'Local', closable: true }], activeTab: 0,
    blocks: idleBlocks, input: idleInput,
  },
  {
    label: 'User selects Claude Code — button transforms',
    duration: 2500,
    instruction: 'The button transformed. Click the terminal to continue.',
    state: 'configured', selectedAgent: 'claude',
    trigger: 'click',
    tabs: [{ label: 'Local', closable: true }, { label: '✳ Claude Code', closable: true }],
    activeTab: 1,
    blocks: AGENTS.claude.blocks, input: null,
  },
  {
    label: 'Hidden via three-dots menu',
    duration: 2500,
    instruction: 'The button is hidden via the three-dots menu.',
    state: 'hidden',
    trigger: 'click',
    tabs: [{ label: 'Local', closable: true }], activeTab: 0,
    blocks: idleBlocks, input: idleInput,
  },
]

/* ────────────────────────────────────────────
   Phase data — Persona: AI-Unaware
   ──────────────────────────────────────────── */

const PERSONA_UNAWARE_PHASES = [
  {
    label: 'Notices "AI Agents" button in toolbar',
    duration: 2500,
    instruction: 'Click the "AI Agents" button.',
    state: 'first-time',
    trigger: 'open-picker',
    tabs: [{ label: 'Local', closable: true }], activeTab: 0,
    blocks: idleBlocks, input: idleInput,
  },
  {
    label: 'Sees agents in the picker',
    duration: 3000,
    instruction: 'Click "Install Junie" to install.',
    state: 'picker-open',
    config: [],
    showNewBadge: true,
    trigger: 'install-junie',
    tabs: [{ label: 'Local', closable: true }], activeTab: 0,
    blocks: idleBlocks, input: idleInput,
  },
  {
    label: 'Clicks Install Junie — agent launches',
    duration: 2500,
    instruction: 'Junie is running. Click to continue.',
    state: 'configured', selectedAgent: 'junie',
    trigger: 'click',
    tabs: [{ label: 'Local', closable: true }, { label: 'Junie', icon: junieIcon, closable: true }],
    activeTab: 1,
    blocks: AGENTS.junie.blocks, input: null,
  },
  {
    label: 'Next time — one-click launch',
    duration: 2500,
    instruction: 'Click the Junie button to open a new tab.',
    state: 'configured', selectedAgent: 'junie',
    trigger: 'open-picker',
    tabs: [{ label: 'Local', closable: true }], activeTab: 0,
    blocks: idleBlocks, input: idleInput,
  },
]

/* ────────────────────────────────────────────
   Phase data — Persona: AI-Skeptical
   ──────────────────────────────────────────── */

const PERSONA_SKEPTICAL_PHASES = [
  {
    label: 'Notices AI Agents button — finds it distracting',
    duration: 2500,
    instruction: 'Click the "AI Agents" button.',
    state: 'first-time',
    trigger: 'open-picker',
    tabs: [{ label: 'Local', closable: true }], activeTab: 0,
    blocks: idleBlocks, input: idleInput,
  },
  {
    label: 'Opens three-dots menu — finds toggle',
    duration: 3000,
    instruction: 'Click the terminal to continue.',
    state: 'first-time',
    trigger: 'click',
    tabs: [{ label: 'Local', closable: true }], activeTab: 0,
    blocks: idleBlocks, input: idleInput,
    showMoreMenu: true,
  },
  {
    label: 'Unchecks — button disappears',
    duration: 3000,
    instruction: 'The button is gone. Click to restart.',
    state: 'hidden',
    trigger: 'click',
    tabs: [{ label: 'Local', closable: true }], activeTab: 0,
    blocks: idleBlocks, input: idleInput,
  },
]

/* ────────────────────────────────────────────
   Phase data — Persona: AI-Enthusiast
   ──────────────────────────────────────────── */

const PERSONA_ENTHUSIAST_PHASES = [
  {
    label: 'Sees button — "finally!"',
    duration: 2000,
    instruction: 'Click the "AI Agents" button.',
    state: 'first-time',
    trigger: 'open-picker',
    tabs: [{ label: 'Local', closable: true }], activeTab: 0,
    blocks: idleBlocks, input: idleInput,
  },
  {
    label: 'Selects Claude Code from picker',
    duration: 2500,
    instruction: 'Click "Claude Code" to select it.',
    state: 'picker-open',
    config: [{ name: 'Claude Code', command: 'claude' }],
    trigger: 'agent-claude',
    tabs: [{ label: 'Local', closable: true }], activeTab: 0,
    blocks: idleBlocks, input: idleInput,
  },
  {
    label: 'Uses it daily — one-click launch',
    duration: 2500,
    instruction: 'Claude Code is running. Click to restart.',
    state: 'configured', selectedAgent: 'claude',
    trigger: 'click',
    tabs: [{ label: 'Local', closable: true }, { label: '✳ Claude Code', closable: true }],

    activeTab: 1,
    blocks: AGENTS.claude.blocks, input: null,
  },
]

/* ────────────────────────────────────────────
   Phase data — Junie Installation Flow
   ──────────────────────────────────────────── */

const JUNIE_INSTALL_PHASES = [
  {
    label: 'Picker shows "Install Junie"',
    duration: 3000,
    instruction: 'Click "Install Junie" to start.',
    state: 'picker-open',
    config: [],
    showNewBadge: true,
    trigger: 'install-junie',
    tabs: [{ label: 'Local', closable: true }], activeTab: 0,
    blocks: idleBlocks, input: idleInput,
  },
  {
    label: 'User clicks — installation starts',
    duration: 3000,
    instruction: 'Installing… click the terminal to continue.',
    state: 'first-time',
    trigger: 'click',
    tabs: [{ label: 'Installing Junie…', closable: false }],
    activeTab: 0,
    blocks: junieInstallProgressBlocks,
    input: null,
  },
  {
    label: 'Installation complete — Junie runs',
    duration: 3000,
    instruction: 'Junie started automatically. Tab and button are now Junie.',
    state: 'configured',
    selectedAgent: 'junie',
    trigger: 'click',
    tabs: [{ label: 'Junie', icon: junieIcon, closable: true }],
    activeTab: 0,
    blocks: AGENTS.junie.blocks,
    input: null,
  },
]

/* ────────────────────────────────────────────
   Sidebar nav items
   ──────────────────────────────────────────── */

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', group: null },
  { id: 'interactive-prototype', label: 'Interactive Prototype', group: 'Interactive' },
  { id: 'decided-approach', label: 'Decided Approach', group: 'Design' },
  { id: 'flow', label: 'Full State Flow', group: 'Design' },
  { id: 'junie-install-flow', label: 'Junie Install Flow', group: 'Design' },
  { id: 'persona-unaware', label: 'Persona: AI-Unaware', group: 'Personas' },
  { id: 'persona-skeptic', label: 'Persona: AI-Skeptical', group: 'Personas' },
  { id: 'persona-enthusiast', label: 'Persona: AI-Enthusiast', group: 'Personas' },
  { id: 'handoff', label: 'Handoff', group: 'Handoff' },
  { id: 'vision-side-toolbar', label: 'Side Toolbar', group: 'Concepts' },
  { id: 'vision-vertical-chat', label: 'Vertical AI Terminal', group: 'Concepts' },
  { id: 'archive-v1', label: 'v1 · Design Variants', group: 'Archive' },
  { id: 'archive-v2', label: 'v2 · With Edit Option', group: 'Archive' },
]

/* ────────────────────────────────────────────
   Overview content
   ──────────────────────────────────────────── */

const overviewMd = `# AI Agents Button in Terminal

## Problem

AI Agents are becoming extremely popular in the terminal. Users frequently launch agents like Junie and Claude Code, but there's no dedicated UI to streamline this workflow. Currently, users have to type agent commands manually every time.

**Key pain points:**
- No way to launch an AI agent with a single click
- No visual promotion of available agents (especially Junie)
- New users may not know which agents are available
- Power users who don't use AI agents have no easy way to hide the feature

## Decided Approach

Based on team discussion, the decided approach is:

1. **"AI Agents" dropdown button** — appears on the right side of the terminal tab bar before first use
2. **After selection** — transforms into a toolbar button (icon + name) and a separate chevron icon button (since split button doesn't exist in production yet)
3. **Clicking the agent button** opens a new tab every time (even if already running)
4. **Hide/show via context menus** — "Show AI Agents in Toolbar" toggle appears in both the toolbar context menu (right-click on empty toolbar space) and the three-dots menu, in the top group alongside Terminal Engine and Settings

## AI Agents Dropdown Content

- **Nothing installed** — Install Junie by JetBrains (with "New" badge)
- **Something installed** (e.g. Claude Code) — other agents alphabetically, then **Install Junie** last (Junie promo)
- **Junie installed** (with Claude, Codex) — **Junie by JetBrains** first, then other agents alphabetically

## Junie Promotion

If Junie isn't installed, the popup shows **Install Junie** (primary text) with **by JetBrains** (hint text) and a "New" badge that disappears after first popup opening. When Junie is installed, the list shows **Junie** with the same **by JetBrains** suffix so it stands out.

## Toolbar tooltips

- **AI Agents** dropdown (first use): \`Choose AI Agent to start a new session\`
- **Chevron** (after an agent is selected): \`Choose AI agent\`
- **Agent button** (main): \`Start new <Agent name> session\` (e.g. \`Start new Junie session\`)

Implementation uses Int UI Kit \`Tooltip\` around the controls (not the browser \`title\` attribute). \`IconButton\` in the kit still maps \`tooltip\` to \`title\`, so the agent chevron is wrapped in \`Tooltip\` explicitly.

## Claude Code tab

The Claude Code agent tab has no icon. The app title reported by the agent is "✳ Claude Code". The ✳ symbol serves as the visual indicator — adding an icon on top would create visual conflict.

## Design Reference

- [Figma Task Page](https://www.figma.com/design/KF78r6MRvrfBIl9PDICZTQ/New-IJ-Terminal?node-id=3822-10082)
- [Figma Solution](https://www.figma.com/design/KF78r6MRvrfBIl9PDICZTQ/New-IJ-Terminal?node-id=4100-6106)
- [Figma Split Button](https://www.figma.com/design/zKwabe7qCf1c0LFu93997q/Int-UI-Kit--Islands?node-id=19322-21728)
`

/* ────────────────────────────────────────────
   Page: Overview
   ──────────────────────────────────────────── */

function OverviewPage() {
  return (
    <div className="markdown-page">
      <ReactMarkdown remarkPlugins={[remarkBreaks]}>{overviewMd}</ReactMarkdown>
    </div>
  )
}

/* ────────────────────────────────────────────
   Page: Decided Approach
   ──────────────────────────────────────────── */

function DecidedApproachPage() {
  return (
    <>
      <h2 className="section-heading">Decided Approach</h2>
      <p className="section-description">
        Based on team discussion, we go with a dedicated "AI Agents" dropdown button on the right side of the tab bar.
        After selection, it transforms into a toolbar button (icon + name) and a separate chevron icon button.
      </p>

      <div className="approach-section">
        <h3 className="subsection-heading">Button Transformation</h3>
        <div className="approach-row">
          <div className="approach-card">
            <span className="approach-card-label">First time — dropdown</span>
            <div className="showcase-preview">
              <AIAgentsDropdownButton />
            </div>
          </div>
          <div className="approach-card approach-card-arrow">→</div>
          <div className="approach-card">
            <span className="approach-card-label">After selection — button + chevron</span>
            <div className="showcase-preview">
              <div className="agent-btn-pair">
                <AgentToolbarButton icon={claudeIcon} label="Claude Code" onClick={() => {}} />
                <AgentChevronIconButton onClick={() => {}} />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="approach-section">
        <h3 className="subsection-heading">Three Installation States</h3>
        <p className="section-description">
          The popup content depends on which agents are installed. Junie is always promoted.
        </p>
        <div className="installation-states">
          <div className="installation-state-card">
            <span className="installation-state-label">Nothing installed</span>
            <p className="installation-state-desc">Only <strong>Install Junie</strong> by JetBrains with &quot;New&quot; badge</p>
            <div className="popup-showcase-preview">
              <AIAgentsPopup
                config={[]}
                showNewBadge
                onSelect={() => {}}
              />
            </div>
          </div>

          <div className="installation-state-card">
            <span className="installation-state-label">Claude Code + Codex installed</span>
            <p className="installation-state-desc">Claude Code, Codex (A–Z), then <strong>Install Junie</strong> last</p>
            <div className="popup-showcase-preview">
              <AIAgentsPopup
                config={PRESET_CONFIGS.something.config}
                showNewBadge
                onSelect={() => {}}
              />
            </div>
          </div>

          <div className="installation-state-card">
            <span className="installation-state-label">Junie + Claude Code + Codex installed</span>
            <p className="installation-state-desc"><strong>Junie</strong> by JetBrains first, then Claude Code + Codex</p>
            <div className="popup-showcase-preview">
              <AIAgentsPopup
                config={PRESET_CONFIGS['junie-installed'].config}
                onSelect={() => {}}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="approach-section">
        <h3 className="subsection-heading">Hide / Show Toggle</h3>
        <p className="section-description">
          "Show AI Agents in Toolbar" appears in both the toolbar context menu and the three-dots menu,
          in the top group alongside Terminal Engine and Settings.
          Unchecking hides the button; checking restores it. The item name never changes.
        </p>
        <div className="approach-row">
          <div className="approach-card">
            <span className="approach-card-label">Visible (checked)</span>
            <div className="popup-showcase-preview">
              <ThreeDotsMenu agentsVisible={true} />
            </div>
          </div>
          <div className="approach-card">
            <span className="approach-card-label">Hidden (unchecked)</span>
            <div className="popup-showcase-preview">
              <ThreeDotsMenu agentsVisible={false} />
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

/* ────────────────────────────────────────────
   Page: Full State Flow
   ──────────────────────────────────────────── */

function FlowPage() {
  return (
    <>
      <h2 className="section-heading">Full State Flow</h2>
      <p className="section-description">
        Complete state flow: first-time → picker open → configured → hidden via three-dots menu toggle.
      </p>
      <DemoPlayer
        phases={FLOW_PHASES}
        renderTerminal={(p, phase, onAdvance) => <DemoIDETerminal {...p} onAdvance={onAdvance} />}
      />
    </>
  )
}

/* ────────────────────────────────────────────
   Page: Interactive Prototype (v3)
   ──────────────────────────────────────────── */

function PlaygroundPage() {
  const [selectedAgent, setSelectedAgent] = useState(null)
  const [tabs, setTabs] = useState([{ label: 'Local', closable: true }])
  const [activeTab, setActiveTab] = useState(0)
  const [blocks, setBlocks] = useState(idleBlocks)
  const [input, setInput] = useState(idleInput)
  const [agentsVisible, setAgentsVisible] = useState(true)
  const [popupOpen, setPopupOpen] = useState(false)
  const [moreMenuOpen, setMoreMenuOpen] = useState(false)
  const [moreMenuCoords, setMoreMenuCoords] = useState({ x: 0, y: 0 })
  const [contextMenuOpen, setContextMenuOpen] = useState(false)
  const [contextMenuCoords, setContextMenuCoords] = useState({ x: 0, y: 0 })
  const [newBadgeSeen, setNewBadgeSeen] = useState(false)
  const [installState, setInstallState] = useState('something')
  const [config, setConfig] = useState(PRESET_CONFIGS.something.config)
  const [editorTabs, setEditorTabs] = useState(() => DEFAULT_EDITOR_TABS.slice(0, 2))
  const [activeEditorTab, setActiveEditorTab] = useState(0)
  const popupRef = useRef(null)
  const moreButtonRef = useRef(null)

  useEffect(() => {
    if (!popupOpen && !moreMenuOpen && !contextMenuOpen) return
    function handleOutsideClick(e) {
      if (popupOpen && popupRef.current && !popupRef.current.contains(e.target)) {
        if (!newBadgeSeen) setNewBadgeSeen(true)
        setPopupOpen(false)
      }
      if (moreMenuOpen && moreButtonRef.current && !moreButtonRef.current.contains(e.target)) {
        setMoreMenuOpen(false)
      }
      if (contextMenuOpen) {
        setContextMenuOpen(false)
      }
    }
    document.addEventListener('click', handleOutsideClick)
    return () => document.removeEventListener('click', handleOutsideClick)
  }, [popupOpen, moreMenuOpen, contextMenuOpen])

  function handleInstallStateChange(newState) {
    setInstallState(newState)
    setConfig(PRESET_CONFIGS[newState].config)
  }

  function handleEditorTabClose(index) {
    const newTabs = editorTabs.filter((_, i) => i !== index)
    setEditorTabs(newTabs)
    setActiveEditorTab(prev => {
      if (index < prev) return prev - 1
      if (prev >= newTabs.length) return newTabs.length - 1
      return prev
    })
  }

  function launchAgent(agentId) {
    const agent = AGENTS[agentId]
    if (!agent || !agent.installed) return
    const tabLabel = agent.tabLabel ?? agent.label
    const tabIcon = 'tabIcon' in agent ? agent.tabIcon : agent.icon
    const newTabs = [...tabs, { label: tabLabel, ...(tabIcon ? { icon: tabIcon } : {}), closable: true }]
    setTabs(newTabs)
    setActiveTab(newTabs.length - 1)
    setBlocks(agent.blocks)
    setInput(null)
  }

  function handleInstallJunie() {
    const installTab = { label: 'Installing Junie…', closable: false }
    const newTabs = [...tabs, installTab]
    const installTabIdx = newTabs.length - 1
    setTabs(newTabs)
    setActiveTab(installTabIdx)
    setBlocks(junieInstallProgressBlocks)
    setInput(null)

    setTimeout(() => {
      setBlocks(junieInstallDoneBlocks)
      setTimeout(() => {
        const junieEntry = { name: 'Junie', command: 'junie' }
        const updatedConfig = [junieEntry, ...config.filter(a => a.command !== 'junie')]
        setConfig(updatedConfig)
        setTabs(newTabs.map((t, i) =>
          i === installTabIdx ? { label: 'Junie', icon: junieIcon, closable: true } : t
        ))
        setActiveTab(installTabIdx)
        setSelectedAgent('junie')
        setBlocks(AGENTS.junie.blocks)
        setInput(null)
      }, 1500)
    }, 2000)
  }

  function handleSelect(id) {
    setPopupOpen(false)
    if (id === 'install-junie') { handleInstallJunie(); return }
    if (id?.startsWith('agent-')) {
      const command = id.replace('agent-', '')
      if (AGENTS[command]) {
        setSelectedAgent(command)
        launchAgent(command)
      }
    }
  }

  function handleTabClose(tabIndex) {
    if (tabs.length <= 1) return
    const newTabs = tabs.filter((_, i) => i !== tabIndex)
    setTabs(newTabs)
    const nextActive = Math.min(activeTab, newTabs.length - 1)
    setActiveTab(nextActive)
    if (nextActive === 0) {
      setBlocks(idleBlocks)
      setInput(idleInput)
    }
  }

  function handleTabChange(tabIndex) {
    setActiveTab(tabIndex)
    if (tabIndex === 0) {
      setBlocks(idleBlocks)
      setInput(idleInput)
    } else if (selectedAgent) {
      const agent = AGENTS[selectedAgent]
      if (agent) { setBlocks(agent.blocks); setInput(null) }
    }
  }

  function handleActionClick(action, data) {
    if (action === 'tabClose') handleTabClose(data)
  }

  function handleMoreClick() {
    const rect = moreButtonRef.current?.getBoundingClientRect()
    if (rect) setMoreMenuCoords(rect)
    setMoreMenuOpen(prev => !prev)
    setContextMenuOpen(false)
  }

  function handleContextMenu(e) {
    e.preventDefault()
    e.stopPropagation()
    setContextMenuCoords({ top: e.clientY, bottom: e.clientY, left: e.clientX, right: e.clientX })
    setContextMenuOpen(true)
    setMoreMenuOpen(false)
  }

  function handleButtonClick() {
    const willOpen = !popupOpen
    if (!willOpen && !newBadgeSeen) setNewBadgeSeen(true)
    setPopupOpen(willOpen)
  }

  function handleMainClick() {
    if (selectedAgent) launchAgent(selectedAgent)
  }

  function handleAddTab() {
    const newTabs = [...tabs, { label: 'Local', closable: true }]
    setTabs(newTabs)
    setActiveTab(newTabs.length - 1)
    setBlocks(idleBlocks)
    setInput(idleInput)
  }

  function resetPlayground() {
    setSelectedAgent(null)
    setTabs([{ label: 'Local', closable: true }])
    setActiveTab(0)
    setBlocks(idleBlocks)
    setInput(idleInput)
    setAgentsVisible(true)
    setPopupOpen(false)
    setMoreMenuOpen(false)
    setNewBadgeSeen(false)
    setInstallState('something')
    setConfig(PRESET_CONFIGS.something.config)
    setEditorTabs(DEFAULT_EDITOR_TABS.slice(0, 2))
    setActiveEditorTab(0)
  }

  const agent = selectedAgent ? AGENTS[selectedAgent] : null

  let agentButtonEl = null
  if (agentsVisible) {
    if (!agent) {
      agentButtonEl = (
        <div className="agent-btn-wrap" ref={popupRef}>
          <AIAgentsDropdownButton onClick={handleButtonClick} isOpen={popupOpen} />
          {popupOpen && (
            <div className="floating-popup" style={{ position: 'fixed', zIndex: 10000, top: popupRef.current ? popupRef.current.getBoundingClientRect().bottom + 4 : 0, right: popupRef.current ? window.innerWidth - popupRef.current.getBoundingClientRect().right : 0 }}>
              <AIAgentsPopup config={config} onSelect={handleSelect} showNewBadge={!newBadgeSeen} />
            </div>
          )}
        </div>
      )
    } else {
      agentButtonEl = (
        <div className="agent-btn-wrap" ref={popupRef}>
          <div className="agent-btn-pair">
            <AgentToolbarButton icon={agent.icon} label={agent.label} onClick={handleMainClick} />
            <AgentChevronIconButton onClick={handleButtonClick} toggled={popupOpen} />
          </div>
          {popupOpen && (
            <div className="floating-popup" style={{ position: 'fixed', zIndex: 10000, top: popupRef.current ? popupRef.current.getBoundingClientRect().bottom + 4 : 0, right: popupRef.current ? window.innerWidth - popupRef.current.getBoundingClientRect().right : 0 }}>
              <AIAgentsPopup config={config} onSelect={handleSelect} showNewBadge={!newBadgeSeen} />
            </div>
          )}
        </div>
      )
    }
  }

  const moreButtonEl = (
    <div ref={moreButtonRef}>
      <Tooltip text="More actions" placement="top">
        <IconButton icon="general/moreVertical" onClick={handleMoreClick} toggled={moreMenuOpen} type="toggle" />
      </Tooltip>
    </div>
  )

  const toolbarExtraEl = (
    <div style={{ display: 'flex', alignItems: 'center' }}>
      {agentButtonEl}
      {moreButtonEl}
    </div>
  )

  return (
    <>
      <h2 className="section-heading">Interactive Prototype</h2>
      <p className="section-description">
        Full IDE context with the AI Agents button. Use the state selector to change which agents are installed.
      </p>

      <div className="playground-controls">
        <div className="playground-state-selector">
          <span className="playground-state-label">AI Agents state:</span>
          <select
            className="playground-state-select"
            value={installState}
            onChange={e => handleInstallStateChange(e.target.value)}
          >
            {Object.entries(PRESET_CONFIGS).map(([key, { label }]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
        </div>
        <Button type="secondary" onClick={resetPlayground}>Reset</Button>
      </div>

      <div className="playground-main-window-wrap">
        <MainWindow
          projectName="my-app"
          projectIcon="IJ"
          projectColor="cobalt"
          branchName="main"
          runConfig="my-app"
          defaultOpenToolWindows={['project', 'terminal']}
          editorTabs={editorTabs}
          activeEditorTab={activeEditorTab}
          onEditorTabChange={setActiveEditorTab}
          onEditorTabClose={handleEditorTabClose}
        />

        <div className="playground-terminal-overlay">
          <div onContextMenuCapture={handleContextMenu}>
            <TerminalWindow width="100%" height={180}
              tabs={tabs} activeTab={activeTab}
              onTabChange={handleTabChange}
              blocks={blocks} input={input}
              actions={['minimize']} focused
              onActionClick={handleActionClick}
              onTabAdd={handleAddTab}
              toolbarExtra={toolbarExtraEl}
            />
          </div>
        </div>
      </div>

      {moreMenuOpen && (
        <PositionedPopup triggerRect={moreMenuCoords}>
          <ThreeDotsMenu
            agentsVisible={agentsVisible}
            onToggleAgents={() => { setAgentsVisible(!agentsVisible); setMoreMenuOpen(false) }}
          />
        </PositionedPopup>
      )}

      {contextMenuOpen && (
        <PositionedPopup triggerRect={contextMenuCoords}>
          <ToolbarContextMenu
            agentsVisible={agentsVisible}
            onToggleAgents={() => { setAgentsVisible(!agentsVisible); setContextMenuOpen(false) }}
          />
        </PositionedPopup>
      )}

      {!agentsVisible && (
        <Banner type="info" style={{ marginTop: 16, maxWidth: 600 }}>
          Button hidden. Right-click on the toolbar or click ⋯ → "Show AI Agents in Toolbar" to restore.
        </Banner>
      )}
    </>
  )
}

/* ────────────────────────────────────────────
   Persona pages
   ──────────────────────────────────────────── */

function PersonaUnawarePage() {
  return (
    <>
      <h2 className="section-heading">Persona: AI-Unaware</h2>
      <p className="section-description">
        A user who doesn't know AI agents exist. <strong>Discovery through the UI, zero prior knowledge needed.</strong>
        Sees the button → curious → clicks → sees agents → clicks Install Junie → agent launches.
      </p>
      <DemoPlayer
        phases={PERSONA_UNAWARE_PHASES}
        renderTerminal={(p, phase, onAdvance) => <DemoIDETerminal {...p} onAdvance={onAdvance} />}
      />
    </>
  )
}

function PersonaSkepticalPage() {
  return (
    <>
      <h2 className="section-heading">Persona: AI-Skeptical</h2>
      <p className="section-description">
        A user who doesn't want AI in their terminal. <strong>Find how to hide it from the toolbar.</strong>
        Notices button → opens three-dots menu → unchecks "Show AI Agents in Toolbar" → button disappears.
      </p>
      <DemoPlayer
        phases={PERSONA_SKEPTICAL_PHASES}
        renderTerminal={(p) => {
          if (p.showMoreMenu) {
            return (
              <div className="demo-terminal-wrap">
                <VariantTerminal
                  state={p.state}
                  selectedAgent={p.selectedAgent}
                  tabs={p.tabs} activeTab={p.activeTab}
                  blocks={p.blocks} input={p.input}
                />
                <div className="demo-overlay-popup demo-overlay-popup-more">
                  <ThreeDotsMenu agentsVisible={true} />
                </div>
              </div>
            )
          }
          return <DemoIDETerminal {...p} />
        }}
      />
    </>
  )
}

function PersonaEnthusiastPage() {
  return (
    <>
      <h2 className="section-heading">Persona: AI-Enthusiast</h2>
      <p className="section-description">
        A power user who already runs Claude Code manually every day. <strong>Repeat-use retention is the key metric.</strong>
        Sees button → selects Claude Code → button becomes one-click launcher → uses it daily.
      </p>
      <DemoPlayer
        phases={PERSONA_ENTHUSIAST_PHASES}
        renderTerminal={(p, phase, onAdvance) => <DemoIDETerminal {...p} onAdvance={onAdvance} />}
      />
    </>
  )
}

/* ────────────────────────────────────────────
   Page: Junie Installation Flow
   ──────────────────────────────────────────── */

function JunieInstallFlowPage() {
  return (
    <>
      <h2 className="section-heading">Junie Installation Flow</h2>
      <p className="section-description">
        What happens when a user clicks <strong>"Install Junie"</strong> from the AI Agents dropdown.
        The IDE runs the installer in a new terminal tab, shows download progress, then automatically
        launches Junie and transforms the toolbar button.
      </p>
      <DemoPlayer
        phases={JUNIE_INSTALL_PHASES}
        renderTerminal={(p, phase, onAdvance) => <DemoIDETerminal {...p} onAdvance={onAdvance} />}
      />
    </>
  )
}

/* ────────────────────────────────────────────
   Page: Handoff
   ──────────────────────────────────────────── */

function HandoffPage() {
  return (
    <>
      <h2 className="section-heading">Handoff</h2>

      <h3 className="subsection-heading">Toolbar Button</h3>
      <p className="section-description">
        Two mutually exclusive states in the <code>toolbarExtra</code> slot of <code>TerminalWindow</code>.
      </p>
      <div className="states-showcase">
        <div className="showcase-item">
          <div className="showcase-item-header">
            <span className="showcase-item-number">1</span>
            <div>
              <h3 className="showcase-item-title">First-time — dropdown button</h3>
              <p className="showcase-item-description">No agent selected yet. <code>ToolbarDropdown</code> with text &quot;AI Agents&quot;, wrapped in kit <code>Tooltip</code>: <code>{TOOLTIP_AI_AGENTS_DROPDOWN}</code>.</p>
            </div>
          </div>
          <div className="showcase-preview">
            <AIAgentsDropdownButton />
          </div>
        </div>

        <div className="showcase-item">
          <div className="showcase-item-header">
            <span className="showcase-item-number">2</span>
            <div>
              <h3 className="showcase-item-title">Configured — toolbar button + chevron</h3>
              <p className="showcase-item-description">After selecting an agent. Two separate buttons (not a split button). Icon resolved from <code>command</code> field. Main: <code>Start new {'<name>'} session</code>; chevron: <code>{TOOLTIP_AGENT_CHEVRON}</code>.</p>
            </div>
          </div>
          <div className="showcase-preview showcase-preview-row">
            <div className="showcase-sub">
              <span className="showcase-sub-label">Claude Code</span>
              <div className="agent-btn-pair">
                <AgentToolbarButton icon={claudeIcon} label="Claude Code" onClick={() => {}} />
                <AgentChevronIconButton onClick={() => {}} />
              </div>
            </div>
            <div className="showcase-sub">
              <span className="showcase-sub-label">Junie</span>
              <div className="agent-btn-pair">
                <AgentToolbarButton icon={junieIcon} label="Junie" onClick={() => {}} />
                <AgentChevronIconButton onClick={() => {}} />
              </div>
            </div>
          </div>
        </div>

        <div className="showcase-item">
          <div className="showcase-item-header">
            <span className="showcase-item-number">3</span>
            <div>
              <h3 className="showcase-item-title">Hidden — unsupported environment</h3>
              <p className="showcase-item-description">RemDev, WSL, Monolith IDE. The AI Agents button is not shown at all — the terminal toolbar appears as usual, without any agent controls.</p>
            </div>
          </div>
        </div>
      </div>

      <div className="handoff-section-divider" />

      <h3 className="subsection-heading">Tooltips</h3>
      <p className="section-description">
        Match <a href="https://www.figma.com/design/KF78r6MRvrfBIl9PDICZTQ/New-IJ-Terminal?node-id=4100-6106" target="_blank" rel="noreferrer">Figma Solution — Tooltips</a>.
        Uses Int UI Kit <code>Tooltip</code> (not the browser <code>title</code> attribute). Wording aligns with Terminal &quot;New Predefined Session&quot; style (<strong>session</strong>).
        Pinned rows use <code>Tooltip</code> <code>alwaysVisible</code> for screenshots.
        Row 2 shows <strong>chevron only</strong> hovered; row 3 shows <strong>main button only</strong> hovered.
      </p>
      <div className="handoff-tooltips-showcase">
        <div className="handoff-tooltip-row handoff-tooltip-row--hover-dropdown">
          <AIAgentsDropdownButton pinTooltip />
        </div>
        <div className="handoff-tooltip-row handoff-tooltip-row--hover-chevron-only">
          <div className="agent-btn-pair">
            <AgentToolbarButton icon={junieIcon} label="Junie" onClick={() => {}} />
            <AgentChevronIconButton pinTooltip onClick={() => {}} />
          </div>
        </div>
        <div className="handoff-tooltip-row handoff-tooltip-row--hover-main-only">
          <div className="agent-btn-pair">
            <AgentToolbarButton icon={junieIcon} label="Junie" onClick={() => {}} pinTooltip />
            <AgentChevronIconButton onClick={() => {}} />
          </div>
        </div>
      </div>
      <ul className="handoff-tooltips-list">
        <li><strong>AI Agents</strong> (first-time dropdown): <code>{TOOLTIP_AI_AGENTS_DROPDOWN}</code></li>
        <li><strong>Chevron</strong> (after agent selected): <code>{TOOLTIP_AGENT_CHEVRON}</code></li>
        <li><strong>Agent button</strong> (main): <code>Start new {'<Agent name>'} session</code> — e.g. <code>{agentToolbarTooltip('Junie')}</code></li>
      </ul>

      <div className="handoff-section-divider" />

      <h3 className="subsection-heading">Agent Picker Popup</h3>
      <p className="section-description">
        When Junie is installed, <strong>Junie</strong> is the first row (promo). When not installed, other agents are listed alphabetically and <strong>Install Junie</strong> is last.
        The <strong>by JetBrains</strong> hint appears on both the installed Junie row and the install row.
      </p>
      <div className="edge-case-row">
        <div className="edge-case-card">
          <span className="edge-case-card-label">Nothing installed</span>
          <div className="popup-showcase-preview">
            <AIAgentsPopup config={[]} showNewBadge onSelect={() => {}} />
          </div>
        </div>
        <div className="edge-case-card">
          <span className="edge-case-card-label">Claude Code + Codex</span>
          <div className="popup-showcase-preview">
            <AIAgentsPopup config={PRESET_CONFIGS.something.config} showNewBadge onSelect={() => {}} />
          </div>
        </div>
        <div className="edge-case-card">
          <span className="edge-case-card-label">All installed</span>
          <div className="popup-showcase-preview">
            <AIAgentsPopup config={PRESET_CONFIGS['junie-installed'].config} onSelect={() => {}} />
          </div>
        </div>
      </div>

      <h4 className="showcase-item-title" style={{ marginTop: 24 }}>"New" badge lifecycle</h4>
      <p className="showcase-item-description" style={{ marginBottom: 12 }}>
        Badge on "Install Junie" disappears after the popup is opened for the first time in the session.
      </p>
      <div className="edge-case-row">
        <div className="edge-case-card">
          <span className="edge-case-card-label">First open (with badge)</span>
          <div className="popup-showcase-preview">
            <AIAgentsPopup config={PRESET_CONFIGS.something.config} showNewBadge onSelect={() => {}} />
          </div>
        </div>
        <div className="edge-case-card">
          <span className="edge-case-card-label">Subsequent opens (no badge)</span>
          <div className="popup-showcase-preview">
            <AIAgentsPopup config={PRESET_CONFIGS.something.config} onSelect={() => {}} />
          </div>
        </div>
      </div>

      <div className="handoff-section-divider" />

      <h3 className="subsection-heading">Three-dots Menu</h3>
      <p className="section-description">
        "Show AI Agents in Toolbar" is in the top group between Terminal Engine and Settings. Checked by default.
      </p>
      <div className="edge-case-row">
        <div className="edge-case-card">
          <span className="edge-case-card-label">Visible (checked)</span>
          <div className="popup-showcase-preview">
            <ThreeDotsMenu agentsVisible={true} />
          </div>
        </div>
        <div className="edge-case-card">
          <span className="edge-case-card-label">Hidden (unchecked)</span>
          <div className="popup-showcase-preview">
            <ThreeDotsMenu agentsVisible={false} />
          </div>
        </div>
      </div>
    </>
  )
}

/* ────────────────────────────────────────────
   Page: Vision — Side Toolbar
   ──────────────────────────────────────────── */

function SideToolbarPage() {
  const [activeAgent, setActiveAgent] = useState(null)

  const agent = activeAgent ? AGENTS[activeAgent] : null
  const termTabs = [{ label: 'Local', closable: true }]
  const termBlocks = agent ? agent.blocks : idleBlocks
  const termInput = agent ? null : idleInput

  if (agent) {
    termTabs.push({ label: agent.label, icon: agent.icon, closable: true })
  }

  return (
    <>
      <h2 className="section-heading">Concept: Left Terminal Toolbar</h2>
      <p className="section-description">
        Terminal now has one surface for tabs and toolbar. But other tool windows in the IDE have left or right vertical toolbars.
        This concept adds a toolbar inside the terminal with icon buttons for favorite agents.
        The last item is a chevron icon button that opens the list of all available agents.
        Users can make any AI agent a favorite to pin it to this toolbar.
      </p>

      <div className="side-toolbar-concept">
        <StripeContainer position="left">
          {installedAgents.map(([id, a]) => (
            <StripeIconButton
              key={id}
              icon={id === 'junie' ? 'nodes/ideaModule' : 'nodes/plugin'}
              title={a.label}
              active={activeAgent === id}
              onClick={() => setActiveAgent(activeAgent === id ? null : id)}
            />
          ))}
          <StripeIconButton
            icon="general/chevronDown"
            title="All agents"
          />
        </StripeContainer>
        <div className="side-toolbar-terminal">
          <TerminalWindow width="100%" height={340}
            tabs={termTabs} activeTab={agent ? 1 : 0}
            blocks={termBlocks} input={termInput}
            actions={['more', 'minimize']} focused
          />
        </div>
      </div>

      <div className="vision-notes">
        <h3 className="vision-notes-title">Design notes</h3>
        <ul className="vision-notes-list">
          <li>Toolbar inside the terminal — consistent with other tool windows that have left/right vertical toolbars</li>
          <li>Icon buttons show favorite agents, monochrome when idle, colored on hover/active</li>
          <li>Last item is a chevron to access all available agents</li>
          <li>Users can mark agents as favorites to pin them to the toolbar</li>
          <li>Scales naturally: adding more agents doesn't affect horizontal tab bar space</li>
        </ul>
      </div>
    </>
  )
}

/* ────────────────────────────────────────────
   Page: Vision — Vertical AI Terminal
   ──────────────────────────────────────────── */

function VerticalTerminalChatPage() {
  const [activeAgent, setActiveAgent] = useState('junie')
  const agent = AGENTS[activeAgent]

  return (
    <>
      <h2 className="section-heading">Concept: Vertical AI Terminal</h2>
      <p className="section-description">
        In the IDE, the right stripe has the AI Assistant chat. A CLI AI Agent is also a conversation — but in terminal form.
        This concept adds a button in the right stripe that opens a vertical terminal with an AI Agent running inside.
        It's the same terminal but vertical, suited for the right-side panel layout.
        The normal Terminal stays on the bottom for shell commands; this AI Terminal only launches AI Agents.
        A dropdown at the top lets users switch between available agents.
      </p>

      <div className="vertical-terminal-concept">
        <div className="vertical-terminal-header">
          <div className="vertical-terminal-header-left">
            <span className="vertical-terminal-header-icon">{agent.icon}</span>
            <ToolbarDropdown text={agent.label} onClick={() => setActiveAgent(activeAgent === 'junie' ? 'claude' : 'junie')} />
          </div>
          <BadgeNew />
        </div>
        <TerminalWindow
          width="100%"
          height={420}
          tabs={[{ label: agent.label, icon: agent.icon, closable: true }]}
          activeTab={0}
          blocks={agent.blocks}
          input={null}
          actions={['more', 'minimize']}
          focused
        />
      </div>

      <div className="vision-notes">
        <h3 className="vision-notes-title">Design notes</h3>
        <ul className="vision-notes-list">
          <li>This is a terminal tool window but vertical — like the AI Assistant panel in the right stripe</li>
          <li>Dropdown at the top to switch between available agents</li>
          <li>Normal Terminal stays on the bottom for shell commands</li>
          <li>AI Terminal only opens AI Agents — no bash/zsh here</li>
          <li>The agent runs in a real terminal — same output as the bottom terminal tab</li>
          <li>Compatible with the current toolbar button approach — this is the evolution</li>
        </ul>
      </div>
    </>
  )
}

/* ────────────────────────────────────────────
   Main UX-3732 Task — sidebar + content
   ──────────────────────────────────────────── */

export default function UX3732Task() {
  const { page = 'overview' } = useParams()
  const navigate = useNavigate()

  const activePage = page
  const setActivePage = (id) => navigate(`/UX-3732/${id}`)

  const groups = []
  let currentGroup = Symbol()
  for (const item of NAV_ITEMS) {
    if (item.group !== currentGroup) {
      currentGroup = item.group
      groups.push({ label: item.group, items: [] })
    }
    groups[groups.length - 1].items.push(item)
  }

  return (
    <TaskShell
      sidebar={
        <aside className="sidebar">
          <div className="sidebar-header">
            <button className="sidebar-back" onClick={() => navigate('/')}>← All Tasks</button>
            <span className="sidebar-badge">UX-3732</span>
            <h1 className="sidebar-title">AI Agents Button</h1>
          </div>
          <nav className="sidebar-nav">
            {groups.map((group, gi) => (
              <div key={gi}>
                {gi > 0 && <div className="sidebar-divider" />}
                {group.label && <div className="sidebar-group-label">{group.label}</div>}
                {group.items.map(item => (
                  <button
                    key={item.id}
                    className={`sidebar-item ${activePage === item.id ? 'active' : ''}`}
                    onClick={() => setActivePage(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            ))}
          </nav>
          <div className="sidebar-footer">
            <p className="sidebar-meta">Terminal UX improvements</p>
          </div>
        </aside>
      }
    >
      {activePage === 'overview' && <OverviewPage />}
      {activePage === 'decided-approach' && <DecidedApproachPage />}
      {activePage === 'flow' && <FlowPage />}
      {activePage === 'junie-install-flow' && <JunieInstallFlowPage />}
      {activePage === 'interactive-prototype' && <PlaygroundPage />}
      {activePage === 'persona-unaware' && <PersonaUnawarePage />}
      {activePage === 'persona-skeptic' && <PersonaSkepticalPage />}
      {activePage === 'persona-enthusiast' && <PersonaEnthusiastPage />}
      {activePage === 'handoff' && <HandoffPage />}
      {activePage === 'vision-side-toolbar' && <SideToolbarPage />}
      {activePage === 'vision-vertical-chat' && <VerticalTerminalChatPage />}
      {activePage === 'archive-v1' && <ArchiveV1Page />}
      {activePage === 'archive-v2' && <ArchiveV2Page />}
    </TaskShell>
  )
}
