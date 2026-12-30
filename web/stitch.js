// Everything sewn: the flowers of her phulkari, the thread along a lesson, the thread that moves with a voice. Plain SVG, no pictures.
const NS = 'http://www.w3.org/2000/svg';
export const svg = (name, attrs = {}, ...kids) => { const e = document.createElementNS(NS, name); for (const k in attrs) e.setAttribute(k, attrs[k]); e.append(...kids); return e; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const COLOURS = [['#ffb01f', '#fff4e2'], ['#ff4f93', '#ffb01f'], ['#fff4e2', '#4fa845'], ['#4fa845', '#ffb01f'], ['#ffb01f', '#ff4f93'], ['#fff4e2', '#ff4f93']];

// One eight-pointed star as it is sewn: eight diamonds, each half filled with straight silk stitches that lie the other way, so the
// light falls differently on them. A small or empty star is drawn simply, there can be forty of them on her shawl.
export function star({ sewn = false, colours = COLOURS[0], play = false, size = 200 } = {}) {
  const root = svg('svg', { viewBox: '-100 -100 200 200', class: 'star' + (sewn ? ' sewn' : ''), width: size, height: size, 'aria-hidden': 'true' }), W = 20, M = -50, T = -96, H = -4;
  let n = 0;
  for (let k = 0; k < 8; k++) {
    const g = svg('g', { transform: `rotate(${k * 45})` }), c = colours[k % 2]; root.append(g);
    if (!sewn) { g.append(svg('path', { class: 'empty', d: `M0 ${H}L${W} ${M}L0 ${T}L${-W} ${M}Z` })); continue; }
    for (const side of [-1, 1]) {
      if (size < 100) { g.append(svg('path', { d: `M0 ${H}L${W * side} ${M}L0 ${T}Z`, fill: c, 'fill-opacity': side < 0 ? 1 : .74 })); continue; }
      const rows = 15; for (let i = 0; i < rows; i++) {
        const y = H + (T - H) * (i + .5) / rows, w = y > M ? (H - y) / (H - M) : (y - T) / (M - T);
        const s = svg('path', { class: 'silk', d: `M${(side * .4).toFixed(1)} ${(y + 3 * w).toFixed(1)}L${(W * w * side).toFixed(1)} ${(y - 3 * w).toFixed(1)}`, pathLength: 1, stroke: c, 'stroke-opacity': (side < 0 ? 1 : .76) - (i % 2) * .1 });
        if (play && !calm) s.style.animation = `sew .14s ${n * 7}ms both linear`;
        n++; g.append(s);
      }
    }
  }
  return root;
}

// The running stitch along the top of a lesson. at: how many of the parts are done; the needle waits at the next one.
export function trail(parts, at) {
  const w = 340, y = 16, x = i => 14 + i * (w - 28) / parts, root = svg('svg', { viewBox: `0 0 ${w} 32`, class: 'trail', 'aria-hidden': 'true' });
  for (let i = 0; i < parts; i++) for (let s = 0; s < 4; s++) { const a = x(i) + (s + .12) * (x(1) - x(0)) / 4, b = x(i) + (s + .74) * (x(1) - x(0)) / 4; root.append(svg('path', { d: `M${a} ${y}L${b} ${y - 1.5}`, class: i < at ? 'done' : 'hole' })); }
  root.append(svg('g', { class: 'needle', transform: `translate(${x(at)} ${y - 1})` }, svg('path', { d: 'M-2 1.5L24 -1.2L-2 -1.8Z' }), svg('path', { d: 'M1 0L6 -.6', class: 'eye' })));
  return root;
}

// A loose thread between two pins. level(0..1) lifts it, tight() pulls it straight.
export function voiceThread(colour = 'gold') {
  const path = svg('path', { class: 'live is-' + colour, d: 'M0 30Q170 30 340 30' }), root = svg('svg', { viewBox: '0 0 340 60', class: 'voice', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, path);
  let want = 0, now = 0, phase = 0, run = true, last = 0;
  const frame = t => {
    if (!run) return;
    phase += Math.min(50, t - last) * .012; last = t; now += (want - now) * .22; want *= .93;
    let d = 'M0 30'; for (let x = 10; x <= 340; x += 10) { const edge = Math.sin(Math.PI * x / 340); d += `L${x} ${(30 + Math.sin(x * .055 + phase) * Math.sin(x * .021 - phase * .7) * 27 * now * edge + 1.2 * edge * Math.sin(x * .03 + phase * .3)).toFixed(1)}`; }
    path.setAttribute('d', d); requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return { root, level: v => { want = Math.max(want, Math.min(1, v)); }, colour: c => path.setAttribute('class', 'live is-' + c), stop() { run = false; path.setAttribute('d', 'M0 30L340 30'); } };
}

// A row of stitches under a word. Drawn once, sewn by class.
export function seam(chars) {
  const n = Math.max(2, Math.min(9, Math.round(chars * 1.1))), root = svg('svg', { viewBox: `0 0 ${n * 10} 8`, class: 'seam', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  for (let i = 0; i < n; i++) root.append(svg('path', { d: `M${i * 10 + 1.5} 5L${i * 10 + 8.2} 3.4`, pathLength: 1 }));
  return root;
}
