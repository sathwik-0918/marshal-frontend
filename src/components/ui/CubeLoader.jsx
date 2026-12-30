import React, { useEffect, useLayoutEffect, useRef } from "react";

/*
  CubeLoader: a little grey 4x4 cube that keeps trying to solve itself and never does.

  <CubeLoader />
  <CubeLoader size={56} theme="dark" />

  size    px number or CSS length. Default grows from 72px (phone) to 132px (big screens).
  theme   "light" (default) | "dark" | "auto" (follows the OS)
  label   read by screen readers only; nothing is written on screen
*/

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const randInt = (n) => Math.floor(Math.random() * n);

/* ───────── cube model: whole numbers only, so it can never drift ─────────
   Cubie centres sit at -3, -1, 1, 3 on each axis and the surface is at ±4.
   A sticker is just its position: the part equal to ±4 says which face it is on. */
const SPOTS = [-3, -1, 1, 3];

function solvedCube() {
  const cube = [];
  for (let axis = 0; axis < 3; axis++)
    for (const side of [-4, 4])
      for (const a of SPOTS)
        for (const b of SPOTS) {
          const p = [0, 0, 0];
          p[axis] = side; p[(axis + 1) % 3] = a; p[(axis + 2) % 3] = b;
          cube.push({ p, shade: axis * 2 + (side > 0 ? 1 : 0) });
        }
  return cube;
}

const layerOf = (v) => (clamp(v, -3, 3) + 3) / 2; // 0..3
const faceOf = (p) => {
  const a = Math.abs(p[0]) === 4 ? 0 : Math.abs(p[1]) === 4 ? 1 : 2;
  return a * 2 + (p[a] > 0 ? 1 : 0);
};

/* a move turns layers lo..hi around one axis by q quarter turns */
function applyMove(cube, { axis, lo, hi, q }) {
  const u = (axis + 1) % 3, v = (axis + 2) % 3;
  for (const { p } of cube) {
    const layer = layerOf(p[axis]);
    if (layer < lo || layer > hi) continue;
    for (let i = (q + 4) % 4; i > 0; i--) { const a = p[u]; p[u] = -p[v]; p[v] = a; }
  }
}
const invert = (m) => ({ axis: m.axis, lo: m.lo, hi: m.hi, q: -m.q });

function isSolved(cube) {
  const seen = [];
  for (const s of cube) {
    const f = faceOf(s.p);
    if (seen[f] === undefined) seen[f] = s.shade;
    else if (seen[f] !== s.shade) return false;
  }
  return true;
}

function randomMove(last) {
  for (;;) {
    const axis = randInt(3);
    const wide = Math.random() < 0.2; // sometimes two layers move together
    const lo = randInt(wide ? 3 : 4), hi = lo + (wide ? 1 : 0);
    if (last && last.axis === axis && lo <= last.hi && hi >= last.lo) continue; // no instant undo
    const r = Math.random();
    return { axis, lo, hi, q: r < 0.1 ? 2 : r < 0.55 ? 1 : -1 };
  }
}

/* Undo the scramble, lose it one or two turns from home, scramble again.
   Every position kept in history was checked to be unsolved, and undoing never
   goes back past the first turn, so a solved cube cannot appear. */
function createSolver() {
  const cube = solvedCube();
  const history = [];
  let solving = false, goal = 8, floor = 1, last = null;

  const fresh = () => {
    for (;;) {
      const m = randomMove(last);
      applyMove(cube, m);
      const solved = isSolved(cube);
      applyMove(cube, invert(m));
      if (!solved) return m;
    }
  };
  while (history.length < goal) { last = fresh(); applyMove(cube, last); history.push(last); }

  return {
    cube,
    history,
    next() { // call only after the previous move has been applied to the cube
      let gaveUp = false;
      if (solving && history.length <= floor) { solving = false; goal = floor + 5 + randInt(4); gaveUp = true; }
      else if (!solving && history.length >= goal) { solving = true; floor = 1 + randInt(2); }
      let move;
      if (solving) move = invert(history.pop());
      else { move = fresh(); history.push(move); }
      last = move;
      return { ...move, solving, gaveUp };
    },
  };
}

