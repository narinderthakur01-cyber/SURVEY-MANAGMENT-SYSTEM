import React, { useEffect, useRef, useState } from 'react';
import { useThemeStore } from '../../store/themeStore';
import { useSimulationStore } from '../../store/simulationStore';

interface AnimatedGradientProps {
  className?: string;
}

const VERTEX_SHADER = `
attribute vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision mediump float;
uniform vec2 u_resolution;
uniform float u_time;
uniform vec3 u_c1;
uniform vec3 u_c2;
uniform vec3 u_c3;

void main() {
  vec2 st = gl_FragCoord.xy / u_resolution.xy;
  float wave1 = sin(st.x * 3.1 + u_time * 0.35) * cos(st.y * 2.7 - u_time * 0.25);
  float wave2 = sin((st.x + st.y) * 2.4 - u_time * 0.2);
  float blend = clamp(0.5 + 0.32 * wave1 + 0.18 * wave2, 0.0, 1.0);

  vec3 col = mix(u_c1, u_c2, smoothstep(0.0, 0.6, blend));
  col = mix(col, u_c3, smoothstep(0.45, 1.0, blend));
  gl_FragColor = vec4(col, 1.0);
}
`;

/**
 * Adapted from 21st.dev/@tom_ui/components/animated-gradient
 * WebGL silk-like natural lighting gradient in warm stone, graphite, and paper tones.
 * Automatically pauses when tab is hidden and falls back to static CSS if WebGL unavailable.
 */
export const AnimatedGradient: React.FC<AnimatedGradientProps> = ({ className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { theme } = useThemeStore();
  const { isReducedMotion } = useSimulationStore();
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl');
    if (!gl) {
      setWebglFailed(true);
      return;
    }

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };

    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      setWebglFailed(true);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      setWebglFailed(true);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.useProgram(program);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const resLoc = gl.getUniformLocation(program, 'u_resolution');
    const timeLoc = gl.getUniformLocation(program, 'u_time');
    const c1Loc = gl.getUniformLocation(program, 'u_c1');
    const c2Loc = gl.getUniformLocation(program, 'u_c2');
    const c3Loc = gl.getUniformLocation(program, 'u_c3');

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width));
      canvas.height = Math.max(1, Math.floor(rect.height));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener('resize', resize);

    const isDark = theme === 'dark';
    const c1 = isDark ? [0.067, 0.067, 0.063] : [0.957, 0.949, 0.933]; // #111110 | #F4F2EE
    const c2 = isDark ? [0.125, 0.125, 0.114] : [0.914, 0.902, 0.878]; // #20201D | #E9E6E0
    const c3 = isDark ? [0.21, 0.205, 0.19] : [0.839, 0.824, 0.792];   // #353430 | #D6D2CA

    let animId = 0;
    const start = performance.now();

    const render = (now: number) => {
      if (document.visibilityState === 'visible') {
        const t = isReducedMotion ? 0 : (now - start) * 0.001;
        gl.uniform2f(resLoc, canvas.width, canvas.height);
        gl.uniform1f(timeLoc, t);
        gl.uniform3fv(c1Loc, c1);
        gl.uniform3fv(c2Loc, c2);
        gl.uniform3fv(c3Loc, c3);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      if (!isReducedMotion) {
        animId = requestAnimationFrame(render);
      }
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      gl.deleteBuffer(buf);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [theme, isReducedMotion]);

  if (webglFailed) {
    return (
      <div
        className={`pointer-events-none ${className}`}
        style={{
          background:
            theme === 'dark'
              ? 'radial-gradient(circle at 30% 30%, #272724 0%, #111110 75%)'
              : 'radial-gradient(circle at 30% 30%, #FFFFFF 0%, #E9E6E0 75%)',
        }}
        aria-hidden="true"
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      className={`pointer-events-none w-full h-full ${className}`}
      aria-hidden="true"
    />
  );
};
