import React, { useEffect, useLayoutEffect, useRef } from "react";

/*
  CircusProgress: a grey shadow joker juggles while riding a rope. His ride IS the progress.

  <CircusProgress value={percent} onComplete={() => setLoading(false)} />

  value       0-100. Leave it undefined (unknown wait) and he rides start to end on a loop.
  onComplete  fires once, when he actually reaches the far side. Needs `value`.
  height      px number or CSS size. Default grows from 60px (phone) to 180px (huge screens).
  theme       "light" (default) | "dark" | "auto" (follows the OS)
  balls       3, 4 or 5
  duration    seconds per ride when `value` is undefined
*/

/* drawing units: the whole bar is 104 tall, width follows the container */
const VH = 104;
const ROPE = 98;
const POLE_L = 44; // room for the cycle before the first pole
const POLE_R = 62; // ...and after the second, plus room for the ball circle
const PARK = 15; // how far outside a pole he waits
const MIN_VW = 170;

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
const follow = (rate, dt) => 1 - Math.exp(-rate * dt);
const f = (n) => n.toFixed(2);
const path = (...pts) => "M" + pts.map((p) => `${f(p[0])} ${f(p[1])}`).join("L");

/* two equal-length bones: returns the knee / elbow */
function joint(ax, ay, bx, by, len, bend) {
  const d = clamp(Math.hypot(bx - ax, by - ay), 0.01, len * 2 - 0.01);
  const a = Math.atan2(by - ay, bx - ax) + bend * Math.acos(d / (2 * len));
  return [ax + len * Math.cos(a), ay + len * Math.sin(a)];
}

/* juggling: balls circle in front of him, up on the far side and down past his nose */
const LOOP = [
  [24, -39], [32, -44], [40, -55], [40, -66], [33, -73],
  [26, -71], [23, -62], [23, -54], [20, -47], [20, -41],
];
const INNER = 8; // LOOP point held by the hand near his chin (point 0 is the front hand)
const BEAT = { 3: 0.28, 4: 0.23, 5: 0.19 }; // seconds between balls
const LIFT = 0.25; // fast at the bottom, floaty at the top

/* smooth closed curve through LOOP, sampled 10 times per point */
const CURVE = Array.from({ length: LOOP.length * 10 + 1 }, (_, k) => {
  const i = Math.floor(k / 10), s = (k % 10) / 10;
  const [a, b, c, d] = [-1, 0, 1, 2].map((o) => LOOP[(i + o + LOOP.length) % LOOP.length]);
  return [0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * s + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * s * s + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * s * s * s));
});
const RUN = CURVE.reduce((run, p, k) => {
  if (k) run.push(run[k - 1] + Math.hypot(p[0] - CURVE[k - 1][0], p[1] - CURVE[k - 1][1]));
  return run;
}, [0]);
const LAP = RUN[RUN.length - 1];

function along(frac) {
  const dist = frac * LAP;
  let k = 1;
  while (k < RUN.length - 1 && RUN[k] < dist) k++;
  const s = (dist - RUN[k - 1]) / (RUN[k] - RUN[k - 1]);
  return [lerp(CURVE[k - 1][0], CURVE[k][0], s), lerp(CURVE[k - 1][1], CURVE[k][1], s)];
}

const lift = (u) => u + (LIFT / TAU) * Math.sin(TAU * u);
/* the moment in a lap when a ball reaches the inner hand */
const INNER_AT = (() => {
  const want = RUN[INNER * 10] / LAP;
  let u = want;
  for (let i = 0; i < 8; i++) u -= (lift(u) - want) / (1 + LIFT * Math.cos(TAU * u));
  return u;
})();

function juggle(time, n) {
  const balls = Array.from({ length: n }, (_, i) => along(lift(((((time - i) / n) % 1) + 1) % 1)));
  const hands = [[INNER, INNER_AT], [0, 0]].map(([point, at]) => {
    const beat = TAU * (time - n * at); // whole turns exactly when a ball is in this hand
    return [LOOP[point][0] + Math.sin(beat), LOOP[point][1] - (1 - Math.cos(beat))];
  });
  return { balls, hands };
}

const SPOKES = [0, 60, 120]
  .map((deg) => {
    const x = Math.cos((deg * Math.PI) / 180) * 10.8, y = Math.sin((deg * Math.PI) / 180) * 10.8;
    return path([-x, -13 - y], [x, -13 + y]);
  })
  .join("");
