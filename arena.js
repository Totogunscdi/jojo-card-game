/* ============================================================
   JoJo's Bizarre Adventure — STAND BATTLE (règles complètes)
   MOTEUR DE BASE — d'après les règles de conception du joueur.
   - 2 à 8 joueurs (hot-seat) ou variante 2 vs 2
   - 2 actions / tour : Poser, Attaquer, Soigner, Renvoyer, Retirer
   - Stats : Dégâts / Soins / PV / Charges de soin / Bouclier
   - Pose face cachée + attente d'un tour avant d'agir
   - Pas d'attaque au 1er tour ; pas 2x la même action / même stand
   - Toujours 4 cartes en main ; victoire = tuer X stands (3 ou 5)
   (Spécials, dés et gamble : étapes suivantes.)
   ============================================================ */

const A_HAND = 4;
const A_SHIELD_MAX = 10;

/* Pool de stands : dmg / heal / hp / charges (nombre de soins possibles) */
const ARENA_STANDS = [
  { id: "sp",  name: "Star Platinum",   icon: "⭐", color: "#2c3e50", dmg: 8, heal: 2, hp: 20, charges: 3 },
  { id: "tw",  name: "The World",       icon: "🌍", color: "#f1c40f", dmg: 8, heal: 2, hp: 20, charges: 3 },
  { id: "cd",  name: "Crazy Diamond",   icon: "💎", color: "#3498db", dmg: 5, heal: 5, hp: 22, charges: 4 },
  { id: "ge",  name: "Gold Experience", icon: "🐞", color: "#f39c12", dmg: 6, heal: 3, hp: 20, charges: 3 },
  { id: "sc",  name: "Silver Chariot",  icon: "⚔️", color: "#bdc3c7", dmg: 7, heal: 1, hp: 16, charges: 2 },
  { id: "hg",  name: "Hierophant Green",icon: "💚", color: "#2ecc71", dmg: 5, heal: 2, hp: 18, charges: 3 },
  { id: "kq",  name: "Killer Queen",    icon: "🐞", color: "#e91e8c", dmg: 7, heal: 2, hp: 18, charges: 2 },
  { id: "kc",  name: "King Crimson",    icon: "🩸", color: "#c0392b", dmg: 8, heal: 1, hp: 19, charges: 2 },
  { id: "mr",  name: "Magician's Red",  icon: "🔥", color: "#e74c3c", dmg: 6, heal: 2, hp: 18, charges: 3 },
  { id: "sf",  name: "Sticky Fingers",  icon: "🤐", color: "#34495e", dmg: 6, heal: 2, hp: 19, charges: 3 },
  { id: "th",  name: "The Hand",        icon: "✋", color: "#9b59b6", dmg: 7, heal: 1, hp: 17, charges: 2 },
  { id: "stf", name: "Stone Free",      icon: "🧵", color: "#1abc9c", dmg: 6, heal: 3, hp: 19, charges: 3 },
  { id: "hp",  name: "Hermit Purple",   icon: "🔮", color: "#8e44ad", dmg: 4, heal: 4, hp: 18, charges: 4, support: true },
  { id: "pr",  name: "Purple Haze",     icon: "🦠", color: "#6c5ce7", dmg: 9, heal: 1, hp: 15, charges: 1 },
  { id: "d4c", name: "D4C Love Train",  icon: "🚂", color: "#e84393", dmg: 6, heal: 1, hp: 18, charges: 2 },
  { id: "mih", name: "Made in Heaven",  icon: "🕊️", color: "#dfe6e9", dmg: 7, heal: 1, hp: 17, charges: 2 },
  { id: "ws",  name: "White Snake",     icon: "🐍", color: "#636e72", dmg: 5, heal: 2, hp: 18, charges: 3 },
];
const A_POOL = {};
ARENA_STANDS.forEach((s) => (A_POOL[s.id] = s));

/* Capacités spéciales (1 fois par partie). target : none | ally | enemy */
const A_SPECIALS = {
  sp:  { name: "ZA WARUDO !",        desc: "+1 action ce tour.",                                 target: "none" },
  tw:  { name: "ZA WARUDO !",        desc: "+1 action ce tour.",                                 target: "none" },
  cd:  { name: "Crazy Diamond",      desc: "Soigne tous tes stands à fond + 10 bouclier à un allié.", target: "ally" },
  kq:  { name: "Killer Queen — Bombe",desc: "Pose une bombe : +10 dégâts quand KQ attaque ce stand, puis KQ regagne 10.", target: "enemy" },
  sf:  { name: "Sticky Fingers",     desc: "Interdit d'ATTAQUER au prochain joueur.",            target: "none" },
  kc:  { name: "King Crimson",       desc: "Esquive la prochaine attaque subie + KC gagne +3 dégâts.", target: "none" },
  ge:  { name: "Gold Experience Requiem", desc: "Le prochain joueur n'aura qu'1 action.",        target: "none" },
  pr:  { name: "Purple Haze — Virus",desc: "Saignement 3/tour sur un stand adverse jusqu'à sa mort.", target: "enemy" },
  th:  { name: "The Hand",           desc: "Vole un stand adverse.",                             target: "enemy" },
  ws:  { name: "White Snake",        desc: "Vole un stand adverse.",                             target: "enemy" },
  hp:  { name: "Hermit Purple",      desc: "Soigne tous tes stands de leur valeur de soin.",     target: "none" },
  d4c: { name: "D4C — Love Train",   desc: "Renvoie la prochaine attaque subie à l'attaquant.",  target: "none" },
  mih: { name: "Made in Heaven",     desc: "Réveille tous tes stands + 1 action.",               target: "none" },
};

