/* ============================================================
   JoJo's Bizarre Adventure — STAND BATTLE
   Moteur de jeu + rendu + IA
   ============================================================ */

const LANES = 3;
const START_HP = 30;
const MAX_WILL = 10;
const HAND_START = 4;

const POOL = {};
CARD_POOL.forEach((c) => (POOL[c.id] = c));

let state = null;
let pending = null;        // { card, handIndex } — carte sélectionnée dans la main
let busy = false;          // verrouille les inputs pendant le tour CPU / animations / passation
let lastGame = "battle";   // 'battle' | 'gamble' — pour le bouton REJOUER

/* ---------------- Utilitaires ---------------- */

const $ = (id) => document.getElementById(id);

/* Côté adverse logique */
function opp(side) { return side === "player" ? "enemy" : "player"; }

/* Un côté est-il joué par un humain ?
   - solo : seul 'player' est humain (CPU = 'enemy')
   - duo  : les deux côtés sont humains (hot-seat) */
function isHuman(side) { return state.mode === "duo" || side === "player"; }
function isHumanTurn() { return isHuman(state.turn); }

/* Perspective d'affichage : le côté actif est toujours en bas en mode duo.
   En solo, le joueur humain reste en bas. */
function bottomSide() { return state.mode === "duo" ? state.turn : "player"; }
function topSide() { return opp(bottomSide()); }

