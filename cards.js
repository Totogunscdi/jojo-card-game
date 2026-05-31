/* ============================================================
   JoJo's Bizarre Adventure — STAND BATTLE
   Définition des cartes (pool partagé)
   ============================================================
   Types :
     - 'stand'  : unité posée dans une ligne (atk / hp)
     - 'action' : effet ponctuel (sort)

   Mots-clés (keywords) :
     - 'vitesse'     : peut attaquer le tour où il est posé (Rush)
     - 'barrage'     : attaque deux fois (ORA ORA ORA)
     - 'perforation' : les dégâts en excès touchent le héros (Trample)

   Effets (battlecry sur les Stands, ou effet des Actions) :
     - {type:'damage',  amount, target}   target: 'any' | 'stand' | 'enemyHero'
     - {type:'destroy', target:'enemyStand'}
     - {type:'heal',    amount}           soigne SON héros
     - {type:'draw',    amount}
     - {type:'buff',    atk, hp, target:'friendlyStand'}
     - {type:'aoe',     amount}           dégâts à TOUS les Stands ennemis
     - {type:'freeze'}                    gèle tous les Stands ennemis (ZA WARUDO)
   ============================================================ */

const CARD_POOL = [
  // ---------- STANDS BON MARCHÉ (1-2) ----------
  {
    id: "koichi", type: "stand", name: "Koichi", stand: "Echoes",
    cost: 1, atk: 1, hp: 2, icon: "🥚", color: "#5bc0de",
    text: "", keywords: [],
  },
  {
    id: "kakyoin", type: "stand", name: "Kakyoin", stand: "Hierophant Green",
    cost: 2, atk: 2, hp: 2, icon: "💚", color: "#2ecc71",
    text: "Emerald Splash : inflige 1 dégât au héros ennemi.",
    keywords: [], battlecry: { type: "damage", amount: 1, target: "enemyHero" },
  },
  {
    id: "avdol", type: "stand", name: "Avdol", stand: "Magician's Red",
    cost: 2, atk: 2, hp: 3, icon: "🔥", color: "#e74c3c",
    text: "Crossfire Hurricane : inflige 1 dégât à une cible.",
    keywords: [], battlecry: { type: "damage", amount: 1, target: "any" },
  },
  {
    id: "okuyasu", type: "stand", name: "Okuyasu", stand: "The Hand",
    cost: 2, atk: 3, hp: 2, icon: "✋", color: "#9b59b6",
    text: "", keywords: [],
  },

  // ---------- STANDS MOYENS (3-4) ----------
  {
    id: "polnareff", type: "stand", name: "Polnareff", stand: "Silver Chariot",
    cost: 3, atk: 3, hp: 3, icon: "⚔️", color: "#bdc3c7",
    text: "Vitesse.", keywords: ["vitesse"],
  },
  {
    id: "joseph", type: "stand", name: "Joseph", stand: "Hermit Purple",
    cost: 3, atk: 2, hp: 3, icon: "🔮", color: "#8e44ad",
    text: "Votre prochaine action est révélée : piochez une carte.",
    keywords: [], battlecry: { type: "draw", amount: 1 },
  },
  {
    id: "bruno", type: "stand", name: "Bruno", stand: "Sticky Fingers",
    cost: 3, atk: 3, hp: 3, icon: "🤐", color: "#34495e",
    text: "Zipper : inflige 2 dégâts à un Stand.",
    keywords: [], battlecry: { type: "damage", amount: 2, target: "stand" },
  },
  {
    id: "jolyne", type: "stand", name: "Jolyne", stand: "Stone Free",
    cost: 4, atk: 4, hp: 4, icon: "🧵", color: "#1abc9c",
    text: "", keywords: [],
  },
  {
    id: "josuke", type: "stand", name: "Josuke", stand: "Crazy Diamond",
    cost: 4, atk: 3, hp: 4, icon: "💎", color: "#3498db",
    text: "Dora ! : soigne votre héros de 4 PV.",
    keywords: [], battlecry: { type: "heal", amount: 4 },
  },
  {
    id: "kira", type: "stand", name: "Kira", stand: "Killer Queen",
    cost: 4, atk: 4, hp: 3, icon: "🐞", color: "#e91e8c",
    text: "Bites the Dust : inflige 2 dégâts au héros ennemi.",
    keywords: [], battlecry: { type: "damage", amount: 2, target: "enemyHero" },
  },

  // ---------- STANDS PUISSANTS (5-7) ----------
  {
    id: "jotaro", type: "stand", name: "Jotaro", stand: "Star Platinum",
    cost: 5, atk: 5, hp: 5, icon: "⭐", color: "#2c3e50",
    text: "Barrage (attaque deux fois).", keywords: ["barrage"],
  },
  {
    id: "diavolo", type: "stand", name: "Diavolo", stand: "King Crimson",
    cost: 6, atk: 5, hp: 5, icon: "🩸", color: "#c0392b",
    text: "Erase Time : inflige 3 dégâts à une cible. Perforation.",
    keywords: ["perforation"], battlecry: { type: "damage", amount: 3, target: "any" },
  },
  {
    id: "dio", type: "stand", name: "DIO", stand: "The World",
    cost: 6, atk: 6, hp: 5, icon: "🌍", color: "#f1c40f",
    text: "ZA WARUDO ! Vitesse. Gèle tous les Stands ennemis.",
    keywords: ["vitesse"], battlecry: { type: "freeze" },
  },
  {
    id: "giorno", type: "stand", name: "Giorno", stand: "Gold Experience Requiem",
    cost: 7, atk: 6, hp: 6, icon: "🐞", color: "#f39c12",
    text: "Retour au néant : détruit un Stand ennemi.",
    keywords: [], battlecry: { type: "destroy", target: "enemyStand" },
  },

  // ---------- ACTIONS (sorts) ----------
  {
    id: "ora", type: "action", name: "ORA ORA ORA", stand: "",
    cost: 2, icon: "👊", color: "#2980b9",
    text: "Inflige 3 dégâts à un Stand.",
    effect: { type: "damage", amount: 3, target: "stand" },
  },
  {
    id: "starfinger", type: "action", name: "Star Finger", stand: "",
    cost: 1, icon: "👉", color: "#16a085",
    text: "Inflige 2 dégâts à une cible.",
    effect: { type: "damage", amount: 2, target: "any" },
  },
  {
    id: "joestar", type: "action", name: "Sang des Joestar", stand: "",
    cost: 2, icon: "🩹", color: "#27ae60",
    text: "Soigne votre héros de 6 PV.",
    effect: { type: "heal", amount: 6 },
  },
  {
    id: "hamon", type: "action", name: "Onde Hamon", stand: "",
    cost: 3, icon: "🌊", color: "#f1c40f",
    text: "Inflige 2 dégâts à tous les Stands ennemis.",
    effect: { type: "aoe", amount: 2 },
  },
  {
    id: "roman", type: "action", name: "Détermination", stand: "",
    cost: 3, icon: "📜", color: "#8e44ad",
    text: "Piochez 2 cartes.",
    effect: { type: "draw", amount: 2 },
  },
  {
    id: "muda", type: "action", name: "MUDA MUDA", stand: "",
    cost: 2, icon: "✨", color: "#d4af37",
    text: "Donne +2/+2 à un de vos Stands.",
    effect: { type: "buff", atk: 2, hp: 2, target: "friendlyStand" },
  },
];