const A_COLORS = ["#f4c430", "#e91e8c", "#3498db", "#2ecc71", "#e67e22", "#9b59b6", "#1abc9c", "#e74c3c"];
const A_AVATARS = ["⭐", "🌹", "💙", "💚", "🧡", "💜", "🩵", "❤️"];

let arena = null;
let aBusy = false;
let aSel = null;   // uid du stand sélectionné (du joueur actif)
let aMode = null;  // null | 'attack'

/* ---------------- Configuration ---------------- */
function arenaSetupShow() {
  arenaBuildSetup();
  show("arena-setup");
}

let aCfg = { count: 2, teams: false, killTarget: 3 };

function arenaBuildSetup() {
  // joueurs 2..8
  const pc = $("setup-players");
  pc.innerHTML = "";
  for (let n = 2; n <= 8; n++) {
    const b = document.createElement("button");
    b.className = "seg-btn" + (aCfg.count === n ? " on" : "");
    b.textContent = n;
    b.onclick = () => { aCfg.count = n; if (n !== 4) aCfg.teams = false; arenaBuildSetup(); };
    pc.appendChild(b);
  }
  // mode
  const mc = $("setup-mode");
  mc.innerHTML = "";
  const modes = [{ k: false, l: "Chacun pour soi" }];
  if (aCfg.count === 4) modes.push({ k: true, l: "2 vs 2" });
  modes.forEach((m) => {
    const b = document.createElement("button");
    b.className = "seg-btn" + (aCfg.teams === m.k ? " on" : "");
    b.textContent = m.l;
    b.onclick = () => { aCfg.teams = m.k; arenaBuildSetup(); };
    mc.appendChild(b);
  });
  // durée
  const lc = $("setup-len");
  lc.innerHTML = "";
  [{ v: 3, l: "Rapide (3 stands)" }, { v: 5, l: "Longue (5 stands)" }].forEach((o) => {
    const b = document.createElement("button");
    b.className = "seg-btn" + (aCfg.killTarget === o.v ? " on" : "");
    b.textContent = o.l;
    b.onclick = () => { aCfg.killTarget = o.v; arenaBuildSetup(); };
    lc.appendChild(b);
  });
}

/* ---------------- Démarrage ---------------- */
function arenaStart() {
  const cfg = aCfg;
  const players = [];
  for (let i = 0; i < cfg.count; i++) {
    players.push({
      id: i,
      name: cfg.teams ? `JOUEUR ${i + 1} (Éq. ${i % 2 === 0 ? "A" : "B"})` : `JOUEUR ${i + 1}`,
      color: A_COLORS[i],
      avatar: A_AVATARS[i],
      team: cfg.teams ? i % 2 : i,   // en 2v2 : équipes 0/1 alternées
      kills: 0,
      deck: arenaDeck(),
      hand: [],
      field: [],
      turnsTaken: 0,
      rerolled: false,
      dodges: 0,                          // esquives en réserve (King Crimson)
      forbidAttack: false,                // interdiction d'attaquer ce tour (Sticky Fingers)
      fx: { forbidAttack: false, actionCap: 0 }, // effets en attente pour le prochain tour
    });
  }
  arena = {
    players,
    teams: cfg.teams,
    killTarget: cfg.killTarget,
    current: 0,
    actionsLeft: 2,
    over: false,
  };
  // mains de départ
  players.forEach((p) => { while (p.hand.length < A_HAND && p.deck.length) p.hand.push(p.deck.pop()); });

  $("arena-log").innerHTML = "";
  arenaLog(`⚔ <b>Bataille de Stands</b> — ${players.length} joueurs${cfg.teams ? " (2 vs 2)" : ""}. But : tuer ${cfg.killTarget} stands.`);
  $("arena-pass").classList.add("hidden");
  show("arena-screen");
  arenaStartTurn();
}

function arenaDeck() {
  const ids = ARENA_STANDS.map((s) => s.id);
  // deck de 14 cartes, mélangé
  const d = [];
  for (let i = 0; i < 14; i++) d.push(ids[Math.floor(Math.random() * ids.length)]);
  return d;
}

