/* Step Quest — Territory (3.11.0): claim real streets by walking them, online against other walkers.
   · The world is cut into map cells (Web Mercator tiles at zoom 19, about 50–75 m across).
   · Start a territory walk and keep Step Quest open: every cell you walk through is claimed in your color, and walking
     a loop back to where it started claims everything inside it. Finish the walk to send the claim.
   · Anyone can take any cell, so ground you don't walk can be lost to rivals; you can take theirs too.
   · Shared through Supabase (supabase/territory.sql): anonymous sign-in per device, public reads, and cells change only
     through the claim_cells() function, which checks every claim. Map tiles © OpenStreetMap contributors.
   · iPhone web apps can only use GPS while the app is open and the screen is on, so the walk keeps the screen awake. */
(() => {
  const D = WB.DATA, G = WB.Game, S = () => WB.state, $ = (q, r = document) => r.querySelector(q);
  const T = WB.Territory = {};
  // Supabase project. The key is the project's PUBLIC anon / publishable key (safe in a web app: row level security
  // decides what it can do). Never put the service_role / secret key here.
  T.CFG = { url: 'https://pwimnfvbufqobtvxjnze.supabase.co', key: 'sb_publishable_oLALTnwK-CwP1phPcXFlSw_b-qK6Iqi' };
  D.TERR = {
    Z: 19,                 // cell zoom
    MAX_ACC: 35,           // ignore GPS fixes less accurate than this (m)
    MAX_SPEED: 7,          // faster than this (m/s) is a car or bike: those stretches don't count
    LOOP_NEAR: 25,         // back within this many m of an earlier point closes a loop...
    LOOP_MIN: 200,         // ...after walking at least this far since it
    LOOP_CAP: 3000,        // the most cells one loop can fill
    PAY: { cell: [1, 2], steal: [3, 4] },   // [coins, xp] for each new cell and each cell taken from a rival
    DAY_COINS: 300, DAY_XP: 600,            // daily reward caps
  };
  const TD = D.TERR, LS_AUTH = 'stepquest.tq.auth', LS_WALK = 'stepquest.tq.walk';
  T.ready = () => !!T.CFG.key;

  // ---------- geometry ----------
  const lon2x = (lon, z) => (lon + 180) / 360 * 2 ** z;
  const lat2y = (lat, z) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z; };
  const metres = (a, b) => {
    const R = 6371000, r = Math.PI / 180, dl = (b[0] - a[0]) * r, dn = (b[1] - a[1]) * r;
    const h = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dn / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  };
  const cellOf = (p) => [Math.floor(lon2x(p[1], TD.Z)), Math.floor(lat2y(p[0], TD.Z))];
  const key = (x, y) => x + ',' + y;
  T._geo = { lon2x, lat2y, metres, cellOf };

  // ---------- the walk (kept on the phone until it's sent) ----------
  let walk = null;
  try { walk = JSON.parse(localStorage.getItem(LS_WALK) || 'null'); } catch (e) { walk = null; }
  const saveWalk = () => { try { if (walk) localStorage.setItem(LS_WALK, JSON.stringify(walk)); else localStorage.removeItem(LS_WALK); } catch (e) { /* storage full or blocked */ } };
  const newWalk = () => ({ on: true, started: Date.now(), pts: [], cells: {}, loops: 0, dist: 0, loopFrom: 0, fast: 0, sent: false });
  const addCell = (x, y) => { const k = key(x, y); if (!walk.cells[k]) { walk.cells[k] = 1; return 1; } return 0; };
  // every cell a straight stretch passes through (sampled every ~8 m)
  const addSegment = (a, b) => {
    const d = metres(a, b), n = Math.max(1, Math.ceil(d / 8));
    for (let i = 0; i <= n; i++) { const t = i / n, c = cellOf([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); addCell(c[0], c[1]); }
  };
  // a loop: fill every cell whose middle is inside the path from point i back to the newest point
  const fillLoop = (i) => {
    const poly = walk.pts.slice(i).map((p) => [lon2x(p[1], TD.Z), lat2y(p[0], TD.Z)]);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    poly.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    if ((Math.ceil(x1) - Math.floor(x0)) * (Math.ceil(y1) - Math.floor(y0)) > TD.LOOP_CAP * 4) return 0;   // a huge loop: just the path counts
    let added = 0, inside = 0;
    for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5; let c = false;
      for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) {
        const [xa, ya] = poly[a], [xb, yb] = poly[b];
        if ((ya > py) !== (yb > py) && px < (xb - xa) * (py - ya) / (yb - ya) + xa) c = !c;
      }
      if (c && ++inside <= TD.LOOP_CAP) added += addCell(x, y);
    }
    return added;
  };
  // a new GPS fix. Returns what happened, for tests and the panel.
  T.addFix = (lat, lng, acc, t = Date.now()) => {
    if (!walk || !walk.on) return 'off';
    if (acc > TD.MAX_ACC) return 'inaccurate';
    const p = [lat, lng, t], last = walk.pts[walk.pts.length - 1];
    if (last) {
      const d = metres(last, p), dt = Math.max(1, (t - last[2]) / 1000);
      if (d < 4) return 'still';
      if (d / dt > TD.MAX_SPEED) { walk.fast++; walk.pts.push(p); saveWalk(); return 'fast'; }   // keep the point (so the next stretch starts here) but claim nothing
      walk.dist += d; addSegment(last, p);
    } else { const c = cellOf(p); addCell(c[0], c[1]); }
    walk.pts.push(p);
    // closed a loop? look for an earlier point close by, far enough back along the path
    let res = 'moved';
    if (walk.pts.length > 6) {
      let along = 0;
      for (let i = walk.pts.length - 2; i > walk.loopFrom; i--) {
        along += metres(walk.pts[i], walk.pts[i + 1]);
        if (along >= TD.LOOP_MIN && metres(walk.pts[i], p) <= TD.LOOP_NEAR) { fillLoop(i); walk.loops++; walk.loopFrom = walk.pts.length - 1; res = 'loop'; break; }
      }
    }
    if (walk.pts.length > 4000) walk.pts.splice(1, walk.pts.length - 4000);   // a very long walk: keep the recent path for loops
    saveWalk(); return res;
  };
  T.walk = () => walk;

  // ---------- Supabase (plain fetch: auth, rows, one function) ----------
  let auth = null;
  try { auth = JSON.parse(localStorage.getItem(LS_AUTH) || 'null'); } catch (e) { auth = null; }
  const saveAuth = (a) => { auth = a ? { access_token: a.access_token, refresh_token: a.refresh_token, expires_at: a.expires_at || Math.round(Date.now() / 1000) + (a.expires_in || 3600), id: (a.user && a.user.id) || (auth && auth.id) } : null; try { localStorage.setItem(LS_AUTH, JSON.stringify(auth)); } catch (e) { /* blocked */ } };
  const hdr = (extra = {}) => ({ apikey: T.CFG.key, Authorization: 'Bearer ' + (auth ? auth.access_token : T.CFG.key), 'Content-Type': 'application/json', ...extra });
  const fail = async (r) => { let m = r.status + ''; try { const j = await r.json(); m = j.message || j.msg || j.error_description || j.error || m; } catch (e) { /* not json */ } const er = new Error(m); er.status = r.status; throw er; };
  async function signIn() {
    if (auth && auth.access_token && auth.expires_at - 60 > Date.now() / 1000) return auth;
    if (auth && auth.refresh_token) {
      const r = await fetch(T.CFG.url + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: T.CFG.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: auth.refresh_token }) });
      if (r.ok) { saveAuth(await r.json()); return auth; }
    }
    // a new anonymous player for this phone (Authentication → "Allow anonymous sign-ins" must be on)
    const r = await fetch(T.CFG.url + '/auth/v1/signup', { method: 'POST', headers: { apikey: T.CFG.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ data: {} }) });
    if (!r.ok) await fail(r);
    const j = await r.json(); if (!j.access_token) throw new Error('Anonymous sign-ins are off for this project.');
    saveAuth(j); profiled = ''; return auth;
  }
  async function api(path, opt = {}, again = true) {
    await signIn();
    const r = await fetch(T.CFG.url + path, { ...opt, headers: hdr(opt.headers) });
    if (r.status === 401 && again) { auth = { ...auth, expires_at: 0 }; return api(path, opt, false); }
    if (!r.ok) await fail(r);
    return r;
  }
  T.me = () => (auth && auth.id) || null;
  T.api = api; T.signIn = signIn;   // shared with the leaderboard (09b-leaderboard.js)
  T.color = () => (D.isHex(S().terrColor) ? S().terrColor.toLowerCase() : '#59e3ff');
  T.name = () => (S().name || 'Walker').slice(0, 24);
  let profiled = '';
  async function profile() {   // your name and color on the server (only when they change)
    const want = T.me() + '|' + T.name() + '|' + T.color();
    if (profiled === want) return;
    await api('/rest/v1/tq_players?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ id: T.me(), name: T.name(), color: T.color() }) });
    profiled = want;
  }
  const players = {};   // id -> { name, color }
  async function loadPlayers(ids) {
    const want = ids.filter((id) => !players[id] && /^[0-9a-f-]{36}$/.test(id));
    if (!want.length) return;
    const r = await api('/rest/v1/tq_players?select=id,name,color&id=in.(' + want.slice(0, 150).join(',') + ')');
    (await r.json()).forEach((p) => { players[p.id] = { name: String(p.name || 'Walker').slice(0, 24), color: D.isHex(p.color) ? p.color : '#8a84b5' }; });
  }
  T.cells = new Map();   // "x,y" -> owner id, for the area on screen
  async function loadCells(x0, y0, x1, y1) {
    const got = new Map();
    for (let from = 0; from < 6000; from += 1000) {
      const r = await api(`/rest/v1/tq_cells?select=x,y,owner&x=gte.${x0}&x=lte.${x1}&y=gte.${y0}&y=lte.${y1}`, { headers: { 'Range-Unit': 'items', Range: from + '-' + (from + 999) } });
      const rows = await r.json(); rows.forEach((c) => got.set(key(c.x, c.y), c.owner));
      if (rows.length < 1000) break;
    }
    for (const k of [...T.cells.keys()]) { const [x, y] = k.split(',').map(Number); if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && !got.has(k)) T.cells.delete(k); }
    got.forEach((v, k) => T.cells.set(k, v));
    await loadPlayers([...new Set(got.values())]);
  }
  async function heldCount() {
    const r = await api('/rest/v1/tq_cells?select=x&owner=eq.' + T.me() + '&limit=1', { headers: { Prefer: 'count=exact' } });
    const m = (r.headers.get('content-range') || '').match(/\/(\d+)/); return m ? +m[1] : 0;
  }
  // send the walk's cells; pays coins and XP for new cells and cells taken from rivals
  T.send = async (only) => {
    if (!walk) return null;
    await profile();
    const keys = only || Object.keys(walk.cells), list = keys.map((k) => k.split(',').map(Number));
    let fresh = 0, stolen = 0, held = 0;
    for (let i = 0; i < list.length; i += 2500) {
      const part = list.slice(i, i + 2500);
      const r = await api('/rest/v1/rpc/claim_cells', { method: 'POST', body: JSON.stringify({ xs: part.map((c) => c[0]), ys: part.map((c) => c[1]) }) });
      const j = await r.json(); fresh += j.claimed || 0; stolen += j.stolen || 0; held = j.held || held;
    }
    list.forEach(([x, y]) => T.cells.set(key(x, y), T.me()));
    const s = S(), day = WB.dayKey(); if (!s.terr || s.terr.day !== day) s.terr = { day, coins: 0, xp: 0, held: s.terr ? s.terr.held : 0 };
    const coins = Math.max(0, Math.min(TD.DAY_COINS - s.terr.coins, fresh * TD.PAY.cell[0] + stolen * TD.PAY.steal[0]));
    const xp = Math.max(0, Math.min(TD.DAY_XP - s.terr.xp, fresh * TD.PAY.cell[1] + stolen * TD.PAY.steal[1]));
    s.terr.coins += coins; s.terr.xp += xp; s.terr.held = held;
    const got = G.grant({ coins, xp });
    keys.forEach((k) => delete walk.cells[k]);
    if (!walk.on && !Object.keys(walk.cells).length) walk = null;
    saveWalk(); WB.Save.queue(); WB.bus.emit('state');
    return { fresh, stolen, held, coins, xp, got };
  };

  // ---------- GPS ----------
  let watchId = null, wake = null, lastFix = null;
  const keepAwake = async () => { try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) { wake = null; } };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && walk && walk.on) keepAwake(); });
  const watch = () => {
    if (watchId != null || !navigator.geolocation) return;
    watchId = navigator.geolocation.watchPosition((pos) => {
      const c = pos.coords; gpsErr = ''; lastFix = { lat: c.latitude, lng: c.longitude, acc: c.accuracy, t: pos.timestamp || Date.now() };
      const res = T.addFix(c.latitude, c.longitude, c.accuracy, lastFix.t);
      if (res === 'loop') { WB.Sfx.play('special_nova'); if (open) note('Loop closed! Everything inside is yours.'); else WB.UI.toast({ kicker: 'Territory', title: 'Loop closed! Everything inside is yours.', icon: 'flag', tag: 'terr' }); }
      if (open) { if (follow) centerOn(lastFix); panel(); }
      draw(); if (T.auto()) maybeFlush();
    }, (err) => {   // standing still can time out: that's not a problem once we've had a fix
      if (err.code === 1) gpsErr = 'Location is off for Step Quest. Allow it in your browser or phone settings.';
      else if (!lastFix) gpsErr = 'Can’t get your location yet. Try near a window or outdoors.';
      else return;
      if (open) panel(); WB.bus.emit('state');
    }, { enableHighAccuracy: true, maximumAge: 2000 });
  };
  const unwatch = () => { if (watchId != null) navigator.geolocation.clearWatch(watchId); watchId = null; if (wake) { wake.release().catch(() => {}); wake = null; } };
  let gpsErr = '';
  T.start = () => { if (walk && walk.on) return; walk = newWalk(); saveWalk(); gpsErr = ''; watch(); keepAwake(); };
  T.cancel = () => { walk = null; saveWalk(); unwatch(); };
  if (walk && walk.on) setTimeout(() => { if (walk && walk.on) watch(); }, 0);   // a walk was going when the app reloaded

  // ---------- the map (OpenStreetMap tiles on a canvas) ----------
  let open = false, root = null, cv = null, cx = 0, cy = 0, z = 17, follow = true, dirty = false, loadT = 0, msg = '', msgT = 0;
  const tiles = new Map();
  const tile = (tz, tx, ty) => {
    const k = tz + '/' + tx + '/' + ty; let t = tiles.get(k);
    if (!t) {
      t = new Image(); t.decoding = 'async'; t.onload = () => draw(); t.src = `https://tile.openstreetmap.org/${k}.png`; tiles.set(k, t);
      if (tiles.size > 300) tiles.delete(tiles.keys().next().value);
    }
    return t;
  };
  const centerOn = (f) => { cx = lon2x(f.lng, z) * 256; cy = lat2y(f.lat, z) * 256; };
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
  function draw() {
    drawMini();
    if (!open || !cv) return;
    if (dirty) return; dirty = true;
    requestAnimationFrame(() => {
      dirty = false; if (!open) return;
      paint(cv, cx, cy, z);
      const sm = $('#tq-inview', root); if (sm) sm.textContent = inView();
    });
  }
  // draws the map, territory, your path and you onto any canvas, centered on world pixel (cx, cy) at zoom z
  function paint(cv, cx, cy, z) {
    {
      const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
      if (!W || !H) return;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.fillStyle = '#1b1830'; x.fillRect(0, 0, W, H);
      const ox = cx - W / 2, oy = cy - H / 2, n = 2 ** z;
      for (let ty = Math.floor(oy / 256); ty <= Math.floor((oy + H) / 256); ty++) for (let tx = Math.floor(ox / 256); tx <= Math.floor((ox + W) / 256); tx++) {
        if (ty < 0 || ty >= n) continue; const t = tile(z, ((tx % n) + n) % n, ty);
        if (t.complete && t.naturalWidth) x.drawImage(t, Math.round(tx * 256 - ox), Math.round(ty * 256 - oy), 256, 256);
      }
      x.fillStyle = 'rgba(16,12,36,.28)'; x.fillRect(0, 0, W, H);   // dim the streets a little so colors stand out
      const cs = 256 * 2 ** (z - TD.Z), me = T.me();
      const box = (k) => { const [a, b] = k.split(',').map(Number); return [a * cs - ox, b * cs - oy]; };
      if (z >= 15) {
        T.cells.forEach((owner, k) => {
          const [px, py] = box(k); if (px < -cs || py < -cs || px > W || py > H) return;
          const col = owner === me ? T.color() : (players[owner] || {}).color || '#8a84b5';
          x.fillStyle = rgba(col, owner === me ? 0.55 : 0.45); x.fillRect(px, py, cs + 0.5, cs + 0.5);
        });
        if (walk) {   // this walk's cells, not sent yet: striped in your color
          x.strokeStyle = rgba(T.color(), 0.95); x.lineWidth = Math.max(1, cs / 14);
          Object.keys(walk.cells).forEach((k) => {
            const [px, py] = box(k); if (px < -cs || py < -cs || px > W || py > H) return;
            x.fillStyle = rgba(T.color(), 0.3); x.fillRect(px, py, cs, cs);
            if (cs >= 10) { x.beginPath(); x.moveTo(px, py + cs); x.lineTo(px + cs, py); x.stroke(); }
          });
        }
      }
      if (walk && walk.pts.length > 1) {   // the path
        x.strokeStyle = '#fff'; x.lineWidth = 3; x.lineJoin = 'round'; x.beginPath();
        walk.pts.forEach((p, i) => { const px = lon2x(p[1], z) * 256 - ox, py = lat2y(p[0], z) * 256 - oy; if (i) x.lineTo(px, py); else x.moveTo(px, py); });
        x.stroke();
      }
      if (lastFix) {   // you
        const px = lon2x(lastFix.lng, z) * 256 - ox, py = lat2y(lastFix.lat, z) * 256 - oy;
        const r = lastFix.acc / (156543.03 * Math.cos(lastFix.lat * Math.PI / 180) / 2 ** z);
        x.fillStyle = 'rgba(89,227,255,.15)'; x.beginPath(); x.arc(px, py, Math.min(200, r), 0, 7); x.fill();
        x.fillStyle = T.color(); x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(px, py, 7, 0, 7); x.fill(); x.stroke();
      }
      if (z < 15) { x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(0, H / 2 - 18, W, 36); x.fillStyle = '#fff'; x.font = '14px sans-serif'; x.textAlign = 'center'; x.fillText('Zoom in to see territory', W / 2, H / 2 + 5); }
    }
  }
  function inView() {   // who holds the area on screen
    if (z < 15) return '';
    const W = cv.clientWidth, H = cv.clientHeight, cs = 256 * 2 ** (z - TD.Z), x0 = (cx - W / 2) / cs, y0 = (cy - H / 2) / cs, me = T.me();
    let mine = 0, theirs = 0; const who = new Set();
    T.cells.forEach((o, k) => { const [a, b] = k.split(',').map(Number); if (a + 1 < x0 || b + 1 < y0 || a > x0 + W / cs || b > y0 + H / cs) return; if (o === me) mine++; else { theirs++; who.add(o); } });
    return `On screen: you ${WB.fmt(mine)} · rivals ${WB.fmt(theirs)}${who.size ? ' (' + who.size + ' walker' + (who.size > 1 ? 's' : '') + ')' : ''}`;
  }
  // load the cells on screen a moment after the map stops moving
  const loadSoon = () => { clearTimeout(loadT); loadT = setTimeout(async () => {
    if (!open || z < 15 || !T.ready()) return;
    const W = cv.clientWidth, H = cv.clientHeight, cs = 256 * 2 ** (z - TD.Z);
    try { await loadCells(Math.floor((cx - W / 2) / cs) - 1, Math.floor((cy - H / 2) / cs) - 1, Math.ceil((cx + W / 2) / cs) + 1, Math.ceil((cy + H / 2) / cs) + 1); netErr = ''; } catch (e) { netErr = why(e); panel(); }
    draw();
  }, 350); };
  let netErr = '';
  const why = (e) => (e && e.status === 0) || /Failed to fetch|NetworkError|Load failed/i.test(String(e && e.message)) ? 'You’re offline. Territory needs a connection.' : 'Territory server: ' + String((e && e.message) || e).slice(0, 120);
  const zoomBy = (dz, ax, ay) => {
    const nz = Math.max(13, Math.min(19, z + dz)); if (nz === z) return;
    const W = cv.clientWidth, H = cv.clientHeight; ax = ax == null ? W / 2 : ax; ay = ay == null ? H / 2 : ay;
    const wx = cx - W / 2 + ax, wy = cy - H / 2 + ay, f = 2 ** (nz - z);
    cx = wx * f - ax + W / 2; cy = wy * f - ay + H / 2; z = nz; draw(); loadSoon();
  };
  function wireMap() {
    const pts = new Map(); let pinch = 0;
    cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } };
    cv.onpointermove = (e) => {
      const p = pts.get(e.pointerId); if (!p) return;
      if (pts.size === 1) { cx -= e.clientX - p[0]; cy -= e.clientY - p[1]; follow = false; draw(); }
      p[0] = e.clientX; p[1] = e.clientY;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), r = cv.getBoundingClientRect();
        if (pinch && (d / pinch > 1.5 || d / pinch < 0.67)) { zoomBy(d > pinch ? 1 : -1, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); pinch = d; follow = false; }
      }
    };
    const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; if (!pts.size) loadSoon(); };
    cv.onpointerup = up; cv.onpointercancel = up;
    cv.onwheel = (e) => { e.preventDefault(); const r = cv.getBoundingClientRect(); zoomBy(e.deltaY < 0 ? 1 : -1, e.clientX - r.left, e.clientY - r.top); };
    cv.onkeydown = (e) => {
      const m = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[e.key];
      if (m) { cx += m[0]; cy += m[1]; follow = false; draw(); loadSoon(); e.preventDefault(); }
      else if (e.key === '+' || e.key === '=') zoomBy(1); else if (e.key === '-') zoomBy(-1);
    };
  }

  // ---------- 3.12.0: claim as you walk (part of the World page, no start or finish) ----------
  T.auto = () => !!S().terrAuto && T.ready();
  let flushing = false, lastFlush = Date.now(), miniLoad = 0;
  const pending = () => (walk ? Object.keys(walk.cells).length : 0);
  // send what this walk has claimed so far; the path stays, so a loop can still close later
  T.flush = async (quiet) => {
    if (flushing || !walk || !pending()) return null;
    flushing = true; lastFlush = Date.now();
    const keys = Object.keys(walk.cells);
    try {
      const r = await T.send(keys);
      if (!quiet && (r.fresh || r.stolen)) WB.UI.toast({ kicker: 'Territory', title: `+${WB.fmt(r.fresh + r.stolen)} cell${r.fresh + r.stolen === 1 ? '' : 's'}${r.stolen ? ' (' + WB.fmt(r.stolen) + ' taken from rivals)' : ''}${r.coins ? ' · +' + r.coins + ' coins' : ''}`, icon: 'flag', tag: 'terr' });
      netErr = ''; held = r.held; return r;
    } catch (e) { netErr = why(e); return null; } finally { flushing = false; if (open) panel(); drawMini(); }
  };
  const maybeFlush = () => { const n = pending(); if (n && (n >= 20 || Date.now() - lastFlush > 120000)) T.flush(); };
  T.setAuto = (on) => {
    S().terrAuto = !!on; WB.Save.queue();
    if (on) {
      if (!navigator.geolocation) { gpsErr = 'This browser can’t share your location.'; S().terrAuto = false; return; }
      gpsErr = ''; if (!walk) { walk = newWalk(); saveWalk(); } else { walk.on = true; saveWalk(); }
      watch(); keepAwake();
    } else { unwatch(); if (walk) { walk.on = false; saveWalk(); } T.flush(true); }
    if (open) panel(); WB.bus.emit('state');
  };
  // a long pause (30+ min without a fix) starts a fresh path, so a loop never joins two separate walks
  const freshPath = () => { if (walk && walk.pts.length && Date.now() - walk.pts[walk.pts.length - 1][2] > 30 * 60e3) { walk.pts = []; walk.loopFrom = 0; walk.dist = 0; walk.started = Date.now(); saveWalk(); } };
  window.addEventListener('load', () => setTimeout(() => { if (T.auto()) { freshPath(); T.setAuto(true); } }, 1500));
  setInterval(() => { if (T.auto() && document.visibilityState === 'visible') maybeFlush(); }, 30e3);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && T.auto()) T.flush(true); });

  // the card on the World page: a live mini-map around you, and the switch
  let mini = null;
  T.mountMini = (host) => {
    if (!host) return;
    if (!T.ready()) { host.innerHTML = ''; mini = null; return; }
    const on = T.auto(), n = pending(), s = S(), today = s.terr && s.terr.day === WB.dayKey() ? s.terr : null;
    const status = !on ? 'Off' : gpsErr ? 'No location' : flushing ? 'Claiming…' : lastFix ? 'Claiming as you walk' : 'Finding you…';
    host.innerHTML = `<div class="tq-mini pbox card">
      <div class="obj-head"><span class="lbl">Territory</span><span class="lbl ${on && !gpsErr ? 'tq-on' : ''}">${status}</span></div>
      <button class="tq-mini-map" type="button" data-act="territory" aria-label="Open the territory map"><canvas></canvas>${!on ? '<span class="tq-mini-off">Streets you walk turn your color. Rivals can take them back.</span>' : ''}</button>
      <div class="tq-mini-row"><span class="sd">${WB.esc(gpsErr || netErr || (on ? `${held == null ? '' : WB.fmt(held) + ' cells held · '}${n ? n + ' waiting to send' : 'all sent'}${today && today.coins ? ' · +' + today.coins + ' coins today' : ''}` : 'Uses GPS while Step Quest is open.'))}</span>
      <button class="btn ${on ? 'ghost' : 'gold'} sm" type="button" data-tq-auto="${on ? 0 : 1}">${on ? 'Turn off' : 'Claim as I walk'}</button></div></div>`;
    mini = host.querySelector('canvas');
    host.querySelector('[data-tq-auto]').onclick = (e) => { e.stopPropagation(); WB.Sfx.play('tap'); T.setAuto(e.currentTarget.dataset.tqAuto === '1'); };
    drawMini();
    if (on && lastFix && Date.now() - miniLoad > 60e3) { miniLoad = Date.now(); const c = cellOf([lastFix.lat, lastFix.lng]); loadCells(c[0] - 12, c[1] - 8, c[0] + 12, c[1] + 8).then(drawMini).catch(() => {}); }
    if (on && held == null) heldCount().then((h) => { held = h; }).catch(() => {});
  };
  let miniDirty = false;
  function drawMini() {
    if (!mini || !mini.isConnected || miniDirty) return; miniDirty = true;
    requestAnimationFrame(() => {
      miniDirty = false; if (!mini || !mini.isConnected) return;
      const f = lastFix || (walk && walk.pts.length ? { lat: walk.pts[walk.pts.length - 1][0], lng: walk.pts[walk.pts.length - 1][1] } : null);
      if (!f) { const x = mini.getContext('2d'); x.fillStyle = '#1b1830'; x.fillRect(0, 0, mini.width, mini.height); return; }
      paint(mini, lon2x(f.lng, 17) * 256, lat2y(f.lat, 17) * 256, 17);
    });
  }

  // ---------- the screen ----------
  const note = (t) => { msg = t; clearTimeout(msgT); msgT = setTimeout(() => { msg = ''; if (open) panel(); }, 6000); if (open) panel(); };
  const sec = (ms) => { const m = Math.floor(ms / 60000); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; };
  let held = null, busy = false;
  function panel() {
    const p = $('#tq-panel', root); if (!p) return;
    const w = walk, n = w ? Object.keys(w.cells).length : 0;
    const who = `<div class="tq-me"><span class="tq-sw" style="background:${T.color()}"></span><span><b>${WB.esc(T.name())}</b><span class="lbl">${held == null ? (T.ready() ? 'Territory' : '') : WB.fmt(held) + ' cell' + (held === 1 ? '' : 's') + ' held'}</span></span><button class="btn ghost sm" type="button" data-tq="color">Your color</button></div>`;
    const status = [gpsErr, netErr, msg].filter(Boolean).map((t) => `<p class="tq-msg" role="status">${WB.esc(t)}</p>`).join('');
    if (!T.ready()) { p.innerHTML = `<p class="tq-msg">Territory isn’t connected yet. It needs the Supabase project’s public key in js/09-territory.js.</p>`; return; }
    const on = T.auto();
    p.innerHTML = who + status + `
      <div class="tq-acts"><button class="btn ${on ? 'ghost' : 'gold'}" type="button" data-tq="auto">${on ? 'Stop claiming' : 'Claim as I walk'}</button><button class="btn ghost" type="button" data-tq="finish" ${busy || flushing || !n ? 'disabled' : ''}>${busy || flushing ? 'Sending…' : n ? 'Send ' + WB.fmt(n) + ' now' : 'All sent'}</button></div>
      ${n ? `<p class="sd tq-why">Cells you walk are saved here first and sent every couple of minutes. Tap Send to lock them in now, before a rival or a lost signal gets in the way.</p>` : ''}
      ${w && w.on ? `<div class="tq-live"><div><b>${(w.dist / 1000).toFixed(2)}</b><span class="lbl">km</span></div><div><b>${WB.fmt(n)}</b><span class="lbl">to send</span></div><div><b>${w.loops}</b><span class="lbl">loops</span></div><div><b>${sec(Date.now() - w.started)}</b><span class="lbl">this walk</span></div></div>` : ''}
      ${w && w.fast ? `<p class="sd">${w.fast} stretch${w.fast > 1 ? 'es were' : ' was'} too fast to count (over ${TD.MAX_SPEED} m/s).</p>` : ''}
      <p class="sd">${on ? 'Claiming while Step Quest is open: streets you walk turn your color and are sent every few minutes. Walk a loop back to where it started to claim everything inside.' : `Turn it on and just walk: streets turn your color, and loops claim everything inside. Rivals can take your ground, and you can take theirs. New cells pay ${TD.PAY.cell[0]} coin, cells taken from rivals pay ${TD.PAY.steal[0]} (up to ${TD.DAY_COINS} a day).`}</p>`
      + `<p class="lbl tq-inview" id="tq-inview">${WB.esc(cv ? inView() : '')}</p>`;
  }
  async function refresh() {
    if (!T.ready()) return;
    try {
      await signIn(); await profile();
      const before = S().terr && S().terr.held; held = await heldCount();
      if (before != null && held < before && !(walk && walk.on)) note('Rivals took ' + WB.fmt(before - held) + ' of your cells since your last visit. Walk them back!');
      const s = S(); s.terr = { ...(s.terr || { day: WB.dayKey(), coins: 0, xp: 0 }), held }; WB.Save.queue();
      netErr = '';
    } catch (e) { netErr = why(e); }
    panel(); loadSoon();
  }
  T.open = () => {
    if (open) return; open = true; follow = true;
    root = document.createElement('div'); root.className = 'tq'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', 'tq-title');
    root.innerHTML = `<div class="tq-head"><h2 id="tq-title">Territory</h2><button class="btn ghost sm" type="button" data-tq="close">Close</button></div>
      <div class="tq-map"><canvas tabindex="0" aria-label="Territory map. Drag to move, pinch or use plus and minus to zoom."></canvas>
        <div class="tq-zoom"><button class="btn ghost sm" type="button" data-tq="in" aria-label="Zoom in">+</button><button class="btn ghost sm" type="button" data-tq="out" aria-label="Zoom out">−</button><button class="btn ghost sm" type="button" data-tq="me" aria-label="Center on me">◎</button></div>
        <a class="tq-osm" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a></div>
      <div class="tq-foot"><div class="tq-panel pbox" id="tq-panel"></div><div class="cwheel-host"></div></div>`;
    document.body.appendChild(root); document.documentElement.classList.add('tq-open');
    cv = $('canvas', root); wireMap();
    root.addEventListener('click', onClick);
    root.addEventListener('keydown', (e) => { if (e.key === 'Escape') T.close(); });
    const f = lastFix || (walk && walk.pts.length ? { lat: walk.pts[walk.pts.length - 1][0], lng: walk.pts[walk.pts.length - 1][1] } : null);
    if (f) centerOn(f); else { centerOn({ lat: 40.7128, lng: -74.006 }); z = 15; }
    if (navigator.geolocation && !lastFix) navigator.geolocation.getCurrentPosition((pos) => { lastFix = { lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy, t: Date.now() }; if (open && follow) { z = Math.max(z, 17); centerOn(lastFix); draw(); loadSoon(); } }, () => {}, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
    window.addEventListener('resize', draw);
    panel(); draw(); refresh(); $('[data-tq="close"]', root).focus();
  };
  T.close = () => {
    if (!open) return; open = false; window.removeEventListener('resize', draw);
    root.remove(); root = null; cv = null; document.documentElement.classList.remove('tq-open'); WB.bus.emit('state');
  };
  async function onClick(e) {
    const b = e.target.closest('[data-tq]'); if (!b) return;
    const a = b.dataset.tq; WB.Sfx.play('tap');
    if (a === 'close') T.close();
    else if (a === 'in') zoomBy(1); else if (a === 'out') zoomBy(-1);
    else if (a === 'me') { follow = true; if (lastFix) { z = Math.max(z, 16); centerOn(lastFix); draw(); loadSoon(); } else note('Waiting for your location…'); }
    else if (a === 'auto') { T.setAuto(!T.auto()); follow = true; if (lastFix) { z = Math.max(z, 17); centerOn(lastFix); } panel(); draw(); }
    else if (a === 'finish') {
      busy = true; panel();
      const r = await T.flush(true);
      if (r) { note(`Claimed ${WB.fmt(r.fresh)} new cell${r.fresh === 1 ? '' : 's'}${r.stolen ? ' and took ' + WB.fmt(r.stolen) + ' from rivals' : ''}.${r.coins || r.xp ? ' +' + r.coins + ' coins, +' + r.xp + ' XP.' : ''}`); WB.Sfx.play('claim'); loadSoon(); }
      else if (netErr) netErr += ' Your cells are saved and will be sent later.';
      busy = false; panel(); draw();
    } else if (a === 'color') {
      const host = $('.cwheel-host', root);
      if (host.innerHTML) { host.innerHTML = ''; return; }
      host.innerHTML = WB.UI.wheelPanel('tq'); const pnl = $('#cw-tq', host); pnl.hidden = false;
      WB.UI.colorWheel(pnl, T.color(), (hex) => { S().terrColor = hex; WB.Save.queue(); panel(); draw(); profile().catch((er) => { netErr = why(er); panel(); }); }, 0.5);
    }
  }
})();
