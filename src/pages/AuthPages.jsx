import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Radio, ShieldCheck, Eye, EyeOff, ArrowRight, KeyRound, AtSign, Lock } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { authApi } from '../api/index.js';
import { errorMessage } from '../api/client.js';
import OrbitControls from '../components/OrbitControls.jsx';

const CHAT_SNIPPETS = [
  { sender: 'Marcus • Core Eng', msg: '"WebSocket latency dropped to 11ms globally!"' },
  { sender: 'Elena • Design Orbit', msg: '"Synced the spatial audio rooms for launch 🚀"' },
  { sender: 'Sora • Product', msg: '"New orbital thread reactions look super clean ✨"' },
  { sender: 'Aiko • Launch Pod', msg: '"Zero packet drop across 12 mesh clusters."' }
];

function OrbitalStage() {
  const { activeTheme, triggerPulse } = useTheme();
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [snippetIdx, setSnippetIdx] = useState(0);
  const [snippetFade, setSnippetFade] = useState(false);
  const stageRef = useRef(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setSnippetFade(true);
      setTimeout(() => {
        setSnippetIdx((prev) => (prev + 1) % CHAT_SNIPPETS.length);
        setSnippetFade(false);
      }, 300);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  const handleMouseMove = (e) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width - 0.5;
    const normY = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: -normY * 16, y: normX * 16 });
  };

  const handleMouseLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  const curr = CHAT_SNIPPETS[snippetIdx];

  return (
    <div
      ref={stageRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ perspective: '900px' }}
      className="relative w-full max-w-[440px] aspect-square flex items-center justify-center mx-auto select-none"
    >
      <div
        className="relative w-full h-full flex items-center justify-center transition-transform duration-200 ease-out"
        style={{ transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}
      >
        {/* Outer Orbital Ring (Gyroscope Wobble) */}
        <div className="absolute inset-2 rounded-full border border-dashed border-indigo-400/25 animate-gyro-slow pointer-events-none transition-colors duration-500">
          <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-slate-900 border border-white/20 flex items-center justify-center shadow-lg">
            <span className="w-2 h-2 rounded-full bg-cyan-400" />
          </div>
          <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-slate-900 border border-white/20 flex items-center justify-center shadow-lg">
            <span className="w-2 h-2 rounded-full bg-purple-400" />
          </div>
        </div>

        {/* Middle Orbital Ring (Eccentric Elastic Orbit) */}
        <div className="absolute inset-12 sm:inset-14 rounded-full border border-cyan-400/20 animate-orbit-eccentric pointer-events-none transition-colors duration-500">
          <div className="absolute top-1/2 -left-4 -translate-y-1/2 w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 p-0.5 shadow-lg">
            <div className="w-full h-full rounded-full bg-slate-950 flex items-center justify-center font-mono text-[10px] font-bold text-slate-200">
              AK
            </div>
          </div>
          <div className="absolute top-1/2 -right-4 -translate-y-1/2 w-8 h-8 rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 p-0.5 shadow-lg">
            <div className="w-full h-full rounded-full bg-slate-950 flex items-center justify-center font-mono text-[10px] font-bold text-slate-200">
              MR
            </div>
          </div>
        </div>

        {/* Inner Tilted Elliptical SVG Trajectory */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 400 400">
          <defs>
            <linearGradient id="orbitGrad1" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={activeTheme.svgStops[0]} stopOpacity="0.8" />
              <stop offset="50%" stopColor={activeTheme.svgStops[1]} stopOpacity="0.4" />
              <stop offset="100%" stopColor={activeTheme.svgStops[2]} stopOpacity="0.1" />
            </linearGradient>
            <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3.5" result="coloredBlur" />
              <feMerge>
                <feMergeNode in="coloredBlur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <ellipse
            cx="200"
            cy="200"
            rx="165"
            ry="62"
            transform="rotate(-24 200 200)"
            fill="none"
            stroke="url(#orbitGrad1)"
            strokeWidth="1.5"
          />
          <ellipse
            cx="200"
            cy="200"
            rx="165"
            ry="62"
            transform="rotate(24 200 200)"
            fill="none"
            stroke="url(#orbitGrad1)"
            strokeWidth="1.5"
            strokeDasharray="6 6"
          />

          <circle r="4" fill={activeTheme.packets[0]} filter="url(#glow)">
            <animateMotion
              dur="5s"
              repeatCount="indefinite"
              path="M 49,267 A 165,62 -24 1,1 351,133 A 165,62 -24 1,1 49,267"
            />
          </circle>
          <circle r="3.5" fill={activeTheme.packets[1]} filter="url(#glow)">
            <animateMotion
              dur="6.5s"
              repeatCount="indefinite"
              path="M 351,267 A 165,62 24 1,0 49,133 A 165,62 24 1,0 351,267"
            />
          </circle>
        </svg>

        {/* Central Core Gravity Well */}
        <div className="relative z-10 flex items-center justify-center">
          <span className="absolute inset-0 rounded-full border border-white/25 animate-beacon-ring pointer-events-none" />
          <button
            type="button"
            onClick={() => triggerPulse()}
            title="Send Gravity Pulse"
            className="orbital-pulse-core relative w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-gradient-to-b from-indigo-500/30 via-slate-900/90 to-cyan-500/20 border border-indigo-400/40 backdrop-blur-xl flex flex-col items-center justify-center shadow-[0_0_50px_rgba(99,102,241,0.35)] hover:scale-105 active:scale-95 transition-all duration-300 group cursor-pointer"
          >
            <div className="absolute inset-1 rounded-full border border-white/10 group-hover:border-white/30 transition-colors" />
            <Radio className="w-7 h-7 text-cyan-300 group-hover:text-white transition-colors" />
            <span className="font-mono text-[10px] tracking-[0.2em] uppercase text-slate-200 mt-1">
              Pulse
            </span>
          </button>
        </div>

        {/* Floating Live Chat Card 1 (Levitating Spring) - Neatly pinned to top-left */}
        <div className="absolute top-2 -left-3 sm:-left-6 max-w-[215px] p-3.5 rounded-2xl bg-slate-900/85 backdrop-blur-md border border-white/10 shadow-xl animate-levitate-spring text-left z-20 pointer-events-none sm:pointer-events-auto">
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="flex items-center gap-1.5 truncate">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse flex-shrink-0" />
              <span className="font-mono text-[10px] font-medium text-slate-300 truncate">
                {curr.sender}
              </span>
            </div>
            <span className="font-mono text-[9px] uppercase tracking-wider text-slate-500 flex-shrink-0">
              NOW
            </span>
          </div>
          <p className={`text-[12px] sm:text-[13px] text-slate-200 leading-snug transition-opacity duration-300 ${snippetFade ? 'opacity-0' : 'opacity-100'}`}>
            {curr.msg}
          </p>
        </div>

        {/* Floating Live Chat Card 2 (Levitating Counter) - Neatly pinned to bottom-left */}
        <div className="absolute bottom-3 left-1 sm:left-3 max-w-[225px] p-3.5 rounded-2xl bg-slate-900/85 backdrop-blur-md border border-indigo-500/25 shadow-xl animate-levitate-counter text-left z-20 pointer-events-none sm:pointer-events-auto">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="font-mono text-[10px] font-medium text-cyan-300">
              ENCRYPTED WAVE
            </span>
            <span className="font-mono text-[10px] text-slate-400">0.4ms</span>
          </div>
          <p className="text-[12px] sm:text-[13px] text-slate-200 leading-snug">
            Zero-latency mesh active across 12 clusters.
          </p>
        </div>
      </div>
    </div>
  );
}

