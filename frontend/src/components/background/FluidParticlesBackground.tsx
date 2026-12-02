import React, { useEffect, useRef } from 'react';
import { useThemeStore } from '../../store/themeStore';
import { useSimulationStore } from '../../store/simulationStore';

interface FluidParticlesBackgroundProps {
  className?: string;
  density?: number;
  speed?: number;
  interactionRadius?: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
}

/**
 * Adapted from 21st.dev/@bundui/components/fluid-particles-background
 * Renders smooth flowing geographical information streams with pointer interaction,
 * theme-aware neutral ink, mobile adaptive density, and visibility/reduced-motion pause.
 */
export const FluidParticlesBackground: React.FC<FluidParticlesBackgroundProps> = ({
  className = '',
  density = 75,
  speed = 0.55,
  interactionRadius = 120,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { theme } = useThemeStore();
  const { isReducedMotion } = useSimulationStore();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      isReducedMotion ||
      (typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const isMobile = width < 768;
    const count = prefersReduced ? Math.min(24, density) : isMobile ? Math.round(density * 0.48) : density;

    const particles: Particle[] = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * speed,
      vy: (Math.random() - 0.5) * speed,
      size: 1.4 + Math.random() * 1.8,
      alpha: 0.22 + Math.random() * 0.28,
    }));

    const pointer = { x: -9999, y: -9999 };
    const onMouseMove = (e: MouseEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
    };
    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('resize', onResize);

    let animId = 0;
    let time = 0;

    const drawFrame = (animate: boolean) => {
      ctx.clearRect(0, 0, width, height);
      const isDark = theme === 'dark';
      const baseRgb = isDark ? '245, 243, 239' : '27, 27, 27';
      const lineRgb = isDark ? '181, 178, 171' : '87, 86, 80';

      if (animate) time += 0.008;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (animate) {
          // Smooth fluid curl field resembling flowing geographical currents
          const angle =
            Math.sin(p.x * 0.003 + time) * Math.cos(p.y * 0.003 - time) * Math.PI * 1.5;
          p.vx = p.vx * 0.92 + Math.cos(angle) * speed * 0.14;
          p.vy = p.vy * 0.92 + Math.sin(angle) * speed * 0.14;

          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < interactionRadius && dist > 1) {
            const force = ((interactionRadius - dist) / interactionRadius) * 0.35;
            p.vx += (dx / dist) * force;
            p.vy += (dy / dist) * force;
          }

          p.x += p.vx;
          p.y += p.vy;

          if (p.x < -10) p.x = width + 10;
          if (p.x > width + 10) p.x = -10;
          if (p.y < -10) p.y = height + 10;
          if (p.y > height + 10) p.y = -10;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${baseRgb}, ${p.alpha})`;
        ctx.fill();

        // Subtle nearest-neighbor field links
        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const d = Math.hypot(p.x - q.x, p.y - q.y);
          if (d < 95) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = `rgba(${lineRgb}, ${(1 - d / 95) * 0.16})`;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }
      }
    };

    if (prefersReduced) {
      drawFrame(false);
    } else {
      const loop = () => {
        if (document.visibilityState === 'visible') {
          drawFrame(true);
        }
        animId = requestAnimationFrame(loop);
      };
      animId = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('resize', onResize);
    };
  }, [theme, isReducedMotion, density, speed, interactionRadius]);

  return (
    <canvas
      ref={canvasRef}
      className={`fixed inset-0 w-full h-full pointer-events-none z-0 ${className}`}
      aria-hidden="true"
    />
  );
};
