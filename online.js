/* ============================================================
   JoJo's Bizarre Adventure — STAND BATTLE — CLIENT EN LIGNE
   Se connecte au serveur WebSocket, gère salon/lobby et le jeu
   (chacun voit SA main et ne joue qu'à son tour).
   ============================================================ */

let oWS = null;
let oYou = -1;       // mon siège
let oCode = "";
let oG = null;       // dernier état reçu
let oHost = false;
let oSel = null;     // stand sélectionné (mon côté)
let oMode = null;    // null | 'attack' | 'special-enemy' | 'special-ally' | 'dice-steal'

function oConnect(onOpen) {
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  oWS = new WebSocket(`${proto}//${location.host}`);
  oWS.onopen = () => onOpen && onOpen();
  oWS.onmessage = (ev) => oOnMessage(JSON.parse(ev.data));
  oWS.onclose = () => oToast("Connexion au serveur perdue.");
  oWS.onerror = () => oToast("Erreur de connexion au serveur.");
}

function oSend(obj) { if (oWS && oWS.readyState === 1) oWS.send(JSON.stringify(obj)); }
function oAction(action) { oSend({ t: "action", action }); }
function oToast(msg) { const e = $("o-hint"); if (e) e.textContent = msg || ""; const l = $("o-lobby-msg"); if (l) l.textContent = msg || ""; }

function oOnMessage(m) {
  if (m.t === "joined") { oYou = m.seat; oCode = m.code; return; }
  if (m.t === "error") { oToast("⚠️ " + m.msg); return; }
  if (m.t === "lobby") {
    oHost = m.players.some((p) => p.seat === oYou && p.host);
    if (m.started) { /* la partie tourne, on attend l'état */ }
    else oRenderLobby(m);
    return;
  }
  if (m.t === "state") {
    oG = m.G; oYou = m.G.you;
    oSel = null;
    show("online-game");
    oRenderGame();
    return;
  }
  if (m.t === "chat") { oChat(`${m.from}: ${m.msg}`); return; }
}

/* ---------------- Menu / connexion ---------------- */
function oMenuShow() { show("online-menu"); $("o-menu-msg").textContent = ""; }

function oCreate() {
  const name = ($("o-name").value || "JOUEUR 1").trim();
  oConnect(() => oSend({ t: "create", name }));
}
function oJoin() {
  const name = ($("o-name").value || "JOUEUR").trim();
  const code = ($("o-code").value || "").trim().toUpperCase();
  if (code.length < 3) { $("o-menu-msg").textContent = "Entre un code de salon."; return; }
  oConnect(() => oSend({ t: "join", code, name }));
}

/* ---------------- Lobby ---------------- */
function oRenderLobby(m) {
  show("online-lobby");
  $("o-lobby-code").textContent = m.code;
  oCode = m.code;
  const list = $("o-lobby-players");
  list.innerHTML = "";
  m.players.forEach((p) => {
    const d = document.createElement("div");
    d.className = "lobby-player";
    d.innerHTML = `<span>${AC.A_AVATARS[p.seat]} ${p.name}${p.seat === oYou ? " (toi)" : ""}</span>
      <span>${p.host ? "👑 hôte" : ""}${p.connected ? "" : " ❌"}</span>`;
    list.appendChild(d);
  });
  // contrôles hôte
  const hc = $("o-host-controls");
  hc.style.display = oHost ? "block" : "none";
  $("o-lobby-wait").style.display = oHost ? "none" : "block";
  if (oHost) {
    const n = m.players.length;
    $("o-cfg-len").innerHTML = "";
    [{ v: 3, l: "Rapide (3)" }, { v: 5, l: "Longue (5)" }].forEach((o) => {
      const b = document.createElement("button");
      b.className = "seg-btn" + (m.cfg.killTarget === o.v ? " on" : "");
      b.textContent = o.l; b.onclick = () => oSend({ t: "config", killTarget: o.v });
      $("o-cfg-len").appendChild(b);
    });
    const teamWrap = $("o-cfg-teams");
    teamWrap.innerHTML = "";
    if (n === 4) {
      [{ k: false, l: "Chacun pour soi" }, { k: true, l: "2 vs 2" }].forEach((o) => {
        const b = document.createElement("button");
        b.className = "seg-btn" + (m.cfg.teams === o.k ? " on" : "");
        b.textContent = o.l; b.onclick = () => oSend({ t: "config", teams: o.k });
        teamWrap.appendChild(b);
      });
    } else { teamWrap.innerHTML = `<span class="empty-note">2 vs 2 dispo à 4 joueurs</span>`; }
    $("o-start").disabled = n < 2;
    $("o-start").textContent = n < 2 ? "En attente de joueurs…" : `COMMENCER (${n} joueurs) ▶`;
  }
}

/* ---------------- Jeu ---------------- */
function oMyTurn() { return oG && !oG.over && oG.current === oYou; }

