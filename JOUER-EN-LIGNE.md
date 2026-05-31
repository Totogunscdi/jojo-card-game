# 🌐 Jouer en ligne avec tes amis

Le jeu a maintenant un **serveur** (`server.js`) qui gère les salons et synchronise la
partie en temps réel. Voici comment jouer à distance avec tes potes.

---

## 1) Lancer le serveur sur ton PC

Ouvre un terminal **dans ce dossier** (`jojo-card-game`) et tape :

```
npm install      (la première fois seulement)
npm start
```

Tu verras :

```
JoJo Stand Battle — serveur en ligne sur http://localhost:4321
```

➡️ Toi, tu peux déjà jouer en ouvrant **http://localhost:4321** dans ton navigateur.

(Astuce : double-clique sur **`demarrer-serveur.bat`** pour lancer sans terminal.)

---

## 2) Rendre le jeu accessible à tes amis (tunnel)

Tes amis sont sur d'autres réseaux : il faut un **lien public**. Le plus simple et
gratuit, **sans créer de compte**, c'est **Cloudflare Tunnel**.

### Installer cloudflared (une seule fois)
- Windows : ouvre PowerShell et tape `winget install --id Cloudflare.cloudflared`
- (ou télécharge `cloudflared.exe` sur le site de Cloudflare)

### Créer le lien (à chaque session de jeu)
Laisse `npm start` tourner, ouvre un **2ᵉ** terminal et tape :

```
cloudflared tunnel --url http://localhost:4321
```

Cloudflare affiche une URL du type :

```
https://quelque-chose-aleatoire.trycloudflare.com
```

➡️ **Copie ce lien et envoie-le à tes amis.** Ils l'ouvrent dans leur navigateur,
cliquent **🌐 EN LIGNE**, et rejoignent ton salon avec le **code à 4 lettres**.

> Pas envie d'installer cloudflared ? Alternative 100 % `npx` (un peu plus capricieuse,
> page de confirmation au 1ᵉʳ accès) : `npx localtunnel --port 4321`

---

## 3) Déroulé d'une partie en ligne

1. **Toi (hôte)** : clique **🌐 EN LIGNE → CRÉER UN SALON**. Note le **code** (ex. `YPM4`).
2. **Tes amis** : ouvrent le lien, **EN LIGNE → REJOINDRE**, entrent le code + leur pseudo.
3. Quand tout le monde est là (2 à 8 joueurs), **l'hôte** choisit la durée (et 2v2 si 4 joueurs)
   puis clique **COMMENCER**.
4. Chacun voit **sa propre main** et ne joue **qu'à son tour**. À la fin, l'hôte peut relancer.

---

## Notes
- Le jeu ne fonctionne que **tant que ton PC et le serveur tournent** (et le tunnel ouvert).
- Le serveur est **autoritaire** : impossible de tricher, les mains adverses sont cachées.
- Le port par défaut est **4321** (modifiable avec la variable d'environnement `PORT`).
- Les modes **local (hot-seat)** et **Gamble** restent dispo sans serveur (ouvre `index.html`),
  mais **EN LIGNE nécessite `npm start`**.