/* ───────── drawing ───────── */
const DIST = 30; // camera distance
const LAMP = [-0.45, 0.76, 0.47];
/* shades in face order: left, right, bottom, top, back, front */
const LIGHT = {
  faces: [[130, 136, 147], [198, 203, 211], [71, 76, 85], [242, 244, 247], [101, 107, 117], [164, 170, 180]],
  body: [36, 39, 46], core: [58, 63, 73], hub: [86, 92, 104],
};
const DARK = {
  faces: [[141, 147, 158], [202, 207, 215], [88, 94, 105], [242, 244, 247], [114, 120, 131], [172, 178, 188]],
  body: [48, 52, 61], core: [70, 76, 88], hub: [98, 105, 118],
};
const rgb = (c, k) => `rgb(${c.map((v) => Math.min(255, Math.round(v * k))).join(",")})`;

/* rounded square outline for a sticker, and a circle for the hub */
const STICKER = [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([x, y], i) =>
  [0, 1, 2, 3].map((k) => {
    const a = ((i + k / 3) * Math.PI) / 2;
    return [x * 0.4 + 0.45 * Math.cos(a), y * 0.4 + 0.45 * Math.sin(a)];
  }));
const HUB = Array.from({ length: 20 }, (_, i) => [1.7 * Math.cos((i / 20) * 2 * Math.PI), 1.7 * Math.sin((i / 20) * 2 * Math.PI)]);

/* put 2D points onto the face plane: axis `fa` fixed at w */
const onFace = (fa, w, cg, ch, shape) => shape.map(([x, y]) => {
  const p = [0, 0, 0];
  p[fa] = w; p[(fa + 1) % 3] = cg + x; p[(fa + 2) % 3] = ch + y;
  return p;
});

const turn = (p, axis, angle) => {
  const u = (axis + 1) % 3, v = (axis + 2) % 3, c = Math.cos(angle), s = Math.sin(angle);
  const q = [p[0], p[1], p[2]];
  q[u] = p[u] * c - p[v] * s;
  q[v] = p[u] * s + p[v] * c;
  return q;
};