function makeAStand(cardId) {
  const c = A_POOL[cardId];
  return {
    uid: "a" + Math.floor(Math.random() * 1e9).toString(36),
    cardId, name: c.name, icon: c.icon, color: c.color,
    dmg: c.dmg, heal: c.heal,
    hp: c.hp, maxHp: c.hp, shield: 0,
    charges: c.charges, maxCharges: c.charges,
    support: !!c.support,
    asleep: true,        // posé : doit attendre un tour (et face cachée)
    did: {},             // actions déjà faites ce tour (pas 2x la même)
    specialUsed: false,  // capacité spéciale (1x/partie)
    front: false,        // "stand en avant" : provoque + subit x2
    bomb: null,          // { by } bombe de Killer Queen
    bleed: 0,            // saignement (Purple Haze)
    bleedBy: -1,         // qui a appliqué le saignement (crédit du kill)
    reflect: false,      // D4C : renvoie la prochaine attaque
    assistTurns: 0,      // bonus Assist restant (tours)
    assistDmg: 0, assistHeal: 0,
  };
}

/* ---------------- Déroulé des tours ---------------- */
function arenaStartTurn() {
  const p = arena.players[arena.current];
  aSel = null; aMode = null;
  arena.diceUsed = false;

  // saignement (Purple Haze) sur mes stands
  for (const s of [...p.field]) {
    if (s.bleed > 0) {
      s.hp -= s.bleed;
      arenaLog(`🦠 Saignement : ${s.name} subit ${s.bleed} dégâts.`);
      if (s.hp <= 0) { arenaKill(p.id, s.uid, s.bleedBy >= 0 ? s.bleedBy : p.id); }
    }
  }
  if (arena.over) return;

  // effets en attente (Sticky Fingers / GER)
  arena.actionsLeft = p.fx.actionCap > 0 ? p.fx.actionCap : 2;
  p.forbidAttack = p.fx.forbidAttack;
  p.fx = { forbidAttack: false, actionCap: 0 };

  // mes esquives et reflets expirent au début de mon tour
  p.dodges = 0;
  p.field.forEach((s) => { s.reflect = false; });

  // réveil des stands + reset des actions + décompte Assist
  p.field.forEach((s) => {
    s.asleep = false; s.did = {};
    if (s.assistTurns > 0) {
      s.assistTurns--;
      if (s.assistTurns === 0) { s.dmg -= s.assistDmg; s.heal -= s.assistHeal; s.assistDmg = 0; s.assistHeal = 0; }
    }
  });

  // toujours 4 cartes
  while (p.hand.length < A_HAND && p.deck.length) p.hand.push(p.deck.pop());

  aBusy = false;
  arenaLog(`— <b>Tour de ${p.name}</b> —`);
  let h = `${p.name} : ${arena.actionsLeft} action(s).`;
  if (p.turnsTaken === 0) h += " (pas d'attaque au 1er tour)";
  if (p.forbidAttack) h += " ⛔ Attaque interdite ce tour (Sticky Fingers).";
  arenaHint(h);
  arenaRender();
}

function arenaEndTurn() {
  if (aBusy || arena.over) return;
  const p = arena.players[arena.current];
  p.turnsTaken++;
  // refaire 4 cartes
  while (p.hand.length < A_HAND && p.deck.length) p.hand.push(p.deck.pop());
  aSel = null; aMode = null;
  // joueur suivant
  arena.current = (arena.current + 1) % arena.players.length;
  aBusy = true;
  $("arena-pass-name").textContent = arena.players[arena.current].name;
  $("arena-pass").classList.remove("hidden");
}

function arenaPassReady() {
  $("arena-pass").classList.add("hidden");
  arenaStartTurn();
}

/* ---------------- Actions ---------------- */
function arenaSpend() {
  arena.actionsLeft--;
  if (arena.actionsLeft <= 0) {
    arenaRender();
    setTimeout(() => { if (!arena.over) arenaEndTurn(); }, 400);
  } else {
    arenaRender();
  }
}

function curPlayer() { return arena.players[arena.current]; }

/* Poser un stand (1 action) */
function arenaPlace(handIndex) {
  if (aBusy || arena.over || arena.actionsLeft <= 0) return;
  const p = curPlayer();
  const cardId = p.hand[handIndex];
  if (!cardId) return;
  p.hand.splice(handIndex, 1);
  const st = makeAStand(cardId);
  p.field.push(st);
  arenaLog(`🃏 ${p.name} pose un stand (face cachée).`);
  aSel = null; aMode = null;
  arenaSpend();
}

/* Sélection d'un stand allié → barre d'actions */
function arenaSelect(uid) {
  if (aBusy || arena.over) return;
  if (aMode === "attack") { return; } // en ciblage : ignorer le clic allié
  aSel = aSel === uid ? null : uid;
  aMode = null;
  arenaRender();
}

function findStand(player, uid) { return player.field.find((s) => s.uid === uid); }

