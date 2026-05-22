import { useState, useRef, useEffect } from 'react'
import { TerminalWindow, Popup, PopupCell, Icon, IconButton, ToolbarDropdown, MainWindow, DEFAULT_EDITOR_TABS, Button, Banner, BadgeNew, Tooltip, Editor } from '@jetbrains/int-ui-kit'
import DemoPlayer from '../../components/DemoPlayer'
import '../../styles/MarkdownPage.css'
import './UX3732.css'

const claudeIconUrl = new URL('../../assets/claude.svg', import.meta.url).href
const junieIconUrl = new URL('../../assets/junie.svg', import.meta.url).href
const openAIIconUrl = new URL('../../assets/openAI.svg', import.meta.url).href

const junieIcon = <img src={junieIconUrl} width={16} height={16} alt="" />
const claudeIcon = <img src={claudeIconUrl} width={16} height={16} alt="" />
const codexIcon = <img src={openAIIconUrl} width={16} height={16} alt="" />

/* ────────────────────────────────────────────
   Agent data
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

const idleBlocks = [{ path: '~/IdeaProjects/my-app', lines: [{ type: 'output', text: '' }] }]
const idleInput = { path: '~/IdeaProjects/my-app', branch: 'main' }

const junieInstallProgressBlocks = [
  { path: '~/IdeaProjects/my-app', lines: [{ type: 'command', text: 'curl -fsSL https://junie.jetbrains.com/install.sh | sh' }] },
  { path: '', lines: [
    { type: 'output', text: '  Downloading Junie CLI...' },
    { type: 'output', text: '  ████████████░░░░░░░░  62%' },
  ]},
]

const junieInstallDoneBlocks = [
  { path: '~/IdeaProjects/my-app', lines: [{ type: 'command', text: 'curl -fsSL https://junie.jetbrains.com/install.sh | sh' }] },
  { path: '', lines: [
    { type: 'output', text: '  Downloading Junie CLI...' },
    { type: 'output', text: '  ████████████████████  100%' },
    { type: 'output', text: '' },
    { type: 'output', text: '  ✓ Junie CLI v2.1.0 installed successfully' },
  ]},
]

/* ────────────────────────────────────────────
   Components
   ──────────────────────────────────────────── */

function AgentToolbarButton({ icon, label, onClick, disabled }) {
  return (
    <button
      className={`agent-toolbar-btn${disabled ? ' disabled' : ''}`}
      onClick={onClick}
      title={label}
      disabled={disabled}
    >
      {icon && <span className="agent-toolbar-btn-icon">{icon}</span>}
      <span className="agent-toolbar-btn-label">{label}</span>
    </button>
  )
}

function AIAgentsDropdownButton({ onClick, isOpen, disabled }) {
  return (
    <ToolbarDropdown
      text="AI Agents"
      onClick={onClick}
      disabled={disabled}
      className={isOpen ? 'toolbar-dropdown-pressed' : ''}
    />
  )
}

/* AIAgentsPopup v2 — includes Edit… option */
function AIAgentsPopup({ onSelect, config = [], showNewBadge = false }) {
  const junieInConfig = config.some(a => a.command === 'junie')
  const sortedConfig = [...config].sort((a, b) => a.name.localeCompare(b.name))

  return (
    <Popup visible>
      {sortedConfig.map((agent, i) => (
        <PopupCell key={i} icon={agentIconForCommand(agent.command)} onClick={() => onSelect?.(`agent-${agent.command}`)}>
          {agent.name}
        </PopupCell>
      ))}
      {!junieInConfig && (
        <PopupCell icon={junieIcon} onClick={() => onSelect?.('install-junie')}>
          <span className="popup-cell-with-badge">
            Install Junie CLI
            <span className="popup-cell-inline-hint">by JetBrains</span>
            {showNewBadge && <BadgeNew />}
          </span>
        </PopupCell>
      )}
      <PopupCell type="separator" />
      <PopupCell onClick={() => onSelect?.('edit')}>Edit…</PopupCell>
    </Popup>
  )
}