function oRenderGame() {
  const G = oG;
  // tableau des scores
  const roster = $("o-roster"); roster.innerHTML = "";
  G.players.forEach((pl, i) => {
    const d = document.createElement("div");
    d.className = "roster-chip" + (i === G.current ? " active" : "");
    d.style.setProperty("--c", pl.color);
    const k = G.teams ? AC.teamKills(G, pl.team) : pl.kills;
    d.innerHTML = `<span class="r-av">${pl.avatar}</span><span class="r-name">${pl.name}${i === oYou ? " (toi)" : ""}</span>
      <span class="r-kills">☠️ ${k}/${G.killTarget}</span><span class="r-info">🃏${pl.handCount} ▢${pl.field.length}</span>`;
    roster.appendChild(d);
  });

  // adversaires (tous sauf moi)
  const opp = $("o-opponents"); opp.innerHTML = "";
  G.players.forEach((pl, i) => {
    if (i === oYou) return;
    const zone = document.createElement("div");
    zone.className = "opp-zone" + (AC.isEnemy(G, oYou, i) ? "" : " ally");
    zone.style.setProperty("--c", pl.color);
    const lab = document.createElement("div");
    lab.className = "opp-label";
    lab.textContent = `${pl.avatar} ${pl.name}` + (AC.isEnemy(G, oYou, i) ? "" : " (allié)") + (i === G.current ? " ⏳" : "");
    zone.appendChild(lab);
    const row = document.createElement("div"); row.className = "opp-row";
    if (pl.field.length === 0) row.innerHTML = `<span class="empty-note">aucun stand</span>`;
    pl.field.forEach((s) => row.appendChild(oCard(s, i, true)));
    zone.appendChild(row); opp.appendChild(zone);
  });

  // mon champ
  const self = $("o-self"); self.innerHTML = "";
  const me = G.players[oYou];
  if (me.field.length === 0) self.innerHTML = `<span class="empty-note">Pose un stand !</span>`;
  me.field.forEach((s) => self.appendChild(oCard(s, oYou, false)));

  oRenderHand();
  oRenderActionBar();

  $("o-turnname").textContent = G.players[G.current].name + (oMyTurn() ? " (TOI)" : "");
  $("o-actions").textContent = oMyTurn() ? G.actionsLeft : "—";
  $("o-endturn").disabled = !oMyTurn();
  // log
  const lg = $("o-log"); lg.innerHTML = "";
  (G.log || []).slice(-12).forEach((line) => { const d = document.createElement("div"); d.className = "log-line"; d.innerHTML = line; lg.appendChild(d); });
  lg.scrollTop = lg.scrollHeight;

  if (G.over) { oToast(`🏆 ${G.winner} remporte la bataille !`); }
  else oToast(oMyTurn() ? "À toi de jouer." : `En attente de ${G.players[G.current].name}…`);
}

function oCard(s, ownerSeat, isOpp) {
  const el = document.createElement("div");
  const faceDown = isOpp && (s.faceDown || s.asleep);
  el.className = "a-stand" + (isOpp ? " mini" : "") + (faceDown ? " facedown" : "");
  el.style.setProperty("--c", s.color || "#444");
  if (faceDown) {
    el.innerHTML = `<div class="a-back">🩸</div>`;
  } else {
    const shield = s.shield > 0 ? `<span class="a-shield">🛡️${s.shield}</span>` : "";
    let b = "";
    if (s.front) b += "⬆️"; if (s.bomb) b += "💣"; if (s.bleed > 0) b += "🦠"; if (s.reflect) b += "🚂";
    if (s.assistTurns > 0) b += "✨";
    if (!isOpp && AC.A_SPECIALS[s.cardId] && !s.specialUsed) b += "🌟";
    el.innerHTML = `
      <div class="a-top"><span class="a-icon">${s.icon}</span><span class="a-badges">${s.asleep ? "💤" : ""}${b}</span>${shield}</div>
      <div class="a-name">${s.name}</div>
      <div class="a-stats"><span class="a-dmg">⚔${s.dmg}</span><span class="a-heal">✚${s.heal}·${s.charges}</span><span class="a-hp ${s.hp < s.maxHp ? "hurt" : ""}">❤${s.hp}</span></div>`;
  }
  if (!oMyTurn()) return el;
  const targetingEnemy = oMode === "attack" || oMode === "special-enemy" || oMode === "dice-steal";
  if (isOpp) {
    if (targetingEnemy && AC.isEnemy(oG, oYou, ownerSeat)) {
      el.classList.add("targetable");
      el.onclick = () => {
        if (oMode === "attack") oAction({ type: "attack", uid: oSel, tSeat: ownerSeat, tUid: s.uid });
        else if (oMode === "special-enemy") oAction({ type: "special", uid: oSel, tSeat: ownerSeat, tUid: s.uid });
        else if (oMode === "dice-steal") oAction({ type: "dice", kind: "derobage", tSeat: ownerSeat, tUid: s.uid });
        oMode = null;
      };
    }
  } else {
    if (s.uid === oSel) el.classList.add("selected");
    if (oMode === "special-ally") { el.classList.add("targetable"); el.onclick = () => { oAction({ type: "special", uid: oSel, tSeat: oYou, tUid: s.uid }); oMode = null; }; }
    else if (!targetingEnemy) el.onclick = () => { oSel = oSel === s.uid ? null : s.uid; oMode = null; oRenderGame(); };
  }
  return el;
}