/* Lancer le ciblage d'attaque */
function arenaBeginAttack() {
  const p = curPlayer();
  const s = findStand(p, aSel);
  if (!s) return;
  if (p.forbidAttack) { arenaHint("⛔ Attaque interdite ce tour (Sticky Fingers)."); return; }
  if (p.turnsTaken === 0) { arenaHint("Pas d'attaque au 1er tour."); return; }
  if (s.asleep) { arenaHint("Ce stand doit attendre un tour."); return; }
  if (s.did.attack) { arenaHint("Ce stand a déjà attaqué ce tour."); return; }
  if (arena.actionsLeft <= 0) { arenaHint("Plus d'action."); return; }
  aMode = "attack";
  arenaHint(`${s.name} attaque : choisis un stand adverse.`);
  arenaRender();
}

/* Cible cliquée */
function arenaAttackTarget(ownerId, uid) {
  const attacker = findStand(curPlayer(), aSel);
  const owner = arena.players[ownerId];
  const target = findStand(owner, uid);
  if (!attacker || !target) return;
  if (!arenaIsEnemy(ownerId)) { arenaHint("Tu ne peux pas attaquer un allié."); return; }

  // provocation : si l'adversaire a un stand "en avant", il faut le viser
  const front = owner.field.find((s) => s.front);
  if (front && !target.front) { arenaHint(`Tu dois d'abord attaquer ${front.name} (en avant).`); return; }

  target.asleep = false; // révélé
  attacker.did.attack = true;
  aMode = null;

  // esquive (King Crimson)
  if (owner.dodges > 0) {
    owner.dodges--;
    arenaLog(`💨 ${owner.name} ESQUIVE l'attaque de ${attacker.name} !`);
    arenaSpend(); return;
  }
  // reflet (D4C Love Train)
  if (target.reflect) {
    target.reflect = false;
    arenaLog(`🚂 Love Train ! L'attaque est renvoyée sur ${attacker.name}.`);
    arenaDealDamage(arena.current, attacker, attacker.dmg, ownerId);
    arenaSpend(); return;
  }

  let dmg = attacker.dmg;
  if (target.front) dmg *= 2; // stand en avant : subit le double
  arenaDealDamage(ownerId, target, dmg, arena.current);
  arenaLog(`⚔️ ${attacker.name} inflige ${dmg} à ${target.name}${target.front ? " (x2 en avant)" : ""}.`);

  // bombe de Killer Queen : explose quand KQ attaque le stand piégé
  if (attacker.cardId === "kq" && target.bomb && arena.players[ownerId].field.includes(target)) {
    arenaLog(`💥 La bombe explose : +10 dégâts sur ${target.name} !`);
    arenaDealDamage(ownerId, target, 10, arena.current);
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + 10);
    arenaLog(`🩹 Killer Queen regagne 10 PV.`);
    target.bomb = null;
  }
  arenaSpend();
}

/* Inflige des dégâts à un stand (bouclier puis PV), gère la mort. */
function arenaDealDamage(ownerId, target, dmg, killerIdx) {
  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, dmg);
    target.shield -= absorbed; dmg -= absorbed;
  }
  target.hp -= dmg;
  if (target.hp <= 0) arenaKill(ownerId, target.uid, killerIdx);
}

function arenaKill(ownerId, uid, killerIdx) {
  const owner = arena.players[ownerId];
  const idx = owner.field.findIndex((s) => s.uid === uid);
  if (idx === -1) return;
  const dead = owner.field[idx];
  owner.field.splice(idx, 1);
  const killer = arena.players[killerIdx];
  killer.kills++;
  arenaLog(`☠️ <b>${dead.name}</b> de ${owner.name} est détruit ! (+1 pour ${killer.name})`);
  arenaCheckWin();
}

/* Soigner un stand allié (1 action, 1 charge) */
function arenaHeal() {
  const p = curPlayer();
  const s = findStand(p, aSel);
  if (!s) return;
  if (s.asleep) { arenaHint("Ce stand doit attendre un tour."); return; }
  if (s.did.heal) { arenaHint("Ce stand a déjà soigné ce tour."); return; }
  if (s.charges <= 0) { arenaHint("Plus de charge de soin."); return; }
  if (arena.actionsLeft <= 0) return;
  s.charges--;
  let h = s.heal;
  const missing = s.maxHp - s.hp;
  if (missing >= h) { s.hp += h; }
  else {
    s.hp = s.maxHp;
    const surplus = h - missing;
    s.shield = Math.min(A_SHIELD_MAX, s.shield + surplus); // surplus -> bouclier (max 10)
  }
  s.did.heal = true;
  arenaLog(`🩹 ${p.name} soigne ${s.name} (+${s.heal}).`);
  arenaSpend();
}

/* Renvoyer un stand en main (si PV > moitié) (1 action) */
function arenaReturn() {
  const p = curPlayer();
  const s = findStand(p, aSel);
  if (!s) return;
  if (s.hp <= s.maxHp / 2) { arenaHint("Renvoi possible seulement si PV > moitié."); return; }
  if (p.field.length <= 1) { arenaHint("Tu dois toujours avoir un stand sur le terrain."); return; }
  if (arena.actionsLeft <= 0) return;
  const idx = p.field.findIndex((x) => x.uid === s.uid);
  p.field.splice(idx, 1);
  p.hand.push(s.cardId);
  arenaLog(`↩️ ${p.name} renvoie ${s.name} dans sa main.`);
  aSel = null;
  arenaSpend();
}

