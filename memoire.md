# Mémoire du Projet SaaS "Bon Appétit" - Gestion Multi-Restaurants

Ce document constitue le journal de bord et la mémoire technique du projet **Bon Appétit**. Il récapitule l'architecture, l'état d'avancement étape par étape, les règles de sécurité et les fonctionnalités implémentées.

---

## 1. Identité et Charte du Produit

- **Nom de l'application** : Bon Appétit (mis à jour dans `index.html`, `vite.config.ts`, manifeste PWA et tous les composants).
- **Contexte & Localisation** : Togo (Devise : FCFA / XOF, Téléphone : `+228`, Noms togolais : Lomé, Koffi Mensah, Komlan Agbeko, Saveurs de Lomé, Chez Maman Bénédicte).
- **Thème clair** : Blanc épuré (`#FFFFFF`) avec rouge plat (`#DC2626`). Pas de dégradé violet/bleu IA, pas d'effet de lueur.
- **Thème sombre** : Noir profond (`#0D0D0D` / `#121212`) avec rouge vif net en accent (sans halo ni flou).
- **Politique images** : Aucune génération d'image par IA. Upload uniquement de fichiers réels via Supabase Storage.
- **Design & Proportions** : Typographie compacte, fine et élégante (`text-xs`, `text-sm`), conteneurs proportionnés (`max-w-xl`, `max-w-md`), fond `#141414` et bordures `#262626` épurées en mode sombre.

---

## 2. Architecture & Niveaux de Cloisonnement

### Niveau 1 : Super Admin ("Master") — VALIDÉ & AFFINÉ
- **Email** : `emmanuelkyojuro@gmail.com` (créé manuellement dans Supabase Auth > Add User).
- **Accès** : `/login` → détection automatique → redirection `/master`.
- **Cloisonnement strict** : Ne peut pas accéder à `/admin`.
- **Interface** : Header compact, 4 cartes métriques épurées, tableau des restaurants affiné, modales rapides d'ajout, suspension et suppression en cascade.

### Niveau 2 : Dashboard Restaurant (Tenant) — VALIDÉ & AFFINÉ
- **Accès** : `/login` → inscription ou connexion → `/admin`.
- **Isolation Multi-Tenants** : RLS PostgreSQL par `owner_id = auth.uid()`.
- **Fonctionnalités** : Menu CRUD par catégories avec upload d'images réelles et toggle direct, Commandes temps réel avec carillon sonore Web Audio, Historique avec export CSV, Paramètres en 5 rubriques avec sous-pages dédiées compactes, QR Code haute définition téléchargeable et imprimable format chevalet.

### Niveau 3 : PWA Client (Scan QR Code) — VALIDÉ & TERMINÉ
- **Accès** : `/client/:slug` (accessible directement par scan sans compte).
- **Installation PWA** : Android natif (`beforeinstallprompt`) + tutoriel visuel Safari iOS.
- **Menu Public** : Bannière restaurant avec logo officiel, onglets de catégories togolaises, recherche, gestion du stock, barre flottante du panier en direct.
- **Commande & Réservation Binaire** :
  - *Déjà sur place* : Sélection numéro de table (1 à 30) + nom optionnel.
  - *Pas encore arrivé* : Nom complet + **Téléphone togolais obligatoire (`+228`)** + créneau d'arrivée.
  - **Bouton Annuler la commande en cours** : Présent directement à côté du bouton de validation.
- **Suivi & Annulation** : Timeline d'avancement en temps réel (*En attente ➔ En cuisine ➔ Prête ➔ Servie*), bouton d'annulation de commande pour le client tant qu'elle est en attente.
- **Barre de Navigation Basse Mobile (4 Onglets)** :
  1. Menu (`/client/:slug`)
  2. Notifications (`/client/:slug/notifications`) avec alertes et badge Realtime
  3. Historique (`/client/:slug/orders`)
  4. Paramètres (`/client/:slug/settings`) avec bascule de thème et contact restaurant

---

## 3. Historique d'Avancement par Étape

### ✅ Étape 1 : Système Master & Cloisonnement (TERMINÉE)
- [x] Formulaire unifié `/login` avec détection automatique du rôle Master.
- [x] Dashboard Master avec métriques compactes, ajout manuel avec mot de passe initial, suspension avec motif obligatoire, suppression en cascade sécurisée.
- [x] Remplacement intégral de "Los Amigos" par "Bon Appétit".
- [x] Localisation Togo intégrale (FCFA, `+228`, spécialités togolaises).

---

### ✅ Étape 2 : Complément du Dashboard Restaurant (TERMINÉE)
- [x] Menu complet : CRUD, upload photos réelles (`menu-images`), toggle direct disponibilité, catégories togolaises.
- [x] Commandes en temps réel : pipeline 6 statuts, carillon Web Audio API sur nouvelle commande, alertes visuelles.
- [x] Historique : filtres période/statut/recherche, statistiques en direct, export CSV UTF-8 BOM.
- [x] Paramètres épurés : menu 5 rubriques avec sous-pages dédiées, upload logo officiel, QR Code avec impression chevalet.
- [x] Livraison : section dédiée avec statut "Bientôt disponible".

---

### ✅ Étape 3 : PWA Client (TERMINÉE)
- [x] **Composant d'installation PWA (`PWAInstallBanner.tsx`)** : support Android natif + modal guide iOS Safari.
- [x] **Menu Public (`ClientMenuPage.tsx`)** : bannière restaurant avec logo officiel, onglets catégories, recherche en direct, cartes de plats avec photos réelles, toggle rupture, barre flottante du panier sticky.
- [x] **Commande Binaire & Annulation (`ClientCartPage.tsx`)** : flux Déjà sur place vs Pas encore arrivé (avec téléphone `+228` obligatoire), bouton Annuler côte à côte avec Commander.
- [x] **Suivi & Historique (`ClientOrdersPage.tsx`)** : timeline en direct (*Reçue ➔ En cuisine ➔ Prête ➔ Servie*), bouton d'annulation de commande pour le client tant que la commande est en attente.
- [x] **Centre de Notifications Client (`ClientNotificationsPage.tsx`)** : alertes et notifications en direct lors des changements de statut.
- [x] **Paramètres Client (`ClientSettingsPage.tsx`)** : thème Clair/Sombre, coordonnées restaurant, bouton d'appel direct togolais.
- [x] **Navigation Basse 4 Onglets (`ClientLayout.tsx`)** : Menu, Notifications, Historique, Paramètres avec badge dynamique.
- [x] **Compilation** : `npm run build` validé avec **0 erreur**.

---

## 4. Règles Absolues (Rappel)

- **`memoire.md` doit être actualisé à chaque étape** sans exception.
- Aucune image IA générée. Upload réel uniquement.
- Pas de glow / halo. Rouge plat (#DC2626 clair, rouge vif sombre).
- Pas d'emojis dans les titres H1/H2.
- Tous les exemples de données sont réalistes et togolais.