/* scene: { cube, move, angle, time, shake, pop, px, ink, calm } */
function drawCube(ctx, scene) {
  const { cube, move, angle, time, shake, pop, px, ink, calm } = scene;
  const yaw = time * 0.6 + (calm || shake > 1 ? 0 : Math.sin(shake * 34) * 0.17 * Math.exp(-shake * 6));
  const pitch = 0.5 + 0.17 * Math.sin(time * 0.43);
  const roll = 0.08 * Math.sin(time * 0.71);
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const spin = ([x, y, z]) => {
    const x1 = x * cy + z * sy, z1 = z * cy - x * sy;
    const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
    return [x1 * cr - y2 * sr, x1 * sr + y2 * cr, z2];
  };
  const eye = [-DIST * cp * sy, DIST * sp, DIST * cp * cy]; // camera as seen from the cube

  const unit = px / 15.9;
  const bounce = !calm && pop < 0.16 ? 1 + 0.022 * Math.sin((Math.PI * pop) / 0.16) : 1;
  const lift = calm ? 0 : Math.sin(time * 1.7) * 0.2 * unit;
  const screen = (p) => {
    const [x, y, z] = spin(p), f = (DIST / (DIST - z)) * unit * bounce;
    return [px / 2 + x * f, px / 2 + lift - y * f];
  };

  ctx.clearRect(0, 0, px, px);
  ctx.lineJoin = "round";

  /* While a layer turns, the cube is three flat slabs stacked along the axis.
     Drawing the farthest slab first is always the correct overlap. */
  const axis = move.axis;
  const parts = angle ? [[0, move.lo - 1, 0], [move.lo, move.hi, angle], [move.hi + 1, 3, 0]] : [[0, 3, 0]];
  const slabs = parts
    .filter(([a, b]) => a <= b)
    .map(([a, b, ang]) => {
      const from = 2 * a - 4, to = 2 * b - 2;
      return { a, b, ang, from, to, far: Math.max(from - eye[axis], eye[axis] - to, 0) };
    })
    .sort((m, n) => n.far - m.far);

  for (const { a, b, ang, from, to } of slabs) {
    const lo = [-4, -4, -4], hi = [4, 4, 4];
    lo[axis] = from; hi[axis] = to;
    const rot = ang ? (p) => turn(p, axis, ang) : (p) => p;
    const trace = (pts) => {
      ctx.beginPath();
      pts.forEach((p, i) => {
        const [x, y] = screen(rot(p));
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      });
      ctx.closePath();
    };

    const faces = [];
    for (let fa = 0; fa < 3; fa++) {
      for (const side of [-1, 1]) {
        const g = (fa + 1) % 3, h = (fa + 2) % 3;
        const w = side > 0 ? hi[fa] : lo[fa];
        const normal = [0, 0, 0], centre = [0, 0, 0];
        normal[fa] = side;
        centre[fa] = w; centre[g] = (lo[g] + hi[g]) / 2; centre[h] = (lo[h] + hi[h]) / 2;
        const n = rot(normal), c = rot(centre);
        if (n[0] * (eye[0] - c[0]) + n[1] * (eye[1] - c[1]) + n[2] * (eye[2] - c[2]) <= 0) continue;
        const nw = spin(n);
        const k = 0.78 + 0.28 * Math.max(0, nw[0] * LAMP[0] + nw[1] * LAMP[1] + nw[2] * LAMP[2]);
        const corners = onFace(fa, w, 0, 0, [[lo[g], lo[h]], [hi[g], lo[h]], [hi[g], hi[h]], [lo[g], hi[h]]]);
        faces.push({ fa, g, h, w, k, corners, centre, outside: Math.abs(w) === 4 });
      }
    }

    /* bodies first (the wide round stroke softens the cube's corners)... */
    for (const f of faces) {
      ctx.fillStyle = ctx.strokeStyle = rgb(f.outside ? ink.body : ink.core, f.k);
      ctx.lineWidth = 0.55 * unit;
      trace(f.corners);
      ctx.fill(); ctx.stroke();
    }
    /* ...then what sits on them */
    for (const f of faces) {
      if (!f.outside) { // the inside of a turning layer
        ctx.fillStyle = rgb(ink.hub, f.k);
        trace(onFace(f.fa, f.w, f.centre[f.g], f.centre[f.h], HUB));
        ctx.fill();
        continue;
      }
      for (const s of cube) {
        if (s.p[f.fa] !== f.w) continue;
        const layer = layerOf(s.p[axis]);
        if (layer < a || layer > b) continue;
        ctx.fillStyle = rgb(ink.faces[s.shade], f.k);
        trace(onFace(f.fa, f.w, s.p[f.g], s.p[f.h], STICKER));
        ctx.fill();
      }
      /* soft gloss, always from the upper left */
      const pts = f.corners.map((p) => screen(rot(p))).sort((m, n) => m[0] + m[1] - n[0] - n[1]);
      const gloss = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[3][0], pts[3][1]);
      gloss.addColorStop(0, "rgba(255,255,255,.17)");
      gloss.addColorStop(0.6, "rgba(255,255,255,0)");
      ctx.fillStyle = gloss;
      trace(f.corners);
      ctx.fill();
    }
  }
}

/* turn easing: a tiny wind-up and a tiny overshoot, so each turn "clicks" */
const snap = (x) => {
  const c = 1.2;
  return x < 0.5
    ? (4 * x * x * ((c + 1) * 2 * x - c)) / 2
    : ((2 * x - 2) ** 2 * ((c + 1) * (2 * x - 2) + c) + 2) / 2;
};