/* Retirer/réinitialiser un stand (reset dégâts, charges, bouclier) (1 action) */
function arenaReset() {
  const p = curPlayer();
  const s = findStand(p, aSel);
  if (!s) return;
  if (s.did.reset) { arenaHint("Déjà réinitialisé ce tour."); return; }
  if (arena.actionsLeft <= 0) return;
  s.hp = s.maxHp; s.shield = 0; s.charges = s.maxCharges; s.did.reset = true;
  arenaLog(`🔄 ${p.name} réinitialise ${s.name}.`);
  arenaSpend();
}

/* Mettre un stand "en avant" (provoque + subit x2) — 1 action */
function arenaFront() {
  const p = curPlayer();
  const s = findStand(p, aSel);
  if (!s) return;
  if (arena.actionsLeft <= 0) return;
  if (s.front) { s.front = false; arenaLog(`↓ ${s.name} recule.`); }
  else { p.field.forEach((x) => (x.front = false)); s.front = true; arenaLog(`⬆️ ${s.name} passe en avant (provoque, subit x2).`); }
  arenaSpend();
}

/* ---------- Spéciaux ---------- */
function arenaBeginSpecial() {
  const p = curPlayer();
  const s = findStand(p, aSel);
  if (!s) return;
  const sp = A_SPECIALS[s.cardId];
  if (!sp) { arenaHint("Ce stand n'a pas de spécial."); return; }
  if (s.specialUsed) { arenaHint("Spécial déjà utilisé (1×/partie)."); return; }
  if (s.asleep) { arenaHint("Ce stand doit attendre un tour."); return; }
  if (arena.actionsLeft <= 0) { arenaHint("Plus d'action."); return; }
  if (sp.target === "none") {
    arenaApplySpecial(s, null);
    s.did.special = true; s.specialUsed = true;
    arenaSpend();
    return;
  }
  aMode = sp.target === "enemy" ? "special-enemy" : "special-ally";
  arenaHint(`${sp.name} : choisis une cible ${sp.target === "enemy" ? "adverse" : "alliée"}.`);
  arenaRender();
}

function arenaSpecialTarget(ownerId, uid) {
  const p = curPlayer();
  const s = findStand(p, aSel);
  if (!s) return;
  if (aMode === "special-enemy" && !arenaIsEnemy(ownerId)) { arenaHint("Cible adverse requise."); return; }
  if (aMode === "special-ally" && ownerId !== arena.current) { arenaHint("Choisis un de TES stands."); return; }
  arenaApplySpecial(s, { ownerId, uid });
  s.did.special = true; s.specialUsed = true; aMode = null;
  arenaSpend();
}

function arenaApplySpecial(s, tref) {
  const p = curPlayer();
  const tgt = tref ? findStand(arena.players[tref.ownerId], tref.uid) : null;
  switch (s.cardId) {
    case "sp": case "tw":
      arena.actionsLeft += 1; arenaLog(`⏱️ <b>ZA WARUDO !</b> ${p.name} gagne une action.`); break;
    case "mih":
      p.field.forEach((x) => (x.asleep = false)); arena.actionsLeft += 1;
      arenaLog(`🕊️ Made in Heaven : stands réveillés, +1 action.`); break;
    case "cd":
      p.field.forEach((x) => (x.hp = x.maxHp));
      if (tgt) tgt.shield = Math.min(A_SHIELD_MAX, tgt.shield + 10);
      arenaLog(`💎 Crazy Diamond soigne l'équipe${tgt ? ` (+10 bouclier à ${tgt.name})` : ""}.`); break;
    case "hp":
      p.field.forEach((x) => { const m = x.maxHp - x.hp; if (m >= x.heal) x.hp += x.heal; else { x.hp = x.maxHp; x.shield = Math.min(A_SHIELD_MAX, x.shield + (x.heal - m)); } });
      arenaLog(`🔮 Hermit Purple soigne tous tes stands.`); break;
    case "stf":
      if (tgt) { tgt.dmg += 3; tgt.heal += 2; tgt.assistDmg += 3; tgt.assistHeal += 2; tgt.assistTurns = 2; arenaLog(`✨ Assist : ${tgt.name} +3 dégâts/+2 soin (2 tours).`); } break;
    case "kq":
      if (tgt) { tgt.bomb = { by: p.id }; arenaLog(`🐞 Bombe posée sur ${tgt.name}.`); } break;
    case "pr":
      if (tgt) { tgt.bleed = 3; tgt.bleedBy = p.id; arenaLog(`🦠 ${tgt.name} est infecté (saignement 3/tour).`); } break;
    case "th": case "ws":
      if (tgt) arenaSteal(tref.ownerId, tref.uid); break;
    case "kc":
      p.dodges += 1; s.dmg += 3; arenaLog(`🩸 King Crimson : esquive prête + ${s.name} +3 dégâts.`); break;
    case "d4c":
      s.reflect = true; arenaLog(`🚂 D4C arme Love Train (renvoi de la prochaine attaque subie).`); break;
    case "sf": {
      const nx = arena.players[(arena.current + 1) % arena.players.length];
      nx.fx.forbidAttack = true; arenaLog(`🤐 Sticky Fingers : ${nx.name} ne pourra pas attaquer.`); break;
    }
    case "ge": {
      const nx = arena.players[(arena.current + 1) % arena.players.length];
      nx.fx.actionCap = 1; arenaLog(`🐞 GER : ${nx.name} n'aura qu'1 action.`); break;
    }
  }
}