/* Construit un deck de 24 cartes : on prend le pool et on duplique
   les cartes peu coûteuses pour une courbe de mana jouable. */
function buildDeck() {
  const deck = [];
  for (const c of CARD_POOL) {
    // 2 exemplaires des cartes <= 4, 1 exemplaire des grosses
    const copies = c.cost <= 4 ? 2 : 1;
    for (let i = 0; i < copies; i++) deck.push(c.id);
  }
  return deck;
}

const RULES = [
  "STAND BATTLE : de 2 à 8 joueurs en local (hot-seat), ou variante 2 vs 2. But : être le 1er à tuer 3 stands (partie rapide) ou 5 (partie longue).",
  "Tu as toujours 4 cartes en main. Au tout premier tour, tu peux repiocher ta main si elle ne te plaît pas.",
  "Chaque tour : 2 actions max. Actions : Poser un stand, Attaquer, Soigner, Renvoyer un stand en main, Réinitialiser un stand.",
  "Un stand posé arrive face cachée et endormi 💤 : il doit attendre un tour avant d'agir. Pas d'attaque possible au 1er tour.",
  "Tu ne peux pas refaire 2× la même action avec le même stand dans un tour.",
  "Stats d'un stand : ⚔ Dégâts · ✚ Soins (et nombre de charges) · ❤ PV · 🛡️ Bouclier (surplus de soin, max 10).",
  "Soigner consomme une charge. Si le stand est déjà au max de PV, le surplus de soin devient du bouclier.",
  "Renvoyer un stand en main n'est possible que si ses PV sont supérieurs à la moitié. Tu dois toujours garder un stand sur le terrain.",
  "Clique un de tes stands pour ouvrir ses actions, puis (pour attaquer) clique un stand adverse. Termine avec FIN DU TOUR.",
  "AVANCER (⬆) : met un stand « en avant » — il provoque (doit être attaqué en premier) mais subit le DOUBLE des dégâts.",
  "SPÉCIAL (🌟, 1×/partie) : ZA WARUDO (+1 action), Crazy Diamond (soin de masse), Killer Queen (bombe), King Crimson (esquive), GER, D4C (renvoi), Made in Heaven, Purple Haze (virus), White Snake / The Hand (vol), Sticky Fingers, Stone Free (assist).",
  "DÉS (🎲, 1×/tour, pas une action) : Fuite (9+) replie un stand · Regame (12+) re-agir · Dérobage (15+) vole un stand · Boost (+moitié d'un dé aux dégâts). Échec = ton stand le plus faible perd des PV (-2/-3/-7).",
];
