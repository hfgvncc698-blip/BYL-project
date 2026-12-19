// The player unmounts during navigation. Keep the effect independent of both dashboards.
export function celebrate() {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduced.matches || document.hidden) return;

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:1390";
  const { innerWidth: w, innerHeight: h } = window;
  const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2400000 / (w * h)));
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  ctx.scale(scale, scale);
  ctx.lineCap = "round";

  const size = Math.min(w * 0.245, h * 0.21, 182);
  const champagne = ["#d59b3b", "#ffda85", "#ffeaba", "#c18732", "#fff4d6"];
  function burst(x, y, delay, radius) {
    const count = radius > 130 ? 42 : 30;
    const sparks = Array.from({ length: count }, (_, i) => {
      const angle = (i + Math.random() * 0.6) * 2 * Math.PI / count;
      const reach = radius * (0.72 + Math.random() * 0.32) * (i % 3 ? 1 : 0.58);
      return {
        dx: reach * Math.cos(angle), dy: reach * Math.sin(angle),
        life: 970 + Math.random() * 520, color: champagne[i % champagne.length],
        phase: Math.random() * 6, width: 1.1 + Math.random() * 1.4,
      };
    });
    return { x: x * w, y: y * h, delay, radius, sparks, color: champagne[1] };
  }
  const bursts = [
    burst(0.19, 0.28, 90, size * 0.85),
    burst(0.79, 0.65, 265, size),
    burst(0.72, 0.20, 505, size * 0.78),
    burst(0.25, 0.74, 675, size * 0.94),
    burst(0.47, 0.43, 920, size * 1.2),
    burst(0.86, 0.39, 1140, size * 0.62),
  ];

  function glow(x, y, radius, color) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, "#ffffff");
    light.addColorStop(0.24, color + "aa");
    light.addColorStop(1, color + "00");
    ctx.fillStyle = light;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function drawBurst({ x, y, radius, sparks, color }, age) {
    if (age < 0 || age > 1490) return;
    if (age < 340) {
      ctx.globalAlpha = 1 - age / 340;
      glow(x, y, radius * (0.12 + age / 590), color);
    }
    for (const { dx, dy, life, width, phase, color: tint } of sparks) {
      const t = age / life;
      if (t >= 1) continue;
      const fade = Math.min(1, (1 - t) * 2.4);
      const twinkle = 0.5 + 0.5 * Math.cos(phase + 24 * t);
      // Air resistance slows the outward motion while gravity bends the trails.
      let px = x, py = y;
      for (let i = 5; i >= 0; i--) {
        const u = Math.max(0, t - i * 0.035);
        const travel = 1 - (1 - u) ** 3;
        const nx = x + dx * travel;
        const ny = y + dy * travel + radius * 0.53 * u * u;
        if (i < 5) {
          ctx.globalAlpha = fade * (1 - i / 5) * (1 - t);
          ctx.strokeStyle = tint;
          ctx.lineWidth = width * (1 - i / 6);
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(nx, ny);
          ctx.stroke();
        }
        px = nx;
        py = ny;
      }
      ctx.globalAlpha = fade * (0.52 + 0.48 * twinkle);
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.arc(px, py, width, 0, Math.PI * 2);
      ctx.fill();
      if (twinkle > 0.7) {
        const flare = width * (twinkle - 0.7) * 13;
        glow(px, py, flare * 1.5, tint);
        ctx.fillStyle = "#fff8de";
        ctx.fillRect(px - flare * 0.72, py - 0.6, flare * 1.44, 1.2);
        ctx.fillRect(px - 0.6, py - flare, 1.2, flare * 2);
      }
    }
  }

  let frame;
  const start = performance.now();
  function draw(now) {
    const elapsed = now - start;
    if (elapsed >= 2680) return clear();
    ctx.clearRect(0, 0, w, h);
    for (const burst of bursts) drawBurst(burst, elapsed - burst.delay);
    frame = requestAnimationFrame(draw);
  }
  function clear() {
    cancelAnimationFrame(frame);
    reduced.removeEventListener("change", clear);
    document.removeEventListener("visibilitychange", clear);
    canvas.remove();
  }
  document.body.append(canvas);
  reduced.addEventListener("change", clear);
  document.addEventListener("visibilitychange", clear);
  frame = requestAnimationFrame(draw);
}
