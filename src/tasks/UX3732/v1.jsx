import { useState } from 'react'
import { TerminalWindow, Popup, PopupCell, IconButton, ToolbarDropdown, Banner } from '@jetbrains/int-ui-kit'
import '../../styles/MarkdownPage.css'
import './UX3732.css'

const claudeIconUrl = new URL('../../assets/claude.svg', import.meta.url).href
const junieIconUrl = new URL('../../assets/junie.svg', import.meta.url).href

const junieIcon = <img src={junieIconUrl} width={16} height={16} alt="" />
const claudeIcon = <img src={claudeIconUrl} width={16} height={16} alt="" />

const idleBlocks = [{ path: '~/IdeaProjects/my-app', lines: [{ type: 'output', text: '' }] }]
const idleInput = { path: '~/IdeaProjects/my-app', branch: 'main' }

const claudeRunningBlocks = [
  { path: '~/IdeaProjects/my-app', lines: [{ type: 'command', text: 'claude' }] },
  { path: '', lines: [
    { type: 'output', text: '╭──────────────────────────────────────────╮' },
    { type: 'output', text: '│  Claude Code         v1.0.32             │' },
    { type: 'output', text: '╰──────────────────────────────────────────╯' },
    { type: 'output', text: '' },
    { type: 'output', text: '> Ready. What would you like to do?' },
  ]},
]

/* ─── Small shared components ─── */

function AgentToolbarBtn({ icon, label, onClick }) {
  return (
    <button className="agent-toolbar-btn" onClick={onClick} title={label}>
      {icon && <span className="agent-toolbar-btn-icon">{icon}</span>}
      {label && <span className="agent-toolbar-btn-label">{label}</span>}
    </button>
  )
}

function AIAgentsDropdownBtn({ onClick, isOpen }) {
  return (
    <ToolbarDropdown
      text="AI Agents"
      onClick={onClick}
      className={isOpen ? 'toolbar-dropdown-pressed' : ''}
    />
  )
}

/* ─── AI Agents popup (v1 style — includes Hide) ─── */

function AIAgentsPopupV1({ onSelect }) {
  return (
    <Popup visible>
      <PopupCell icon={claudeIcon} onClick={() => onSelect?.('claude')}>Claude Code</PopupCell>
      <PopupCell icon={junieIcon} onClick={() => onSelect?.('junie')}>Junie</PopupCell>
      <PopupCell type="separator" />
      <PopupCell iconGap onClick={() => onSelect?.('hide')}>Hide AI Agents</PopupCell>
    </Popup>
  )
}

/* ─── Chevron popup (v1 style) ─── */

function ChevronPopupV1({ showLastUsed = false, onSelect }) {
  return (
    <Popup visible>
      {showLastUsed
        ? <PopupCell icon={junieIcon} onClick={() => onSelect?.('junie')}>Junie</PopupCell>
        : null}
      <PopupCell icon={claudeIcon} onClick={() => onSelect?.('claude')}>Claude Code</PopupCell>
      {!showLastUsed
        ? <PopupCell icon={junieIcon} onClick={() => onSelect?.('junie')}>Junie</PopupCell>
        : null}
      <PopupCell type="separator" />
      <PopupCell iconGap onClick={() => {}}>bash</PopupCell>
      <PopupCell iconGap onClick={() => {}}>zsh</PopupCell>
      <PopupCell iconGap onClick={() => {}}>New SSH Session…</PopupCell>
      <PopupCell type="separator" />
      <PopupCell iconGap onClick={() => {}}>Hide AI Agents</PopupCell>
      <PopupCell icon="general/settings" onClick={() => {}}>Settings</PopupCell>
    </Popup>
  )
}

/* ─── Variant card wrapper ─── */

function VariantCard({ number, name, description, tag, children }) {
  return (
    <div className="v1-variant-card">
      <div className="v1-variant-card-header">
        <span className="v1-variant-number">V{number}</span>
        <div className="v1-variant-meta">
          <h3 className="v1-variant-title">{name}</h3>
          {tag && <span className="v1-variant-tag">{tag}</span>}
        </div>
      </div>
      <p className="v1-variant-description">{description}</p>
      <div className="v1-variant-body">{children}</div>
    </div>
  )
}

/* ─── Column helper ─── */

function DemoCol({ label, children }) {
  return (
    <div className="v1-demo-col">
      <span className="approach-card-label">{label}</span>
      <div style={{ marginTop: 8 }}>{children}</div>
    </div>
  )
}

/* ─── Popup showcase box (static, no terminal) ─── */

function PopupBox({ children }) {
  return (
    <div className="v1-popup-box">{children}</div>
  )
}

