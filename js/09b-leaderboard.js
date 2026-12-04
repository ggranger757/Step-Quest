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
  // what you can rank by (3.12.1: one list, every stat on each card)
  const BOARDS = [
    ['steps', 'Total steps'], ['level', 'Level'], ['territory', 'Territory'], ['battles', 'Battles won'],
    ['artifacts', 'Artifacts'], ['bosses', 'Roaming bosses beaten'], ['best_day', 'Best day'], ['streak', 'Best streak'],
  ];
  // the stats on every card: [column, label, icon]
  const CHIPS = [['steps', 'Steps', 'steps'], ['territory', 'Cells', 'flag'], ['battles', 'Wins', 'sword'], ['artifacts', 'Artifacts', 'gem'], ['guardians', 'World guardians', 'shield'], ['bosses', 'Roaming bosses', 'trophy'], ['best_day', 'Best day', 'bolt'], ['streak', 'Streak', 'flame'], ['worlds', 'Worlds', 'map']];   // 3.16.18: nine, a full 3x3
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
  const cache = {}; let board = 'steps', search = '', loading = false, failed = false, root = null, searchT = 0;
  const ck = (b) => b + '|' + search;
  async function load(b, force) {
    const key = ck(b), c = cache[key]; if (!force && c && Date.now() - c.at < 60e3) return;
    loading = true; paint();
    try {
      // a name search keeps everyone's real rank: ranks come from the full board, not the filtered list
      const q = search ? '&name=ilike.' + encodeURIComponent('*' + search.replace(/[*%,()]/g, '') + '*') : '';
      const rows = await (await pub(`/rest/v1/sq_leaders?select=${COLS}&order=${b}.desc,updated_at.asc&limit=50${q}`)).json();
      let mine = null, rank = null;
      const me = T.me(), m = st();
      if (me && m.joined) {
        mine = rows.find((r) => r.id === me) || ((await (await pub(`/rest/v1/sq_leaders?select=${COLS}&id=eq.${me}`)).json())[0] || null);
        if (mine) { const r = await pub(`/rest/v1/sq_leaders?select=id&${b}=gt.${+mine[b] || 0}&limit=1`, { Prefer: 'count=exact' }); const k = (r.headers.get('content-range') || '').match(/\/(\d+)/); rank = k ? +k[1] + 1 : null; }
      }
      // ranks, ties share (1, 2, 2, 4)
      if (!search) { let prev = null, rk = 0; rows.forEach((r, i) => { if (r[b] !== prev) { rk = i + 1; prev = r[b]; } r.rk = rk; }); }
      else await Promise.all(rows.map(async (r) => { const x = await pub(`/rest/v1/sq_leaders?select=id&${b}=gt.${+r[b] || 0}&limit=1`, { Prefer: 'count=exact' }); const k = (x.headers.get('content-range') || '').match(/\/(\d+)/); r.rk = k ? +k[1] + 1 : '–'; }));
      let online = new Map(); try { if (WB.Arena) online = await WB.Arena.online(); } catch (e) { /* no online marks this time */ }
      cache[key] = { at: Date.now(), rows, mine, rank, online }; failed = false;
    } catch (e) { failed = true; }
    loading = false; paint();
  }

  // ---------- 3.12.2: live while the Ranks page is open ----------
  // your card shows your stats as they change (territory stays the server's count), your stats are posted every
  // 15 s at most while you watch, and the board reloads every 30 s for everyone else's changes and your rank
  const showing = () => !!(root && root.isConnected && document.visibilityState === 'visible');
  function live(c, me) {
    const p = LB.payload(); delete p.id;
    if (c.mine) Object.assign(c.mine, p);
    c.rows.forEach((r) => { if (r.id === me) Object.assign(r, p); });
  }
  let liveSent = 0, liveT = 0, lastSig = '';
  WB.bus.on('state', () => {
    if (!showing() || !st().joined) return;
    const sig = JSON.stringify(LB.payload()); if (sig === lastSig) return; lastSig = sig;
    paint();   // your card, right away
    clearTimeout(liveT);
    liveT = setTimeout(async () => {
      if (!showing()) return;
      liveSent = Date.now(); const m = st(); m.sent = 0;
      if (await LB.sync()) load(board, true);   // new rank once the server has it
    }, Math.max(0, 15e3 - (Date.now() - liveSent)));
  });
  setInterval(() => { if (showing()) load(board, true); }, 30e3);

  // ---------- the screen ----------
  LB.render = (el) => { root = el; paint(); load(board); if (st().joined) LB.sync(); };
  const val = (r, b) => (b === 'level' ? 'Lv ' + r.level : WB.fmt(r[b] || 0));
  const head = (r, size = 40) => `<button class="lb-look" type="button" data-lblook="${esc(r.id)}" aria-label="See ${esc(r.name)}’s walker"><canvas class="lb-av" width="${size}" height="${size}" data-lbav="${esc(WB.ASSETS.avatars[r.avatar] ? r.avatar : 'scavenger')}" data-lbsk="${esc(r.skin || '')}" aria-hidden="true"></canvas></button>`;
  const chips = (r, b) => `<span class="lb-chips">${CHIPS.map(([k, l, ic]) => `<span class="lb-chip ${k === b ? 'on' : ''}">${WB.icon(ic, 1)}<b>${WB.fmt(r[k] || 0)}</b><small>${l}</small></span>`).join('')}</span>`;
  // 3.13.0: challenge anyone on the board (it reaches them while they're online)
  let onl = new Map();
  const cta = (r, me) => r.id === me || !WB.Arena ? '' : `<button class="btn ${onl.has(r.id) && !onl.get(r.id) ? 'gold' : 'ghost'} sm lb-ch" type="button" data-lbch="${esc(r.id)}" data-lbname="${esc(r.name)}" aria-label="Challenge ${esc(r.name)} to a duel${onl.has(r.id) ? (onl.get(r.id) ? ' (in a battle now)' : ' (online)') : ' (offline)'}">${WB.icon('sword', 1)}${onl.has(r.id) ? (onl.get(r.id) ? 'Busy' : 'Challenge') : 'Challenge'}</button>`;
  const status = (r, me) => r.id === me || !WB.Arena ? '' : `<span class="lb-on ${onl.has(r.id) ? 'yes' : ''}">${onl.has(r.id) ? (onl.get(r.id) ? 'In a battle' : 'Online') : 'Offline'}</span>`;
  const row = (r, b, me) => `<li class="lb-row pbox ${r.id === me ? 'me' : ''} ${r.rk <= 3 ? 'top top' + r.rk : ''}" aria-label="Rank ${r.rk}: ${esc(r.name)}, level ${r.level}${r.id === me ? ' (you)' : ''}. ${CHIPS.map(([k, l]) => l + ' ' + WB.fmt(r[k] || 0)).join(', ')}.">
      <span class="lb-top"><span class="lb-rank">${typeof r.rk === 'number' && r.rk <= 3 ? ['🥇', '🥈', '🥉'][r.rk - 1] : r.rk}</span>${head(r)}
      <span class="lb-who"><b>${esc(r.name)}${r.id === me ? '<small>You</small>' : ''}</b><small><i class="lb-dot" style="background:${D.isHex(r.color) ? r.color : '#8a84b5'}"></i>Lv ${r.level}</small></span>
      ${CHIPS.some(([k]) => k === b) ? '' : `<span class="lb-val">${esc(val(r, b))}</span>`}</span>${chips(r, b)}${r.id === me || !WB.Arena ? '' : `<span class="lb-cta">${status(r, me)}${cta(r, me)}</span>`}</li>`;
  function paint() {
    if (!root || !root.isConnected) return;
    if (!LB.on()) { root.innerHTML = '<p class="scr-note">The leaderboard isn’t connected yet.</p>'; return; }
    const m = st(), c = cache[ck(board)], me = T.me(), lbl = BOARDS.find((x) => x[0] === board);
    if (m.joined && c) live(c, me);
    onl = (c && c.online) || new Map();
    const filters = `<div class="lb-filters"><label class="lb-f"><span class="lbl">Rank by</span><select data-lbsort>${BOARDS.map(([id, l]) => `<option value="${id}" ${board === id ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="lb-f"><span class="lbl">Find a walker</span><input type="search" data-lbq maxlength="24" placeholder="Name" value="${esc(search)}" autocomplete="off" enterkeyhint="search"></label></div>`;
    const join = !m.joined ? `<div class="lb-join pbox"><h3>Join the leaderboard</h3>
        <p class="sd">Posting shares your walker’s name (${esc(LB.payload().name)}), look and level, plus your steps, best day, streak, battles won, world guardians, roaming bosses, artifacts, worlds, eggs hatched and territory. It updates on its own; leave anytime and your row is deleted.</p>
        <button class="btn gold" type="button" data-lb="join">Post my stats</button></div>` : '';
    const mine = m.joined && !search && c && c.mine && !c.rows.some((r) => r.id === me) ? `<div class="lb-mine"><p class="lbl">Your rank · ${esc(lbl[1])}</p><ol class="lb-ol">${row({ ...c.mine, rk: c.rank || '–' }, board, me)}</ol></div>` : '';
    const list = c ? (c.rows.length ? `<ol class="lb-ol">${c.rows.map((r) => row(r, board, me)).join('')}</ol>` : `<p class="lb-empty pbox">${search ? 'No walker named “' + esc(search) + '” on the board.' : 'No one has posted yet. Be the first!'}</p>`)
      : `<p class="lb-wait">${loading ? 'Loading…' : ''}</p>`;
    const foot = `<div class="lb-foot"><span class="lbl">${failed ? 'Can’t reach the leaderboard. Showing what was loaded last.' : c ? (search ? 'Matching “' + esc(search) + '” · ' : 'Top 50 · ') + 'ranked by ' + esc(lbl[1].toLowerCase()) : ''}${m.err ? ' · Last post failed: ' + esc(m.err) : ''}</span>${m.joined ? '<button class="btn ghost sm" type="button" data-lb="leave">Leave</button>' : ''}</div>`;
    const had = root.querySelector('[data-lbq]'), focused = had && document.activeElement === had, caret = focused ? had.selectionStart : 0;
    root.innerHTML = filters + join + mine + list + foot;
    if (focused) { const q = root.querySelector('[data-lbq]'); q.focus(); try { q.setSelectionRange(caret, caret); } catch (e) { /* not a text field */ } }
    root.querySelectorAll('[data-lbch]').forEach((b) => (b.onclick = () => { WB.Sfx.play('tap'); WB.Arena.challenge(b.dataset.lbch, b.dataset.lbname); }));
    // 3.16.16: tap a walker (anywhere but a button) to see their whole look
    const byId = new Map([...(c ? c.rows : []), ...(c && c.mine ? [c.mine] : [])].map((r) => [r.id, r]));
    const look = (id) => { const r = byId.get(id); if (!r) return; WB.Sfx.play('tap'); WB.UI.walkerCard({ ...r, busy: onl.get(r.id) }, { challenge: r.id !== me }); };
    root.querySelectorAll('[data-lblook]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); look(b.dataset.lblook); }));
    root.querySelectorAll('.lb-row').forEach((li) => (li.onclick = (e) => { if (e.target.closest('button, a, input, select')) return; const b = li.querySelector('[data-lblook]'); if (b) look(b.dataset.lblook); }));
    root.querySelector('[data-lbsort]').onchange = (e) => { board = e.target.value; WB.Sfx.play('tap'); paint(); load(board); };
    root.querySelector('[data-lbq]').oninput = (e) => { clearTimeout(searchT); const v = e.target.value.trim().slice(0, 24); searchT = setTimeout(() => { if (v === search) return; search = v; paint(); load(board); }, 350); };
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
