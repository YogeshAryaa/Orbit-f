import { useEffect, useRef } from 'react';
import { useTheme } from '../context/ThemeContext.jsx';

export default function OrbitCanvas() {
  const canvasRef = useRef(null);
  const { activeTheme, warpSpeed } = useTheme();
  const themeRef = useRef(activeTheme);
  const speedRef = useRef(warpSpeed);

  useEffect(() => {
    themeRef.current = activeTheme;
  }, [activeTheme]);

  useEffect(() => {
    speedRef.current = warpSpeed;
  }, [warpSpeed]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);
    let centerX = width >= 1024 ? width * 0.35 : width * 0.5;
    let centerY = height * 0.5;

    const mouse = { x: -1000, y: -1000, active: false };
    const ripples = [];

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      centerX = width >= 1024 ? width * 0.35 : width * 0.5;
      centerY = height * 0.5;
    };
    window.addEventListener('resize', handleResize);

    const handleMouseMove = (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    };
    const handleMouseLeave = () => {
      mouse.active = false;
    };
    const handleTouchMove = (e) => {
      if (e.touches.length > 0) {
        mouse.x = e.touches[0].clientX;
        mouse.y = e.touches[0].clientY;
        mouse.active = true;
      }
    };
    const handleTouchEnd = () => {
      mouse.active = false;
    };
    const handlePointerDown = (e) => {
      if (e.button !== 0) return;
      ripples.push({
        x: e.clientX,
        y: e.clientY,
        radius: 12,
        maxRadius: Math.max(width, height) * 0.7,
        alpha: 0.7
      });
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseleave', handleMouseLeave);
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd);
    window.addEventListener('pointerdown', handlePointerDown);

    const handlePulseEvent = (e) => {
      const px = e.detail?.x ?? (mouse.active ? mouse.x : centerX);
      const py = e.detail?.y ?? (mouse.active ? mouse.y : centerY);
      ripples.push({
        x: px,
        y: py,
        radius: 12,
        maxRadius: Math.max(width, height) * 0.7,
        alpha: 0.7
      });
    };
    window.addEventListener('orbit:gravity-pulse', handlePulseEvent);

    // Starfield
    const stars = Array.from({ length: 90 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: Math.random() * 1.5 + 0.35,
      alpha: Math.random() * 0.6 + 0.1,
      twinkleSpeed: Math.random() * 0.02 + 0.005
    }));

    // Satellites
    const satellites = Array.from({ length: 26 }, (_, i) => {
      const ringIndex = (i % 5) + 1;
      const baseRadius = ringIndex * (Math.min(width, height) * 0.11 + 38);
      const colorList = themeRef.current.colors;
      return {
        angle: (Math.PI * 2 * i) / 26 + Math.random(),
        radius: baseRadius + (Math.random() * 24 - 12),
        speed: (0.0016 + Math.random() * 0.0022) * (i % 2 === 0 ? 1 : -1),
        size: Math.random() * 2.5 + 1.5,
        colorIndex: i % colorList.length,
        trail: [],
        pulseOffset: Math.random() * Math.PI * 2
      };
    });

    let animationId;
    const render = () => {
      ctx.clearRect(0, 0, width, height);
      const currentTheme = themeRef.current;
      const speedMult = speedRef.current;

      // 1. Draw Starfield
      for (let i = 0; i < stars.length; i++) {
        const star = stars[i];
        star.alpha += star.twinkleSpeed;
        if (star.alpha > 0.75 || star.alpha < 0.1) star.twinkleSpeed *= -1;
        ctx.beginPath();
        ctx.arc(star.x % width, star.y % height, star.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(226, 232, 240, ${Math.max(0.04, star.alpha)})`;
        ctx.fill();
      }

      // 2. Draw Concentric Orbital Rings
      for (let r = 1; r <= 5; r++) {
        const ringRadius = r * (Math.min(width, height) * 0.11 + 38);
        ctx.beginPath();
        ctx.arc(centerX, centerY, ringRadius, 0, Math.PI * 2);
        ctx.strokeStyle = currentTheme.ringStroke;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // 3. Draw Shockwave Ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rip = ripples[i];
        rip.radius += 5.8 * speedMult;
        rip.alpha *= 0.965;
        ctx.beginPath();
        ctx.arc(rip.x, rip.y, rip.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${currentTheme.rippleRgb}, ${rip.alpha})`;
        ctx.lineWidth = 2;
        ctx.stroke();
        if (rip.alpha < 0.01 || rip.radius > rip.maxRadius) {
          ripples.splice(i, 1);
        }
      }

      // 4. Update & Draw Satellites + Gravitational Filaments
      const now = performance.now() * 0.003;
      for (let i = 0; i < satellites.length; i++) {
        const sat = satellites[i];
        sat.angle += sat.speed * speedMult;

        const dynamicRadius = sat.radius + Math.sin(now + sat.pulseOffset) * 5;
        let x = centerX + Math.cos(sat.angle) * dynamicRadius;
        let y = centerY + Math.sin(sat.angle) * dynamicRadius;

        // Gravitational attraction toward pointer
        if (mouse.active) {
          const dx = mouse.x - x;
          const dy = mouse.y - y;
          const dist = Math.hypot(dx, dy);
          if (dist < 180 && dist > 0) {
            const pull = (1 - dist / 180) * 18;
            x += (dx / dist) * pull;
            y += (dy / dist) * pull;

            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.strokeStyle = `rgba(${currentTheme.filamentRgb}, ${(1 - dist / 180) * 0.28})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }

        // Store trail
        sat.trail.push({ x, y });
        if (sat.trail.length > 10) sat.trail.shift();

        // Trail line
        if (sat.trail.length > 1) {
          ctx.beginPath();
          ctx.moveTo(sat.trail[0].x, sat.trail[0].y);
          for (let t = 1; t < sat.trail.length; t++) {
            ctx.lineTo(sat.trail[t].x, sat.trail[t].y);
          }
          const color = currentTheme.colors[sat.colorIndex % currentTheme.colors.length];
          ctx.strokeStyle = color + '40';
          ctx.lineWidth = sat.size * 0.8;
          ctx.stroke();
        }

        // Satellite node
        const nodeColor = currentTheme.colors[sat.colorIndex % currentTheme.colors.length];
        ctx.beginPath();
        ctx.arc(x, y, sat.size, 0, Math.PI * 2);
        ctx.fillStyle = nodeColor;
        ctx.shadowBlur = 10;
        ctx.shadowColor = nodeColor;
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      animationId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseleave', handleMouseLeave);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('orbit:gravity-pulse', handlePulseEvent);
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        id="orbit-canvas"
        className="fixed inset-0 w-full h-full pointer-events-none z-0"
      />
      {/* Ambient Radial Nebula Glows */}
      <div
        id="glow-top"
        className="fixed top-[-15%] left-[-10%] w-[45vw] h-[45vw] rounded-full blur-[130px] pointer-events-none z-0 animate-pulse-glow transition-all duration-700"
        style={{ backgroundColor: activeTheme.glowTop }}
      />
      <div
        id="glow-bottom"
        className="fixed bottom-[-15%] right-[-10%] w-[45vw] h-[45vw] rounded-full blur-[130px] pointer-events-none z-0 animate-pulse-glow transition-all duration-700"
        style={{ backgroundColor: activeTheme.glowBottom }}
      />
    </>
  );
}