/* ─── Variants ─── */

function Variant1() {
  const [configured, setConfigured] = useState(false)
  const [popupOpen, setPopupOpen] = useState(false)

  const tabs = configured
    ? [{ label: 'Local', closable: true }, { label: '✳ Claude Code', closable: true }]
    : [{ label: 'Local', closable: true }]

  const buttonEl = !configured ? (
    <div className="agent-btn-wrap" style={{ position: 'relative' }}>
      <AIAgentsDropdownBtn onClick={() => setPopupOpen(!popupOpen)} isOpen={popupOpen} />
      {popupOpen && (
        <div className="floating-popup floating-popup-right">
          <AIAgentsPopupV1
            onSelect={(id) => { if (id === 'claude') { setConfigured(true); setPopupOpen(false) } else setPopupOpen(false) }}
          />
        </div>
      )}
    </div>
  ) : (
    <div className="agent-btn-pair">
      <AgentToolbarBtn icon={claudeIcon} label="Claude Code" onClick={() => {}} />
      <IconButton icon="general/chevronDown" onClick={() => {}} tooltip="Choose agent" />
    </div>
  )

  return (
    <VariantCard
      number={1}
      name="AI Agents dropdown · Button (Right)"
      tag="dropdown"
      description="Separate 'AI Agents' dropdown on the right of the tab bar. After selection, transforms into a text+icon button."
    >
      <div className="v1-demo-row">
        <DemoCol label="First time">
          <TerminalWindow width="100%" height={110}
            tabs={[{ label: 'Local', closable: true }]} activeTab={0}
            blocks={idleBlocks} input={idleInput}
            actions={['more', 'minimize']} focused
            toolbarExtra={<AIAgentsDropdownBtn />}
          />
        </DemoCol>
        <DemoCol label="After selection">
          <TerminalWindow width="100%" height={110}
            tabs={[{ label: 'Local', closable: true }, { label: '✳ Claude Code', closable: true }]}
            activeTab={1}
            blocks={claudeRunningBlocks} input={null}
            actions={['more', 'minimize']} focused
            toolbarExtra={
              <div className="agent-btn-pair">
                <AgentToolbarBtn icon={claudeIcon} label="Claude Code" onClick={() => {}} />
                <IconButton icon="general/chevronDown" onClick={() => {}} tooltip="Choose agent" />
              </div>
            }
          />
        </DemoCol>
      </div>
      <div className="v1-interactive-row">
        <span className="approach-card-label">Interactive — click AI Agents dropdown to configure</span>
        <div style={{ marginTop: 8, position: 'relative' }}>
          <TerminalWindow width="100%" height={140}
            tabs={tabs} activeTab={configured ? 1 : 0}
            blocks={configured ? claudeRunningBlocks : idleBlocks}
            input={configured ? null : idleInput}
            actions={['more', 'minimize']} focused
            toolbarExtra={buttonEl}
          />
        </div>
        {configured && (
          <button className="v1-reset-btn" onClick={() => setConfigured(false)}>Reset</button>
        )}
      </div>
    </VariantCard>
  )
}

function Variant2() {
  return (
    <VariantCard
      number={2}
      name="AI Agents dropdown · Icon only (Right)"
      tag="dropdown"
      description="Same as V1, but after selection only an icon button appears (no text label). Compact but less informative."
    >
      <div className="v1-demo-row">
        <DemoCol label="First time">
          <TerminalWindow width="100%" height={110}
            tabs={[{ label: 'Local', closable: true }]} activeTab={0}
            blocks={idleBlocks} input={idleInput}
            actions={['more', 'minimize']} focused
            toolbarExtra={<AIAgentsDropdownBtn />}
          />
        </DemoCol>
        <DemoCol label="After selection — icon only">
          <TerminalWindow width="100%" height={110}
            tabs={[{ label: 'Local', closable: true }, { label: '✳ Claude Code', closable: true }]}
            activeTab={1}
            blocks={claudeRunningBlocks} input={null}
            actions={['more', 'minimize']} focused
            toolbarExtra={
              <div className="agent-btn-pair">
                <AgentToolbarBtn icon={claudeIcon} onClick={() => {}} />
                <IconButton icon="general/chevronDown" onClick={() => {}} tooltip="Choose agent" />
              </div>
            }
          />
        </DemoCol>
      </div>
    </VariantCard>
  )
}

