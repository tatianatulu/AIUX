import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  MainWindow,
  DEFAULT_EDITOR_TABS,
  DEFAULT_EDITOR_TAB_CONTENTS,
  defaultRightPanelContent,
  Icon,
  MainToolbar,
  MainToolbarDropdown,
  Popup,
  TerminalWindow,
  ToolWindow,
} from '@jetbrains/int-ui-kit'
import TaskShell from '../components/TaskShell'
import './UX3730.css'

const claudeIconUrl = new URL('../assets/claude.svg', import.meta.url).href
const codexIconUrl = new URL('../assets/openAI.svg', import.meta.url).href
const geminiIconUrl = new URL('../assets/gemini.svg', import.meta.url).href
const junieIconUrl = new URL('../assets/junie.svg', import.meta.url).href
const githubCopilotIconUrl = new URL('../assets/github-copilot.svg', import.meta.url).href
const acpIconUrl = new URL('../assets/acp.svg', import.meta.url).href
const privacyIconUrl = new URL('../assets/privacy.svg', import.meta.url).href

const NAV_ITEMS = [
  { id: 'prototype', label: 'Prototype' },
]

const EDITOR_TABS = [
  ...DEFAULT_EDITOR_TABS.slice(0, 3),
]

const AGENT_MENU_ITEMS = [
  {
    id: 'claude',
    label: 'Claude Code',
    command: 'claude',
    icon: claudeIconUrl,
    lines: [
      { type: 'output', text: 'Claude Code v1.0.32' },
      { type: 'output', text: '' },
      { type: 'output', text: '> Ready. What would you like to work on?' },
    ],
  },
  {
    id: 'codex',
    label: 'Codex',
    command: 'codex',
    icon: codexIconUrl,
    lines: [
      { type: 'output', text: 'Codex CLI' },
      { type: 'output', text: '' },
      { type: 'output', text: '> Ready. Describe the coding task.' },
    ],
  },
  {
    id: 'gemini',
    label: 'Gemini CLI',
    command: 'gemini',
    icon: geminiIconUrl,
    lines: [
      { type: 'output', text: 'Gemini CLI' },
      { type: 'output', text: '' },
      { type: 'output', text: '> Ready for a prompt.' },
    ],
  },
  {
    id: 'junie',
    label: 'Junie',
    command: 'junie',
    hint: 'by JetBrains',
    icon: junieIconUrl,
    lines: [
      { type: 'output', text: 'Junie AI' },
      { type: 'output', text: '' },
      { type: 'output', text: '> Ready to help with this project.' },
    ],
  },
]

function AgentMenuIcon({ src, alt = '' }) {
  return <img className="ux3730-ai-agent-menu-icon-img" src={src} width={16} height={16} alt={alt} />
}

function AIAssistantIconBubble({ src, alt = '' }) {
  return (
    <span className="ux3730-ai-assistant-icon-bubble">
      <AgentMenuIcon src={src} alt={alt} />
    </span>
  )
}

function UseAIAgentMenu({ onSelect }) {
  return (
    <Popup visible className="ux3730-ai-agent-menu" style={{ position: 'static', width: '322px' }}>
      <div className="ux3730-ai-agent-menu-section">New Terminal Session</div>
      {AGENT_MENU_ITEMS.map((agent) => (
        <button
          key={agent.id}
          type="button"
          className="ux3730-ai-agent-menu-row"
          onClick={() => onSelect?.(agent.id)}
        >
          <span className="ux3730-ai-agent-menu-icon">
            <AgentMenuIcon src={agent.icon} />
          </span>
          <span className="ux3730-ai-agent-menu-label">{agent.label}</span>
          {agent.hint && <span className="ux3730-ai-agent-menu-hint">{agent.hint}</span>}
        </button>
      ))}
      <div className="ux3730-ai-agent-menu-separator" />
      <button
        type="button"
        className="ux3730-ai-agent-menu-row ux3730-ai-agent-menu-row-multiline"
        onClick={() => onSelect?.('ai-assistant')}
      >
        <span className="ux3730-ai-agent-menu-icon">
          <Icon name="aiAssistant/aiAssistantColored" size={16} />
        </span>
        <span className="ux3730-ai-agent-menu-label-stack">
          <span className="ux3730-ai-agent-menu-label">Try Agents in AI Assistant...</span>
          <span className="ux3730-ai-agent-menu-subtitle">Chat with agent integrated in the IDE</span>
        </span>
      </button>
    </Popup>
  )
}