function oRenderHand() {
  const hand = $("o-hand"); hand.innerHTML = "";
  const me = oG.players[oYou];
  const canPlace = oMyTurn() && oG.actionsLeft > 0 && oMode == null;
  (me.hand || []).forEach((id, idx) => {
    const c = AC.A_POOL[id];
    if (!c) return;
    const el = document.createElement("div");
    el.className = "a-handcard" + (canPlace ? "" : " disabled");
    el.style.setProperty("--c", c.color);
    el.innerHTML = `<div class="hc-icon">${c.icon}</div><div class="hc-name">${c.name}</div>
      <div class="hc-stats"><span>⚔${c.dmg}</span><span>✚${c.heal}·${c.charges}</span><span>❤${c.hp}</span></div>`;
    if (canPlace) el.onclick = () => oAction({ type: "place", handIndex: idx });
    hand.appendChild(el);
  });
}

function oRenderActionBar() {
  const bar = $("o-actionbar"); bar.innerHTML = "";
  if (!oMyTurn()) { bar.innerHTML = `<span class="ab-head">⏳ Tour de ${oG.players[oG.current].name}…</span>`; return; }
  const me = oG.players[oYou];

  if (me.turnsTaken === 0 && !me.rerolled) {
    const r = document.createElement("button"); r.className = "a-act ghost"; r.textContent = "↻ Repiocher (1er tour)";
    r.onclick = () => oAction({ type: "reroll" }); bar.appendChild(r);
  }
  if (oMode) {
    const c = document.createElement("button"); c.className = "a-act ghost"; c.textContent = "✕ Annuler le ciblage";
    c.onclick = () => { oMode = null; oRenderGame(); }; bar.appendChild(c); return;
  }

  const mk = (label, fn, cls) => { const b = document.createElement("button"); b.className = "a-act " + (cls || ""); b.textContent = label; b.onclick = fn; bar.appendChild(b); };
  const s = oSel ? me.field.find((x) => x.uid === oSel) : null;
  if (s) {
    const head = document.createElement("span"); head.className = "ab-head"; head.textContent = `${s.icon} ${s.name} :`; bar.appendChild(head);
    mk("⚔ Attaquer", () => { oMode = "attack"; oRenderGame(); }, "gold");
    mk("✚ Soigner", () => oAction({ type: "heal", uid: s.uid }), "green");
    const sp = AC.A_SPECIALS[s.cardId];
    if (sp && !s.specialUsed) mk("✨ " + sp.name, () => {
      if (sp.target === "none") oAction({ type: "special", uid: s.uid });
      else { oMode = sp.target === "enemy" ? "special-enemy" : "special-ally"; oRenderGame(); }
    }, "magenta");
    mk(s.front ? "↓ Reculer" : "⬆ Avancer", () => oAction({ type: "front", uid: s.uid }), "ghost");
    mk("↩ Renvoyer", () => oAction({ type: "return", uid: s.uid }), "ghost");
    mk("🔄 Réinit.", () => oAction({ type: "reset", uid: s.uid }), "ghost");
  } else {
    const tip = document.createElement("span"); tip.className = "ab-head"; tip.textContent = "Clique un de tes stands ou pose une carte."; bar.appendChild(tip);
  }

  // dés
  const dice = document.createElement("div"); dice.className = "dice-row";
  const dl = document.createElement("span"); dl.className = "dice-label"; dl.textContent = oG.diceUsed ? "🎲 dé utilisé" : "🎲 Dé :"; dice.appendChild(dl);
  if (!oG.diceUsed) {
    const dmk = (label, kind) => { const b = document.createElement("button"); b.className = "a-act dice"; b.textContent = label;
      b.onclick = () => { if (kind === "derobage") { oMode = "dice-steal"; oRenderGame(); } else oAction({ type: "dice", kind, uid: oSel }); }; dice.appendChild(b); };
    dmk("Fuite 9+", "fuite"); dmk("Regame 12+", "regame"); dmk("Dérobage 15+", "derobage"); dmk("Boost", "boost");
  }
  bar.appendChild(dice);
}

function oChat(line) {
  const lg = $("o-log"); if (!lg) return;
  const d = document.createElement("div"); d.className = "log-line"; d.style.color = "#8fd0ff"; d.textContent = "💬 " + line;
  lg.appendChild(d); lg.scrollTop = lg.scrollHeight;
}

function oQuit() { try { if (oWS) oWS.close(); } catch (e) {} oWS = null; oG = null; show("title-screen"); }