function arenaSteal(ownerId, uid) {
  const from = arena.players[ownerId];
  const i = from.field.findIndex((x) => x.uid === uid);
  if (i < 0) return;
  const st = from.field[i];
  from.field.splice(i, 1);
  st.asleep = true; st.front = false; st.did = {}; st.bomb = null; st.bleed = 0;
  curPlayer().field.push(st);
  arenaLog(`🪝 ${curPlayer().name} vole <b>${st.name}</b> à ${from.name} !`);
}

/* ---------- Dés (1×/tour, ce n'est pas une action) ---------- */
function arenaRollD20() { return 1 + Math.floor(Math.random() * 20); }

function arenaDice(kind) {
  if (arena.over || aBusy) return;
  if (arena.diceUsed) { arenaHint("Un seul dé par tour."); return; }
  const p = curPlayer();
  const s = aSel ? findStand(p, aSel) : null;

  if (kind === "boost") {
    if (!s) { arenaHint("Sélectionne un de tes stands à booster."); return; }
    const r = 1 + Math.floor(Math.random() * 6);
    const inc = Math.floor(r / 2);
    s.dmg += inc; arena.diceUsed = true;
    arenaLog(`🎲 Boost : dé ${r} → +${inc} dégâts à ${s.name}.`);
    arenaRender(); return;
  }
  if (kind === "fuite") {
    if (!s) { arenaHint("Sélectionne le stand à faire fuir."); return; }
    arena.diceUsed = true;
    const r = arenaRollD20();
    if (r >= 9) {
      const idx = p.field.findIndex((x) => x.uid === s.uid);
      p.field.splice(idx, 1); p.hand.push(s.cardId);
      arenaLog(`🎲 Fuite réussie (${r}) : ${s.name} se replie dans la main.`); aSel = null;
    } else { arenaLog(`🎲 Fuite ratée (${r}).`); arenaDiceFail(2); }
    arenaRender(); return;
  }
  if (kind === "regame") {
    if (!s) { arenaHint("Sélectionne le stand à relancer."); return; }
    arena.diceUsed = true;
    const r = arenaRollD20();
    if (r >= 12) { s.did = {}; arenaLog(`🎲 Regame réussi (${r}) : ${s.name} peut ré-agir ce tour.`); }
    else { arenaLog(`🎲 Regame raté (${r}).`); arenaDiceFail(3); }
    arenaRender(); return;
  }
  if (kind === "derobage") {
    aMode = "dice-steal";
    arenaHint("Dérobage : choisis le stand adverse à voler (jet 15+).");
    arenaRender(); return;
  }
}

function arenaDiceStealTarget(ownerId, uid) {
  if (!arenaIsEnemy(ownerId)) { arenaHint("Cible adverse requise."); return; }
  arena.diceUsed = true; aMode = null;
  const r = arenaRollD20();
  if (r >= 15) { arenaSteal(ownerId, uid); arenaLog(`🎲 Dérobage réussi (${r}) !`); }
  else { arenaLog(`🎲 Dérobage raté (${r}).`); arenaDiceFail(7); }
  arenaRender();
}

/* Échec de dé : le stand le plus faible perd des PV (mort non créditée) */
function arenaDiceFail(loss) {
  const p = curPlayer();
  let low = null;
  p.field.forEach((s) => { if (!low || s.hp < low.hp) low = s; });
  if (!low) return;
  low.hp -= loss;
  arenaLog(`🎲 Échec : ${low.name} perd ${loss} PV.`);
  if (low.hp <= 0) {
    const i = p.field.findIndex((x) => x.uid === low.uid);
    if (i >= 0) { p.field.splice(i, 1); arenaLog(`☠️ ${low.name} succombe (aucun point attribué).`); }
  }
}

/* Reroll de la main au tout premier tour */
function arenaReroll() {
  const p = curPlayer();
  if (p.turnsTaken !== 0 || p.rerolled) return;
  p.rerolled = true;
  p.deck.push(...p.hand); p.hand = [];
  // re-mélange léger
  for (let i = p.deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [p.deck[i], p.deck[j]] = [p.deck[j], p.deck[i]];
  }
  while (p.hand.length < A_HAND && p.deck.length) p.hand.push(p.deck.pop());
  arenaLog(`🎴 ${p.name} repioche sa main (1er tour).`);
  arenaRender();
}

