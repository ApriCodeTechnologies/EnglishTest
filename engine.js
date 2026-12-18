/* Ladder adaptive engine: 3-parameter logistic IRT, Bayesian (EAP) ability estimate, CEFR band cuts. */
(function (root) {
  const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  const BASE = { A1: -2.5, A2: -1.5, B1: -0.5, B2: 0.5, C1: 1.5, C2: 2.5 }; // item difficulty anchors (logits)
  const OFFS = [-0.4, -0.2, 0, 0.2, 0.4];  // easy-to-hard spread inside a level
  const CUTS = [-2, -1, 0, 1, 2];          // theta cut scores between adjacent levels (midpoints of anchors)
  const A = 1.2, C = 0.25, PRIOR_SD = 1.6; // discrimination, guessing floor (4 options), prior spread
  const MIN_Q = 25, MAX_Q = 40, SD_STOP = 0.38;
  const GRID = []; for (let t = -5; t <= 5.0001; t += 0.05) GRID.push(+t.toFixed(2));

  function prepare(bank) {
    const cnt = {};
    return bank.map((r) => {
      const k = r[1] + r[0], i = cnt[k] = (cnt[k] === undefined ? 0 : cnt[k] + 1);
      return { id: r[0] + r[1] + (i + 1), s: r[0], l: r[1], t: r[2], q: r[3], o: r[4], e: r[5], b: BASE[r[1]] + OFFS[i % 5] };
    });
  }
  const p2 = (t, b) => 1 / (1 + Math.exp(-A * (t - b)));
  const p3 = (t, b) => C + (1 - C) * p2(t, b);

  // resp: [{item, r:'c'|'w'|'k'}]  (k = "I don't know", treated as a wrong answer that is not a guess)
  function posterior(resp) {
    const w = GRID.map((t) => Math.exp(-0.5 * (t / PRIOR_SD) ** 2));
    resp.forEach(({ item, r }) => {
      for (let i = 0; i < GRID.length; i++) {
        const t = GRID[i];
        w[i] *= r === 'c' ? p3(t, item.b) : r === 'w' ? 1 - p3(t, item.b) : 1 - p2(t, item.b);
      }
    });
    let z = 0; w.forEach((x) => (z += x)); const post = w.map((x) => x / z);
    let m = 0; post.forEach((x, i) => (m += x * GRID[i]));
    let v = 0; post.forEach((x, i) => (v += x * (GRID[i] - m) ** 2));
    return { theta: m, sd: Math.sqrt(v), post };
  }
  const levelIndex = (t) => CUTS.filter((c) => t >= c).length;
  function levelMass(post) {
    const mass = [0, 0, 0, 0, 0, 0];
    post.forEach((x, i) => (mass[levelIndex(GRID[i])] += x));
    return mass;
  }
  function info(t, it) {
    const q = p2(t, it.b), p = p3(t, it.b), d = (1 - C) * A * q * (1 - q);
    return (d * d) / (p * (1 - p));
  }
  function select(items, resp, rnd) {
    rnd = rnd || Math.random;
    const used = new Set(resp.map((x) => x.item.id));
    const est = resp.length ? posterior(resp).theta : -1; // open at the A2/B1 border so weaker learners are not discouraged
    const count = {}; items.forEach((it) => (count[it.s] = 0)); resp.forEach((x) => count[x.item.s]++);
    const low = Math.min(...Object.values(count));
    let pool = items.filter((it) => !used.has(it.id) && count[it.s] === low);
    if (!pool.length) pool = items.filter((it) => !used.has(it.id));
    if (!pool.length) return null;
    pool.sort((a, b) => info(est, b) - info(est, a));
    const top = pool.slice(0, 3); // choose among the best three so retakes are not identical
    return top[Math.floor(rnd() * top.length)];
  }
  function shouldStop(resp, cfg) {
    const c = cfg || {}, n = resp.length, mx = c.max || MAX_Q, mn = c.min || MIN_Q, sd = c.sd || SD_STOP;
    if (n >= mx) return true;
    if (n < mn) return false;
    const p = posterior(resp);
    if (p.sd > sd) return false;
    // confirmation: the estimate must have been tested at its own level and the level above (or below, at C2)
    const idx = levelIndex(p.theta), seen = [0, 0, 0, 0, 0, 0];
    resp.forEach((x) => seen[LEVELS.indexOf(x.item.l)]++);
    const need = c.confirm || 2, nb = idx === 5 ? 4 : idx + 1;
    return seen[idx] >= need && seen[nb] >= need;
  }
  function result(resp) {
    const p = posterior(resp), mass = levelMass(p.post);
    const idx = levelIndex(p.theta), top = mass[idx];
    let label = LEVELS[idx], lo = idx, hi = idx;
    if (top < 0.65) { // borderline: report the two most likely neighbouring levels
      const nb = idx === 0 ? 1 : idx === 5 ? 4 : (mass[idx - 1] > mass[idx + 1] ? idx - 1 : idx + 1);
      lo = Math.min(idx, nb); hi = Math.max(idx, nb);
    }
    return { theta: p.theta, sd: p.sd, mass, idx, level: label, prob: top, lo, hi, borderline: top < 0.65, belowA1: p.theta < -3.1 };
  }
  const api = { LEVELS, BASE, CUTS, MIN_Q, MAX_Q, prepare, posterior, levelIndex, levelMass, select, shouldStop, result, p3 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
