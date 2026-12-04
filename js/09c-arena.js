/* Step Quest — the Arena (3.13.0): duel other walkers anywhere, online.
   · World page → Duel other walkers → Enter the Arena: be available for challenges, and see who's in the Arena now.
   · Ranks: every card has a Challenge button; it works when that walker is online.
   · While you're in the Arena or on the leaderboard and Step Quest is open, your phone checks in every 10 s (sq_ping):
     that keeps you "online" and picks up challenges sent to you, which pop up with Accept / Decline.
   · An accepted challenge becomes a live duel on the usual duel screens (07p-duel-ui.js). The challenger's phone is
     the host (it resolves the moves). Messages go through the server (sq_duel_msgs), so it works on any network.
   · Server side: supabase/arena.sql. Sign-in is Territory's anonymous player (09-territory.js). */
(() => {
  const D = WB.DATA, G = WB.Game, UI = WB.UI, S = () => WB.state, esc = WB.esc, T = WB.Territory;
  const A = (WB.Arena = {});
  const PING_MS = 10e3, ONLINE_S = 40, POLL_MS = 650;
  A.on = () => !!(T && T.ready());
  A.inArena = () => !!S().arena;
  const listed = () => A.inArena() || !!(S().lb && S().lb.joined);   // who checks in at all
  const busy = () => !!((WB.DuelUI && WB.DuelUI.active()) || (WB.Battle && WB.Battle.st && !WB.Battle.st.over) || wait);
  const rpc = async (fn, args) => (await T.api('/rest/v1/rpc/' + fn, { method: 'POST', body: JSON.stringify(args || {}) })).json();
  const why = (e) => { const m = String((e && e.message) || e); return /offline/.test(m) ? 'offline' : /busy/.test(m) ? 'busy' : /too many/.test(m) ? 'too many' : /Failed to fetch|NetworkError|Load failed/i.test(m) ? 'net' : m; };
  const pub = async (path) => { const r = await fetch(T.CFG.url + path, { headers: { apikey: T.CFG.key }, cache: 'no-store' }); if (!r.ok) throw new Error('arena ' + r.status); return r.json(); };
  const since = () => new Date(Date.now() - ONLINE_S * 1000).toISOString();

  // ---------- checking in ----------
  let shown = {}, wait = null, lastPing = 0, pinging = false;
  A.ping = async () => {
    if (!A.on() || !listed() || pinging) return;
    pinging = true;
    try {
      const p = WB.LB.payload();
      const inv = await rpc('sq_ping', { p_name: p.name, p_avatar: p.avatar, p_skin: p.skin, p_color: p.color, p_level: p.level, p_in_arena: A.inArena(), p_busy: busy() });
      lastPing = Date.now();
      (inv || []).forEach((c) => { if (!shown[c.id]) { shown[c.id] = Date.now(); incoming(c); } });
    } catch (e) { /* offline: try again next time */ } finally { pinging = false; }
  };
  setInterval(() => { if (document.visibilityState === 'visible' && Date.now() - lastPing >= PING_MS - 500) A.ping(); }, 2000);
  document.addEventListener('visibilitychange', () => {
    if (!A.on() || !listed()) return;
    if (document.visibilityState === 'visible') A.ping(); else if (!busy()) T.api('/rest/v1/rpc/sq_leave', { method: 'POST', body: JSON.stringify({ p_keep: true }), keepalive: true }).catch(() => {});
  });
  A.setArena = async (on) => { S().arena = !!on; WB.Save.queue(); if (on || listed()) await A.ping(); else await rpc('sq_leave', { p_keep: false }).catch(() => {}); };

  // ---------- who's online ----------
  A.online = async () => {
    const rows = await pub(`/rest/v1/sq_arena?select=id,busy&seen_at=gt.${encodeURIComponent(since())}&limit=1000`);
    return new Map(rows.map((r) => [r.id, r.busy]));
  };
  const arenaList = () => pub(`/rest/v1/sq_arena?select=id,name,avatar,skin,color,level,busy&in_arena=eq.true&seen_at=gt.${encodeURIComponent(since())}&order=level.desc&limit=60`);

  // ---------- a challenge from someone ----------
  function incoming(c) {
    if (!G.battlesOpen() || busy()) { rpc('sq_answer', { p_duel: c.id, p_accept: false }).catch(() => {}); return; }
    WB.Sfx.play('unlock');
    const name = String(c.name || 'A walker').slice(0, 24);
    UI.sheet(`<div class="dl-sheet ar-inv"><span class="lbl">Arena challenge</span>
      <canvas class="ar-av" width="88" height="88" data-arav="${esc(c.avatar || 'scavenger')}" data-arsk="${esc(c.skin || '')}" aria-hidden="true"></canvas>
      <h3 id="sheet-title">${esc(name)} challenges you!</h3><p class="fine">Level ${+c.level || 1} · a live duel, battle rules, taking turns.</p>
      <p class="fine ar-left" role="timer" aria-live="off"></p>
      <div class="row"><button class="btn gold" type="button" id="ar-yes" data-autofocus>${WB.icon('sword', 2)}Accept</button><button class="btn ghost" type="button" id="ar-no">Decline</button></div></div>`, (root) => {
      paintHeads(root);
      let left = 60; const tick = setInterval(() => { left--; const el = root.querySelector('.ar-left'); if (el) el.textContent = 'Expires in ' + left + ' s'; if (left <= 0 || !root.isConnected) { clearInterval(tick); if (root.isConnected && left <= 0) UI.closeSheet(); } }, 1000);
      root.querySelector('#ar-no').onclick = () => { clearInterval(tick); WB.Sfx.play('tap'); rpc('sq_answer', { p_duel: c.id, p_accept: false }).catch(() => {}); UI.closeSheet(); };
      root.querySelector('#ar-yes').onclick = async (e) => {
        clearInterval(tick); e.currentTarget.disabled = true; WB.Sfx.play('tap');
        let r; try { r = await rpc('sq_answer', { p_duel: c.id, p_accept: true }); } catch (x) { r = 'gone'; }
        if (r !== 'accepted') { UI.closeSheet(); return UI.toast({ kicker: 'Arena', title: 'That challenge is no longer open.', icon: 'sword', cls: 'msg' }); }
        WB.DuelUI.online('guest', A.channel(c.id), name);
      };
    });
  }

  // ---------- challenging someone ----------
  A.challenge = async (id, name) => {
    name = String(name || 'that walker').slice(0, 24);
    if (!A.on()) return;
    if (!G.battlesOpen()) return UI.toast({ kicker: 'Not yet', title: 'Duels open with battles, at level ' + D.BATTLE_LEVEL + '.', cls: 'msg' });
    if (busy()) return UI.toast({ kicker: 'Arena', title: 'Finish what you’re doing first.', icon: 'sword', cls: 'msg' });
    if (id === T.me()) return;
    let did;
    try { await T.signIn(); if (!listed()) { S().arena = true; WB.Save.queue(); } await A.ping(); did = await rpc('sq_challenge', { p_target: id }); }
    catch (e) {
      const w = why(e);
      return UI.toast({ kicker: 'Arena', title: w === 'offline' ? name + ' isn’t online right now. Challenges reach walkers while Step Quest is open.' : w === 'busy' ? name + ' is in a battle right now. Try again soon.' : w === 'too many' ? 'That’s a lot of challenges. Wait a few minutes.' : w === 'net' ? 'You’re offline. The Arena needs a connection.' : 'Couldn’t send the challenge.', icon: 'sword', cls: 'msg' });
    }
    const me = (wait = { id: did, done: false });
    const stop = (msg) => { if (me.done) return; me.done = true; clearInterval(me.t); if (wait === me) wait = null; if (msg) UI.toast({ kicker: 'Arena', title: msg, icon: 'sword', cls: 'msg' }); };
    UI.sheet(`<div class="dl-sheet"><span class="lbl">Arena</span><h3 id="sheet-title">Challenging ${esc(name)}…</h3>
      <p class="dl-wait" role="status" aria-live="polite">${WB.icon('signal', 2)}Waiting for them to accept</p>
      <button class="btn ghost block" type="button" id="ar-cancel">Cancel</button></div>`, (root) => {
      root.querySelector('#ar-cancel').onclick = () => { WB.Sfx.play('tap'); stop(); rpc('sq_end', { p_duel: did }).catch(() => {}); UI.closeSheet(); };
      const mo = new MutationObserver(() => { if (document.getElementById('sheet').hidden && !me.done) { mo.disconnect(); stop(); rpc('sq_end', { p_duel: did }).catch(() => {}); } });
      mo.observe(document.getElementById('sheet'), { attributes: true });
    });
    const t0 = Date.now();
    me.t = setInterval(async () => {
      if (me.done) return;
      if (Date.now() - t0 > 120e3) { stop(name + ' didn’t answer. Try again later.'); rpc('sq_end', { p_duel: did }).catch(() => {}); return UI.closeSheet(); }
      try {
        const r = await (await T.api('/rest/v1/sq_duels?select=status&id=eq.' + did)).json(), st = r[0] && r[0].status;
        if (me.done) return;
        if (st === 'accepted') { stop(); WB.Sfx.play('unlock'); WB.DuelUI.online('host', A.channel(did), name); }
        else if (!st || st === 'declined' || st === 'cancelled') { stop(name + (st === 'declined' ? ' declined this time.' : ' couldn’t take the challenge.')); UI.closeSheet(); }
      } catch (e) { /* keep waiting */ }
    }, 1500);
  };

  // ---------- the duel channel, through the server (same shape as a phone-to-phone link, 04d-link.js) ----------
  A.channel = (duel) => {
    const ch = { handlers: {}, open: false, closed: false, lastIn: Date.now(), started: Date.now(), last: 0 };
    const me = T.me();
    const fire = (type, data) => (ch.handlers[type] || []).forEach((f) => { try { f(data); } catch (e) { console.error(e); } });
    ch.on = (type, f) => { (ch.handlers[type] = ch.handlers[type] || []).push(f); return ch; };
    let q = Promise.resolve();
    ch.send = (msg) => {
      if (ch.closed) return false;
      q = q.then(() => T.api('/rest/v1/sq_duel_msgs', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ duel, sender: me, body: msg }) })).catch(() => {});
      return true;
    };
    const stop = () => { ch.closed = true; clearInterval(ch.poll); clearInterval(ch.beat); };
    ch.close = () => { if (ch.closed) return; stop(); fire('close'); q.then(() => setTimeout(() => rpc('sq_end', { p_duel: duel }).catch(() => {}), 8000)); };   // a moment for the other phone to read 'bye'
    const lost = () => { if (ch.closed) return; stop(); fire('lost'); rpc('sq_end', { p_duel: duel }).catch(() => {}); };
    let polling = false;
    ch.poll = setInterval(async () => {
      if (ch.closed || polling) return; polling = true;
      try {
        const rows = await (await T.api(`/rest/v1/sq_duel_msgs?select=id,body&duel=eq.${duel}&sender=neq.${me}&id=gt.${ch.last}&order=id.asc&limit=50`)).json();
        for (const r of rows) {
          if (ch.closed) break;
          ch.last = Math.max(ch.last, r.id); ch.lastIn = Date.now();
          if (!ch.open) { ch.open = true; fire('open'); }
          if (r.body && r.body.t && r.body.t !== 'ping') fire('msg', r.body);
        }
      } catch (e) { /* a missed poll: the next one catches up */ } finally { polling = false; }
      const quiet = Date.now() - (ch.open ? ch.lastIn : ch.started);
      if (quiet > (ch.open ? 25e3 : 35e3)) lost();
    }, POLL_MS);
    ch.beat = setInterval(() => ch.send({ t: 'ping' }), 4000);
    ch.send({ t: 'ping' });
    return ch;
  };

  // ---------- the Arena screen ----------
  const head = (r) => `<button class="lb-look" type="button" data-arlook="${esc(r.id)}" aria-label="See ${esc(r.name)}’s walker"><canvas class="ar-av" width="40" height="40" data-arav="${esc(WB.ASSETS.avatars[r.avatar] ? r.avatar : 'scavenger')}" data-arsk="${esc(r.skin || '')}" aria-hidden="true"></canvas></button>`;
  function paintHeads(root) { root.querySelectorAll('canvas[data-arav]').forEach((cv) => WB.paintThumb(cv, { kind: 'av', id: cv.dataset.arav, skin: cv.dataset.arsk || null, head: true, face: 'right' })); }
  A.open = () => {
    if (!A.on()) return;
    if (!G.battlesOpen()) return UI.toast({ kicker: 'Not yet', title: 'Duels open with battles, at level ' + D.BATTLE_LEVEL + '.', cls: 'msg' });
    let timer = 0, rows = null, failed = false;
    UI.sheet(`<div class="dl-sheet ar"><span class="lbl">Duel other walkers</span><h3 id="sheet-title">Arena</h3>
      <label class="ar-avail"><input type="checkbox" id="ar-on" ${A.inArena() ? 'checked' : ''}><span><b>Available for challenges</b><small>Others in the Arena can see you and challenge you while Step Quest is open.</small></span></label>
      <div id="ar-list" aria-live="polite"></div><p class="fine">Live duels with battle rules, taking turns. Your first ${D.DUEL_PAID} duels a day pay coins and XP.</p>
      <button class="btn ghost block" type="button" id="ar-near">${WB.icon('photo', 2)}Duel someone next to you (QR)</button></div>`, (root) => {
      root.querySelector('#ar-near').onclick = () => { WB.Sfx.play('tap'); clearInterval(timer); WB.DuelUI.open({ nearby: true }); };
      const list = root.querySelector('#ar-list'), me = T.me();
      const paint = () => {
        if (!root.isConnected) return clearInterval(timer);
        const others = (rows || []).filter((r) => r.id !== me);
        list.innerHTML = rows == null ? `<p class="fine">${failed ? 'Can’t reach the Arena. Check your connection.' : 'Looking for walkers…'}</p>`
          : !others.length ? `<p class="ar-empty pbox">No one else is in the Arena right now.${A.inArena() ? ' Stay available: a challenge will pop up when someone arrives.' : ' Be available to get challenged when someone arrives.'}</p>`
          : `<span class="lbl">In the Arena now · ${others.length}</span><ul class="ar-ul">${others.map((r) => `<li class="ar-row pbox">${head(r)}<span class="ar-who"><b>${esc(r.name)}</b><small><i class="lb-dot" style="background:${D.isHex(r.color) ? r.color : '#8a84b5'}"></i>Lv ${r.level}${r.busy ? ' · in a battle' : ''}</small></span>
              <button class="btn ${r.busy ? 'ghost' : 'gold'} sm" type="button" data-arch="${esc(r.id)}" data-arname="${esc(r.name)}" ${r.busy ? 'disabled' : ''}>${r.busy ? 'Busy' : 'Challenge'}</button></li>`).join('')}</ul>`;
        list.querySelectorAll('[data-arch]').forEach((b) => (b.onclick = () => { WB.Sfx.play('tap'); A.challenge(b.dataset.arch, b.dataset.arname); }));
        // 3.16.16: tap a walker to see their whole look; Back returns to the Arena
        const look = (id) => { const r = others.find((x) => x.id === id); if (!r) return; WB.Sfx.play('tap'); clearInterval(timer); UI.walkerCard(r, { from: 'arena', back: () => A.open(), backLabel: 'the Arena' }); };
        list.querySelectorAll('[data-arlook]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); look(b.dataset.arlook); }));
        list.querySelectorAll('.ar-row').forEach((li) => (li.onclick = (e) => { if (e.target.closest('button')) return; const b = li.querySelector('[data-arlook]'); if (b) look(b.dataset.arlook); }));
        paintHeads(list);
      };
      const load = async () => { try { await A.ping(); rows = await arenaList(); failed = false; } catch (e) { failed = true; } paint(); };
      root.querySelector('#ar-on').onchange = async (e) => { WB.Sfx.play('tap'); await A.setArena(e.target.checked); load(); };
      paint(); load(); timer = setInterval(load, 8000);
    });
  };
  window.addEventListener('load', () => setTimeout(() => A.ping(), 2500));
})();
