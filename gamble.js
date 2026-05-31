/* ============================================================
   JoJo's Bizarre Adventure — JOJO'S GAMBLE (vs D'Arby)
   Mode original inspiré de l'arc des paris (Part 3).
   Poker à une carte : plus haute carte cachée remporte le pot.
   100 % original — aucun asset/texte tiers.
   ============================================================ */

const G_START_COINS = 6;   // pièces d'âme de départ
const G_ANTE = 1;          // mise obligatoire par manche
const G_INC = 1;           // incrément de relance
const G_RAISE_CAP = 3;     // nombre max de relances par manche

const G_SUITS = ["♠", "♥", "♦", "♣"];
const G_NAMES = { 1: "As", 11: "Valet", 12: "Dame", 13: "Roi" };

let gState = null;
let gBusy = false;

function gName(v) { return G_NAMES[v] || String(v); }

/* ---------------- Démarrage ---------------- */
function gamStart() {
  gState = {
    pCoins: G_START_COINS,
    cCoins: G_START_COINS,
    pot: 0,
    toCall: 0,        // montant que le joueur devant agir doit ajouter pour suivre
    raises: 0,
    pCard: 0,
    cCard: 0,
    pSuit: "♠",
    cSuit: "♠",
    turn: "player",   // qui doit agir
    firstChecker: null,
    phase: "bet",     // 'bet' | 'showdown' | 'over'
    revealCpu: false,
    round: 0,
  };
  $("gamble-log").innerHTML = "";
  gamLog("🎲 <b>D'Arby vous défie : misez votre âme.</b>");
  show("gamble-screen");
  gamNewRound();
}

function gamLog(msg) {
  const el = $("gamble-log");
  if (!el) return;
  const line = document.createElement("div");
  line.className = "log-line";
  line.innerHTML = msg;
  el.appendChild(line);
  el.scrollTop = el.scrollHeight;
  while (el.children.length > 40) el.removeChild(el.firstChild);
}

function gRand(n) { return Math.floor(Math.random() * n); }

/* ---------------- Nouvelle manche ---------------- */
function gamNewRound() {
  const g = gState;
  if (g.phase === "over") return;
  g.round++;
  g.pot = 0;
  g.toCall = 0;
  g.raises = 0;
  g.firstChecker = null;
  g.revealCpu = false;
  g.phase = "bet";

  // distribution
  g.pCard = 1 + gRand(13);
  g.cCard = 1 + gRand(13);
  g.pSuit = G_SUITS[gRand(4)];
  g.cSuit = G_SUITS[gRand(4)];

  // mises obligatoires (antes)
  const pa = gCommit("player", G_ANTE);
  const ca = gCommit("enemy", G_ANTE);
  gamLog(`— <b>Manche ${g.round}</b> — mises obligatoires : ${pa + ca} pièce(s) au pot.`);

  g.turn = "player";
  gBusy = false;
  gamRender();
  gamSoulCheckAfterAnte();
}

/* Si l'ante met quelqu'un à 0, on résout quand même la manche normalement.
   (pas de fin immédiate sur l'ante) */
function gamSoulCheckAfterAnte() { /* no-op : la fin se gère après showdown */ }

/* Engage des pièces dans le pot (borné aux pièces disponibles) */
function gCommit(side, amount) {
  const g = gState;
  const key = side === "player" ? "pCoins" : "cCoins";
  const pay = Math.min(amount, g[key]);
  g[key] -= pay;
  g.pot += pay;
  return pay;
}

