import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  MessageSquare,
  GitBranch,
  Scale,
  BarChart3,
  Flag,
  Archive,
  Database,
  Shield,
  BookOpen,
  Settings,
  User,
  Award,
  Activity,
  Terminal,
  Server,
  FlaskConical,
  ClipboardCheck,
  RefreshCw,
  Compass,
  Users,
  Menu,
  X,
  Plus,
  Download,
  LogOut,
  HelpCircle,
  Cpu,
} from 'lucide-react';
import { useOmnis } from '../state/OmnisContext';
import type { OmnisTab } from '../types/omnis';

interface NavItem {
  tab: OmnisTab;
  labelCs: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'PRIMARY' | 'COGNITIVE' | 'WORKSPACE' | 'ADMIN';
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { tab: 'DASHBOARD', labelCs: 'Kokpit', labelEn: 'Cockpit', icon: LayoutDashboard, group: 'PRIMARY' },
  { tab: 'CHAT', labelCs: 'Kognitivní Chat', labelEn: 'Cognitive Chat', icon: MessageSquare, group: 'PRIMARY' },
  { tab: 'CAUSAL_SIMULATOR', labelCs: 'Kauzální Simulátor', labelEn: 'Causal Simulator', icon: GitBranch, group: 'PRIMARY' },
  { tab: 'DIALECTICS', labelCs: 'Dialektická Aréna', labelEn: 'Dialectic Arena', icon: Scale, group: 'PRIMARY' },
  { tab: 'ANALYTICS', labelCs: '8D Oktagon', labelEn: '8D Octagon', icon: BarChart3, group: 'PRIMARY' },

  { tab: 'NEXUS', labelCs: 'Nexus Topologie', labelEn: 'Nexus Topology', icon: Compass, group: 'COGNITIVE' },
  { tab: 'MULTI_AGENT_DEBATE', labelCs: 'Multi-Agent Debata', labelEn: 'Multi-Agent Debate', icon: Users, group: 'COGNITIVE' },
  { tab: 'SCENARIOS', labelCs: 'Plánovač Scénářů', labelEn: 'Scenario Planner', icon: Activity, group: 'COGNITIVE' },
  { tab: 'TENSOR_OVERSIGHT', labelCs: 'Tenzorový Dohled & ZK', labelEn: 'Tensor & ZK Audit', icon: Shield, group: 'COGNITIVE' },

  { tab: 'GOALS', labelCs: 'Cíle & Mise', labelEn: 'Goals & Tasks', icon: Flag, group: 'WORKSPACE' },
  { tab: 'ARTIFACTS', labelCs: 'Artefakty', labelEn: 'Artifacts', icon: Archive, group: 'WORKSPACE' },
  { tab: 'MEMORY', labelCs: 'Sémantická Paměť', labelEn: 'Semantic Memory', icon: Database, group: 'WORKSPACE' },
  { tab: 'SYNC_LOGS', labelCs: 'Synchronizační Fronta', labelEn: 'Sync Outbox Logs', icon: RefreshCw, group: 'WORKSPACE' },
  { tab: 'CORE_TELEMETRY', labelCs: 'Jádro & Telemetrie', labelEn: 'Core Telemetry', icon: Cpu, group: 'WORKSPACE' },
  { tab: 'GUIDE', labelCs: 'Metodika', labelEn: 'Methodology', icon: BookOpen, group: 'WORKSPACE' },
  { tab: 'REPUTATION', labelCs: 'Reputace & Odznaky', labelEn: 'Reputation', icon: Award, group: 'WORKSPACE' },
  { tab: 'PROFILE', labelCs: 'Profil Operátora', labelEn: 'Operator Profile', icon: User, group: 'WORKSPACE' },
  { tab: 'SETTINGS', labelCs: 'Nastavení', labelEn: 'Settings', icon: Settings, group: 'WORKSPACE' },

