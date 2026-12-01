# ShinyHunt — choix techniques et guide du projet

## 1. Objectif

ShinyHunt transpose le projet pédagogique de tableau de restaurant et de chat en une application de chasse aux Pokémon chromatiques. Un dresseur peut suivre ses rencontres, calculer une probabilité théorique, annoncer une trouvaille et échanger dans dix salons. Les mots de passe et les messages ne sont jamais conservés dans le navigateur comme source de vérité : l’API valide et persiste les données.

## 2. Organisation du dépôt

```text
apps/
  api/          API NestJS, Socket.IO et schéma Prisma
  web/          Interface React/Vite et configuration Nginx
packages/
  shared/       Schémas Zod et contrats communs front/API
docker-compose.yml
rapport.md
```

Le dépôt est un monorepo npm. `@shiny/shared` est compilé avant l’API et le front ; les deux applications utilisent les mêmes contrats de validation plutôt que de recopier leurs règles.

## 3. Technologies et responsabilités

| Technologie | Emplacement | Rôle |
|---|---|---|
| React + TypeScript + Vite | `apps/web` | Landing page, authentification, compteur, annonces et chat |
| NestJS | `apps/api/src` | API HTTP, authentification, logique métier et passerelle Socket.IO |
| Socket.IO | `apps/api/src/chat/chat.gateway.ts`, `apps/web/src/App.tsx` | Chat bidirectionnel et salons |
| Zod | `packages/shared/src/index.ts` | Contrats des comptes, messages, trouvailles et identifiants de salons |
| PostgreSQL + Prisma 7 + `pg` adapter | `apps/api/prisma/schema.prisma`, `apps/api/prisma.config.ts` | Comptes, messages et annonces persistés |
| Docker Compose | `docker-compose.yml` | Démarrage coordonné de PostgreSQL, API et site |
| Nginx | `apps/web/nginx.conf` | Site statique et proxy HTTP/WebSocket vers l’API |

Le port hôte du site n’est pas fixé : Docker choisit un port local disponible et ne publie que l’interface de loopback. PostgreSQL et l’API restent uniquement sur le réseau interne Compose. Pour découvrir l’adresse du site après le démarrage, lancer `docker compose port web 80` ; l’URL affichée (par exemple `http://127.0.0.1:49153`) peut être ouverte dans le navigateur.

### Authentification et sécurité

- L’inscription impose un nom de dresseur unique et un mot de passe de 10 à 72 caractères.
- Le mot de passe est **haché** avec bcrypt (12 tours) ; il n’est pas chiffré réversiblement.
- L’API signe un JWT de session et le place dans un cookie `HttpOnly`, `SameSite=Lax`, limité à sept jours. En production, le cookie est également `Secure`.
- Les routes de chasse et la connexion Socket.IO vérifient la session côté serveur. Les données d’identité des messages viennent du compte authentifié, pas du client.
- `JWT_SECRET` doit contenir au moins 32 caractères et est fourni par l’environnement, jamais codé en dur.
- Les données entrantes sont validées avec Zod côté client pour l’ergonomie et revalidées côté serveur pour la sécurité.

Cette base est adaptée à une démonstration pédagogique. Pour une mise en production exposée, ajouter notamment une limitation de débit des tentatives de connexion et des envois, une politique de sauvegarde/restauration, une journalisation supervisée et une stratégie CSRF adaptée à l’hébergement choisi. En déploiement, le front et l’API sont servis sous la même origine par Nginx.

L’audit npm courant signale aussi une vulnérabilité ReDoS dans `effect@3.20.0`, dépendance transitive du CLI Prisma utilisée par le service ponctuel de migration. Ce CLI n’est pas livré dans l’image de l’API exposée ; la dépendance sera à mettre à jour dès qu’une version Prisma compatible le corrige.

## 4. Fonctionnement métier et temps réel

### Compteur et probabilité

Le compteur React démarre à zéro, s’incrémente de 1 ou 5, décrémente sans passer sous zéro et peut être réinitialisé. Le taux est initialisé à `1/8192` et propose des boutons de preset pour les taux classiques `1/8192` et `1/4096`, tout en permettant une saisie personnalisée sous la forme `numérateur/dénominateur` (par exemple `1/256`). Pour `n` rencontres indépendantes et une probabilité `p` par rencontre, l’interface affiche :

```text
P(au moins une trouvaille) = 1 - (1 - p)^n
```

Il s’agit d’une estimation, pas d’une garantie de résultat ; chaque rencontre est modélisée comme un essai indépendant.

### Annonces par long polling HTTP

Quand un membre valide une trouvaille, `POST /api/hunts` vérifie les champs et enregistre le Pokémon, le nombre de rencontres, le taux et le dresseur dans PostgreSQL. L’interface de chaque membre connecté maintient ensuite `GET /api/hunts/updates?after=<id>` ouverte. L’API interroge les annonces persistées, répond dès qu’il y en a de nouvelles ou au bout de 20 secondes, puis le navigateur relance immédiatement la requête. Le premier appel charge les vingt annonces les plus récentes ; les suivants reprennent après le dernier identifiant reçu.

Ce choix permet de montrer explicitement le modèle requête-réponse et la reconnexion du long polling. Le serveur vérifie la base périodiquement pendant l’attente : c’est simple et durable, mais plus coûteux qu’un système de notification PostgreSQL lorsque le nombre de clients augmente. Un curseur d’identifiant évite de dépendre de l’ordre d’arrivée réseau. Chaque instance peut lire le même historique en base ; le délai de détection est au plus proche de l’intervalle de vérification (une seconde), hors latence réseau.

