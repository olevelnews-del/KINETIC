/*
 * KINETIC Simulations — Pure JavaScript physics engine.
 * No Pyodide. No external libraries. Fast on Bangladesh mobile.
 *
 * Physics formulas (match Python kinetic_physics.py):
 *   Work:       W = F × S × cos(θ)
 *   Incline:    a = g(sinθ − μcosθ), g = 9.8 m/s²
 *   Projectile: R = v² sin2θ / g, x=vx·t, y=vy·t−½g·t²
 */
;(function () {
  'use strict';

  var COL = { black:'#0A0A0A', white:'#FFFFFF', yellow:'#FFD400', grey:'#666666', dark:'#1A1A1A' };
  var G = 9.8;
  var WORK_MASS = 5.0;

  function rad(d) { return d * Math.PI / 180; }

  /* ---- Physics functions ---- */
  function workPhysics(F, S, theta) {
    var cosT = Math.cos(rad(theta));
    var Fh = F * cosT;
    var W = F * S * cosT;
    var acc = Math.abs(Fh) > 1e-9 ? Math.abs(Fh) / WORK_MASS : 0;
    return { Fh: Fh, W: W, acc: acc, done: false };
  }

  function inclinePhysics(theta, mu) {
    var a = G * (Math.sin(rad(theta)) - mu * Math.cos(rad(theta)));
    var moving = a > 1e-6;
    return { a: a, moving: moving };
  }

  function projectilePhysics(v, theta, t) {
    var th = rad(theta);
    var vx = v * Math.cos(th);
    var vy0 = v * Math.sin(th);
    var R = (v * v * Math.sin(2 * th)) / G;
    var H = (vy0 * vy0) / (2 * G);
    var T = 2 * vy0 / G;
    var tc = Math.min(Math.max(t, 0), T);
    var x = vx * tc;
    var y = Math.max(vy0 * tc - 0.5 * G * tc * tc, 0);
    return { x: x, y: y, R: R, H: H, T: T, done: tc >= T, tc: tc };
  }

  /* ---- Config ---- */
  var SIMS = [
    { id:'sim-1', kind:'work', title:'Work — কাজ',
      chapter:'Work, Energy & Power | কাজ, শক্তি ও ক্ষমতা',
      formula:'W = F × S × cosθ',
      defaults:{F:50, S:10, theta:30},
      ranges:[
        {key:'F', min:0, max:100, step:1, unit:'N', label:'F = Force'},
        {key:'S', min:0, max:20, step:0.5, unit:'m', label:'S = Distance'},
        {key:'theta', min:0, max:90, step:1, unit:'°', label:'θ = Angle'}
      ]},
    { id:'sim-2', kind:'incline', title:'Inclined Plane — নততল',
      chapter:'Motion & Force',
      formula:'a = g(sinθ − μcosθ), g = 9.8 m/s²',
      defaults:{theta:30, m:5, mu:0.2},
      ranges:[
        {key:'theta', min:10, max:60, step:1, unit:'°', label:'θ = Angle'},
        {key:'m', min:1, max:10, step:0.5, unit:'kg', label:'m = Mass'},
        {key:'mu', min:0, max:0.5, step:0.01, unit:'', label:'μ = Friction'}
      ]},
    { id:'sim-3', kind:'projectile', title:'Projectile — প্রক্ষেপ',
      chapter:'Motion',
      formula:'R = v² × sin2θ / g, g = 9.8 m/s²',
      defaults:{v:20, theta:45},
      ranges:[
        {key:'v', min:5, max:30, step:1, unit:'m/s', label:'v = Initial Velocity'},
        {key:'theta', min:15, max:75, step:1, unit:'°', label:'θ = Angle'}
      ]}
  ];

  /* ---- Canvas setup ---- */
  function getCanvas(ctx, w, h) {
    var scale = window.devicePixelRatio || 1;
    ctx.canvas.width = w * scale;
    ctx.canvas.height = h * scale;
    ctx.scale(scale, scale);
    return {ctx:ctx, w:w, h:h};
  }

  /* ---- Drawing helpers ---- */
  function drawGround(ctx, w, y) {
    ctx.strokeStyle = COL.grey; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }

  function drawArrow(ctx, x, y, len, color) {
    if (len < 3) return;
    var ex = x + len;
    ctx.strokeStyle = color || COL.white; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, y); ctx.stroke();
    ctx.fillStyle = color || COL.white;
    ctx.beginPath(); ctx.moveTo(ex, y); ctx.lineTo(ex-8, y-6); ctx.lineTo(ex-8, y+6); ctx.closePath(); ctx.fill();
  }

  /* ---- Draw Work (Sim 1) ---- */
  function drawWork(ctx, w, h, p, st) {
    var ground = h * 0.75, x0 = w * 0.06;
    var scale = Math.min((w * 0.82) / 20, h * 0.5);
    var bs = 28; // block size fixed at 28px
    var phys = workPhysics(p.F, p.S, p.theta);

    drawGround(ctx, w, ground);

    // Distance markers
    ctx.fillStyle = COL.grey; ctx.font = '11px system-ui';
    for (var m = 0; m <= 20; m += 5) {
      var X = x0 + m * scale;
      if (X > w + 5) break;
      ctx.fillText(m+'m', X-8, ground+16);
      ctx.fillRect(X-0.5, ground-4, 1, 6);
    }

    // Target marker (dashed)
    var xs = x0 + p.S * scale;
    ctx.setLineDash([5,4]); ctx.strokeStyle = COL.yellow; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(xs, ground-bs); ctx.lineTo(xs, ground); ctx.stroke();
    ctx.setLineDash([]);

    // Motion trail
    if (st.trail && st.trail.length > 1) {
      ctx.strokeStyle = 'rgba(255,212,0,0.25)'; ctx.lineWidth = 8;
      ctx.beginPath();
      st.trail.forEach(function(pt,i){
        i===0 ? ctx.moveTo(x0+pt*scale, ground-bs/2) : ctx.lineTo(x0+pt*scale, ground-bs/2);
      });
      ctx.stroke();
    }

    // Block position (clamped)
    var bx_raw = x0 + Math.min(st.x||0, p.S) * scale;
    var bx = Math.min(bx_raw, xs - bs);
    ctx.fillStyle = COL.yellow;
    ctx.fillRect(bx, ground-bs, bs, bs);

    // Force arrow
    var fhLen = Math.min(Math.abs(phys.Fh)/100, 1) * 60;
    if (fhLen > 3) drawArrow(ctx, bx+bs/2, ground-bs-10, fhLen, COL.white);

    // No-motion message
    if (!phys.moving && p.S > 0) {
      ctx.fillStyle = COL.yellow; ctx.font = 'bold 12px system-ui';
      ctx.fillText('Horizontal force শূন্য, block নড়ছে না', 10, 20);
    }
  }

  /* ---- Draw Incline (Sim 2) ---- */
  function drawIncline(ctx, w, h, p, st) {
    var th = rad(p.theta);
    var rampLen = 10;
    var scaleX = (w * 0.76) / rampLen;
    var scaleY = (h * 0.55) / Math.max(Math.sin(th), 0.05);
    var scale = Math.min(scaleX, scaleY);
    var gx = w * 0.06, gy = h * 0.84;

    var topX = gx, topY = gy - rampLen * Math.sin(th) * scale;
    var botX = gx + rampLen * Math.cos(th) * scale, botY = gy;

    // Wedge fill
    ctx.fillStyle = COL.dark;
    ctx.beginPath(); ctx.moveTo(topX, topY); ctx.lineTo(botX, botY); ctx.lineTo(topX, gy); ctx.closePath(); ctx.fill();

    drawGround(ctx, w, gy);

    // Ramp surface (yellow)
    ctx.strokeStyle = COL.yellow; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(topX, topY); ctx.lineTo(botX, botY); ctx.stroke();

    // Angle arc
    ctx.strokeStyle = COL.grey; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(topX, topY, 24, 0, th); ctx.stroke();

    // Block on ramp (sits on surface, not floating)
    var bs = Math.max(scale * 0.65, 14);
    var ss = Math.min(st.s||0, rampLen);
    var px = topX + ss * scale * Math.cos(th);
    var pyPos = topY + ss * scale * Math.sin(th);
    // Center of block is offset perpendicular from ramp surface
    var cx = px + Math.sin(th) * bs/2;
    var cy = pyPos - Math.cos(th) * bs/2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(th);
    ctx.fillStyle = COL.yellow;
    ctx.fillRect(-bs/2, -bs/2, bs, bs);
    ctx.restore();

    // Friction message
    var phys = inclinePhysics(p.theta, p.mu);
    if (!phys.moving) {
      ctx.fillStyle = COL.yellow; ctx.font = 'bold 12px system-ui';
      ctx.fillText('Friction বেশি, block নড়ছে না', 10, 20);
    }
  }

  /* ---- Draw Projectile (Sim 3) ---- */
  function drawProj(ctx, w, h, p, st) {
    var phys = projectilePhysics(p.v, p.theta, st.t||0);
    var R = Math.max(phys.R, 0.5), H = Math.max(phys.H, 0.5);
    var ground = h * 0.84, x0 = w * 0.06;
    var sx = (w * 0.88) / R, sy = (h * 0.65) / H;
    var sc = Math.min(sx, sy);

    drawGround(ctx, w, ground);

    // Range marker
    ctx.fillStyle = COL.grey; ctx.font = '12px system-ui';
    ctx.fillText('R', x0 + R*sc - 5, ground+16);
    ctx.fillRect(x0 + R*sc - 1, ground-10, 2, 10);

    // Trail dots
    if (st.trail && st.trail.length > 1) {
      ctx.fillStyle = COL.yellow;
      st.trail.forEach(function(pt,i) {
        if (i % 3 === 0) { // every 3rd point for performance
          var X = x0 + pt[0]*sc, Y = ground - pt[1]*sc;
          ctx.beginPath(); ctx.arc(X, Y, 3, 0, Math.PI*2); ctx.fill();
        }
      });
    }

    // Ball (14px radius, always visible)
    var bx = x0 + phys.x * sc, by = ground - phys.y * sc;
    ctx.fillStyle = COL.yellow;
    ctx.beginPath(); ctx.arc(bx, by, 14, 0, Math.PI*2); ctx.fill();
  }

  /* ---- Mount simulation card ---- */
  function mount(cfg) {
    var root = document.getElementById(cfg.id);
    if (!root) return;
    root.innerHTML = '';
    root.className = 'sim-slot';

    var params = {};
    cfg.ranges.forEach(function(r) { params[r.key] = cfg.defaults[r.key]; });

    // State
    var st = null;
    var running = false;
    var trail = [];
    var lastTime = performance.now();
    var animId = null;
    var canvas, ctx;

    // Loading state
    var loader = document.createElement('div');
    loader.className = 'sim-loading';
    loader.textContent = 'Loading simulation...';
    root.appendChild(loader);

    // Title
    var h3 = document.createElement('h3');
    h3.id = cfg.id+'-title';
    h3.textContent = cfg.title;
    root.appendChild(h3);
    root.setAttribute('aria-labelledby', h3.id);

    // Chapter
    var chap = document.createElement('p');
    chap.className = 'sim-chapter';
    chap.textContent = cfg.chapter;
    root.appendChild(chap);

    // Formula box (always above simulation)
    var frmBox = document.createElement('div');
    frmBox.className = 'sim-formula';
    var fmMain = document.createElement('div');
    fmMain.className = 'sim-formula-main';
    fmMain.textContent = cfg.formula;
    frmBox.appendChild(fmMain);
    var givenEl = document.createElement('p'); givenEl.className = 'sim-line';
    var calcEl = document.createElement('p'); calcEl.className = 'sim-line';
    var ansEl = document.createElement('p'); ansEl.className = 'sim-line sim-answer';
    frmBox.appendChild(givenEl);
    frmBox.appendChild(calcEl);
    if (cfg.kind === 'work') frmBox.appendChild(ansEl);
    root.appendChild(frmBox);

    // Controls (below formula)
    var ctrls = document.createElement('div');
    ctrls.className = 'sim-controls';
    var inputs = [];
    cfg.ranges.forEach(function(r) {
      var lbl = document.createElement('label');
      lbl.className = 'sim-control';
      var sp = document.createElement('span');
      var inp = document.createElement('input');
      inp.type = 'range';
      inp.min = String(r.min); inp.max = String(r.max); inp.step = String(r.step);
      inp.value = String(params[r.key]);
      inp.disabled = true;
      inp.setAttribute('aria-label', r.label);
      var showVal = function() {
        sp.textContent = r.label + ': ' + params[r.key] + (r.unit ? ' '+r.unit : '');
      };
      showVal();
      inp.addEventListener('input', function() {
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

    // Canvas (below controls, 260px height)
    canvas = document.createElement('canvas');
    canvas.style.width = '100%';
    canvas.style.height = '260px';
    canvas.style.display = 'block';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', cfg.title + ' demonstration');
    root.appendChild(canvas);
    ctx = canvas.getContext('2d');

    // Live readout
    var liveEl = document.createElement('p');
    liveEl.className = 'sim-live';
    liveEl.setAttribute('aria-live', 'polite');
    var msgEl = document.createElement('p');
    msgEl.className = 'sim-msg';
    root.appendChild(liveEl);
    root.appendChild(msgEl);

    // Toolbar (Play/Pause/Reset)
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

    // Note
    var note = document.createElement('p');
    note.className = 'sim-note';
    note.textContent = 'Concept Preview — Final book version will be full chapter-wise';
    root.appendChild(note);

    /* ---- State management ---- */
    function initState() {
      if (cfg.kind === 'work') return { x:0, done:false, trail:[] };
      if (cfg.kind === 'incline') return { s:0, v:0, done:false };
      if (cfg.kind === 'projectile') return { t:0, done:false, trail:[] };
    }

    function resetState() {
      st = initState();
      trail = [];
      running = false;
      updateUI();
      render();
    }

    function updateUI() {
      var p = params;
      if (cfg.kind === 'work') {
        var phys = workPhysics(p.F, p.S, p.theta);
        givenEl.textContent = 'Given: F='+p.F+'N · S='+p.S+'m · θ='+p.theta+'°';
        calcEl.textContent = 'W = '+p.F+'×'+p.S+'×cos'+p.theta+'°';
        ansEl.textContent = 'Answer: '+Math.abs(phys.W).toFixed(0)+' J';
        liveEl.textContent = 'Block moved '+(st?st.x:0).toFixed(2)+' of '+p.S+' m';
        msgEl.textContent = !phys.moving && p.S > 0 ? 'Force শূন্য, block নড়ছে না' : '';
      } else if (cfg.kind === 'incline') {
        var phys = inclinePhysics(p.theta, p.mu);
        givenEl.textContent = 'Given: θ='+p.theta+'° · m='+p.m+'kg · μ='+p.mu;
        calcEl.textContent = 'a = '+phys.a.toFixed(2)+' m/s²';
        liveEl.textContent = 'v = '+(st?st.v:0).toFixed(2)+' m/s · s = '+(st?st.s:0).toFixed(2)+' m';
        msgEl.textContent = !phys.moving ? 'Friction বেশি, block নড়ছে না' : '';
      } else {
        var phys = projectilePhysics(p.v, p.theta, st?t:0);
        givenEl.textContent = 'Given: v='+p.v+'m/s · θ='+p.theta+'°';
        calcEl.textContent = 'Range R = '+phys.R.toFixed(2)+'m · Max Height = '+phys.H.toFixed(2)+'m';
        liveEl.textContent = 'x='+phys.x.toFixed(1)+'m · y='+phys.y.toFixed(1)+'m';
        msgEl.textContent = '';
      }
      playBtn.textContent = running ? 'Pause' : 'Play';
    }

    function render() {
      if (!canvas.offsetParent) return;
      var size = getCanvas(ctx, canvas.clientWidth, canvas.clientHeight);
      if (cfg.kind === 'work') drawWork(size.ctx, size.w, size.h, params, st||initState());
      else if (cfg.kind === 'incline') drawIncline(size.ctx, size.w, size.h, params, st||initState());
      else drawProj(size.ctx, size.w, size.h, params, st||{t:0,trail:[]});
    }

    function tick(now) {
      var dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      if (!running) { render(); return; }

      var p = params;
      if (cfg.kind === 'work') {
        var phys = workPhysics(p.F, p.S, p.theta);
        if (phys.moving && !st.done) {
          st.x += phys.acc * dt;
          if (st.x >= p.S) { st.x = p.S; st.done = true; running = false; }
          st.trail.push(st.x);
        }
      } else if (cfg.kind === 'incline') {
        var phys = inclinePhysics(p.theta, p.mu);
        if (phys.moving && !st.done) {
          st.v += phys.a * dt;
          st.s += st.v * dt;
          if (st.s >= 10) { st.s = 10; st.done = true; running = false; }
        }
      } else {
        st.t += dt;
        var phys = projectilePhysics(p.v, p.theta, st.t);
        if (st.trail.length === 0 || Math.abs(st.trail[st.trail.length-1][0] - phys.x) > 0.1) {
          st.trail.push([phys.x, phys.y]);
        }
        if (phys.done) { st.done = true; running = false; }
      }
      updateUI();
      render();
      if (running) animId = requestAnimationFrame(tick);
    }

    playBtn.addEventListener('click', function() {
      if (st && st.done) resetState();
      running = !running;
      if (running) {
        lastTime = performance.now();
        animId = requestAnimationFrame(tick);
      }
      updateUI();
    });

    resetBtn.addEventListener('click', function() {
      if (animId) cancelAnimationFrame(animId);
      resetState();
    });

    // Enable controls
    inputs.forEach(function(i) { i.disabled = false; });
    playBtn.disabled = false;
    resetBtn.disabled = false;
    loader.style.display = 'none';

    // Initial render
    st = initState();
    updateUI();
    render();
  }

  /* Boot */
  function init() { SIMS.forEach(mount); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
