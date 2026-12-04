/* Step Quest — game rules: steps -> coins/xp/hp/progress, tasks, encounters, streaks, unlocks, gear */
(() => {
  const D = WB.DATA;
  const S = () => WB.state;
  const G = (WB.Game = {});
  // unlockable categories: [owned-list key, catalog]
  const CATS = { avatar: ['avatars', D.AVATARS], pet: ['pets', D.PETS], weapon: ['weapons', D.WEAPONS], magic: ['magic', D.MAGIC] };
  G.CATS = CATS;
  G.CAT_LABEL = { avatar: 'Avatar', pet: 'Pet', weapon: 'Weapon', magic: 'Magic item' };
  G.item = (cat, id) => CATS[cat][1].find((i) => i.id === id);
  G.owns = (cat, id) => S().owned[CATS[cat][0]].includes(id);
  G.potion = (id) => D.POTIONS.find((p) => p.id === id);
  // has the artifact with this art been found in any world?
  G.hasFound = (art) => Object.entries(D.FINDS).some(([w, list]) => list.some((f, i) => f[0] === art && (S().enc.finds[w] || []).includes(i)));

  // ---------- hero ----------
  // charms: worn magic items (up to D.CHARM_SLOTS), each with a passive perk
  G.charms = () => (S().equip.charms || []).filter((id) => D.magicById[id] && D.magicById[id].kind === 'charm' && G.owns('magic', id) && (!G.uses || G.uses(id) > 0));   // a charm with no battles left stops working
  G.perk = (perk) => G.charms().some((id) => D.magicById[id].perk === perk);
  G.maxHp = () => Math.round(D.heroMaxHp(S().level) * (G.perk && G.perk('hp') ? 1.1 : 1));
  G.heal = (n) => {
    const s = S(), before = s.hp; s.hp = Math.min(G.maxHp(), Math.max(0, s.hp + n));
    if (s.hp < before) WB.bus.emit('hpLoss', { who: 'hero', amount: before - s.hp });   // floats "-N HP" over the walker
  };
  // ---------- special attack (one per starter class, unlocks at level 10) ----------
  G.special = () => D.SPECIALS[D.STARTER_SPECIAL[S().starter] || 'raid'];
  G.specialUnlocked = () => S().level >= D.SPECIAL_LEVEL;
  // ---------- pets: their own health ----------
  G.pet = (id) => D.PETS.find((p) => p.id === id);
  G.petMax = (id) => { const p = G.pet(id); return p ? D.petMaxHp(p, S().level) : 0; };
  G.petHp = (id) => { const v = S().petHp[id]; return v == null ? G.petMax(id) : Math.min(v, G.petMax(id)); };   // unset = full
  G.setPetHp = (id, v) => {
    const s = S(), before = G.petHp(id), max = G.petMax(id); v = Math.max(0, Math.min(max, Math.round(v)));
    if (v >= max) delete s.petHp[id]; else s.petHp[id] = v;
    if (v < before) WB.bus.emit('hpLoss', { who: 'pet', id, amount: before - v });
  };
  G.healPets = (n) => { for (const id of Object.keys(S().petHp)) G.setPetHp(id, G.petHp(id) + n); };
  // HP does not come back from walking: it refills slowly over time (empty to full in D.HEAL_MINUTES),
  // even while the app is closed, or instantly with potions. Pets recover the same way. Never mid-battle.
  G.regen = (now = Date.now()) => {
    const s = S(), last = s.hpAt || now; s.hpAt = now;
    if (WB.Battle && WB.Battle.active) return;
    const part = Math.max(0, now - last) / (D.HEAL_MINUTES * 60000);   // fraction of max HP earned
    if (!part) return;
    s.frac.hp = (s.frac.hp || 0) + part * G.maxHp();
    const n = Math.floor(s.frac.hp); s.frac.hp -= n;
    if (s.hp >= G.maxHp()) s.frac.hp = 0; else if (n) G.heal(n);
    const pf = (s.frac.pets = s.frac.pets || {});
    for (const id of Object.keys(s.petHp)) {
      pf[id] = (pf[id] || 0) + part * G.petMax(id);
      const k = Math.floor(pf[id]); pf[id] -= k;
      if (k) G.setPetHp(id, G.petHp(id) + k);
      if (s.petHp[id] == null) delete pf[id];
    }
  };
  // minutes until full health (for the UI)
  G.minsToFull = () => { const s = S(), miss = G.maxHp() - s.hp; return miss <= 0 ? 0 : Math.ceil(((miss - (s.frac.hp || 0)) / G.maxHp()) * D.HEAL_MINUTES); };
  // ---------- weapons: three slots ----------
  G.slotKey = (slot) => (slot === 'ranged' ? 'weapon' : slot);             // equip.weapon is the ranged slot (saves from v1/v2)
  G.equipped = (slot) => D.weaponById[S().equip[G.slotKey(slot)]] || null;
  G.isEquipped = (cat, id) => {
    const s = S();
    if (cat === 'avatar') return s.avatar === id;
    if (cat === 'magic') return G.charms().includes(id);
    if (cat === 'weapon') { const w = D.weaponById[id]; return !!w && s.equip[G.slotKey(w.slot)] === id; }
    return s.equip[cat] === id;
  };

  // ---------- day handling ----------
  G.rollDay = () => {
    const s = S(), today = WB.dayKey();
    if (s.today.day !== today) {
      s.today = { day: today, steps: 0, encounters: 0, fights: 0, battles: 0, chests: 0, meters: 0, goalBonus: false };
    }
    if (s.tasks.day !== today || s.tasks.daily.some((d) => !G.dailyDef(d.id))) G.newDailyTasks(today);
    const keys = Object.keys(s.days).sort();
    if (keys.length > 180) keys.slice(0, keys.length - 180).forEach((k) => delete s.days[k]);
  };
  G.newDailyTasks = (day) => {
    const s = S(), r = WB.rng(WB.hash(day + s.created));
    const pool = D.DAILY_TASKS.filter((t) => !t.always && (t.kind !== 'today_battles' || s.level >= D.BATTLE_LEVEL)).slice();   // no battle goals before battles unlock
    const picks = [D.DAILY_TASKS.find((t) => t.always)];
    while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
    s.tasks.day = day;
    s.tasks.daily = picks.map((t) => ({ id: t.id, done: false, claimed: false }));
  };

  // ---------- rewards ----------
  G.addPotion = (id, n = 1) => {
    const s = S(), have = s.potions[id] || 0, add = Math.min(n, D.POTION_MAX - have);
    if (add > 0) s.potions[id] = have + add;
    return add;
  };
  G.grant = (reward, quiet) => {
    const s = S(), got = [];
    if (!reward) return got;
    if (reward.coins) { s.coins += reward.coins; got.push({ k: 'coins', v: reward.coins }); }
    if (reward.xp) { got.push({ k: 'xp', v: reward.xp }); G.addXp(reward.xp); }
    if (reward.potion) { const n = G.addPotion(reward.potion, reward.potionN || 1); if (n) got.push({ k: 'potion', v: reward.potion, n }); }
    for (const cat of Object.keys(CATS)) if (reward[cat]) { if (G.unlock(cat, reward[cat], quiet)) got.push({ k: cat, v: reward[cat] }); }
    return got;
  };
  G.unlock = (cat, id, quiet) => {
    const list = S().owned[CATS[cat][0]];
    if (list.includes(id)) return false;
    if (cat === 'magic' && G.stock) G.stock();   // set up item stock first, so an older save's one-time top-up never doubles this pack
    list.push(id);
    if (cat === 'magic' && G.addUses) G.addUses(id, G.packSize(id));   // magic comes with a full stack of casts (or battles, for charms)
    if (cat === 'weapon' && G.addAmmo && G.isStack('weapon', id)) G.addAmmo(id, D.FIRST_PACK);   // a ranged weapon comes with its first pack of shots
    if (!quiet) WB.bus.emit('unlock', { cat, id });
    return true;
  };
  G.rewardText = (reward) => {
    if (!reward) return '';
    const parts = [];
    if (reward.coins) parts.push('+' + WB.fmt(reward.coins) + ' coins');
    if (reward.xp) parts.push('+' + WB.fmt(reward.xp) + ' XP');
    if (reward.potion) parts.push(G.potion(reward.potion).name);
    for (const cat of Object.keys(CATS)) if (reward[cat]) parts.push(G.item(cat, reward[cat]).name);
    return parts.join(' · ');
  };
  G.addXp = (x) => {
    const s = S();
    if (s.level >= D.LEVEL_CAP) { s.xp = 0; return; }   // max level: XP stops counting
    s.xp += x;
    let leveled = false;
    while (s.level < D.LEVEL_CAP && s.xp >= D.xpToNext(s.level)) {
      const before = G.maxHp();
      s.xp -= D.xpToNext(s.level); s.level++; leveled = true;
      const fresh = s.level > (s.peakLevel || 0); if (fresh) { s.peakLevel = s.level; s.coins += D.levelCoins(s.level); }   // levels won back after a boss pay nothing
      if (s.hp >= before) s.hp = G.maxHp();   // a level-up raises max HP; only an unhurt walker is topped up (walking never heals)
      WB.bus.emit('levelup', { level: s.level, coins: fresh ? D.levelCoins(s.level) : 0, regained: !fresh });
    }
    if (s.level >= D.LEVEL_CAP) s.xp = 0;
    if (leveled) G.checkUnlocks();
  };

  // ---------- requirements ----------
  G.bossCount = () => Object.keys(S().bosses).length;
  G.stats = () => {
    const s = S();
    return {
      totalSteps: s.totalSteps, bestDay: s.bestDay, worldsUnlocked: s.unlocked.length,
      worldsExplored: D.WORLDS.filter((w) => G.explorePct(w.id) >= 100).length,
      battles: s.enc.battles, bosses: G.bossCount(), weapons: s.owned.weapons.length, pets: s.owned.pets.length,
      encounters: s.enc.count, finds: G.findCount(), kinds: Object.keys(s.enc.cards).length,
      bestStreak: s.streak.best, level: s.level, purchases: s.purchases,
      chests: s.enc.chests || 0, coins: s.coins, km: Math.floor((s.meters || 0) / 1000), todayBattles: s.today.battles || 0,
      nemesis: Object.keys((s.nemesis && s.nemesis.beaten) || {}).length, druidWins: (s.druid && s.druid.wins) || 0,
      avatars: s.owned.avatars.length, worldkeys: G.wk ? G.wk().keys.length : 1, hatched: G.merlin ? G.merlin().hatched : 0, quizRight: (G.merlin ? G.merlin().right : 0) + ((s.druid && s.druid.wins) || 0),
      artFinds: G.tally('arts'), charged: G.tally('charged'), tuned: G.tally('tuned'), portals: G.tally('portals'),
    };
  };
  // running counts for achievements (older saves start the artifact count from what they had already found)
  G.tally = (k, add) => {
    const s = S(); if (!s.tally || typeof s.tally !== 'object') s.tally = { arts: G.findCount() };
    if (add) s.tally[k] = (s.tally[k] || 0) + add;
    return s.tally[k] || 0;
  };
  G.reqStatus = (req) => {
    const s = S();
    if (req.starter && !req.cost) return { met: true, label: 'Starter' };
    if (req.event && !G.eventOn(req.event)) return { met: false, label: 'Only during the ' + (D.EVENTS[req.event] || { name: 'seasonal' }).name + ' event', gone: true };
    if (req.bird) return { met: false, label: 'No longer available', bird: true };
    if (req.found && !G.hasFound(req.found)) return { met: false, label: 'Find it in ' + D.worldById[req.world].name, found: false };
    if (req.level && s.level < req.level) return { met: false, label: 'Reach level ' + req.level, cur: s.level, target: req.level };
    if (req.steps && s.totalSteps < req.steps) return { met: false, label: 'Walk ' + WB.fmt(req.steps) + ' total steps', cur: s.totalSteps, target: req.steps };
    if (req.streak && s.streak.best < req.streak) return { met: false, label: req.streak + '-day streak', cur: s.streak.best, target: req.streak };
    if (req.explored && G.explorePct(req.explored) < 100) return { met: false, label: 'Explore all of ' + D.worldById[req.explored].name, cur: Math.floor(G.explorePct(req.explored)), target: 100 };
    if (req.bosses && G.bossCount() < req.bosses) return { met: false, label: 'Defeat ' + req.bosses + ' world guardians', cur: G.bossCount(), target: req.bosses };
    if (req.cost) return { met: false, buy: true, cost: req.cost, label: WB.fmt(req.cost) + ' coins' };
    return { met: true, label: '' };
  };
  // seasonal events (D.EVENTS): on from their first to their last day, by this phone's date
  G.eventOn = (id, day = WB.dayKey()) => { const e = D.EVENTS && D.EVENTS[id]; return !!e && day >= e.from && (!e.until || day <= e.until); };
  G.inShop = (it) => !it.req || !it.req.event || G.eventOn(it.req.event);   // an event walker leaves the Shop when its event ends
  G.checkUnlocks = () => {
    for (const cat of Object.keys(CATS)) for (const it of CATS[cat][1]) {
      if (G.owns(cat, it.id) || it.req.cost || it.req.daily || it.req.bird) continue;
      if (G.reqStatus(it.req).met) G.unlock(cat, it.id);
    }
  };

  // ---------- worlds ----------
  G.world = () => D.worldById[S().world];
  G.explorePct = (wid) => Math.min(100, ((S().worldSteps[wid] || 0) / D.worldById[wid].length) * 100);
  G.nextWorld = () => D.WORLDS.find((w) => !S().unlocked.includes(w.id));
  // Travelling between worlds is the Worldkey's job: until it wakes (first world finished) you can only walk the first world.
  G.canTravel = (wid) => {
    const s = S(), f = G.firstWorld && G.firstWorld();
    if (!s || !s.unlocked.includes(wid)) return false;
    return (f && wid === f.id) || !!(G.featOn && G.featOn('wk'));
  };
  G.travel = (wid) => {
    const s = S();
    if (!G.canTravel(wid) || s.world === wid) return;
    s.world = wid;
    s.worldSteps[wid] = s.worldSteps[wid] || 0;
    s.enc.next = s.worldSteps[wid] + 90;
    WB.bus.emit('world', wid);
    WB.Save.queue();
  };
  // a world opens when you reach its level AND have explored the world before it fully (D.WORLD_GATE_PCT = 100%)
  G.gatePct = (w) => Math.max(D.WORLD_GATE_PCT, (w.unlock && w.unlock.pct) || 0);
  // 3.10.4: the next world also waits for the guardian of the world before it (met at 100% explored, or on the map)
  G.guardianBeaten = (wid) => !!S().bosses[wid];
  G.guardianOf = (wid) => { const w = D.worldById[wid]; return w && D.CREATURES[w.boss]; };
  G.exploreMet = (w) => !w.unlock.after || G.explorePct(w.unlock.after) >= G.gatePct(w);
  G.gateMet = (w) => !w.unlock.after || S().unlocked.includes(w.id) || (G.exploreMet(w) && G.guardianBeaten(w.unlock.after));
  G.worldReq = (w) => {
    const prev = w.unlock.after && D.worldById[w.unlock.after], g = prev && G.guardianOf(prev.id);
    return 'Reach level ' + w.unlock.level + (prev ? ', explore ' + G.gatePct(w) + '% of ' + prev.name + (g ? ' and defeat its guardian, ' + g.name : '') : '');
  };
  function openWorlds() {
    const s = S();
    for (const w of D.WORLDS) {
      // requirements met: the world is DISCOVERED. Entering it takes the Worldkey (charge + resonance), see 05g-worldkey.js
      if (!s.unlocked.includes(w.id) && s.level >= w.unlock.level && G.gateMet(w)) G.wkDiscover(w);
    }
  }
  // total XP earned so far, and the total needed to reach a level: drives the "next world" progress bar
  G.totalXp = (lvl = S().level, xp = S().xp) => { let t = xp; for (let l = 1; l < lvl; l++) t += D.xpToNext(l); return t; };
  G.worldProgress = (w) => {
    const need = G.totalXp(w.unlock.level, 0), have = G.totalXp(), prev = w.unlock.after && D.worldById[w.unlock.after];
    const xpPct = Math.min(100, (have / Math.max(1, need)) * 100), xpSteps = Math.max(0, Math.ceil((need - have) / D.XP_PER_STEP));
    // exploring: steps still to walk in the world before it (0 once it's explored far enough)
    const gateSteps = prev && !G.gateMet(w) ? Math.max(0, Math.ceil(prev.length * G.gatePct(w) / 100 - (S().worldSteps[prev.id] || 0))) : 0;
    const gatePct = prev ? Math.min(100, G.explorePct(prev.id) / G.gatePct(w) * 100) : 100;
    // guardOk: the guardian of the world before it is beaten; guardian: its creature (for "Defeat …")
    // 3.16.15: progress toward UNLOCKING this world (level and exploring the one before), not exploring it; it waits at 95% for the guardian
    return { pct: Math.min(xpPct, gatePct, !prev || G.guardianBeaten(prev.id) ? 100 : 95), xpLeft: Math.max(0, need - have), stepsLeft: Math.max(xpSteps, gateSteps), levelOk: S().level >= w.unlock.level, gateOk: G.gateMet(w),
      exploreOk: G.exploreMet(w), guardOk: !prev || G.guardianBeaten(prev.id), guardian: prev && G.guardianOf(prev.id), prev };
  };
  function checkWorlds() {
    const s = S();
    openWorlds();
    const w = G.world(), pct = G.explorePct(w.id), done = (s.milestones[w.id] = s.milestones[w.id] || []);
    if (pct >= 100 && !s.bosses[w.id] && w.boss && s.enc.bossDue !== w.id) s.enc.bossDue = w.id;   // 3.16.15: also for saves from before, where it was cleared
    for (const m of [25, 50, 75, 100]) {
      if (pct >= m && !done.includes(m)) {
        done.push(m);
        const coins = Math.round(w.length / 40);
        s.coins += coins;
        if (m === 100 && !s.bosses[w.id]) s.enc.bossDue = w.id; // 3.16.15: the guardian challenges you right away (08-main.js) and keeps coming back until beaten
        WB.bus.emit('milestone', { world: w, pct: m, coins, landmark: w.landmarks[m / 25 - 1] });
      }
    }
  }

  // ---------- streak ----------
  G.streakView = () => {
    const s = S(), st = s.streak, today = WB.dayKey();
    if (!st.lastDay) return { count: 0, today: false, alive: false };
    const gap = WB.daysBetween(st.lastDay, today);
    if (gap === 0) return { count: st.count, today: true, alive: true };
    if (gap === 1) return { count: st.count, today: false, alive: true };
    if (gap - 1 <= st.rest) return { count: st.count, today: false, alive: true, rest: true, missed: gap - 1 };   // Streak Shields cover the missed days
    return { count: 0, today: false, alive: false, lost: st.count };
  };
  // day/steps default to today; health sync also passes earlier days so streaks survive days the app stayed closed
  function updateStreak(day = WB.dayKey(), steps = S().today.steps) {
    const s = S(), st = s.streak, today = day;
    if (steps < s.settings.streakMin || st.lastDay === today) return;
    if (st.lastDay && WB.daysBetween(st.lastDay, today) < 0) return;   // never rewrite an older day
    const gap = st.lastDay ? WB.daysBetween(st.lastDay, today) : 99;
    let usedRest = 0;
    if (gap === 1) st.count++;
    else if (gap - 1 <= st.rest) { usedRest = gap - 1; st.rest -= usedRest; st.count++; }   // one Streak Shield for each missed day
    else st.count = 1;
    st.lastDay = today;
    if (st.count > st.best) st.best = st.count;
    if (st.count % D.SHIELD_EVERY === 0) st.rest = Math.min(D.SHIELD_MAX, st.rest + 1);   // a free Streak Shield every 7 streak days
    for (const m of D.STREAK_MILESTONES) {
      if (st.count >= m.days && !st.claimed.includes(m.days)) { st.claimed.push(m.days); s.coins += m.coins; WB.bus.emit('streakMilestone', m); }
    }
    WB.bus.emit('streak', { count: st.count, usedRest });
    G.checkUnlocks();
  }

  // ---------- daily calendar ----------
  G.dailyCanClaim = () => S().daily.lastClaim !== WB.dayKey() && S().today.steps >= D.DAILY_MIN_STEPS;
  G.dailyClaimedToday = () => S().daily.lastClaim === WB.dayKey();
  G.dailyRewardAt = (i) => {
    const c = D.DAILY_CAL[i % 7];
    if (!c.rare) return c;
    for (const r of D.DAILY_RARES) { const cat = Object.keys(r)[0]; if (!G.owns(cat, r[cat])) return r; }
    return { coins: 600, potion: 'elixir' };
  };
  G.claimDaily = () => {
    if (!G.dailyCanClaim()) return null;
    const s = S(), r = G.dailyRewardAt(s.daily.idx);
    s.daily.idx++; s.daily.lastClaim = WB.dayKey();
    G.grant(r);
    G.after();
    return r;
  };

  // ---------- 3.14.0: road quests and deliveries ----------
  G.roadCount = (goal) => {
    const s = S();
    switch (goal) {
      case 'steps': return s.totalSteps;
      case 'battles': return s.enc.battles || 0;
      case 'chests': return s.enc.chests || 0;
      case 'finds': return G.findCount();
      case 'encounters': return s.enc.count || 0;
      default: return 0;
    }
  };
  // the first delivery you've walked far enough for: its recipient is waiting on the road
  G.deliveryDue = () => S().tasks.quests.find((q) => q.deliver && S().totalSteps - q.base >= q.target) || null;

  // ---------- tasks ----------
  // "Resolve 2 encounters" counts every road event (crates, finds, eggs, travelers, critters you shoo off), so before
  // battles unlock it's worded without the fighting
  G.dailyDef = (id) => { const t = D.DAILY_TASKS.find((x) => x.id === id); return t && t.kind === 'today_encounters' && !G.battlesOpen() ? { ...t, title: 'Check out ' + t.target + ' things on the road', sub: 'Crates, finds and merchants all count.' } : t; };
  G.taskProgress = (t) => {
    const s = S(), td = s.today;
    switch (t.kind) {
      case 'today_steps': return td.steps;
      case 'today_encounters': return td.encounters;
      case 'today_battles': return td.battles || 0;
      case 'today_chests': return td.chests;
      case 'today_meters': return Math.floor(td.meters);
      case 'total_steps': return s.totalSteps;
      case 'total_meters': return Math.floor(s.meters);
      case 'total_encounters': return s.enc.count;
      case 'total_battles': return s.enc.battles;
      case 'total_finds': return G.findCount();
      case 'weapons': return s.owned.weapons.length;
      case 'bosses': return G.bossCount();
      case 'explore': return Math.floor(G.explorePct(t.world));
      case 'quest': return s.totalSteps - t.base;
      case 'roadq': return Math.max(0, G.roadCount(t.goal) - t.base);
      case 'reach': return s.unlocked.includes(t.world) ? 1 : 0;
    }
    return 0;
  };
  // milestones (Missions → Today, from level 3): long-term goals, two at a time; battle goals wait until battles unlock
  const BATTLE_GOALS = ['total_battles', 'bosses'];
  G.activeMilestones = () => !G.lvlReached(D.BATTLE_LEVEL) ? [] : D.MILESTONES.filter((a) => !S().tasks.advDone.includes(a.id) && (G.battlesOpen() || !BATTLE_GOALS.includes(a.kind))).slice(0, 2);
  // what's waiting to be claimed on Missions → Today: daily missions, milestones and deliveries
  G.claimable = () => {
    const s = S(), out = [];
    s.tasks.daily.forEach((d) => { const t = G.dailyDef(d.id); if (t && !d.claimed && G.taskProgress(t) >= t.target) out.push({ type: 'daily', t, rec: d }); });
    G.activeMilestones().forEach((t) => { if (G.taskProgress(t) >= t.target) out.push({ type: 'adv', t }); });
    s.tasks.quests.forEach((q) => { if (!q.deliver && G.taskProgress(q) >= q.target) out.push({ type: 'quest', t: q }); });   // a delivery is paid when you meet its recipient
    return out;
  };
  G.claimTask = (type, id) => {
    const s = S();
    let reward = null, t = null;
    if (type === 'daily') {
      const rec = s.tasks.daily.find((d) => d.id === id); t = G.dailyDef(id);
      if (!rec || !t || rec.claimed || G.taskProgress(t) < t.target) return null;
      rec.claimed = true; reward = t.reward;
    } else if (type === 'adv') {
      t = D.milestoneById[id];
      if (!t || s.tasks.advDone.includes(id) || G.taskProgress(t) < t.target) return null;
      s.tasks.advDone.push(id); reward = t.reward;
    } else if (type === 'quest') {
      const i = s.tasks.quests.findIndex((q) => q.id === id); if (i < 0) return null;
      t = s.tasks.quests[i]; if (t.deliver || G.taskProgress(t) < t.target) return null;   // deliveries: paid by their recipient
      s.tasks.quests.splice(i, 1); reward = t.reward;
    } else return null;
    G.grant(reward);
    WB.Sfx.play('claim');
    G.after();
    return { t, reward };
  };
  const announced = new Set();
  function announceTasks() {
    for (const c of G.claimable()) {
      const key = c.type + ':' + c.t.id + ':' + S().tasks.day;
      if (announced.has(key)) continue;
      announced.add(key);
      if (c.type === 'daily') c.rec.done = true;
      WB.bus.emit('taskComplete', c);
    }
  }
  G.primeAnnounced = () => { for (const c of G.claimable()) announced.add(c.type + ':' + c.t.id + ':' + S().tasks.day); };

  // ---------- achievements ----------
  function checkAchievements() {
    const s = S(), st = G.stats();
    for (const a of D.ACHIEVEMENTS) {
      if (s.ach[a.id] || st[a.stat] < a.target) continue;
      s.ach[a.id] = Date.now();
      G.grant(a.reward, true);
      WB.bus.emit('achievement', a);
    }
  }
  G.checkAchievements = checkAchievements;
  G.findCount = () => Object.values(S().enc.finds).reduce((n, a) => n + a.length, 0);

  // ---------- core: steps ----------
  G.addSteps = (n, meta = {}) => {
    n = Math.floor(n);
    if (!(n > 0)) return;
    n = Math.min(n, 100000);
    G.rollDay();
    const s = S(), td = s.today, stride = s.settings.stride || D.DEFAULT_STRIDE_M;
    // steps from an earlier day (health sync after the app was closed): they move you and pay out,
    // and count for that day's streak, but not for today's goals
    const past = meta.day && meta.day !== td.day ? meta.day : null;
    const wasGoal = td.steps >= s.settings.dailyGoal;
    s.totalSteps += n; s.meters += n * stride;
    if (past) s.days[past] = (s.days[past] || 0) + n;
    else { td.steps += n; td.meters += n * stride; s.days[td.day] = (s.days[td.day] || 0) + n; }
    if ((s.days[past || td.day] || 0) > s.bestDay) s.bestDay = s.days[past || td.day];
    s.worldSteps[s.world] = (s.worldSteps[s.world] || 0) + n;

    s.frac.coins += n * D.COINS_PER_STEP;
    s.frac.xp += n * D.XP_PER_STEP;
    const coins = Math.floor(s.frac.coins), xp = Math.floor(s.frac.xp);
    s.frac.coins -= coins; s.frac.xp -= xp;
    s.coins += coins;
    WB.bus.emit('earn', { steps: n, coins, xp, source: meta.source });
    if (xp) G.addXp(xp);

    if (!past && !wasGoal && td.steps >= s.settings.dailyGoal && !td.goalBonus) {
      td.goalBonus = true; s.coins += 100; WB.bus.emit('dailyGoal', { coins: 100 });
    }
    if (past) updateStreak(past, s.days[past]); else updateStreak();
    if (!past && G.merlinSteps) G.merlinSteps(n);   // only live steps warm Merlin's eggs
    checkWorlds();
    G.after();
    WB.bus.emit('steps', { n, meta });
  };
  G.after = () => {
    // battles are shut before level D.BATTLE_LEVEL: drop any fight left waiting on the road (a save from before the rule)
    if (!G.battlesOpen() && S().enc && Array.isArray(S().enc.pending)) {
      const before = S().enc.pending.length;
      S().enc.pending = S().enc.pending.filter((p) => !(p.type === 'boss' || p.type === 'nemesis' || p.type === 'druid' || p.aggressive));
      if (S().enc.pending.length !== before) WB.bus.emit('pending');
    }
    if (G.featCheck) G.featCheck(false);   // the Worldkey wakes (and its card is queued) before any world is discovered
    openWorlds();
    G.checkUnlocks();
    checkAchievements();
    announceTasks();
    WB.bus.emit('state');
    WB.Save.queue();
  };

  // ---------- encounters ----------
  G.makeEncounter = (forceType, opts = {}) => {
    const s = S(), w = opts.world ? D.worldById[opts.world] : G.world();
    // Explorer's Lantern: more finds; an in-tune Worldkey senses artifacts too (×1.25)
    let type = forceType || WB.weighted(D.ENCOUNTER_WEIGHTS.map((x) => x.type === 'find' ? { ...x, w: x.w * (G.perk('finds') ? 1.5 : 1) * (G.wkResonant && G.wkResonant() ? 1.25 : 1) } : x)).type;
    if (type === 'druid' && s.level < D.BATTLE_LEVEL && !forceType) type = 'chest';   // a wrong answer means a fight, so he waits until battles unlock
    if (type === 'boss' && !G.battlesOpen() && !forceType) type = 'chest';
    if (type === 'creature' && !G.battlesOpen() && !opts.creature) type = WB.pick(['chest', 'find', 'traveler']);   // no creatures at all before battles unlock
    if (type === 'traveler' && !G.lvlReached(D.BATTLE_LEVEL) && !forceType) type = 'chest';   // deliveries open at level 3, with Missions → Today's goals
    if ((type === 'traveler' || type === 'questgiver') && !forceType && s.tasks.quests.length >= D.DELIVERY_MAX) type = 'chest';   // your pack is full
    if (type === 'questgiver' && !G.lvlReached(D.BATTLE_LEVEL) && !forceType) type = 'chest';
    // 3.14.0: a delivery you've walked far enough: its recipient turns up soon (60% of encounters; always by the third)
    const due = !forceType && G.deliveryDue();
    if (due) { due.tries = (due.tries || 0) + 1; if (Math.random() < 0.6 || due.tries >= 3) type = 'recipient'; }
    if (type === 'nemesis' && !opts.boss && (s.level < D.BOSS_LEVEL || Date.now() - (s.enc.nemesisAt || 0) < D.BOSS_COOLDOWN_H * 3600000)) type = 'creature';
    if ((type === 'merlin' || type === 'egg') && !forceType && !(type === 'merlin' ? G.merlinEligible() : G.merlinOpen() && !G.nestFull())) type = 'chest';   // eggs only when your nest has room
    const e = { id: 'e' + ++s.enc.seq, type, world: w.id };
    if (type === 'boss') {
      e.creature = w.boss; e.boss = true; e.rematch = !!s.bosses[w.id];   // a guardian you've beaten can be challenged again
      const c = D.CREATURES[e.creature];
      e.text = 'The guardian of ' + w.name + ' appears. ' + c.name + ' ' + c.verb + '!';
      e.choices = [{ id: 'battle', label: 'Battle', hint: 'Guardian · guards a Crystal Egg' }, { id: 'avoid', label: 'Not yet', hint: 'Fight it from the map' }];
    } else if (type === 'nemesis') {   // a roaming boss (rare): bosses you haven't beaten yet turn up more often
      const beaten = (s.nemesis && s.nemesis.beaten) || {};
      e.creature = opts.boss || WB.weighted(D.BOSS_IDS.map((id) => ({ id, w: beaten[id] ? 1 : 3 }))).id;
      e.nemesis = true; s.enc.nemesisAt = Date.now();
      const c = D.CREATURES[e.creature], b = D.BOSSES[e.creature];
      e.text = 'The air goes cold. ' + c.name + ' ' + c.verb + '! “' + WB.pick(b.lines.intro) + '”';
      e.choices = [{ id: 'battle', label: 'Battle', hint: 'Boss · Lv ' + D.bossStats(e.creature, s.level).lvl }, { id: 'avoid', label: 'Try to slip away', hint: '50% chance to escape · a loss costs ' + D.BOSS_LEVEL_LOSS + ' levels' }];
    } else if (type === 'creature') {
      // half the time a fighting creature (they start battles), half the time a harmless one; always a fighter for
      // your first three battles
      const hostile = w.pool.filter((c) => D.CREATURES[c].aggressive), calm = w.pool.filter((c) => !D.CREATURES[c].aggressive);
      const fight = opts.hostile || s.enc.battles < 3 || !calm.length || Math.random() < D.FIGHT_CHANCE;
      e.creature = opts.creature || (fight && hostile.length ? WB.pick(hostile) : WB.pick(calm.length ? calm : w.pool));
      // Redhood Rival can turn up in any world once battles are open
      if (!opts.creature && fight && G.battlesOpen() && s.enc.battles >= 3) {
        s.enc.sinceRival = (s.enc.sinceRival || 0) + 1;
        if (Math.random() < D.RIVAL_CHANCE || s.enc.sinceRival > D.RIVAL_PITY) { e.creature = 'redhood'; s.enc.sinceRival = 0; }
      }
      if (D.CREATURES[e.creature].rival) e.rival = true;
      const c = D.CREATURES[e.creature];
      if (c.aggressive && !G.battlesOpen()) {   // too early to fight: it can only be shooed off or snuck past
        e.text = 'A ' + c.name + ' ' + c.verb + '! Battles unlock at level ' + D.BATTLE_LEVEL + '.';
        e.choices = [G.sneakChoice(e)];
      } else if (c.aggressive) {
        e.aggressive = true;
        e.text = e.rival ? c.name + ' ' + c.verb + '. “Still walking? Prove it.”' : 'A ' + c.name + ' ' + c.verb + '!';
        // a mob: 2–3 creatures from this world attack together (not before level D.MOB_LEVEL or your first five battles)
        if (!e.rival && !opts.creature && s.level >= D.MOB_LEVEL && s.enc.battles >= 5 && hostile.length && Math.random() < D.MOB_CHANCE) {
          const n = s.level >= 12 && Math.random() < 0.4 ? 3 : 2;
          e.mob = Array.from({ length: n - 1 }, () => WB.pick(hostile));
          e.text = 'A mob of ' + n + ' attacks! ' + [e.creature, ...e.mob].map((id) => D.CREATURES[id].name).join(', ') + '.';
        }
        e.choices = [{ id: 'battle', label: 'Battle', hint: (e.mob ? 'Mob of ' + (e.mob.length + 1) + ' · ' : '') + 'Lv ' + (e.rival ? D.rivalStats(s.level) : D.creatureStats(e.creature, D.worldTier(w, s.level))).lvl }, G.sneakChoice(e)];
      } else {   // 3.16.5: every creature is Battle or Sneak past (no more Shoo it off)
        e.text = 'A ' + c.name + ' ' + c.verb + '.';
        e.choices = [{ id: 'battle', label: 'Battle', hint: 'Lv ' + D.creatureStats(e.creature, D.worldTier(w, s.level)).lvl }, G.sneakChoice(e)];
      }
    } else if (type === 'merlin') {   // Merlin swoops down with an egg for your nest
      G.merlin().at = Date.now();
      e.npc = 'merlin'; e.egg = G.rollEgg(w.tier || 0); e.eggV = G.eggVariant(e.egg);
      const egg = D.eggById[e.egg];
      e.text = WB.pick(D.MERLIN_LINES) + ' ' + egg.name + ': ' + WB.fmt(egg.steps) + ' steps to hatch.';
      e.choices = [{ id: 'take', label: 'Take the egg', hint: egg.rarity + ' · nest ' + G.nest().length + ' / ' + D.NEST_MAX }, { id: 'decline', label: 'Not this time', hint: 'No penalty' }];
    } else if (type === 'druid') {   // a quick Knowledge Challenge on the road
      e.creature = 'druid'; e.druid = true;
      e.text = WB.pick(D.DRUID_LINES);
      const r = G.druidReward(w);
      e.choices = [{ id: 'quiz', label: 'Take the challenge', hint: '+' + r.xp + ' XP, +' + r.coins + ' coins · wrong = battle' }, { id: 'avoid', label: 'Walk away', hint: 'No reward' }];
    } else if (type === 'egg') {   // an egg by the road: it goes into Merlin's nest and hatches as you walk
      e.egg = G.rollEgg(w.tier); e.eggV = G.eggVariant(e.egg);
      const egg = D.eggById[e.egg];
      e.text = WB.pick(D.EGG_LINES) + ' ' + egg.name + ': ' + WB.fmt(egg.steps) + ' steps to hatch.';
      e.choices = [{ id: 'take', label: 'Put it in your nest', hint: 'Nest ' + G.nest().length + ' / ' + D.NEST_MAX }];
    } else if (type === 'chest') {
      e.text = WB.pick(D.CHEST_LINES);
      e.choices = [{ id: 'open', label: 'Open crate', hint: 'Coins, maybe a potion' }];
    } else if (type === 'find') {
      e.text = WB.pick(D.FIND_LINES);
      e.choices = [{ id: 'take', label: 'Investigate', hint: 'Artifact · charges your Worldkey' }];
    } else if (type === 'merchant') {
      e.npc = w.merchant;
      e.cost = 45;
      e.text = WB.pick(D.MERCHANT_LINES);
      e.choices = [{ id: 'buy', label: 'Buy a Small Tonic', hint: e.cost + ' coins (shop: 60)', need: e.cost }, { id: 'chat', label: 'Just chat', hint: '+10 XP' }];
    } else if (type === 'recipient' && G.deliveryDue()) {   // the person your message is for
      const q = G.deliveryDue();
      e.npc = q.toNpc; e.quest = q.id;
      e.text = q.to + ' waves you down. ' + WB.pick(D.RECIPIENT_LINES).replace('{from}', q.from.split(' ')[0]);
      e.choices = [{ id: 'deliver', label: 'Hand over ' + q.item.replace(/^an? /, 'the '), hint: G.rewardText(q.reward) }];
    } else if (type === 'questgiver') {   // someone with a job for you: it goes on Missions → Today → Quests
      const pool = D.ROAD_QUESTS.filter((x) => !x.battle || G.battlesOpen()).filter((x) => !(x.goal === 'finds' && G.findCount() >= D.FIND_TOTAL));
      const def = WB.pick(pool), n = def.n[0] + Math.floor(Math.random() * (def.n[1] - def.n[0] + 1));
      const step = def.goal === 'steps' ? 100 : 1, nn = Math.round(n / step) * step;
      e.npc = WB.pick(['trader1', 'trader2', 'trader3'].filter((t) => t !== w.merchant));
      e.giver = WB.pick(D.ROAD_NAMES) + ' ' + WB.pick(D.ROAD_ROLES);
      e.offer = { goal: def.goal, n: nn, title: def.title.replace('{n}', WB.fmt(nn)).replace('{s}', nn === 1 ? '' : 's'), reward: def.reward(nn, s.level) };
      e.text = WB.pick(D.QUESTGIVER_LINES).replace('{who}', e.giver.replace(/^./, (c) => c.toUpperCase())) + ' The job: ' + e.offer.title.replace(/^./, (c) => c.toLowerCase()) + '.';
      e.choices = [{ id: 'accept', label: 'Accept the quest', hint: G.rewardText(e.offer.reward) }, { id: 'decline', label: 'Not now', hint: '' }];
    } else {
      e.type = 'traveler';
      e.npc = WB.pick(['trader1', 'trader2', 'trader3'].filter((t) => t !== w.merchant));
      e.dist = 300 + Math.floor(Math.random() * 4) * 100;
      // 3.14.0: who it's from, what it is, and who it's for (you'll meet them on the road once you've walked the distance)
      const names = D.ROAD_NAMES.slice().sort(() => Math.random() - 0.5);
      e.from = names[0] + ' ' + WB.pick(D.ROAD_ROLES); e.to = names[1] + ' ' + WB.pick(D.ROAD_ROLES); e.item = WB.pick(D.DELIVERY_ITEMS);
      e.toNpc = WB.pick(['trader1', 'trader2', 'trader3'].filter((t) => t !== e.npc));
      e.text = e.from.replace(/^./, (c) => c.toUpperCase()) + ' asks you to carry ' + e.item + ' to ' + e.to + '. “Keep walking, they’ll find you.”';
      e.choices = [{ id: 'accept', label: 'Carry it', hint: 'Walk ' + e.dist + ' steps, then meet ' + e.to.split(' ')[0] }, { id: 'decline', label: 'Not today', hint: '' }];
    }
    return e;
  };
  // Rematch (World map → a world whose guardian you beat): a random fight from that world, not just the guardian.
  // The guardian comes back 1 time in 5, Redhood Rival a quarter of the time (D.RIVAL_REMATCH); otherwise one of the
  // world's creatures, or (from D.MOB_LEVEL) a mob of them.
  // 3.10.11: up to D.REMATCH_DAILY rematches a day (all worlds together); a rematch counts as soon as it starts
  G.rematchesLeft = () => { const r = S().rematches; return Math.max(0, D.REMATCH_DAILY - (r && r.day === WB.dayKey() ? r.n : 0)); };
  G.useRematch = () => { const s = S(), day = WB.dayKey(); if (!s.rematches || s.rematches.day !== day) s.rematches = { day, n: 0 }; s.rematches.n++; WB.Save.queue(); };
  G.makeRematch = (wid, rnd = Math.random) => {
    const s = S(), w = D.worldById[wid];
    if (!w || !s.bosses[wid] || G.rematchesLeft() < 1) return null;
    const roll = rnd();
    if (roll < 0.2 || !w.pool.length) return G.makeEncounter('boss', { world: wid });
    if (roll < 0.2 + D.RIVAL_REMATCH && G.battlesOpen()) {   // Redhood Rival crashes the rematch
      const r = G.makeEncounter('creature', { world: wid, creature: 'redhood', hostile: true });
      r.aggressive = true; r.rematch = true; r.text = 'Rematch in ' + w.name + '? ' + D.CREATURES.redhood.name + ' cuts in. “Fight me instead.”';
      return r;
    }
    const e = G.makeEncounter('creature', { world: wid, creature: WB.pick(w.pool, rnd), hostile: true });
    const c = D.CREATURES[e.creature];
    e.aggressive = true; e.rematch = true; e.arena = true; delete e.rival;
    if (s.level >= D.MOB_LEVEL && w.pool.length > 1 && rnd() < 0.35) e.mob = Array.from({ length: s.level >= 12 && rnd() < 0.4 ? 2 : 1 }, () => WB.pick(w.pool, rnd));
    e.text = e.mob ? 'Rematch in ' + w.name + '! A mob: ' + [e.creature, ...e.mob].map((id) => D.CREATURES[id].name).join(', ') + '.' : 'Rematch in ' + w.name + '! A ' + c.name + ' ' + c.verb + '.';
    return e;
  };
  G.scheduleNext = () => { const s = S(); s.enc.next = (s.worldSteps[s.world] || 0) + 900 + Math.floor(Math.random() * 600); };   // an encounter every 900–1,500 steps
  G.battlesOpen = () => S().level >= D.BATTLE_LEVEL;
  G.lvlReached = (lv) => Math.max(S().level, S().peakLevel || 0) >= lv;
  G.firstEncounterType = () => {
    const s = S();
    if (s.enc.seq === 0) return 'chest';
    if (s.enc.bossDue === s.world && G.battlesOpen()) return 'boss';
    if (G.battlesOpen() && s.enc.battles === 0 && s.enc.seq >= 2 && s.enc.seq % 2 === 0) return 'creature'; // make sure new players meet a battle early
    return null;
  };
  G.deferEncounter = (e) => {
    const s = S();
    if (e.type === 'boss') return;   // 3.16.15: an unbeaten guardian stays due: it steps out again at your next encounter
    if (s.enc.pending.some((p) => p.id === e.id)) return;
    if (e.type === 'druid' && e._answered && !e.mustFight) return;   // answered right: nothing left to wait for
    s.enc.pending.push(e);
    if (s.enc.pending.length > 3) s.enc.pending.shift();
    WB.bus.emit('pending');
    WB.Save.queue();
  };
  G.removePending = (e) => { S().enc.pending = S().enc.pending.filter((p) => p.id !== e.id); };

  // choices that resolve immediately (battles are resolved by WB.Battle)
  // ---------- shoo or sneak (3.7.3): a real choice. Shoo it off is a gamble: win XP, coins and a bestiary entry, or
  // it bites back (you lose some HP and get nothing). Sneak past is safe but earns no XP: sometimes you find what it was
  // guarding. Your odds of shooing it grow with your level, and an attacking pet helps.
  G.shooChance = () => {
    const s = S(), pet = s.equip.pet && G.pet(s.equip.pet);
    return Math.min(D.SHOO_MAX, D.SHOO_BASE + s.level * D.SHOO_PER_LVL + (pet && (pet.role === 'attack' || pet.role === 'shoot') ? D.SHOO_PET : 0));
  };
  G.shooReward = () => ({ xp: 14 + S().level * 2, coins: 6 + S().level });
  G.shooChoices = (e) => {
    const r = G.shooReward(), p = Math.round(G.shooChance() * 100);
    return [{ id: 'shoo', label: 'Shoo it off', hint: p + '% · +' + r.xp + ' XP, +' + r.coins + ' coins' }, { id: 'sneak', label: 'Sneak past', hint: 'Safe · no XP' }];
  };
  // 3.16.5: sneaking past a creature costs XP: 100 at level 1, +10 a level after that (never takes you below 0 XP in your level)
  G.sneakCost = () => 100 + 10 * Math.max(0, S().level - 1);
  G.sneakChoice = (e) => ({ id: 'sneak', label: 'Sneak past', hint: '−' + WB.fmt(G.sneakCost()) + ' XP' + (e && e.rival ? ' · she’ll be back' : '') });
  G.resolve = (e, choice) => {
    const s = S(), out = { text: '', reward: {}, anim: null };
    const lvl = s.level;
    if (choice === 'battle') { out.battle = true; return out; }
    if (e.type === 'nemesis' && choice === 'avoid' && Math.random() < 0.5) { e.cutOff = true; out.battle = true; return out; }   // it cuts you off
    if (e.type === 'merchant' && choice === 'buy') {
      if (s.coins < e.cost) { out.text = 'You need ' + e.cost + ' coins for that. Keep walking.'; return out; }
      if ((s.potions.tonic || 0) >= D.POTION_MAX) { out.text = 'Your bag already holds ' + D.POTION_MAX + ' tonics.'; return out; }
    }
    if (e.type === 'druid' && e._answered) {   // a Druid you've already answered: a fight if you got it wrong, otherwise he's gone
      if (e.mustFight) { out.battle = true; return out; }
      G.removePending(e); out.text = 'The Druid has already gone into the trees.'; out.anim = 'leave'; out.granted = []; return out;
    }
    if (e.type === 'druid' && choice === 'quiz') { out.quiz = e.quiz = e.quiz || G.druidQuestion(); return out; }   // the UI asks it; G.answerDruid settles it
    G.removePending(e);
    if (e.type === 'boss' && choice === 'avoid') { out.text = 'You back away for now. The guardian will block your path again, and the next world stays sealed until you beat it.'; out.anim = 'leave'; }
    else switch (e.type + ':' + choice) {
      case 'nemesis:avoid': out.text = 'You slip off the road and hold your breath. ' + D.CREATURES[e.creature].name + ' loses your trail.'; out.anim = 'leave'; break;
      case 'druid:avoid': out.text = 'The Druid shrugs and melts back into the trees.'; out.anim = 'leave'; break;
      case 'merchant:buy': WB.Sfx.play('buy');
        s.coins -= e.cost; out.reward = { potion: 'tonic' }; out.text = '“Drink it when the fight turns bad.”'; out.anim = 'talk';
        break;
      case 'merchant:chat': out.reward = { xp: 10 }; out.text = '“' + WB.pick(D.MERCHANT_CHAT) + '”'; out.anim = 'talk'; break;
      case 'traveler:accept': {
        if (s.tasks.quests.length >= D.DELIVERY_MAX) { out.text = 'Your pack is full. Finish a quest first.'; out.reward = { xp: 5 }; break; }
        const from = e.from || 'a traveler', to = e.to || 'someone down the road', item = e.item || 'a message';
        const q = { id: 'q' + e.id, kind: 'quest', deliver: true, from, to, item, toNpc: e.toNpc || 'trader2', title: 'Deliver ' + item + ' to ' + to, sub: 'From ' + from + '. Walk ' + e.dist + ' steps, then meet ' + to.split(' ')[0] + ' on the road.', target: e.dist, base: s.totalSteps, reward: { coins: Math.round(e.dist / 8) + 10, xp: 30 } };
        s.tasks.quests.push(q); out.quest = q; out.anim = 'talk';
        out.text = 'You tuck ' + item + ' away. Walk ' + e.dist + ' steps and ' + to.split(' ')[0] + ' will find you. It’s on Missions → Today → Quests.';
        break;
      }
      case 'recipient:deliver': {
        const i = s.tasks.quests.findIndex((q) => q.id === e.quest);
        if (i < 0) { out.text = '“Hm, I think someone already brought it. Thanks anyway!”'; out.reward = { xp: 5 }; out.anim = 'talk'; break; }
        const q = s.tasks.quests[i]; s.tasks.quests.splice(i, 1);
        out.reward = q.reward; out.anim = 'talk'; out.text = q.to.split(' ')[0] + ' takes ' + q.item + '. “' + WB.pick(['Safe roads, walker.', 'I owe you one.', 'Tell ' + q.from.split(' ')[0] + ' I said thanks!', 'You’ve got good legs. Keep them moving.']) + '”';
        s.enc.delivered = (s.enc.delivered || 0) + 1;
        break;
      }
      case 'questgiver:accept': {
        if (s.tasks.quests.length >= D.DELIVERY_MAX) { out.text = 'Your quest list is full. Finish one first.'; out.reward = { xp: 5 }; break; }
        const o = e.offer;
        const q = { id: 'q' + e.id, kind: 'roadq', goal: o.goal, title: o.title, sub: 'From ' + e.giver + '.', target: o.n, base: G.roadCount(o.goal), reward: o.reward };
        s.tasks.quests.push(q); out.quest = q; out.anim = 'talk';
        out.text = '“I knew I could count on you.” It’s on Missions → Today → Quests.';
        break;
      }
      case 'questgiver:decline': out.text = '“Another time, then. The road isn’t going anywhere.”'; out.anim = 'talk'; break;
      case 'traveler:decline': out.text = '“Safe roads, then.”'; out.anim = 'talk'; break;
      case 'egg:take': {
        out.anim = 'take';
        const gr = G.giveEgg(e.egg, e.eggV);
        if (gr) { out.reward = { xp: 8 + lvl }; out.egg = e.egg; out.eggArt = G.eggArt(gr); out.text = 'Added to your nest. Walk to hatch it (Missions → Merlin).'; }
        else { out.reward = { coins: 20 }; out.text = 'Your nest is full. You leave it and find a few coins nearby.'; }
        break;
      }
      case 'creature:shoo': {
        out.anim = 'fight';
        if (Math.random() >= G.shooChance()) {   // it bites back: some HP, nothing gained (never knocks you out)
          const bite = Math.min(Math.max(0, s.hp - 1), Math.max(1, Math.round(G.maxHp() * D.SHOO_BITE)));
          s.hp -= bite; out.hurt = bite; out.reward = null;
          out.text = 'The ' + D.CREATURES[e.creature].name + ' won’t budge and bites back! You lose ' + bite + ' HP.';
          break;
        }
        out.reward = G.shooReward();
        s.enc.fights++; s.today.fights++;
        const first = !s.enc.cards[e.creature];
        s.enc.cards[e.creature] = (s.enc.cards[e.creature] || 0) + 1;
        out.text = 'The ' + D.CREATURES[e.creature].name + ' scurries away.';
        out.newKind = first ? e.creature : null;
        break;
      }
      case 'creature:avoid':
      case 'creature:sneak': {   // 3.16.5: you get by, but it costs you XP
        out.anim = 'leave';
        const lost = Math.min(Math.max(0, s.xp || 0), G.sneakCost()); s.xp = (s.xp || 0) - lost; out.xpLost = lost;
        const nm = D.CREATURES[e.creature] ? D.CREATURES[e.creature].name : 'it';
        out.text = (e.rival ? 'You duck off the road and wait. ' + nm + ' walks on by. She’ll be back.' : 'You sneak past the ' + nm + '.') + (lost ? ' Creeping around costs you ' + WB.fmt(lost) + ' XP.' : ' You had no XP to lose this time.');
        break;
      }
      case 'chest:open': {
        out.anim = 'open';
        out.reward = { coins: 10 + Math.floor(Math.random() * 16) + lvl };
        if (Math.random() < 0.3) out.reward.potion = 'tonic';
        s.enc.chests++; s.today.chests++;
        out.text = out.reward.potion ? 'Inside: Walk Coins and a Small Tonic.' : 'Inside: a stash of Walk Coins.';
        break;
      }
      case 'find:take': {
        out.anim = 'take';
        const f = G.findArtifact(e.world);
        if (f) {
          out.find = { world: e.world, i: f.i, first: f.first }; out.reward = { xp: f.first ? 15 + lvl : 8 + Math.floor(lvl / 2) };
          const n = G.artHave(e.world, f.i), pct = D.WK.ART_CHARGE[D.WK.tier(D.worldById[e.world])];
          out.text = (f.first ? 'You found: ' + f.name + '. It’s in your collection.' : 'Another ' + f.name + '. You have ' + n + ' now.') + ' Each one charges your Worldkey +' + pct + '%.';
          if (f.first && G.potion(f.icon)) { out.reward.potion = f.icon; out.text = 'You found a new potion: ' + f.name + '. Buy more in Shop → Potions / Food.'; }
        } else { out.text = 'Just old coins.'; out.reward = { coins: 40 }; }
        break;
      }
      case 'merlin:take': {
        out.anim = 'talk';
        const r = G.giveEgg(e.egg, e.eggV);
        if (r) { out.reward = { xp: 10 }; out.egg = e.egg; out.eggArt = G.eggArt(r); out.text = '“Hoo! Keep it warm.” Walk to hatch it (Missions → Merlin).'; }
        else { out.reward = { xp: 5 }; out.text = '“Your nest is full, walker. Hatch one first.”'; }
        break;
      }
      case 'merlin:decline': out.anim = 'talk'; out.reward = { xp: 5 }; out.text = WB.pick(D.MERLIN_DECLINE); break;
    }
    s.enc.count++; s.today.encounters++;
    out.granted = G.grant(out.reward, true);
    WB.Sfx.play(out.anim === 'fight' ? 'hit' : out.anim === 'open' ? 'chest' : 'claim');
    G.after();
    WB.bus.emit('resolved', { type: e.type, choice, find: out.find || null, reward: out.reward });
    return out;
  };
  // called by WB.Battle when a battle ends
  G.battleResult = (b) => {
    const s = S(), e = b.enc, w = D.worldById[e.world] || G.world();
    s.hp = Math.max(0, Math.round(b.hero.hp));
    G.removePending(e);
    const out = { result: b.result, reward: {}, granted: [] };
    if (e.nemesis) return bossResult(b, out, w);
    if (b.result === 'win') {
      const re = e.boss && e.rematch, mult = e.boss ? (re ? 2 : 4) : 1;   // a rematch pays half a first win
      const tier = D.worldTier(w, s.level);   // the tier the creature fought at (it follows your level)
      out.reward = { xp: Math.round((22 + tier * 9) * mult), coins: Math.round((12 + tier * 5) * (e.boss ? (re ? 2.5 : 5) : 1)) };
      if (e.mobN > 1) { out.reward.xp = Math.round(out.reward.xp * (1 + 0.6 * (e.mobN - 1))); out.reward.coins = Math.round(out.reward.coins * (1 + 0.6 * (e.mobN - 1))); out.mob = e.mobN; }   // a mob pays for every creature in it
      s.enc.battles++; s.today.battles = (s.today.battles || 0) + 1; s.enc.fights++;
      const first = !s.enc.cards[e.creature];
      s.enc.cards[e.creature] = (s.enc.cards[e.creature] || 0) + 1;
      if (first) { out.reward.coins += 30; out.newKind = e.creature; }
      for (const f of (b.foes || []).slice(1)) { if (!s.enc.cards[f.id] && !out.newKind) out.newKind = f.id; s.enc.cards[f.id] = (s.enc.cards[f.id] || 0) + 1; s.enc.battles++; }   // every creature in a mob counts
      if (e.boss && re) { s.enc.rematches = (s.enc.rematches || 0) + 1; out.rematch = w; if (Math.random() < 0.5) out.reward.potion = 'elixir'; }
      else if (e.arena) { s.enc.rematches = (s.enc.rematches || 0) + 1; out.rematch = w; out.arena = true; if (Math.random() < 0.3) out.reward.potion = 'tonic'; }
      else if (e.boss) {
        s.bosses[w.id] = Date.now(); s.enc.bossDue = null; out.boss = w;
        openWorlds();   // 3.10.4: beating the guardian may be the last thing the next world was waiting for
        out.reward.potion = 'elixir';
      } else if (Math.random() < (G.perk('loot') ? 0.6 : 0.3)) out.reward.potion = Math.random() < 0.8 ? 'tonic' : 'iron';
      if (G.perk('loot')) { out.reward.coins = Math.round(out.reward.coins * 1.5); out.backpack = true; }   // the backpack carries extra loot
      charmRewards(out.reward);
      out.granted = G.grant(out.reward, true);
      // guardians always guard a Crystal Egg; a quarter of other creatures guard an egg too (into the nest, if there's room)
      const egg = e.boss && !re ? 'crystal' : e.boss ? (Math.random() < 0.25 ? 'crystal' : null) : Math.random() < (G.perk('loot') ? 0.4 : 0.25) + (G.perk('eggs') ? 0.1 : 0) && e.creature !== 'druid' ? G.rollEgg(w.tier) : null;
      const er = egg && G.merlinOpen() && G.giveEgg(egg); if (er) { out.egg = egg; out.eggArt = G.eggArt(er); }
      s.enc.count++; s.today.encounters++;
    } else if (b.result === 'lose') {
      s.enc.losses++;
      s.hp = Math.round(G.maxHp() * 0.25); // you wake up bruised
      // ...and some coins fall out of your pockets: 5–10% of what you carry plus a little, capped by world tier
      const tier = D.worldTier(w, s.level), lost = Math.min(s.coins, Math.round(s.coins * (0.05 + Math.random() * 0.05)) + 5 + Math.floor(Math.random() * 11) + tier * 2, 60 + tier * 25);
      s.coins -= lost; out.lostCoins = lost;
      if (e.creature === 'druid') G.druidLost();
    } else if (b.result === 'escaped') {   // it ran away badly hurt: half the battle XP, no coins or loot
      out.reward = { xp: Math.round((22 + D.worldTier(w, s.level) * 9) * (e.boss ? 4 : 1) * 0.5) };
      out.granted = G.grant(out.reward, true);
      s.enc.fights++; s.enc.count++; s.today.encounters++;
    }   // 3.16.15: a guardian that wins, flees or is left stays due (s.enc.bossDue) until you beat it
    G.after();
    return out;
  };
  // charm perks on a battle win: the Merchant's Purse (+20% coins) and the Scholar's Codex (+15% XP)
  function charmRewards(r) {
    if (G.perk('coins') && r.coins) r.coins = Math.round(r.coins * 1.2);
    if (G.perk('xp') && r.xp) r.xp = Math.round(r.xp * 1.15);
  }
  // a roaming boss: a big win (and an egg), or 2 levels lost. Eggs are never lost.
  function bossResult(b, out, w) {
    const s = S(), e = b.enc, n = (s.nemesis = s.nemesis || { beaten: {}, losses: 0 });
    if (b.result === 'win') {
      out.reward = { xp: Math.round(D.xpToNext(s.level) * 0.08), coins: 150 + s.level * 12, potion: s.level >= 15 ? 'sundrop' : 'elixir' };
      s.enc.battles++; s.today.battles = (s.today.battles || 0) + 1; s.enc.fights++;
      const first = !n.beaten[e.creature];
      n.beaten[e.creature] = (n.beaten[e.creature] || 0) + 1;
      s.enc.cards[e.creature] = (s.enc.cards[e.creature] || 0) + 1;
      if (first) { out.reward.coins += 250; out.newKind = e.creature; }
      if (G.perk('loot')) { out.reward.coins = Math.round(out.reward.coins * 1.5); out.backpack = true; }
      charmRewards(out.reward);
      out.granted = G.grant(out.reward, true);
      const egg = G.rollEgg(w.tier), er = G.giveEgg(egg); if (er) { out.egg = egg; out.eggArt = G.eggArt(er); }
      out.nemesis = e.creature;
      s.enc.count++; s.today.encounters++;
    } else if (b.result === 'lose') {
      s.enc.losses++; n.losses++;
      const from = s.level;
      s.level = Math.max(1, s.level - D.BOSS_LEVEL_LOSS); s.xp = 0;
      out.levelsLost = from - s.level; out.levelFrom = from;
      s.hp = Math.round(G.maxHp() * 0.25);
    }
    G.after();
    return out;
  }

  // ---------- shop & supplies ----------
  G.buy = (cat, id) => {
    const s = S(), it = G.item(cat, id);
    if (it && cat === 'magic' && G.owns(cat, id)) return G.isStack(cat, id) ? { ok: false, msg: 'Tap Refill to top it up.' } : G.restock(id);   // charms are recharged here; battle magic is refilled
    if (it && cat === 'weapon' && G.owns(cat, id) && G.isStack(cat, id)) return { ok: false, msg: 'Tap Refill to top it up.' };
    if (!it || G.owns(cat, id)) return { ok: false };
    if ((cat === 'weapon' || cat === 'magic') && !G.battlesOpen()) return { ok: false, msg: 'Unlocks with battles at level ' + D.BATTLE_LEVEL + '.' };
    const st = G.reqStatus(it.req);
    if (!st.buy) return { ok: false, msg: st.label };
    if (s.coins < it.req.cost) return { ok: false, msg: 'You need ' + WB.fmt(it.req.cost - s.coins) + ' more coins. Keep walking.' };
    s.coins -= it.req.cost; s.purchases++;
    G.unlock(cat, id, true);
    if (cat !== 'avatar') G.equip(cat, id);   // a new walker isn't put on automatically: tap Equip on its card
    WB.Sfx.play('buy');
    G.after();
    return { ok: true };
  };
  G.buyPotion = (id) => {
    const s = S(), p = G.potion(id), st = G.reqStatus(p.req);
    if (!st.met && !st.buy) return { ok: false, msg: st.label };
    if ((s.potions[id] || 0) >= D.POTION_MAX) return { ok: false, msg: 'You can carry ' + D.POTION_MAX + ' of each potion.' };
    if (s.coins < p.cost) return { ok: false, msg: 'You need ' + WB.fmt(p.cost - s.coins) + ' more coins.' };
    s.coins -= p.cost; s.purchases++; G.addPotion(id, 1);
    WB.Sfx.play('buy'); G.after();
    return { ok: true };
  };
  // a magic item you own: buy another pack of casts (battle magic) or battles (charms)
  G.restock = (id) => {
    const s = S(), m = D.magicById[id];
    if (!m || !G.owns('magic', id)) return { ok: false };
    if (!G.battlesOpen()) return { ok: false, msg: 'Unlocks with battles at level ' + D.BATTLE_LEVEL + '.' };
    if (!G.canRestock(id)) return { ok: false, msg: 'Full: hold up to ' + G.usesMax(id) + (m.kind === 'battle' ? ' casts.' : ' battles.') };
    if (s.coins < m.req.cost) return { ok: false, msg: 'You need ' + WB.fmt(m.req.cost - s.coins) + ' more coins.' };
    s.coins -= m.req.cost; s.purchases++; G.addUses(id, G.packSize(id));
    WB.Sfx.play('buy'); G.after();
    return { ok: true, restock: true };
  };
  G.drink = (id) => {
    const s = S(), p = G.potion(id);
    if (!p || p.kind !== 'heal' || !(s.potions[id] > 0)) return { ok: false };
    if (s.hp >= G.maxHp()) return { ok: false, msg: 'You’re already at full health.' };
    s.potions[id]--; G.heal(Math.round(G.maxHp() * Math.min(1, (p.amount + (p.regen ? p.regen.amount * p.regen.turns : 0)) * (G.perk('potions') ? 1.25 : 1))));   // food that heals over time heals all at once outside battle
    WB.Sfx.play('claim'); G.after();
    return { ok: true };
  };
  G.buySupply = (id) => {
    const s = S(), it = D.SUPPLIES.find((x) => x.id === id);
    if (id === 'rest' && s.streak.rest >= D.SHIELD_MAX) return { ok: false, msg: 'You already carry the maximum of ' + D.SHIELD_MAX + ' Streak Shields.' };
    if (s.coins < it.cost) return { ok: false, msg: 'You need ' + WB.fmt(it.cost - s.coins) + ' more coins.' };
    s.coins -= it.cost; s.purchases++;
    if (id === 'rest') s.streak.rest++;
    WB.Sfx.play('buy'); G.after();
    return { ok: true };
  };
  G.unequipCharm = (id) => { const s = S(); s.equip.charms = G.charms().filter((x) => x !== id); WB.bus.emit('state'); WB.Save.queue(); };
  G.equip = (cat, id) => {
    const s = S();
    if (id && !G.owns(cat, id)) return;
    if (id && (cat === 'weapon' || cat === 'magic') && !G.battlesOpen()) return;   // locked until battle mode (level D.BATTLE_LEVEL)
    if (cat === 'avatar') s.avatar = id;
    else if (cat === 'magic') {   // charms are worn (up to D.CHARM_SLOTS); battle magic is simply carried
      const m = D.magicById[id]; if (!m || m.kind !== 'charm') return;
      const worn = G.charms();
      if (worn.includes(id)) return;
      if (G.uses && G.uses(id) <= 0) return { empty: true };
      if (worn.length >= D.CHARM_SLOTS) return { full: true };
      s.equip.charms = [...worn, id];
    }
    else if (cat === 'weapon') { if (!id) return; s.equip[G.slotKey(D.weaponById[id].slot)] = id; }
    else if (cat === 'shield') s.equip.shield = id;   // shields can be taken off
    else s.equip[cat] = id;
    WB.bus.emit('equip', { cat, id });
    WB.bus.emit('state');
    WB.Save.queue();
  };

  // ---------- returning player summary ----------
  G.welcomeLines = () => {
    const s = S(), seen = s.seen, out = [];
    if (s.notice) { out.push(s.notice); delete s.notice; }
    if (!s.onboarded || !seen || !seen.at) return out;
    const hrs = (Date.now() - seen.at) / 3600000;
    if (hrs < 3) return out;
    const today = WB.dayKey();
    if (seen.day !== today) {
      const ys = s.days[WB.addDays(today, -1)] || 0;
      if (ys > 0) out.push('You walked ' + WB.fmt(ys) + ' steps yesterday.');
      out.push('You rested overnight. HP is full.');
    } else if (s.totalSteps > seen.total) out.push('+' + WB.fmt(s.totalSteps - seen.total) + ' steps since your last visit.');
    const w = G.world();
    out.push('Your ' + w.name + ' exploration is ' + Math.floor(G.explorePct(w.id)) + '% complete.');
    const nw = G.nextWorld();
    if (nw) { const r = G.worldReq(nw); out.push('Next world: ' + nw.name + ' (' + r[0].toLowerCase() + r.slice(1) + ').'); }   // keep world names capitalized
    const sv = G.streakView();
    if (sv.alive && sv.count > 0) out.push('Your ' + sv.count + '-day streak is active.' + (sv.today ? '' : ' Walk ' + WB.fmt(s.settings.streakMin) + ' steps today to extend it.'));
    else if (sv.lost) out.push('Fresh start: today can be day 1 of a new streak.');
    return out.slice(0, 4);
  };
  G.markSeen = () => { const s = S(); s.seen = { at: Date.now(), total: s.totalSteps, day: WB.dayKey(), streak: s.streak.count }; };
})();