### Chat Socket.IO et salons

Les dix salons sont déclarés dans `ROOM_LIST` dans le package partagé. À la connexion, la passerelle Nest vérifie le cookie de session. `chat:join` contrôle l’identifiant du salon, rejoint la salle Socket.IO et envoie ses 100 messages les plus récents, lus en ordre chronologique. `chat:message` valide le contenu (1–1000 caractères), prend le nom d’auteur du compte connecté, persiste le message puis le diffuse à la salle. Un nouvel arrivant retrouve donc les messages précédents même après une déconnexion ou un redémarrage de l’API.

L’historique est chargé par lots de 100 messages : l’interface permet de remonter progressivement jusqu’au premier message conservé. Les salons sont ouverts à tout compte inscrit ; il n’existe pas de rôles ni de salons privés dans ce périmètre.

## 5. Initialiser le projet

### Prérequis

- Docker Desktop récent avec Docker Compose v2 ; ou, pour le mode local, Node.js 22+ et PostgreSQL 16+.
- Un navigateur moderne.

### Démarrage conseillé avec Docker

À la racine du dépôt :

1. Copier `.env.example` vers `.env`.
2. Remplacer `JWT_SECRET` par une valeur aléatoire d’au moins 32 caractères. Sous PowerShell, par exemple :

   ```powershell
   [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
   ```

3. Vérifier que `POSTGRES_PASSWORD` et le mot de passe inclus dans `DATABASE_URL` restent cohérents si vous les modifiez. Compose construit lui-même l’URL interne de base à partir de ces variables.
4. Construire et démarrer les services :

   ```powershell
   docker compose up --build
   ```

5. Trouver le port web choisi automatiquement :

   ```powershell
   docker compose port web 80
   ```

6. Ouvrir dans le navigateur l’adresse affichée, par exemple `http://127.0.0.1:49153`. Le service ponctuel `api-migrate` attend que PostgreSQL soit prêt et applique le schéma Prisma avant le démarrage de l’API ; l’image d’exécution de l’API ne contient pas les outils de développement/migration.

Pour arrêter les conteneurs sans supprimer les données :

```powershell
docker compose down
```

Pour réinitialiser volontairement la base locale et ses comptes/messages/trouvailles :

```powershell
docker compose down -v
```

### Démarrage local sans conteneur applicatif

PostgreSQL doit être démarré localement et le `.env` doit contenir un `DATABASE_URL` correspondant à votre instance, `JWT_SECRET` (32 caractères minimum), `API_PORT=4000`, `WEB_ORIGIN=http://localhost:5173` et `NODE_ENV=development`. En dehors de Docker, le serveur API et Vite utilisent ces ports de développement par défaut ; vérifiez leur disponibilité avant de démarrer plusieurs projets simultanément.

Pour generer le JWT_SECRET : 

```
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
$jwtSecret = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
$envPath = Join-Path (Get-Location) '.env'
$content = [IO.File]::ReadAllText($envPath)
$content = [regex]::Replace($content, '(?m)^JWT_SECRET=.*$', "JWT_SECRET=$jwtSecret")
[IO.File]::WriteAllText($envPath, $content, [Text.UTF8Encoding]::new($false))
docker compose up --build -d
```

```powershell
npm install
npm run db:push
npm run dev
```

L’interface est disponible à [http://localhost:5173](http://localhost:5173). Vite transmet `/api` et `/socket.io` à l’API sur le port 4000. Arrêter PostgreSQL ou la commande de développement met fin aux processus locaux.

## 6. Identité visuelle

L’interface utilise une palette blanche et noire, avec le rouge comme accent principal inspiré des Poké Balls : actions, états actifs, compteurs et illustrations. Un bouton accessible permet de passer du thème clair au thème sombre ; la préférence est mémorisée dans le navigateur. Les surfaces, textes, bordures et contrastes s’adaptent à chaque thème.

## 7. Parcours de démonstration

1. Créer deux comptes dans deux navigateurs ou profils privés.
2. Dans le tableau de chasse, essayer `+1`, `+5`, la décrémentation, la remise à zéro, les presets `1/8192` et `1/4096`, ainsi qu’un taux personnalisé `1/256`.
3. Envoyer un message dans un salon, puis rejoindre ce salon avec le second compte ; l’historique doit apparaître.
4. Déclarer une trouvaille depuis un compte ; l’annonce est enregistrée et apparaît sur l’autre tableau via le long polling.
5. Redémarrer l’API sans supprimer le volume PostgreSQL : les messages et annonces sont toujours présents.

## 8. Limites et suites possibles

- L’API suppose une seule origine configurée et une instance applicative simple ; pour plusieurs instances Socket.IO, ajouter un adaptateur partagé (par exemple Redis) et une gestion explicite de la présence.
- La boucle de long polling effectue une vérification base de données par seconde et par requête en attente. Un `LISTEN/NOTIFY`, un broker ou une file d’événements serait préférable sous charge élevée.
- La création de compte est ouverte, sans vérification d’adresse e-mail ni procédure de récupération de mot de passe.
- Le compteur de rencontres reste local à la page et n’est pas sauvegardé comme session de chasse ; seule une annonce validée est persistée.
- L’historique du chat est actuellement limité aux 100 derniers messages par salon côté interface ; une pagination est une évolution naturelle.
- Une configuration HTTPS et des secrets dédiés à l’environnement sont nécessaires pour tout déploiement public.