const RUFF = Array.from({ length: 8 }, (_, i) => [2.5 + 7 * Math.cos((i / 8) * TAU), -47.8 + 2.1 * Math.sin((i / 8) * TAU)]);
const SHOE = "M-2.5-2.4C1-3.6 2.5-1.2 4.5-1.8C9-3.4 10.5 2.4 6.5 2.6L-2.5 2.6Q-4.2 0-2.5-2.4Z";

const CSS = `
.cpg{--ink:#474c55;--mid:#6e747f;--soft:#a9afb9;--glint:#fff;display:block;width:100%}
.cpg[data-theme="dark"]{--ink:#dde0e6;--mid:#aeb4be;--soft:#6a707a;--glint:#1a1c20}
@media (prefers-color-scheme:dark){.cpg[data-theme="auto"]{--ink:#dde0e6;--mid:#aeb4be;--soft:#6a707a;--glint:#1a1c20}}
.cpg svg{display:block;width:100%;height:100%;overflow:visible}
.cpg .fi{fill:var(--ink)}.cpg .fm{fill:var(--mid)}.cpg .fs{fill:var(--soft)}.cpg .fg{fill:var(--glint)}
.cpg .l{fill:none;stroke-linecap:round;stroke-linejoin:round}
.cpg .si{stroke:var(--ink)}.cpg .sm{stroke:var(--mid)}.cpg .ss{stroke:var(--soft)}
.cpg .ball{fill:var(--ink);stroke:var(--glint);stroke-width:1.4;paint-order:stroke}
.cpg .cut{stroke:var(--glint)}
`;

