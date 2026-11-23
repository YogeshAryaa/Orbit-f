import { createContext, useContext, useEffect, useState, useCallback } from 'react';

const ThemeCtx = createContext(null);

export const ORBITAL_THEMES = {
  nebula: {
    id: 'nebula',
    label: 'Deep Nebula',
    bg: '#03050a',
    primary: '#6366f1',
    secondary: '#06b6d4',
    tertiary: '#a855f7',
    gradient: 'from-indigo-600 via-indigo-500 to-cyan-500',
    heroGradient: 'from-indigo-400 via-cyan-300 to-purple-400',
    colors: ['#6366f1', '#06b6d4', '#a855f7', '#38bdf8', '#818cf8'],
    ringStroke: 'rgba(99, 102, 241, 0.09)',
    rippleRgb: '34, 211, 238',
    filamentRgb: '6, 182, 212',
    glowTop: 'rgba(99, 102, 241, 0.16)',
    glowBottom: 'rgba(6, 182, 212, 0.12)',
    badgeBg: 'rgba(99, 102, 241, 0.15)',
    badgeBorder: 'rgba(99, 102, 241, 0.25)',
    badgeText: '#a5b4fc',
    svgStops: ['#6366f1', '#06b6d4', '#a855f7'],
    packets: ['#22d3ee', '#c084fc']
  },
  solar: {
    id: 'solar',
    label: 'Solar Flare',
    bg: '#090404',
    primary: '#f59e0b',
    secondary: '#f43f5e',
    tertiary: '#fb923c',
    gradient: 'from-amber-600 via-orange-500 to-rose-600',
    heroGradient: 'from-amber-300 via-orange-400 to-rose-400',
    colors: ['#f59e0b', '#f43f5e', '#fb923c', '#e11d48', '#fbbf24'],
    ringStroke: 'rgba(245, 158, 11, 0.09)',
    rippleRgb: '251, 146, 60',
    filamentRgb: '244, 63, 94',
    glowTop: 'rgba(245, 158, 11, 0.16)',
    glowBottom: 'rgba(244, 63, 94, 0.13)',
    badgeBg: 'rgba(245, 158, 11, 0.15)',
    badgeBorder: 'rgba(245, 158, 11, 0.25)',
    badgeText: '#fcd34d',
    svgStops: ['#f59e0b', '#fb923c', '#f43f5e'],
    packets: ['#fbbf24', '#fb7185']
  },
  emerald: {
    id: 'emerald',
    label: 'Cyber Emerald',
    bg: '#020807',
    primary: '#10b981',
    secondary: '#14b8a6',
    tertiary: '#84cc16',
    gradient: 'from-emerald-600 via-teal-500 to-cyan-600',
    heroGradient: 'from-emerald-300 via-teal-300 to-lime-300',
    colors: ['#10b981', '#14b8a6', '#84cc16', '#06b6d4', '#34d399'],
    ringStroke: 'rgba(16, 185, 129, 0.09)',
    rippleRgb: '52, 211, 153',
    filamentRgb: '20, 184, 166',
    glowTop: 'rgba(16, 185, 129, 0.16)',
    glowBottom: 'rgba(20, 184, 166, 0.13)',
    badgeBg: 'rgba(16, 185, 129, 0.15)',
    badgeBorder: 'rgba(16, 185, 129, 0.25)',
    badgeText: '#6ee7b7',
    svgStops: ['#10b981', '#14b8a6', '#84cc16'],
    packets: ['#34d399', '#2dd4bf']
  },
  ultraviolet: {
    id: 'ultraviolet',
    label: 'Ultraviolet',
    bg: '#06030a',
    primary: '#d946ef',
    secondary: '#8b5cf6',
    tertiary: '#ec4899',
    gradient: 'from-fuchsia-600 via-purple-600 to-violet-600',
    heroGradient: 'from-fuchsia-400 via-pink-300 to-violet-400',
    colors: ['#d946ef', '#8b5cf6', '#ec4899', '#a855f7', '#f472b6'],
    ringStroke: 'rgba(217, 70, 239, 0.09)',
    rippleRgb: '232, 121, 249',
    filamentRgb: '168, 85, 247',
    glowTop: 'rgba(217, 70, 239, 0.16)',
    glowBottom: 'rgba(139, 92, 246, 0.13)',
    badgeBg: 'rgba(217, 70, 239, 0.15)',
    badgeBorder: 'rgba(217, 70, 239, 0.25)',
    badgeText: '#f0abfc',
    svgStops: ['#d946ef', '#8b5cf6', '#ec4899'],
    packets: ['#e879f9', '#a78bfa']
  }
};

export function triggerGravityPulse(x, y) {
  window.dispatchEvent(new CustomEvent('orbit:gravity-pulse', { detail: { x, y } }));
}

export function ThemeProvider({ children }) {
  const [orbitalTheme, setOrbitalThemeState] = useState(() => {
    return localStorage.getItem('orbit_orbital_theme') || 'nebula';
  });
  const [warpSpeed, setWarpSpeed] = useState(1);

  const activeTheme = ORBITAL_THEMES[orbitalTheme] || ORBITAL_THEMES.nebula;

  const setOrbitalTheme = useCallback((themeKey) => {
    if (!ORBITAL_THEMES[themeKey]) return;
    setOrbitalThemeState(themeKey);
    localStorage.setItem('orbit_orbital_theme', themeKey);
    triggerGravityPulse();
  }, []);

  const toggleWarp = useCallback(() => {
    setWarpSpeed(prev => (prev > 1 ? 1 : 3.8));
    triggerGravityPulse();
  }, []);

  const triggerPulse = useCallback((x, y) => {
    triggerGravityPulse(x, y);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.orbitTheme = orbitalTheme;
    document.documentElement.style.setProperty('--bg', activeTheme.bg);
    document.documentElement.style.setProperty('--accent', activeTheme.primary);
    document.documentElement.style.setProperty('--accent2', activeTheme.secondary);
    document.documentElement.style.setProperty('--gradient-start', activeTheme.primary);
    document.documentElement.style.setProperty('--gradient-end', activeTheme.secondary);
    document.body.style.backgroundColor = activeTheme.bg;
  }, [orbitalTheme, activeTheme]);

  return (
    <ThemeCtx.Provider value={{
      orbitalTheme,
      activeTheme,
      setOrbitalTheme,
      warpSpeed,
      toggleWarp,
      triggerPulse,
      theme: orbitalTheme,
      setTheme: setOrbitalTheme
    }}>
      {children}
    </ThemeCtx.Provider>
  );
}

export const useTheme = () => useContext(ThemeCtx);
export default ThemeProvider;