function AuthShell({ title, subtitle, mode = 'login', children }) {
  const { activeTheme } = useTheme();

  return (
    <div className="min-h-screen flex flex-col justify-between p-4 sm:p-6 lg:px-12 lg:py-8 max-w-7xl mx-auto">
      {/* 1. Top Navigation Bar */}
      <header className="flex flex-wrap items-center justify-between gap-4 w-full">
        {/* Classy Brand Logo Upgrade */}
        <Link to="/" className="flex items-center gap-3.5 group focus:outline-none">
          <div className="relative w-10 h-10 flex items-center justify-center rounded-xl bg-gradient-to-tr from-amber-500/15 via-slate-900/90 to-orange-500/15 border border-amber-400/25 shadow-lg shadow-amber-500/10 group-hover:border-amber-400/50 transition-all duration-300">
            <svg
              className="w-6 h-6 text-amber-300/90 group-hover:rotate-180 transition-transform duration-700 ease-out"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            >
              <circle cx="12" cy="12" r="2.2" className="fill-amber-300 stroke-none" />
              <circle cx="12" cy="12" r="8.5" strokeDasharray="1.5 2.5" className="opacity-40" />
              <ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(-35 12 12)" />
              <ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(35 12 12)" className="opacity-75" />
            </svg>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="font-serif italic font-medium text-[27px] tracking-tight text-white leading-none">
              Orbit
            </span>
            <span className="font-mono text-[10px] tracking-[0.14em] uppercase px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300 font-medium flex items-center gap-1.5 shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
              V2.4 LIVE
            </span>
          </div>
        </Link>

        {/* Constellation Color Switcher & Velocity Controls */}
        <OrbitControls />
      </header>

      {/* 2. Centered Hero Heading Placement */}
      <section className="w-full max-w-4xl mx-auto text-center space-y-3.5 my-6 sm:my-8 lg:my-10 px-4">
        {/* Eyebrow Protocol Pill */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-slate-900/80 backdrop-blur-md border border-white/10 text-slate-300 font-mono text-[10px] sm:text-[11px] tracking-[0.2em] uppercase shadow-sm">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
          <span>SPATIAL MESSAGING PROTOCOL</span>
        </div>

        {/* Centered Headline with Editorial Italic Serif */}
        <h1 className="text-3xl sm:text-5xl lg:text-[3.5rem] font-sans font-bold tracking-tight text-white leading-[1.08]">
          Conversations in{' '}
          <span className="font-serif italic font-normal bg-gradient-to-r from-amber-200 via-orange-300 to-rose-400 bg-clip-text text-transparent">
            Perpetual Motion.
          </span>
        </h1>

        {/* Subtitle */}
        <p className="text-[13px] sm:text-[15px] text-slate-400 max-w-2xl mx-auto leading-relaxed font-sans font-normal">
          Step into your workspace constellation. Real-time channels, spatial voice rooms, and end-to-end encrypted threads orbiting seamlessly around your team.
        </p>
      </section>

      {/* 3. Side-by-Side Stage Layout */}
      <main className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-14 items-center justify-items-center mb-6">
        {/* Left Column: Orbital Animation Stage (strict preservation of motion & cards) */}
        <div className="w-full flex items-center justify-center">
          <OrbitalStage />
        </div>

        {/* Right Column: Glassmorphic Authentication Card */}
        <div className="w-full max-w-md">
          <div className="relative rounded-3xl bg-slate-900/60 backdrop-blur-2xl border border-white/10 p-6 sm:p-8 shadow-[0_20px_70px_rgba(0,0,0,0.65)] overflow-hidden">
            {/* Top Gradient Highlight Line */}
            <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-amber-400/40 to-transparent" />

            {/* Header / Mode Switcher */}
            <div className="flex items-start justify-between gap-3 mb-6">
              <div>
                <h2 className="font-sans font-bold text-2xl text-white tracking-tight">
                  {title}
                </h2>
                <p className="text-[13px] text-slate-400 mt-1">{subtitle}</p>
              </div>
              <div className="flex shrink-0 p-1 rounded-xl bg-slate-950/70 border border-white/5 font-sans text-[12px]">
                <Link
                  to="/login"
                  className={`px-3.5 py-1.5 rounded-lg font-semibold transition-all ${
                    mode === 'login'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className={`px-3.5 py-1.5 rounded-lg font-semibold transition-all ${
                    mode === 'register'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Register
                </Link>
              </div>
            </div>

            {children}
          </div>
        </div>
      </main>

      {/* Minimal Footer */}
      <footer className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 pt-6 border-t border-white/5 mt-auto">
        <p>© 2026 Orbit Spatial Communications Inc.</p>
        <div className="flex items-center gap-5 font-mono text-[11px]">
          <a href="#" className="hover:text-slate-300 transition-colors">Privacy</a>
          <a href="#" className="hover:text-slate-300 transition-colors">Security</a>
          <a href="#" className="hover:text-slate-300 transition-colors">System Status</a>
        </div>
      </footer>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const { activeTheme, triggerPulse } = useTheme();
  const nav = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    triggerPulse();
    try {
      await login(identifier, password);
      toast.success('Docked into Orbit');
      nav('/chat');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Enter your coordinates to dock into Orbit."
      mode="login"
    >
      <form className="space-y-4" onSubmit={submit}>
        <div className="space-y-1.5">
          <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400">
            Username, email or phone
          </label>
          <div className="relative group">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500 group-focus-within:text-amber-400 transition-colors">
              <AtSign size={16} />
            </div>
            <input
              autoFocus
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="commander@orbit.chat"
              autoComplete="username"
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-950/70 border border-white/10 text-[14px] text-white placeholder-slate-500 focus:outline-none focus:border-amber-400/80 focus:ring-2 focus:ring-amber-400/20 transition-all font-sans"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400">
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-[12px] text-indigo-400 hover:text-indigo-300 transition-colors"
            >
              Lost signal?
            </Link>
          </div>
          <div className="relative group">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500 group-focus-within:text-cyan-400 transition-colors">
              <Lock size={16} />
            </div>
            <input
              required
              type={show ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              autoComplete="current-password"
              className="w-full pl-10 pr-11 py-3 rounded-xl bg-slate-950/70 border border-white/10 text-[14px] text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 transition-all font-sans"
            />
            <button
              type="button"
              onClick={() => setShow(!show)}
              className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
            >
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              defaultChecked
              className="w-4 h-4 rounded border-white/15 bg-slate-950 text-indigo-500 focus:ring-indigo-500/30"
            />
            <span className="text-[12px] sm:text-[13px] text-slate-400 font-sans">
              Keep orbit synchronized
            </span>
          </label>
          <span className="font-mono text-[11px] text-slate-400 flex items-center gap-1.5">
            <ShieldCheck size={14} className="text-emerald-400" />
            <span className="text-emerald-400/90 font-medium">E2EE</span>
          </span>
        </div>

        <button
          type="submit"
          disabled={busy}
          style={{
            background: activeTheme.id === 'solar'
              ? 'linear-gradient(115deg, #f59e0b, #fb923c, #f43f5e)'
              : 'linear-gradient(115deg, #f59e0b, #fb923c, #f43f5e)'
          }}
          className="auth-launch-button relative w-full py-3.5 px-4 rounded-xl font-sans font-bold text-[15px] tracking-[-0.01em] text-white hover:opacity-95 shadow-lg shadow-orange-500/20 active:scale-[0.99] transition-all duration-300 flex items-center justify-center gap-2 overflow-hidden group cursor-pointer"
        >
          <span>{busy ? 'Docking into Orbit…' : 'Launch into Orbit'}</span>
          <ArrowRight size={17} className="group-hover:translate-x-1 transition-transform" />
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-slate-400">
        New to the Orbit network?{' '}
        <Link
          to="/register"
          className="text-cyan-400 hover:text-cyan-300 font-semibold ml-1 transition-colors"
        >
          Create a workspace
        </Link>
      </p>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const { activeTheme, triggerPulse } = useTheme();
  const nav = useNavigate();
  const [form, setForm] = useState({ username: '', displayName: '', email: '', phone: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    triggerPulse();
    try {
      await register(Object.fromEntries(Object.entries(form).filter(([k, v]) => v || ['username', 'displayName', 'password'].includes(k))));
      toast.success('Orbit Coordinates Registered');
      nav('/chat');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Enter details to provision your personal Orbit coordinates."
      mode="register"
    >
      <form className="space-y-3.5" onSubmit={submit}>
        <div className="space-y-1">
          <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400">
            Display name
          </label>
          <input
            name="displayName"
            required
            maxLength={60}
            value={form.displayName}
            onChange={change}
            placeholder="Commander Vega"
            className="w-full px-4 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-[14px] text-white placeholder-slate-500 focus:outline-none focus:border-amber-400/80 transition-all font-sans"
          />
        </div>

        <div className="space-y-1">
          <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400">
            Username
          </label>
          <input
            name="username"
            required
            minLength={3}
            maxLength={24}
            pattern="[A-Za-z0-9_.]+"
            value={form.username}
            onChange={change}
            placeholder="vega_prime"
            className="w-full px-4 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-[14px] text-white placeholder-slate-500 focus:outline-none focus:border-amber-400/80 transition-all font-sans"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label className="block font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Email <span className="opacity-50">(optional)</span>
            </label>
            <input
              name="email"
              type="email"
              value={form.email}
              onChange={change}
              placeholder="vega@orbit.chat"
              className="w-full px-3 py-2 rounded-xl bg-slate-950/70 border border-white/10 text-[13px] text-white placeholder-slate-500 focus:outline-none focus:border-amber-400/80 transition-all font-sans"
            />
          </div>
          <div className="space-y-1">
            <label className="block font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Phone <span className="opacity-50">(optional)</span>
            </label>
            <input
              name="phone"
              type="tel"
              value={form.phone}
              onChange={change}
              placeholder="+1-555-ORBIT"
              className="w-full px-3 py-2 rounded-xl bg-slate-950/70 border border-white/10 text-[13px] text-white placeholder-slate-500 focus:outline-none focus:border-amber-400/80 transition-all font-sans"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400">
            Password
          </label>
          <div className="relative group">
            <input
              name="password"
              type={show ? 'text' : 'password'}
              minLength={8}
              required
              value={form.password}
              onChange={change}
              placeholder="At least 8 characters"
              className="w-full px-4 pr-11 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-[14px] text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition-all font-sans"
            />
            <button
              type="button"
              onClick={() => setShow(!show)}
              className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
            >
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          style={{
            background: 'linear-gradient(115deg, #f59e0b, #fb923c, #f43f5e)'
          }}
          className="relative w-full py-3.5 px-4 rounded-xl font-sans font-bold text-[15px] tracking-[-0.01em] text-white hover:opacity-95 shadow-lg shadow-orange-500/20 active:scale-[0.99] transition-all duration-300 flex items-center justify-center gap-2 overflow-hidden group cursor-pointer mt-2"
        >
          <span>{busy ? 'Registering Node…' : 'Create Orbit Account'}</span>
          <ArrowRight size={17} className="group-hover:translate-x-1 transition-transform" />
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-slate-400">
        Already have an account?{' '}
        <Link to="/login" className="text-cyan-400 hover:text-cyan-300 font-semibold ml-1 transition-colors">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await authApi.requestReset({ email });
      toast.success('If your account can receive email, a reset code was requested.');
      sessionStorage.setItem('orbit_reset_email', email);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Reset coordinates"
      subtitle="We’ll broadcast a one-time cryptographic code to your email."
    >
      <form className="space-y-4" onSubmit={submit}>
        <div className="space-y-1.5">
          <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400">
            Registered Email Address
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="commander@orbit.chat"
            className="w-full px-4 py-3 rounded-xl bg-slate-950/70 border border-white/10 text-[14px] text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 transition-all font-sans"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          style={{ background: 'linear-gradient(115deg, #f59e0b, #fb923c, #f43f5e)' }}
          className="w-full py-3.5 px-4 rounded-xl font-sans font-bold text-[14px] text-white hover:opacity-95 shadow-lg active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>{busy ? 'Transmitting…' : 'Request Reset Code'}</span>
          <ArrowRight size={16} />
        </button>
        <div className="flex justify-between items-center text-xs text-slate-400 pt-2">
          <Link to="/reset-password" className="hover:text-amber-300 flex items-center gap-1">
            <KeyRound size={14} /> I have a reset code
          </Link>
          <Link to="/login" className="hover:text-white">
            Back to sign in
          </Link>
        </div>
      </form>
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const [email, setEmail] = useState(params.get('email') || sessionStorage.getItem('orbit_reset_email') || '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await authApi.resetPassword({ email, code, newPassword: password });
      toast.success('Password updated. Please sign in.');
      nav('/login');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Create new password"
      subtitle="Enter the code sent to your email to restore dock access."
    >
      <form className="space-y-3.5" onSubmit={submit}>
        <div className="space-y-1">
          <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-[14px] text-white font-sans"
          />
        </div>
        <div className="space-y-1">
          <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400">6-Digit Code</label>
          <input
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            placeholder="000000"
            className="w-full px-4 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-[14px] text-white font-mono tracking-widest"
          />
        </div>
        <div className="space-y-1">
          <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400">New Password</label>
          <input
            type="password"
            minLength={8}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            className="w-full px-4 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-[14px] text-white font-sans"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          style={{ background: 'linear-gradient(115deg, #f59e0b, #fb923c, #f43f5e)' }}
          className="w-full py-3.5 px-4 rounded-xl font-sans font-bold text-[14px] text-white hover:opacity-95 shadow-lg active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer mt-2"
        >
          <span>{busy ? 'Updating…' : 'Reset Password'}</span>
          <ArrowRight size={16} />
        </button>
      </form>
    </AuthShell>
  );
}

export function VerifyEmailPage() {
  const { user, reloadUser } = useAuth();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await authApi.verifyEmail({ email: user?.email, code });
      await reloadUser();
      toast.success('Email verified successfully');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const request = async () => {
    try {
      await authApi.requestVerifyCode();
      toast.success('Verification code transmitted to your email');
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <AuthShell
      title="Verify your email"
      subtitle="Confirm your identity to enable automated cloud recoveries."
    >
      <div className="space-y-4">
        <button
          type="button"
          onClick={request}
          className="w-full py-2.5 px-4 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-mono text-slate-200 transition-all cursor-pointer"
        >
          Transmit New Code to {user?.email || 'Email'}
        </button>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1">
            <label className="block font-mono text-[11px] uppercase tracking-wider text-slate-400">6-Digit Code</label>
            <input
              required
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              placeholder="000000"
              className="w-full px-4 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-[14px] text-white font-mono tracking-widest text-center"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            style={{ background: 'linear-gradient(115deg, #f59e0b, #fb923c, #f43f5e)' }}
            className="w-full py-3 px-4 rounded-xl font-sans font-bold text-sm text-white hover:opacity-95 transition-all cursor-pointer"
          >
            {busy ? 'Verifying…' : 'Verify Email'}
          </button>
        </form>
      </div>
    </AuthShell>
  );
}
