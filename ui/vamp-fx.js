/* Vamp: light 3D. The photo drifts a little with the pointer and panels tilt toward it. Off for reduced motion and touch. */
(() => {
  'use strict';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || !matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (calm) return;
  const root = document.documentElement;
  let raf = 0, mx = 0, my = 0, target = null;
  const frame = () => {
    raf = 0;
    root.style.setProperty('--vamp-px', (-mx * 14).toFixed(1) + 'px');
    root.style.setProperty('--vamp-py', (-my * 10).toFixed(1) + 'px');
    if (target) {
      const r = target.getBoundingClientRect();
      const x = (mx * innerWidth / 2 + innerWidth / 2 - r.left) / r.width - .5;
      const y = (my * innerHeight / 2 + innerHeight / 2 - r.top) / r.height - .5;
      if (Math.abs(x) <= .6 && Math.abs(y) <= .6) target.style.transform = `perspective(1100px) rotateX(${(-y * 3).toFixed(2)}deg) rotateY(${(x * 4).toFixed(2)}deg) translateZ(0)`;
    }
  };
  addEventListener('pointermove', e => {
    mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1;
    const p = e.target.closest && e.target.closest('.panel');
    if (p !== target) { if (target) { target.classList.remove('vamp-tilt'); target.style.transform = ''; } target = p; if (p) p.classList.add('vamp-tilt'); }
    if (!raf) raf = requestAnimationFrame(frame);
  }, { passive: true });
  document.addEventListener('pointerleave', () => { if (target) { target.classList.remove('vamp-tilt'); target.style.transform = ''; target = null; } });
})();
