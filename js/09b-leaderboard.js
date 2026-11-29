/* Step Quest — leaderboard (3.12.0): Profile → Leaderboard, online against every walker who posts.
   · You can see the boards before you join. Posting is one button; it shares your walker's name, look, level and the
     stats below, and you can leave anytime (your row is deleted).
   · Boards: Steps, Level, Territory, Battles won, Artifacts, Bosses. Territory is counted by the server from the
     cells you really hold (Territory, 09-territory.js), never posted.
   · Once you've joined, your stats are posted quietly when they change (every few minutes at most, and when you
     leave the app). Your own rank is pinned above the list; ties share a rank.
   · Shared through Supabase (supabase/leaderboard.sql), with the same anonymous player as Territory. */
(() => {
  const D = WB.DATA, G = WB.Game, S = () => WB.state, esc = WB.esc, T = WB.Territory;
  const LB = (WB.LB = {});
  const BOARDS = [
    ['steps', 'Steps', 'Total steps'], ['level', 'Level', 'Level'], ['territory', 'Territory', 'Cells held'],
    ['battles', 'Battles', 'Battles won'], ['artifacts', 'Artifacts', 'Artifacts found'], ['bosses', 'Bosses', 'Bosses beaten'],
  ];
  const SYNC_MS = 5 * 60e3;
  LB.on = () => T && T.ready();
  const st = () => { const s = S(); if (!s.lb || typeof s.lb !== 'object') s.lb = { joined: false }; return s.lb; };

  // what gets posted (territory is counted by the server)
  LB.payload = () => {
    const s = S(), mer = G.merlin ? G.merlin() : { hatched: 0 };
    const n = (v, max) => Math.max(0, Math.min(max, Math.floor(+v || 0)));
    return {
      id: T.me(), name: (s.name || 'Walker').trim().slice(0, 24) || 'Walker', avatar: /^[a-z0-9_]{1,32}$/.test(s.avatar) ? s.avatar : 'scavenger',
      skin: s.skin && (D.isHex(s.skin) || /^[a-z0-9_]{1,24}$/.test(s.skin)) ? String(s.skin).toLowerCase() : null, color: T.color(),
      level: n(s.level, 1000) || 1, steps: n(s.totalSteps, 2e9), best_day: n(s.bestDay, 150000), streak: n(s.streak && s.streak.best, 20000),
      battles: n(s.enc && s.enc.battles, 1e7), guardians: n(G.bossCount(), 1000), bosses: n(Object.values((s.nemesis || {}).beaten || {}).reduce((a, b) => a + b, 0), 1e6),
      artifacts: n(G.findCount(), 10000), worlds: n(s.unlocked.length, 1000), eggs: n(mer.hatched, 1e6),
    };
  };

  // ---------- posting ----------
  let sending = false;
  LB.sync = async (force) => {
    const m = st(); if (!LB.on() || !m.joined || sending) return false;
    if (!force && Date.now() - (m.sent || 0) < SYNC_MS) return false;
    sending = true;
    try {
      await T.signIn(); const p = LB.payload(), sig = JSON.stringify(p);
      if (!force && sig === m.sig) return false;
      await T.api('/rest/v1/sq_board?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: sig });
      m.sig = sig; m.sent = Date.now(); m.err = ''; WB.Save.queue(); return true;
    } catch (e) { m.err = String((e && e.message) || e).slice(0, 120); return false; } finally { sending = false; }
  };
  setInterval(() => { if (document.visibilityState === 'visible') LB.sync(); }, 60e3);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') LB.sync(); });
  window.addEventListener('load', () => setTimeout(() => LB.sync(true), 5000));

  // ---------- reading (no sign-in needed just to look) ----------
  const pub = async (path, headers = {}) => {
    const r = await fetch(T.CFG.url + path, { headers: { apikey: T.CFG.key, ...headers }, cache: 'no-store' });
    if (!r.ok) throw new Error('board ' + r.status); return r;
  };
  const COLS = 'id,name,avatar,skin,color,level,steps,best_day,streak,battles,guardians,bosses,artifacts,worlds,eggs,territory,updated_at';
  const cache = {}; let board = 'steps', loading = false, failed = false, openRow = null, root = null;
  async function load(b, force) {
    const c = cache[b]; if (!force && c && Date.now() - c.at < 60e3) return;
    loading = true; paint();
    try {
      const rows = await (await pub(`/rest/v1/sq_leaders?select=${COLS}&order=${b}.desc,updated_at.asc&limit=50`)).json();
      let mine = null, rank = null;
      const me = T.me(), m = st();
      if (me && m.joined) {
        mine = rows.find((r) => r.id === me) || ((await (await pub(`/rest/v1/sq_leaders?select=${COLS}&id=eq.${me}`)).json())[0] || null);
        if (mine) { const r = await pub(`/rest/v1/sq_leaders?select=id&${b}=gt.${+mine[b] || 0}&limit=1`, { Prefer: 'count=exact' }); const k = (r.headers.get('content-range') || '').match(/\/(\d+)/); rank = k ? +k[1] + 1 : null; }
      }
      // ranks, ties share (1, 2, 2, 4)
      let prev = null, rk = 0; rows.forEach((r, i) => { if (r[b] !== prev) { rk = i + 1; prev = r[b]; } r.rk = rk; });
      cache[b] = { at: Date.now(), rows, mine, rank }; failed = false;
    } catch (e) { failed = true; }
    loading = false; paint();
  }

  // ---------- the screen ----------
  LB.render = (el) => { root = el; paint(); load(board); if (st().joined) LB.sync(); };
  const val = (r, b) => (b === 'level' ? 'Lv ' + r.level : WB.fmt(r[b] || 0));
  const head = (r, size = 40) => `<canvas class="lb-av" width="${size}" height="${size}" data-lbav="${esc(D.AVATARS.some((a) => a.id === r.avatar) ? r.avatar : 'scavenger')}" data-lbsk="${esc(r.skin || '')}" aria-hidden="true"></canvas>`;
  const detail = (r) => `<div class="lb-detail">${[
    ['Steps', WB.fmt(r.steps)], ['Best day', WB.fmt(r.best_day)], ['Best streak', r.streak + ' days'], ['Battles won', WB.fmt(r.battles)],
    ['Guardians', r.guardians + '/' + D.WORLDS.length], ['Bosses', WB.fmt(r.bosses)], ['Artifacts', r.artifacts + '/' + D.FIND_TOTAL],
    ['Worlds', r.worlds + '/' + D.WORLDS.length], ['Eggs hatched', WB.fmt(r.eggs)], ['Territory', WB.fmt(r.territory) + ' cells'],
  ].map(([l, v]) => `<div><span class="lbl">${l}</span><b>${v}</b></div>`).join('')}</div>`;
  const row = (r, b, me) => `<li class="lb-row pbox ${r.id === me ? 'me' : ''} ${r.rk <= 3 ? 'top top' + r.rk : ''}">
      <button type="button" class="lb-hit" data-lbrow="${esc(r.id)}" aria-expanded="${openRow === r.id}" aria-label="Rank ${r.rk}: ${esc(r.name)}, ${esc(val(r, b))}${r.id === me ? ' (you)' : ''}. Show all stats.">
      <span class="lb-rank">${r.rk <= 3 ? ['🥇', '🥈', '🥉'][r.rk - 1] : r.rk}</span>${head(r)}
      <span class="lb-who"><b>${esc(r.name)}${r.id === me ? '<small>You</small>' : ''}</b><small><i class="lb-dot" style="background:${D.isHex(r.color) ? r.color : '#8a84b5'}"></i>Lv ${r.level} · ${WB.fmt(r.territory)} cells</small></span>
      <span class="lb-val">${esc(val(r, b))}</span></button>${openRow === r.id ? detail(r) : ''}</li>`;
  function paint() {
    if (!root || !root.isConnected) return;
    if (!LB.on()) { root.innerHTML = '<p class="scr-note">The leaderboard isn’t connected yet.</p>'; return; }
    const m = st(), c = cache[board], me = T.me(), lbl = BOARDS.find((x) => x[0] === board);
    const tabs = `<div class="seg lb-tabs" role="tablist" aria-label="Leaderboards">${BOARDS.map(([id, l]) => `<button type="button" role="tab" data-lbb="${id}" aria-selected="${board === id}">${l}</button>`).join('')}</div>`;
    const join = !m.joined ? `<div class="lb-join pbox"><h3>Join the leaderboard</h3>
        <p class="sd">Posting shares your walker’s name (${esc(LB.payload().name)}), look and level, plus your steps, best day, streak, battles won, guardians, bosses, artifacts, worlds, eggs hatched and territory. It updates on its own; leave anytime and your row is deleted.</p>
        <button class="btn gold" type="button" data-lb="join">Post my stats</button></div>` : '';
    const mine = m.joined && c && c.mine ? `<div class="lb-mine"><p class="lbl">Your rank · ${esc(lbl[2])}</p><ol class="lb-ol">${row({ ...c.mine, rk: c.rank || '–' }, board, me)}</ol></div>` : '';
    const list = c ? (c.rows.length ? `<ol class="lb-ol">${c.rows.map((r) => row(r, board, me)).join('')}</ol>` : `<p class="lb-empty pbox">No one has posted yet. Be the first!</p>`)
      : `<p class="lb-wait">${loading ? 'Loading…' : ''}</p>`;
    const foot = `<div class="lb-foot"><span class="lbl">${failed ? 'Can’t reach the leaderboard. Showing what was loaded last.' : c ? 'Top 50 · ' + esc(lbl[2]) : ''}${m.err ? ' · Last post failed: ' + esc(m.err) : ''}</span>${m.joined ? '<button class="btn ghost sm" type="button" data-lb="leave">Leave</button>' : ''}</div>`;
    root.innerHTML = tabs + join + mine + list + foot;
    root.querySelectorAll('[data-lbb]').forEach((b) => (b.onclick = () => { board = b.dataset.lbb; openRow = null; WB.Sfx.play('tap'); paint(); load(board); }));
    root.querySelectorAll('[data-lbrow]').forEach((b) => (b.onclick = () => { openRow = openRow === b.dataset.lbrow ? null : b.dataset.lbrow; WB.Sfx.play('tap'); paint(); }));
    const j = root.querySelector('[data-lb="join"]'); if (j) j.onclick = async () => {
      j.disabled = true; j.textContent = 'Posting…'; m.joined = true; m.sent = 0; m.sig = '';
      const ok = await LB.sync(true); if (!ok) { m.joined = false; j.disabled = false; j.textContent = 'Post my stats'; WB.UI.toast({ kicker: 'Leaderboard', title: 'Couldn’t post: ' + (m.err || 'try again.'), cls: 'msg' }); paint(); return; }
      WB.Save.queue(); WB.Sfx.play('claim'); Object.keys(cache).forEach((k) => delete cache[k]); load(board, true);
    };
    const l = root.querySelector('[data-lb="leave"]'); if (l) l.onclick = async () => {
      if (!confirm('Leave the leaderboard? Your row is deleted. You can join again later.')) return;
      try { await T.api('/rest/v1/sq_board?id=eq.' + T.me(), { method: 'DELETE' }); m.joined = false; m.sig = ''; WB.Save.queue(); Object.keys(cache).forEach((k) => delete cache[k]); load(board, true); }
      catch (e) { WB.UI.toast({ kicker: 'Leaderboard', title: 'Couldn’t leave right now. Try again when you’re online.', cls: 'msg' }); }
    };
    root.querySelectorAll('canvas[data-lbav]').forEach((cv) => WB.paintThumb(cv, { kind: 'av', id: cv.dataset.lbav, skin: cv.dataset.lbsk || null, head: true, face: 'right' }));
  }
})();
