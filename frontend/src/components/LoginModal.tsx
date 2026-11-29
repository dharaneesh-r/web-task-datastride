import React, { useState } from 'react';
import {
  Shield,
  Lock,
  Mail,
  CheckCircle2,
  AlertCircle,
  FileText,
  Users,
  Clock,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Eye,
  EyeOff,
} from 'lucide-react';
import { api } from '../api';
import { User } from '../types';

interface LoginModalProps {
  onLoginSuccess: (user: User) => void;
}

const DEMO_PERSONAS = [
  {
    name: 'Alice' as const,
    email: 'alice@workspace.local',
    role: 'Admin',
    badgeColor: 'bg-purple-50 text-purple-700 border-purple-200',
    avatarBg: 'from-purple-600 to-indigo-600',
    title: 'Workspace Administrator',
    intent: 'Full oversight over all documents, user roles, groups & audit trails.',
    powers: ['Manage any document', 'Change user roles', 'Create & edit groups', 'View audit logs'],
  },
  {
    name: 'Bob' as const,
    email: 'bob@workspace.local',
    role: 'Editor',
    badgeColor: 'bg-sky-50 text-sky-700 border-sky-200',
    avatarBg: 'from-sky-600 to-blue-600',
    title: 'Document Owner & Editor',
    intent: 'Uploads and manages owned documents. Shares with view access.',
    powers: ['Upload documents & versions', 'Share with view access', 'Move own docs to trash', 'Create temp links'],
  },
  {
    name: 'Charlie' as const,
    email: 'charlie@workspace.local',
    role: 'Editor',
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    avatarBg: 'from-emerald-600 to-teal-600',
    title: 'Independent Editor (Isolation Test)',
    intent: 'Verifies strict user separation. Cannot see or access Bob’s private documents.',
    powers: ['Isolated document library', 'Cannot view unshared docs', 'Upload own files', 'Test cross-user privacy'],
  },
  {
    name: 'David' as const,
    email: 'david@workspace.local',
    role: 'Viewer',
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
    avatarBg: 'from-amber-600 to-orange-600',
    title: 'Restricted Viewer',
    intent: 'Strictly view-only. Can never create, edit, version, share, or delete.',
    powers: ['View shared documents', 'Download allowed files', 'No upload rights', 'Locked to view permissions'],
  },
];