/* ───────── React ───────── */
const HIDDEN_TEXT = { position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)", whiteSpace: "nowrap" };
const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export default function CubeLoader({
  size = "clamp(72px, 12vmin, 132px)", theme = "light", label = "Loading", className = "", style,
}) {
  const host = useRef(null);
  const canvas = useRef(null);
  const look = useRef(theme);
  look.current = theme;

  useIsoLayoutEffect(() => {
    const box = host.current, cv = canvas.current, ctx = cv.getContext("2d");
    if (!ctx) return undefined;
    const calmQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const darkQuery = window.matchMedia?.("(prefers-color-scheme: dark)");
    const solver = createSolver();

    let move = solver.next();
    let t = 0, wait = 0.35, time = 0.75, shake = 9, pop = 9;
    let px = 0, ratio = 0, seen = true, raf = 0, last = performance.now();

    function fit() {
      ratio = window.devicePixelRatio || 1;
      px = Math.round(Math.min(box.clientWidth, box.clientHeight) * Math.min(ratio, 3));
      if (px > 0 && cv.width !== px) cv.width = cv.height = px;
    }

    function step(dt) {
      const calm = !!calmQuery?.matches;
      time += dt * (calm ? 0.55 : 1);
      shake += dt; pop += dt;
      if (wait > 0) { wait -= dt; return; }
      const long = (Math.abs(move.q) === 2 ? 1.5 : 1) * (move.solving ? 0.27 : 0.31) * (calm ? 2.2 : 1);
      t += dt / long;
      if (t < 1) return;
      applyMove(solver.cube, move);
      move = solver.next();
      t = 0; pop = 0;
      wait = move.gaveUp ? 0.55 : calm ? 0.5 : 0.05;
      if (move.gaveUp) shake = 0; // "argh, so close"
    }

    function draw() {
      if (px <= 0) return;
      const dark = look.current === "dark" || (look.current === "auto" && !!darkQuery?.matches);
      drawCube(ctx, {
        cube: solver.cube, move, angle: wait > 0 ? 0 : snap(t) * move.q * (Math.PI / 2),
        time, shake, pop, px, ink: dark ? DARK : LIGHT, calm: !!calmQuery?.matches,
      });
    }

    // Small cubes and modest devices draw 30 times a second: it looks the same and costs half.
    const modest = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 2;

    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (calmQuery?.matches) { // "reduce motion": the cube holds still and only fades gently
        cv.style.opacity = String(0.65 + 0.35 * Math.abs(Math.sin(now / 900)));
        last = now;
        return;
      }
      cv.style.opacity = "";
      if ((modest || px < 100) && now - last < 1000 / 31) return;
      const dt = clamp((now - last) / 1000, 0, 0.05); // no jumps after a hidden tab
      last = now;
      if (!seen) return; // scrolled out of view: save battery
      if ((window.devicePixelRatio || 1) !== ratio) fit();
      step(dt);
      draw();
    }

    fit();
    draw(); // visible on the very first paint
    raf = requestAnimationFrame(frame);
    const sizes = window.ResizeObserver ? new ResizeObserver(() => { fit(); draw(); }) : null;
    sizes?.observe(box);
    const views = window.IntersectionObserver ? new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; }) : null;
    views?.observe(box);

    return () => { cancelAnimationFrame(raf); sizes?.disconnect(); views?.disconnect(); };
  }, []);

  return (
    <div
      ref={host} role="status" className={className}
      style={{ position: "relative", display: "inline-block", width: size, height: size, flexShrink: 0, lineHeight: 0, ...style }}
    >
      <canvas ref={canvas} aria-hidden="true" style={{ display: "block", width: "100%", height: "100%", objectFit: "contain" }} />
      <span style={HIDDEN_TEXT}>{label}</span>
    </div>
  );
}
