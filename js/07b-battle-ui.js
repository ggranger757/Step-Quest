/* Step Quest — battle screen: 1v1 turn-based fight (plus your pet) rendered over the current world.
   Every rule lives in 05b-battle.js; this file only animates the events it returns, one after another. */
(() => {
  const D = WB.DATA, G = WB.Game, $ = WB.$, S = () => WB.state;
  const BU = (WB.BattleUI = {});
  let cv, ctx, raf = 0, last = 0, busy = false, enc = null, view = null, shown = null, t = 0;
  const sprites = { hero: null, enemy: null, pet: null };
  let fx = [];          // projectiles, explosions, rings, slashes
  let shake = 0;
  // Game Boy / Final Fantasy feel: HP numbers roll and bars drain smoothly, with a pale "damage trail"
  // that catches up a moment later; fighters step forward to act; creatures flash before they strike.
  let disp = null, ghost = null, ghostHold = { hero: 0, enemy: 0, pet: 0 }, hitStop = 0;

  const sleep = (ms) => new Promise((r) => setTimeout(r, WB.reducedMotion() ? Math.min(ms, 160) : ms));
  // every sound a battle can make, decoded when the battle opens so the first hit isn't late
  const BATTLE_SFX = ['walker_attack', 'creature_attack_1', 'creature_attack_2', 'creature_attack_3', 'creature_attack_4', 'creature_attack_5', 'defend', 'shield_block', 'potion', 'battle_loss', 'bow_release', 'wind_blade', 'spell_cast',
    'hit_arrow', 'hit_axe', 'hit_dagger', 'hit_knife', 'hit_mace', 'hit_spear', 'hit_staff', 'hit_star', 'hit_sword', 'projectile_1', 'projectile_2', 'projectile_5',
    'spell_fire', 'spell_frost', 'spell_sun', 'spell_void', 'status_bleed', 'status_burn', 'status_poison', 'status_stun', 'special_drain', 'special_nova', 'special_raid'].map((n) => 'sfx/' + n + '.mp3');
  // potion-use animations (assets/pot/use_*.png): a bubble that bursts, small pops, an orange flare
  const MAGIC_HIT = 'mg/fx_magic_hit.png';   // battle magic striking the creature (assets/mg/fx_magic_hit.png)
  const POT_FX = { bubble: 'pot/use_bubble.png', bubbleInfo: { w: 51, h: 47, n: 8 }, pop: 'pot/use_pop.png', popInfo: { w: 11, h: 11, n: 3 }, burst: 'pot/use_burst.png', burstInfo: { w: 67, h: 48, n: 5 } };
  const VERB = { throw: 'Throw', knife: 'Throw', bow: 'Shoot', gun: 'Shoot', spell: 'Cast' };
  // a creature spell's visuals (see D.CREATURE_MOVES): projectile or impact as { path, info, mode }
  function mvis(spec, part) {
    if (!spec) return null;
    const A = WB.ASSETS, [k, id] = spec.split(':');
    if (k === 'w') { const v = WB.projVis(id); return v && (part === 'proj' ? { path: v.path, info: v.info, mode: v.mode === 'spin' ? 'spin' : 'straight' } : { path: v.boomPath, info: v.boomInfo }); }
    if (k === 'p') return A.fx[id] && { path: 'wp/spell_' + id + '_proj.png', info: A.fx[id], mode: 'straight' };
    if (k === 'b') return A.fx['boom_' + id] && { path: 'wp/spell_' + id + '_boom.png', info: A.fx['boom_' + id] };
    if (k === 'fx') return A.fx[id] && { path: 'wp/' + id + '.png', info: A.fx[id], mode: 'straight' };
    return null;
  }
  const ELEM_SFX = { fire: 'spell_fire', frost: 'spell_frost', void: 'spell_void', nature: 'status_poison', earth: 'hit_mace', shock: 'spell_sun' };
  const FX_SFX = { stun: 'status_stun', drain: 'special_drain', quake: 'hit_mace', burn: 'status_burn', poison: 'status_poison', venom: 'status_poison', weaken: 'spell_void', slow: 'spell_frost', multi: 'hit_axe' };
  // the creature's spell flies from it to you and bursts (also used, bigger, for its special)
  async function enemySpell(big) {
    const st = WB.Battle.st, g = view.world.ground, mg = st.enemy.moves.magic, color = D.ELEM_COLOR[mg[1]] || '#ffffff';
    const pv = mvis(mg[2], 'proj'), bv = mvis(mg[3], 'boom');
    fx.push({ type: 'charge', x: view.ex - 12, y: eY(), color, t: 0, dur: 0.36 });
    await sleep(330);
    WB.Sfx.play('spell_cast');
    if (pv) {
      const dur = 0.36;
      fx.push({ type: 'proj', path: pv.path, info: pv.info, mode: pv.mode, glow: pv.info.w <= 24 ? color : null, trail: color, x0: view.ex - 14, y0: eY(), x1: view.hx + 8, y1: hY(), t: 0, dur, scale: big ? 1.4 : 1 });
      await sleep(dur * 1000 + 10);
    }
    WB.Sfx.play(mg[4] || ELEM_SFX[mg[1]] || 'spell_void');
    if (bv) fx.push({ type: 'boom', path: bv.path, info: bv.info, x: view.hx, y: hY(), t: 0, scale: (bv.info.h > 60 ? 0.7 : 1.2) * (big ? 1.5 : 1), fps: 14 });
    burst(view.hx, hY(), color, big ? 16 : 9);
  }

  BU.challenge = (worldId, force) => {
    if (!force && !G.battlesOpen()) return WB.UI.toast({ kicker: 'Not yet', title: 'Battles unlock at level ' + D.BATTLE_LEVEL + '.', cls: 'msg' });
    if (S().hp < 1) S().hp = 1;
    // a beaten guardian's world offers a rematch: a random fight from that world (G.makeRematch)
    const re = !!S().bosses[worldId];
    if (re && !force && G.rematchesLeft() < 1) return WB.UI.toast({ kicker: 'Rematches', title: 'That’s all ' + D.REMATCH_DAILY + ' rematches for today. More tomorrow!', cls: 'msg' });
    const e = re ? G.makeRematch(worldId) : G.makeEncounter('boss', { world: worldId });
    if (e && BU.open(e, force) !== false && re) { G.useRematch(); WB.bus.emit('state'); }
  };

  // The one door into every fight. Battle mode stays shut until level D.BATTLE_LEVEL (4), whatever called it (a developer force skips this).
  BU.open = (e, force) => {
    if (!force && !G.battlesOpen()) { WB.UI.toast({ kicker: 'Not yet', title: 'Battles unlock at level ' + D.BATTLE_LEVEL + '.', cls: 'msg' }); return false; }
    enc = e;
    const st = WB.Battle.start(e);
    const w = st.world;
    view = { world: w, sceneH: WB.scene(w).h, cam: (S().worldSteps[w.id] || 0) * D.PX_PER_STEP, heroTop: 0, enemyTop: 0, petTop: 0, px: 0 };
    shown = { hero: st.hero.hp, enemy: st.enemy.hp, pet: st.pet ? st.pet.hp : 0, sg: st.sg.hp, gb: false, def: false };
    disp = { ...shown }; ghost = { ...shown };
    sprites.hero = { anim: 'idle', f: 0, once: false, t: 0, adv: 0, advTo: 0, enter: 1.5 };
    sprites.enemy = { anim: 'idle', f: 0, once: false, fade: 1, adv: 0, advTo: 0, enter: 1.5, flash: 0 };
    sprites.pet = st.pet ? { anim: 'idle', f: 0, once: false, flash: 0 } : null;
    // a mob: every creature has its own sprite; the first is drawn as sprites.enemy (front), the rest wait behind
    sprites.foes = st.foes.map((f, i) => ({ id: f.id, anim: 'idle', f: Math.random() * 4, once: false, fade: 1, adv: 0, advTo: 0, enter: 1.5, flash: 0, gone: i === 0 }));
    st.foes.slice(1).forEach((f) => ['idle', 'attack', 'hurt', 'death'].forEach((a) => WB.Assets.get(WB.sheet('cr', f.id, a).path)));
    fx = []; shake = 0; busy = false; tmr = null;
    const el = $('#battle');
    el.innerHTML = `
      <div class="b-stage" id="b-stage">
        <canvas id="b-canvas" aria-hidden="true"></canvas>
        <div class="b-fx" id="b-fx" aria-hidden="true"></div>
        <div class="b-flash" id="b-flash" aria-hidden="true"></div>
        <div class="b-timer" id="b-timer" hidden aria-hidden="true"><span class="bt-k">Your turn</span><span class="bt-bar"><i></i></span><b class="bt-n"></b></div>
      </div>
      <div class="b-intro" id="b-intro" aria-hidden="true"><span class="b-title">Battle<br>Mode</span></div>
      <div class="b-plates"><div class="b-plate mine" id="b-ph"></div><div class="b-plate enemy" id="b-pe"></div></div>
      <div class="b-panel" id="b-panel">
        <div class="b-banner" id="b-banner" hidden></div>
        <p class="b-log" id="b-log" role="status" aria-live="polite"></p>
        <div class="b-actions" id="b-actions"></div>
      </div>`;
    el.hidden = false;
    WB.UI.histPush('battle'); WB.UI.lockScroll('battle', true);
    WB.Sfx.play('encounter');
    // the music starts now, inside the tap that opened the fight (iOS blocks a start from a timer on a player that
    // hasn't been tapped yet), and stays silent until it fades in as the title clears
    WB.Bgm.play('battle', { delay: WB.reducedMotion() ? 0 : 520 });
    WB.Sfx.preload(BATTLE_SFX);
    document.documentElement.classList.add('battling');
    cv = $('#b-canvas'); ctx = cv.getContext('2d', { alpha: false });
    if (WB.view) WB.view.paused = true;
    // preload art
    const pv = WB.projVis(st.weapon.id);
    [WB.sheet('av', S().avatar, 'idle').path, WB.sheet('av', S().avatar, 'attack').path, WB.sheet('cr', e.creature, 'idle').path, e.creature === 'darkfairy' && WB.sheet('cr', 'darkfairy2', 'idle').path, pv.path, pv.boomPath, st.melee.icon, st.shield && st.shield.icon]
      .filter(Boolean).forEach((p) => WB.Assets.get(p));
    if (st.pet) WB.Assets.get(WB.sheet(G.pet(st.pet.id).src, st.pet.id, 'idle').path);
    if (st.special && st.special.unlocked) WB.Assets.get('wp/' + st.special.fx + '.png');
    st.magic.forEach((id) => WB.Assets.get('mg/' + id + '.png'));
    [POT_FX.bubble, POT_FX.pop, POT_FX.burst, MAGIC_HIT].forEach((p) => WB.Assets.get(p));
    for (const mv of [st.enemy.moves, e.creature === 'darkfairy' && D.CREATURE_MOVES.darkfairy2].filter(Boolean)) { const mg = mv.magic; [mvis(mg[2], 'proj'), mvis(mg[3], 'boom')].forEach((v) => v && WB.Assets.get(v.path)); }   // the creature's spell
    if (st.weapon.type === 'spell' || st.weapon.id === 'freeze' || st.weapon.id === 'luna') ['wp/fx_blast.png', 'wp/fx_shatter.png'].forEach((p) => WB.Assets.get(p));   // the special's effect, ready when the gauge fills
    w.layers.forEach((L) => WB.Assets.get(WB.layerPath(w, L[0])));
    resize();
    BU.ro = new ResizeObserver(resize); BU.ro.observe($('#b-stage'));
    $('#b-stage').addEventListener('click', stageTap);
    plates();
    const c = D.CREATURES[e.creature];
    log((e.nemesis ? (e.cutOff ? `You try to slip away, but ${c.name} cuts you off! ` : '') + `Boss battle: ${c.name}. ${D.BOSSES[e.creature].abilityName}: ${D.BOSSES[e.creature].abilityDesc}` : e.boss ? `${c.name}, guardian of ${w.name}, blocks the way!` : e.creature === 'druid' ? 'Wrong answer! The Druid raises his blade. Beat him or he takes all your eggs.' : st.foes.length > 1 ? `A mob of ${st.foes.length}! ${st.foes.map((f) => f.name).join(', ')}. Tap one to pick your target.` : `${c.name} wants a fight!`) +
      (S().hints.battle ? '' : ` Tip: Strike uses your ${st.melee.name}. Your ${st.weapon.name} hits harder but needs to recharge. ${st.shield ? 'Defend while it does.' : 'To defend you need a shield or belt: a Leather Belt is in the Shop.'}`));
    actions();
    last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    // the battle intro: "BATTLE MODE" pops up over the stage for a moment, then the fight begins
    // the panel keeps one height for the whole fight (capped so the stage stays big), so the fighters never jump
    // when Items or gear open; the menu scrolls inside it
    requestAnimationFrame(() => { const pn = $('#b-panel'); if (pn && innerWidth <= innerHeight) { pn.style.height = (innerWidth <= 560 ? Math.min(Math.round(innerHeight * 0.5), Math.max(300, Math.round(innerHeight * 0.38))) : Math.min(pn.offsetHeight, Math.max(260, Math.round(innerHeight * 0.44)))) + 'px'; pn.classList.add('fixed'); } });   // at most ~44% of the screen: the stage gets the rest, and the menu scrolls
    setBusy(true);
    const intro = $('#b-intro');
    intro.classList.add('go');
    setTimeout(() => {
      intro.remove(); if (enc !== e) return;
      if (st.ambush) return runEvents(WB.Battle.ambush());   // it strikes first; your turn (and clock) starts after
      setBusy(false); actions(); startTurn(); const b = $('#b-actions button:not([disabled])'); if (b) b.focus({ preventScroll: true });
    }, WB.reducedMotion() ? 700 : 1000);
    if (e.nemesis) setTimeout(() => { if (WB.Battle.st && !WB.Battle.st.over && view) bubble(WB.pick(D.BOSSES[e.creature].lines.intro)); }, 1300);
    if (e.rival) setTimeout(() => { if (WB.Battle.st && !WB.Battle.st.over && view) bubble(WB.Battle.rivalLine(WB.pick(D.RIVAL.lines.intro), WB.Battle.st)); }, 1300);
  };

  function resize() {
    const stg = $('#b-stage'); if (!stg || !view) return;   // the battle screen is already gone
    const r = stg.getBoundingClientRect();
    if (!r.width) return;
    const g = view.world.ground;
    // show ~240 native px across so the fighters (and your pet) fit with room to breathe. On tall portrait
    // screens that is taller than the art, so the sky is extended upward (see draw).
    view.H = Math.round(Math.max(150, r.height * 240 / r.width));
    view.top = Math.min(g + 26 - view.H, view.sceneH - view.H);
    if (view.H <= view.sceneH) view.top = Math.max(0, view.top);
    view.scale = r.height / view.H;
    view.W = Math.ceil(r.width / view.scale);
    cv.width = view.W; cv.height = view.H;
    cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
    ctx.imageSmoothingEnabled = false;
    view.hx = Math.round(view.W * (sprites.pet ? 0.32 : 0.27)); view.ex = Math.round(view.W * 0.74);
    view.px = view.hx - 34;
  }
  const toCss = (x, y) => ({ x: x * view.scale, y: (y - view.top) * view.scale });
  // the middle of each fighter's body (flying and tall creatures aren't hit at ankle height)
  const eY = () => { const g = view.world.ground; return Math.round(((view.enemyTop || g - 40) + g) / 2); };
  const hY = () => { const g = view.world.ground; return Math.round(((view.heroTop || g - 40) + g) / 2); };

  function loop(now) {
    let dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (hitStop > 0) { hitStop -= dt; dt = 0; }   // a heavy hit freezes the frame for a beat
    t += dt;
    draw(dt);
    rollHp(Math.min(0.1, (now - (loop.p || now)) / 1000)); tickTimer(now - (loop.p || now)); loop.p = now;
    if (!$('#battle').hidden) raf = requestAnimationFrame(loop);
  }
  // HP numbers count toward the real value; the pale trail waits, then drains after it
  function rollHp(dt) {
    if (!disp || !$('#b-ph')) return;
    for (const k of ['hero', 'enemy', 'pet']) {
      const to = shown[k], d = to - disp[k];
      if (Math.abs(d) > 0.01) disp[k] += Math.sign(d) * Math.min(Math.abs(d), Math.max(12, Math.abs(d) * 5) * dt);
      if (to >= ghost[k]) { ghost[k] = disp[k]; ghostHold[k] = 0.35; }
      else if ((ghostHold[k] -= dt) <= 0) ghost[k] = Math.max(to, ghost[k] - Math.max(10, (ghost[k] - to) * 3) * dt);
    }
    paintBars();
  }
  function paintBars() {
    const st = WB.Battle.st; if (!st) return;
    const set = (sel, cur, g, max) => {
      const el = document.querySelector(sel); if (!el) return;
      const pct = (v) => Math.max(0, Math.min(100, (v / max) * 100)) + '%';
      el.querySelector('i').style.width = pct(cur); el.querySelector('b').style.width = pct(g);
      el.classList.toggle('low', cur / max < 0.3);
      const n = el.parentElement.querySelector('[data-hpn]'); if (n) n.textContent = n.dataset.hpn === 'pet' ? (shown.pet <= 0 && cur < 0.5 ? 'KO' : Math.max(0, Math.round(cur))) : Math.max(0, Math.round(cur)) + ' / ' + max;
    };
    set('#b-pe .bar', disp.enemy, ghost.enemy, st.enemy.max);
    set('#b-ph .pl-main .bar', disp.hero, ghost.hero, st.hero.max);
    if (st.pet) set('#b-ph .pl-pet .bar', disp.pet, ghost.pet, st.pet.max);
  }
  // a sprite frame lit up white (creatures flash before they act, and when they fall)
  const lit = document.createElement('canvas'), litX = lit.getContext('2d');
  function drawLit(img, sh, f, dx, dy, sc, flip, a) {
    const sz = Math.ceil(sh.fs * sc);
    if (lit.width !== sz || lit.height !== sz) { lit.width = sz; lit.height = sz; } else litX.clearRect(0, 0, sz, sz);
    litX.imageSmoothingEnabled = false; litX.globalCompositeOperation = 'source-over';
    WB.drawFrame(litX, img, sh, f, 0, 0, sc, flip);
    litX.globalCompositeOperation = 'source-atop'; litX.fillStyle = 'rgba(255,255,255,' + a + ')'; litX.fillRect(0, 0, sz, sz);
    ctx.drawImage(lit, Math.round(dx), Math.round(dy));
  }
  // step a fighter forward (FF-style) and back again
  const ease = (sp, dt) => { sp.adv += (sp.advTo - sp.adv) * Math.min(1, dt * 14); if (sp.enter > 0) sp.enter = Math.max(0, sp.enter - dt * 2.2); };
  const stepIn = async (sp, px, ms = 160) => { sp.advTo = px; await sleep(ms); };
  const stepBack = (sp) => { sp.advTo = 0; };
  function step(sp, sh, dt, fps) {
    sp.f += dt * fps;
    if (sp.f >= sh.n) {
      if (sp.once) {
        if (sp.anim === 'death' || sp.anim === 'down') { sp.f = sh.n - 1; return; }
        sp.anim = 'idle'; sp.once = false; sp.f = 0;
      } else sp.f = sp.f % sh.n;
    }
  }
  // sprite top (head) in native px, from the frame's figure box
  const topOf = (sh, dy, sc) => dy + ((sh.box ? sh.box[1] : sh.fs * 0.3) * sc);

  function draw(dt) {
    const W = view.W, H = view.H, g = view.world.ground, s = S(), st = WB.Battle.st;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b0a1a'; ctx.fillRect(0, 0, W, H);
    const sx = shake > 0 ? Math.round((Math.random() - 0.5) * shake * 6) : 0;
    shake = Math.max(0, shake - dt * 2.5);
    ctx.translate(sx, -view.top);
    if (view.top < 0) {   // extend the sky: stretch the top row of the back layer
      const sky = WB.Assets.ok(WB.layerPath(view.world, view.world.layers[0][0]));
      if (sky) ctx.drawImage(sky, 0, 0, sky.width, 1, -8, view.top, W + 16, -view.top + 1);
    }
    WB.drawLayers(ctx, view.world, view.cam, t, W);
    // ground shadows
    ctx.fillStyle = 'rgba(5,4,15,0.35)';
    ctx.beginPath(); ctx.ellipse(view.hx, g, 20, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(view.ex, g, 26, 5, 0, 0, Math.PI * 2); ctx.fill();
    // pet (behind you)
    const ps = sprites.pet;
    if (ps && st && st.pet) {
      const pdef = G.pet(st.pet.id), psh = WB.sheet(pdef.src, st.pet.id, ps.anim === 'hurt' ? 'hurt' : 'idle'), pimg = WB.Assets.ok(psh.path);
      if (pimg) {
        step(ps, psh, dt, 7);
        const k = pdef.scale || 1, box = psh.box || [0, 0, psh.fs, psh.fs], f = Math.min(psh.n - 1, Math.floor(ps.f));
        const ko = st.pet.hp <= 0, hop = pdef.hop && !ko ? Math.abs(Math.sin(t * 2)) * 2 : 0;
        if (ps.lunge > 0) ps.lunge = Math.max(0, ps.lunge - dt * 2.4);   // an attacking pet darts at the creature and back
        const dx = view.px - (box[0] + box[2] / 2) * k + (ps.lunge > 0 ? Math.sin((1 - ps.lunge) * Math.PI) * (view.ex - view.px - 40) : 0), dy = g - (box[1] + box[3]) * k + 1 - hop;
        ctx.fillStyle = 'rgba(5,4,15,0.3)'; ctx.beginPath(); ctx.ellipse(view.px, g, Math.max(6, box[2] * k / 2), 3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = ko ? 0.35 : ps.flash > 0 && Math.floor(t * 20) % 2 ? 0.4 : 1;
        WB.drawFrame(ctx, pimg, psh, f, dx, dy, k, psh.face !== 'right');
        ctx.globalAlpha = 1;
        ps.flash = Math.max(0, ps.flash - dt);
        view.petTop = topOf(psh, dy, k);
      }
    }
    // hero (on a Strike the equipped melee weapon pops up over the head instead of being drawn in the hand)
    // 3.16.0: a Holoillusionist holds the Reality Veil bubble while the creature is lost in it
    let lateHero = null;
    const veilOn = !!(st && st.omni && st.omni.cls === 'holoillusionist' && st.enemy.confused > 0 && st.enemy.hp > 0);
    const hs = sprites.hero, hsh = WB.sheet('av', s.avatar, hs.anim === 'down' ? 'death' : hs.anim === 'idle' && veilOn ? 'reality_veil_hold' + veilSuffix() : hs.anim), himg = WB.Assets.ok(hsh.path);
    if (himg) {
      step(hs, hsh, dt, hs.anim === 'idle' && !veilOn ? 7 : 12);
      ease(hs, dt);
      const sz = hsh.fs * hsh.scale, f = Math.min(hsh.n - 1, Math.floor(hs.f)), dx = view.hx - sz / 2 + hs.adv - Math.round(Math.pow(Math.min(1, hs.enter), 2) * view.W * 0.5), dy = g - sz + hsh.scale;
      if (st && st.hero.clone > 0) {   // the Illusion Ring's copy, a step behind and shimmering
        ctx.globalAlpha = 0.86 + 0.1 * Math.sin(t * 6);   // 3.16.4: a true copy of you, same colors, just a faint shimmer
        WB.drawFrame(ctx, WB.recolor(himg, hsh.path, s.skin), hsh, f, dx - 22, dy, hsh.scale);
        if (st.hero.clone > 1) WB.drawFrame(ctx, WB.recolor(himg, hsh.path, s.skin), hsh, f, dx + 22, dy, hsh.scale);
      }
      let homeA = 1;
      if (hs.phase) {   // 3.16.4 Phase: dissolve, stream through the creature, re-form on its far side, then back home
        const k = (performance.now() - hs.phase.t0) / 1000 / PHASE_T, psh = WB.sheet('av', s.avatar, 'phase'), pimg = WB.recolor(himg, psh.path, s.skin), psz = psh.fs * psh.scale;
        if (k >= 1) hs.phase = null;
        else {
          homeA = 0;
          const fx0 = view.hx - psz / 2, far = view.ex + 46 - psz / 2, gy = g - psz + psh.scale;
          // [x, frame, flip]: frames 0-3 dissolve, 4-7 a nanobot stream, 8-11 re-form
          let x, fr, flip = false;
          if (k < 0.14) { x = fx0; fr = Math.floor(k / 0.14 * 4); }
          else if (k < 0.34) { const q = (k - 0.14) / 0.2; x = WB.lerp(fx0, far, q); fr = 4 + Math.floor(q * 8) % 4; if (!reducedFx && Math.random() < 0.7) fx.push({ type: 'spark', x: x + psz / 2, y: gy + psz * 0.6 + Math.random() * 20 - 10, vx: -30, vy: -10 + Math.random() * 20, life: 0.35, t: 0, color: '#ff4fd8', size: 2 }); }
          else if (k < 0.52) { x = far; fr = 8 + Math.min(3, Math.floor((k - 0.34) / 0.18 * 4)); flip = true; }
          else if (k < 0.64) { x = far; fr = 3 - Math.min(3, Math.floor((k - 0.52) / 0.12 * 4)); flip = true; }
          else if (k < 0.8) { x = fx0; fr = 4 + Math.floor(k * 40) % 4; }
          else { x = fx0; fr = 8 + Math.min(3, Math.floor((k - 0.8) / 0.2 * 4)); }
          const lx = x, lfr = fr, lflip = flip;
          lateHero = () => { ctx.globalAlpha = 1; WB.drawFrame(ctx, pimg, psh, lfr, lx, gy, psh.scale, lflip); };
        }
      }
      if (hs.drop) {   // 3.16.3 Tumbling: out through a portal, down on top of the creature, blink back home
        const k = (performance.now() - hs.drop.t0) / 1000 / DROP_T;   // wall clock, so the landing matches the hit
        if (k >= 1) hs.drop = null;
        else {
          homeA = k < 0.12 ? 1 - k / 0.12 : k < 0.82 ? 0 : (k - 0.82) / 0.18;
          const fimg = WB.recolor(himg, hsh.path, s.skin), fsh = hsh, ff = f, fsz = sz, fsc = hsh.scale;
          lateHero = () => {
            if (k < 0.12 || k >= 0.82) return;
            const land = (view.enemyTop || g - 40) + 8, top = land - 120;
            const q = Math.min(1, (k - 0.12) / 0.3), y = k < 0.42 ? top + (land - top) * q * q : land - Math.abs(Math.sin((k - 0.42) * 14)) * 3 * (1 - (k - 0.42) / 0.3);
            ctx.globalAlpha = k > 0.72 ? 1 - (k - 0.72) / 0.1 : 1;
            if (k < 0.42) WB.drawFrame(ctx, fimg, fsh, ff, view.ex - fsz / 2 - 4, y - fsz + fsc, fsc);   // tumbling through the air
            else { const ish = WB.sheet('av', s.avatar, 'idle'), isz = ish.fs * ish.scale; WB.drawFrame(ctx, fimg, ish, Math.floor(t * 8) % ish.n, view.ex - isz / 2 - 4, y - isz + ish.scale, ish.scale); }   // standing on it
            ctx.globalAlpha = 1;
          };
        }
      }
      if (st && hs.nshield) drawNanoShield(view.hx + 22, g - 30, t);   // UI-side flags: the engine may already have used them up this round
      if (st && (hs.consOn || hs.cons)) drawConstruct(view.hx + 30 + (hs.cons ? hs.cons.dx || 0 : 0), g - 6, t, hs.cons);
      ctx.globalAlpha = (hs.anim === 'down' ? 0.6 : 1) * homeA;
      WB.drawFrame(ctx, WB.recolor(himg, hsh.path, s.skin), hsh, f, dx, dy, hsh.scale);
      if (st && st.hero.defend && st.shield) {   // shield (or belt) raised in front while defending
        const si = WB.Assets.ok(st.shield.icon); if (si) ctx.drawImage(si, Math.round(view.hx + 6), Math.round(g - sz * 0.42 - si.height / 2));
      }
      ctx.globalAlpha = 1;
      view.heroTop = topOf(WB.sheet('av', s.avatar, 'idle'), dy, hsh.scale);
    }
    // a mob: the creatures waiting behind the front one (smaller, a step back)
    if (st && sprites.foes) {
      let k = 0;
      for (const sp of sprites.foes) {
        if (sp.gone) continue;
        const sh = WB.sheet('cr', sp.id, sp.anim), img = WB.Assets.ok(sh.path) || WB.Assets.ok(WB.sheet('cr', sp.id, 'idle').path);
        const x = view.ex + 30 + k * 24; k++; sp.x = x;
        if (!img) continue;
        const ish = WB.Assets.ok(sh.path) ? sh : WB.sheet('cr', sp.id, 'idle');
        step(sp, ish, dt, sp.anim === 'idle' ? 7 : 11); ease(sp, dt);
        const sc = (D.CREATURES[sp.id].scale || 1) * 0.8, sz = ish.fs * sc, f = Math.min(ish.n - 1, Math.floor(sp.f)), dy = g - sz + 1;
        const dx = x - sz / 2 - Math.round(sp.adv) + Math.round(Math.pow(Math.min(1, sp.enter), 2) * view.W * 0.5);
        if (sp.anim === 'death') { sp.fade = Math.max(0, sp.fade - dt * 1.2); if (sp.fade <= 0) sp.gone = true; }
        ctx.fillStyle = 'rgba(5,4,15,0.3)'; ctx.beginPath(); ctx.ellipse(x, g, 18, 4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.92 * sp.fade;
        const flip = ish.face !== 'left';
        if (sp.flash > 0 && Math.floor(sp.flash * 16) % 2 === 0) drawLit(img, ish, f, dx, dy, sc, flip, 0.9);
        else WB.drawFrame(ctx, img, ish, f, dx, dy, sc, flip);
        sp.flash = Math.max(0, (sp.flash || 0) - dt);
        ctx.globalAlpha = 1;
      }
    }
    // creature
    const es = sprites.enemy, eid = es.id || enc.creature, cdef = D.CREATURES[eid];
    const esh = WB.sheet('cr', eid, es.anim), eimg = WB.Assets.ok(esh.path);
    if (eimg) {
      step(es, esh, dt, es.anim === 'idle' ? 7 : es.anim === 'transform' ? 9 : 11);
      const sc = (cdef.scale || 1) * (st && st.enemy.boss ? 1.25 : 1), sz = esh.fs * sc, f = Math.min(esh.n - 1, Math.floor(es.f)), dy = g - sz + 1;
      if (es.run) { es.runX = (es.runX || 0) + dt * 220; es.fade = Math.max(0, 1 - es.runX / 160); }   // running off the stage
      ease(es, dt);
      // Reality Veil drags it across the field into your bubble (and lets it go when the illusion ends)
      es.pull = (es.pull || 0) + ((veilOn ? Math.max(0, view.ex - view.hx - 14) : 0) - (es.pull || 0)) * Math.min(1, dt * (veilOn ? 2.2 : 3));
      const ex0 = view.ex; view.ex += Math.round(es.runX || 0) - Math.round(es.adv) - Math.round(es.pull) + Math.round(Math.pow(Math.min(1, es.enter), 2) * view.W * 0.5);
      if (es.anim === 'death') es.fade = Math.max(0, es.fade - dt * (es.f >= esh.n - 1 ? 1.4 : 0.35));
      es.vA = (es.vA || 0) + ((es.vanish ? 1 : 0) - (es.vA || 0)) * Math.min(1, dt * 7);   // 3.16.3 Void Barrage: swallowed by a portal
      const efade = es.fade * (1 - es.vA);
      if (es.vA > 0.02) {
        ctx.save(); ctx.globalAlpha = Math.min(1, es.vA * 1.4) * (0.75 + 0.25 * Math.sin(t * 9)); ctx.fillStyle = '#1a0830'; ctx.strokeStyle = '#c58bff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(view.ex, g - sz * 0.4, 6 + sz * 0.3 * es.vA, 10 + sz * 0.42 * es.vA, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ff4fa8'; for (let i = 0; i < 6; i++) { const a = t * 5 + i * 1.05; ctx.fillRect(Math.round(view.ex + Math.cos(a) * sz * 0.22 * es.vA), Math.round(g - sz * 0.4 + Math.sin(a) * sz * 0.32 * es.vA), 2, 2); }
        ctx.restore();
      }
      ctx.globalAlpha = efade;
      const E = st && st.enemy;
      if (E && E.charging) { ctx.save(); ctx.globalAlpha = 0.25 + 0.2 * Math.sin(t * 10); ctx.fillStyle = '#ff6b5b'; ctx.beginPath(); ctx.ellipse(view.ex, g - sz * 0.35, sz * 0.45, sz * 0.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); ctx.globalAlpha = efade; }
      const eflip = es.anim === 'flee' ? false : es.run ? esh.face === 'left' : esh.face !== 'left';
      if (es.anim === 'death') {   // it sinks away in pixel rows, lit white, like an old handheld RPG
        const k = 1 - es.fade, cut = Math.round(sz * k);
        ctx.save(); ctx.beginPath(); ctx.rect(view.ex - sz, dy - 4, sz * 2, sz - cut + 4); ctx.clip();
        drawLit(eimg, esh, f, view.ex - sz / 2, dy + cut * 0.3, sc, eflip, Math.min(0.85, 0.3 + k));
        ctx.restore();
        if (!reducedFx && es.fade > 0 && Math.random() < 0.8) fx.push({ type: 'spark', x: view.ex - sz * 0.3 + Math.random() * sz * 0.6, y: g - (sz - cut) * Math.random(), vx: 0, vy: -30, life: 0.5, t: 0, color: Math.random() < 0.5 ? '#ffffff' : '#c7b8ff', size: 2 });
      } else if (es.flash > 0 && Math.floor(es.flash * 16) % 2 === 0) drawLit(eimg, esh, f, view.ex - sz / 2, dy, sc, eflip, 0.9 * (1 - es.vA));
      else if (efade > 0.01) WB.drawFrame(ctx, eimg, esh, f, view.ex - sz / 2, dy, sc, eflip);
      es.flash = Math.max(0, (es.flash || 0) - dt);
      if (E && E.freeze > 0) { ctx.globalAlpha = 0.35; ctx.fillStyle = '#9fe8ff'; ctx.fillRect(view.ex - sz * 0.3, g - sz * 0.75, sz * 0.6, sz * 0.75); }
      if (E && (E.ward || E.brace) && es.fade > 0) {   // its defences, visible
        ctx.save(); ctx.globalAlpha = 0.55 + 0.25 * Math.sin(t * 6); ctx.strokeStyle = E.ward ? '#c58bff' : '#ff9a3d'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(view.ex, g - sz * 0.38, sz * 0.42, sz * 0.48, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      }
      if (E && E.stun > 0 && es.vA < 0.5) { ctx.fillStyle = '#ff9a3d'; for (let i = 0; i < 3; i++) { const a = t * 4 + i * 2.1; ctx.fillRect(Math.round(view.ex + Math.cos(a) * 10), Math.round(topOf(esh, dy, sc) - 4 + Math.sin(a) * 3), 2, 2); } }
      ctx.globalAlpha = 1;
      view.enemyTop = topOf(WB.sheet('cr', eid, 'idle'), dy, sc);
      if (lateHero) { lateHero(); lateHero = null; }
      if (E && es.fade > 0 && es.anim !== 'death' && st.foes && st.foes.filter((x) => x.hp > 0).length > 1) {   // your target in a mob: a bobbing gold arrow
        const ay = Math.round(view.enemyTop - 9 + Math.sin(t * 5) * 1.5), ax = Math.round(view.ex);
        ctx.fillStyle = '#1a1030'; ctx.fillRect(ax - 4, ay - 1, 9, 2); ctx.fillRect(ax - 3, ay + 1, 7, 2); ctx.fillRect(ax - 2, ay + 3, 5, 1); ctx.fillRect(ax - 1, ay + 4, 3, 2);
        ctx.fillStyle = '#ffd166'; ctx.fillRect(ax - 3, ay, 7, 1); ctx.fillRect(ax - 2, ay + 1, 5, 2); ctx.fillRect(ax - 1, ay + 3, 3, 1); ctx.fillRect(ax, ay + 4, 1, 1);
      }
      if (E && E.nemesis && E.halved && E.ability === 'enrage' && es.fade > 0 && !reducedFx && Math.random() < dt * 18) fx.push({ type: 'spark', x: view.ex - sz * 0.2 + Math.random() * sz * 0.4, y: g - Math.random() * sz * 0.6, vx: 0, vy: -40, life: 0.6, t: 0, color: Math.random() < 0.5 ? '#ff6b3d' : '#ff9a3d', size: 2 });
      view.ex = ex0;
    }
    // effects
    for (const e of fx) {
      e.t += dt;
      if (e.t < 0) continue;   // staggered effects wait their turn
      if (e.type === 'charge') {   // a spell gathering: sparks spiral in, a glow swells
        const k = Math.min(1, e.t / e.dur);
        ctx.save(); ctx.fillStyle = e.color;
        for (let i = 0; i < 8; i++) { const a = i * 0.785 + e.t * 9, r = 18 * (1 - k) + 2; ctx.globalAlpha = 0.5 + 0.5 * k; ctx.fillRect(Math.round(e.x + Math.cos(a) * r), Math.round(e.y + Math.sin(a) * r), 2, 2); }
        ctx.globalAlpha = 0.25 + 0.45 * k; ctx.beginPath(); ctx.arc(e.x, e.y, 2 + 6 * k, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.9; ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(e.x - 1), Math.round(e.y - 1), 2, 2);
        ctx.restore();
        if (k >= 1) e.done = true;
        continue;
      }
      if (e.type === 'pixproj') {   // a pet's pixel projectile: drawn pixel by pixel from its pattern
        const k = Math.min(1, e.t / e.dur), x = Math.round(WB.lerp(e.x0, e.x1, k)), y = Math.round(WB.lerp(e.y0, e.y1, k) - (e.p.arc ? Math.sin(k * Math.PI) * 14 : 0) + (e.p.wob ? Math.sin(e.t * 30) * 1.5 : 0));
        const rows = e.p.px, hh = rows.length, ww = rows[0].length;
        for (let j = 0; j < hh; j++) for (let i = 0; i < ww; i++) { const ch = rows[j][i]; if (ch === '.') continue; ctx.fillStyle = e.p.c[ch]; ctx.fillRect(x - ww + i * 2, y - hh + j * 2, 2, 2); }   // 2x pixels: chunky enough to read on a phone
        if (!reducedFx && Math.random() < 0.6) fx.push({ type: 'spark', x: x - (ww >> 1), y: y + (Math.random() * 2 - 1), vx: -20, vy: 0, life: 0.25, t: 0, color: e.p.c[Object.keys(e.p.c)[0]], size: 1 });
        if (k >= 1) e.done = true;
        continue;
      }
      if (e.type === 'spark') {   // a pixel of magic drifting and fading
        const k = e.t / e.life; if (k >= 1) { e.done = true; continue; }
        e.x += e.vx * dt; e.y += e.vy * dt; e.vy += 30 * dt;
        ctx.save(); ctx.globalAlpha = 1 - k; ctx.fillStyle = e.color; ctx.fillRect(Math.round(e.x), Math.round(e.y), e.size || 2, e.size || 2); ctx.restore();
        continue;
      }
      if (e.type === 'proj') {
        if (e.trail && !reducedFx && Math.random() < 0.7) { const k0 = Math.min(1, e.t / e.dur); fx.push({ type: 'spark', x: WB.lerp(e.x0, e.x1, k0) - 4, y: WB.lerp(e.y0, e.y1, k0) + (Math.random() * 6 - 3), vx: (e.x1 < e.x0 ? 1 : -1) * (20 + Math.random() * 30), vy: Math.random() * 20 - 10, life: 0.35, t: 0, color: Math.random() < 0.3 ? '#ffffff' : e.trail }); }
        const k = Math.min(1, e.t / e.dur), x = WB.lerp(e.x0, e.x1, k);
        const y = WB.lerp(e.y0, e.y1, k) - (e.mode === 'arc' ? Math.sin(k * Math.PI) * 16 : e.mode === 'spin' ? Math.sin(k * Math.PI) * 6 : 0);
        const im = WB.Assets.ok(e.path), info = e.info;
        if (im) {
          ctx.save(); ctx.translate(Math.round(x), Math.round(y));
          if (e.mode === 'spin') ctx.rotate(e.t * 22);
          if (e.x1 < e.x0 && e.mode !== 'spin') ctx.scale(-1, 1);   // the creature's spells fly the other way
          if (e.glow) { ctx.globalAlpha = 0.35; ctx.fillStyle = e.glow; ctx.beginPath(); ctx.ellipse(0, 0, info.w * 0.6, info.h * 0.7, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
          const w = e.mode === 'spin' ? im.width : info.w, h = e.mode === 'spin' ? im.height : info.h, fr = e.mode === 'spin' ? 0 : Math.floor(e.t * 14) % info.n, k2 = e.scale || 1;
          ctx.drawImage(im, fr * w, 0, w, h, -Math.round(w * k2 / 2), -Math.round(h * k2 / 2), w * k2, h * k2);
          ctx.restore();
        }
        if (k >= 1) e.done = true;
      } else if (e.type === 'boom') {
        const im = WB.Assets.ok(e.path), info = e.info, fr = Math.floor(e.t * (e.fps || 16));
        if (fr >= info.n) e.done = true;
        else if (im) { const sc = e.scale || (info.h > 90 ? 0.6 : 1); ctx.drawImage(im, fr * info.w, 0, info.w, info.h, Math.round(e.x - info.w * sc / 2), Math.round(e.y - info.h * sc / 2), info.w * sc, info.h * sc); }
      } else if (e.type === 'vbomb') {   // 3.16.3 Portal Summon: a void bomb lobbed out of a portal
        const k = Math.min(1, e.t / e.dur), x = WB.lerp(e.x0, e.x1, k), y = WB.lerp(e.y0, e.y1, k) - Math.sin(k * Math.PI) * 38;
        ctx.save(); ctx.translate(Math.round(x), Math.round(y));
        ctx.fillStyle = '#c58bff'; ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
        ctx.fillStyle = '#16101f'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff4fa8'; ctx.fillRect(-2, -2, 2, 2); ctx.fillStyle = '#7a6a8f'; ctx.fillRect(2, -8, 2, 3);
        ctx.fillStyle = Math.floor(e.t * 24) % 2 ? '#ffe27a' : '#ff6b5b'; ctx.fillRect(3, -10, 2, 2);
        ctx.restore();
        if (!reducedFx && Math.random() < 0.6) fx.push({ type: 'spark', x: x - 3, y: y - 8, vx: -20 + Math.random() * 10, vy: -10 - Math.random() * 20, life: 0.3, t: 0, color: Math.random() < 0.5 ? '#ffe27a' : '#c58bff', size: 2 });
        if (k >= 1) { e.done = true; fx.push({ type: 'boom', path: 'wp/fx_blast.png', info: WB.ASSETS.fx.fx_blast, x: e.x1, y: e.y1, t: 0, scale: 1.6, fps: 14 }); burst(e.x1, e.y1, '#c58bff', 18); shake = Math.max(shake, 1.2); }
      } else if (e.type === 'vbeast') {   // 3.16.3 Portal Summon: a beast from the void comes out of a portal and attacks
        const pd = G.pet(e.id), sh = pd && WB.sheet(pd.src || 'pet', e.id, 'idle'), im = sh && WB.Assets.ok(sh.path);
        if (e.t > e.dur) { e.done = true; continue; }
        const px = view.ex - 58, open = Math.min(1, e.t / 0.2, (e.dur - e.t) / 0.25);
        ctx.save(); ctx.globalAlpha = 0.9 * open; ctx.fillStyle = '#1a0830'; ctx.strokeStyle = '#c58bff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(px, g - 16, 4 + 10 * open, 4 + 18 * open, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
        if (im && e.t > 0.15 && e.t < e.dur - 0.15) {
          const k = pd.scale || 1, box = sh.box || [0, 0, sh.fs, sh.fs], fr = Math.floor(e.t * 10) % sh.n;
          let lung = 0; for (const at of e.hits) { const q = (e.t - at + 0.12) / 0.3; if (q > 0 && q < 1) lung = Math.max(lung, Math.sin(q * Math.PI)); }
          const out = Math.min(1, (e.t - 0.15) / 0.2, (e.dur - 0.15 - e.t) / 0.2);
          const bx = px + 6 + out * 12 + lung * (view.ex - px - 30);
          ctx.save(); ctx.globalAlpha = out;
          ctx.fillStyle = '#c58bff'; ctx.globalAlpha = 0.3 * out; ctx.beginPath(); ctx.ellipse(bx, g - box[3] * k * 0.45, box[2] * k * 0.65, box[3] * k * 0.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = out;
          WB.drawFrame(ctx, im, sh, fr, bx - (box[0] + box[2] / 2) * k, g - (box[1] + box[3]) * k + 1 - lung * 6, k, sh.face !== 'right');
          ctx.restore();
        }
      } else if (e.type === 'ring') {
        const k = e.t / 0.6; if (k >= 1) { e.done = true; continue; }
        ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = e.color; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(e.x, e.y, 10 + k * 22, 14 + k * 26, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      } else if (e.type === 'slash') {
        const k = e.t / 0.25; if (k >= 1) { e.done = true; continue; }
        ctx.save(); ctx.globalAlpha = 1 - k; ctx.fillStyle = e.color || '#ffffff';
        for (let i = 0; i < 3; i++) ctx.fillRect(Math.round(e.x - 12 + i * 8 + k * 6), Math.round(e.y - 14 + i * 9), 10, 2);
        ctx.restore();
      } else if (e.type === 'bolt') {   // something bouncing back across the stage (ward, reversed hit, counter)
        const k = Math.min(1, e.t / 0.3), x = WB.lerp(e.x0, e.x1, k);
        ctx.save(); ctx.fillStyle = e.color; ctx.globalAlpha = 1 - k * 0.3;
        ctx.fillRect(Math.round(x - 4), Math.round(e.y - 1), 8, 3); ctx.fillRect(Math.round(x - 1), Math.round(e.y - 3), 3, 7); ctx.restore();
        if (k >= 1) e.done = true;
      }
    }
    fx = fx.filter((e) => !e.done);
  }

  // ---------- UI pieces ----------
  const pctw = (v, max) => Math.max(0, Math.min(100, (v / max) * 100));
  function bar(cur, g, max, cls) { return `<span class="bar ${cls} ${cur / max < 0.3 ? 'low' : ''}"><b style="width:${pctw(g, max)}%"></b><i style="width:${pctw(cur, max)}%"></i></span>`; }
  function plates() {
    const st = WB.Battle.st, h = st.hero, e = st.enemy, p = st.pet;
    const est = [e.poison > 0 && 'Poisoned', e.burn > 0 && 'Burning', e.bleed > 0 && 'Cursed', e.freeze > 0 && 'Frozen', e.stun > 0 && 'Stunned',
      e.drain > 0 && 'Drained', e.weaken > 0 && 'Weakened', e.sunder > 0 && 'Sundered', e.brace && 'Bracing', e.ward && 'Ward up', e.charging && 'Charging!', e.nemesis && e.halved && e.ability === 'enrage' && 'Enraged'].filter(Boolean);
    const hst = [h.defend && 'Defending', h.guard > 0 && 'Guarded', h.harden > 0 && 'Hard block', h.autoGuard > 0 && 'On guard', h.spikes > 0 && 'Spiked shield', h.fury > 0 && 'Fury', h.reflect && 'Mirror', h.poison > 0 && 'Poisoned', h.venom > 0 && 'Venom · ' + h.venom + (h.venom > 1 ? ' turns' : ' turn'), h.burn > 0 && 'Burning', h.weak > 0 && 'Weakened', h.stun > 0 && 'Stunned', h.clone > 0 && 'Copy ×' + h.clone, h.tome > 0 && 'Magic +' + Math.round(D.BOOK_BONUS * 100) + '%', h.twice > 0 && 'Lucky ×' + h.twice, h.dodge > 0 && 'Dodge ×' + h.dodge].filter(Boolean);
    const plate = (name, lvl, cur, g, max, tags, cls) => `<div class="pl-main"><span class="pl-name">${WB.esc(name)}</span>${bar(cur, g, max, cls)}<div class="pl-bot"><span class="lbl">${lvl}</span><span class="lbl" data-hpn="1">${Math.max(0, Math.round(cur))} / ${max}</span></div></div><span class="lbl tags">${tags.join(' · ')}</span>`;
    $('#b-pe').innerHTML = plate(e.name, `Lv ${e.lvl}${e.boss ? ' · Guardian' : e.nemesis ? ' · Boss' : ''}`, disp.enemy, ghost.enemy, e.max, est, 'ehp');
    const rest = (st.foes || []).filter((f) => f !== e && f.hp > 0);   // the rest of a mob, waiting their turn
    if (rest.length) {   // the rest of the mob: tap one to attack it instead (3.7.0)
      $('#b-pe').insertAdjacentHTML('beforeend', `<div class="pl-mob" role="group" aria-label="${rest.length} more in the mob. Tap one to target it.">${rest.map((f) => `<button type="button" class="pm" data-target="${st.foes.indexOf(f)}" aria-label="Target ${WB.esc(f.name)}, ${Math.round(f.hp)} of ${f.max} HP">${WB.icon('sword', 1)}<span class="lbl">${WB.esc(f.name)}</span>${bar(f.hp, f.hp, f.max, 'ehp thin')}</button>`).join('')}</div>`);
      WB.$$('#b-pe [data-target]').forEach((b) => (b.onclick = () => target(+b.dataset.target)));
    }
    $('#b-pe').classList.toggle('boss', !!e.nemesis);
    // the shield gauge (3.7.0): what your shield can still take while you defend
    const sg = st.sg, gb = !!shown.gb, gn = st.shield ? (st.shield.belt ? 'Belt' : 'Shield') : 'Guard';
    const guardRow = !st.shield ? `<div class="pl-sg none" aria-label="No shield or belt">${WB.icon('shield', 1)}<span class="lbl">Shield</span><span class="bar sg thin"><i style="width:0%"></i></span><span class="lbl">None</span></div>` : `<div class="pl-sg ${!gb && (shown.def || h.autoGuard > 0) ? 'on' : ''} ${gb ? 'broken' : ''}" aria-label="${gn} gauge ${gb ? 'broken' : Math.round(shown.sg) + ' of ' + sg.max}">${WB.icon('shield', 1)}<span class="lbl">${gn}</span><span class="bar sg thin ${!gb && shown.sg / sg.max < 0.3 ? 'low' : ''}"><i style="width:${gb ? 0 : Math.max(0, Math.min(100, shown.sg / sg.max * 100))}%"></i></span><span class="lbl" data-sgn="1">${gb ? 'Broken' : Math.max(0, Math.round(shown.sg))}</span></div>`;
    $('#b-ph').innerHTML = plate(S().name, `Lv ${h.lvl}`, disp.hero, ghost.hero, h.max, hst, 'hp') + guardRow +
      (p ? `<div class="pl-pet ${shown.pet <= 0 ? 'ko' : ''}">${WB.icon('paw', 1)}<span class="lbl">${WB.esc(p.name)}</span>${bar(disp.pet, ghost.pet, p.max, 'hp thin')}<span class="lbl" data-hpn="pet">${shown.pet <= 0 ? 'KO' : Math.round(disp.pet)}</span></div>${petRow(p)}` : '');
    // both plates are always the same size: the shorter one grows to match the taller one
    const pe = $('#b-pe'), ph = $('#b-ph'); pe.style.minHeight = ph.style.minHeight = '';
    const hgt = Math.max(pe.offsetHeight, ph.offsetHeight); if (hgt) pe.style.minHeight = ph.style.minHeight = hgt + 'px';
  }
  // the message window types its text out, like a handheld RPG (instant with Reduce motion); tap to finish it
  let typeT = 0;
  function log(text) {
    const l = $('#b-log'); if (!l) return;
    clearInterval(typeT); l.setAttribute('aria-label', text || '');
    if (!text || WB.reducedMotion()) { l.textContent = text || ''; return; }
    let i = 0; l.textContent = '';
    typeT = setInterval(() => { i = Math.min(text.length, i + 2); l.textContent = text.slice(0, i); if (i >= text.length) clearInterval(typeT); }, 16);
    l.onclick = () => { clearInterval(typeT); l.textContent = text; };
  }
  const clip = (t, n) => { t = String(t == null ? '' : t); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };   // keeps a name inside its button
  const potionTag = (p) => (p.kind === 'blockup' ? 'Block +' + Math.round(p.amount * 100) + '%' : p.kind === 'mend' ? 'Repair + gauge +' + p.amount * 2 + '%' : p.kind === 'heal' ? '+' + Math.round(p.amount * 100) + '% HP' + (p.regen ? ' + ' + Math.round(p.regen.amount * 100) + '%/turn' : p.cure ? ' · cure' : p.guardTurns ? ' · -' + Math.round((1 - (p.guardF || 0.5)) * 100) + '% dmg' : p.furyTurns ? ' · +' + Math.round((p.furyMult - 1) * 100) + '% dmg' : '') : p.kind === 'guard' ? '-' + Math.round((1 - (p.factor || 0.5)) * 100) + '% damage, ' + p.turns + ' turns' : p.kind === 'fury' ? '+' + Math.round(((p.mult || 1.5) - 1) * 100) + '% damage, ' + p.turns + ' turns' : p.kind === 'swift' ? (p.amount === 0 ? 'Weapon ready · clear' : 'Weapon ready + heal') : 'Bomb: ' + Math.round(p.power * 100) + '% of its HP');
  function actions(mode = 'main') {
    const st = WB.Battle.st, el = $('#b-actions'), s = S();
    if (!el) return;
    if (mode === 'gear') {
      el.className = 'b-actions items gear';
      const owned = (s.owned.weapons || []).map((id) => D.weaponById[id]).filter(Boolean);
      const row = (w, on, why, ic, sub) => `<button class="btn ghost ${on ? 'on' : ''}" type="button" data-b="swap:${w.slot}/${w.id}" ${on ? 'aria-pressed="true"' : ''} ${WB.UI.off(why)} aria-label="${WB.esc(w.name)}">${ic}<span class="bt"><span>${WB.esc(clip(w.name, 18))}</span><small>${on ? 'In hand' : WB.esc(sub)} · ${w.slot === 'ranged' ? G.ammo(w.id) + ' left' : Math.round(G.cond(w.id)) + '%'}</small></span></button>`;   // condition shows on every piece of gear
      const melee = owned.filter((w) => w.slot === 'melee').map((w) => row(w, st.melee.id === w.id, '', WB.pxImg(w.icon, 24, 'b-ic'), 'Strike'));
      const rng = owned.filter((w) => w.slot === 'ranged').map((w) => { const cd = st.weapon.id === w.id ? st.cooldown : st.cds[w.id] || 0; return row(w, st.weapon.id === w.id, G.ammo(w.id) <= 0 && w.name + ' is out. Refill it in the Shop.', `<canvas width="24" height="24" class="wp-ic" data-wid="${w.id}"></canvas>`, (VERB[w.type] || 'Throw') + (cd > 0 ? ' · in ' + cd : '')); });
      const shd = owned.filter((w) => w.slot === 'shield').map((w) => row(w, !!st.shield && st.shield.id === w.id, '', WB.pxImg(w.icon, 24, 'b-ic'), 'Gauge ' + Math.round(st.hero.max * (w.block + (w.regen || 0)) * G.wearF(w.id) * D.SG_SHIELD)));
      const sec = (t, list) => list.length ? `<p class="b-sub">${t}</p>${list.join('')}` : '';
      // ranged weapons and battle magic are one family: everything you throw, shoot or cast
      const turnUsed = st.magicTurn === st.turn;
      const mag = st.magic.map((id) => {
        const m = D.magicById[id], used = st.mused[id];
        const why = !G.uses(id) && !used ? 'No ' + m.name + ' left. Refill it in the Shop.' : used ? m.name + ' was already used this battle.' : turnUsed ? 'You’ve used a magic item this turn. Try again next turn.' : m.fx.type === 'special' && !st.special.unlocked ? 'Your special attack unlocks at level ' + D.SPECIAL_LEVEL + '.' : '';
        if (id === 'clover' && !used) return `<button class="btn ghost" type="button" data-b="magic:clover/twice" ${WB.UI.off(why)}>${WB.pxImg('mg/clover.png', 24, 'b-ic')}<span class="bt"><span>Clover: strike twice</span><small>Next 2 attacks hit twice</small></span></button><button class="btn ghost" type="button" data-b="magic:clover/dodge" ${WB.UI.off(why)}>${WB.pxImg('mg/clover.png', 24, 'b-ic')}<span class="bt"><span>Clover: dodge</span><small>Dodge the next 2 attacks</small></span></button>`;
        return `<button class="btn ghost" type="button" data-b="magic:${id}" ${WB.UI.off(why)}>${WB.pxImg('mg/' + id + '.png', 24, 'b-ic')}<span class="bt"><span>${WB.esc(clip(m.name, 18))}</span><small>${used ? 'Used · ' + G.uses(id) + ' left' : WB.esc(m.tag) + ' · ' + G.uses(id) + ' left'}</small></span></button>`;
      });
      // 3.15.2: pets, swappable once a turn (free); knocked-out pets can't come in
      const pets = (s.owned.pets || []).map((id) => G.pet(id)).filter(Boolean).map((p) => {
        const on = st.pet && st.pet.id === p.id, hp = on ? st.pet.hp : G.petHp(p.id), max = G.petMax(p.id);
        const why = on ? '' : hp <= 0 ? p.name + ' is knocked out. It recovers as you walk.' : st.petTurn === st.turn ? 'You’ve swapped pets this turn. Try again next turn.' : '';
        return `<button class="btn ghost ${on ? 'on' : ''}" type="button" data-b="pet:${p.id}" ${on ? 'aria-pressed="true"' : ''} ${WB.UI.off(why)} aria-label="${WB.esc(p.name)}, ${D.PET_ROLE_NAME[p.role || 'guard']}, ${Math.max(0, Math.round(hp))} of ${max} HP${on ? ', in battle' : ''}"><canvas width="24" height="24" class="b-ic pet-ic" data-pid="${p.id}"></canvas><span class="bt"><span>${WB.esc(clip(p.name, 18))}</span><small>${on ? 'In battle · ' : ''}${D.PET_ROLE_NAME[p.role || 'guard']} · ${hp <= 0 ? 'KO' : Math.round(hp) + '/' + max + ' HP'}</small></span></button>`;
      });
      el.innerHTML = sec('Ranged · Throw / Shoot / Cast', rng) + sec('Battle magic · instant, once per battle', mag) + sec('Melee · Strike', melee) + sec('Shield · Defend', shd) + sec('Pet · swap once a turn, free', pets) + `<button class="btn ghost back" type="button" data-b="back">Back</button>`;
      el.querySelectorAll('canvas[data-pid]').forEach((c) => { try { const pd = G.pet(c.dataset.pid); WB.paintThumb(c, { kind: pd.src || 'pet', id: pd.id }); } catch (e) { /* a missing picture never blocks the menu */ } });
      el.querySelectorAll('canvas[data-wid]').forEach((c) => WB.UI.paintWeapon(c, c.dataset.wid));
    } else if (mode === 'omni') {   // 3.16.0: a Technomancer's OmniBox (05t-omnibox.js)
      const om = st.omni, B = WB.Battle;
      el.className = 'b-actions items gear omni';
      el.innerHTML = `<div class="om-head"><span class="om-lang">${WB.esc(D.OMNI_LANG[om.cls])} · OmniBox</span><span class="om-an">Anima ${Math.round(om.anima)}/${om.max}${om.oc ? ' · overclocked ×' + om.oc : ''}</span>
          <span class="om-bar" aria-hidden="true"><i style="width:${Math.round(om.anima / om.max * 100)}%"></i></span><p class="om-ai">${WB.esc(B.omniTip(st))}</p></div>`
        + D.omniOf(om.cls).map((ab) => {
          const cost = B.omniCost(st, ab), oc = B.omniOverclock(st, ab), err = B.omniErr(st, ab), why = B.omniWhy(st, ab);
          const risk = om.glitch ? '??' : Math.round(err * 100) + '%';
          return `<button class="btn ghost om-ab ${oc ? 'oc' : ''}" type="button" data-b="omni:${ab.id}" ${WB.UI.off(why)} aria-label="${WB.esc(ab.name)}: ${WB.esc(ab.tag)}. Costs ${cost} anima${oc ? ', overclocking ' + oc + ' HP' : ''}. Error risk ${om.glitch ? 'unknown' : risk}.">
            <span class="bt"><span>${WB.esc(ab.name)}</span><small>${WB.esc(ab.tagOf ? ab.tagOf(st) : ab.tag)}</small></span>
            <span class="om-cost"><b>${oc ? '−' + oc + ' HP' : cost}</b><small>${oc ? 'overclock' : 'anima'} · ${risk} err</small></span></button>`;
        }).join('') + `<button class="btn ghost back" type="button" data-b="back">Back</button>`;
    } else if (mode === 'items') {
      el.className = 'b-actions items';
      const mine = D.POTIONS.filter((p) => s.potions[p.id] > 0);
      const pt = st.pet, petHurt = pt && pt.hp < pt.max;   // healing potions and food can also go to your pet
      el.innerHTML = mine.map((p) => `<button class="btn ghost" type="button" data-b="potion:${p.id}">${WB.potionImg(p.id, 32)}<span class="bt"><span>${WB.esc(p.name)}</span><small>${potionTag(p)} · x${s.potions[p.id]}</small></span></button>`
        + (pt && p.kind === 'heal' ? `<button class="btn ghost pet-use" type="button" data-b="potion:${p.id}/pet" ${WB.UI.off(!petHurt && pt.name + ' is already at full health.')}>${WB.potionImg(p.id, 32)}<span class="bt"><span>${WB.esc(clip(p.name, 12))} → ${WB.esc(clip(pt.name, 10))}</span><small>${pt.hp <= 0 ? 'Revive + heal ' : 'Heal '}${Math.round(p.amount * (WB.Game.perk('potions') ? 1.25 : 1) * 100)}% · x${s.potions[p.id]}</small></span></button>` : '')).join('') + `<button class="btn ghost back" type="button" data-b="back">Back</button>`;
    } else {
      const wpn = st.weapon, m = st.melee, sh = st.shield, ready = st.cooldown === 0, noAmmo = G.ammo(wpn.id) <= 0, nPot = D.POTIONS.reduce((n, p) => n + (s.potions[p.id] || 0), 0);
      el.className = 'b-actions';
      el.innerHTML = `
        <button class="btn ghost gear-btn" type="button" data-b="gearmenu">${WB.pxImg(m.icon, 24, 'b-ic')}<span class="bt"><span>Gear &amp; Magic</span><small>${st.magic.length ? 'Weapons, pets · magic' : (S().owned.pets || []).length ? 'Weapons, shield, pets' : 'Weapons, bows, shield'}</small></span></button>
        <button class="btn" type="button" data-b="strike">${WB.pxImg(m.icon, 24, 'b-ic')}<span class="bt"><span>Strike</span><small>${WB.esc(clip(m.name, 16))}</small></span></button>
        <button class="btn" type="button" data-b="throw" ${WB.UI.off(noAmmo ? wpn.name + ' is out. Swap to another ranged weapon in Gear, or strike.' : !ready && wpn.name + ' is recharging: ready in ' + st.cooldown + ' turn' + (st.cooldown > 1 ? 's' : '') + '. Strike or defend meanwhile.')}><canvas width="24" height="24" class="wp-ic"></canvas><span class="bt"><span>${VERB[wpn.type] || 'Throw'}</span><small>${WB.esc(clip(wpn.name, 16))} · ${noAmmo ? 'out' : ready ? G.ammo(wpn.id) + ' left' : 'in ' + st.cooldown + ' turn' + (st.cooldown > 1 ? 's' : '')}</small></span></button>
        <button class="btn ghost defend" type="button" data-b="defend" ${WB.UI.off(!sh ? 'You have no shield or belt, so you can’t block: every hit takes your full HP. Equip one in Gear & Magic → Shield.' : !WB.Battle.canDefend(st) && 'Your ' + (sh.belt ? 'belt' : 'shield') + ' is broken: hits take your full HP until it’s back in ' + st.sg.broken + ' turn' + (st.sg.broken > 1 ? 's' : '') + '.')}>${sh ? WB.pxImg(sh.icon, 24, 'b-ic') : WB.icon('shield', 2, { pal: 'gold' })}<span class="bt"><span>Defend</span><small>${!sh ? 'No shield or belt' : !WB.Battle.canDefend(st) ? 'Broken · back in ' + st.sg.broken : 'Block ' + Math.round(WB.Battle.blockPct(st) * 100) + '% · you take ' + (100 - Math.round(WB.Battle.blockPct(st) * 100)) + '%'}${sh && sh.reflect ? ' · reverse' : ''}${sh && sh.counter ? ' · counter' : ''}<span class="sr-only">: until your next turn, your shield gauge takes this much of every hit and you take the rest.</span></small></span></button>
        <button class="btn ghost" type="button" data-b="items" ${WB.UI.off(!nPot && 'No potions. Buy some in the Shop later.')}>${WB.potionImg((D.POTIONS.find((p) => s.potions[p.id] > 0) || D.POTIONS[0]).id, 32)}<span class="bt"><span>Items</span><small>${nPot ? nPot + ' potion' + (nPot > 1 ? 's' : '') : 'No potions'}</small></span></button>
        ${specialBtn(st)}
        <button class="linkbtn flee" type="button" data-b="flee">Run away</button>`;
      const ic = el.querySelector('.wp-ic'); if (ic) WB.UI.paintWeapon(ic, wpn.id);
    }
    WB.$$('[data-b]', el).forEach((b) => b.onclick = () => { if (b.getAttribute('aria-disabled') === 'true') { if (!busy) { log(b.dataset.why); WB.Sfx.play('tap'); } return; } onAction(b.dataset.b); });
  }
  // the special attack: locked until level 10, then a gauge that fills as you attack
  function specialBtn(st) {
    if (st.omni) {   // a Technomancer: the OmniBox instead of a weapon special
      const om = st.omni;
      return `<button class="btn special ready omni-btn" type="button" data-b="omnimenu"><span class="sp-ic">${WB.icon('spark', 2)}</span>
        <span class="bt"><span>OmniBox</span><small>Anima ${Math.round(om.anima)}/${om.max}${om.glitch ? ' · AI ⚠' : ''}</small></span>
        <span class="sp-gauge" aria-hidden="true"><i style="width:${Math.round(om.anima / om.max * 100)}%"></i></span></button>`;
    }
    const sp = st.special; if (!sp) return '';
    const ready = sp.unlocked && sp.charge >= 100;
    const why = !sp.unlocked ? sp.name + ' unlocks at level ' + D.SPECIAL_LEVEL + '. You’re level ' + WB.state.level + '.' : ready ? '' : sp.name + ' is charging (' + sp.charge + '%). Strike and throw to fill the gauge.';
    return `<button class="btn special ${ready ? 'ready' : ''}" type="button" data-b="special" ${WB.UI.off(why)}>
      <span class="sp-ic">${WB.icon(sp.id === 'raid' ? 'chest' : sp.id === 'drain' ? 'heart' : 'spark', 2)}</span>
      <span class="bt"><span>${WB.esc(sp.name)}</span><small>${!sp.unlocked ? 'Unlocks at level ' + D.SPECIAL_LEVEL : ready ? 'Ready!' : 'Charging ' + sp.charge + '%'}</small></span>
      <span class="sp-gauge" aria-hidden="true"><i style="width:${sp.unlocked ? sp.charge : 0}%"></i></span></button>`;
  }
  // a spray of sparks (magic impacts)
  const reducedFx = !!(WB.reducedMotion && WB.reducedMotion());
  function burst(x, y, color, n) {
    if (reducedFx) return;
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 70; fx.push({ type: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, life: 0.45 + Math.random() * 0.3, t: 0, color: Math.random() < 0.25 ? '#ffffff' : color, size: Math.random() < 0.3 ? 3 : 2 }); }
  }
  function setBusy(on) { busy = on; if (on) stopTimer(); WB.$$('#b-actions button').forEach((b) => { if (on) b.disabled = true; }); }

  // ---------- turn timer: a short clock while you pick a move; when it runs out the creature takes its turn ----------
  // It counts only while you can act: animations, a backgrounded app and Items / Magic animations don't use it up.
  // Opening Items or Magic doesn't stop it, and an instant magic item keeps the time you had left on that turn.
  let tmr = null;   // { full, left, turn, run, sec } in ms
  const timerOn = () => S().settings.turnTimer !== false && S().enc.battles > 0;   // never in your very first battle
  function startTurn() {
    const st = WB.Battle.st, el = $('#b-timer');
    if (!el || !st || st.over || !timerOn()) { tmr = null; if (el) el.hidden = true; return; }
    if (!tmr || tmr.turn !== st.turn) { const full = WB.Battle.turnTime() * 1000; tmr = { full, left: full, turn: st.turn, sec: 0, wait: D.TURN_GRACE * 1000 }; }
    tmr.run = true; el.hidden = tmr.wait > 0;   // hidden until you've been thinking for D.TURN_GRACE seconds
    if (!el.hidden) paintTimer();
  }
  function stopTimer() { if (tmr) tmr.run = false; const el = $('#b-timer'); if (el) el.hidden = true; }
  function tickTimer(ms) {
    if (!tmr || !tmr.run || busy) return;
    if (tmr.wait > 0) {   // quiet thinking time: no clock yet
      tmr.wait = Math.max(0, tmr.wait - Math.min(ms, 250));
      if (tmr.wait > 0) return;
      const el = $('#b-timer'); if (el) el.hidden = false;
      WB.Sfx.tone(520, 0.07);   // a soft cue that the clock has started
      paintTimer(); return;
    }
    tmr.left = Math.max(0, tmr.left - Math.min(ms, 250));   // a long gap (app in the background) doesn't burn the clock
    paintTimer();
    if (tmr.left <= 0) timeUp();
  }
  function paintTimer() {
    const el = $('#b-timer'); if (!el || !tmr) return;
    const sec = Math.ceil(tmr.left / 1000), urgent = sec <= 3;
    el.querySelector('i').style.width = (tmr.left / tmr.full) * 100 + '%';
    if (sec === tmr.sec) return;
    if (tmr.sec && urgent && sec > 0) WB.Sfx.tone(sec === 1 ? 990 : 660, 0.07);   // tick, tick, tick in the last three seconds
    tmr.sec = sec; el.querySelector('.bt-n').textContent = sec; el.classList.toggle('urgent', urgent);
  }
  function timeUp() {
    tmr = null;
    if (busy || !WB.Battle.st || WB.Battle.st.over) return;
    actions('main');   // closes Items / Magic if they were open
    setBusy(true);
    runEvents(WB.Battle.timeout());
  }

  // "-12 HP" / "+8 HP" / status words that float up from above a fighter's head
  const lane = { hero: 0, enemy: 0, pet: 0 };
  function floater(text, who, cls, html, dx = 0) {   // dx: follow a fighter that has stepped forward
    const x = (who === 'hero' ? view.hx : who === 'pet' ? view.px : view.ex) + dx;
    const top = (who === 'hero' ? view.heroTop : who === 'pet' ? view.petTop : view.enemyTop) || view.world.ground - 52;
    const n = lane[who]++; setTimeout(() => { lane[who] = Math.max(0, lane[who] - 1); }, 700);
    const p = toCss(x, top - 4);
    const el = document.createElement('div');
    el.className = 'floater b ' + (cls || ''); if (html) { el.innerHTML = html; el.setAttribute('aria-hidden', 'true'); } else el.textContent = text;
    el.style.left = p.x + (dx ? 0 : n % 2 ? 14 : -6) + 'px'; el.style.top = p.y - n * 18 + 'px';
    $('#b-fx').appendChild(el); setTimeout(() => el.remove(), 1400);
  }
  // a boss's speech bubble over its head
  function bubble(line) {
    const box = $('#b-fx'); if (!box || !view) return;
    WB.$$('.say-bubble', box).forEach((x) => x.remove());
    const p = toCss(view.ex, (view.enemyTop || view.world.ground - 60) - 6);
    const el = document.createElement('div');
    el.className = 'say-bubble'; el.textContent = '“' + line + '”';
    el.style.left = Math.round(p.x) + 'px'; el.style.top = Math.round(p.y) + 'px';
    box.appendChild(el); setTimeout(() => el.classList.add('out'), 2600); setTimeout(() => el.remove(), 3000);
  }
  const hpText = (n) => (n > 0 ? '+' : '-') + Math.abs(Math.round(n)) + ' HP';
  // 3.16.0: OmniBox casts: sound, the ring color per class, and the label that pops up afterwards
  // 3.16.1: Reality Veil rotates through five illusions inside the bubble (beach, neon city, aurora, deep space, sakura)
  let veilScene = 0;
  const veilSuffix = () => (veilScene ? '_s' + veilScene : '');
  const veilNext = () => { let n = 0; try { n = (+localStorage.getItem('stepquest.veil.n') || 0) + 1; localStorage.setItem('stepquest.veil.n', n); } catch (e) { n = veilScene + 1; } veilScene = n % 5; };
  const PHASE_T = 2.2;   // Phase's trip through the creature, seconds
  const NANO = { hi: '#ffc2f0', mid: '#ff4fd8', lo: '#c21e9e', dk: '#6e0f5a' };
  // Forge's hex shield, floating in front of you
  function drawNanoShield(x, y, t) {
    const R = 13 + Math.sin(t * 4) * 0.8;
    ctx.save(); ctx.translate(Math.round(x), Math.round(y));
    ctx.globalAlpha = 0.28; ctx.fillStyle = NANO.mid; ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * R * 0.75, Math.sin(a) * R); } ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1; ctx.strokeStyle = NANO.mid; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = NANO.hi; for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; ctx.fillRect(Math.round(Math.cos(a) * R * 0.75) - 1, Math.round(Math.sin(a) * R) - 1, 2, 2); }
    ctx.fillStyle = NANO.hi; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 7); ctx.fillRect(-1, -6, 2, 12); ctx.fillRect(-4, -1, 8, 2);
    ctx.restore();
  }
  // Forge's construct: a little magenta nanobot strider that fights beside you
  function drawConstruct(x, y, t, cons) {
    const fade = cons && cons.gone ? Math.max(0, 1 - (performance.now() - cons.gone) / 500) : 1;
    if (fade <= 0) { if (cons && cons.gone) sprites.hero.cons = null; return; }
    const bob = Math.round(Math.sin(t * 5) * 1.5), X = Math.round(x), Y = Math.round(y);
    ctx.save(); ctx.globalAlpha = fade;
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(X - 9, Y + 4, 18, 2);
    const step = Math.floor(t * 8) % 2;
    ctx.fillStyle = NANO.lo;   // legs
    [[-8, step], [-3, 1 - step], [3, step], [8, 1 - step]].forEach(([lx, s2]) => { ctx.fillRect(X + lx, Y - 6 + bob, 2, 8 + s2); });
    ctx.fillStyle = NANO.dk; ctx.fillRect(X - 10, Y - 15 + bob, 20, 10);   // body
    ctx.fillStyle = NANO.mid; ctx.fillRect(X - 9, Y - 14 + bob, 18, 8);
    ctx.fillStyle = NANO.hi; ctx.fillRect(X - 7, Y - 13 + bob, 10, 2);
    ctx.fillStyle = NANO.dk; ctx.fillRect(X + 6, Y - 19 + bob, 8, 7);   // head
    ctx.fillStyle = NANO.mid; ctx.fillRect(X + 7, Y - 18 + bob, 6, 5);
    ctx.fillStyle = Math.floor(t * 3) % 4 ? '#ffffff' : NANO.hi; ctx.fillRect(X + 11, Y - 17 + bob, 2, 2);   // eye
    ctx.fillStyle = NANO.hi; ctx.fillRect(X + 14, Y - 14 + bob, 5, 1); ctx.fillRect(X + 18, Y - 15 + bob, 1, 3);   // blade arm
    if (!reducedFx && Math.random() < 0.25) fx.push({ type: 'spark', x: X - 10 + Math.random() * 20, y: Y - 16 + bob, vx: 0, vy: -14, life: 0.4, t: 0, color: NANO.mid, size: 1 });
    ctx.restore();
  }
  const DROP_T = 1.6;   // Tumbling's drop, seconds
  const OMNI_SFX = { stutter_field: 'spell_frost', temporal_lag: 'spell_cast', time_stitch: 'equip', second_wind: 'potion', reality_veil: 'spell_void', neural_hotwire: 'status_stun', echostep: 'spell_cast', dreamwalk: 'special_drain', psylink: 'spell_cast',
    nano_swarm: 'status_poison', air_walk: 'special_nova', forge: 'equip', reactive_camouflage: 'spell_cast', scout_hive: 'spell_cast', phase: 'spell_void', bio_fusion: 'special_nova', levitate: 'spell_cast',
    tumbling: 'spell_void', portal_slice: 'special_nova', redirect: 'spell_void', gate_shotgun: 'special_raid', portal_summon: 'spell_void', portal_cache: 'buy', anchor_point: 'spell_void', void_gate: 'spell_void' };
  const OMNI_COL = { chronomancer: '#ff4fa8', holoillusionist: '#7fd8ff', nanomancer: '#ff6bd5', voidwalker: '#ff4fa8' };
  const OMNI_TAG = { temporal_lag: 'Sure crit', stutter_field: 'Frozen', time_stitch: 'Turn undone', second_wind: 'Rewound', reality_veil: 'Confused 2 turns', neural_hotwire: 'Stunned', echostep: 'Doubles', dreamwalk: 'Weakened',
    nano_swarm: 'Swarmed', air_walk: '50% miss', forge: 'Blade ×3', reactive_camouflage: 'Camouflaged', scout_hive: 'Weak points', phase: 'Phased', bio_fusion: 'Fused', levitate: 'Floating',
    tumbling: 'Blink', redirect: 'Portal set', portal_summon: '', anchor_point: 'Anchored', gate_shotgun: '', portal_slice: '', portal_cache: '', psylink: 'Linked', void_gate: 'Escaped' };
  const OMNI_ON_ME = { temporal_lag: 1, time_stitch: 1, second_wind: 1, echostep: 1, air_walk: 1, forge: 1, reactive_camouflage: 1, phase: 1, bio_fusion: 1, levitate: 1, tumbling: 1, redirect: 1, anchor_point: 1, psylink: 1, void_gate: 1 };

  // pick a target in a mob (3.7.0): free, and the creature you pick steps up to the front
  function target(i) {
    const st = WB.Battle.st; if (busy || !st || st.over) return;
    const r = WB.Battle.target(i); if (!r) return;
    const old = sprites.foes[r.from], nw = sprites.foes[r.to];
    Object.assign(old, { gone: false, anim: 'idle', f: 0, once: false, fade: 1, adv: 0, advTo: 0, enter: 0, flash: 0 });
    nw.gone = true;
    Object.assign(sprites.enemy, { id: st.enemy.id, anim: 'idle', f: 0, once: false, fade: 1, adv: 0, advTo: 0, enter: 0.35, flash: 0.2, run: false, runX: 0 });
    shown.enemy = disp.enemy = ghost.enemy = st.enemy.hp;
    WB.Sfx.play('tap'); plates(); floater('Target', 'enemy', 'tag');
    log('You turn to ' + st.enemy.name + '.' + (st.enemy.charging ? ' It’s gathering power. Defend!' : ''));
  }
  BU.target = target;
  // tapping a creature on the stage targets it
  function stageTap(e) {
    const st = WB.Battle.st; if (busy || !st || st.over || !sprites.foes || st.foes.filter((f) => f.hp > 0).length < 2) return;
    const r = $('#b-stage').getBoundingClientRect(), nx = (e.clientX - r.left) / view.scale;
    let best = -1, bd = 16;
    sprites.foes.forEach((sp, i) => { if (!sp.gone && sp.x != null && st.foes[i].hp > 0) { const d = Math.abs(sp.x - nx); if (d < bd) { bd = d; best = i; } } });
    if (best >= 0) target(best);
  }
  async function onAction(a) {
    if (busy) return;
    if (a === 'items') return actions('items');
    if (a === 'gearmenu') return actions('gear');
    if (a === 'omnimenu') return actions('omni');
    if (a.startsWith('swap:')) {   // switching gear is free: it doesn't use your turn
      const [slot, id] = a.slice(5).split('/'), w = WB.Battle.swap(slot, id);
      if (!w) { actions('gear'); return; }
      const pv = w.slot === 'ranged' ? WB.projVis(w.id) : null;
      [w.icon, pv && pv.path, pv && pv.boomPath].filter(Boolean).forEach((p) => WB.Assets.get(p));
      if (w.slot === 'ranged' && (w.type === 'spell' || w.id === 'freeze' || w.id === 'luna')) ['wp/fx_blast.png', 'wp/fx_shatter.png'].forEach((p) => WB.Assets.get(p));
      WB.Sfx.play('equip'); actions('main');
      log(w.slot === 'melee' ? 'You ready your ' + w.name + '.' : w.slot === 'ranged' ? 'You take up your ' + w.name + '.' : 'You raise your ' + w.name + '.');
      return;
    }
    if (a.startsWith('pet:')) {   // swapping pets is free too, once a turn
      const r = WB.Battle.swapPet(a.slice(4));
      if (!r) { actions('gear'); return; }
      const st = WB.Battle.st, pd = G.pet(r.pet.id);
      WB.Assets.get(WB.sheet(pd.src, pd.id, 'idle').path); WB.Assets.get(WB.sheet(pd.src, pd.id, 'hurt').path);
      sprites.pet = { anim: 'idle', f: 0, once: false, flash: 0 }; shown.pet = disp.pet = ghost.pet = st.pet.hp;
      WB.Sfx.play('equip'); actions('main'); plates();
      log((r.was ? r.was.name + ' steps back. ' : '') + r.pet.name + ' joins the fight! (' + D.PET_ROLE_NAME[r.pet.role] + ' · ' + r.pet.skill.name + ')');
      return;
    }
    if (a === 'back') return actions('main');
    const [move, arg] = a.split(':');
    S().hints.battle = true;
    setBusy(true);
    const events = WB.Battle.act(move, arg);
    if (!events.length) { setBusy(false); actions(); startTurn(); return; }
    return runEvents(events);
  }
  // animate a round's events, then hand the turn back to you (or show the result)
  async function runEvents(events) {
    for (const ev of events) await play(ev);
    const st = WB.Battle.st;
    shown.hero = st.hero.hp; shown.enemy = st.enemy.hp; if (st.pet) shown.pet = st.pet.hp; shown.sg = st.sg.hp; shown.gb = st.sg.broken > 0; shown.def = false;
    plates();
    if (st.over) return finish(st);
    setBusy(false); actions(); startTurn();
    const b = $('#b-actions button:not([disabled])'); if (b) b.focus({ preventScroll: true });
  }

  const hurtEnemy = (dmg, crit, color) => {
    const es = sprites.enemy, g = view.world.ground;
    if (!dmg) { floater('Passed through', 'enemy', 'miss'); fx.push({ type: 'ring', x: view.ex, y: eY(), color: '#7a6cff', t: 0 }); return; }   // the Hollow King's Shadow Form
    shown.enemy -= dmg; es.anim = 'hurt'; es.once = true; es.f = 0; shake = Math.max(shake, crit ? 1 : 0.5); ghostHold.enemy = 0.45;
    if (crit) { hitStop = WB.reducedMotion() ? 0 : 0.09; flash(); }
    floater(hpText(-dmg), 'enemy', crit ? 'crit' : 'dmg');
    fx.push({ type: 'slash', x: view.ex, y: eY(), t: 0, color }); plates();
  };
  const hurtHero = (dmg, big) => {
    const hs = sprites.hero;
    shown.hero -= dmg; hs.anim = 'hurt'; hs.once = true; hs.f = 0; shake = Math.max(shake, big ? 1.4 : 0.6); ghostHold.hero = 0.45;
    if (big) { hitStop = WB.reducedMotion() ? 0 : 0.1; flash('#ff6b5b'); }
    WB.Sfx.play('creature'); floater(hpText(-dmg), 'hero', big ? 'crit' : 'dmg'); plates();
  };
  function flash(color) { const f = $('#b-flash'); if (!f || WB.reducedMotion()) return; f.style.background = color || '#ffffff'; f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
  // 3.10.14: what your pet does, on its plate: role, skill, and a meter that fills toward its special (tap for details)
  const petRow = (p) => {
    const n = D.PET_SP_EVERY, c = Math.min(n, p.charge), ready = c >= n - 1, ko = shown.pet <= 0;
    const pips = Array.from({ length: n }, (_, i) => `<i class="${i < (ready ? n : c) ? 'on' : ''}"></i>`).join('');
    return `<button type="button" class="pl-pk r-${p.role}${ko ? ' ko' : ''}" data-petinfo aria-label="${WB.esc(p.name)}: ${D.PET_ROLE_NAME[p.role]}. Skill ${WB.esc(p.skill.name)}. Special ${WB.esc(p.sp.name)}${ko ? '' : ready ? ' is ready' : ', ' + c + ' of ' + n + ' charged'}. Tap for details."><span class="pk-role">${D.PET_ROLE_NAME[p.role]}</span><span class="pk-sk">${WB.esc(p.skill.name)}${p.role === 'heal' && p.windUsed ? ' ✓' : ''}</span><span class="pk-sp${ready && !ko ? ' ready' : ''}"><span class="pk-spn">${WB.esc(p.sp.name)}</span><span class="pk-pips" aria-hidden="true">${pips}</span></span></button>`;
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-petinfo]'); const st = WB.Battle.st;
    if (!b || !st || !st.pet) return;
    const p = st.pet;
    log(p.name + ', ' + D.PET_ROLE_NAME[p.role].toLowerCase() + '. Skill, ' + p.skill.name + ': ' + p.skill.desc + ' Special, ' + p.sp.name + ' (every ' + D.PET_SP_EVERY + ' moves): ' + p.sp.desc);
    WB.Sfx.play('tap');
  });
  const healHero = (n) => { if (!n) return; shown.hero += n; floater(hpText(n), 'hero', 'heal'); plates(); };
  const bolt = (from, to, color) => fx.push({ type: 'bolt', x0: from === 'enemy' ? view.ex - 10 : view.hx + 10, x1: to === 'enemy' ? view.ex - 6 : view.hx + 6, y: view.world.ground - 34, t: 0, color });
  // effects bounced back on the attacker after a hit (ward on the creature; reverse / counter / mirror on you)
  async function backlash(ev) {
    if (ev.backlash) { bolt('enemy', 'hero', '#c58bff'); await sleep(260); floater('Reversed!', 'enemy', 'tag'); hurtHero(ev.backlash); await sleep(300); }
  }

  // pets' pixel projectiles (flying right): each char is one pixel, '.' is empty
  const PET_PROJ = {
    feather: { px: ['......w.', '..gggww.', 'gggggwww', '..gggww.'], c: { g: '#9aa3b5', w: '#f2f4ff' }, sfx: 'bow_release' },
    spit: { px: ['.gg..', 'gGGg.', 'gGGgg', '.gg..'], c: { g: '#4fbf4a', G: '#b6ff7a' }, arc: true, sfx: 'poison_leaf' },
    ember: { px: ['..y...', '.yoo..', 'yooOr.', '.yoo..', '..y...'], c: { o: '#ff9a3d', y: '#ffe27a', O: '#fff3c4', r: '#e0482c' }, wob: true, sfx: 'fireball' },
    stone: { px: ['.sss.', 'sSSss', 'sSsss', 'sssdd', '.ddd.'], c: { s: '#8c8a96', S: '#c4c2cc', d: '#55535e' }, arc: true, sfx: 'projectile_1' },
    orb: { px: ['.ppp.', 'pPwPp', 'pwwwp', 'pPwPp', '.ppp.'], c: { p: '#8f72ff', P: '#c7b8ff', w: '#ffffff' }, wob: true, sfx: 'spell_cast' },
    spark: { px: ['....y.', '...yy.', '.yyyy.', '.yy...', '.y....'], c: { y: '#ffe600' }, sfx: 'spark' },
    water: { px: ['..bbb.', '.bBBbb', 'bBwwBb', '.bbbb.'], c: { b: '#3fa3e8', B: '#8fdcff', w: '#ffffff' }, arc: true, sfx: 'spell_frost' },
  };
  async function play(ev) {
    const st = WB.Battle.st, g = view.world.ground, hs = sprites.hero, ps = sprites.pet;
    const back = ev.mob !== undefined && sprites.foes && sprites.foes[ev.mob] && !sprites.foes[ev.mob].gone ? sprites.foes[ev.mob] : null;   // a mob member waiting behind
    const es = back || sprites.enemy;
    log(ev.text || '');
    if (ev.type === 'construct') {   // 3.16.4: the Forge construct lunges at the creature
      const c = hs.cons = { dx: 0 }; const reach = view.ex - view.hx - 52;
      for (let i = 0; i <= 6; i++) { c.dx = reach * Math.sin(i / 6 * Math.PI / 2); await sleep(25); }
      WB.Sfx.play('hit_dagger'); hurtEnemy(ev.dmg, false, NANO.mid);
      for (let i = 6; i >= 0; i--) { c.dx = reach * Math.sin(i / 6 * Math.PI / 2); await sleep(30); }
      if (ev.gone) { hs.consOn = false; c.gone = performance.now(); burst(view.hx + 30, g - 12, NANO.mid, 14); } else hs.cons = null;
      await sleep(200); return;
    }
    if (ev.who === 'pet') {
      const py = Math.round(((view.petTop || g - 20) + g) / 2);
      if (ev.type === 'petShot') {   // a shooter fires a pixel projectile
        const P = PET_PROJ[ev.proj] || PET_PROJ.orb, dur = P.arc ? 0.5 : 0.36;
        if (ps) ps.flash = 0.15;
        WB.Sfx.play(P.sfx); fx.push({ type: 'pixproj', p: P, x0: view.px + 6, y0: py, x1: view.ex - 8, y1: eY(), t: 0, dur });
        await sleep(dur * 1000 + 20);
        burst(view.ex - 4, eY(), P.c[Object.keys(P.c)[0]], 6);
        if (ev.dmg) hurtEnemy(ev.dmg, false, P.c[Object.keys(P.c)[0]]); else floater('Miss', 'enemy', 'miss');
        if (ev.skill) { await sleep(200); floater(ev.skill + '!', 'pet', 'tag'); plates(); }
        await sleep(300); plates(); return;
      }
      if (ev.type === 'petHeal' || (ev.type === 'petSpecial' && ev.sp === 'renewal')) {   // a healer: green sparkles rise from your walker and from itself
        const big = ev.type === 'petSpecial';
        if (ps) ps.flash = 0.3;
        if (big) { floater(ev.name + '!', 'pet', 'tag'); await sleep(200); }
        WB.Sfx.play('potion'); fx.push({ type: 'ring', x: view.px, y: py, color: '#6ee7a0', t: 0 }); if (big) fx.push({ type: 'ring', x: view.hx, y: hY(), color: '#c9ffd9', t: 0 });
        for (let i = 0; i < (big ? 22 : 10); i++) fx.push({ type: 'spark', x: (i % 3 ? view.hx : view.px) - 10 + Math.random() * 20, y: hY() + 10 - Math.random() * 20, vx: 0, vy: -28 - Math.random() * 20, life: 0.8, t: -i * 0.04, color: i % 2 ? '#6ee7a0' : '#c9ffd9', size: 2 });
        await sleep(260); if (ev.heal) healHero(ev.heal);
        if (ev.selfHeal) { shown.pet = Math.min(st.pet.max, shown.pet + ev.selfHeal); floater(hpText(ev.selfHeal), 'pet', 'heal'); plates(); }
        await sleep(420); return;
      }
      if (ev.type === 'petSpecial' && ev.sp === 'rally') {   // a guardian rallies you: 30% less damage for 3 turns
        if (ps) ps.flash = 0.5;
        floater(ev.name + '!', 'pet', 'tag'); WB.Sfx.play('shield_block');
        fx.push({ type: 'ring', x: view.px, y: py, color: '#59e3ff', t: 0 }); fx.push({ type: 'ring', x: view.hx, y: hY(), color: '#59e3ff', t: 0 });
        plates(); await sleep(650); return;
      }
      if (ev.type === 'petSpecial') {   // Frenzy (three lunges) or a volley (three shots)
        floater(ev.name + '!', 'pet', 'tag'); await sleep(220);
        const P = PET_PROJ[ev.proj] || PET_PROJ.orb;
        for (const d of ev.hits) {
          if (ev.sp === 'volley') { WB.Sfx.play(P.sfx); fx.push({ type: 'pixproj', p: P, x0: view.px + 6, y0: py, x1: view.ex - 8, y1: eY(), t: 0, dur: 0.3 }); await sleep(320); burst(view.ex - 4, eY(), P.c[Object.keys(P.c)[0]], 6); }
          else { if (ps) ps.lunge = 1; WB.Sfx.play('hit_dagger'); await sleep(200); }
          if (d) hurtEnemy(d, false, ev.sp === 'volley' ? P.c[Object.keys(P.c)[0]] : '#ffb347'); else floater('Miss', 'enemy', 'miss');
          await sleep(180);
        }
        plates(); await sleep(260); return;
      }
      // an attacker darts in
      if (ps) { ps.lunge = 1; }
      WB.Sfx.play('hit_dagger'); await sleep(240);
      if (ev.dmg) hurtEnemy(ev.dmg, false, '#ffb347'); else floater('Miss', 'enemy', 'miss');
      if (ev.skill) { await sleep(200); floater(ev.skill + '!', 'pet', 'tag'); WB.Sfx.play('hit_mace'); plates(); }
      await sleep(320); plates(); return;
    }
    const acts = ['strike', 'throw', 'defend', 'spAttack', 'drain', 'potion', 'magic'];
    if (ev.who === 'hero' && acts.includes(ev.type)) await stepIn(hs, ev.type === 'strike' ? 26 : 12, ev.type === 'strike' ? 180 : 140);
    try { await act(ev, st, g, hs, es, ps); } finally { if (ev.who === 'hero') stepBack(hs); else stepBack(es); }
  }
  async function act(ev, st, g, hs, es, ps) {
    if (ev.who === 'hero') {
      if (ev.type === 'strike') {
        hs.anim = 'attack'; hs.once = true; hs.f = 0; hs.melee = true; WB.Sfx.play('strike');
        { const mw = D.weaponById[ev.weapon] || st.melee; if (mw && mw.icon) { const im = WB.Assets.ok(mw.icon), k = im ? Math.max(3, Math.min(6, Math.round(80 / Math.max(im.width, im.height)))) : 3; floater(mw.name, 'hero', 'weapon', im ? `<img class="px-img" src="${WB.Assets.url(mw.icon)}" width="${im.width * k}" height="${im.height * k}" alt="" draggable="false">` : `<img class="px-img" src="${WB.Assets.url(mw.icon)}" height="28" alt="" draggable="false">`, Math.round(hs.adv)); } }   // the equipped melee weapon, over the head
        await sleep(300);
        if (ev.braced) floater('Braced', 'enemy', 'tag');
        if (ev.pierced) floater('Pierced!', 'enemy', 'tag');
        const mt = (D.weaponById[ev.weapon] || {}).type, hitSfx = 'hit_' + (['sword', 'dagger', 'axe', 'mace', 'spear', 'staff'].includes(mt) ? mt : 'sword');
        for (const [i, h] of (ev.hits || []).entries()) { WB.Sfx.play(hitSfx); hurtEnemy(h.dmg, h.crit); if (i < ev.hits.length - 1) { await sleep(200); hs.anim = 'attack'; hs.once = true; hs.f = 0; WB.Sfx.play('strike'); await sleep(120); } }
        await sleep(260);
        if (ev.heal) healHero(ev.heal);
        if (ev.lucky) floater('Lucky!', 'hero', 'tag');
        if (ev.echo) { await sleep(180); floater('Copy!', 'hero', 'tag'); hurtEnemy(ev.echo, false, '#c7b8ff'); }
        await backlash(ev);
        await sleep(320); hs.melee = false;
      } else if (ev.type === 'throw') {
        hs.anim = 'attack'; hs.once = true; hs.f = 0; hs.melee = false;
        const v = WB.projVis(ev.weapon), w = D.weaponById[ev.weapon];
        await sleep(200);
        const glow = w.type === 'spell' ? { gold: '#ffe066', blue: '#69c0ff', violet: '#7783ff', fire: '#f15b00' }[w.fx.split('_')[1]] : null;
        const shots = Math.max(1, (ev.hits || []).length), dur = v.mode === 'straight' ? 0.3 : 0.42;
        const elem = w.type === 'spell' ? ({ gold: 'sun', blue: 'frost', violet: 'void', fire: 'fire' }[w.fx.split('_')[1]] || 'sun') : null;
        if (elem) {   // magic: energy gathers at the caster's hand before it flies
          fx.push({ type: 'charge', x: view.hx + 12, y: g - 34, color: glow, t: 0, dur: 0.42 });
          await sleep(380);
        }
        // launch: bows twang, spells charge up, Wind Blade whooshes, everything else is thrown
        WB.Sfx.play(w.type === 'bow' ? 'bow_release' : w.type === 'spell' ? 'spell_cast' : w.id === 'windblade' ? 'wind_blade' : 'proj');
        for (let i = 0; i < shots; i++) {
          fx.push({ type: 'proj', path: v.path, info: v.info, mode: v.mode, glow, trail: elem ? glow : w.id === 'windblade' ? '#c9f6ff' : null, x0: view.hx + 14, y0: g - 34 - (shots > 1 ? (i - 1) * 4 : 0), x1: view.ex - 8, y1: eY() - (shots > 1 ? (i - 1) * 4 : 0), t: 0, dur });
          if (i < shots - 1) await sleep(110);
        }
        await sleep(dur * 1000 + 10);
        // impact: the weapon's own recording, else one made for its kind (spells by element)
        if (v.sfx && w.id !== 'windblade') WB.Sfx.file(v.sfx);
        else WB.Sfx.play(w.type === 'bow' || w.type === 'gun' ? 'hit_arrow' : w.type === 'knife' ? 'hit_knife' : w.type === 'spell' ? 'spell_' + ({ gold: 'sun', blue: 'frost', violet: 'void', fire: 'fire' }[w.fx.split('_')[1]] || 'sun') : w.id === 'windblade' ? 'hit_knife' : 'hit_star');
        fx.push({ type: 'boom', path: v.boomPath, info: v.boomInfo, x: view.ex, y: eY() + 2, t: 0 });
        // magic impacts by element: fire and sun explode, frost shatters, void pulses
        const A = WB.ASSETS.fx;
        if (elem === 'fire' || elem === 'sun') fx.push({ type: 'boom', path: 'wp/fx_blast.png', info: A.fx_blast, x: view.ex, y: eY(), t: 0, scale: elem === 'sun' ? 1.1 : 1.4, fps: 14 });
        if (elem === 'frost') fx.push({ type: 'boom', path: 'wp/fx_shatter.png', info: A.fx_shatter, x: view.ex, y: eY() - 2, t: 0, scale: 2.2, fps: 9 });
        if (elem === 'void') for (let i = 0; i < 3; i++) fx.push({ type: 'ring', x: view.ex, y: eY(), color: i % 2 ? '#c58bff' : '#7783ff', t: -i * 0.12 });
        if (elem) burst(view.ex, eY(), glow, elem === 'frost' ? 14 : 10);
        if (w.id === 'freeze' || w.id === 'luna') fx.push({ type: 'boom', path: 'wp/fx_shatter.png', info: A.fx_shatter, x: view.ex, y: eY() - 2, t: 0, scale: 2, fps: 9 });
        if (ev.braced) floater('Braced', 'enemy', 'tag');
        if (ev.pierced) floater('Pierced!', 'enemy', 'tag');
        for (const h of ev.hits || []) { hurtEnemy(h.dmg, h.crit, glow); await sleep(shots > 1 ? 200 : 120); }
        if (ev.heal) healHero(ev.heal);
        if (ev.lucky) floater('Lucky!', 'hero', 'tag');
        if (ev.echo) { await sleep(180); floater('Copy!', 'hero', 'tag'); hurtEnemy(ev.echo, false, '#c7b8ff'); }
        await backlash(ev);
        await sleep(380);
      } else if (ev.type === 'defend') {
        fx.push({ type: 'ring', x: view.hx, y: g - 30, color: '#59e3ff', t: 0 }); WB.Sfx.play('defend');
        shown.def = true; floater('Guard up', 'hero', 'tag'); plates(); await sleep(650);
      } else if (ev.type === 'guardBack') {
        shown.sg = ev.sg; shown.gb = false; fx.push({ type: 'ring', x: view.hx, y: g - 30, color: '#59e3ff', t: 0 }); WB.Sfx.play('equip'); floater('Guard back!', 'hero', 'tag'); plates(); await sleep(550);
      } else if (ev.type === 'omni') {   // 3.16.0: an OmniBox cast: its own animation, then what it does
        const av = WB.ASSETS.avatars[S().avatar] || {}, an = (av.anims || {})[ev.anim] || { n: 12, fps: 12 };
        const dur = Math.min(1700, Math.max(700, an.n / (an.fps || 12) * 1000));
        if (ev.ab === 'reality_veil' && !ev.err) veilNext();
        hs.anim = ev.ab === 'reality_veil' && !ev.err ? ev.anim + veilSuffix() : ev.forgeKind && ev.forgeKind !== 'blade' ? 'forge_raise' : ev.anim; hs.once = true; hs.f = 0; hs.melee = false;
        if (ev.phase) hs.phase = { t0: performance.now() };
        if (ev.forgeKind === 'shield' || ev.forgeKind === 'construct') { burst(view.hx + 26, g - 22, NANO.mid, 16); fx.push({ type: 'ring', x: view.hx + 26, y: g - 22, color: NANO.mid, t: 0 }); }
        if (ev.forgeKind === 'shield' && !ev.err) hs.nshield = true;
        if (ev.forgeKind === 'construct') { hs.cons = null; hs.consOn = true; }
        if (ev.drop) {   // Tumbling: through a portal at home, out of one above the creature
          hs.drop = { t0: performance.now() }; fx.push({ type: 'ring', x: view.hx, y: hY(), color: '#c58bff', t: 0 });
          fx.push({ type: 'ring', x: view.ex, y: (view.enemyTop || g - 40) - 70, color: '#ff4fa8', t: -0.15 });
        }
        if (ev.summon === 'bomb') { fx.push({ type: 'ring', x: view.hx + 14, y: hY() - 8, color: '#c58bff', t: 0 }); fx.push({ type: 'vbomb', x0: view.hx + 14, y0: hY() - 8, x1: view.ex, y1: eY(), t: -0.05, dur: dur / 1000 * 0.5 - 0.02 }); }
        if (ev.summon === 'beast') { const pd = G.pet(ev.beast); if (pd) WB.Assets.get(WB.sheet(pd.src || 'pet', ev.beast, 'idle').path); fx.push({ type: 'vbeast', id: ev.beast, t: 0, dur: dur / 1000 + 0.9, hits: [dur / 1000 * 0.5, dur / 1000 * 0.5 + 0.17] }); }
        WB.Sfx.play(ev.err ? 'status_stun' : OMNI_SFX[ev.ab] || 'spell_cast');
        floater(ev.err ? 'Code error!' : ev.name + '!', 'hero', 'tag');
        if (ev.overclock) { shown.hero -= ev.overclock; floater(hpText(-ev.overclock), 'hero', 'dmg'); plates(); }
        await sleep(dur * 0.5);
        if (ev.veil) { sprites.enemy.pullT = 1; WB.Sfx.play('spell_void'); }
        if (ev.dmg) { const n = (ev.hits || []).length || 1; for (let i = 0; i < n; i++) { const d = ev.hits && ev.hits[i] ? ev.hits[i].dmg : ev.dmg; fx.push({ type: 'ring', x: view.ex, y: eY(), color: OMNI_COL[S().avatar] || '#ff4fa8', t: 0 }); if (d) hurtEnemy(d, n === 1, OMNI_COL[S().avatar]); if (n > 1) await sleep(170); } }
        if (ev.vanish) { await sleep(250); es.vanish = 1; WB.Sfx.play('spell_void'); burst(view.ex, eY(), '#c58bff', 16); floater('Into the void', 'enemy', 'tag'); }
        if (ev.heal) { fx.push({ type: 'ring', x: view.hx, y: hY(), color: '#6ee7a0', t: 0 }); healHero(ev.heal); }
        if (ev.self) { shown.hero -= ev.self; floater(hpText(-ev.self), 'hero', 'dmg'); shake = Math.max(shake, 0.6); }
        if (ev.petHeal && ps) { shown.pet = Math.min(st.pet.max, shown.pet + ev.petHeal); floater(hpText(ev.petHeal), 'pet', 'heal'); }
        if (ev.petHurt && ps) { shown.pet -= ev.petHurt; ps.flash = 0.5; floater(hpText(-ev.petHurt), 'pet', 'dmg'); }
        if (ev.sg != null) { shown.sg = ev.sg; shown.gb = false; }
        const tag = !ev.err && (ev.forgeKind ? { blade: 'Nano blade', shield: 'Nano shield up', construct: 'Construct built' }[ev.forgeKind] : OMNI_TAG[ev.ab]); if (tag) setTimeout(() => floater(tag, OMNI_ON_ME[ev.ab] ? 'hero' : 'enemy', 'tag'), 280);
        if (ev.glitch) setTimeout(() => floater('AI corrupted', 'hero', 'tag'), 600);
        plates(); await sleep(dur * 0.5 + 250);
      } else if (ev.type === 'anchor') {
        WB.Sfx.play('spell_void'); fx.push({ type: 'ring', x: view.hx, y: hY(), color: '#ff4fa8', t: 0 }); burst(view.hx, hY(), '#ff4fa8', 14);
        hs.anim = 'anchor_point'; hs.once = true; hs.f = 0; shown.hero = ev.heal; floater('Anchor Point!', 'hero', 'tag'); plates(); await sleep(900);
      } else if (ev.type === 'banished') {   // 3.16.3: it loses its turn in the void, then a portal spits it back out
        await sleep(350); floater('Lost in the void', 'enemy', 'miss'); await sleep(550);
        es.vanish = 0; WB.Sfx.play('spell_void'); fx.push({ type: 'ring', x: view.ex, y: eY(), color: '#c58bff', t: 0 }); burst(view.ex, eY(), '#ff4fa8', 12); await sleep(450);
      } else if (ev.type === 'confusedHit') { veilNext();
        es.anim = 'attack'; es.once = true; es.f = 0; await sleep(300); floater('Confused!', 'enemy', 'tag'); hurtEnemy(ev.dmg, false, '#9fe8ff'); await sleep(450);
      } else if (ev.type === 'haste') {
        floater('Hasted!', 'enemy', 'tag'); WB.Sfx.play('status_stun'); await sleep(350);
      } else if (ev.type === 'spAttack') {
        const A = WB.ASSETS.fx, sp = D.SPECIALS[ev.sp];
        hs.anim = 'attack'; hs.once = true; hs.f = 0; hs.melee = false;
        WB.Sfx.play(sp.sfx); floater(sp.name + '!', 'hero', 'tag');
        if (ev.sp === 'drain') {
          for (let i = 0; i < 3; i++) { fx.push({ type: 'proj', path: 'wp/sa_drain.png', info: A.sa_drain, mode: 'straight', scale: 2.5, x0: view.ex, y0: eY() - i * 4, x1: view.hx, y1: hY(), t: 0, dur: 0.5 }); await sleep(140); }
          await sleep(500); fx.push({ type: 'ring', x: view.hx, y: g - 30, color: '#ff6bd5', t: 0 });
        } else {
          await sleep(320);
          fx.push({ type: 'boom', path: 'wp/' + sp.fx + '.png', info: A[sp.fx], x: view.ex, y: eY(), t: 0, scale: ev.sp === 'nova' ? 2.4 : 2, fps: 10 });
          await sleep(260);
          if (ev.dmg) hurtEnemy(ev.dmg, true, ev.sp === 'nova' ? '#59e3ff' : '#ff6bd5');
          if (ev.sp === 'nova' && WB.Battle.st.enemy.hp > 0) { await sleep(300); floater('Stunned 3 turns', 'enemy', 'tag'); }
          if (ev.loot) { await sleep(300); WB.Sfx.play('buy'); floater('+1 ' + D.POTIONS.find((p) => p.id === ev.loot).name, 'hero', 'heal'); }
          if (ev.lootCoins) { await sleep(300); floater('+' + ev.lootCoins + ' coins', 'hero', 'heal'); }
        }
        plates(); await sleep(600);
      } else if (ev.type === 'drain') {
        const A = WB.ASSETS.fx;
        fx.push({ type: 'proj', path: 'wp/sa_drain.png', info: A.sa_drain, mode: 'straight', scale: 2.5, x0: view.ex, y0: eY(), x1: view.hx, y1: hY(), t: 0, dur: 0.55 });
        WB.Sfx.play('special_drain');
        shown.enemy -= ev.dmg; floater(hpText(-ev.dmg), 'enemy', 'dmg'); plates();
        await sleep(560);
        if (ev.heal) healHero(ev.heal);
        plates(); await sleep(450);
      } else if (ev.type === 'potion' && ev.petHeal != null) {
        // on your pet: the same bubble and pops, over its head
        const pdef = G.pet(st.pet.id), ptop = (view.petTop || g - 46) - 12, px = view.px;
        WB.Sfx.play('potion');
        fx.push({ type: 'boom', path: POT_FX.bubble, info: POT_FX.bubbleInfo, x: px, y: ptop, t: 0, scale: 1, fps: 13 });
        await sleep(380);
        for (let i = 0; i < 6; i++) fx.push({ type: 'boom', path: POT_FX.pop, info: POT_FX.popInfo, x: px + Math.round(Math.cos(i * 1.05) * 16), y: ptop + 4 + Math.round(Math.sin(i * 1.05) * 12), t: -i * 0.06, scale: 1, fps: 10 });
        await sleep(180);
        fx.push({ type: 'ring', x: px, y: g - 30, color: '#6ee7a0', t: 0 });
        shown.pet = st.pet.hp; floater(hpText(ev.petHeal), 'pet', 'heal'); if (ev.revived) setTimeout(() => floater('Up!', 'pet', 'tag'), 250);
        plates(); await sleep(650);
      } else if (ev.type === 'potion') {
        // over your head: a bubble swells and bursts; healing sprinkles little pops, anything else flares orange
        const pd = D.POTIONS.find((q) => q.id === ev.potion) || {}, heals = pd.kind === 'heal' || pd.food, hx = view.hx + Math.round(hs.adv), top = (view.heroTop || g - 46) - 12;
        WB.Sfx.play('potion');
        fx.push({ type: 'boom', path: POT_FX.bubble, info: POT_FX.bubbleInfo, x: hx, y: top, t: 0, scale: 1, fps: 13 });
        await sleep(380);
        if (heals || ev.heal) for (let i = 0; i < 6; i++) fx.push({ type: 'boom', path: POT_FX.pop, info: POT_FX.popInfo, x: hx + Math.round(Math.cos(i * 1.05) * 16), y: top + 4 + Math.round(Math.sin(i * 1.05) * 12), t: -i * 0.06, scale: 1, fps: 10 });
        else fx.push({ type: 'boom', path: POT_FX.burst, info: POT_FX.burstInfo, x: hx, y: top, t: 0, scale: 1, fps: 12 });
        await sleep(180);
        fx.push({ type: 'ring', x: hx, y: g - 30, color: ev.heal ? '#6ee7a0' : ev.guardGain != null ? '#59e3ff' : '#ff9a3d', t: 0 });
        healHero(ev.heal);
        if (ev.sg !== undefined) { shown.sg = ev.sg; if (ev.guardGain) shown.gb = false; plates(); }
        if (ev.guardGain) floater((st.shield ? (st.shield.belt ? 'Belt' : 'Shield') : 'Guard') + ' +' + ev.guardGain, 'hero', 'tag');
        if (ev.dmg) { await sleep(250); hurtEnemy(ev.dmg, true, '#c58bff'); fx.push({ type: 'ring', x: view.ex, y: eY(), color: '#c58bff', t: 0 }); }
        plates(); await sleep(650);
      } else if (ev.type === 'magic') {
        const m = D.magicById[ev.item], t = m.fx.type;
        const col = { ring: '#c7b8ff', book: '#b07cff', clover: '#6ee7a0', heal: '#6ee7a0', cleanse: '#fff3a0', dragon: '#ff8a3d', guard: '#59e3ff', harden: '#59e3ff', spikes: '#ff9a3d', valor: '#ffb347', fury: '#ff6b3d', blast: '#9fe8ff', drain: '#ff6bd5', status: '#c58bff', break: '#ffb347', seer: '#b07cff', reflect: '#9fe8ff', dodge: '#7a6cff' }[t] || '#c7b8ff';
        WB.Sfx.play(t === 'heal' || t === 'cleanse' || t === 'dragon' ? 'potion' : t === 'ring' || t === 'blast' ? 'special_nova' : t === 'clover' ? 'level' : 'spell_cast');
        const onEnemy = ['blast', 'drain', 'status', 'break', 'seer'].includes(t);
        fx.push({ type: 'ring', x: view.hx, y: hY(), color: col, t: 0 }); burst(view.hx, hY(), col, 12);
        WB.Assets.get('mg/' + ev.item + '.png');
        fx.push({ type: 'proj', path: 'mg/' + ev.item + '.png', info: { w: 64, h: 64, n: 1 }, mode: 'straight', scale: 0.5, x0: view.hx, y0: hY() - 26, x1: onEnemy ? view.ex : view.hx, y1: onEnemy ? eY() : hY() - 40, t: 0, dur: onEnemy ? 0.45 : 0.5 });
        await sleep(onEnemy ? 480 : 300);
        floater(m.name, 'hero', 'tag');
        if (onEnemy) {
          fx.push({ type: 'ring', x: view.ex, y: eY(), color: col, t: 0 }); burst(view.ex, eY(), col, 14);
          fx.push({ type: 'boom', path: MAGIC_HIT, info: { w: 128, h: 96, n: 8 }, x: view.ex, y: eY() - 6, t: 0, scale: 0.9, fps: 14 });   // a crackle of magic over the creature
          for (const [i, hh] of (ev.hits || []).entries()) { hurtEnemy(hh.dmg, true, col); if (i < ev.hits.length - 1) await sleep(220); }
          if (ev.status) { WB.Sfx.play(ev.status === 'freeze' ? 'spell_frost' : ev.status === 'stun' ? 'status_stun' : 'status_' + (['poison', 'burn', 'bleed'].includes(ev.status) ? ev.status : 'stun')); floater({ poison: 'Poisoned', burn: 'Burning', bleed: 'Cursed', freeze: 'Frozen', stun: 'Stunned', weaken: 'Weakened' }[ev.status], 'enemy', 'tag'); }
          if (t === 'seer' || t === 'break') floater(t === 'seer' ? 'Stunned' : 'Guard broken', 'enemy', 'tag');
        }
        if (ev.heal) healHero(ev.heal);
        plates(); await sleep(700);
      } else if (ev.type === 'flee') { await sleep(ev.ok ? 500 : 650); }
      else if (ev.type === 'regen') { healHero(ev.heal); await sleep(380); }
      else if (ev.type === 'revive') { WB.Sfx.play('level'); fx.push({ type: 'ring', x: view.hx, y: hY(), color: '#ff8a3d', t: 0 }); burst(view.hx, hY(), '#ff8a3d', 18); shown.hero = 1; floater('Ember Heart!', 'hero', 'tag'); hs.anim = 'idle'; plates(); await sleep(900); }
      else if (ev.type === 'timeout') { WB.Sfx.tone(196, 0.3); floater('Too slow!', 'hero', 'tag'); await sleep(750); }
      else if (ev.type === 'hstun') { WB.Sfx.play('status_stun'); floater('Stunned', 'hero', 'tag'); hs.anim = 'hurt'; hs.once = true; hs.f = 0; await sleep(750); }
      else if (ev.type === 'hdot') { WB.Sfx.play('status_' + (ev.dot === 'venom' ? 'poison' : ev.dot)); shown.hero -= ev.dmg; floater(hpText(-ev.dmg), 'hero', ev.dot); plates(); await sleep(520); }
      else if (ev.type === 'down') { hs.anim = 'down'; hs.once = true; hs.f = 0; WB.Bgm.stop(500); WB.Sfx.play('lose'); await sleep(1100); }
    } else {
      if (ev.type === 'attack' || ev.type === 'special' || ev.type === 'magic') {
        if (!ev.combo) { es.flash = 0.28; await sleep(300); }   // it flashes white: brace yourself
        es.advTo = ev.type === 'attack' ? 22 : 10;
        es.anim = ev.type; es.once = true; es.f = 0;   // attack / magic / special rows (missing rows fall back to attack)
        if (ev.type === 'special' && !ev.combo) { floater(ev.name + '!', 'enemy', 'tag'); WB.Sfx.play(FX_SFX[st.enemy.moves.special[1]] || 'special_nova'); }
        if (ev.type === 'magic') await enemySpell(false);
        else if (ev.type === 'special' && st.enemy.moves.special[1] !== 'multi' && st.enemy.moves.special[1] !== 'quake') await enemySpell(true);
        else { await sleep(ev.combo ? 200 : 380); if (ev.type === 'special') shake = 1.6; }
        if (ev.mirror) floater('Copied!', 'enemy', 'tag');
        if (ev.blocked) { fx.push({ type: 'ring', x: view.hx, y: g - 30, color: '#59e3ff', t: 0 }); if (ev.sg !== undefined) shown.sg = ev.sg; floater((ev.sg !== undefined ? 'Shield −' : 'Blocked ') + ev.soak, 'hero', 'tag'); plates(); }
        if (ev.blocked) WB.Sfx.play('shield_block');
        if (ev.guardBreak) { shown.gb = true; shown.def = false; plates(); setTimeout(() => { floater('Guard broken!', 'hero', 'tag'); WB.Sfx.play('hit_mace'); shake = Math.max(shake, 0.9); }, 260); }
        if (ev.redirected) { floater('Redirected!', 'hero', 'tag'); fx.push({ type: 'ring', x: view.hx + 26, y: hY(), color: '#ff4fa8', t: 0 }); WB.Sfx.play('spell_void'); await sleep(260); fx.push({ type: 'ring', x: view.ex, y: eY(), color: '#ff4fa8', t: 0 }); hurtEnemy(ev.redirected, true, '#ff4fa8'); }
        else if (ev.dodged) { if (ev.nshield) { hs.nshield = false; burst(view.hx + 22, g - 30, NANO.mid, 20); fx.push({ type: 'ring', x: view.hx + 22, y: g - 30, color: NANO.mid, t: 0 }); WB.Sfx.play('defend'); } floater(ev.evaded ? ev.evaded + '!' : 'Dodged!', 'hero', 'miss'); if (!ev.evaded) { hs.anim = 'walk'; hs.once = true; hs.f = 0; } }
        else if (ev.clone) { floater('Hit the copy!', 'hero', 'tag'); fx.push({ type: 'ring', x: view.hx - 22, y: hY(), color: '#c7b8ff', t: 0 }); }
        else if (ev.dmg > 0) hurtHero(ev.dmg, ev.type === 'special');
        else if (ev.blocked) { await sleep(200); floater('No damage', 'hero', 'miss'); }   // the shield took all of it
        if (ev.petGuard && ps) { floater('Guarded!', 'pet', 'tag'); fx.push({ type: 'ring', x: view.px, y: g - 14, color: '#59e3ff', t: 0 }); WB.Sfx.play('shield_block'); }
        if (ev.pet && ps) { ps.flash = 0.5; shown.pet -= ev.pet; floater(hpText(-ev.pet), 'pet', 'dmg'); if (ev.petKO) setTimeout(() => floater('KO', 'pet', 'tag'), 250); plates(); }
        if (ev.petCounter && ps) { await sleep(220); ps.lunge = 1; floater(st.pet.skill.name + '!', 'pet', 'tag'); WB.Sfx.play('hit_dagger'); await sleep(200); hurtEnemy(ev.petCounter, false, '#59e3ff'); }
        if (ev.petSave) { await sleep(260); floater('Second Wind!', 'pet', 'tag'); WB.Sfx.play('potion'); fx.push({ type: 'ring', x: view.hx, y: hY(), color: '#6ee7a0', t: 0 }); healHero(ev.petSave); }
        if (ev.reversed) { await sleep(200); bolt('hero', 'enemy', '#59e3ff'); await sleep(260); floater('Reversed!', 'hero', 'tag'); hurtEnemy(ev.reversed, false, '#59e3ff'); }
        if (ev.spiked) { await sleep(200); bolt('hero', 'enemy', '#ff9a3d'); await sleep(260); floater('Thorns!', 'hero', 'tag'); hurtEnemy(ev.spiked, false, '#ff9a3d'); }
        if (ev.countered) { await sleep(200); bolt('hero', 'enemy', '#ff9a3d'); await sleep(260); hurtEnemy(ev.countered, false, '#ff9a3d'); }
        if (ev.mirrored) { await sleep(200); bolt('hero', 'enemy', '#9fe8ff'); await sleep(260); hurtEnemy(ev.mirrored, false, '#9fe8ff'); }
        if (ev.thorns) { await sleep(160); floater('Thorns', 'hero', 'tag'); hurtEnemy(ev.thorns, false, '#7ee06a'); }
        if (ev.status) { await sleep(220); floater(ev.status, 'hero', 'tag'); plates(); }
        if (ev.eheal) { await sleep(200); shown.enemy += ev.eheal; floater(hpText(ev.eheal), 'enemy', 'heal'); plates(); }
        await sleep(ev.combo !== undefined && ev.combo < 2 ? 180 : 560);
      } else if (ev.type === 'ambush') { WB.Sfx.play('charge'); flash('#ff6b5b'); shake = Math.max(shake, 0.8); floater('Ambush!', 'enemy', 'tag'); await sleep(650); }
      else if (ev.type === 'charge') { WB.Sfx.play('charge'); floater('Charging!', 'enemy', 'tag'); plates(); await sleep(800); }
      else if (ev.type === 'brace' || ev.type === 'ward') {
        WB.Sfx.play('defend'); fx.push({ type: 'ring', x: view.ex, y: eY(), color: ev.type === 'ward' ? '#c58bff' : '#ff9a3d', t: 0 });
        floater(ev.type === 'brace' ? 'Defending' : 'Ward', 'enemy', 'tag');
        if (ev.heal) { shown.enemy += ev.heal; setTimeout(() => floater(hpText(ev.heal), 'enemy', 'heal'), 250); }
        plates(); await sleep(800);
      }
      else if (ev.type === 'eflee') {
        if (ev.ok) { es.run = true; WB.Sfx.play('wind_blade'); floater('Fled!', 'enemy', 'tag'); await sleep(900); }
        else { floater('Can’t escape', 'enemy', 'tag'); es.anim = 'hurt'; es.once = true; es.f = 0; await sleep(700); }
      }
      else if (ev.type === 'frozen' || ev.type === 'stunned' || ev.type === 'miss') { if (ev.confused) veilNext(); if (ev.type === 'stunned') WB.Sfx.play('status_stun'); else if (ev.type === 'frozen') WB.Sfx.play('spell_frost'); floater(ev.type === 'miss' ? 'Miss' : ev.type === 'stunned' ? 'Stunned' : 'Frozen', ev.type === 'miss' ? 'hero' : 'enemy', ev.type === 'miss' ? 'miss' : 'tag'); await sleep(650); }
      else if (ev.type === 'dot') { WB.Sfx.play('status_' + ev.dot); shown.enemy -= ev.dmg; floater(hpText(-ev.dmg), 'enemy', ev.dot); plates(); await sleep(520); }
      else if (ev.type === 'say') { bubble(ev.line); await sleep(Math.min(2400, 900 + ev.line.length * 22)); }
      else if (ev.type === 'ability') {
        WB.Sfx.play('special_nova'); shake = 1.2; floater(ev.name, 'enemy', 'tag');
        fx.push({ type: 'ring', x: view.ex, y: eY(), color: ev.color || '#ff6b3d', t: 0 }); fx.push({ type: 'ring', x: view.ex, y: eY(), color: ev.color || '#ff6b3d', t: -0.18 }); burst(view.ex, eY(), ev.color || '#ff6b3d', 18);
        plates(); await sleep(1000);
      }
      else if (ev.type === 'transform') {   // the Dark Fairy's second form: cocoon, then wings
        es.id = ev.sprite; es.anim = 'transform'; es.once = true; es.f = 0; WB.Sfx.play('special_nova');
        fx.push({ type: 'ring', x: view.ex, y: eY(), color: '#b07cff', t: 0 }); burst(view.ex, eY(), '#b07cff', 20);
        await sleep(1900); shake = 1.2; burst(view.ex, eY(), '#e0c4ff', 24); floater('True Wings!', 'enemy', 'tag');
        if (ev.heal) { shown.enemy += ev.heal; floater(hpText(ev.heal), 'enemy', 'heal'); }
        plates(); await sleep(700);
      }
      else if (ev.type === 'druidRun') { WB.Bgm.stop(600); es.anim = 'flee'; es.once = false; es.f = 0; es.run = true; WB.Sfx.play('wind_blade'); floater('Flees!', 'enemy', 'tag'); await sleep(1100); }
      else if (ev.type === 'mobNext') {   // the next creature in the mob steps up to the front
        const nf = st.foes[ev.mob], sp = sprites.foes[ev.mob]; sp.gone = true;
        Object.assign(sprites.enemy, { id: nf.id, anim: 'idle', f: 0, once: false, fade: 1, adv: 0, advTo: 0, enter: 0.6, flash: 0, run: false, runX: 0 });
        shown.enemy = disp.enemy = ghost.enemy = nf.hp; floater('Next!', 'enemy', 'tag'); plates(); await sleep(700);
      }
      else if (ev.type === 'die' && ev.mobFall) { es.anim = 'death'; es.once = true; es.f = 0; es.flash = 0; WB.Sfx.play('hit'); flash(); await sleep(1000); }
      else if (ev.type === 'die') { es.anim = 'death'; es.once = true; es.f = 0; es.flash = 0; WB.Sfx.play('hit'); flash(); WB.Bgm.stop(350); await sleep(1100); WB.Sfx.play('victory'); await sleep(500); }
    }
  }

  function finish(st) {
    stopTimer(); tmr = null;
    const res = WB.Battle.end();
    shown.hero = Math.max(0, Math.min(st.hero.hp, st.hero.max)); shown.enemy = Math.max(0, st.enemy.hp); if (st.pet) shown.pet = st.pet.hp; plates();
    if (res.result !== 'win' && res.result !== 'lose') WB.Bgm.stop(700);
    const c = D.CREATURES[enc.creature];
    const ban = $('#b-banner');
    let title, body;
    const petNote = st.pet && st.pet.hp <= 0 ? ` ${WB.esc(st.pet.name)} was knocked out and is resting. It recovers over time.` : '';
    if (enc.nemesis) {
      const bd = D.BOSSES[enc.creature];
      if (res.result === 'win') { title = 'Boss defeated!'; body = `<p>${WB.esc(c.name)} is beaten.${res.newKind ? ' First time: +250 bonus coins.' : ''}${res.egg ? ' It dropped a ' + D.eggById[res.egg].name + ': it’s in your nest.' : ''}${petNote}</p><div class="outcome">${WB.UI.pills(res.granted)}${res.egg ? `<span class="reward-pill thing">${WB.eggImg(res.eggArt || res.egg, 20)}${D.eggById[res.egg].name}</span>` : ''}</div>`; }
      else if (res.result === 'lose') { title = 'Defeated by a boss'; body = `<p>${WB.esc(c.name)} knocks you back ${res.levelsLost} level${res.levelsLost === 1 ? '' : 's'}: you’re level ${S().level} now (was ${res.levelFrom}). Your worlds, weapons and items are safe, and levels you win back don’t pay level-up coins twice.${petNote}</p><div class="outcome"><span class="reward-pill lost">−${res.levelsLost} levels</span></div>`; }
      else { title = 'You got away'; body = `<p>You escaped ${WB.esc(c.name)}. ${bd ? '' : ''}It still roams the roads.${petNote}</p>`; }
    } else if (res.result === 'win') {
      title = res.boss ? 'Guardian defeated!' : res.rematch ? 'Rematch won!' : enc.creature === 'druid' ? 'The Druid flees' : res.mob ? 'Mob defeated!' : 'Victory!';
      body = `<p>${res.boss ? 'You cleared ' + WB.esc(res.boss.name) + '.' : res.arena ? (res.mob ? 'All ' + res.mob + ' creatures of ' + WB.esc(res.rematch.name) + ' are beaten.' : 'The ' + WB.esc(c.name) + ' of ' + WB.esc(res.rematch.name) + ' is beaten.') : res.rematch ? WB.esc(c.name) + ' falls again. Rematches pay half.' : res.mob ? 'All ' + res.mob + ' creatures are beaten.' : 'The ' + WB.esc(c.name) + ' is beaten.'}${res.newKind ? ' New creature logged.' : ''}${res.egg ? ' You got a ' + D.eggById[res.egg].name + ' (Missions → Merlin).' : ''}${petNote}</p><div class="outcome">${WB.UI.pills(res.granted)}${res.egg ? `<span class="reward-pill thing">${WB.eggImg(res.eggArt || res.egg, 20)}${D.eggById[res.egg].name}</span>` : ''}</div>`;
    } else if (res.result === 'lose') {
      title = 'Knocked down';
      body = `<p>${res.lostCoins ? 'You dropped ' + WB.fmt(res.lostCoins) + ' coins as you fell. ' : ''}HP refills in ${WB.UI.dur(WB.Game.minsToFull())}, or drink a potion.${enc.boss ? ' The guardian waits on the world map.' : ''}${petNote}</p>${res.lostCoins || res.lostEggs ? `<div class="outcome">${res.lostCoins ? `<span class="reward-pill lost">${WB.icon('coin', 2)}-${WB.fmt(res.lostCoins)}</span>` : ''}</div>` : ''}`;
      if (res.lostCoins) floater('-' + WB.fmt(res.lostCoins) + ' coins', 'hero', 'coinloss');
    } else if (res.result === 'escaped') {
      title = 'It got away';
      body = `<p>The ${WB.esc(c.name)} fled, badly hurt.${enc.boss ? ' The guardian waits on the world map.' : ''}${petNote}</p><div class="outcome">${WB.UI.pills(res.granted)}</div>`;
    } else {
      title = 'You got away';
      body = `<p>No harm done.${enc.boss ? ' Challenge the guardian again from the world map.' : ''}${petNote}</p>`;
    }
    // gear notes: charms that ran out, gear that needs a repair
    const gearNote = [res.charmsOut && res.charmsOut.length ? WB.esc(res.charmsOut.join(', ')) + (res.charmsOut.length > 1 ? ' are' : ' is') + ' used up.' : '', res.worn && res.worn.length ? WB.esc(res.worn.join(', ')) + ' need' + (res.worn.length > 1 ? '' : 's') + ' a repair.' : ''].filter(Boolean).join(' ');
    if (gearNote) body += `<p class="b-gear">${WB.icon('sword', 1)} ${gearNote}</p>`;
    ban.className = 'b-banner ' + res.result;
    ban.innerHTML = `<h3>${title}</h3>${body}<button class="btn block ${res.result === 'win' ? 'gold' : ''}" type="button" id="b-done">Continue walking</button>`;
    ban.hidden = false;
    $('#b-actions').hidden = true; $('#b-log').hidden = true;   // the result takes the panel; the stage stays visible
    $('#b-done').onclick = () => close(res);
    $('#b-done').focus({ preventScroll: true });
  }

  function close(res) {
    cancelAnimationFrame(raf); clearInterval(typeT); tmr = null;
    if (BU.ro) BU.ro.disconnect();
    $('#battle').hidden = true; $('#battle').innerHTML = '';
    WB.UI.histDone('battle'); WB.UI.lockScroll('battle', false);
    WB.Bgm.stop();
    document.documentElement.classList.remove('battling');
    if (WB.view) {
      WB.view.paused = false;
      WB.view.playOutcome(enc, { anim: res.result === 'win' ? 'win' : 'leave' });
    }
    WB.UI.flushToasts();
    WB.bus.emit('battleEnd', { result: res.result, creature: enc.creature, boss: !!enc.boss, nemesis: !!enc.nemesis, mob: res.mob || 0 });
    if (res.boss) WB.UI.toast({ kicker: 'Guardian defeated', title: res.boss.name + ' cleared', icon: 'trophy', cls: 'big' });
    if (res.nemesis) WB.UI.toast({ kicker: 'Boss defeated', title: D.CREATURES[res.nemesis].name, icon: 'trophy', cls: 'big' });
    if (res.levelsLost) WB.UI.toast({ kicker: 'Boss defeat', title: 'Back to level ' + S().level, cls: 'warn' });
    WB.UI.updateHud(); WB.UI.render();
    enc = null;
  }
})();