function shuffle(arr) {
  // Fisher–Yates (sans Math.random interdit ? non, on est dans le navigateur, OK)
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function clone(card) {
  return JSON.parse(JSON.stringify(card));
}

function uid() {
  return "u" + Math.floor(Math.random() * 1e9).toString(36);
}

function makeStand(cardId) {
  const c = POOL[cardId];
  return {
    uid: uid(),
    cardId,
    name: c.name,
    stand: c.stand,
    icon: c.icon,
    color: c.color,
    atk: c.atk,
    hp: c.hp,
    maxHp: c.hp,
    keywords: [...(c.keywords || [])],
    canAttack: (c.keywords || []).includes("vitesse"),
    stun: 0,
  };
}

function log(msg) {
  const el = $("log");
  const line = document.createElement("div");
  line.className = "log-line";
  line.innerHTML = msg;
  el.appendChild(line);
  el.scrollTop = el.scrollHeight;
  while (el.children.length > 40) el.removeChild(el.firstChild);
}

function hint(msg) {
  $("hint").textContent = msg || "";
}

/* ---------------- Initialisation ---------------- */

function newGame(mode) {
  mode = mode || "solo";
  const mkPlayer = (name, avatar) => ({
    name,
    avatar,
    heroHp: START_HP,
    will: 0,
    maxWill: 0,
    deck: shuffle(buildDeck()),
    hand: [],
    lanes: Array(LANES).fill(null),
  });

  state = {
    mode,
    player: mode === "duo" ? mkPlayer("JOUEUR 1", "⭐") : mkPlayer("TOI (Jotaro)", "⭐"),
    enemy:  mode === "duo" ? mkPlayer("JOUEUR 2", "🌹") : mkPlayer("DIO (CPU)", "🩸"),
    turn: "player",
    turnCount: 0,
    over: false,
  };

  // mains de départ
  for (let i = 0; i < HAND_START; i++) {
    drawCard("player", true);
    drawCard("enemy", true);
  }

  $("pass-screen").classList.add("hidden");
  $("log").innerHTML = "";
  log("⚔ <b>La bataille de Stands commence !</b>");
  startTurn("player");
}

function drawCard(who, silent) {
  const p = state[who];
  if (p.deck.length === 0) {
    // épuisement : le héros perd 2 PV
    p.heroHp -= 2;
    if (!silent) log(`💀 ${p.name} n'a plus de cartes : -2 PV (épuisement).`);
    checkWin();
    return;
  }
  const id = p.deck.shift();
  p.hand.push(id);
}

/* ---------------- Déroulé des tours ---------------- */

function startTurn(who) {
  const p = state[who];
  state.turn = who;
  state.turnCount++;

  // Volonté
  if (p.maxWill < MAX_WILL) p.maxWill++;
  p.will = p.maxWill;

  // dégel / réveil des Stands
  p.lanes.forEach((s) => {
    if (!s) return;
    if (s.stun > 0) {
      s.stun--;
      s.canAttack = false;
    } else {
      s.canAttack = true;
    }
  });

  // pioche (sauf tout premier tour de la partie pour ne pas sur-avantager celui qui commence)
  if (state.turnCount !== 1) drawCard(who);

  render();

  const cpu = state.mode === "solo" && who === "enemy";
  if (cpu) {
    busy = true;
    hint("Tour de DIO…");
    log("— <b>Tour de DIO</b> —");
    setTimeout(enemyTurn, 700);
  } else {
    busy = false;
    hint(`Tour de ${p.name}. Pose des Stands, joue des actions, puis attaque !`);
    log(`— <b>Tour de ${p.name}</b> —`);
  }
}

function endTurn() {
  if (busy || state.over) return;
  clearPending();
  const next = opp(state.turn);
  if (state.mode === "duo") {
    // hot-seat : écran de passation pour cacher la main de l'autre joueur
    busy = true;
    $("pass-name").textContent = state[next].name;
    $("pass-screen").classList.remove("hidden");
  } else {
    startTurn("enemy");
  }
}

/* Le joueur suivant prend la main (mode duo) */
function passReady() {
  $("pass-screen").classList.add("hidden");
  startTurn(opp(state.turn));
}

/* ---------------- Jouer des cartes ---------------- */

function selectHandCard(index) {
  if (busy || !isHumanTurn()) return;
  const me = state[state.turn];
  const id = me.hand[index];
  const card = POOL[id];
  if (!card) return;

  if (card.cost > me.will) {
    hint(`Pas assez de Volonté pour ${card.name} (coût ${card.cost}).`);
    return;
  }

  // re-clic = désélection
  if (pending && pending.handIndex === index) {
    clearPending();
    return;
  }

  pending = { card, handIndex: index };

  if (card.type === "stand") {
    hint(`${card.name} : clique une LIGNE vide pour le poser.`);
  } else {
    // action : a-t-elle besoin d'une cible ?
    const eff = card.effect;
    if (needsTarget(eff)) {
      hint(`${card.name} : clique une cible valide.`);
    } else {
      hint(`${card.name} : clique à nouveau pour confirmer.`);
    }
  }
  render();
}

function needsTarget(eff) {
  if (!eff) return false;
  return (
    (eff.type === "damage" && eff.target !== "enemyHero") ||
    eff.type === "destroy" ||
    eff.type === "buff"
  );
}

function clearPending() {
  pending = null;
  render();
}

/* Pose d'un Stand dans une ligne du côté actif */
function placeStand(laneIndex) {
  if (!pending || pending.card.type !== "stand") return;
  const side = state.turn;
  const p = state[side];
  if (p.lanes[laneIndex]) {
    hint("Cette ligne est déjà occupée.");
    return;
  }
  const card = pending.card;
  p.will -= card.cost;
  p.hand.splice(pending.handIndex, 1);
  const stand = makeStand(card.id);
  p.lanes[laneIndex] = stand;
  log(`🃏 ${p.name} invoque <b>${card.name}</b> (${card.stand}).`);

  pending = null;

  // battlecry éventuel (auto-ciblé)
  if (card.battlecry) {
    const tref = needsTarget(card.battlecry) ? aiPickTargetFor(side, card.battlecry) : null;
    resolveEffect(side, card.battlecry, stand, () => {
      render();
      checkWin();
    }, tref);
  } else {
    render();
    checkWin();
  }
}

/* Joue une carte Action (avec cible déjà choisie si besoin) */
function playAction(targetRef) {
  const side = state.turn;
  const p = state[side];
  const card = pending.card;
  p.will -= card.cost;
  p.hand.splice(pending.handIndex, 1);
  log(`✦ ${p.name} joue <b>${card.name}</b>.`);
  pending = null;

  resolveEffect(side, card.effect, null, () => {
    render();
    checkWin();
  }, targetRef);
}

/* ---------------- Résolution des effets ----------------
   targetRef : { side:'player'|'enemy', laneIndex } pour un Stand,
               { side:'enemy', hero:true } pour le héros.
*/
function resolveEffect(who, eff, sourceStand, done, targetRef) {
  const me = state[who];
  const opp = state[who === "player" ? "enemy" : "player"];
  done = done || function () {};

  switch (eff.type) {
    case "damage": {
      if (eff.target === "enemyHero") {
        opp.heroHp -= eff.amount;
        log(`💥 ${eff.amount} dégâts au héros ennemi.`);
      } else if (targetRef) {
        if (targetRef.hero) {
          state[targetRef.side].heroHp -= eff.amount;
          log(`💥 ${eff.amount} dégâts au héros.`);
        } else {
          const s = state[targetRef.side].lanes[targetRef.laneIndex];
          if (s) {
            damageStand(targetRef.side, targetRef.laneIndex, eff.amount);
            log(`💥 ${eff.amount} dégâts sur ${s.name}.`);
          }
        }
      }
      break;
    }
    case "destroy": {
      if (targetRef && !targetRef.hero) {
        const s = state[targetRef.side].lanes[targetRef.laneIndex];
        if (s) {
          log(`☠️ <b>${s.name}</b> est renvoyé au néant !`);
          state[targetRef.side].lanes[targetRef.laneIndex] = null;
        }
      }
      break;
    }
    case "heal": {
      me.heroHp = Math.min(START_HP, me.heroHp + eff.amount);
      log(`🩹 ${me.name} regagne ${eff.amount} PV.`);
      break;
    }
    case "draw": {
      for (let i = 0; i < eff.amount; i++) drawCard(who);
      log(`📜 ${me.name} pioche ${eff.amount} carte(s).`);
      break;
    }
    case "buff": {
      if (targetRef && !targetRef.hero) {
        const s = state[targetRef.side].lanes[targetRef.laneIndex];
        if (s) {
          s.atk += eff.atk;
          s.hp += eff.hp;
          s.maxHp += eff.hp;
          log(`✨ ${s.name} gagne +${eff.atk}/+${eff.hp}.`);
        }
      }
      break;
    }
    case "aoe": {
      log(`🌊 Vague d'énergie sur les Stands ennemis !`);
      for (let i = 0; i < LANES; i++) {
        if (opp.lanes[i]) damageStand(opp === state.enemy ? "enemy" : "player", i, eff.amount);
      }
      break;
    }
    case "freeze": {
      log(`⏱️ <b>ZA WARUDO !</b> Le temps s'arrête — Stands ennemis gelés !`);
      opp.lanes.forEach((s) => {
        if (s) {
          s.stun = 1;
          s.canAttack = false;
        }
      });
      break;
    }
  }
  done();
}

function damageStand(side, laneIndex, amount) {
  const s = state[side].lanes[laneIndex];
  if (!s) return;
  s.hp -= amount;
  if (s.hp <= 0) {
    log(`☠️ <b>${s.name}</b> est détruit.`);
    state[side].lanes[laneIndex] = null;
  }
}

/* ---------------- Combat ---------------- */

function attackWithStand(laneIndex) {
  if (busy || !isHumanTurn()) return;
  const side = state.turn;
  const attacker = state[side].lanes[laneIndex];
  if (!attacker) return;
  if (!attacker.canAttack) {
    hint(`${attacker.name} ne peut pas encore attaquer.`);
    return;
  }
  performAttack(side, laneIndex);
  attacker.canAttack = false;

  // Barrage : seconde attaque automatique si le Stand survit
  if (attacker.keywords.includes("barrage") && state[side].lanes[laneIndex]) {
    performAttack(side, laneIndex);
  }
  render();
  checkWin();
}

function performAttack(side, laneIndex) {
  const oppSide = side === "player" ? "enemy" : "player";
  const attacker = state[side].lanes[laneIndex];
  if (!attacker) return;
  const defender = state[oppSide].lanes[laneIndex];

  if (defender) {
    log(`⚔️ ${attacker.name} (${attacker.atk}) attaque ${defender.name}.`);
    const aAtk = attacker.atk;
    const dAtk = defender.atk;
    const dHpBefore = defender.hp;
    // dégâts simultanés
    damageStand(oppSide, laneIndex, aAtk);
    // riposte si le défenseur était vivant
    if (state[side].lanes[laneIndex]) damageStand(side, laneIndex, dAtk);
    // perforation : excès vers le héros
    if (attacker.keywords.includes("perforation") && aAtk > dHpBefore) {
      const overflow = aAtk - dHpBefore;
      state[oppSide].heroHp -= overflow;
      log(`➡️ Perforation : ${overflow} dégâts au héros ennemi.`);
    }
  } else {
    state[oppSide].heroHp -= attacker.atk;
    log(`🗡️ ${attacker.name} frappe le héros ennemi (${attacker.atk}).`);
    flashHero(oppSide);
  }
}

/* ---------------- Victoire ---------------- */

function checkWin() {
  if (state.over) return;
  render();
  if (state.enemy.heroHp <= 0 && state.player.heroHp <= 0) {
    endGame(state.player.heroHp >= state.enemy.heroHp ? "player" : "enemy");
  } else if (state.enemy.heroHp <= 0) {
    endGame("player");
  } else if (state.player.heroHp <= 0) {
    endGame("enemy");
  }
}

function endGame(winner) {
  state.over = true;
  busy = true;
  $("pass-screen").classList.add("hidden");

  if (state.mode === "duo") {
    const w = state[winner];
    $("end-title").textContent = `${w.name} GAGNE !`;
    $("end-title").className = "win";
    $("end-text").innerHTML = `${w.avatar} <b>${w.name}</b> impose son Stand. Yare yare daze…`;
  } else {
    const won = winner === "player";
    $("end-title").textContent = won ? "VICTOIRE !" : "DÉFAITE…";
    $("end-title").className = won ? "win" : "lose";
    $("end-text").innerHTML = won
      ? "Yare yare daze… Tu as écrasé DIO. <b>Ton aventure bizarre continue !</b>"
      : "WRYYYY ! DIO l'emporte. Le monde t'appartiendra une autre fois…";
  }
  show("end-screen");
}

/* ---------------- IA (CPU) ---------------- */

function enemyTurn() {
  if (state.over) return;
  // 1) jouer des cartes tant que c'est possible
  aiPlayPhase(() => {
    // 2) attaquer avec tous les Stands prêts
    aiAttackPhase(() => {
      if (state.over) return;
      startTurn("player");
    });
  });
}

function aiPlayPhase(done) {
  const e = state.enemy;
  // trouve la meilleure carte jouable (priorité au coût élevé jouable)
  const playable = e.hand
    .map((id, idx) => ({ card: POOL[id], idx }))
    .filter((x) => x.card.cost <= e.will)
    .sort((a, b) => b.card.cost - a.card.cost);

  if (playable.length === 0) {
    setTimeout(done, 400);
    return;
  }

  // pose un Stand en priorité s'il y a une ligne libre, sinon action
  const freeLane = e.lanes.findIndex((s) => s === null);
  let choice = null;

  if (freeLane !== -1) {
    choice = playable.find((x) => x.card.type === "stand");
  }
  if (!choice) {
    choice = playable.find((x) => x.card.type === "action" && aiActionUseful(x.card));
  }
  if (!choice && freeLane !== -1) {
    choice = playable.find((x) => x.card.type === "stand");
  }
  if (!choice) {
    setTimeout(done, 400);
    return;
  }

  const { card, idx } = choice;
  e.will -= card.cost;
  e.hand.splice(idx, 1);

  if (card.type === "stand") {
    const lane = e.lanes.findIndex((s) => s === null);
    const stand = makeStand(card.id);
    e.lanes[lane] = stand;
    log(`🃏 DIO invoque <b>${card.name}</b>.`);
    render();
    if (card.battlecry) {
      const tref = aiPickTarget(card.battlecry);
      resolveEffect("enemy", card.battlecry, stand, () => { render(); checkWin(); }, tref);
    }
  } else {
    log(`✦ DIO joue <b>${card.name}</b>.`);
    const tref = aiPickTarget(card.effect);
    resolveEffect("enemy", card.effect, null, () => { render(); checkWin(); }, tref);
  }

  render();
  if (state.over) return;
  setTimeout(() => aiPlayPhase(done), 650);
}

function aiActionUseful(card) {
  const eff = card.effect;
  const player = state.player;
  if (eff.type === "heal") return state.enemy.heroHp < START_HP - 3;
  if (eff.type === "draw") return true;
  if (eff.type === "buff") return state.enemy.lanes.some((s) => s);
  if (eff.type === "aoe") return player.lanes.filter((s) => s).length >= 2;
  if (eff.type === "damage" || eff.type === "destroy")
    return player.lanes.some((s) => s) || eff.target === "enemyHero" || eff.target === "any";
  return true;
}

/* Choisit une cible pour l'IA / l'auto-ciblage d'un battlecry.
   `side` = côté qui lance l'effet ; renvoie un targetRef ou null. */
function aiPickTargetFor(side, eff) {
  if (!needsTarget(eff)) return null;
  const meSide = side, foeSide = opp(side);
  const foe = state[foeSide];

  if (eff.type === "buff") {
    // meilleur Stand allié
    let best = -1, bv = -1;
    state[meSide].lanes.forEach((s, i) => {
      if (s && s.atk > bv) { bv = s.atk; best = i; }
    });
    return best === -1 ? null : { side: meSide, laneIndex: best };
  }

  if (eff.type === "destroy") {
    // plus gros Stand adverse
    let best = -1, bv = -1;
    foe.lanes.forEach((s, i) => {
      if (s && s.atk + s.hp > bv) { bv = s.atk + s.hp; best = i; }
    });
    return best === -1 ? null : { side: foeSide, laneIndex: best };
  }

  // damage / 'any' ou 'stand'
  // cherche un Stand adverse qu'on peut tuer, sinon le plus menaçant
  let killable = -1, kv = 1e9;
  let threat = -1, tv = -1;
  foe.lanes.forEach((s, i) => {
    if (!s) return;
    if (s.hp <= eff.amount && s.atk < kv) { kv = s.atk; killable = i; }
    if (s.atk > tv) { tv = s.atk; threat = i; }
  });
  if (killable !== -1) return { side: foeSide, laneIndex: killable };
  if (eff.target === "any") return { side: foeSide, hero: true };
  if (threat !== -1) return { side: foeSide, laneIndex: threat };
  return null;
}

/* L'IA joue toujours le côté 'enemy' (mode solo) */
function aiPickTarget(eff) { return aiPickTargetFor("enemy", eff); }

function aiAttackPhase(done) {
  const lanes = [];
  for (let i = 0; i < LANES; i++) {
    const s = state.enemy.lanes[i];
    if (s && s.canAttack) lanes.push(i);
  }

  let k = 0;
  function step() {
    if (state.over) { done(); return; }
    if (k >= lanes.length) { done(); return; }
    const i = lanes[k++];
    const attacker = state.enemy.lanes[i];
    if (attacker && attacker.canAttack) {
      performAttack("enemy", i);
      attacker.canAttack = false;
      if (attacker.keywords.includes("barrage") && state.enemy.lanes[i]) {
        performAttack("enemy", i);
      }
      render();
      checkWin();
    }
    setTimeout(step, 550);
  }
  step();
}

/* ---------------- Clic sur une cible (mode ciblage) ---------------- */

function onTargetClick(side, laneIndex, isHero) {
  if (!pending) return;
  const card = pending.card;
  const eff = card.type === "stand" ? card.battlecry : card.effect;
  if (!eff || !needsTarget(eff)) return;

  // valider la cible
  if (!isValidTarget(eff, side, laneIndex, isHero)) {
    hint("Cible invalide.");
    return;
  }
  const tref = isHero ? { side, hero: true } : { side, laneIndex };

  if (card.type === "action") {
    playAction(tref);
  } else {
    // Stand avec battlecry ciblé : on le pose d'abord ? Non — les Stands
    // se posent via la ligne. Les battlecries ciblés sont résolus à la pose
    // avec auto-ciblage. (cas géré dans placeStand)
  }
}

function isValidTarget(eff, side, laneIndex, isHero) {
  const meSide = state.turn, foeSide = opp(meSide);
  if (eff.type === "buff") {
    return side === meSide && !isHero && !!state[meSide].lanes[laneIndex];
  }
  if (eff.type === "destroy") {
    return side === foeSide && !isHero && !!state[foeSide].lanes[laneIndex];
  }
  // damage
  if (eff.target === "stand") {
    return !isHero && !!state[side].lanes[laneIndex];
  }
  if (eff.target === "any") {
    if (isHero) return side === foeSide;
    return !!state[side].lanes[laneIndex];
  }
  return false;
}

/* ---------------- Rendu ---------------- */

function setHero(domSide, p) {
  const root = $(domSide + "-hero");
  root.querySelector(".hero-avatar").textContent = p.avatar;
  root.querySelector(".hero-name").textContent = p.name;
  $(domSide + "-hp-text").textContent = Math.max(0, p.heroHp);
  $(domSide + "-hp-fill").style.width = Math.max(0, (p.heroHp / START_HP) * 100) + "%";
  $(domSide + "-will").textContent = `🔮 ${p.will}/${p.maxWill}`;
  $(domSide + "-deck-count").textContent = `📚 ${p.deck.length}`;
}

function render() {
  if (!state) return;
  const bottom = bottomSide(), top = topSide();
  const pb = state[bottom], pt = state[top];

  // héros : bas = côté actif (DOM player-*), haut = adversaire (DOM enemy-*)
  setHero("player", pb);
  setHero("enemy", pt);
  $("enemy-hand-count").textContent = `🂠 ${pt.hand.length}`;

  // mode ciblage : uniquement pour les cartes Action (les battlecries sont auto-ciblés)
  const targeting =
    pending && pending.card.type === "action" && needsTarget(pending.card.effect);

  renderLanes(bottom, $("player-lanes"), targeting);
  renderLanes(top, $("enemy-lanes"), targeting);
  renderHand();

  // surbrillance + clic du héros adverse ciblable (Star Finger, Diavolo…)
  const eh = $("enemy-hero");
  const heroTargetable = !!targeting && canTargetHero(top);
  eh.classList.toggle("targetable", heroTargetable);
  eh.onclick = heroTargetable ? () => onTargetClick(top, null, true) : null;
}

function canTargetHero(side) {
  if (!pending || pending.card.type !== "action") return false;
  const eff = pending.card.effect;
  if (!eff) return false;
  return eff.type === "damage" && eff.target === "any" && side === opp(state.turn);
}

function renderLanes(side, container, targeting) {
  container.innerHTML = "";
  const controllable = side === state.turn && isHumanTurn() && !busy;
  for (let i = 0; i < LANES; i++) {
    const s = state[side].lanes[i];
    const slot = document.createElement("div");
    slot.className = "lane-slot";

    if (s) {
      slot.appendChild(renderStand(s, side, i, targeting));
    } else {
      slot.classList.add("empty");
      // ligne posable (pose d'un Stand) — seulement sur le côté actif
      if (controllable && pending && pending.card.type === "stand") {
        slot.classList.add("placeable");
        slot.onclick = () => placeStand(i);
        slot.innerHTML = `<span class="place-hint">＋ poser ${pending.card.name}</span>`;
      }
    }
    container.appendChild(slot);
  }
}

function renderStand(s, side, laneIndex, targeting) {
  const el = document.createElement("div");
  el.className = "stand";
  el.style.setProperty("--c", s.color);

  const ready =
    side === state.turn && isHumanTurn() && !busy && s.canAttack;
  if (ready) el.classList.add("ready");
  if (s.stun > 0) el.classList.add("frozen");

  let kw = "";
  if (s.keywords.includes("vitesse")) kw += "⚡";
  if (s.keywords.includes("barrage")) kw += "👊";
  if (s.keywords.includes("perforation")) kw += "➡️";

  el.innerHTML = `
    <div class="stand-top">
      <span class="stand-icon">${s.icon}</span>
      ${kw ? `<span class="stand-kw">${kw}</span>` : ""}
      ${s.stun > 0 ? `<span class="stand-kw">⏱️</span>` : ""}
    </div>
    <div class="stand-name">${s.name}</div>
    <div class="stand-stand">${s.stand}</div>
    <div class="stand-stats">
      <span class="atk">${s.atk}</span>
      <span class="hp ${s.hp < s.maxHp ? "hurt" : ""}">${s.hp}</span>
    </div>`;

  // clic : ciblage prioritaire, sinon attaque
  if (targeting) {
    const eff = pending.card.type === "stand" ? pending.card.battlecry : pending.card.effect;
    if (isValidTarget(eff, side, laneIndex, false)) {
      el.classList.add("targetable");
      el.onclick = () => onTargetClick(side, laneIndex, false);
    }
  } else if (ready) {
    el.onclick = () => attackWithStand(laneIndex);
  }
  return el;
}

function renderHand() {
  const hand = $("player-hand");
  hand.innerHTML = "";
  const side = bottomSide();
  const me = state[side];
  const canAct = side === state.turn && isHumanTurn() && !busy;
  me.hand.forEach((id, idx) => {
    const c = POOL[id];
    const el = document.createElement("div");
    el.className = "card";
    el.style.setProperty("--c", c.color);
    const affordable = canAct && c.cost <= me.will;
    if (!affordable) el.classList.add("disabled");
    if (pending && pending.handIndex === idx) el.classList.add("selected");

    el.innerHTML = `
      <div class="card-cost">${c.cost}</div>
      <div class="card-icon">${c.icon}</div>
      <div class="card-name">${c.name}</div>
      <div class="card-sub">${c.type === "stand" ? c.stand : "ACTION"}</div>
      <div class="card-text">${c.text}</div>
      ${c.type === "stand" ? `<div class="card-stats"><span class="atk">${c.atk}</span><span class="hp">${c.hp}</span></div>` : ""}
    `;

    el.onclick = () => {
      // si une action sans cible est sélectionnée et on re-clique : confirmer
      if (pending && pending.handIndex === idx && pending.card.type === "action" &&
          !needsTarget(pending.card.effect)) {
        playAction(null);
        return;
      }
      selectHandCard(idx);
    };
    hand.appendChild(el);
  });
}

function flashHero(side) {
  // mappe le côté logique vers sa position à l'écran (bas / haut)
  const el = $(side === bottomSide() ? "player-hero" : "enemy-hero");
  el.classList.add("hit");
  setTimeout(() => el.classList.remove("hit"), 350);
}

/* ---------------- Écrans / navigation ---------------- */

function show(id) {
  ["title-screen", "rules-screen", "game-screen", "arena-setup", "arena-screen", "online-menu", "online-lobby", "online-game", "gamble-screen", "end-screen"].forEach((s) => {
    const el = $(s);
    if (el) el.classList.add("hidden");
  });
  $(id).classList.remove("hidden");
}

function init() {
  // règles
  const rl = $("rules-list");
  RULES.forEach((r) => {
    const li = document.createElement("li");
    li.innerHTML = r;
    rl.appendChild(li);
  });

  // ARENA (Stand Battle, règles complètes, 2-8 joueurs)
  $("arena-btn").onclick = () => { lastGame = "arena"; arenaSetupShow(); };
  $("arena-setup-back").onclick = () => show("title-screen");
  $("arena-go").onclick = () => { lastGame = "arena"; arenaStart(); };
  $("arena-endturn").onclick = () => arenaEndTurn();
  $("arena-pass-ready").onclick = () => arenaPassReady();
  $("arena-quit").onclick = () => show("title-screen");

  // EN LIGNE
  $("online-btn").onclick = () => oMenuShow();
  $("o-create").onclick = () => oCreate();
  $("o-join").onclick = () => oJoin();
  $("o-menu-back").onclick = () => show("title-screen");
  $("o-start").onclick = () => oSend({ t: "start" });
  $("o-lobby-quit").onclick = () => oQuit();
  $("o-endturn").onclick = () => { if (oMyTurn()) oAction({ type: "endTurn" }); };
  $("o-quit").onclick = () => oQuit();

  // GAMBLE (vs D'Arby)
  $("gamble-btn").onclick = () => { lastGame = "gamble"; gamStart(); };
  $("g-quit").onclick = () => show("title-screen");

  // Règles / fin de partie
  $("rules-btn").onclick = () => show("rules-screen");
  $("rules-close").onclick = () => show("title-screen");
  $("replay-btn").onclick = () => {
    if (lastGame === "gamble") { gamStart(); return; }
    if (lastGame === "arena") { arenaSetupShow(); return; }
    const m = state ? state.mode : "solo";
    show("game-screen");
    newGame(m);
  };
  $("menu-btn").onclick = () => show("title-screen");

  // (Mode "Stand Battle" simplifié conservé en code mais non lié au menu)
  const endTurnBtn = $("end-turn-btn"); if (endTurnBtn) endTurnBtn.onclick = endTurn;
  const passReadyBtn = $("pass-ready"); if (passReadyBtn) passReadyBtn.onclick = passReady;
}

window.addEventListener("DOMContentLoaded", init);