  { tab: 'ADMIN', labelCs: 'Admin Hub', labelEn: 'Admin Hub', icon: Server, group: 'ADMIN', adminOnly: true },
  { tab: 'MATRIX', labelCs: 'Matice Dopadů', labelEn: 'Impact Matrix', icon: BarChart3, group: 'ADMIN', adminOnly: true },
  { tab: 'NODES', labelCs: 'Kognitivní Uzly', labelEn: 'Cognitive Nodes', icon: Cpu, group: 'ADMIN', adminOnly: true },
  { tab: 'TELEMETRY', labelCs: 'Systémová Telemetrie', labelEn: 'System Telemetry', icon: Activity, group: 'ADMIN', adminOnly: true },
  { tab: 'TEST_SEMANTIC', labelCs: 'Sémantická Váha Lab', labelEn: 'Semantic Weights', icon: FlaskConical, group: 'ADMIN', adminOnly: true },
  { tab: 'DEV_PROMPT_LAB', labelCs: 'Prompt & Forenzní Lab', labelEn: 'Dev Prompt Lab', icon: Terminal, group: 'ADMIN', adminOnly: true },
  { tab: 'PRODUCTION_AUDIT', labelCs: 'Produkční Audit', labelEn: 'Production Audit', icon: ClipboardCheck, group: 'ADMIN', adminOnly: true },
  { tab: 'APEX_DASHBOARD', labelCs: 'APEX Telemetrie', labelEn: 'APEX Telemetry', icon: LayoutDashboard, group: 'ADMIN', adminOnly: true },
];