/* ThreeDotsMenu v2 — original order (pre-spec-v3 fix) */
function ThreeDotsMenu({ agentsVisible = true, onToggleAgents }) {
  return (
    <Popup visible>
      <PopupCell iconGap onClick={() => {}}>Rename Session</PopupCell>
      <PopupCell iconGap onClick={() => {}}>Move to Editor</PopupCell>
      <PopupCell iconGap submenu onClick={() => {}}>Terminal Engine</PopupCell>
      <PopupCell icon="general/settings" onClick={() => {}}>Settings</PopupCell>
      <PopupCell type="separator" />
      <PopupCell iconGap onClick={() => {}}>Close All</PopupCell>
      <PopupCell
        icon={agentsVisible ? 'actions/checked' : undefined}
        iconGap={!agentsVisible}
        onClick={onToggleAgents}
      >
        Show AI Agents in Toolbar
      </PopupCell>
      <PopupCell icon="actions/checked" onClick={() => {}}>Show Toolbar</PopupCell>
      <PopupCell iconGap onClick={() => {}}>Group Tabs</PopupCell>
      <PopupCell iconGap submenu onClick={() => {}}>View Mode</PopupCell>
      <PopupCell iconGap submenu onClick={() => {}}>Move to</PopupCell>
      <PopupCell iconGap submenu onClick={() => {}}>Resize</PopupCell>
      <PopupCell type="separator" />
      <PopupCell iconGap onClick={() => {}}>Remove from Sidebar</PopupCell>
      <PopupCell type="separator" />
      <PopupCell iconGap shortcut="⇧⎋" onClick={() => {}}>Hide</PopupCell>
    </Popup>
  )
}

function EditConfigOverlay({ configText, onClose }) {
  return (
    <div style={{
      position: 'absolute', inset: 0, zIndex: 10,
      background: 'var(--bg-default)', display: 'flex', flexDirection: 'column',
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', gap: 6, padding: '4px 8px',
        borderBottom: '1px solid var(--border-default)',
        fontSize: 12, color: 'var(--text-default)',
      }}>
        <Icon name="general/settings" size={14} />
        <span>terminal-ai-agents.json</span>
        <button
          onClick={onClose}
          style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', padding: 2, display: 'flex' }}
        >
          <Icon name="general/close" size={12} />
        </button>
      </div>
      <div style={{ flex: 1, overflow: 'auto', padding: '8px 0' }}>
        <Editor
          code={configText}
          language="javascript"
          showLineNumbers
          readOnly
        />
      </div>
    </div>
  )
}