function TerminalEditorContent({ session }) {
  return (
    <div className="ux3730-editor-terminal-host">
      <TerminalWindow
        contentOnly
        width="100%"
        height="100%"
        tabs={[{ label: session.agent.label, icon: <AgentMenuIcon src={session.agent.icon} />, closable: true }]}
        activeTab={0}
        blocks={[
          {
            path: '~/IdeaProjects/ai',
            lines: [
              { type: 'command', text: session.agent.command },
              ...session.agent.lines,
            ],
          },
        ]}
        input={null}
        actions={['more', 'minimize']}
        onActionClick={() => {}}
      />
    </div>
  )
}

function buildAgentEditorTab(session) {
  return {
    id: session.id,
    label: session.agent.label,
    icon: <AgentMenuIcon src={session.agent.icon} alt="" />,
    closable: true,
  }
}

function buildEditorTabContents(agentSessions) {
  const contents = { ...DEFAULT_EDITOR_TAB_CONTENTS }

  for (const session of agentSessions) {
    contents[session.id] = {
      embeddedContent: <TerminalEditorContent session={session} />,
      readOnly: true,
      showLineNumbers: false,
      showReaderMode: false,
    }
  }

  return contents
}

function AIAssistantAgentPicker({ context }) {
  return (
    <ToolWindow
      title="AI Assistant"
      layoutMode={context.toolWindowLayoutMode}
      actions={['more', 'minimize']}
      focused={context.focusedPanel === 'right'}
      onFocus={() => context.setFocusedPanel('right')}
      onActionClick={(action) => {
        if (action === 'minimize') context.setShowRightPanel(false)
      }}
      className="ux3730-ai-assistant-window main-window-tool-window main-window-tool-window-right"
    >
      <div className="ux3730-ai-assistant-content">
        <div className="ux3730-ai-assistant-main">
          <h3>Pair Your IDE Intelligence with AI</h3>

          <div className="ux3730-ai-assistant-stack">
            <div className="ux3730-ai-assistant-block">
              <div className="ux3730-ai-assistant-meta-row">
                <span>Start with JetBrains AI subscription</span>
                <button type="button">Pricing↗</button>
              </div>

              <button type="button" className="ux3730-ai-subscription-card">
                <span className="ux3730-ai-subscription-icons">
                  <AIAssistantIconBubble src={claudeIconUrl} />
                  <AIAssistantIconBubble src={codexIconUrl} />
                  <AIAssistantIconBubble src={junieIconUrl} />
                  <AIAssistantIconBubble src={geminiIconUrl} />
                </span>
                <span className="ux3730-ai-subscription-copy">
                  <span>One subscription for Claude, Codex, Gemini, Junie </span>
                  <span>& AI Commit messages generation, AI code completion and more</span>
                </span>
                <Icon name="general/chevronRight" size={16} />
              </button>
            </div>

            <div className="ux3730-ai-assistant-block">
              <div className="ux3730-ai-assistant-section-label">Or pick your preferred agent</div>

              <div className="ux3730-ai-assistant-agent-list">
                <button type="button" className="ux3730-ai-assistant-agent-row">
                  <AgentMenuIcon src={geminiIconUrl} />
                  <span>Gemini</span>
                </button>
                <button type="button" className="ux3730-ai-assistant-agent-row">
                  <AgentMenuIcon src={codexIconUrl} />
                  <span>Codex</span>
                </button>
                <button type="button" className="ux3730-ai-assistant-agent-row">
                  <AgentMenuIcon src={junieIconUrl} />
                  <span>Junie by JetBrains</span>
                </button>
                <button type="button" className="ux3730-ai-assistant-agent-row">
                  <AgentMenuIcon src={claudeIconUrl} />
                  <span>Claude Agent</span>
                </button>
                <button type="button" className="ux3730-ai-assistant-agent-row">
                  <AgentMenuIcon src={githubCopilotIconUrl} />
                  <span>GitHub Copilot</span>
                </button>
                <button type="button" className="ux3730-ai-assistant-agent-row ux3730-ai-assistant-agent-row-multiline">
                  <span className="ux3730-ai-assistant-acp-icon">
                    <img src={acpIconUrl} alt="" />
                  </span>
                  <span>
                    <span>More Agents with ACP...</span>
                    <span>Cline, Cursor, Kilo, Mistral and more with ACP technology</span>
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="ux3730-ai-assistant-privacy">
          <img className="ux3730-ai-assistant-privacy-icon" src={privacyIconUrl} alt="" />
          <p>
            JetBrains AI does not use your data or code to train models. <a>Data Collection and Use Policy</a> ↗.
            {' '}
            By proceeding you agree with <a>JetBrains AI Acceptable Use Policy</a>↗
          </p>
        </div>
      </div>
    </ToolWindow>
  )
}

