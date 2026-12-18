import React, { useState } from 'react';
import { ShieldCheck, Lock, UserPlus, ArrowRight, Globe, AlertTriangle } from 'lucide-react';
import { useOmnis } from '../state/OmnisContext';
import type { UserRole } from '../types/omnis';

export const AuthGateView: React.FC = () => {
  const {
    profile,
    login,
    registerAccount,
    approvePendingAccount,
    logout,
    language,
    setLanguage,
    health,
  } = useOmnis();

  const isEn = language === 'EN';
  const [mode, setMode] = useState<'LOGIN' | 'REGISTER'>('LOGIN');
  const [username, setUsername] = useState('operator.suseto');
  const [displayName, setDisplayName] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('ADMIN_OPERATOR');
  const [imgFailed, setImgFailed] = useState(false);

  // Pending approval gate screen (matching OmnisPendingApprovalScreen.kt)
  if (profile && profile.approvalStatus === 'PENDING_APPROVAL') {
    return (
      <div className="min-h-screen bg-[#050505] text-slate-100 flex items-center justify-center p-6">
        <div className="w-full max-w-lg border border-[#2A2A2A] bg-[#121212] rounded-xl p-8 space-y-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-amber-400 tracking-wide">
              {isEn ? 'Pending Operator Approval' : 'Čeká na schválení administrátorem'}
            </span>
            <button
              type="button"
              onClick={() => setLanguage(isEn ? 'CS' : 'EN')}
              className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-300 hover:text-white px-2.5 py-1 border border-[#2A2A2A] rounded-lg whitespace-nowrap shrink-0"
            >
              <Globe className="w-3.5 h-3.5" />
              {language}
            </button>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-white">
              {isEn ? 'Access Request Submitted' : 'Žádost o přístup byla odeslána'}
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              {isEn
                ? `Account ${profile.username} is awaiting RBAC verification by an ADMIN_OPERATOR before entering the O.M.N.I.S. cognitive workspace.`
                : `Účet ${profile.username} čeká na RBAC schválení administrátorem před vstupem do kognitivního prostoru O.M.N.I.S.`}
            </p>
          </div>

          <div className="border-t border-[#2A2A2A] pt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={approvePendingAccount}
              className="px-4 py-2 text-xs font-semibold bg-[#00E5FF] text-[#050505] rounded-lg hover:bg-[#33ECFF] transition-colors whitespace-nowrap shrink-0"
            >
              {isEn ? 'Approve Request (Admin Simulation)' : 'Schválit žádost (Admin simulace)'}
            </button>
            <button
              type="button"
              onClick={logout}
              className="px-4 py-2 text-xs font-medium border border-[#2A2A2A] text-slate-300 rounded-lg hover:text-white hover:border-slate-600 transition-colors whitespace-nowrap shrink-0"
            >
              {isEn ? 'Back to Sign In' : 'Zpět na přihlášení'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] text-slate-100 flex items-center justify-center p-4 lg:p-10">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 border border-[#2A2A2A] bg-[#0B0F19] rounded-xl overflow-hidden">
        {/* Left editorial & onboarding artwork panel */}
        <div className="lg:col-span-6 relative min-h-[280px] flex flex-col justify-between p-8 bg-[#131B2E]">
          {!imgFailed ? (
            <img
              src="/assets/images/onboarding.jpg"
              alt="O.M.N.I.S. APEX Cognitive Topology"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover opacity-35"
            />
          ) : null}
          <div className="absolute inset-0 bg-gradient-to-t from-[#050505] via-[#0B0F19]/80 to-[#0B0F19]/50" />

          <div className="relative z-10 flex items-center justify-between">
            <span className="font-mono text-sm font-bold text-[#00E5FF] tracking-wide">
              OMNIS by Suseto
            </span>
            <button
              type="button"
              onClick={() => setLanguage(isEn ? 'CS' : 'EN')}
              className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-200 hover:text-white px-3 py-1.5 border border-[#2A2A2A] bg-[#050505]/70 rounded-lg whitespace-nowrap shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-[#00E5FF]" />
              {isEn ? 'EN' : 'CS'}
            </button>
          </div>

          <div className="relative z-10 space-y-4 mt-12">
            <h1 className="text-3xl font-bold text-white leading-tight [text-wrap:balance]">
              {isEn
                ? 'Multidisciplinary Autonomous Decision Architecture'
                : 'Multidisciplinární autonomní rozhodovací architektura'}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed max-w-md">
              {isEn
                ? 'AKGE-8D harmonic impact matrix, Judea Pearl causal do-calculus, 4-agent dialectical arena, and NIS2 / EU AI Act Gatekeeper G1–G6 verification.'
                : '8D harmonická matice dopadů AKGE-8D, kauzální simulátor Judea Pearla, 4-agentní dialektická aréna a deterministické brány Gatekeeper G1–G6.'}
            </p>
            <div className="pt-3 border-t border-[#2A2A2A] flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-slate-400 tabular-nums">
              <span>APEX v4.5.0-GA</span>
              <span aria-hidden="true">·</span>
              <span>{health?.activeModel || 'gemini-4-hydrogen'}</span>
              <span aria-hidden="true">·</span>
              <span>Gatekeeper G1–G6</span>
            </div>
          </div>
        </div>

        {/* Right authentication form */}
        <div className="lg:col-span-6 p-8 lg:p-10 bg-[#121212] flex flex-col justify-center space-y-6">
          <div className="flex items-center gap-2 p-1 bg-[#050505] border border-[#2A2A2A] rounded-lg w-fit">
            <button
              type="button"
              onClick={() => setMode('LOGIN')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === 'LOGIN' ? 'bg-[#1E293B] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {isEn ? 'Sign In' : 'Přihlášení'}
            </button>
            <button
              type="button"
              onClick={() => setMode('REGISTER')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === 'REGISTER' ? 'bg-[#1E293B] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {isEn ? 'Request Access' : 'Registrace'}
            </button>
          </div>

          {mode === 'LOGIN' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                login(username, selectedRole);
              }}
              className="space-y-5"
            >
              <div>
                <h2 className="text-xl font-semibold text-white">
                  {isEn ? 'Operator Workspace Sign In' : 'Vstup do pracovního prostoru'}
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  {isEn
                    ? 'Select an RBAC workspace role to inspect User or Admin Operator views.'
                    : 'Zvolte uživatelské jméno a RBAC oprávnění pro vstup do konzole.'}
                </p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="omnis-username" className="block text-xs font-mono text-slate-300">
                  {isEn ? 'Operator Identifier' : 'Identifikátor operátora'}
                </label>
                <input
                  id="omnis-username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#050505] border border-[#2A2A2A] rounded-lg text-white focus:outline-none focus:border-[#00E5FF]"
                  placeholder="operator.suseto"
                />
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-mono text-slate-300">
                  {isEn ? 'RBAC Role' : 'Přístupová role (RBAC)'}
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedRole('STANDARD_USER')}
                    className={`p-3 text-left rounded-lg border transition-colors ${
                      selectedRole === 'STANDARD_USER'
                        ? 'border-[#00E5FF] bg-[#00E5FF]/10 text-white'
                        : 'border-[#2A2A2A] bg-[#050505] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-mono font-semibold">
                      <ShieldCheck className="w-4 h-4 text-[#00E5FF]" />
                      STANDARD_USER
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {isEn ? '18 cognitive & causal views' : '18 kognitivních a kauzálních pohledů'}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedRole('ADMIN_OPERATOR')}
                    className={`p-3 text-left rounded-lg border transition-colors ${
                      selectedRole === 'ADMIN_OPERATOR'
                        ? 'border-[#818CF8] bg-[#818CF8]/10 text-white'
                        : 'border-[#2A2A2A] bg-[#050505] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-mono font-semibold">
                      <Lock className="w-4 h-4 text-[#818CF8]" />
                      ADMIN_OPERATOR
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {isEn ? 'Full 26 views + Admin Hub' : 'Všech 26 pohledů + Admin Hub'}
                    </p>
                  </button>
                </div>
              </div>

              {health && !health.geminiConfigured && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg border border-amber-500/40 bg-amber-500/10 text-xs text-amber-200">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                  <span>
                    {isEn
                      ? 'Server GEMINI_API_KEY is not set; local AKGE-8D, Causal DAG, Goals, and Gatekeeper tools remain active.'
                      : 'Proměnná GEMINI_API_KEY na serveru není nastavena; lokální AKGE-8D, Kauzální simulátor, Cíle a Gatekeeper zůstávají plně funkční.'}
                  </span>
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 px-4 bg-[#00E5FF] text-[#050505] font-semibold text-sm rounded-lg hover:bg-[#33ECFF] transition-colors inline-flex items-center justify-center gap-2"
              >
                <span>{isEn ? 'Enter O.M.N.I.S. Console' : 'Vstoupit do konzole O.M.N.I.S.'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                registerAccount(username, displayName);
              }}
              className="space-y-4"
            >
              <div>
                <h2 className="text-xl font-semibold text-white">
                  {isEn ? 'Request Operator Account' : 'Žádost o vytvoření účtu'}
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  {isEn
                    ? 'New accounts require administrative approval before unlocking inference.'
                    : 'Nové účty vstupují do fronty ke schválení administrátorem.'}
                </p>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-mono text-slate-300">
                  {isEn ? 'Username' : 'Uživatelské jméno'}
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#050505] border border-[#2A2A2A] rounded-lg text-white focus:outline-none focus:border-[#00E5FF]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-mono text-slate-300">
                  {isEn ? 'Display Name' : 'Zobrazované jméno'}
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Ing. Jana Nováková"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#050505] border border-[#2A2A2A] rounded-lg text-white focus:outline-none focus:border-[#00E5FF]"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 px-4 bg-[#818CF8] text-[#050505] font-semibold text-sm rounded-lg hover:bg-[#9BA4FA] transition-colors inline-flex items-center justify-center gap-2"
              >
                <UserPlus className="w-4 h-4" />
                <span>{isEn ? 'Submit Access Request' : 'Odeslat žádost'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