/* ---------------- Actions du joueur ---------------- */
function gamAction(type) {
  if (gBusy || !gState || gState.phase !== "bet" || gState.turn !== "player") return;
  const g = gState;

  if (type === "fold") {
    gamLog("🏳️ Vous vous couchez. D'Arby rafle le pot.");
    gResolveFold("enemy");
    return;
  }

  if (type === "check") {
    if (g.toCall > 0) return; // pas autorisé
    if (g.firstChecker === "enemy") {
      // les deux ont check -> abattage
      gamLog("✔️ Vous passez. Abattage !");
      gShowdown();
      return;
    }
    g.firstChecker = "player";
    gamLog("✔️ Vous passez.");
    g.turn = "enemy";
    gamRender();
    gBusy = true;
    setTimeout(gamCpuAct, 750);
    return;
  }

  if (type === "call") {
    if (g.toCall <= 0) return;
    const pay = gCommit("player", g.toCall);
    gamLog(`📞 Vous suivez (${pay} pièce${pay > 1 ? "s" : ""}). Abattage !`);
    g.toCall = 0;
    gShowdown();
    return;
  }

  if (type === "raise") {
    if (g.raises >= G_RAISE_CAP) return;
    if (g.pCoins <= 0) return;
    // payer le toCall puis ajouter l'incrément
    const callPart = gCommit("player", g.toCall);
    const rPart = gCommit("player", G_INC);
    g.raises++;
    g.toCall = rPart; // l'adversaire doit suivre l'incrément
    gamLog(`💰 Vous misez/relancez (+${callPart + rPart}).`);
    g.turn = "enemy";
    gamRender();
    gBusy = true;
    setTimeout(gamCpuAct, 750);
    return;
  }
}

/* ---------------- IA de D'Arby ---------------- */
function gamCpuAct() {
  const g = gState;
  if (g.phase !== "bet") { gBusy = false; return; }
  const s = g.cCard;                 // force de la main (1..13)
  const bluff = gRand(100) < 18;     // ~18 % de bluff
  const canRaise = g.raises < G_RAISE_CAP && g.cCoins > 0;

  if (g.toCall > 0) {
    // D'Arby fait face à une mise
    if ((s >= 11 || bluff) && canRaise) {
      const callPart = gCommit("enemy", g.toCall);
      const rPart = gCommit("enemy", G_INC);
      g.raises++;
      g.toCall = rPart;
      gamLog(`🩸 D'Arby relance (+${callPart + rPart})… « Kukuku… »`);
      g.turn = "player";
      gBusy = false;
      gamRender();
      return;
    }
    if (s >= 6 || (s >= 3 && g.toCall <= 1) || bluff) {
      const pay = gCommit("enemy", g.toCall);
      gamLog(`🩸 D'Arby suit (${pay}). Abattage !`);
      g.toCall = 0;
      gShowdown();
      return;
    }
    gamLog("🩸 D'Arby se couche ! Le pot est à vous.");
    gResolveFold("player");
    return;
  }

  // pas de mise en cours (D'Arby peut passer ou miser)
  if ((s >= 9 || bluff) && canRaise) {
    const rPart = gCommit("enemy", G_INC);
    g.raises++;
    g.toCall = rPart;
    gamLog(`🩸 D'Arby mise (+${rPart}).`);
    g.turn = "player";
    gBusy = false;
    gamRender();
    return;
  }

  // D'Arby passe
  if (g.firstChecker === "player") {
    gamLog("🩸 D'Arby passe. Abattage !");
    gShowdown();
  } else {
    g.firstChecker = "enemy";
    gamLog("🩸 D'Arby passe.");
    g.turn = "player";
    gBusy = false;
    gamRender();
  }
}

/* ---------------- Résolution ---------------- */
function gResolveFold(winner) {
  const g = gState;
  const key = winner === "player" ? "pCoins" : "cCoins";
  g[key] += g.pot;
  gamLog(`🏆 ${winner === "player" ? "Vous gagnez" : "D'Arby gagne"} ${g.pot} pièce(s).`);
  g.pot = 0;
  g.phase = "roundEnd";
  gBusy = true;
  gamRender();
  gamSoulCheck();
}

function gShowdown() {
  const g = gState;
  g.revealCpu = true;
  g.phase = "roundEnd";
  gBusy = true;
  gamLog(`🃏 Vous : <b>${gName(g.pCard)}</b> ${g.pSuit} — D'Arby : <b>${gName(g.cCard)}</b> ${g.cSuit}.`);

  if (g.pCard > g.cCard) {
    g.pCoins += g.pot;
    gamLog(`🏆 Carte la plus haute : vous remportez ${g.pot} pièce(s) !`);
    g.pot = 0;
  } else if (g.cCard > g.pCard) {
    g.cCoins += g.pot;
    gamLog(`💀 D'Arby a la plus haute carte et rafle ${g.pot} pièce(s).`);
    g.pot = 0;
  } else {
    // égalité : le pot est reporté à la manche suivante (push)
    gamLog(`⚖️ Égalité ! Le pot (${g.pot}) est reporté à la manche suivante.`);
  }
  gamRender();
  gamSoulCheck();
}