function UseAIAgentDropdown({ selectedAgent, onAgentSelect, onAssistantSelect }) {
  const [runPopupOpen, setRunPopupOpen] = useState(false)
  const runDropdownRef = useRef(null)

  useEffect(() => {
    if (!runPopupOpen) return undefined

    const handleMouseDown = (event) => {
      if (runDropdownRef.current && !runDropdownRef.current.contains(event.target)) {
        setRunPopupOpen(false)
      }
    }

    document.addEventListener('mousedown', handleMouseDown)
    return () => document.removeEventListener('mousedown', handleMouseDown)
  }, [runPopupOpen])

  return (
    <div className="ux3730-ai-agent-dropdown" ref={runDropdownRef}>
      <MainToolbarDropdown
        icon={selectedAgent ? <AgentMenuIcon src={selectedAgent.icon} /> : 'aiAssistant/aiAssistantColored'}
        text={selectedAgent ? 'New Session' : 'Use AI Agent'}
        className={runPopupOpen ? 'main-toolbar-dropdown-pressed' : ''}
        onClick={() => setRunPopupOpen((value) => !value)}
      />
      {runPopupOpen && (
        <div className="ux3730-ai-agent-menu-wrap">
          <UseAIAgentMenu
            onSelect={(agentId) => {
              setRunPopupOpen(false)
              if (agentId === 'ai-assistant') {
                onAssistantSelect?.()
              } else {
                onAgentSelect?.(agentId)
              }
            }}
          />
        </div>
      )}
    </div>
  )
}

function MainAppToolbar({ selectedAgent, onAgentSelect, onAssistantSelect }) {
  return (
    <MainToolbar
      projectName="ai"
      projectIcon="AI"
      projectColor="cobalt"
      branchName="main"
      runConfig="IDEA Community"
      leftExtra={(
        <UseAIAgentDropdown
          selectedAgent={selectedAgent}
          onAgentSelect={onAgentSelect}
          onAssistantSelect={onAssistantSelect}
        />
      )}
      rightActions={[
        { icon: 'general/search@20x20', tooltip: 'Search Everywhere' },
        { icon: 'general/settings@20x20', tooltip: 'Settings' },
      ]}
      className="ux3730-main-toolbar"
    />
  )
}

