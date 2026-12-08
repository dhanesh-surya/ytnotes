"use client";

import { useEffect, useRef } from "react";

interface Point3D {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  accent: boolean;
}

interface Ripple {
  x: number;
  y: number;
  r: number;
  alpha: number;
}

function parseRgbVar(raw: string, fallback: [number, number, number]): [number, number, number] {
  const parts = raw
    .trim()
    .split(/[\s,]+/)
    .map(Number)
    .filter((n) => !Number.isNaN(n));
  if (parts.length >= 3) return [parts[0], parts[1], parts[2]];
  return fallback;
}

// Unit icosahedron vertices & edges for a clean 3D geometric core
const PHI = (1 + Math.sqrt(5)) / 2;
const ICO_VERTS: [number, number, number][] = [
  [-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0],
  [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
  [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1],
].map(([x, y, z]) => {
  const len = Math.hypot(x, y, z);
  return [x / len, y / len, z / len];
});

const ICO_EDGES: [number, number][] = [];
for (let i = 0; i < ICO_VERTS.length; i++) {
  for (let j = i + 1; j < ICO_VERTS.length; j++) {
    const d = Math.hypot(
      ICO_VERTS[i][0] - ICO_VERTS[j][0],
      ICO_VERTS[i][1] - ICO_VERTS[j][1],
      ICO_VERTS[i][2] - ICO_VERTS[j][2]
    );
    if (d < 1.15) ICO_EDGES.push([i, j]);
  }
}

export function HeroCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;

    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    const ripples: Ripple[] = [];

    const particles: Point3D[] = Array.from({ length: 54 }, (_, i) => {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const radius = 0.75 + Math.random() * 1.15;
      return {
        x: radius * Math.sin(phi) * Math.cos(theta),
        y: radius * Math.sin(phi) * Math.sin(theta),
        z: radius * Math.cos(phi),
        vx: (Math.random() - 0.5) * 0.0014,
        vy: (Math.random() - 0.5) * 0.0014,
        vz: (Math.random() - 0.5) * 0.0014,
        size: 1.6 + Math.random() * 2.4,
        accent: i % 3 === 0,
      };
    });

    function resize() {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
    }

    resize();
    window.addEventListener("resize", resize);

    function onPointerMove(e: PointerEvent) {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      pointer.targetX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      pointer.targetY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    }

    function onPointerDown(e: PointerEvent) {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      ripples.push({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        r: 4,
        alpha: 0.55,
      });
    }

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    canvas.addEventListener("pointerdown", onPointerDown, { passive: true });

    let angleY = 0.35;
    let angleX = 0.2;

    function rotateAndProject(
      x: number,
      y: number,
      z: number,
      rx: number,
      ry: number,
      scale: number,
      cx: number,
      cy: number
    ) {
      // Rotate around Y
      const cosY = Math.cos(ry);
      const sinY = Math.sin(ry);
      const x1 = x * cosY - z * sinY;
      const z1 = x * sinY + z * cosY;

      // Rotate around X
      const cosX = Math.cos(rx);
      const sinX = Math.sin(rx);
      const y2 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;

      const fov = 3.4;
      const depth = fov / (fov + z2 + 1.2);
      return {
        px: cx + x1 * scale * depth,
        py: cy + y2 * scale * depth,
        depth,
        z: z2,
      };
    }

    function drawFrame() {
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const styles = getComputedStyle(document.documentElement);
      const [r1, g1, b1] = parseRgbVar(styles.getPropertyValue("--brand-rgb"), [79, 70, 229]);
      const [r2, g2, b2] = parseRgbVar(styles.getPropertyValue("--accent2-rgb"), [6, 182, 212]);

      pointer.x += (pointer.targetX - pointer.x) * 0.05;
      pointer.y += (pointer.targetY - pointer.y) * 0.05;

      if (!reducedMotion) {
        angleY += 0.0028;
        angleX += 0.0012;
      }

      const rx = angleX + pointer.y * 0.45;
      const ry = angleY + pointer.x * 0.65;

      // Position the 3D knowledge sphere slightly right on wide screens, centered on mobile
      const cx = width >= 992 ? width * 0.74 : width * 0.5;
      const cy = width >= 992 ? height * 0.5 : height * 0.48;
      const scale = Math.min(width, height) * (width >= 992 ? 0.34 : 0.38);

      // 1. Draw 3D wireframe icosahedron core
      const projVerts = ICO_VERTS.map(([vx, vy, vz]) =>
        rotateAndProject(vx * 0.88, vy * 0.88, vz * 0.88, rx, ry, scale, cx, cy)
      );

      ctx.lineWidth = 1.1;
      for (const [a, b] of ICO_EDGES) {
        const va = projVerts[a];
        const vb = projVerts[b];
        const avgDepth = (va.depth + vb.depth) * 0.5;
        const alpha = Math.max(0.08, Math.min(0.32, avgDepth * 0.28));
        ctx.strokeStyle = `rgba(${r1}, ${g1}, ${b1}, ${alpha})`;
        ctx.beginPath();
        ctx.moveTo(va.px, va.py);
        ctx.lineTo(vb.px, vb.py);
        ctx.stroke();
      }

      // 2. Update & project orbiting constellation particles
      const projectedParticles = particles.map((p) => {
        if (!reducedMotion) {
          p.x += p.vx;
          p.y += p.vy;
          p.z += p.vz;
          const dist = Math.hypot(p.x, p.y, p.z);
          if (dist > 2.0 || dist < 0.65) {
            p.vx *= -1;
            p.vy *= -1;
            p.vz *= -1;
          }
        }
        return {
          p,
          ...rotateAndProject(p.x, p.y, p.z, rx * 0.85, ry * 0.85, scale, cx, cy),
        };
      });

      // Connect nearby 3D nodes
      for (let i = 0; i < projectedParticles.length; i++) {
        for (let j = i + 1; j < projectedParticles.length; j++) {
          const a = projectedParticles[i];
          const b = projectedParticles[j];
          const dx = a.px - b.px;
          const dy = a.py - b.py;
          const dist2d = Math.hypot(dx, dy);
          if (dist2d < scale * 0.52) {
            const fade = (1 - dist2d / (scale * 0.52)) * 0.22;
            ctx.strokeStyle =
              a.p.accent || b.p.accent
                ? `rgba(${r2}, ${g2}, ${b2}, ${fade})`
                : `rgba(${r1}, ${g1}, ${b1}, ${fade})`;
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(a.px, a.py);
            ctx.lineTo(b.px, b.py);
            ctx.stroke();
          }
        }
      }

      // Draw nodes sorted back-to-front
      projectedParticles.sort((a, b) => b.z - a.z);
      for (const item of projectedParticles) {
        const radius = Math.max(1.1, item.p.size * item.depth);
        const alpha = Math.max(0.2, Math.min(0.85, item.depth * 0.72));
        ctx.fillStyle = item.p.accent
          ? `rgba(${r2}, ${g2}, ${b2}, ${alpha})`
          : `rgba(${r1}, ${g1}, ${b1}, ${alpha})`;
        ctx.beginPath();
        ctx.arc(item.px, item.py, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Draw click ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rip = ripples[i];
        rip.r += 3.2;
        rip.alpha *= 0.94;
        ctx.strokeStyle = `rgba(${r2}, ${g2}, ${b2}, ${rip.alpha})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(rip.x, rip.y, rip.r, 0, Math.PI * 2);
        ctx.stroke();
        if (rip.alpha < 0.02) ripples.splice(i, 1);
      }

      ctx.restore();
      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    }

    drawFrame();

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="position-absolute top-0 start-0 w-100 h-100"
      style={{ pointerEvents: "auto", opacity: 0.9 }}
    />
  );
}
