/*
 * KINETIC Simulations — DISPLAY LAYER ONLY.
 * All physics is computed in Python (assets/py/kinetic_physics.py), run in-browser via Pyodide.
 * This file owns sliders, buttons, text updates, and canvas drawing.
 *
 * Card layout (top → bottom):
 *   heading + chapter
 *   formula box (always visible above simulation)
 *   controls (sliders below formula)
 *   canvas (below controls)
 *   live readout + message
 *   toolbar (Play / Pause / Reset)
 *   small note label
 */
;(function () {
  'use strict';

  var PYODIDE_URL = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';
  var PYODIDE_BASE = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
  var COL = { black:'#0A0A0A', white:'#FFFFFF', yellow:'#FFD400', grey:'#666666' };

  /* Configuration for each simulation card */
  var SIMS = [
    { id:'sim-1', kind:'work', title:'Work — কাজ',
      chapter:'Work, Energy & Power | কাজ, শক্তি ও ক্ষমতা',
      formula:'W = F × S × cosθ',
      defaults:{F:50, S:10, theta:30},
      ranges:[
        {key:'F',   min:0, max:100, step:1, unit:'N',    label:'F = Force'},
        {key:'S',   min:0, max:20,  step:0.5,unit:'m',   label:'S = Distance'},
        {key:'theta',min:0,max:90,  step:1, unit:'°',     label:'θ = Angle'}
      ]},
    { id:'sim-2', kind:'incline', title:'Inclined Plane — নততল',
      chapter:'Motion & Force',
      formula:'a = g(sinθ − μcosθ), g = 9.8 m/s²',
      defaults:{theta:30, m:5, mu:0.2},
      ranges:[
        {key:'theta', min:10, max:60,  step:1, unit:'°',       label:'θ = Angle'},
        {key:'m',     min:1,  max:10,  step:0.5,unit:'kg',     label:'m = Mass'},
        {key:'mu',    min:0,  max:0.5, step:0.01,unit:'',      label:'μ = Friction'}
      ]},
    { id:'sim-3', kind:'projectile', title:'Projectile — প্রাস',
      chapter:'Motion',
      formula:'R = v² × sin2θ / g, g = 9.8 m/s²',
      defaults:{v:20, theta:45},
      ranges:[
        {key:'v',     min:5,  max:30, step:1, unit:'m/s', label:'v = Initial Velocity'},
        {key:'theta', min:15, max:75, step:1, unit:'°',   label:'θ = Angle'}
      ]}
  ];

  var DPR = typeof devicePixelRatio !== 'undefined' ? devicePixelRatio : 1;
  var pyPromise = null;
  var engine = null;

  function loadEngine() {
    if (!pyPromise) {
      pyPromise = new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        s.src = PYODIDE_URL;
        s.onload = function () {
          loadPyodide({indexURL: PYODIDE_BASE}).then(function (py) {
            return fetch('assets/py/kinetic_physics.py')
              .then(function (r) { if (!r.ok) throw new Error('status ' + r.status); return r.text(); })
              .then(function (src) {
                py.FS.writeFile('kinetic_physics.py', src);
                return py.runPythonAsync("import sys\nsys.path.insert(0, '.')\nimport kinetic_physics");
              })
              .then(function () { resolve(py.pyimport('kinetic_physics')); });
          }).catch(reject);
        };
        s.onerror = function () { reject(new Error('Could not load Pyodide CDN')); };
        document.head.appendChild(s);
      });
    }
    return pyPromise.then(function (mod) { engine = mod; return mod; });
  }

  /* Fit canvas to CSS size and return ctx + w + h */
  function fit(canvas) {
    var dpr = DPR;
    var w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width  !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width  = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return {ctx: ctx, w: w, h: h};
  }

  /* ---- Drawing helpers -------------------------------------------------- */
  function drawGround(ctx, w, y) {
    ctx.strokeStyle = COL.grey; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
  function arrow(ctx, x, y, len) {
    if (len < 2) return;
    var sign = len > 0 ? 1 : -1;
    var ex = x + len;
    ctx.strokeStyle = COL.white; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, y); ctx.stroke();
    ctx.fillStyle = COL.white;
    ctx.beginPath(); ctx.moveTo(ex, y); ctx.lineTo(ex - 8*sign, y - 6); ctx.lineTo(ex - 8*sign, y + 6);
    ctx.closePath(); ctx.fill();
  }

  /* ---- Draw Work -------------------------------------------------------- */
  function drawWork(ctx, w, h, params, info) {
    var ground = h * 0.78, x0 = w * 0.06;
    var scale = Math.min((w * 0.88) / 20, (h * 0.55) / 1);   // fits 0-20m
    var bs = Math.max(w * 0.065, 20);                          // block size

    drawGround(ctx, w, ground);

    /* distance marks */
    ctx.fillStyle = COL.grey; ctx.font = '11px system-ui, sans-serif';
    for (var m = 0; m <= 20; m += 5) {
      var X = x0 + m * scale;
      if (X > w + 5) break;
      ctx.fillText(m + 'm', X - 8, ground + 16);
      ctx.fillRect(X - 0.5, ground - 4, 1, 4);
    }

    /* target position (dashed) */
    var xs = x0 + params.S * scale;
    ctx.setLineDash([5, 4]); ctx.strokeStyle = COL.yellow; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(xs, ground - bs * 2.5); ctx.lineTo(xs, ground); ctx.stroke();
    ctx.setLineDash([]);

    /* block at current x */
    var bx = x0 + (info.x || 0) * scale;
    bx = Math.min(bx + bs, xs + 2);                          // never goes past target edge
    ctx.fillStyle = COL.yellow;
    ctx.fillRect(bx, ground - bs, bs, bs);

    /* force arrow on top of block */
    var fhMag = info.Fh || 0;
    arrow(ctx, bx + bs/2, ground - bs - 10, fhMag * 0.12);

    /* status message */
    if (info.msg) {
      ctx.fillStyle = COL.yellow; ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText(info.msg, 10, 22);
    }
  }

  /* ---- Draw Inclined Plane ------------------------------------------------ */
  function drawIncline(ctx, w, h, params, info) {
    var th = params.theta * Math.PI / 180;
    var rampLen = 10;                                        // metres along slope
    var scaleX = (w * 0.78) / rampLen;
    var scaleY = (h * 0.58) / Math.max(Math.sin(th), 0.05);
    var scale = Math.min(scaleX, scaleY);
    var gx = w * 0.06, gy = h * 0.86;

    var topX = gx, topY = gy - rampLen * Math.sin(th) * scale;
    var botX = gx + rampLen * Math.cos(th) * scale, botY = gy;

    /* wedge fill */
    ctx.fillStyle = '#1A1A1A';
    ctx.beginPath(); ctx.moveTo(topX, topY); ctx.lineTo(botX, botY); ctx.lineTo(topX, gy); ctx.closePath(); ctx.fill();

    /* ground line */
    drawGround(ctx, w, gy);

    /* ramp surface */
    ctx.strokeStyle = COL.yellow; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(topX, topY); ctx.lineTo(botX, botY); ctx.stroke();

    /* angle arc */
    ctx.strokeStyle = COL.grey; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(topX, topY, 30, 0, th); ctx.stroke();

    /* block */
    var bs = Math.max(scale * 0.7, 14);
    var ss = info.s || 0;
    var px = topX + ss * scale * Math.cos(th);
    var pyPos = topY + ss * scale * Math.sin(th);
    var cx = px + Math.sin(th) * bs / 2;
    var cy = pyPos - Math.cos(th) * bs / 2;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(th);
    ctx.fillStyle = COL.yellow; ctx.fillRect(-bs / 2, -bs / 2, bs, bs);
    ctx.restore();

    if (info.msg) {
      ctx.fillStyle = COL.yellow; ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText(info.msg, 10, 22);
    }
  }

  /* ---- Draw Projectile --------------------------------------------------- */
  function drawProj(ctx, w, h, run) {
    var info = run.info;
    var R = Math.max(info.R, 0.5), H = Math.max(info.H, 0.5);
    var ground = h * 0.86, x0 = w * 0.07;
    var sx = (w * 0.86) / R;
    var sy = (h * 0.68) / H;
    var sc = Math.min(sx, sy);                               // scale to fit

    drawGround(ctx, w, ground);

    /* range marker */
    ctx.fillStyle = COL.grey; ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('R', x0 + R * sc - 5, ground + 16);
    ctx.fillRect(x0 + R * sc - 1, ground - 10, 2, 10);

    /* trail */
    if (run.trail.length > 1) {
      ctx.strokeStyle = COL.yellow; ctx.lineWidth = 2; ctx.beginPath();
      run.trail.forEach(function (pt, i) {
        var X = x0 + pt[0] * sc, Y = ground - pt[1] * sc;
        i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
      });
      ctx.stroke();
    }

    /* ball */
    ctx.fillStyle = COL.yellow;
    var bx = x0 + (info.x || 0) * sc, by = ground - (info.y || 0) * sc;
    ctx.beginPath(); ctx.arc(bx, by, Math.max(w * 0.014, 6), 0, Math.PI * 2); ctx.fill();
  }

  /* ---- Mount one simulation card ------------------------------------------ */
  function mount(cfg) {
    var root = document.getElementById(cfg.id);
    if (!root) return;
    root.innerHTML = '';
    root.className = 'sim-slot';

    var params = {};
    cfg.ranges.forEach(function (r) { params[r.key] = cfg.defaults[r.key]; });

    var st = null;                       /* Python side state */
    var running = false;
    var trail = [];                      /* projectile trail points */
    var lastFrameTime = performance.now();

    /* --- Heading --- */
    var h3 = document.createElement('h3');
    h3.id = cfg.id + '-title';
    h3.textContent = cfg.title;
    root.appendChild(h3);
    root.setAttribute('aria-labelledby', h3.id);

    /* --- Chapter label --- */
    var chap = document.createElement('p');
    chap.className = 'sim-chapter';
    chap.textContent = cfg.chapter;
    root.appendChild(chap);

    /* --- Formula box (above simulation) --- */
    var frmBox = document.createElement('div');
    frmBox.className = 'sim-formula';
    var fmMain = document.createElement('div');
    fmMain.className = 'sim-formula-main';
    fmMain.textContent = cfg.formula;
    frmBox.appendChild(fmMain);
    var givenEl = document.createElement('p'); givenEl.className = 'sim-line';
    var calcEl  = document.createElement('p'); calcEl.className  = 'sim-line';
    var ansEl   = document.createElement('p'); ansEl.className   = 'sim-line sim-answer';
    frmBox.appendChild(givenEl);
    frmBox.appendChild(calcEl);
    if (cfg.kind === 'work') frmBox.appendChild(ansEl);
    root.appendChild(frmBox);

    /* --- Controls (below formula) --- */
    var ctrls = document.createElement('div');
    ctrls.className = 'sim-controls';
    var inputs = [];
    cfg.ranges.forEach(function (r) {
      var lbl = document.createElement('label');
      lbl.className = 'sim-control';
      var sp = document.createElement('span');
      var inp = document.createElement('input');
      inp.type = 'range';
      inp.min = String(r.min); inp.max = String(r.max); inp.step = String(r.step);
      inp.value = String(params[r.key]);
      inp.disabled = true;
      inp.setAttribute('aria-label', r.label);
      var showVal = function () {
        sp.textContent = r.label + ': ' + params[r.key] + (r.unit ? ' ' + r.unit : '');
      };
      showVal();
      inp.addEventListener('input', function () {
        params[r.key] = parseFloat(inp.value);
        showVal();
        resetState();
      });
      lbl.appendChild(sp);
      lbl.appendChild(inp);
      ctrls.appendChild(lbl);
      inputs.push(inp);
    });
    root.appendChild(ctrls);

    /* --- Canvas (below controls) --- */
    var canvas = document.createElement('canvas');
    canvas.className = 'sim-canvas-wrap';
    canvas.style.width = '100%';
    canvas.style.height = '260px';
    canvas.style.display = 'block';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', cfg.title + ' demonstration');
    root.appendChild(canvas);

    /* --- Live readout --- */
    var liveEl = document.createElement('p');
    liveEl.className = 'sim-live';
    liveEl.setAttribute('aria-live', 'polite');
    var msgEl = document.createElement('p');
    msgEl.className = 'sim-msg';
    root.appendChild(liveEl);
    root.appendChild(msgEl);

    /* --- Toolbar (Play / Pause / Reset) --- */
    var tb = document.createElement('div');
    tb.className = 'sim-toolbar';
    var playBtn = document.createElement('button');
    playBtn.className = 'sim-btn';
    playBtn.type = 'button';
    playBtn.disabled = true;
    playBtn.textContent = 'Play';
    var resetBtn = document.createElement('button');
    resetBtn.className = 'sim-btn';
    resetBtn.type = 'button';
    resetBtn.disabled = true;
    resetBtn.textContent = 'Reset';
    tb.appendChild(playBtn);
    tb.appendChild(resetBtn);
    root.appendChild(tb);

    /* --- Note --- */
    var note = document.createElement('p');
    note.className = 'sim-note';
    note.textContent = 'Concept Preview — Final book version will be full chapter-wise';
    root.appendChild(note);

    /* ---- State management ---- */
    function initState() {
      if (cfg.kind === 'work')     return { x: 0, done: false };
      if (cfg.kind === 'incline')  return { s: 0, v: 0, done: false };
      if (cfg.kind === 'projectile') return { t: 0, done: false };
    }

    function resetState() {
      st = initState();
      trail = [];
      running = false;
      updateUI();
    }

    /* One physics step called from Python */
    function tickPython() {
      var pj = JSON.stringify(params);
      if (!st) st = initState();
      if (cfg.kind === 'work') {
        st.done = false;
        var res = engine.simulate_work({ state: st, F: params.F, S: params.S, theta: params.theta });
        Object.assign(st, res);
      } else if (cfg.kind === 'incline') {
        var res = engine.simulate_incline({ state: st, theta: params.theta, mu: params.mu });
        Object.assign(st, res);
      } else if (cfg.kind === 'projectile') {
        var res = engine.simulate_projectile({ t: st.t || 0, v: params.v, theta: params.theta });
        st = { t: res.t, x: res.x, y: res.y, done: res.done };
        trail.push([res.x, res.y]);
      }
    }

    function updateUI() {
      if (!st || !engine) return;
      var s = st, p = params;
      if (cfg.kind === 'work') {
        var W = p.F * p.S * Math.cos(p.theta * Math.PI / 180);
        givenEl.textContent = 'Given: F=' + p.F + ' N · S=' + p.S + ' m · θ=' + p.theta + '°';
        calcEl.textContent = 'W = ' + p.F + '×' + p.S + '×cos' + p.theta + '°';
        ansEl.textContent = 'Answer: ' + Math.abs(W).toFixed(0) + ' J';
        liveEl.textContent = 'Block moved ' + Math.min(s.x || 0, p.S).toFixed(2) + ' of ' + p.S + ' m';
        msgEl.textContent = '';
      } else if (cfg.kind === 'incline') {
        var a = 9.8 * (Math.sin(p.theta * Math.PI / 180) - p.mu * Math.cos(p.theta * Math.PI / 180));
        givenEl.textContent = 'Given: θ=' + p.theta + '° · m=' + p.m + ' kg · μ=' + p.mu;
        calcEl.textContent = 'a = ' + a.toFixed(2) + ' m/s²';
        liveEl.textContent = 'v = ' + (s.v || 0).toFixed(2) + ' m/s';
        msgEl.textContent = a <= 1e-6 ? 'Friction বেসি, block নড়ে না' : '';
      } else {
        var R = p.v * p.v * Math.sin(2 * p.theta * Math.PI / 180) / 9.8;
        var Hmax = Math.pow(p.v * Math.sin(p.theta * Math.PI / 180), 2) / (2 * 9.8);
        givenEl.textContent = 'Given: v=' + p.v + ' m/s · θ=' + p.theta + '°';
        calcEl.textContent = 'Range R = ' + R.toFixed(2) + ' m · Max Height = ' + Hmax.toFixed(2) + ' m';
        liveEl.textContent = 'x=' + (s.x || 0).toFixed(1) + 'm · y=' + (s.y || 0).toFixed(1) + 'm';
        msgEl.textContent = '';
      }
      playBtn.textContent = running ? 'Pause' : 'Play';
    }

    function render() {
      if (!canvas.offsetParent) return;                   // hidden — skip
      var c = fit(canvas);
      if (cfg.kind === 'work')      drawWork(c.ctx, c.w, c.h, params, st);
      else if (cfg.kind === 'incline') drawIncline(c.ctx, c.w, c.h, params, st);
      else                           drawProj(c.ctx, c.w, c.h, {info: st, trail: trail});
    }

    playBtn.addEventListener('click', function () {
      if (!engine) return;
      if (st && st.done) resetState();
      running = !running;
      updateUI();
    });
    resetBtn.addEventListener('click', resetState);

    /* Animation loop */
    function loop(now) {
      var dt = Math.min((now - lastFrameTime) / 1000, 0.05);
      lastFrameTime = now;
      if (engine && running) {
        tickPython();
        updateUI();
      }
      render();
      requestAnimationFrame(loop);
    }

    /* Start up */
    loadEngine().then(function () {
      inputs.forEach(function (i) { i.disabled = false; });
      playBtn.disabled = false;
      resetBtn.disabled = false;
      resetState();
      lastFrameTime = performance.now();
      requestAnimationFrame(loop);
    }).catch(function (err) {
      msgEl.textContent = 'Physics engine could not load. Check your internet connection and try again.';
      console.error('[KINETIC sim]', err);
    });
  }

  /* Boot */
  function init() { SIMS.forEach(mount); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
