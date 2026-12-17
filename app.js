(function () {
  const E = window.Engine, LV = window.LEVELS_INFO, L = E.LEVELS;
  const items = E.prepare(window.BANK), byId = Object.fromEntries(items.map((i) => [i.id, i]));
  const SK = { g: 'Grammar', v: 'Vocabulary', r: 'Reading', l: 'Listening' };
  const RATE = { A1: 0.8, A2: 0.85, B1: 0.92, B2: 1, C1: 1.03, C2: 1.08 };
  const canSpeak = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  const FULL = { A1: 'Beginner', A2: 'Elementary', B1: 'Intermediate', B2: 'Upper-intermediate', C1: 'Advanced', C2: 'Proficient' };
  const app = document.getElementById('app');
  const hot = window.claude && window.claude.hot;
  let S = { view: 'home', asked: [], cur: null, sel: null, learn: 'B1', card: 0, flip: false, quit: false, saved: false, plays: 0, noAudio: !canSpeak, mode: 'full' };
  const CFG = { full: { min: 25, max: 40, sd: 0.38 }, sec: { min: 12, max: 20, sd: 0.45 } };
  const cfg = () => (S.mode === 'full' ? CFG.full : CFG.sec);
  const pool = () => items.filter((x) => (S.mode === 'full' ? !(S.noAudio && x.s === 'l') : x.s === S.mode));
  const MODES = { full: 'Full test', g: 'Grammar', v: 'Vocabulary', r: 'Reading', l: 'Listening' };

  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const blank = (s) => esc(s).replace(/___/g, '<span class="blank" aria-label="blank"></span>');
  const shuffle = () => { const a = [0, 1, 2, 3]; for (let i = 3; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const toResp = () => S.asked.map((a) => ({ item: byId[a.id], r: a.pick === 0 ? 'c' : a.pick === -1 ? 'k' : 'w' }));

  function store(get, v) {
    try { if (get) return JSON.parse(localStorage.getItem('ladder_history') || '[]'); localStorage.setItem('ladder_history', JSON.stringify(v)); } catch (e) { return []; }
  }
  const pillOf = (l) => `<span class="pill" data-l="${l}">${l}</span>`;
  function ladder(opts) {
    opts = opts || {};
    return `<div class="ladder${opts.mini ? ' mini' : ''}${opts.on ? ' dim' : ''}" role="img" aria-label="CEFR levels from A1 to C2${opts.label ? ': ' + opts.label : ''}">` +
      L.map((l, i) => `<div class="step${opts.on && opts.on.includes(i) ? ' on' : ''}" data-l="${l}" style="--i:${i}"><b>${l}</b><span>${FULL[l]}</span></div>`).join('') + '</div>';
  }

  function voice() {
    const v = window.speechSynthesis.getVoices().filter((x) => /^en/i.test(x.lang));
    return v.find((x) => /en-GB/i.test(x.lang)) || v.find((x) => /en-US/i.test(x.lang)) || v[0] || null;
  }
  function stopSpeech() { try { window.speechSynthesis.cancel(); } catch (e) {} }
  function play() {
    if (!canSpeak || S.plays >= 2) return;
    const it = byId[S.cur.id]; stopSpeech();
    const u = new SpeechSynthesisUtterance(it.t); const v = voice();
    if (v) u.voice = v; u.lang = v ? v.lang : 'en-GB'; u.rate = RATE[it.l] || 1;
    S.plays++; try { window.speechSynthesis.speak(u); } catch (e) {} render();
  }
  if (canSpeak) { try { window.speechSynthesis.getVoices(); window.speechSynthesis.onvoiceschanged = () => {}; } catch (e) {} }

  /* ---------- views ---------- */
  function home() {
    const h = store(true).slice(-3).reverse();
    return `
    <div class="hero">
      <div>
        <div class="eyebrow">Adaptive placement test · CEFR A1 to C2</div>
        <h1>Find your real English level.</h1>
        <p class="lead">Answer grammar, vocabulary, reading and listening questions that adjust to you. Each answer changes the next question, so the test quickly finds the level where you start to struggle.</p>
        <div class="cta"><button class="btn" data-start="full">Start the full test</button><button class="btn ghost" data-go="learn">Browse study guides</button></div>
        <p class="meta">Full test: 25 to 40 questions, about 20 minutes · no sign-up</p>
        ${h.length ? `<div class="hist" aria-label="Previous results">${h.map((x) => `<div>${pillOf(x.level)}<span>${esc(x.label)}</span><small>${new Date(x.t).toLocaleDateString()}</small></div>`).join('')}</div>` : ''}
      </div>
      ${ladder({})}
    </div>
    <section class="block" style="margin-top:48px"><h2>Choose your test</h2>
      <div class="cols3" style="grid-template-columns:repeat(auto-fit,minmax(210px,1fr))">
        <div class="card"><h3>Full test</h3><p>All four skills mixed. 25 to 40 questions. The most accurate overall level.</p><div class="row" style="margin-top:14px"><button class="btn small" data-start="full">Start full test</button></div></div>
        ${[['g', 'Grammar', 'Tenses, structures and sentence patterns.'], ['v', 'Vocabulary', 'Word meaning, collocations and phrasal verbs.'], ['r', 'Reading', 'Short texts, notices and articles.'], ['l', 'Listening', 'Short spoken passages. Needs sound.']].map((x) => `<div class="card"><h3>${x[1]} only</h3><p>${x[2]} About 20 questions.</p><div class="row" style="margin-top:14px"><button class="btn small ghost" data-start="${x[0]}" ${x[0] === 'l' && !canSpeak ? 'disabled' : ''}>${x[0] === 'l' && !canSpeak ? 'Not supported here' : 'Start ' + x[1].toLowerCase()}</button></div></div>`).join('')}
      </div>
      <p style="color:var(--muted);font-size:15px;margin-top:12px">A single-skill test is shorter, so its result is less precise than the full test.</p></section>
    <section class="block"><h2>How the test works</h2>
      <div class="cols3">
        <div class="card"><h3>Built on the CEFR</h3><p>The Common European Framework of Reference is the standard behind Cambridge exams, IELTS band comparisons and most language courses. Every question here is written for one CEFR level, from A1 to C2.</p></div>
        <div class="card"><h3>It adapts as you go</h3><p>A correct answer brings a harder question, a wrong one an easier question. Scoring uses item response theory, the method used in large adaptive tests, so a lucky guess cannot lift your result for long.</p></div>
        <div class="card"><h3>Four skills, balanced</h3><p>Grammar, vocabulary, reading and listening are mixed evenly. Listening plays through your device's speech voice, so use headphones or speakers. You get an overall level, an estimate for each skill and an explanation for every answer.</p></div>
      </div>
    </section>
    <section class="block"><div class="note"><b>What this test can and cannot do.</b> It measures grammar, vocabulary, reading and listening. It does not test speaking or writing, and the result is an estimate: it is usually within one level and is flagged as borderline when you sit between two. For a certificate that schools or employers accept, take an official exam such as Cambridge, IELTS or TOEFL. Take the test alone, with no dictionary or translator, and choose "I don't know" instead of guessing.</div></section>`;
  }

  function testView() {
    const it = byId[S.cur.id], n = S.asked.length + 1;
    const mx = cfg().max, pct = Math.min(100, Math.round(((n - 1) / mx) * 100));
    return `<div class="test">
      <div class="tbar"><span class="num">${MODES[S.mode]} · Question ${n} of up to ${mx}</span><div class="prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>
        ${S.quit ? `<span class="confirm">Leave the test? <button class="btn small ghost" data-act="quit-yes">Leave</button><button class="btn small ghost" data-act="quit-no">Stay</button></span>` : `<button class="quit" data-act="quit">Quit</button>`}</div>
      <div class="tag">${SK[it.s]} · ${it.s === 'l' ? 'Listen, then answer' : it.s === 'r' ? 'Read, then answer' : it.s === 'g' ? 'Choose the correct word or phrase' : 'Choose the best word or answer'}</div>
      ${it.s === 'r' ? `<div class="passage">${esc(it.t)}</div>` : ''}
      ${it.s === 'l' ? `<div class="passage player"><button class="btn small" data-act="play" ${S.plays >= 2 ? 'disabled' : ''}>${S.plays === 0 ? 'Play audio' : S.plays === 1 ? 'Play once more' : 'No plays left'}</button><span>You can listen twice. ${2 - S.plays} left.</span><button class="quit" data-act="noaudio">I can't hear audio</button></div>` : ''}
      <div class="question">${blank(it.q)}</div>
      <div class="opts" role="group" aria-label="Answers">
        ${S.cur.order.map((oi, k) => `<button class="opt" data-pick="${oi}" aria-pressed="${S.sel === oi}"><kbd>${k + 1}</kbd><span>${esc(it.o[oi])}</span></button>`).join('')}
        <button class="opt idk" data-pick="-1" aria-pressed="${S.sel === -1}"><kbd>?</kbd><span>I don't know</span></button>
      </div>
      <div class="tfoot"><span class="meta" style="color:var(--muted);font-size:14px">No going back. Keys 1 to 4 choose, Enter confirms.</span><button class="btn" data-act="next" ${S.sel === null ? 'disabled' : ''}>Next</button></div>
    </div>`;
  }

  function skillEst(skill, resp) {
    const sub = resp.filter((x) => x.item.s === skill);
    const ok = sub.filter((x) => x.r === 'c').length;
    const lvl = sub.length >= 6 ? L[E.levelIndex(E.posterior(sub).theta)] : null;
    return { n: sub.length, ok, lvl };
  }
  function resultView() {
    const resp = toResp(), R = E.result(resp), cur = LV[R.level], full = S.mode === 'full';
    const nOk = resp.filter((x) => x.r === 'c').length, nSkip = resp.filter((x) => x.r === 'k').length, nBad = resp.length - nOk - nSkip;
    const range = R.borderline ? `${L[R.lo]}–${L[R.hi]}` : R.level;
    const head = R.belowA1 ? 'Below A1' : R.level;
    const next = L[Math.min(5, R.idx + 1)];
    return `
    <div class="res-top">
      <div class="bigl" style="color:var(--${R.level.toLowerCase()})" aria-label="Your level">${R.belowA1 ? 'A1' : R.borderline ? `${L[R.lo]}<span style="opacity:.4">/</span>${L[R.hi]}`.replace(/<span.*?<\/span>/, '/') : R.level}</div>
      <div>
        <div class="eyebrow">Your estimated ${full ? 'CEFR level' : MODES[S.mode].toLowerCase() + ' level (CEFR)'}</div>
        <h1>${R.borderline ? `You are at the edge of ${L[R.lo]} and ${L[R.hi]}` : `${esc(FULL[R.level])}${R.belowA1 ? ', early stage' : ''}`}</h1>
        <p style="color:var(--muted)">${R.borderline
          ? `Your answers fit both levels almost equally (most likely ${R.level}, ${Math.round(R.prob * 100)}% sure). Treat ${range} as your range, and retake in a few weeks to see which side you settle on.`
          : `We are ${Math.round(R.prob * 100)}% sure this is your level, based on ${resp.length} answers. ${R.belowA1 ? 'Start with the A1 guide below and build from the basics.' : ''}`}</p>
      </div>
    </div>
    <div class="skills" style="margin-bottom:8px"><div class="card"><div class="eyebrow">Questions answered</div><div class="big">${resp.length}</div><p>${full ? 'Full test' : MODES[S.mode] + ' test'}</p></div><div class="card"><div class="eyebrow">Correct</div><div class="big" style="color:var(--good)">${nOk}</div><p>${Math.round((nOk / resp.length) * 100)}% of answered</p></div><div class="card"><div class="eyebrow">Incorrect</div><div class="big" style="color:var(--bad)">${nBad}</div><p>Wrong answers</p></div><div class="card"><div class="eyebrow">Skipped</div><div class="big">${nSkip}</div><p>"I don't know"</p></div></div>
    ${ladder({ on: R.borderline ? [R.lo, R.hi] : [R.idx], label: 'your level highlighted' })}
    <section class="block" style="margin-top:36px"><h2>How sure is the result</h2>
      <div class="card"><div class="dist">${L.map((l, i) => `<div><span>${l}</span><span class="bar"><i style="width:${Math.round(R.mass[i] * 100)}%;background:var(--${l.toLowerCase()})"></i></span><span>${Math.round(R.mass[i] * 100)}%</span></div>`).join('')}</div>
      <p style="margin-top:12px;font-size:15px">Each bar is the chance that your true level is that band, given your answers. A tall single bar means a clear result.</p></div></section>
    <section class="block"><h2>${full ? 'By skill' : MODES[S.mode]}</h2>${full ? '' : '<p style="color:var(--muted);margin-bottom:14px">This is a single-skill result from a shorter test. Take the full test for your overall level.</p>'}${!full || resp.some((x) => x.item.s === 'l') ? '' : '<p style="color:var(--muted);margin-bottom:14px">Listening was not included in this result because audio was not available.</p>'}<div class="skills">${(full ? ['g', 'v', 'r', 'l'] : [S.mode]).filter((s) => s !== 'l' || resp.some((x) => x.item.s === 'l')).map((s) => { const e = skillEst(s, resp); return `<div class="card"><div class="eyebrow">${SK[s]}</div><div class="big">${e.lvl || 'n/a'}</div><p>${e.ok} of ${e.n} correct. ${e.lvl ? 'Indicative only: it uses about ' + e.n + ' questions.' : 'Too few questions to estimate.'}</p></div>`; }).join('')}</div></section>
    <section class="block"><h2>What this level means</h2><div class="lgrid">
      <div class="card"><h3>You can usually</h3><ul>${cur.can.map((c) => `<li>${c}</li>`).join('')}</ul></div>
      <div class="card"><h3>To reach ${next}</h3><p>${R.idx === 5 ? 'You are at the top of the scale. Keep your edge with long-form reading and writing.' : LV[next].tip}</p><div class="row" style="margin-top:14px"><button class="btn small" data-learn="${R.idx === 5 ? 'C2' : next}">Open the ${R.idx === 5 ? 'C2' : next} guide</button></div></div>
    </div></section>
    <section class="block"><h2>Review your answers</h2><p style="color:var(--muted)">${resp.filter((x) => x.r === 'c').length} of ${resp.length} correct. Open a question to see the explanation.</p>
      <div class="rev">${S.asked.map((a, i) => { const it = byId[a.id], ok = a.pick === 0; return `<details class="q ${ok ? 'ok' : ''}"><summary><span style="font:600 13px var(--mono);color:var(--muted)">${i + 1}</span><span>${blank(it.q)} ${pillOf(it.l)}</span></summary><div class="in">${it.t ? `<span>“${esc(it.t)}”</span>` : ''}<span>Your answer: <b>${a.pick === -1 ? 'I don\'t know' : esc(it.o[a.pick])}</b></span>${ok ? '' : `<span>Correct answer: <b>${esc(it.o[0])}</b></span>`}<span>${esc(it.e)}</span></div></details>`; }).join('')}</div></section>
    <div class="row"><button class="btn" data-act="start">Retake this test</button><button class="btn ghost" data-go="home">Try another test</button><button class="btn ghost" data-go="learn">Study guides</button></div>
    <section class="block"><div class="note"><b>About this result.</b> Questions are tied to CEFR levels and scored with a 3-parameter logistic model that allows for guessing. The result covers grammar, vocabulary, reading and listening, so it is an estimate rather than a full assessment. Speaking and writing can differ from this level. For official proof of your level, take a certified exam.</div></section>`;
  }

  function learnView() {
    const l = S.learn, d = LV[l], w = d.words[S.card % d.words.length];
    return `<div class="eyebrow">Study guides</div><h1 style="font-size:clamp(32px,5vw,48px);font-weight:800;margin-top:8px">Learn by level</h1>
    <p style="color:var(--muted);margin-top:10px;max-width:38em">Pick the level from your test result, or one above it. Each guide lists what to be able to do, the grammar to master, topics to read about and key words to review.</p>
    <div class="tabs" role="tablist">${L.map((x) => `<button role="tab" data-learn="${x}" aria-selected="${x === l}">${x}</button>`).join('')}</div>
    <h2 style="font-size:30px;margin-bottom:18px">${l} ${esc(d.name)}</h2>
    <div class="lgrid">
      <div class="card"><h3>You can</h3><ul>${d.can.map((c) => `<li>${c}</li>`).join('')}</ul></div>
      <div class="card"><h3>Grammar checklist</h3><ul>${d.grammar.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></div>
      <div class="card"><h3>Topics to cover</h3><ul>${d.topics.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></div>
      <div class="card"><h3>Study tip</h3><p>${esc(d.tip)}</p></div>
      <div class="card flash"><h3>Key words · ${S.card % d.words.length + 1} of ${d.words.length}</h3>
        <button class="fc" data-act="flip" aria-live="polite">${S.flip ? `<div><div class="d">${esc(w[1])}</div><small>Press to hide</small></div>` : `<div><div class="w">${esc(w[0])}</div><small>Press to see the meaning</small></div>`}</button>
        <div class="steps-in"><button class="btn small ghost" data-act="prevc">Previous</button><button class="btn small" data-act="nextc">Next word</button></div></div>
    </div>
    <div class="row"><button class="btn" data-start="full">Check my level</button></div>`;
  }

  /* ---------- flow ---------- */
  function nextQuestion() {
    const resp = toResp();
    if (resp.length && E.shouldStop(resp, cfg())) return finish();
    const it = E.select(pool(), resp);
    if (!it) return finish();
    stopSpeech(); S.plays = 0; S.cur = { id: it.id, order: shuffle() }; S.sel = null; S.quit = false; render();
  }
  function finish() {
    const R = E.result(toResp());
    if (!S.saved) {
      S.saved = true;
      const h = store(true); h.push({ t: Date.now(), level: R.borderline ? L[R.lo] : R.level, label: (S.mode === 'full' ? '' : MODES[S.mode] + ': ') + (R.borderline ? `${L[R.lo]} to ${L[R.hi]}, borderline` : FULL[R.level]) + ` · ${S.asked.length} questions`, n: S.asked.length }); store(false, h.slice(-20));
    }
    go('result');
  }
  function start() { S = Object.assign(S, { asked: [], cur: null, sel: null, quit: false, saved: false }); S.view = 'test'; history.replaceState(null, '', '#test'); nextQuestion(); window.scrollTo(0, 0); }
  function go(v) { S.view = v; if (location.hash !== '#' + v) history.replaceState(null, '', '#' + v); render(); window.scrollTo(0, 0); }

  function render() {
    if (S.view === 'test' && !S.cur) S.view = 'home';
    if (S.view === 'result' && !S.asked.length) S.view = 'home';
    app.innerHTML = S.view === 'test' ? testView() : S.view === 'result' ? resultView() : S.view === 'learn' ? learnView() : home();
    document.querySelectorAll('nav button').forEach((b) => b.setAttribute('aria-current', (b.dataset.go === 'learn') === (S.view === 'learn') ? 'page' : 'false'));
    document.querySelectorAll('nav button[aria-current="false"]').forEach((b) => b.removeAttribute('aria-current'));
    if (hot && hot.snapshot) hot.snapshot(() => JSON.parse(JSON.stringify(S)));
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.id === 'brand') return go('home');
    if (t.dataset.go) return go(t.dataset.go);
    if (t.dataset.learn) { S.learn = t.dataset.learn; S.card = 0; S.flip = false; return go('learn'); }
    if (t.dataset.start) { S.mode = t.dataset.start; return start(); }
    if (t.dataset.pick !== undefined && S.view === 'test') { S.sel = +t.dataset.pick; return render(); }
    const a = t.dataset.act; if (!a) return;
    if (a === 'start') start();
    else if (a === 'next' && S.sel !== null) { S.asked.push({ id: S.cur.id, order: S.cur.order, pick: S.sel }); nextQuestion(); window.scrollTo(0, 0); }
    else if (a === 'play') play();
    else if (a === 'noaudio') { stopSpeech(); if (S.mode === 'l') { S = Object.assign(S, { asked: [], cur: null, sel: null }); go('home'); } else { S.noAudio = true; nextQuestion(); } }
    else if (a === 'quit') { S.quit = true; render(); }
    else if (a === 'quit-no') { S.quit = false; render(); }
    else if (a === 'quit-yes') { stopSpeech(); S = Object.assign(S, { asked: [], cur: null, sel: null, quit: false }); go('home'); }
    else if (a === 'flip') { S.flip = !S.flip; render(); }
    else if (a === 'nextc') { S.card++; S.flip = false; render(); }
    else if (a === 'prevc') { S.card = (S.card + LV[S.learn].words.length - 1) % LV[S.learn].words.length; S.flip = false; render(); }
  });
  document.addEventListener('keydown', (e) => {
    if (S.view !== 'test' || e.metaKey || e.ctrlKey) return;
    if (/^[1-4]$/.test(e.key)) { S.sel = S.cur.order[+e.key - 1]; render(); }
    else if (e.key === 'Enter' && S.sel !== null && !(document.activeElement && document.activeElement.tagName === 'BUTTON')) document.querySelector('[data-act="next"]').click();
  });
  window.addEventListener('hashchange', () => { const v = location.hash.slice(1); if (['home', 'learn', 'result'].includes(v) && v !== S.view) go(v); });

  function boot(d) {
    if (d && d.view) S = Object.assign(S, d);
    else { const v = location.hash.slice(1); if (v === 'learn') S.view = 'learn'; }
    render();
  }
  if (hot && hot.ready) hot.ready(boot); else boot({});
})();