export const LoginModal: React.FC<LoginModalProps> = ({ onLoginSuccess }) => {
  const [selectedPersonaName, setSelectedPersonaName] = useState<'Alice' | 'Bob' | 'Charlie' | 'David'>('Alice');
  const [email, setEmail] = useState('alice@workspace.local');
  const [password, setPassword] = useState('Password123!');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedPersona = DEMO_PERSONAS.find((p) => p.name === selectedPersonaName)!;

  const handlePersonaSelect = (persona: (typeof DEMO_PERSONAS)[0]) => {
    setSelectedPersonaName(persona.name);
    setEmail(persona.email);
    setPassword('Password123!');
    setError(null);
  };

  const handleSignIn = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    try {
      setLoading(true);
      setError(null);
      const res = await api.login(email, password);
      onLoginSuccess(res.user);
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemoLaunch = async (name: 'Alice' | 'Bob' | 'Charlie' | 'David') => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.demoLogin(name);
      onLoginSuccess(res.user);
    } catch (err: any) {
      setError(err.message || 'Demo login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-slate-50 flex flex-col lg:flex-row text-slate-800 font-sans selection:bg-brand-500 selection:text-white">
      {/* LEFT BRANDING PANE - Light, airy, professional */}
      <div className="lg:w-1/2 p-8 sm:p-12 lg:p-16 flex flex-col justify-between relative overflow-hidden bg-gradient-to-br from-slate-50 via-sky-50/40 to-indigo-50/30 text-slate-800 border-b lg:border-b-0 lg:border-r border-slate-200">
        {/* Subtle grid pattern background */}
        <div
          className="absolute inset-0 opacity-[0.03] pointer-events-none"
          style={{
            backgroundImage: `radial-gradient(circle at 1px 1px, #0f172a 1px, transparent 0)`,
            backgroundSize: '24px 24px',
          }}
        />

        {/* Ambient light glow */}
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-brand-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-10 right-10 w-96 h-96 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />

        {/* Brand Header */}
        <div className="relative z-10">
          <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-700 mb-6 shadow-xs">
            <ShieldCheck className="w-4 h-4 text-brand-600" />
            <span>Secure Enterprise Workspace</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
            Secure Document <br />
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-brand-600 via-sky-600 to-indigo-600">
              Workspace
            </span>
          </h1>

          <p className="mt-4 text-sm sm:text-base text-slate-600 max-w-lg leading-relaxed">
            Role-based document management with server-enforced access ceilings, 7-day soft-delete retention, and cryptographically verified time-bound links.
          </p>
        </div>

        {/* Feature Highlights Grid */}
        <div className="relative z-10 my-8 lg:my-12 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="p-4.5 rounded-2xl bg-white/90 border border-slate-200/90 shadow-2xs">
            <div className="w-8 h-8 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center mb-2.5 border border-brand-100">
              <Shield className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-slate-900 text-xs">Zero-Trust Server Decisions</h3>
            <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
              Every request evaluates live database roles and ceilings. Unshared files are completely invisible.
            </p>
          </div>

          <div className="p-4.5 rounded-2xl bg-white/90 border border-slate-200/90 shadow-2xs">
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center mb-2.5 border border-purple-100">
              <Clock className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-slate-900 text-xs">Ephemeral View Links</h3>
            <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
              Time-bound access (15m, 1h, 24h) with SHA-256 token hashing and real-time expiration lockout.
            </p>
          </div>

          <div className="p-4.5 rounded-2xl bg-white/90 border border-slate-200/90 shadow-2xs">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-2.5 border border-emerald-100">
              <Users className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-slate-900 text-xs">Dynamic Team Groups</h3>
            <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
              Share with users and groups. Removing members revokes access immediately on their next action.
            </p>
          </div>

          <div className="p-4.5 rounded-2xl bg-white/90 border border-slate-200/90 shadow-2xs">
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-2.5 border border-amber-100">
              <FileText className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-slate-900 text-xs">Multi-Version Concurrency</h3>
            <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
              Monotonic versioning with serialized mutex preventing duplicate numbers and orphaned files.
            </p>
          </div>
        </div>

        {/* Clean footer */}
        <div className="relative z-10 flex items-center justify-between text-xs text-slate-500 pt-6 border-t border-slate-200">
          <span>Enterprise Document Infrastructure</span>
          <span className="flex items-center gap-1.5 text-emerald-600 font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Security Shield Active
          </span>
        </div>
      </div>

      {/* RIGHT AUTHENTICATION PANE */}
      <div className="lg:w-1/2 p-6 sm:p-12 lg:p-16 flex items-center justify-center bg-white">
        <div className="w-full max-w-lg space-y-6">
          {/* Header */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-brand-600 mb-1">
              Workspace Access Portal
            </div>
            <h2 className="text-2xl font-bold text-slate-900">Sign In to Your Workspace</h2>
            <p className="text-xs text-slate-500 mt-1">
              Select an account persona below or sign in using workspace credentials.
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          {/* Persona Selector Cards */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-700">Choose Workspace Account</span>
              <span className="text-[11px] text-slate-400">Click to select persona</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {DEMO_PERSONAS.map((p) => {
                const isSelected = selectedPersonaName === p.name;
                return (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => handlePersonaSelect(p)}
                    className={`p-3.5 rounded-xl border text-left transition-all duration-150 flex flex-col justify-between relative overflow-hidden ${
                      isSelected
                        ? 'bg-brand-50/70 border-brand-500 shadow-xs ring-1 ring-brand-500/50'
                        : 'bg-slate-50/70 border-slate-200 hover:border-slate-300 hover:bg-slate-100/60'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-1.5">
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-6 h-6 rounded-full bg-gradient-to-tr ${p.avatarBg} text-white font-bold text-xs flex items-center justify-center shadow-xs`}
                        >
                          {p.name.charAt(0)}
                        </div>
                        <span className="font-bold text-slate-900 text-xs">{p.name}</span>
                      </div>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${p.badgeColor}`}>
                        {p.role}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                      {p.intent}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Persona Capabilities Preview */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <div className="flex items-center justify-between font-semibold text-slate-800 mb-2.5">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-brand-600" />
                <span>Capabilities for {selectedPersona.name} ({selectedPersona.role})</span>
              </div>
              <button
                type="button"
                onClick={() => handleQuickDemoLaunch(selectedPersona.name)}
                disabled={loading}
                className="text-[11px] text-brand-600 hover:underline font-semibold transition flex items-center gap-1"
              >
                Instant Enter →
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-600">
              {selectedPersona.powers.map((power, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600 flex-shrink-0" />
                  <span className="truncate">{power}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Divider */}
          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-slate-200"></div>
            <span className="flex-shrink mx-3 text-slate-400 text-[10px] uppercase tracking-wider font-semibold">
              or enter credentials
            </span>
            <div className="flex-grow border-t border-slate-200"></div>
          </div>

          {/* Form */}
          <form onSubmit={handleSignIn} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full text-xs pl-10 pr-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition"
                  placeholder="name@workspace.local"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">Password</label>
                <span className="text-[10px] text-slate-400 font-mono">Password123!</span>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full text-xs pl-10 pr-10 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 transition rounded-md"
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-brand-600 hover:bg-brand-500 text-white rounded-xl text-xs font-bold shadow-xs transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Authenticating...
                </>
              ) : (
                <>
                  Sign in as {selectedPersona.name}
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </form>

          <p className="text-center text-[11px] text-slate-400">
            Protected by enterprise zero-trust authorization architecture.
          </p>
        </div>
      </div>
    </div>
  );
};