/* pole + platform; drawn once on the left and mirrored on the right */
const Post = () => (
  <>
    <path className="l ss" strokeWidth="2.6" d="M-31 98H0" />
    <path className="l sm" strokeWidth="2.8" d="M0 104V55" />
    <circle className="fm" cx="0" cy="54" r="3" />
  </>
);

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export default function CircusProgress({
  value, onComplete, duration = 12, balls = 3, height = "clamp(60px, calc(4vmin + 40px), 180px)",
  theme = "light", label = "Loading", className = "", style,
}) {
  const root = useRef(null);
  const live = useRef({});
  live.current = { value, onComplete, duration, balls };

  useIsoLayoutEffect(() => {
    const host = root.current;
    const N = {};
    host.querySelectorAll("[data-k]").forEach((node) => { N[node.getAttribute("data-k")] = node; });
    const set = (key, attr, v) => N[key].setAttribute(attr, v);
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)");

    let vw = 600, d = 0, clock = 0, t = 0, beats = 100, theta = 0.5, speed = 0;
    let prevX = null, prevBase = null, wasDemo = null, done = false, raf = 0, last = performance.now();

    function step(dt) {
      const p = live.current;
      const reduce = !!calm?.matches;
      const demo = p.value === undefined;
      const restart = () => { d = 0; speed = 0; prevX = prevBase = null; };
      if (wasDemo !== null && wasDemo !== demo) { restart(); clock = 0; done = false; }
      wasDemo = demo;
      t += dt;

      let target;
      if (demo) {
        const secs = Math.max(1, Number(p.duration) || 12);
        clock += dt;
        if (clock > secs + 1.2) clock = 0;
        target = clamp(clock / secs, 0, 1);
      } else target = clamp(Number(p.value) || 0, 0, 100) / 100;

      if (d >= 1 && target < 0.5) restart(); // finished, then a new task: begin from the start
      const diff = target - d;
      d = Math.abs(diff) < 0.0005 ? target : d + clamp(diff * follow(6, dt), -0.45 * dt, 0.45 * dt);

      const L = POLE_L, E = vw - POLE_R, fx = lerp(L, E, d);
      const base = fx - PARK * (1 - smooth(d / 0.06)) + PARK * smooth((d - 0.94) / 0.06);
      if (prevBase !== null && dt > 0) speed += ((base - prevBase) / dt - speed) * follow(8, dt);
      prevBase = base;
      const still = 1 - smooth(Math.abs(speed) / 14); // unicyclists rock to stay balanced
      const x = base + (reduce ? 0 : Math.sin(t * 2.8) * 1.5 * still);
      if (prevX !== null && dt > 0) theta += clamp((x - prevX) / 13, -15 * dt, 15 * dt);
      prevX = x;

      /* rope: gentle sag plus a dip under his weight */
      const at = (x - L) / (E - L);
      const ropeY = (px) => {
        const u = (px - L) / (E - L);
        if (u <= 0 || u >= 1) return ROPE;
        let y = ROPE + 4.8 * u * (1 - u);
        if (at > 0 && at < 1) y += 9 * at * (1 - at) * (u < at ? u / at : (1 - u) / (1 - at));
        return y;
      };
      const rope = (a, b) => {
        const stops = [];
        for (let i = 0; i <= 14; i++) stops.push(lerp(a, b, i / 14));
        if (x > a && x < b) { stops.push(x); stops.sort((m, n) => m - n); }
        return path(...stops.map((px) => [px, ropeY(px)]));
      };
      set("done", "d", rope(L, fx));
      set("done", "visibility", d > 0.002 ? "visible" : "hidden");
      set("ahead", "d", rope(fx, E));
      set("ahead", "visibility", d < 0.998 ? "visible" : "hidden");

      /* flags; the far one darkens when he arrives */
      const flag = (px, phase) => {
        const w = reduce ? 0 : Math.sin(t * 4 + phase) * 1.6;
        return `M${f(px)} 57Q${f(px + 7)} ${f(57 + w)} ${f(px + 15)} ${f(61 + w * 1.4)}Q${f(px + 7)} ${f(63 - w * 0.3)} ${f(px)} 65Z`;
      };
      set("flagA", "d", flag(L, 0));
      set("flagB", "d", flag(E, 2));
      set("flagB", "class", d >= 1 ? "fi" : "fs");

      const lean = reduce ? 0 : clamp(speed / 60, -1, 1) * 4 + Math.sin(t * 1.9) * 1.8 * still;
      set("joker", "transform", `translate(${f(x)} ${f(ropeY(x) - 1.4)}) rotate(${f(lean)})`);
      set("spokes", "transform", `rotate(${f((theta * 180) / Math.PI)} 0 -13)`);

      /* legs follow the pedals */
      [["B", theta + Math.PI], ["F", theta]].forEach(([side, a]) => {
        const px = 5.2 * Math.cos(a), py = -13 + 5.2 * Math.sin(a);
        const ax = px - 1.2, ay = py - 3.6;
        set("crank" + side, "d", path([0, -13], [px, py]) + path([px - 3, py], [px + 3, py]));
        const leg = path([0, -34], joint(0, -34, ax, ay, 12, -1), [ax, ay]);
        set("leg" + side, "d", leg);
        if (side === "F") set("cutLeg", "d", leg);
        set("shoe" + side, "transform", `translate(${f(ax)} ${f(ay)})`);
      });

      /* arms and balls (frozen mid-juggle for reduced motion) */
      const n = clamp(Math.round(Number(p.balls) || 3), 3, 5);
      if (!reduce) beats += dt / BEAT[n];
      const j = juggle(reduce ? 100.5 : beats, n);
      [["B", -2, 1], ["F", 3.5, 1]].forEach(([side, sx, bend], h) => {
        const hx = j.hands[h][0], hy = j.hands[h][1] + 3.2;
        const arm = path([sx, -45], joint(sx, -45, hx, hy, 11.5, bend), [hx, hy]);
        set("arm" + side, "d", arm);
        if (side === "F") set("cutArm", "d", arm);
        set("glove" + side, "cx", f(hx));
        set("glove" + side, "cy", f(hy));
      });
      for (let i = 0; i < 5; i++) {
        const b = j.balls[i];
        set("ball" + i, "visibility", b ? "visible" : "hidden");
        if (b) { set("ball" + i, "cx", f(b[0])); set("ball" + i, "cy", f(b[1])); }
      }

      if (target < 0.5) done = false; // a 100 to 99 wobble must not fire it twice
      else if (target >= 1 && d >= 1 && !done && !demo) { done = true; p.onComplete?.(); } // keep last: may unmount us
    }

    function measure() {
      const w = host.clientWidth, h = host.clientHeight;
      if (!w || !h) return; // hidden: ResizeObserver calls again once visible
      const next = Math.max(MIN_VW, (w / h) * VH);
      if (Math.abs(next - vw) > 0.5) { prevX = prevBase = null; }
      vw = next;
      set("svg", "viewBox", `0 0 ${f(vw)} ${VH}`);
      set("right", "transform", `translate(${f(vw - POLE_R)} 0) scale(-1 1)`);
    }

    measure();
    step(0); // correct picture on the very first paint
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const dt = clamp((now - last) / 1000, 0, 0.05); // clamp: no jumps after a hidden tab
      last = now;
      step(dt);
    };
    raf = requestAnimationFrame(frame);
    const observer = window.ResizeObserver ? new ResizeObserver(() => { measure(); step(0); }) : null;
    observer?.observe(host);
    return () => { cancelAnimationFrame(raf); observer?.disconnect(); };
  }, []);

  const known = value !== undefined;
  return (
    <div
      ref={root} className={`cpg ${className}`} data-theme={theme} style={{ height, ...style }}
      role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100}
      aria-valuenow={known ? Math.round(clamp(Number(value) || 0, 0, 100)) : undefined}
    >
      <style>{CSS}</style>
      <svg data-k="svg" viewBox={`0 0 600 ${VH}`} aria-hidden="true" focusable="false">
        <g transform={`translate(${POLE_L} 0)`}><Post /></g>
        <g data-k="right"><Post /></g>
        <path data-k="flagA" className="fs" />
        <path data-k="flagB" className="fs" />
        <path data-k="ahead" className="l ss" strokeWidth="1.8" />
        <path data-k="done" className="l si" strokeWidth="3.2" />

        <g data-k="joker">
          {/* far arm and leg, lighter for depth */}
          <path data-k="armB" className="l ss" strokeWidth="4.2" />
          <circle data-k="gloveB" className="fs" r="2.8" />
          <path data-k="crankB" className="l ss" strokeWidth="2.2" />
          <path data-k="legB" className="l ss" strokeWidth="5" />
          <path data-k="shoeB" className="fs" d={SHOE} />

          {/* unicycle */}
          <circle className="l sm" cx="0" cy="-13" r="11.8" strokeWidth="2.6" />
          <path data-k="spokes" className="l ss" strokeWidth="1" d={SPOKES} />
          <path className="l sm" strokeWidth="2.4" d="M0-13V-32" />
          <path className="l si" strokeWidth="3.4" d="M-7-32.5Q0-29 7.5-32" />
          <circle className="fm" cx="0" cy="-13" r="2.3" />

          {/* body */}
          <path className="fm" d="M-6-32.5C-9.5-40-7-49 1-50C9.5-50.5 10.5-41 7-32.5C3-30.5-2-30.5-6-32.5Z" />
          <circle className="fg" cx="4.6" cy="-40.5" r="1.3" />
          <circle className="fg" cx="4.2" cy="-35.6" r="1.3" />
          <path data-k="crankF" className="l si" strokeWidth="2.4" />
          <path data-k="cutLeg" className="l cut" strokeWidth="6.8" />
          <path data-k="legF" className="l si" strokeWidth="5.2" />
          <path data-k="shoeF" className="ball" d={SHOE} />

          {/* face, looking at the destination */}
          <circle className="fi" cx="-3.6" cy="-60" r="3.6" />
          <circle className="fi" cx="-3.8" cy="-54.6" r="3.1" />
          <circle className="fm" cx="5" cy="-59" r="9.5" />
          <circle className="fi" cx="-1.8" cy="-64" r="3" />
          <circle className="fg" cx="9.6" cy="-57.8" r="2.1" />
          <circle className="fi" cx="10.3" cy="-57.6" r="1.25" />
          <path className="l si" strokeWidth="1.3" d="M7-61.6L12.6-60.4" />
          <path className="l si" strokeWidth="1.1" d="M10-52L13.4-52.3" />
          <circle className="fi" cx="15.4" cy="-55.2" r="3.5" />
          <circle className="fg" cx="14.4" cy="-56.5" r="0.9" />

          {/* ruffled collar */}
          <ellipse className="fs" cx="2.5" cy="-47.8" rx="7" ry="2.4" />
          {RUFF.map(([cx, cy], i) => <circle key={i} className="fs" cx={f(cx)} cy={f(cy)} r="2.5" />)}

          {/* cone cap with curled brim and pom */}
          <path className="fi" d="M-4.5-65.5Q-.6-71-1.2-80.5Q6-72 14.2-65.5Q5-61.5-4.5-65.5Z" />
          <path className="l ss" strokeWidth="1.8" d="M-2-69.6Q4-67 10.4-69.4" />
          <path className="l ss" strokeWidth="1.4" d="M-1.2-74.6Q1.8-73.4 4.8-74.8" />
          <path className="l si" strokeWidth="2.3" d="M-7.4-67.2C-7.4-64.6-4.6-64.4-2.6-65Q5-62 12.6-65C14.6-64.4 17.2-64.8 17.2-67.4" />
          <circle className="fs" cx="-1.3" cy="-81.4" r="2.7" />

          {/* near arm */}
          <path data-k="cutArm" className="l cut" strokeWidth="6" />
          <path data-k="armF" className="l si" strokeWidth="4.4" />
          <circle data-k="gloveF" className="fi" r="3" />
          {[0, 1, 2, 3, 4].map((i) => <circle key={i} data-k={"ball" + i} className="ball" r="3.5" />)}
        </g>
      </svg>
    </div>
  );
}