function Variant3() {
  const [configured, setConfigured] = useState(false)
  const [popupOpen, setPopupOpen] = useState(false)

  const chevronEl = (
    <div style={{ position: 'relative', display: 'inline-flex' }}>
      <IconButton icon="general/add" onClick={() => {}} tooltip="New terminal" />
      <IconButton
        icon="general/chevronDown"
        onClick={() => setPopupOpen(!popupOpen)}
        toggled={popupOpen}
        tooltip="More terminal options"
      />
      {popupOpen && (
        <div style={{ position: 'absolute', top: 32, left: 0, zIndex: 100 }}>
          <ChevronPopupV1
            onSelect={(id) => {
              if (id === 'claude') setConfigured(true)
              setPopupOpen(false)
            }}
          />
        </div>
      )}
    </div>
  )

  return (
    <VariantCard
      number={3}
      name="Chevron · Button (Left)"
      tag="chevron"
      description="AI agents appear at the top of the existing '+' chevron menu. No new chrome. After selection, a text button appears in the toolbar."
    >
      <div className="v1-demo-row">
        <DemoCol label="After selection — text button in toolbar">
          <TerminalWindow width="100%" height={110}
            tabs={[{ label: 'Local', closable: true }]} activeTab={0}
            blocks={idleBlocks} input={idleInput}
            actions={['more', 'minimize']} focused
            toolbarExtra={
              <div className="agent-btn-pair">
                <AgentToolbarBtn icon={claudeIcon} label="Claude Code" onClick={() => {}} />
                <IconButton icon="general/chevronDown" onClick={() => {}} tooltip="Choose agent" />
              </div>
            }
          />
        </DemoCol>
        <DemoCol label="Chevron popup — agents at top, mixed with shell types">
          <div style={{ display: 'inline-block' }}>
            <PopupBox>
              <ChevronPopupV1 onSelect={() => {}} />
            </PopupBox>
          </div>
        </DemoCol>
      </div>
      <div className="v1-interactive-row">
        <span className="approach-card-label">Interactive — click chevron ↓ to pick an agent</span>
        <div style={{ marginTop: 8 }}>
          <TerminalWindow width="100%" height={140}
            tabs={configured
              ? [{ label: 'Local', closable: true }, { label: '✳ Claude Code', closable: true }]
              : [{ label: 'Local', closable: true }]}
            activeTab={configured ? 1 : 0}
            blocks={configured ? claudeRunningBlocks : idleBlocks}
            input={configured ? null : idleInput}
            actions={['more', 'minimize']} focused
            toolbarExtra={chevronEl}
          />
        </div>
        {configured && (
          <button className="v1-reset-btn" onClick={() => setConfigured(false)}>Reset</button>
        )}
      </div>
    </VariantCard>
  )
}

function Variant4() {
  return (
    <VariantCard
      number={4}
      name="Chevron · Icon only (Left)"
      tag="chevron"
      description="Same as V3, but only an icon button (no label) appears after selection. Most compact of all variants."
    >
      <div className="v1-demo-row">
        <DemoCol label="After selection — icon only in toolbar">
          <TerminalWindow width="100%" height={110}
            tabs={[{ label: 'Local', closable: true }]} activeTab={0}
            blocks={idleBlocks} input={idleInput}
            actions={['more', 'minimize']} focused
            toolbarExtra={
              <div className="agent-btn-pair">
                <AgentToolbarBtn icon={claudeIcon} onClick={() => {}} />
                <IconButton icon="general/chevronDown" onClick={() => {}} tooltip="Choose agent" />
              </div>
            }
          />
        </DemoCol>
      </div>
    </VariantCard>
  )
}

function Variant5() {
  return (
    <VariantCard
      number={5}
      name="Chevron only — no persistent button"
      tag="chevron"
      description="No persistent button after selection. Agent opens in a new tab. Last-used agent floats to the top. Zero new chrome, but discoverability drops after first use."
    >
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div>
          <span className="approach-card-label">Before use — first time</span>
          <div style={{ marginTop: 8 }}>
            <PopupBox>
              <ChevronPopupV1 showLastUsed={false} onSelect={() => {}} />
            </PopupBox>
          </div>
        </div>
        <div>
          <span className="approach-card-label">After use — last used floats to top</span>
          <div style={{ marginTop: 8 }}>
            <PopupBox>
              <ChevronPopupV1 showLastUsed={true} onSelect={() => {}} />
            </PopupBox>
          </div>
        </div>
      </div>
    </VariantCard>
  )
}

/* ─── Trade-off table ─── */