/* ---------------- Équipes / victoire ---------------- */
function arenaIsEnemy(ownerId) {
  if (ownerId === arena.current) return false;
  if (!arena.teams) return true;
  return arena.players[ownerId].team !== curPlayer().team;
}

function arenaTeamKills(team) {
  return arena.players.filter((p) => p.team === team).reduce((a, p) => a + p.kills, 0);
}

function arenaCheckWin() {
  if (arena.over) return;
  if (arena.teams) {
    for (const t of [0, 1]) {
      if (arenaTeamKills(t) >= arena.killTarget) { arenaEnd(`Équipe ${t === 0 ? "A" : "B"}`); return; }
    }
  } else {
    for (const p of arena.players) {
      if (p.kills >= arena.killTarget) { arenaEnd(p.name); return; }
    }
  }
}

function arenaEnd(winnerLabel) {
  arena.over = true; aBusy = true;
  $("arena-pass").classList.add("hidden");
  $("end-title").textContent = "VICTOIRE !";
  $("end-title").className = "win";
  $("end-text").innerHTML = `🏆 <b>${winnerLabel}</b> atteint ${arena.killTarget} stands tués et remporte la bataille !`;
  show("end-screen");
}

/* ---------------- Rendu ---------------- */
function arenaLog(msg) {
  const el = $("arena-log"); if (!el) return;
  const d = document.createElement("div"); d.className = "log-line"; d.innerHTML = msg;
  el.appendChild(d); el.scrollTop = el.scrollHeight;
  while (el.children.length > 40) el.removeChild(el.firstChild);
}
function arenaHint(m) { const e = $("arena-hint"); if (e) e.textContent = m || ""; }

function arenaRender() {
  if (!arena) return;
  const p = curPlayer();

  // tableau des scores
  const roster = $("arena-roster"); roster.innerHTML = "";
  arena.players.forEach((pl, i) => {
    const d = document.createElement("div");
    d.className = "roster-chip" + (i === arena.current ? " active" : "");
    d.style.setProperty("--c", pl.color);
    const k = arena.teams ? arenaTeamKills(pl.team) : pl.kills;
    d.innerHTML = `<span class="r-av">${pl.avatar}</span><span class="r-name">${pl.name}</span>
      <span class="r-kills">☠️ ${k}/${arena.killTarget}</span><span class="r-info">🃏${pl.hand.length} ▢${pl.field.length}</span>`;
    roster.appendChild(d);
  });

  // champ adverse (tous les autres joueurs)
  const opp = $("arena-opponents"); opp.innerHTML = "";
  arena.players.forEach((pl, i) => {
    if (i === arena.current) return;
    const zone = document.createElement("div");
    zone.className = "opp-zone" + (arenaIsEnemy(i) ? "" : " ally");
    zone.style.setProperty("--c", pl.color);
    const lab = document.createElement("div");
    lab.className = "opp-label";
    lab.textContent = `${pl.avatar} ${pl.name}` + (arenaIsEnemy(i) ? "" : " (allié)");
    zone.appendChild(lab);
    const row = document.createElement("div"); row.className = "opp-row";
    if (pl.field.length === 0) row.innerHTML = `<span class="empty-note">aucun stand</span>`;
    pl.field.forEach((s) => row.appendChild(arenaCard(s, i, true)));
    zone.appendChild(row);
    opp.appendChild(zone);
  });

  // mon champ
  const self = $("arena-self"); self.innerHTML = "";
  if (p.field.length === 0) self.innerHTML = `<span class="empty-note">Pose un stand !</span>`;
  p.field.forEach((s) => self.appendChild(arenaCard(s, arena.current, false)));

  // ma main
  arenaRenderHand();

  // barre d'actions du stand sélectionné
  arenaRenderActionBar();

  // bandeau
  $("arena-active-name").textContent = p.name;
  $("arena-actions").textContent = arena.actionsLeft;
}

function arenaCard(s, ownerId, isOpp) {
  const el = document.createElement("div");
  const faceDown = isOpp && s.asleep;
  el.className = "a-stand" + (isOpp ? " mini" : "") + (faceDown ? " facedown" : "");
  el.style.setProperty("--c", s.color);

  if (faceDown) {
    el.innerHTML = `<div class="a-back">🩸</div>`;
  } else {
    const shield = s.shield > 0 ? `<span class="a-shield">🛡️${s.shield}</span>` : "";
    let badges = "";
    if (s.front) badges += "⬆️";
    if (s.bomb) badges += "💣";
    if (s.bleed > 0) badges += "🦠";
    if (s.reflect) badges += "🚂";
    if (s.assistTurns > 0) badges += "✨";
    if (A_SPECIALS[s.cardId] && !s.specialUsed && !isOpp) badges += "🌟";
    el.innerHTML = `
      <div class="a-top"><span class="a-icon">${s.icon}</span><span class="a-badges">${s.asleep ? "💤" : ""}${badges}</span>${shield}</div>
      <div class="a-name">${s.name}</div>
      <div class="a-stats">
        <span class="a-dmg">⚔${s.dmg}</span>
        <span class="a-heal">✚${s.heal}·${s.charges}</span>
        <span class="a-hp ${s.hp < s.maxHp ? "hurt" : ""}">❤${s.hp}</span>
      </div>`;
  }

  if (aBusy || arena.over) return el;

  const targetingEnemy = aMode === "attack" || aMode === "special-enemy" || aMode === "dice-steal";
  if (isOpp) {
    if (targetingEnemy && arenaIsEnemy(ownerId)) {
      el.classList.add("targetable");
      el.onclick = () => {
        if (aMode === "attack") arenaAttackTarget(ownerId, s.uid);
        else if (aMode === "special-enemy") arenaSpecialTarget(ownerId, s.uid);
        else if (aMode === "dice-steal") arenaDiceStealTarget(ownerId, s.uid);
      };
    }
  } else {
    // mon stand
    if (s.uid === aSel) el.classList.add("selected");
    if (aMode === "special-ally") {
      el.classList.add("targetable");
      el.onclick = () => arenaSpecialTarget(ownerId, s.uid);
    } else if (!targetingEnemy) {
      el.onclick = () => arenaSelect(s.uid);
    }
  }
  return el;
}

