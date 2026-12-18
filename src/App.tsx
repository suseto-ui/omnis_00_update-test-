import React from 'react';
import { AuthGateView } from './components/AuthGateView';
import { NavigationShell } from './components/NavigationShell';
import { OmnisProvider, useOmnis } from './state/OmnisContext';
import { AdminHubView } from './views/AdminHubView';
import { AnalyticsMatrixView } from './views/AnalyticsMatrixView';
import { CausalSimulatorView } from './views/CausalSimulatorView';
import { CockpitDashboardView } from './views/CockpitDashboardView';
import { CognitiveChatView } from './views/CognitiveChatView';
import { DialecticArenaView, NexusTopologyView } from './views/DialecticsAndNexusView';
import {
  ArtifactsGalleryView,
  GoalsTrackerView,
  GuideMethodologyView,
  ProfileAndReputationView,
  ScenarioPlannerView,
  SemanticMemoryView,
  SettingsView,
  SyncLogsAndCoreView,
  TensorOversightView,
} from './views/WorkspaceModulesView';

const ActiveTabRouter: React.FC = () => {
  const { activeTab } = useOmnis();

  switch (activeTab) {
    case 'DASHBOARD':
      return <CockpitDashboardView />;
    case 'CHAT':
      return <CognitiveChatView />;
    case 'CAUSAL_SIMULATOR':
      return <CausalSimulatorView />;
    case 'DIALECTICS':
    case 'MULTI_AGENT_DEBATE':
      return <DialecticArenaView />;
    case 'NEXUS':
      return <NexusTopologyView />;
    case 'ANALYTICS':
    case 'MATRIX':
      return <AnalyticsMatrixView />;
    case 'GOALS':
      return <GoalsTrackerView />;
    case 'ARTIFACTS':
      return <ArtifactsGalleryView />;
    case 'MEMORY':
      return <SemanticMemoryView />;
    case 'SCENARIOS':
      return <ScenarioPlannerView />;
    case 'TENSOR_OVERSIGHT':
      return <TensorOversightView />;
    case 'SYNC_LOGS':
      return <SyncLogsAndCoreView mode="SYNC" />;
    case 'CORE_TELEMETRY':
      return <SyncLogsAndCoreView mode="CORE" />;
    case 'GUIDE':
      return <GuideMethodologyView />;
    case 'PROFILE':
      return <ProfileAndReputationView mode="PROFILE" />;
    case 'REPUTATION':
      return <ProfileAndReputationView mode="REPUTATION" />;
    case 'SETTINGS':
      return <SettingsView />;
    case 'ADMIN':
    case 'NODES':
    case 'TELEMETRY':
    case 'TEST_SEMANTIC':
    case 'DEV_PROMPT_LAB':
    case 'PRODUCTION_AUDIT':
    case 'APEX_DASHBOARD':
      return <AdminHubView key={activeTab} initialFocus={activeTab} />;
    default:
      return <CockpitDashboardView />;
  }
};

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class OmnisErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Unexpected runtime error',
    };
  }

  componentDidCatch(error: unknown) {
    console.error('O.M.N.I.S. UI boundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#050505] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full border border-[#2A2A2A] bg-[#121212] rounded-xl p-6 space-y-4">
            <h1 className="text-lg font-bold text-white">O.M.N.I.S. Runtime Recovery</h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              A rendering exception interrupted the active workspace view:
            </p>
            <pre className="p-3 rounded-lg bg-[#050505] border border-[#2A2A2A] text-xs font-mono text-red-300 overflow-x-auto">
              {this.state.message}
            </pre>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="px-4 py-2 text-xs font-semibold bg-[#00E5FF] text-[#050505] rounded-lg"
              >
                Retry Render
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.removeItem('omnis_apex_v45_state_v1');
                  } catch {
                    // Ignore storage cleanup errors
                  }
                  window.location.reload();
                }}
                className="px-4 py-2 text-xs border border-[#2A2A2A] text-slate-300 hover:text-white rounded-lg"
              >
                Reset Local Workspace
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const OmnisShellOrAuth: React.FC = () => {
  const { profile } = useOmnis();
  if (!profile || profile.approvalStatus === 'PENDING_APPROVAL') {
    return <AuthGateView />;
  }
  return (
    <NavigationShell>
      <ActiveTabRouter />
    </NavigationShell>
  );
};

export function App() {
  return (
    <OmnisErrorBoundary>
      <OmnisProvider>
        <OmnisShellOrAuth />
      </OmnisProvider>
    </OmnisErrorBoundary>
  );
}

export default App;