function TradeoffTable() {
  const rows = [
    { v: 'V1', name: 'Dropdown · Button', disc: '✅ High', junie: '✅ High', chrome: '⚠️ New button', clarity: '✅ Name shown' },
    { v: 'V2', name: 'Dropdown · Icon', disc: '✅ High', junie: '✅ High', chrome: '⚠️ New button', clarity: '⚠️ Icon only' },
    { v: 'V3', name: 'Chevron · Button', disc: '⚠️ Medium', junie: '⚠️ Hidden', chrome: '✅ Reuses chevron', clarity: '✅ Name shown' },
    { v: 'V4', name: 'Chevron · Icon', disc: '⚠️ Medium', junie: '⚠️ Hidden', chrome: '✅ Reuses chevron', clarity: '⚠️ Icon only' },
    { v: 'V5', name: 'Chevron only', disc: '❌ Low', junie: '❌ Very low', chrome: '✅ Zero', clarity: '❌ Nothing persists' },
  ]

  return (
    <div className="v1-tradeoff-table-wrap">
      <table className="v1-tradeoff-table">
        <thead>
          <tr>
            {['', 'Variant', 'Discoverability', 'Junie promo', 'Chrome pollution', 'After-select clarity'].map(h => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.v}>
              <td className="v1-tradeoff-num">{r.v}</td>
              <td className="v1-tradeoff-name">{r.name}</td>
              <td>{r.disc}</td>
              <td>{r.junie}</td>
              <td>{r.chrome}</td>
              <td>{r.clarity}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/* ─── Group heading ─── */

function GroupHeading({ title, description }) {
  return (
    <div className="v1-group-heading">
      <h3 className="v1-group-title">{title}</h3>
      <p className="v1-group-description">{description}</p>
    </div>
  )
}

/* ─── Archive V1 Page ─── */

export default function ArchiveV1Page() {
  return (
    <>
      <Banner type="warning" style={{ marginBottom: 24 }}>
        Archived — Spec v1. Design exploration before the team decided on the approach.
        The decided approach (Spec v2 → v3) is the "AI Agents dropdown + Button" variant (V1 here).
      </Banner>

      <h2 className="section-heading">Design Variants — Exploration</h2>
      <p className="section-description" style={{ marginBottom: 24 }}>
        Five variants explored across two axes: <strong>where the picker lives</strong> (dropdown vs. chevron)
        and <strong>what persists after selection</strong> (text button vs. icon only vs. nothing).
      </p>

      <div className="v1-axis-grid">
        <div className="v1-axis-card">
          <span className="v1-axis-label">Picker location</span>
          <div className="v1-axis-options">
            <span className="v1-axis-option">AI Agents dropdown</span>
            <span className="v1-axis-separator">vs</span>
            <span className="v1-axis-option">Chevron (+) menu</span>
          </div>
        </div>
        <div className="v1-axis-card">
          <span className="v1-axis-label">After selection</span>
          <div className="v1-axis-options">
            <span className="v1-axis-option">Text button</span>
            <span className="v1-axis-separator">vs</span>
            <span className="v1-axis-option">Icon only</span>
            <span className="v1-axis-separator">vs</span>
            <span className="v1-axis-option">Nothing</span>
          </div>
        </div>
      </div>

      <div className="handoff-section-divider" />

      <GroupHeading
        title="Dropdown variants"
        description="A dedicated 'AI Agents' dropdown button is always visible in the toolbar. High discoverability, but adds new persistent chrome."
      />

      <div className="v1-variants-group">
        <Variant1 />
        <Variant2 />
      </div>

      <div className="handoff-section-divider" />

      <GroupHeading
        title="Chevron variants"
        description="Agents are tucked into the existing '+' chevron menu. Reuses existing chrome — no new button — but discovery depends on users exploring the chevron."
      />

      <div className="v1-variants-group">
        <Variant3 />
        <Variant4 />
        <Variant5 />
      </div>

      <div className="handoff-section-divider" />

      <h2 className="section-heading">Trade-off Summary</h2>
      <TradeoffTable />

      <div style={{ marginTop: 32 }} className="vision-notes">
        <h3 className="vision-notes-title">Key observations</h3>
        <ul className="vision-notes-list">
          <li>In all variants, the agent opens in a <strong>new tab</strong> — not the current one.</li>
          <li>"Chevron" variants mix AI agents with terminal types (bash/zsh/SSH) in one list — more native, but reduces visual hierarchy.</li>
          <li>"AI Agents dropdown" variants keep agent selection isolated — cleaner for first-time users and Junie promo, but add new chrome.</li>
          <li>"Chevron only" (V5) has zero persistent affordance — discoverability drops sharply after first use.</li>
          <li><strong>Team decided on V1</strong> (dropdown + text button) — best balance of discoverability, Junie promo, and clarity.</li>
        </ul>
      </div>
    </>
  )
}
