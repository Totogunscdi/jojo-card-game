/* ============================================================
   JoJo's Bizarre Adventure — STAND BATTLE — CŒUR LOGIQUE
   Logique de jeu PURE (sans DOM). Utilisée par le serveur (autoritaire)
   et chargée côté client uniquement pour les données des cartes.
   ============================================================ */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  // expose aussi en global (navigateur)
  root.AC = api;
})(typeof self !== "undefined" ? self : this, function () {

  const A_HAND = 4;
  const A_SHIELD_MAX = 10;

  const ARENA_STANDS = [
    { id: "sp",  name: "Star Platinum",    icon: "⭐", color: "#2c3e50", dmg: 8, heal: 2, hp: 20, charges: 3 },
    { id: "tw",  name: "The World",        icon: "🌍", color: "#f1c40f", dmg: 8, heal: 2, hp: 20, charges: 3 },
    { id: "cd",  name: "Crazy Diamond",    icon: "💎", color: "#3498db", dmg: 5, heal: 5, hp: 22, charges: 4 },
    { id: "ge",  name: "Gold Experience",  icon: "🐞", color: "#f39c12", dmg: 6, heal: 3, hp: 20, charges: 3 },
    { id: "sc",  name: "Silver Chariot",   icon: "⚔️", color: "#bdc3c7", dmg: 7, heal: 1, hp: 16, charges: 2 },
    { id: "hg",  name: "Hierophant Green", icon: "💚", color: "#2ecc71", dmg: 5, heal: 2, hp: 18, charges: 3 },
    { id: "kq",  name: "Killer Queen",     icon: "🐞", color: "#e91e8c", dmg: 7, heal: 2, hp: 18, charges: 2 },
    { id: "kc",  name: "King Crimson",     icon: "🩸", color: "#c0392b", dmg: 8, heal: 1, hp: 19, charges: 2 },
    { id: "mr",  name: "Magician's Red",   icon: "🔥", color: "#e74c3c", dmg: 6, heal: 2, hp: 18, charges: 3 },
    { id: "sf",  name: "Sticky Fingers",   icon: "🤐", color: "#34495e", dmg: 6, heal: 2, hp: 19, charges: 3 },
    { id: "th",  name: "The Hand",         icon: "✋", color: "#9b59b6", dmg: 7, heal: 1, hp: 17, charges: 2 },
    { id: "stf", name: "Stone Free",       icon: "🧵", color: "#1abc9c", dmg: 6, heal: 3, hp: 19, charges: 3 },
    { id: "hp",  name: "Hermit Purple",    icon: "🔮", color: "#8e44ad", dmg: 4, heal: 4, hp: 18, charges: 4, support: true },
    { id: "pr",  name: "Purple Haze",      icon: "🦠", color: "#6c5ce7", dmg: 9, heal: 1, hp: 15, charges: 1 },
    { id: "d4c", name: "D4C Love Train",   icon: "🚂", color: "#e84393", dmg: 6, heal: 1, hp: 18, charges: 2 },
    { id: "mih", name: "Made in Heaven",   icon: "🕊️", color: "#dfe6e9", dmg: 7, heal: 1, hp: 17, charges: 2 },
    { id: "ws",  name: "White Snake",      icon: "🐍", color: "#636e72", dmg: 5, heal: 2, hp: 18, charges: 3 },
  ];
  const A_POOL = {};
  ARENA_STANDS.forEach((s) => (A_POOL[s.id] = s));

  const A_SPECIALS = {
    sp:  { name: "ZA WARUDO !", desc: "+1 action ce tour.", target: "none" },
    tw:  { name: "ZA WARUDO !", desc: "+1 action ce tour.", target: "none" },
    cd:  { name: "Crazy Diamond", desc: "Soigne tous tes stands à fond + 10 bouclier à un allié.", target: "ally" },
    kq:  { name: "Killer Queen — Bombe", desc: "Bombe : +10 dégâts quand KQ attaque ce stand, puis KQ regagne 10.", target: "enemy" },
    sf:  { name: "Sticky Fingers", desc: "Interdit d'ATTAQUER au prochain joueur.", target: "none" },
    kc:  { name: "King Crimson", desc: "Esquive la prochaine attaque subie + KC gagne +3 dégâts.", target: "none" },
    ge:  { name: "Gold Experience Requiem", desc: "Le prochain joueur n'aura qu'1 action.", target: "none" },
    pr:  { name: "Purple Haze — Virus", desc: "Saignement 3/tour sur un stand adverse jusqu'à sa mort.", target: "enemy" },
    th:  { name: "The Hand", desc: "Vole un stand adverse.", target: "enemy" },
    ws:  { name: "White Snake", desc: "Vole un stand adverse.", target: "enemy" },
    hp:  { name: "Hermit Purple", desc: "Soigne tous tes stands de leur valeur de soin.", target: "none" },
    stf: { name: "Stone Free — Assist", desc: "+3 dégâts / +2 soin à un allié pendant 2 tours.", target: "ally" },
    d4c: { name: "D4C — Love Train", desc: "Renvoie la prochaine attaque subie à l'attaquant.", target: "none" },
    mih: { name: "Made in Heaven", desc: "Réveille tous tes stands + 1 action.", target: "none" },
  };

  const A_COLORS = ["#f4c430", "#e91e8c", "#3498db", "#2ecc71", "#e67e22", "#9b59b6", "#1abc9c", "#e74c3c"];
  const A_AVATARS = ["⭐", "🌹", "💙", "💚", "🧡", "💜", "🩵", "❤️"];

  let UID = 1;
  function uid() { return "a" + (UID++); }

  function makeStand(cardId) {
    const c = A_POOL[cardId];
    return {
      uid: uid(), cardId, name: c.name, icon: c.icon, color: c.color,
      dmg: c.dmg, heal: c.heal, hp: c.hp, maxHp: c.hp, shield: 0,
      charges: c.charges, maxCharges: c.charges, support: !!c.support,
      asleep: true, did: {}, specialUsed: false, front: false,
      bomb: null, bleed: 0, bleedBy: -1, reflect: false,
      assistTurns: 0, assistDmg: 0, assistHeal: 0,
    };
  }

  function deck() {
    const ids = ARENA_STANDS.map((s) => s.id);
    const d = [];
    for (let i = 0; i < 14; i++) d.push(ids[Math.floor(Math.random() * ids.length)]);
    return d;
  }

  function log(G, msg) {
    G.log.push(msg);
    if (G.log.length > 60) G.log.shift();
  }

  function createGame(cfg, names) {
    const count = cfg.count;
    const teams = cfg.teams && count === 4;
    const players = [];
    for (let i = 0; i < count; i++) {
      players.push({
        id: i,
        name: names && names[i] ? names[i] : `JOUEUR ${i + 1}`,
        color: A_COLORS[i], avatar: A_AVATARS[i],
        team: teams ? i % 2 : i,
        kills: 0, deck: deck(), hand: [], field: [],
        turnsTaken: 0, rerolled: false, dodges: 0,
        forbidAttack: false, fx: { forbidAttack: false, actionCap: 0 },
      });
    }
    const G = {
      players, teams, killTarget: cfg.killTarget || 3,
      current: 0, actionsLeft: 2, over: false, winner: null,
      diceUsed: false, log: [],
    };
    players.forEach((p) => { while (p.hand.length < A_HAND && p.deck.length) p.hand.push(p.deck.pop()); });
    log(G, `⚔ Bataille de Stands — ${count} joueurs${teams ? " (2 vs 2)" : ""}. But : tuer ${G.killTarget} stands.`);
    startTurn(G);
    return G;
  }

  function startTurn(G) {
    const p = G.players[G.current];
    G.diceUsed = false;

    // saignement
    for (const s of [...p.field]) {
      if (s.bleed > 0) {
        s.hp -= s.bleed;
        log(G, `🦠 Saignement : ${s.name} subit ${s.bleed} dégâts.`);
        if (s.hp <= 0) kill(G, p.id, s.uid, s.bleedBy >= 0 ? s.bleedBy : p.id);
      }
    }
    if (G.over) return;

    G.actionsLeft = p.fx.actionCap > 0 ? p.fx.actionCap : 2;
    p.forbidAttack = p.fx.forbidAttack;
    p.fx = { forbidAttack: false, actionCap: 0 };
    p.dodges = 0;
    p.field.forEach((s) => { s.reflect = false; });
    p.field.forEach((s) => {
      s.asleep = false; s.did = {};
      if (s.assistTurns > 0) {
        s.assistTurns--;
        if (s.assistTurns === 0) { s.dmg -= s.assistDmg; s.heal -= s.assistHeal; s.assistDmg = 0; s.assistHeal = 0; }
      }
    });
    while (p.hand.length < A_HAND && p.deck.length) p.hand.push(p.deck.pop());
    log(G, `— Tour de ${p.name} —`);
  }

  function endTurn(G) {
    const p = G.players[G.current];
    p.turnsTaken++;
    while (p.hand.length < A_HAND && p.deck.length) p.hand.push(p.deck.pop());
    G.current = (G.current + 1) % G.players.length;
    startTurn(G);
  }

  function getStand(G, seat, sUid) {
    const p = G.players[seat];
    return p ? p.field.find((s) => s.uid === sUid) : null;
  }
  function isEnemy(G, a, b) {
    if (a === b) return false;
    if (!G.teams) return true;
    return G.players[a].team !== G.players[b].team;
  }
  function teamKills(G, team) {
    return G.players.filter((p) => p.team === team).reduce((a, p) => a + p.kills, 0);
  }
  function checkWin(G) {
    if (G.over) return;
    if (G.teams) {
      for (const t of [0, 1]) if (teamKills(G, t) >= G.killTarget) { G.over = true; G.winner = `Équipe ${t === 0 ? "A" : "B"}`; return; }
    } else {
      for (const p of G.players) if (p.kills >= G.killTarget) { G.over = true; G.winner = p.name; return; }
    }
  }
  function kill(G, ownerSeat, sUid, killerSeat) {
    const owner = G.players[ownerSeat];
    const idx = owner.field.findIndex((s) => s.uid === sUid);
    if (idx < 0) return;
    const dead = owner.field[idx];
    owner.field.splice(idx, 1);
    G.players[killerSeat].kills++;
    log(G, `☠️ ${dead.name} de ${owner.name} est détruit ! (+1 pour ${G.players[killerSeat].name})`);
    checkWin(G);
  }
  function dealDamage(G, ownerSeat, target, dmg, killerSeat) {
    if (target.shield > 0) { const ab = Math.min(target.shield, dmg); target.shield -= ab; dmg -= ab; }
    target.hp -= dmg;
    if (target.hp <= 0) kill(G, ownerSeat, target.uid, killerSeat);
  }
  function steal(G, fromSeat, sUid) {
    const from = G.players[fromSeat];
    const i = from.field.findIndex((x) => x.uid === sUid);
    if (i < 0) return;
    const st = from.field[i];
    from.field.splice(i, 1);
    st.asleep = true; st.front = false; st.did = {}; st.bomb = null; st.bleed = 0;
    G.players[G.current].field.push(st);
    log(G, `🪝 ${G.players[G.current].name} vole ${st.name} à ${from.name} !`);
  }

  /* ---------- Point d'entrée : applique une action ---------- */
  function applyAction(G, seat, act) {
    if (G.over) return "Partie terminée.";
    if (seat !== G.current) return "Ce n'est pas ton tour.";
    const p = G.players[seat];
    const t = act.type;

    if (t === "endTurn") { endTurn(G); return null; }

    if (t === "reroll") {
      if (p.turnsTaken !== 0 || p.rerolled) return "Reroll indisponible.";
      p.rerolled = true; p.deck.push(...p.hand); p.hand = [];
      for (let i = p.deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [p.deck[i], p.deck[j]] = [p.deck[j], p.deck[i]]; }
      while (p.hand.length < A_HAND && p.deck.length) p.hand.push(p.deck.pop());
      log(G, `🎴 ${p.name} repioche sa main.`); return null;
    }

    if (t === "place") {
      if (G.actionsLeft <= 0) return "Plus d'action.";
      const cardId = p.hand[act.handIndex];
      if (!cardId) return "Carte invalide.";
      p.hand.splice(act.handIndex, 1);
      p.field.push(makeStand(cardId));
      log(G, `🃏 ${p.name} pose un stand (face cachée).`);
      return spend(G);
    }

    // actions liées à un stand
    const s = getStand(G, seat, act.uid);

    if (t === "attack") {
      if (!s) return "Stand introuvable.";
      if (p.forbidAttack) return "Attaque interdite ce tour (Sticky Fingers).";
      if (p.turnsTaken === 0) return "Pas d'attaque au 1er tour.";
      if (s.asleep) return "Ce stand doit attendre un tour.";
      if (s.did.attack) return "Déjà attaqué ce tour.";
      if (G.actionsLeft <= 0) return "Plus d'action.";
      if (!isEnemy(G, seat, act.tSeat)) return "Cible alliée interdite.";
      const owner = G.players[act.tSeat];
      const target = getStand(G, act.tSeat, act.tUid);
      if (!target) return "Cible introuvable.";
      const front = owner.field.find((x) => x.front);
      if (front && !target.front) return `Tu dois d'abord attaquer ${front.name} (en avant).`;
      target.asleep = false; s.did.attack = true;
      if (owner.dodges > 0) { owner.dodges--; log(G, `💨 ${owner.name} ESQUIVE l'attaque de ${s.name} !`); return spend(G); }
      if (target.reflect) { target.reflect = false; log(G, `🚂 Love Train ! Attaque renvoyée sur ${s.name}.`); dealDamage(G, seat, s, s.dmg, act.tSeat); return spend(G); }
      let dmg = s.dmg; if (target.front) dmg *= 2;
      dealDamage(G, act.tSeat, target, dmg, seat);
      log(G, `⚔️ ${s.name} inflige ${dmg} à ${target.name}${target.front ? " (x2 en avant)" : ""}.`);
      if (s.cardId === "kq" && target.bomb && G.players[act.tSeat].field.includes(target)) {
        log(G, `💥 La bombe explose : +10 dégâts sur ${target.name} !`);
        dealDamage(G, act.tSeat, target, 10, seat);
        s.hp = Math.min(s.maxHp, s.hp + 10); log(G, `🩹 Killer Queen regagne 10 PV.`); target.bomb = null;
      }
      return spend(G);
    }

    if (t === "heal") {
      if (!s) return "Stand introuvable.";
      if (s.asleep) return "Ce stand doit attendre un tour.";
      if (s.did.heal) return "Déjà soigné ce tour.";
      if (s.charges <= 0) return "Plus de charge de soin.";
      if (G.actionsLeft <= 0) return "Plus d'action.";
      s.charges--; const miss = s.maxHp - s.hp;
      if (miss >= s.heal) s.hp += s.heal;
      else { s.hp = s.maxHp; s.shield = Math.min(A_SHIELD_MAX, s.shield + (s.heal - miss)); }
      s.did.heal = true; log(G, `🩹 ${p.name} soigne ${s.name} (+${s.heal}).`);
      return spend(G);
    }

    if (t === "front") {
      if (!s) return "Stand introuvable.";
      if (G.actionsLeft <= 0) return "Plus d'action.";
      if (s.front) { s.front = false; log(G, `↓ ${s.name} recule.`); }
      else { p.field.forEach((x) => (x.front = false)); s.front = true; log(G, `⬆️ ${s.name} passe en avant.`); }
      return spend(G);
    }

    if (t === "return") {
      if (!s) return "Stand introuvable.";
      if (s.hp <= s.maxHp / 2) return "Renvoi seulement si PV > moitié.";
      if (p.field.length <= 1) return "Tu dois garder un stand sur le terrain.";
      if (G.actionsLeft <= 0) return "Plus d'action.";
      p.field.splice(p.field.findIndex((x) => x.uid === s.uid), 1);
      p.hand.push(s.cardId); log(G, `↩️ ${p.name} renvoie ${s.name} dans sa main.`);
      return spend(G);
    }

    if (t === "reset") {
      if (!s) return "Stand introuvable.";
      if (s.did.reset) return "Déjà réinitialisé.";
      if (G.actionsLeft <= 0) return "Plus d'action.";
      s.hp = s.maxHp; s.shield = 0; s.charges = s.maxCharges; s.did.reset = true;
      log(G, `🔄 ${p.name} réinitialise ${s.name}.`);
      return spend(G);
    }

    if (t === "special") {
      if (!s) return "Stand introuvable.";
      const sp = A_SPECIALS[s.cardId];
      if (!sp) return "Pas de spécial.";
      if (s.specialUsed) return "Spécial déjà utilisé.";
      if (s.asleep) return "Ce stand doit attendre un tour.";
      if (G.actionsLeft <= 0) return "Plus d'action.";
      if (sp.target !== "none") {
        if (act.tSeat == null || act.tUid == null) return "Cible requise.";
        if (sp.target === "enemy" && !isEnemy(G, seat, act.tSeat)) return "Cible adverse requise.";
        if (sp.target === "ally" && act.tSeat !== seat) return "Choisis un de tes stands.";
      }
      applySpecial(G, s, act.tSeat, act.tUid);
      s.did.special = true; s.specialUsed = true;
      return spend(G);
    }

    if (t === "dice") return applyDice(G, seat, act);

    return "Action inconnue.";
  }

  function spend(G) {
    G.actionsLeft--;
    if (G.actionsLeft <= 0 && !G.over) endTurn(G);
    return null;
  }

  function applySpecial(G, s, tSeat, tUid) {
    const p = G.players[G.current];
    const tgt = (tSeat != null) ? getStand(G, tSeat, tUid) : null;
    switch (s.cardId) {
      case "sp": case "tw": G.actionsLeft += 1; log(G, `⏱️ ZA WARUDO ! ${p.name} gagne une action.`); break;
      case "mih": p.field.forEach((x) => (x.asleep = false)); G.actionsLeft += 1; log(G, `🕊️ Made in Heaven : stands réveillés, +1 action.`); break;
      case "cd": p.field.forEach((x) => (x.hp = x.maxHp)); if (tgt) tgt.shield = Math.min(A_SHIELD_MAX, tgt.shield + 10); log(G, `💎 Crazy Diamond soigne l'équipe${tgt ? ` (+10 bouclier à ${tgt.name})` : ""}.`); break;
      case "hp": p.field.forEach((x) => { const m = x.maxHp - x.hp; if (m >= x.heal) x.hp += x.heal; else { x.hp = x.maxHp; x.shield = Math.min(A_SHIELD_MAX, x.shield + (x.heal - m)); } }); log(G, `🔮 Hermit Purple soigne tous tes stands.`); break;
      case "stf": if (tgt) { tgt.dmg += 3; tgt.heal += 2; tgt.assistDmg += 3; tgt.assistHeal += 2; tgt.assistTurns = 2; log(G, `✨ Assist : ${tgt.name} +3/+2 (2 tours).`); } break;
      case "kq": if (tgt) { tgt.bomb = { by: p.id }; log(G, `🐞 Bombe posée sur ${tgt.name}.`); } break;
      case "pr": if (tgt) { tgt.bleed = 3; tgt.bleedBy = p.id; log(G, `🦠 ${tgt.name} est infecté.`); } break;
      case "th": case "ws": if (tgt) steal(G, tSeat, tUid); break;
      case "kc": p.dodges += 1; s.dmg += 3; log(G, `🩸 King Crimson : esquive prête + ${s.name} +3 dégâts.`); break;
      case "d4c": s.reflect = true; log(G, `🚂 D4C arme Love Train.`); break;
      case "sf": { const nx = G.players[(G.current + 1) % G.players.length]; nx.fx.forbidAttack = true; log(G, `🤐 Sticky Fingers : ${nx.name} ne pourra pas attaquer.`); break; }
      case "ge": { const nx = G.players[(G.current + 1) % G.players.length]; nx.fx.actionCap = 1; log(G, `🐞 GER : ${nx.name} n'aura qu'1 action.`); break; }
    }
  }

  function diceFail(G, loss) {
    const p = G.players[G.current];
    let low = null; p.field.forEach((s) => { if (!low || s.hp < low.hp) low = s; });
    if (!low) return;
    low.hp -= loss; log(G, `🎲 Échec : ${low.name} perd ${loss} PV.`);
    if (low.hp <= 0) { const i = p.field.findIndex((x) => x.uid === low.uid); if (i >= 0) { p.field.splice(i, 1); log(G, `☠️ ${low.name} succombe.`); } }
  }
  function d20() { return 1 + Math.floor(Math.random() * 20); }

  function applyDice(G, seat, act) {
    if (G.diceUsed) return "Un seul dé par tour.";
    const p = G.players[seat];
    const s = act.uid ? getStand(G, seat, act.uid) : null;
    const kind = act.kind;
    if (kind === "boost") {
      if (!s) return "Sélectionne un stand.";
      G.diceUsed = true; const r = 1 + Math.floor(Math.random() * 6); const inc = Math.floor(r / 2);
      s.dmg += inc; log(G, `🎲 Boost : dé ${r} → +${inc} dégâts à ${s.name}.`); return null;
    }
    if (kind === "fuite") {
      if (!s) return "Sélectionne un stand.";
      G.diceUsed = true; const r = d20();
      if (r >= 9) { p.field.splice(p.field.findIndex((x) => x.uid === s.uid), 1); p.hand.push(s.cardId); log(G, `🎲 Fuite réussie (${r}) : ${s.name} se replie.`); }
      else { log(G, `🎲 Fuite ratée (${r}).`); diceFail(G, 2); }
      return null;
    }
    if (kind === "regame") {
      if (!s) return "Sélectionne un stand.";
      G.diceUsed = true; const r = d20();
      if (r >= 12) { s.did = {}; log(G, `🎲 Regame réussi (${r}) : ${s.name} peut ré-agir.`); }
      else { log(G, `🎲 Regame raté (${r}).`); diceFail(G, 3); }
      return null;
    }
    if (kind === "derobage") {
      if (act.tSeat == null || act.tUid == null) return "Cible requise.";
      if (!isEnemy(G, seat, act.tSeat)) return "Cible adverse requise.";
      G.diceUsed = true; const r = d20();
      if (r >= 15) { steal(G, act.tSeat, act.tUid); log(G, `🎲 Dérobage réussi (${r}) !`); }
      else { log(G, `🎲 Dérobage raté (${r}).`); diceFail(G, 7); }
      return null;
    }
    return "Dé inconnu.";
  }

  /* Vue filtrée pour un siège (cache les mains adverses et les stands face cachée) */
  function viewFor(G, seat) {
    const v = JSON.parse(JSON.stringify(G));
    v.you = seat;
    v.players.forEach((p, i) => {
      p.handCount = p.hand.length;
      p.deckCount = p.deck.length;
      delete p.deck;
      if (i !== seat) {
        p.hand = [];
        p.field = p.field.map((s) => s.asleep
          ? { uid: s.uid, asleep: true, faceDown: true, color: "#3a2a5a", front: s.front }
          : s);
      }
    });
    return v;
  }

  return {
    ARENA_STANDS, A_POOL, A_SPECIALS, A_COLORS, A_AVATARS, A_HAND,
    createGame, applyAction, startTurn, endTurn, viewFor, isEnemy, teamKills,
  };
});
