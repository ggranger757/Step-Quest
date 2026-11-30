/* Step Quest — the OmniBox (3.16.0): the Technomancers' battle magic, from the Children of Zyxth magic system.
   Only on a phone that has unlocked the Technomancers (D.LABS_TM, 02-data.js).

   · Anima: every battle starts with 80. Each turn the Soul Engine link refills 8 (3.16.4: toned down).
   · Casting code: every ability has an error chance (its complexity). An error runs the ability's documented failure
     instead (a portal collapses, an illusion flickers, nanobots turn on you...).
   · Anima degradation: casting on back-to-back turns costs +25% and adds +5% error per turn in a row.
   · Overclocking: short on anima, you can still cast by burning your own life force (dull anima): the missing anima
     costs HP (0.5% of max HP per point) and the cast is +15% more likely to error. Three overclocks in one battle
     corrupt the OmniBox AI: +10% error for the rest of the battle, and it stops estimating risk.
   · The OmniBox AI: before you cast it shows each ability's real error chance and suggests a move for the moment.
   Abilities run inside the battle engine (05b-battle.js: the 'omni' move) and use its effects where they match:
   stun, freeze, weaken, guard break, dodge, clones, fury, guard; plus confusion, haste, nano swarm, redirect, evade,
   forge, sure crits and Anchor Point, which 05b handles too. */