function arenaRenderHand() {
  const hand = $("arena-hand"); hand.innerHTML = "";
  const p = curPlayer();
  const canPlace = !aBusy && !arena.over && arena.actionsLeft > 0 && aMode !== "attack";
  p.hand.forEach((id, idx) => {
    const c = A_POOL[id];
    const el = document.createElement("div");
    el.className = "a-handcard" + (canPlace ? "" : " disabled");
    el.style.setProperty("--c", c.color);
    el.innerHTML = `
      <div class="hc-icon">${c.icon}</div>
      <div class="hc-name">${c.name}</div>
      <div class="hc-stats"><span>⚔${c.dmg}</span><span>✚${c.heal}·${c.charges}</span><span>❤${c.hp}</span></div>`;
    if (canPlace) el.onclick = () => arenaPlace(idx);
    hand.appendChild(el);
  });
}

function arenaRenderActionBar() {
  const bar = $("arena-actionbar"); bar.innerHTML = "";
  const p = curPlayer();

  // bouton reroll au 1er tour
  if (p.turnsTaken === 0 && !p.rerolled && !aBusy && !arena.over) {
    const r = document.createElement("button");
    r.className = "a-act ghost"; r.textContent = "↻ Repiocher (1er tour)";
    r.onclick = arenaReroll; bar.appendChild(r);
  }

  if (aMode === "attack" || aMode === "special-enemy" || aMode === "special-ally" || aMode === "dice-steal") {
    const c = document.createElement("button");
    c.className = "a-act ghost"; c.textContent = "✕ Annuler le ciblage";
    c.onclick = () => { aMode = null; arenaHint(""); arenaRender(); };
    bar.appendChild(c);
    return;
  }

  const mk = (label, fn, cls) => {
    const b = document.createElement("button");
    b.className = "a-act " + (cls || "");
    b.textContent = label; b.onclick = fn; bar.appendChild(b);
  };

  const s = aSel ? findStand(p, aSel) : null;
  if (s) {
    const head = document.createElement("span");
    head.className = "ab-head"; head.textContent = `${s.icon} ${s.name} :`;
    bar.appendChild(head);
    mk("⚔ Attaquer", arenaBeginAttack, "gold");
    mk("✚ Soigner", arenaHeal, "green");
    const sp = A_SPECIALS[s.cardId];
    if (sp && !s.specialUsed) mk("✨ " + sp.name, arenaBeginSpecial, "magenta");
    mk(s.front ? "↓ Reculer" : "⬆ Avancer", arenaFront, "ghost");
    mk("↩ Renvoyer", arenaReturn, "ghost");
    mk("🔄 Réinit.", arenaReset, "ghost");
  } else {
    const tip = document.createElement("span");
    tip.className = "ab-head"; tip.textContent = "Clique un de tes stands ou pose une carte.";
    bar.appendChild(tip);
  }

  // rangée de dés (1×/tour, pas une action)
  const dice = document.createElement("div");
  dice.className = "dice-row";
  const dlabel = document.createElement("span");
  dlabel.className = "dice-label";
  dlabel.textContent = arena.diceUsed ? "🎲 dé utilisé" : "🎲 Dé :";
  dice.appendChild(dlabel);
  if (!arena.diceUsed && !aBusy && !arena.over) {
    const dmk = (label, kind, title) => {
      const b = document.createElement("button");
      b.className = "a-act dice"; b.textContent = label; b.title = title;
      b.onclick = () => arenaDice(kind); dice.appendChild(b);
    };
    dmk("Fuite 9+", "fuite", "Replie un stand sélectionné dans la main");
    dmk("Regame 12+", "regame", "Le stand sélectionné peut ré-agir ce tour");
    dmk("Dérobage 15+", "derobage", "Vole un stand adverse");
    dmk("Boost", "boost", "+ la moitié d'un dé 6 aux dégâts du stand sélectionné");
  }
  bar.appendChild(dice);
}