function VariantTerminal({ state = 'first-time', selectedAgent = null, tabs, activeTab, blocks, input, height = 280, onButtonClick, onMainClick, onActionClick, onTabChange }) {
  const agent = selectedAgent ? AGENTS[selectedAgent] : null
  const isPickerOpen = state === 'picker-open'
  const noop = () => {}

  let buttonEl = null
  if (state === 'hidden') {
    buttonEl = null
  } else if (state === 'first-time' || (state === 'picker-open' && !agent)) {
    buttonEl = <AIAgentsDropdownButton onClick={onButtonClick || noop} isOpen={isPickerOpen} />
  } else if (agent) {
    buttonEl = (
      <div className="agent-btn-pair">
        <AgentToolbarButton icon={agent.icon} label={agent.label} onClick={onMainClick || noop} />
        <IconButton icon="general/chevronDown" onClick={onButtonClick || noop} toggled={isPickerOpen} tooltip="Choose agent" />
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
        state={p.state} selectedAgent={p.selectedAgent}
        tabs={p.tabs} activeTab={p.activeTab}
        blocks={p.blocks} input={p.input}
        onButtonClick={handleButtonClick} onMainClick={handleButtonClick}
      />
      {p.state === 'picker-open' && (
        <div className="demo-overlay-popup demo-overlay-popup-right">
          <AIAgentsPopup config={p.config ?? DEFAULT_CONFIG} showNewBadge={p.showNewBadge} onSelect={handlePopupSelect} />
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

/* ────────────────────────────────────────────
   Flow phase data
   ──────────────────────────────────────────── */

const FLOW_PHASES = [
  { label: 'First time', duration: 2500, instruction: 'Click "AI Agents" to open the picker.', state: 'first-time', trigger: 'open-picker', tabs: [{ label: 'Local', closable: true }], activeTab: 0, blocks: idleBlocks, input: idleInput },
  { label: 'Picker opens', duration: 3000, instruction: 'Click "Claude Code".', state: 'picker-open', config: [{ name: 'Claude Code', command: 'claude' }], trigger: 'agent-claude', tabs: [{ label: 'Local', closable: true }], activeTab: 0, blocks: idleBlocks, input: idleInput },
  { label: 'Button transforms', duration: 2500, instruction: 'Button transformed. Click to continue.', state: 'configured', selectedAgent: 'claude', trigger: 'click', tabs: [{ label: 'Local', closable: true }, { label: '✳ Claude Code', closable: true }], activeTab: 1, blocks: AGENTS.claude.blocks, input: null },
  { label: 'Hidden via three-dots', duration: 2500, instruction: 'Button hidden. Click to restart.', state: 'hidden', trigger: 'click', tabs: [{ label: 'Local', closable: true }], activeTab: 0, blocks: idleBlocks, input: idleInput },
]

const PERSONA_ENTHUSIAST_PHASES = [
  { label: 'Sees button — "finally!"', duration: 2000, instruction: 'Click "AI Agents".', state: 'first-time', trigger: 'open-picker', tabs: [{ label: 'Local', closable: true }], activeTab: 0, blocks: idleBlocks, input: idleInput },
  { label: 'Selects Claude Code', duration: 2500, instruction: 'Click "Claude Code".', state: 'picker-open', config: [{ name: 'Claude Code', command: 'claude' }], trigger: 'agent-claude', tabs: [{ label: 'Local', closable: true }], activeTab: 0, blocks: idleBlocks, input: idleInput },
  { label: 'One-click launch daily', duration: 2500, instruction: 'Claude Code running. Click to continue.', state: 'configured', selectedAgent: 'claude', trigger: 'click', tabs: [{ label: 'Local', closable: true }, { label: '✳ Claude Code', closable: true }], activeTab: 1, blocks: AGENTS.claude.blocks, input: null },
  { label: 'Opens Edit… to add custom agent', duration: 2500, instruction: 'Config editor is open. Click to restart.', state: 'configured', selectedAgent: 'claude', trigger: 'click', tabs: [{ label: 'Local', closable: true }], activeTab: 0, blocks: idleBlocks, input: idleInput, showEditConfig: true },
]

const JUNIE_INSTALL_PHASES = [
  { label: 'Picker shows "Install Junie CLI"', duration: 3000, instruction: 'Click "Install Junie CLI".', state: 'picker-open', config: [], showNewBadge: true, trigger: 'install-junie', tabs: [{ label: 'Local', closable: true }], activeTab: 0, blocks: idleBlocks, input: idleInput },
  { label: 'Installation starts', duration: 3000, instruction: 'Installing… click to continue.', state: 'first-time', trigger: 'click', tabs: [{ label: 'Installing Junie…', closable: false }], activeTab: 0, blocks: junieInstallProgressBlocks, input: null },
  { label: 'Junie runs', duration: 3000, instruction: 'Junie started. Tab and button updated.', state: 'configured', selectedAgent: 'junie', trigger: 'click', tabs: [{ label: 'Junie', icon: junieIcon, closable: true }], activeTab: 0, blocks: AGENTS.junie.blocks, input: null },
]

/* ────────────────────────────────────────────
   Interactive Prototype (v2 — with Edit)
   ──────────────────────────────────────────── */

function PlaygroundV2() {
  const [selectedAgent, setSelectedAgent] = useState(null)
  const [tabs, setTabs] = useState([{ label: 'Local', closable: true }])
  const [activeTab, setActiveTab] = useState(0)
  const [blocks, setBlocks] = useState(idleBlocks)
  const [input, setInput] = useState(idleInput)
  const [agentsVisible, setAgentsVisible] = useState(true)
  const [popupOpen, setPopupOpen] = useState(false)
  const [moreMenuOpen, setMoreMenuOpen] = useState(false)
  const [newBadgeSeen, setNewBadgeSeen] = useState(false)
  const [installState, setInstallState] = useState('something')
  const [config, setConfig] = useState(PRESET_CONFIGS.something.config)
  const [configText, setConfigText] = useState(JSON.stringify(PRESET_CONFIGS.something.config, null, 2))
  const [editorTabs, setEditorTabs] = useState(() => DEFAULT_EDITOR_TABS.slice(0, 2))
  const [activeEditorTab, setActiveEditorTab] = useState(0)
  const CONFIG_TAB_ID = 'ai-agents-config'
  const popupRef = useRef(null)
  const moreRef = useRef(null)

  useEffect(() => {
    if (!popupOpen && !moreMenuOpen) return
    function handleClick(e) {
      if (popupRef.current && !popupRef.current.contains(e.target)) {
        if (!newBadgeSeen) setNewBadgeSeen(true)
        setPopupOpen(false)
      }
      if (moreRef.current && !moreRef.current.contains(e.target)) setMoreMenuOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [popupOpen, moreMenuOpen])

  function handleInstallStateChange(newState) {
    setInstallState(newState)
    const newConfig = PRESET_CONFIGS[newState].config
    setConfig(newConfig)
    setConfigText(JSON.stringify(newConfig, null, 2))
  }

  function openConfigTab() {
    const existingIdx = editorTabs.findIndex(t => t.id === CONFIG_TAB_ID)
    if (existingIdx >= 0) {
      setActiveEditorTab(existingIdx)
    } else {
      const newTabs = [...editorTabs, { id: CONFIG_TAB_ID, label: 'terminal-ai-agents.json', icon: 'fileTypes/json', closable: true }]
      setEditorTabs(newTabs)
      setActiveEditorTab(newTabs.length - 1)
    }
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
        setConfigText(JSON.stringify(updatedConfig, null, 2))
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
    if (id === 'edit') { openConfigTab(); return }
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
    if (nextActive === 0) { setBlocks(idleBlocks); setInput(idleInput) }
  }

  function handleTabChange(tabIndex) {
    setActiveTab(tabIndex)
    if (tabIndex === 0) { setBlocks(idleBlocks); setInput(idleInput) }
    else if (selectedAgent) {
      const agent = AGENTS[selectedAgent]
      if (agent) { setBlocks(agent.blocks); setInput(null) }
    }
  }

  function handleActionClick(action, data) {
    if (action === 'more') setMoreMenuOpen(!moreMenuOpen)
    else if (action === 'tabClose') handleTabClose(data)
  }

  function handleButtonClick() {
    const willOpen = !popupOpen
    if (!willOpen && !newBadgeSeen) setNewBadgeSeen(true)
    setPopupOpen(willOpen)
  }

  function handleMainClick() {
    if (selectedAgent) launchAgent(selectedAgent)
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
    setConfigText(JSON.stringify(PRESET_CONFIGS.something.config, null, 2))
    setEditorTabs(DEFAULT_EDITOR_TABS.slice(0, 2))
    setActiveEditorTab(0)
  }

  const agent = selectedAgent ? AGENTS[selectedAgent] : null

  let buttonEl = null
  if (agentsVisible) {
    if (!agent) {
      buttonEl = (
        <div className="agent-btn-wrap" ref={popupRef}>
          <AIAgentsDropdownButton onClick={handleButtonClick} isOpen={popupOpen} />
          {popupOpen && (
            <div className="floating-popup floating-popup-right">
              <AIAgentsPopup config={config} onSelect={handleSelect} showNewBadge={!newBadgeSeen} />
            </div>
          )}
        </div>
      )
    } else {
      buttonEl = (
        <div className="agent-btn-wrap" ref={popupRef}>
          <div className="agent-btn-pair">
            <AgentToolbarButton icon={agent.icon} label={agent.label} onClick={handleMainClick} />
            <IconButton icon="general/chevronDown" onClick={handleButtonClick} toggled={popupOpen} tooltip="Choose agent" />
          </div>
          {popupOpen && (
            <div className="floating-popup floating-popup-right">
              <AIAgentsPopup config={config} onSelect={handleSelect} showNewBadge={!newBadgeSeen} />
            </div>
          )}
        </div>
      )
    }
  }

  return (
    <>
      <h3 className="subsection-heading">Interactive Prototype</h3>
      <p className="section-description">
        Full IDE context with the AI Agents button. Use the state selector to change which agents are installed.
        Click "Edit…" in the popup to open the config JSON in the editor and see the dropdown update live.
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
          editorCode={editorTabs[activeEditorTab]?.id === CONFIG_TAB_ID ? configText : undefined}
          editorLanguage={editorTabs[activeEditorTab]?.id === CONFIG_TAB_ID ? 'json' : undefined}
          onEditorCodeChange={editorTabs[activeEditorTab]?.id === CONFIG_TAB_ID ? (newText) => {
            setConfigText(newText)
            try {
              const parsed = JSON.parse(newText)
              if (Array.isArray(parsed)) setConfig(parsed)
            } catch { /* keep last valid config while typing */ }
          } : undefined}
        />

        <div className="playground-terminal-overlay">
          <TerminalWindow width="100%" height={180}
            tabs={tabs} activeTab={activeTab}
            onTabChange={handleTabChange}
            blocks={blocks} input={input}
            actions={['more', 'minimize']} focused
            onActionClick={handleActionClick}
            toolbarExtra={buttonEl}
          />

          {moreMenuOpen && (
            <div className="floating-popup floating-popup-right" ref={moreRef} style={{ top: 32 }}>
              <ThreeDotsMenu
                agentsVisible={agentsVisible}
                onToggleAgents={() => { setAgentsVisible(!agentsVisible); setMoreMenuOpen(false) }}
              />
            </div>
          )}
        </div>
      </div>

      {!agentsVisible && (
        <Banner type="info" style={{ marginTop: 16, maxWidth: 600 }}>
          Button hidden. Click ⋯ → "Show AI Agents in Toolbar" to restore.
        </Banner>
      )}
    </>
  )
}

/* ────────────────────────────────────────────
   Persona flows (v2)
   ──────────────────────────────────────────── */

function EnthusiastFlow() {
  return (
    <>
      <h3 className="subsection-heading">Persona: AI-Enthusiast (includes Edit… flow)</h3>
      <p className="section-description">
        Power user who already runs Claude Code daily. Selects the agent, then opens Edit… to add a custom agent command.
      </p>
      <DemoPlayer
        phases={PERSONA_ENTHUSIAST_PHASES}
        renderTerminal={(p) => {
          if (p.showEditConfig) {
            return (
              <div style={{ position: 'relative' }}>
                <EditConfigOverlay configText={JSON.stringify(DEFAULT_CONFIG, null, 2)} onClose={() => {}} />
                <VariantTerminal state={p.state} selectedAgent={p.selectedAgent} tabs={p.tabs} activeTab={p.activeTab} blocks={p.blocks} input={p.input} />
              </div>
            )
          }
          return <DemoTerminalWithPopup {...p} />
        }}
      />
    </>
  )
}

function JunieInstallFlow() {
  return (
    <>
      <h3 className="subsection-heading">Junie Installation Flow</h3>
      <p className="section-description">
        What happens when a user clicks "Install Junie CLI". IDE runs the installer, shows progress, then auto-launches Junie.
      </p>
      <DemoPlayer
        phases={JUNIE_INSTALL_PHASES}
        renderTerminal={(p, phase, onAdvance) => <DemoTerminalWithPopup {...p} onAdvance={onAdvance} />}
      />
    </>
  )
}

/* ────────────────────────────────────────────
   Archive V2 Page export
   ──────────────────────────────────────────── */

export default function ArchiveV2Page() {
  return (
    <>
      <Banner type="warning" style={{ marginBottom: 24 }}>
        Archived — Spec v2. Decided approach before March 2026 team feedback.
      </Banner>

      <h2 className="section-heading">Spec v2 — With Edit Option</h2>

      <div className="vision-notes" style={{ marginBottom: 32 }}>
        <h3 className="vision-notes-title">What changed in Spec v3</h3>
        <ul className="vision-notes-list">
          <li><strong>Removed:</strong> "Edit…" option from the AI Agents popup (and the terminal-ai-agents.json config flow)</li>
          <li><strong>Fixed:</strong> "Show AI Agents in Toolbar" now lives in the top group of both context menus (between Terminal Engine and Settings), not above "Show Toolbar"</li>
          <li><strong>Claude tab:</strong> No icon on the Claude Code tab — the ✳ symbol in the title serves as the visual indicator</li>
        </ul>
      </div>

      <PlaygroundV2 />

      <div className="handoff-section-divider" />

      <EnthusiastFlow />

      <div style={{ marginTop: 40 }}>
        <JunieInstallFlow />
      </div>
    </>
  )
}