function gamSoulCheck() {
  const g = gState;
  if (g.pCoins <= 0) { gamEnd("enemy"); return; }
  if (g.cCoins <= 0) { gamEnd("player"); return; }
  // sinon, bouton "manche suivante" via le rendu
}

function gamEnd(winner) {
  const g = gState;
  g.phase = "over";
  gBusy = true;
  const won = winner === "player";
  $("end-title").textContent = won ? "ÂME GAGNÉE !" : "ÂME PERDUE…";
  $("end-title").className = won ? "win" : "lose";
  $("end-text").innerHTML = won
    ? "Vous avez ruiné D'Arby et libéré les âmes. <b>Quel sang-froid !</b>"
    : "D'Arby remporte vos dernières pièces… votre âme rejoint sa collection.";
  show("end-screen");
}

/* ---------------- Rendu ---------------- */
function gamRender() {
  const g = gState;
  if (!g) return;

  // pièces & pot
  $("g-player-coins").textContent = "🪙 " + g.pCoins;
  $("g-cpu-coins").textContent = "🪙 " + g.cCoins;
  $("g-pot").textContent = g.pot;

  // cartes
  gamRenderCard($("g-player-card"), g.pCard, g.pSuit, true);
  gamRenderCard($("g-cpu-card"), g.cCard, g.cSuit, g.revealCpu);

  // info mise
  const info = $("g-bet-info");
  if (g.phase === "bet") {
    info.textContent = g.toCall > 0 ? `À suivre : ${g.toCall} pièce(s)` : "Aucune mise en cours";
  } else {
    info.textContent = "";
  }

  // boutons
  gamRenderButtons();
}

function gamRenderCard(el, value, suit, reveal) {
  if (!el) return;
  const red = suit === "♥" || suit === "♦";
  if (reveal && value > 0) {
    el.className = "g-card revealed" + (red ? " red" : "");
    el.innerHTML = `
      <div class="g-corner tl">${gName(value)}<br>${suit}</div>
      <div class="g-center">${suit}</div>
      <div class="g-value">${value}</div>
      <div class="g-corner br">${gName(value)}<br>${suit}</div>`;
  } else {
    el.className = "g-card back";
    el.innerHTML = `<div class="g-back-mark">🩸</div>`;
  }
}

function gamRenderButtons() {
  const g = gState;
  const wrap = $("g-actions");
  wrap.innerHTML = "";

  const mkBtn = (label, type, cls) => {
    const b = document.createElement("button");
    b.className = "g-btn " + (cls || "");
    b.textContent = label;
    b.onclick = () => gamAction(type);
    wrap.appendChild(b);
    return b;
  };

  if (g.phase === "bet" && g.turn === "player" && !gBusy) {
    if (g.toCall > 0) {
      mkBtn("SE COUCHER", "fold", "ghost");
      mkBtn(`SUIVRE (${Math.min(g.toCall, g.pCoins)})`, "call", "gold");
      if (g.raises < G_RAISE_CAP && g.pCoins > g.toCall)
        mkBtn(`RELANCER (+${G_INC})`, "raise", "magenta");
    } else {
      mkBtn("PASSER", "check", "gold");
      if (g.raises < G_RAISE_CAP && g.pCoins > 0)
        mkBtn(`MISER (${G_INC})`, "raise", "magenta");
    }
  } else if (g.phase === "roundEnd") {
    const b = document.createElement("button");
    b.className = "g-btn gold";
    b.textContent = "MANCHE SUIVANTE ▶";
    b.onclick = gamNewRound;
    wrap.appendChild(b);
  } else if (g.phase === "bet" && g.turn === "enemy") {
    const span = document.createElement("span");
    span.className = "g-waiting";
    span.textContent = "D'Arby réfléchit…";
    wrap.appendChild(span);
  }
}