export const NavigationShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    profile,
    activeTab,
    setActiveTab,
    language,
    setLanguage,
    experienceMode,
    toggleExperienceMode,
    ecoMode,
    toggleEcoMode,
    threads,
    activeThreadId,
    selectThread,
    createThread,
    deleteThread,
    exportThreadMarkdown,
    logout,
    switchRoleForOperator,
    toasts,
    dismissToast,
    activeModel,
  } = useOmnis();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    if (!showHelpModal && !mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowHelpModal(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen, showHelpModal]);

  const isEn = language === 'EN';
  const isAdmin = profile?.role === 'ADMIN_OPERATOR';
  const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);
  const activeItem = NAV_ITEMS.find((i) => i.tab === activeTab) || NAV_ITEMS[0];

  const handleSelectTab = (tab: OmnisTab) => {
    setActiveTab(tab);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0B0F19] border-r border-[#2A2A2A]">
      {/* Brand + Operator Identity */}
      <div className="p-4 border-b border-[#2A2A2A] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {!avatarFailed ? (
            <img
              src="/assets/images/app_icon.jpg"
              alt="O.M.N.I.S."
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="w-8 h-8 rounded-lg object-cover border border-[#2A2A2A] shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-lg bg-[#131B2E] border border-[#2A2A2A] flex items-center justify-center font-mono text-xs font-bold text-[#00E5FF] shrink-0">
              OM
            </div>
          )}
          <div className="min-w-0">
            <div className="text-sm font-bold text-white truncate">OMNIS by Suseto</div>
            <div className="text-[11px] font-mono text-slate-400 truncate">
              {profile?.username} · {isAdmin ? 'ADMIN' : 'USER'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 text-slate-400 hover:text-white"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Scrollable Navigation Sections */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {(['PRIMARY', 'COGNITIVE', 'WORKSPACE', 'ADMIN'] as const).map((group) => {
          const items = visibleItems.filter((i) => i.group === group);
          if (items.length === 0) return null;
          const groupTitle =
            group === 'PRIMARY'
              ? isEn
                ? 'Core Modules'
                : 'Hlavní moduly'
              : group === 'COGNITIVE'
              ? isEn
                ? 'Cognitive Systems'
                : 'Kognitivní systémy'
              : group === 'WORKSPACE'
              ? isEn
                ? 'Workspace'
                : 'Pracovní prostor'
              : isEn
              ? 'Operator Console'
              : 'Administrace';

          return (
            <div key={group} className="space-y-1">
              <div className="px-2.5 pb-1 text-[11px] font-medium text-slate-500">
                {groupTitle}
              </div>
              {items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.tab;
                return (
                  <button
                    key={item.tab}
                    type="button"
                    onClick={() => handleSelectTab(item.tab)}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors text-left whitespace-nowrap ${
                      isActive
                        ? 'bg-[#131B2E] text-[#00E5FF] border border-[#233048]'
                        : 'text-slate-300 hover:text-white hover:bg-[#121212] border border-transparent'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{isEn ? item.labelEn : item.labelCs}</span>
                  </button>
                );
              })}
            </div>
          );
        })}

        {/* Active Conversation Threads */}
        <div className="pt-3 border-t border-[#2A2A2A] space-y-1.5">
          <div className="px-2.5 flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">
              {isEn ? 'Threads' : 'Konverzační vlákna'}
            </span>
            <button
              type="button"
              onClick={() => {
                createThread();
                handleSelectTab('CHAT');
              }}
              className="text-xs text-[#00E5FF] hover:underline inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              {isEn ? 'New' : 'Nové'}
            </button>
          </div>
          {threads.slice(0, 6).map((thread) => (
            <div
              key={thread.id}
              className={`flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-lg text-xs ${
                thread.id === activeThreadId ? 'bg-[#1E293B] text-white' : 'text-slate-400 hover:bg-[#121212]'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  selectThread(thread.id);
                  handleSelectTab('CHAT');
                }}
                className="flex-1 text-left truncate"
              >
                {thread.title}
              </button>
              {threads.length > 1 && (
                <button
                  type="button"
                  onClick={() => deleteThread(thread.id)}
                  className="text-slate-500 hover:text-red-400 p-0.5 shrink-0"
                  aria-label="Delete thread"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Footer RBAC & Logout */}
      <div className="p-3 border-t border-[#2A2A2A] space-y-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => switchRoleForOperator(isAdmin ? 'STANDARD_USER' : 'ADMIN_OPERATOR')}
            className="flex-1 px-2.5 py-1.5 text-[11px] font-mono border border-[#2A2A2A] rounded-lg text-slate-300 hover:text-white hover:border-[#818CF8] transition-colors truncate"
          >
            {isAdmin ? 'Switch to User' : 'Switch to Admin'}
          </button>
          <button
            type="button"
            onClick={logout}
            className="px-2.5 py-1.5 text-xs border border-[#2A2A2A] rounded-lg text-slate-300 hover:text-red-400 hover:border-red-500/40 transition-colors"
            title={isEn ? 'Sign Out' : 'Odhlásit'}
            aria-label={isEn ? 'Sign Out' : 'Odhlásit'}
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#050505] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[270px] h-full">{sidebarContent}</div>
          <button
            type="button"
            className="flex-1 bg-black/70"
            onClick={() => setMobileOpen(false)}
            aria-label="Close overlay"
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean 3-Zone Top Bar */}
        <header className="sticky top-0 z-30 h-14 px-4 lg:px-6 border-b border-[#2A2A2A] bg-[#050505]/95 backdrop-blur flex items-center justify-between gap-4">
          {/* Zone 1: Menu + Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 text-slate-300 hover:text-white border border-[#2A2A2A] rounded-lg"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold text-white whitespace-nowrap shrink-0">O.M.N.I.S.</span>
              <span className="text-slate-500">/</span>
              <span className="text-slate-300 truncate">
                {isEn ? activeItem.labelEn : activeItem.labelCs}
              </span>
            </div>
          </div>

          {/* Zone 2: Concise Quick Links */}
          <nav className="hidden xl:flex items-center gap-5 text-xs font-medium text-slate-400">
            {(['DASHBOARD', 'CHAT', 'CAUSAL_SIMULATOR', 'DIALECTICS', 'ANALYTICS'] as OmnisTab[]).map((tab) => {
              const item = NAV_ITEMS.find((n) => n.tab === tab)!;
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => handleSelectTab(tab)}
                  className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors ${
                    isActive ? 'text-[#00E5FF] border-b border-[#00E5FF]' : 'hover:text-white'
                  }`}
                >
                  {isEn ? item.labelEn : item.labelCs}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                createThread();
                setActiveTab('CHAT');
              }}
              className="px-3.5 py-1.5 text-xs font-semibold bg-[#00E5FF] text-[#050505] rounded-lg hover:bg-[#33ECFF] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isEn ? 'New Thread' : 'Nové vlákno'}</span>
            </button>
          </div>
        </header>

        {/* Secondary Workspace Toolbar (placed cleanly below top header per Top Bar Contract) */}
        <div className="px-4 lg:px-6 py-2 border-b border-[#1E293B] bg-[#0B0F19] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleEcoMode}
              className={`px-2.5 py-1 rounded-md font-mono border transition-colors whitespace-nowrap shrink-0 ${
                ecoMode
                  ? 'border-[#00FF80]/40 bg-[#00FF80]/10 text-[#00FF80]'
                  : 'border-[#2A2A2A] bg-[#121212] text-slate-300'
              }`}
            >
              {ecoMode ? 'Eco 1-Call' : 'Full-Refine'}
            </button>
            <button
              type="button"
              onClick={toggleExperienceMode}
              className="px-2.5 py-1 rounded-md font-mono border border-[#2A2A2A] bg-[#121212] text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {experienceMode === 'EXPERT' ? (isEn ? 'Mode: Expert' : 'Režim: Expert') : isEn ? 'Mode: Standard' : 'Režim: Standard'}
            </button>
            <button
              type="button"
              onClick={() => setLanguage(isEn ? 'CS' : 'EN')}
              className="px-2.5 py-1 rounded-md font-mono border border-[#2A2A2A] bg-[#121212] text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {isEn ? 'Language: EN' : 'Jazyk: CS'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={exportThreadMarkdown}
              className="px-2.5 py-1 rounded-md border border-[#2A2A2A] text-slate-300 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isEn ? 'Export Markdown' : 'Export Markdown'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowHelpModal(true)}
              className="px-2.5 py-1 rounded-md border border-[#2A2A2A] text-slate-300 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>{isEn ? 'Help' : 'Nápověda'}</span>
            </button>
          </div>
        </div>

        {/* Main Viewport */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1400px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`px-4 py-3 rounded-lg border text-xs flex items-start justify-between gap-3 bg-[#121212] ${
                t.tone === 'error'
                  ? 'border-red-500/60 text-red-200'
                  : t.tone === 'warning'
                  ? 'border-amber-500/60 text-amber-200'
                  : t.tone === 'success'
                  ? 'border-emerald-500/60 text-emerald-200'
                  : 'border-[#2A2A2A] text-slate-200'
              }`}
            >
              <span>{t.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-slate-400 hover:text-white shrink-0"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Quick Help Modal */}
      {showHelpModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setShowHelpModal(false)}
        >
          <div
            className="w-full max-w-lg bg-[#121212] border border-[#2A2A2A] rounded-xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">
                {isEn ? 'O.M.N.I.S. Operator Guide' : 'Rychlá nápověda O.M.N.I.S.'}
              </h2>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
              <p>
                {isEn
                  ? `1. Cognitive Chat routes prompts through Gatekeeper G1–G6 (EU AI Act, NIS2, Shannon entropy < 2.08 nats) before invoking ${activeModel}.`
                  : `1. Kognitivní Chat nejprve ověřuje vstupy v řetězci Gatekeeper G1–G6 (EU AI Act, NIS2, Shannonova entropie < 2.08 natů) před voláním modelu ${activeModel}.`}
              </p>
              <p>
                {isEn
                  ? '2. Causal Simulator applies Judea Pearl do(X) interventions, severs parent edges in the SCM DAG, and monitors CSR percolation threshold p_c = 0.38.'
                  : '2. Kauzální Simulátor aplikuje intervence do(X) dle Judea Pearla, přerušuje příchozí hrany v DAGu a hlídá perkolační práh p_c = 0.38.'}
              </p>
              <p>
                {isEn
                  ? '3. Tensor Oversight verifies the deterministic SHA-256 commitment hash chain across all recorded cognitive evaluations.'
                  : '3. Tenzorový Dohled ověřuje kryptografický řetězec SHA-256 závazků nad všemi provedenými evaluacemi.'}
              </p>
            </div>
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="px-4 py-2 text-xs font-semibold bg-[#00E5FF] text-[#050505] rounded-lg"
              >
                {isEn ? 'Close' : 'Zavřít'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
