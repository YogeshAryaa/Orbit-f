import { useTheme, ORBITAL_THEMES } from '../context/ThemeContext.jsx';
import { Radio } from 'lucide-react';

export default function OrbitControls({ compact = false }) {
  const { orbitalTheme, setOrbitalTheme, warpSpeed, toggleWarp, triggerPulse } = useTheme();

  return (
    <div className="flex items-center gap-2 sm:gap-2.5">
      {/* Theme palette swatches */}
      <div
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/[0.04] border border-white/10"
        title="Switch Orbital Constellation Theme"
      >
        {Object.values(ORBITAL_THEMES).map((t) => {
          const isActive = orbitalTheme === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setOrbitalTheme(t.id)}
              aria-label={`${t.label} Theme`}
              className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full transition-all cursor-pointer ${
                isActive
                  ? 'ring-2 ring-white scale-110 opacity-100'
                  : 'opacity-60 hover:opacity-100 hover:scale-105'
              }`}
              style={{
                background: `linear-gradient(135deg, ${t.primary}, ${t.secondary})`
              }}
            />
          );
        })}
      </div>

      {/* Warp Velocity Button */}
      <button
        type="button"
        onClick={toggleWarp}
        title="Toggle Orbital Velocity"
        className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 font-mono text-[10px] sm:text-[11px] text-slate-300 transition-all active:scale-95 cursor-pointer"
      >
        <span
          className={`w-2 h-2 rounded-full animate-ping ${
            warpSpeed > 1 ? 'bg-fuchsia-400' : 'bg-cyan-400'
          }`}
        />
        <span>ORBIT: {warpSpeed > 1 ? '3.8x' : '1.0x'}</span>
      </button>

      {/* Gravity Pulse button */}
      <button
        type="button"
        onClick={() => triggerPulse()}
        title="Emit Gravitational Wave Pulse"
        className="p-1.5 sm:p-2 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-cyan-300 hover:text-white transition-all cursor-pointer active:scale-90"
      >
        <Radio size={14} />
      </button>

      {!compact && (
        <div className="hidden lg:flex items-center gap-1.5 font-mono text-[11px] text-slate-400 bg-white/[0.03] px-3 py-1.5 rounded-full border border-white/5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>14,820 NODES</span>
        </div>
      )}
    </div>
  );
}