function MainAppWindowPrototype() {
  const [activeEditorTab, setActiveEditorTab] = useState(0)
  const [agentSessions, setAgentSessions] = useState([])
  const [selectedAgent, setSelectedAgent] = useState(null)
  const [aiAssistantOpen, setAiAssistantOpen] = useState(false)
  const [mainWindowVersion, setMainWindowVersion] = useState(0)
  const nextSessionId = useRef(1)

  const editorTabs = [
    ...EDITOR_TABS,
    ...agentSessions.map(buildAgentEditorTab),
  ]

  const editorTabContents = buildEditorTabContents(agentSessions)

  const handleAgentSelect = (agentId) => {
    const agent = AGENT_MENU_ITEMS.find((item) => item.id === agentId)
    if (!agent) return

    const session = {
      id: `ux3730-agent-session-${nextSessionId.current}`,
      agent,
    }
    nextSessionId.current += 1

    setSelectedAgent(agent)
    setAgentSessions([...agentSessions, session])
    setActiveEditorTab(EDITOR_TABS.length + agentSessions.length)
  }

  const handleEditorTabClose = (index) => {
    if (index < EDITOR_TABS.length) return

    const sessionIndex = index - EDITOR_TABS.length
    const nextSessions = agentSessions.filter((_, currentIndex) => currentIndex !== sessionIndex)

    setAgentSessions(nextSessions)
    setActiveEditorTab((currentActiveTab) => {
      if (nextSessions.length === 0) {
        return Math.min(index, EDITOR_TABS.length - 1)
      }

      if (currentActiveTab === index) {
        return Math.min(index, EDITOR_TABS.length + nextSessions.length - 1)
      }

      if (currentActiveTab > index) {
        return currentActiveTab - 1
      }

      return Math.min(currentActiveTab, EDITOR_TABS.length + nextSessions.length - 1)
    })
  }

  const handleAssistantSelect = () => {
    setAiAssistantOpen(true)
    setMainWindowVersion((version) => version + 1)
  }

  const rightPanelContent = (id, context) => {
    if (id === 'ai' && aiAssistantOpen) {
      return <AIAssistantAgentPicker context={context} />
    }

    return defaultRightPanelContent(id, context)
  }

  return (
    <section className="ux3730-prototype-page">
      <div className="ux3730-prototype-header">
        <div>
          <h2 className="section-heading">TUI + GUI entry point</h2>
          <p className="section-description">
            Main app window prototype.
          </p>
        </div>
      </div>

      <div className="ux3730-main-window-wrap">
        <MainWindow
          key={mainWindowVersion}
          height="100%"
          projectName="ai"
          projectIcon="AI"
          projectColor="cobalt"
          branchName="main"
          runConfig="ai"
          defaultOpenToolWindows={aiAssistantOpen ? ['project', 'ai'] : ['project']}
          editorTabs={editorTabs}
          activeEditorTab={activeEditorTab}
          onEditorTabChange={setActiveEditorTab}
          onEditorTabClose={handleEditorTabClose}
          editorTabContents={editorTabContents}
          initialRightPanelWidth={450}
          minRightPanelWidth={386}
          rightPanelContent={rightPanelContent}
          toolbar={(
            <MainAppToolbar
              selectedAgent={selectedAgent}
              onAgentSelect={handleAgentSelect}
              onAssistantSelect={handleAssistantSelect}
            />
          )}
        />
      </div>
    </section>
  )
}

export default function UX3730Task() {
  const { page = 'prototype' } = useParams()
  const navigate = useNavigate()

  const activePage = NAV_ITEMS.some((item) => item.id === page) ? page : 'prototype'
  const setActivePage = (id) => navigate(`/AIUX/${id}`)

  return (
    <TaskShell
      sidebar={
        <aside className="sidebar">
          <div className="sidebar-header">
            <button className="sidebar-back" onClick={() => navigate('/')}>← All Tasks</button>
            <span className="sidebar-badge">AIUX</span>
            <h1 className="sidebar-title">TUI + GUI entry point</h1>
          </div>
          <nav className="sidebar-nav">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                className={`sidebar-item ${activePage === item.id ? 'active' : ''}`}
                onClick={() => setActivePage(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </aside>
      }
    >
      <MainAppWindowPrototype />
    </TaskShell>
  )
}
