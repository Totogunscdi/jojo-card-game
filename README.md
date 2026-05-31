# JoJo's Bizarre Adventure — Stand Battle 🎴

Jeu de cartes fan-made (TCG + plateau) sur le thème de *JoJo's Bizarre Adventure*,
jouable dans le navigateur. **Projet de fan, non officiel.**

## Modes de jeu
- **⚔️ Stand Battle (local)** — 2 à 8 joueurs en hot-seat, ou variante **2 vs 2**.
- **🌐 En ligne** — joue avec tes amis à distance (serveur + salons à code).
- **🎲 JoJo's Gamble** — un poker à une carte contre D'Arby (mode solo).

## Règles principales
- 2 actions par tour : **Poser · Attaquer · Soigner · Renvoyer · Réinitialiser · Spécial · Avancer**.
- Stats : ⚔ Dégâts · ✚ Soins (charges) · ❤ PV · 🛡️ Bouclier.
- **Dés** (1×/tour) : Fuite (9+), Regame (12+), Dérobage (15+), Boost.
- **Capacités spéciales** : ZA WARUDO, Crazy Diamond, Killer Queen, King Crimson, GER,
  D4C, Made in Heaven, Purple Haze, White Snake, Sticky Fingers, Stone Free…
- Victoire : tuer 3 stands (partie rapide) ou 5 (partie longue).

## Jouer en local (sans serveur)
Ouvre simplement `index.html` dans un navigateur. Les modes **local** et **Gamble** fonctionnent directement.

## Jouer en ligne
```bash
npm install   # première fois
npm start     # démarre le serveur sur http://localhost:4321
```
Puis crée un tunnel public pour partager le lien à tes amis — voir **[JOUER-EN-LIGNE.md](JOUER-EN-LIGNE.md)**.

## Structure
| Fichier | Rôle |
|---|---|
| `index.html` / `styles.css` | Interface |
| `arena-core.js` | Logique de jeu pure (partagée serveur/client) |
| `arena.js` | Mode local (hot-seat) |
| `online.js` | Client réseau (mode en ligne) |
| `server.js` | Serveur Node + WebSocket (salons, autoritaire) |
| `gamble.js` | Mode Gamble (vs D'Arby) |
| `cards.js` / `game.js` | Données de cartes + navigation |

## Avertissement
*JoJo's Bizarre Adventure* et ses personnages appartiennent à Hirohiko Araki / Shueisha.
Ce projet est un travail de fan non commercial, sans affiliation officielle.