(() => {
  const D = WB.DATA, G = WB.Game, B = WB.Battle;
  const pct = (v) => Math.round(v * 100) + '%';
  const LANG = { chronomancer: 'Temporaltext', holoillusionist: 'Whisper', nanomancer: 'Nanohive', voidwalker: 'Foldspeak' };
  D.OMNI_LANG = LANG;
  D.OMNI = { ANIMA: 80, REGEN: 8, HEAT_COST: 0.25, HEAT_ERR: 0.05, OC_HP: 0.005, OC_ERR: 0.15, GLITCH_AT: 3, GLITCH_ERR: 0.1, MAX_ERR: 0.65 };

  // copy a snapshot back onto a live battle object (plain data only; methods stay)
  const restore = (obj, snap) => {
    Object.keys(obj).forEach((k) => { if (!(k in snap) && typeof obj[k] !== 'function') delete obj[k]; });
    Object.keys(snap).forEach((k) => { obj[k] = snap[k]; });
  };
  // c = { st, h, e, ev, x (engine helpers), base (your plain Strike), heal(frac), hurt(frac), strike(times, pierce) }
  const A = [
    // ---------- Chronomancer · Temporaltext ----------
    { id: 'temporal_lag', cls: 'chronomancer', name: 'Temporal Lag', code: 'TEMPORAL_LAG_01', cost: 25, err: 0.08, tag: 'Dodge 50% ×2 · next Strike crits',
      run: (c) => { c.h.evade = { n: 2, p: 0.5, why: 'Temporal Lag' }; c.h.sureCrit = 1; return 'Time crawls around you: a 50% chance to dodge each of the next 2 attacks, and your next Strike is a sure critical.'; },
      fail: (c) => { c.h.evade = { n: 1, p: 0.3, why: 'Temporal Lag' }; c.h.weak = Math.max(c.h.weak || 0, 1); return 'Casting code error: the dilation collapses early. You’re left disoriented (−30% damage next turn) with only a 30% dodge on the next attack.'; } },
    { id: 'stutter_field', cls: 'chronomancer', name: 'Stutter Field', code: 'STUTTER_FIELD_03', cost: 45, err: 0.15, tag: 'Freezes it for a turn',
      run: (c) => { const was = c.e.charging; c.e.charging = false; c.e.freeze = Math.max(c.e.freeze || 0, 1); return 'A Stutter Field locks ' + c.e.name + ' in a frozen second for a turn' + (was ? ', and its charged attack fizzles.' : '.'); },
      fail: (c) => { if (Math.random() < 0.5) { c.e.freeze = Math.max(c.e.freeze || 0, 1); return 'Graviton field unstable: it only holds ' + c.e.name + ' for 1 turn.'; } c.e.haste = 1; return 'Graviton field unstable: time inside lurches FORWARD. ' + c.e.name + ' will act twice next turn!'; } },
    { id: 'time_stitch', cls: 'chronomancer', name: 'Time Stitch', code: 'TIME_STITCH_02', cost: 35, err: 0.12, tag: 'Undoes its whole last turn',
      can: (st) => (st.rewind ? '' : 'Nothing to undo yet: it hasn’t acted.'),
      run: (c) => {   // 3.16.4: stitch time back to the moment before the creature acted. Every hit, ailment and buff it caused is gone.
        const r = c.st.rewind, h = c.h, e = c.e, b0 = h.hp, ehp = e.hp;
        restore(h, r.h); const got = h.hp - b0; if (got > 0) c.ev.heal = got;
        const KEEP = ['hp', 'stun', 'freeze', 'banished', 'confused', 'weaken', 'sunder', 'nano', 'poison', 'burn', 'bleed', 'immune', 'haste'];
        const kept = {}; KEEP.forEach((k) => { kept[k] = e[k]; }); restore(e, r.e); Object.assign(e, kept); e.hp = Math.min(ehp, r.e.hp);
        if (c.st.pet && r.pet != null && r.pet > c.st.pet.hp) { c.ev.petHeal = r.pet - c.st.pet.hp; c.st.pet.hp = r.pet; }
        if (c.st.sg && r.sg) { Object.assign(c.st.sg, r.sg); c.ev.sg = c.st.sg.hp; }
        c.st.rewind = null;
        return 'Time Stitch: you sew the last few seconds back together. ' + c.e.name + '’s whole turn never happened' + (got > 0 ? ': +' + got + ' HP back' : '') + ', and anything it did to you or itself is undone.';
      },
      fail: (c) => {   // inaccurate reversion: only part of the damage comes back, and its effects stay
        const r = c.st.rewind, lost = Math.max(0, r.h.hp - c.h.hp), got = lost ? c.heal(Math.floor(lost / 2) / c.h.max) : 0; c.st.rewind = null;
        return 'Casting code error: inaccurate reversion parameters. The stitch frays: ' + (got ? 'only +' + got + ' HP comes back' : 'nothing comes back') + ', and whatever else it did stays done.';
      } },
    { id: 'second_wind', cls: 'chronomancer', name: 'Second Wind', code: 'SECOND_WIND_04', cost: 50, err: 0.12, tag: 'Restores your HP to full · clears ailments · once a battle',
      can: (st) => (st.omni.windUsed ? 'Already used this battle.' : st.hero.hp >= st.hero.max ? 'Your HP is already full.' : ''),
      run: (c) => {   // 3.16.4: rewinds your body to before the fight: full HP
        const h = c.h; c.st.omni.windUsed = true;
        const got = c.heal(1); h.poison = h.venom = h.burn = h.bleed = h.weak = h.stun = 0;
        return 'Second Wind: your body rewinds to before the fight. HP fully restored (+' + got + '), and every ailment is undone.';
      },
      fail: (c) => { const d = c.hurt(0.08); c.h.weak = Math.max(c.h.weak || 0, 1); return 'Casting code error: you overshot the reversion window. Your wounds worsen (−' + d + ' HP) and you’re weakened for a turn.'; } },

    // ---------- Holoillusionist · Whisper ----------
    { id: 'reality_veil', cls: 'holoillusionist', name: 'Reality Veil', code: 'REALITY_VEIL_01', cost: 35, err: 0.12, illusion: true, tag: 'Drags it into a veil · 50% miss ×2',
      run: (c) => { c.e.confused = 2; c.ev.veil = true; return 'Reality Veil! ' + c.e.name + ' is dragged into a false world. For 2 turns it has a 50% chance to miss, and sometimes it hits itself.'; },
      fail: (c) => { c.e.confused = 1; c.ev.veil = true; return 'Casting code error: the illusion flickers. ' + c.e.name + ' is only fooled for 1 turn.'; } },
    { id: 'neural_hotwire', cls: 'holoillusionist', name: 'Neural Hotwire', code: 'NEURAL_HOTWIRE_02', cost: 30, err: 0.14, illusion: true, tag: 'Stuns 1 turn · weakens 2',
      run: (c) => { c.e.stun = Math.max(c.e.stun || 0, 1); c.e.weaken = Math.max(c.e.weaken || 0, 2); c.e.charging = false; return 'Neural Hotwire overrides ' + c.e.name + '’s senses: stunned for a turn, and its attacks weakened for 2.'; },
      fail: (c) => { c.e.immune = true; return 'Casting code error: the sensory overload backfires. ' + c.e.name + ' resists, and its mind is now immune to your illusions for this battle.'; } },
    { id: 'echostep', cls: 'holoillusionist', name: 'Echostep', code: 'ECHOSTEP_01', cost: 30, err: 0.1, tag: 'Holo doubles take the next hits (2 turns)',
      run: (c) => { c.h.clone = Math.max(c.h.clone || 0, 2); return 'Echostep: holographic doubles flicker around you. For 2 turns the creature strikes the copies instead of you.'; },
      fail: (c) => { c.h.clone = Math.max(c.h.clone || 0, 1); return 'Casting code error: the duplicates glitch and collapse early. They hold for 1 turn.'; } },
    { id: 'dreamwalk', cls: 'holoillusionist', name: 'Dreamwalk', code: 'DREAMWALK_03', cost: 40, err: 0.15, illusion: true, tag: '1.4× psychic hit · steals its plan',
      run: (c) => { const was = c.e.charging; c.e.charging = false; c.strike(1.4, true); c.e.weaken = Math.max(c.e.weaken || 0, 2); return 'Dreamwalk: you slip into ' + c.e.name + '’s mind for ' + c.ev.dmg + ' psychic damage' + (was ? ', erase the attack it was planning,' : '') + ' and leave it weakened for 2 turns.'; },
      fail: (c) => { const d = c.hurt(0.1); c.h.weak = Math.max(c.h.weak || 0, 1); return 'Casting code error: misaligned. Its unresolved memories flood you: −' + d + ' HP and you’re shaken for a turn.'; } },
    { id: 'psylink', cls: 'holoillusionist', name: 'Psylink', code: 'PSYLINK_01', cost: 20, err: 0.05, needPet: true, tag: 'Your pet fires its special now',
      run: (c) => { const p = c.st.pet; p.charge = 0; c.x.petSpecial(c.st, c.events); return 'Psylink: you think it, ' + p.name + ' does it. Its special fires right now.'; },
      fail: (c) => { c.st.omni.anima = Math.min(D.OMNI.ANIMA, c.st.omni.anima + 8); return 'Casting code error: the link scrambles. Nothing happens, and the OmniBox recovers 8 anima.'; } },

    // ---------- Nanomancer · Nanohive ----------
    { id: 'nano_swarm', cls: 'nanomancer', name: 'Nano Swarm', code: 'NANO_SWARM_01', cost: 35, err: 0.1, tag: 'Takes it apart: 3 turns, ignores armor',
      run: (c) => { c.e.nano = { t: 3, d: Math.max(2, Math.round(c.base * 0.4)) }; return 'Nano Swarm! Nanobots pour over ' + c.e.name + ' and disassemble it for 3 turns (' + c.e.nano.d + ' a turn, through any armor).'; },
      fail: (c) => { const p = c.st.pet; if (p && p.hp > 0) { const d = Math.min(p.hp, Math.max(1, Math.round(p.max * 0.15))); p.hp -= d; c.ev.petHurt = d; return 'Casting code error: the swarm picks the wrong target and chews on ' + p.name + ' (−' + d + ' HP).'; } const d = c.hurt(0.08); return 'Casting code error: the swarm picks the wrong target: you (−' + d + ' HP).'; } },
    { id: 'air_walk', cls: 'nanomancer', name: 'Air Walk', code: 'AIR_WALK_02', cost: 35, err: 0.12, tag: '2× hit from above · 50% it misses next',
      run: (c) => { c.strike(2, false); c.h.evade = { n: 1, p: 0.5, why: 'Air Walk' }; return 'Air Walk: you run up a stair of nanobots and come down for ' + c.ev.dmg + '. It has a 50/50 chance to miss you next.'; },
      fail: (c) => { c.strike(1, false); return 'Casting code error: the nano steps give way. You land a normal hit for ' + c.ev.dmg + '.'; } },
    { id: 'forge', cls: 'nanomancer', name: 'Forge', code: 'FORGE_03', cost: 25, err: 0.08, tag: 'Builds the next construct: blade → shield → construct',
      tagOf: (st) => ['Next: Blade · a 1.4× slash now', 'Next: Shield · blocks its next attack', 'Next: Construct · fights beside you for 3 turns'][(st.omni.forgeN || 0) % 3],
      run: (c) => {   // 3.16.4: each cast forges the next construct in the cycle, always nanobot magenta
        const kind = ['blade', 'shield', 'construct'][(c.st.omni.forgeN || 0) % 3]; c.st.omni.forgeN = (c.st.omni.forgeN || 0) + 1; c.ev.forgeKind = kind;
        if (kind === 'blade') { c.strike(1.4, false); return 'Forge: nanobots lock into a magenta blade and you slash ' + c.e.name + ' for ' + c.ev.dmg + '. It crumbles back into the hive.'; }
        if (kind === 'shield') { c.h.nshield = 1; return 'Forge: nanobots lock into a hex shield in front of you. It will block ' + c.e.name + '’s next attack completely.'; }
        c.h.construct = { n: 3 }; return 'Forge: nanobots assemble a construct beside you. It fights with you for 3 turns.';
      },
      fail: (c) => {
        const kind = ['blade', 'shield', 'construct'][(c.st.omni.forgeN || 0) % 3]; c.st.omni.forgeN = (c.st.omni.forgeN || 0) + 1; c.ev.forgeKind = kind;
        if (kind === 'blade') { c.strike(0.7, false); return 'Casting code error: wrong molecular composition. The blade is brittle and shatters on contact (' + c.ev.dmg + ').'; }
        if (kind === 'construct') { c.h.construct = { n: 1 }; return 'Casting code error: the construct is unstable. It holds together for 1 turn.'; }
        return 'Casting code error: the shield’s lattice won’t close. It falls apart before it can block anything.';
      } },
    { id: 'reactive_camouflage', cls: 'nanomancer', name: 'Reactive Camouflage', code: 'REACTIVE_CAMO_01', cost: 30, err: 0.1, tag: '60% to vanish from its next 2 attacks',
      run: (c) => { c.h.evade = { n: 2, p: 0.6, why: 'Reactive Camouflage' }; return 'Reactive Camouflage: you melt into the background. The next 2 attacks have a 60% chance to miss.'; },
      fail: (c) => { c.h.evade = { n: 2, p: 0.35, why: 'Reactive Camouflage' }; return 'Casting code error: the camouflage leaves you half visible, rippling with odd patterns. Only a 35% chance to miss.'; } },
    { id: 'scout_hive', cls: 'nanomancer', name: 'Scout Hive', code: 'SCOUT_HIVE_01', cost: 15, err: 0.05, tag: 'Finds weak points: +25% dmg 3 turns, +crit',
      run: (c) => { c.e.sunder = Math.max(c.e.sunder || 0, 3); c.h.scouted = true; return 'Scout Hive maps ' + c.e.name + ': it takes 25% more damage for 3 turns, and your Strikes crit more often for the rest of the battle.'; },
      fail: (c) => { c.e.sunder = Math.max(c.e.sunder || 0, 1); return 'Casting code error: corrupted scan data. You only find one weak spot (+25% damage for 1 turn).'; } },
    { id: 'phase', cls: 'nanomancer', name: 'Phase', code: 'PHASE_02', cost: 30, err: 0.12, tag: 'Phase through it: 1.3× hit, dodge next',
      run: (c) => { c.h.dodge = (c.h.dodge || 0) + 1; c.ev.phase = true; c.strike(1.3, true); return 'Phase: you dissolve, stream straight through ' + c.e.name + ' and re-form behind it, striking from inside its guard for ' + c.ev.dmg + '. You slip back to your side, and its next attack will pass through you.'; },
      fail: (c) => { c.h.stun = Math.max(c.h.stun || 0, 1); return 'Casting code error: incomplete reassembly. You’re stuck half phased and lose your next turn.'; } },
    { id: 'bio_fusion', cls: 'nanomancer', name: 'Bio-Fusion', code: 'BIO_FUSION_04', cost: 35, err: 0.1, tag: '+20% damage, −20% taken · 3 turns',
      run: (c) => { c.h.fury = 4; c.h.furyMult = 1.2; c.h.guard = 3; c.h.guardF = 0.8; return 'Bio-Fusion: nanobots thread through your muscles. For 3 turns you hit 20% harder and take 20% less.'; },
      fail: (c) => { const d = c.hurt(0.12); return 'Casting code error: immune rejection. The nanobots tear at you (−' + d + ' HP).'; } },

    // ---------- Voidwalker · Foldspeak ----------
    { id: 'tumbling', cls: 'voidwalker', name: 'Tumbling', code: 'TUMBLE_01', cost: 20, err: 0.06, tag: 'Portal-drop onto it · 1.2× · may stun, then blink back',
      run: (c) => {   // 3.16.3: a portal opens above it and you drop out on top of it, then blink home
        c.ev.drop = true; c.strike(1.2, false); let t = '';
        if (c.e.hp > 0 && Math.random() < 0.25) { c.e.stun = Math.max(c.e.stun || 0, 1); t = ' It’s stunned!'; }
        c.h.dodge = (c.h.dodge || 0) + 1;
        return 'Tumbling: a portal opens above ' + c.e.name + ' and you drop out of it, landing on top of it for ' + c.ev.dmg + '.' + t + ' You blink back home, out of reach of its next attack.';
      },
      fail: (c) => { const d = c.hurt(0.08); return 'Casting code error: bad coordinates. You materialize half inside a rock (−' + d + ' HP).'; } },
    { id: 'portal_slice', cls: 'voidwalker', name: 'Portal Slice', code: 'PORTAL_SLICE_02', cost: 35, err: 0.12, tag: '1.8× razor portal · ignores its guard',
      run: (c) => { c.e.brace = false; c.e.ward = false; c.strike(1.8, true); return 'Portal Slice: a razor-thin portal closes through ' + c.e.name + ' for ' + c.ev.dmg + '. No guard can stop it.'; },
      fail: (c) => { const d = c.hurt(0.05); return 'Casting code error: misaligned. The slice misses and nicks you (−' + d + ' HP).'; } },
    { id: 'redirect', cls: 'voidwalker', name: 'Redirect', code: 'REDIRECT_03', cost: 30, err: 0.15, tag: 'Its next attack goes back at it',
      run: (c) => { c.h.redirect = true; return 'Redirect: a portal waits in front of you. Its next attack will come out behind it.'; },
      fail: (c) => { const p = c.st.pet; if (p && p.hp > 0) { const d = Math.min(p.hp, Math.max(1, Math.round(p.max * 0.15))); p.hp -= d; c.ev.petHurt = d; return 'Casting code error: the exit portal opens in the wrong place and a ricochet hits ' + p.name + ' (−' + d + ' HP).'; } const d = c.hurt(0.08); return 'Casting code error: the ricochet comes straight back at you (−' + d + ' HP).'; } },
    { id: 'gate_shotgun', cls: 'voidwalker', name: 'Void Barrage', code: 'GATE_SHOTGUN_01', cost: 40, err: 0.12, tag: '4 portal blasts · 0.45× each · it vanishes for a turn',
      run: (c) => {   // 3.16.3: the last portal swallows it for a turn
        const n = c.strikes(4, 0.45, true); let t = '';
        if (c.e.hp > 0) { c.e.banished = 1; c.e.charging = false; c.ev.vanish = true; t = ' The last portal swallows it whole: it vanishes into the void and loses its next turn.'; }
        return 'Void Barrage: four portals open around ' + c.e.name + ' and fire at once. ' + n + ' hits for ' + c.ev.dmg + '.' + t;
      },
      fail: (c) => { c.strikes(2, 0.55, true); const d = c.hurt(0.05); return 'Casting code error: two portals misfire. Only 2 hits (' + c.ev.dmg + '), and one blast clips you (−' + d + ' HP).'; } },
    { id: 'portal_summon', cls: 'voidwalker', name: 'Portal Summon', code: 'PORTAL_SUMMON_02', cost: 30, err: 0.1, tag: 'A void bomb or a void beast comes through',
      run: (c) => {   // 3.16.3: half the time a bomb is thrown through the portal, half the time a beast from the void joins in
        if (Math.random() < 0.5) {
          c.ev.summon = 'bomb'; c.strike(1.5, true); let t = '';
          if (c.e.hp > 0) { c.e.brace = false; c.e.ward = false; c.e.sunder = Math.max(c.e.sunder || 0, 1); t = ' The blast cracks its guard.'; }
          return 'Portal Summon: you toss a void bomb through a portal. It bursts against ' + c.e.name + ' for ' + c.ev.dmg + '.' + t;
        }
        const mine = c.st.pet && c.st.pet.id, pool = D.PETS.filter((p) => p.id !== mine && (p.src || 'pet') === 'pet' && WB.ASSETS.pets[p.id]);
        const beast = pool[Math.floor(Math.random() * pool.length)] || D.PETS[0];
        c.ev.summon = 'beast'; c.ev.beast = beast.id;
        const n = c.strikes(2, 0.6, false); let t = '';
        if (c.e.hp > 0 && Math.random() < 0.35) { c.e.stun = Math.max(c.e.stun || 0, 1); t = ' It’s stunned!'; }
        return 'Portal Summon: a void-touched ' + beast.kind.toLowerCase() + ' leaps out of your pocket dimension and attacks ' + c.e.name + ' ' + (n > 1 ? 'twice' : 'once') + ' for ' + c.ev.dmg + '.' + t;
      },
      fail: (c) => { const d = c.hurt(0.06); return 'Casting code error: the cached creature comes out angry and bites YOU (−' + d + ' HP).'; } },
    { id: 'portal_cache', cls: 'voidwalker', name: 'Portal Cache', code: 'PORTAL_CACHE_01', cost: 15, err: 0.08, tag: 'Pull something useful from the void',
      run: (c) => {
        const r = Math.random();
        if (r < 0.4) return 'Portal Cache: you pull out a stored tonic. +' + c.heal(0.25) + ' HP.';
        if (r < 0.7) { c.st.cooldown = 0; return 'Portal Cache: you pull out fresh ammo. Your ' + c.st.weapon.name + ' is ready.'; }
        c.h.fury = Math.max(c.h.fury || 0, 3); c.h.furyMult = Math.max(c.h.furyMult || 1, 1.25); return 'Portal Cache: you pull out a charged gauntlet. +25% damage for 2 turns.';
      },
      fail: () => 'Casting code error: the item was misfiled somewhere in the void. Nothing comes out.' },
    { id: 'anchor_point', cls: 'voidwalker', name: 'Anchor Point', code: 'ANCHOR_POINT_01', cost: 30, err: 0.08, tag: 'If you’d fall, return at 20% HP',
      can: (st) => (st.hero.anchor ? 'An Anchor Point is already set.' : ''),
      run: (c) => { c.h.anchor = true; return 'Anchor Point set. If you’d be knocked out this battle, Foldspeak pulls you back with 20% HP.'; },
      fail: () => 'Casting code error: corrupted coordinates. The anchor doesn’t hold.' },
    { id: 'void_gate', cls: 'voidwalker', name: 'Void Gate', code: 'VOID_GATE_02', cost: 35, err: 0.12, tag: 'Step through a portal and leave the fight',
      can: (st) => (st.enemy.nemesis ? 'A world boss’s domain blocks portals out.' : ''),
      run: (c) => { c.ev.fled = true; return 'Void Gate: a stable portal opens and you step through. You leave the battle.'; },
      fail: (c) => { const d = c.hurt(0.15); return 'Casting code error: the portal collapses mid-step (−' + d + ' HP). You’re still here.'; } },
  ];
  D.OMNI_ABILITIES = A;
  const BY = Object.fromEntries(A.map((a) => [a.id, a]));
  D.omniOf = (cls) => A.filter((a) => a.cls === cls);

  // ---------- battle state, cost, error ----------
  B.omniState = (avatar) => (D.TECHNOMANCERS && D.TECHNOMANCERS.includes(avatar) && D.LABS_TM ? { cls: avatar, anima: D.OMNI.ANIMA, max: D.OMNI.ANIMA, heat: 0, last: -9, oc: 0, glitch: false } : null);
  const heatNow = (st) => (st.omni.last === st.turn - 1 ? st.omni.heat + 1 : 0);
  B.omniCost = (st, ab) => Math.round(ab.cost * (1 + D.OMNI.HEAT_COST * heatNow(st)));
  B.omniOverclock = (st, ab) => { const need = B.omniCost(st, ab) - st.omni.anima; return need > 0 ? Math.max(1, Math.ceil(st.hero.max * need * D.OMNI.OC_HP)) : 0; };
  B.omniErr = (st, ab) => {
    if (ab.illusion && st.enemy.immune) return 1;
    return Math.min(D.OMNI.MAX_ERR, ab.err + D.OMNI.HEAT_ERR * heatNow(st) + (B.omniOverclock(st, ab) ? D.OMNI.OC_ERR : 0) + (st.omni.glitch ? D.OMNI.GLITCH_ERR : 0));
  };
  B.omniWhy = (st, ab) => {
    if (ab.needPet && !(st.pet && st.pet.hp > 0)) return 'Psylink needs a pet in the fight to link with.';
    if (ab.can) { const w = ab.can(st); if (w) return w; }
    const oc = B.omniOverclock(st, ab); if (oc && oc >= st.hero.hp) return 'Not enough anima, and overclocking would cost ' + oc + ' HP: more than you have.';
    return '';
  };

  // ---------- casting ----------
  B.omniCast = (st, id, events, x) => {
    const ab = BY[id], om = st.omni, h = st.hero, e = st.enemy;
    if (!ab || !om || ab.cls !== om.cls || B.omniWhy(st, ab)) return false;
    const cost = B.omniCost(st, ab), oc = B.omniOverclock(st, ab), errP = B.omniErr(st, ab);
    om.heat = heatNow(st); om.last = st.turn;
    if (oc) { h.hp = Math.max(1, h.hp - oc); om.anima = 0; om.oc++; } else om.anima -= cost;
    const ev = { who: 'hero', type: 'omni', ab: id, anim: id, name: ab.name, code: ab.code, cost, overclock: oc };
    const base = h.atk * st.melee.power * G.wearF(st.melee.id) * x.mult;
    const c = {
      st, h, e, ev, x, events, base,
      heal: (frac) => { const b0 = h.hp; h.hp = Math.min(h.max, h.hp + Math.max(1, Math.round(h.max * frac))); ev.heal = (ev.heal || 0) + h.hp - b0; return h.hp - b0; },
      hurt: (frac) => { const d = Math.min(h.hp - 1, Math.max(1, Math.round(h.max * frac))); h.hp -= d; ev.self = (ev.self || 0) + d; return d; },
      strike: (k, pierce) => { ev.hits = ev.hits || []; const b0 = ev.dmg || 0; x.strikeEnemy(st, x.hit(base * k), ev, pierce); ev.hits.push({ dmg: ev.dmg - b0 }); return ev.dmg; },
      strikes: (n, k, pierce) => { let i = 0; for (; i < n && e.hp > 0; i++) c.strike(k, pierce); return i; },
    };
    const failed = Math.random() < errP, at = events.length;   // anything the ability adds (Psylink's pet special) comes after the cast
    ev.err = failed;
    let text = (failed ? ab.fail(c) : ab.run(c)) || '';
    if (oc) text = 'Overclock: you burn ' + oc + ' HP of your own life force as dull anima. ' + text;
    if (oc && om.oc >= D.OMNI.GLITCH_AT && !om.glitch) { om.glitch = true; ev.glitch = true; text += ' ⚠ Dull anima has corrupted the OmniBox AI: casts are riskier and it can’t estimate errors anymore.'; }
    ev.text = text;
    events.splice(at, 0, ev);
    if (ev.fled) { st.over = true; st.result = 'fled'; return 'end'; }
    if (e.hp <= 0) return 'won';
    return true;
  };
  // end of every round: the OmniBox refills from its Soul Engine link
  B.omniRound = (st) => { const om = st.omni; om.anima = Math.min(om.max, om.anima + D.OMNI.REGEN); };

  // ---------- the OmniBox AI's advice ----------
  B.omniTip = (st) => {
    const om = st.omni, h = st.hero, e = st.enemy, cls = om.cls;
    if (om.glitch) return '⚠ AI offline: dull anima corruption. Risks can’t be estimated.';
    const pick = (map) => map[cls];
    if (e.charging) return pick({ chronomancer: 'It’s charging. Stutter Field freezes it before the blow lands.', voidwalker: 'It’s charging. Redirect would send that attack back at it.', holoillusionist: 'It’s charging. Neural Hotwire or Dreamwalk breaks the charge.', nanomancer: 'It’s charging. Phase through it, or Reactive Camouflage.' });
    if (h.hp < h.max * 0.35) return pick({ chronomancer: 'Vitals low. Second Wind rewinds your recent wounds.', voidwalker: h.anchor ? 'Vitals low, anchor set. Tumbling buys a turn.' : 'Vitals low. Set an Anchor Point before it’s too late.', holoillusionist: 'Vitals low. Echostep doubles will soak the next hits.', nanomancer: 'Vitals low. Reactive Camouflage, or Bio-Fusion to take less.' });
    if (om.anima < 20) return 'Anima at ' + Math.round(om.anima) + '. Strike while it refills (+' + D.OMNI.REGEN + ' a turn), or overclock with your own HP (+15% error).';
    if (om.last === st.turn - 1) return 'Casting again right away degrades anima: +' + pct(D.OMNI.HEAT_COST) + ' cost and +' + pct(D.OMNI.HEAT_ERR) + ' error per turn in a row.';
    return pick({ chronomancer: st.rewind && st.rewind.h.hp - h.hp > h.max * 0.15 ? 'That turn hurt. Time Stitch undoes everything it just did.' : 'Temporal Lag sets up a sure critical on your next Strike.', voidwalker: e.brace || e.ward ? 'Its guard is up. Portal Slice ignores it.' : 'Void Barrage hits 4 times and sends it into the void for a turn.', holoillusionist: e.confused > 0 ? 'It’s inside the veil. Strike while it flails.' : e.immune ? 'Its mind is immune now. Echostep and Psylink still work.' : 'Reality Veil drags it into an illusion: 60% misses for 3 turns.', nanomancer: !e.nano ? 'Scout Hive first, then Nano Swarm, for steady damage through armor.' : 'The swarm is working. Forge a blade and Strike.' });
  };

  // ---------- unlock: give this phone the four walkers ----------
  window.addEventListener('load', () => setTimeout(() => {
    const s = WB.state; if (!s || !s.owned) return;
    if (D.LABS_TM) {
      let added = 0; D.TECHNOMANCERS.forEach((id) => { if (!s.owned.avatars.includes(id)) { s.owned.avatars.push(id); added++; } });
      if (added) WB.Save.queue();
      if (D.LABS_TM_NEW) WB.UI.toast({ kicker: 'Children of Zyxth', title: 'The four Technomancers are yours, free. Pick one in the Shop’s walkers.', icon: 'spark' });
    } else if (D.TECHNOMANCERS.includes(s.avatar)) { s.avatar = 'adventurer'; WB.Save.queue(); }   // turned off: back to a normal walker
  }, 1200));
})();
