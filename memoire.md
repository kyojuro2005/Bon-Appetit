# Mémoire de Gestion & Feuille de Route — SaaS "Bon Appétit"

> **Document de Référence & Journal de Bord Technique**  
> **Dernière mise à jour** : 24 Novembre 2026  
> **Statut global du build** : [Validé] (`npm run build` — 0 erreur TypeScript, 0 erreur Vite)

---

## 1. Vue d'Ensemble & Identité du Projet

**Bon Appétit** est une plateforme SaaS multi-restaurants conçue spécifiquement pour l'écosystème de restauration en Afrique de l'Ouest, avec un ancrage prioritaire au **Togo**.  
Elle répond aux besoins opérationnels quotidiens des restaurateurs (prise de commande sans contact via QR Code, transmission directe en cuisine, encaissement, suivi en temps réel) tout en offrant une supervision centralisée pour l'administrateur de la plateforme (Super Admin / Master).

### Charte & Principes Fondamentaux (Point de Vérité)
- **Localisation Togo intégrale** :
  - Devise financière : **FCFA (XOF)** formatée avec séparateurs de milliers.
  - Indicatif téléphonique par défaut : **`+228`**.
  - Opérateurs de paiement togolais : **Mixx by Yas (Togocom)**, **Moov Money (Flooz)**, Carte bancaire (Visa/Mastercard) et Espèces.
  - Exemples et données de démonstration ancrés dans la réalité togolaise (Lomé, spécialités culinaires locales : Ayimolou, Fufu, Djenkoumé, Gboma Dessi, Tchoukoutou).
- **Sobriété Visuelle & Identité Gastronomique Chaleureuse (Anti-Clichés IA)** :
  - **Palette Officielle Inspirée du Terroir & de la Gastronomie** :
    - `#F26A1B` : Orange terracotta épicé (couleur d'accentuation principale).
    - `#FFB26B` : Pêche mandarine douce (accents secondaires et survols).
    - `#FFE6C7` : Crème douce / vanille (surfaces chaudes et conteneurs).
    - `#8A6F5A` : Brun terre / café chaud (typographie contrastée et bordures nobles).
    - `#FAF6F1` : Fond écru / lin chaud (remplace le blanc pur froid en mode clair).
  - **Thème Clair** : Fond écru chaud (`#FAF6F1`), cartes blanches nettes, typographie stone contrastée, accent terracotta `#F26A1B`.
  - **Thème Sombre** : Ambiance feutrée café nuit (`#12100E`), surfaces `#1A1715`, bordures fines `#2C2622`, accent terracotta `#F26A1B`.
  - **Bannissement des artefacts IA** : Aucun dégradé violet/indigo vers bleu, aucun fond "aurora", pas de glassmorphism flouté artificiel, pas d'effets de halo/glow lumineux.
  - **Politique stricte « Zéro Émoji »** : Aucun caractère émoji dans l'interface, les formulaires ou le code. Utilisation exclusive d'icônes vectorielles professionnelles (Lucide React) et de badges sobres.
  - **Politique d'images réelles & Gastronomie raffinée** : Bannissement strict des images générées par IA. Gestion exclusive de photos réelles et valorisation d'une cuisine gastronomique sobre allant des spécialités africaines aux mets européens.

---

## 2. État des Lieux : Ce qui est Déjà Implémenté ("Ce qu'il y a")

L'application est structurée selon un cloisonnement strict en trois niveaux d'accès distincts :

```
┌─────────────────────────────────────────────────────────────┐
│                   PLATEFORME BON APPÉTIT                    │
├──────────────────────────────┬──────────────────────────────┤
│ NIVEAU 1 : SUPER ADMIN       │ /master                      │
│ (Supervision SaaS totale)    │ emmanuelkyojuro@gmail.com    │
├──────────────────────────────┼──────────────────────────────┤
│ NIVEAU 2 : TENANT RESTAURANT │ /admin                       │
│ (Gestion opérationnelle)     │ RLS: owner_id = auth.uid()   │
├──────────────────────────────┼──────────────────────────────┤
│ NIVEAU 3 : CLIENT FINAL PWA  │ /client/:slug                │
│ (Scan QR Code sans compte)   │ Session locale anonyme       │
└──────────────────────────────┴──────────────────────────────┘
```

---

### 2.1. Niveau 1 — Espace Super Admin ("Master")
Accessible via `/login` avec détection automatique du compte `emmanuelkyojuro@gmail.com` et redirection vers `/master`.
- **Cloisonnement étanche** : Interdiction technique et redirection si le Master tente d'accéder directement au dashboard opérationnel d'un restaurant (`/admin`).
- **Dashboard de Supervision (`MasterDashboardPage`)** :
  - 4 métriques globales compactes : Total restaurants, Actifs, Suspendus, En période d'essai (*Trial*).
  - Barre de recherche et filtrage multi-critères (nom, responsable, email, téléphone `+228`, slug, statut).
  - **Supervision des Abonnements & Échéances en Temps Réel** :
    - Affichage de la formule souscrite (Essai Découverte 14j, Mensuel, Trimestriel, Annuel).
    - Calcul en direct des jours restants avant expiration.
    - Badges d'état d'urgence : *Actif*, *Alerte J-5*, *Grâce 3j*, *Bloqué Paywall*, *Suspendu*.
    - Date de fin d'abonnement formatée en français.
  - **Prolongation Manuelle 1-Clic (`extendRestaurantSubscriptionByMaster`)** :
    - Modale Master permettant de prolonger un abonnement (+14 jours essai, +30 jours / 1 mois, +90 jours / trimestre, +365 jours / 1 an).
    - Déblocage instantané d'un compte bloqué sans exiger de paiement immédiat.
  - **Création manuelle de restaurant (`createRestaurantByMaster`)** : Création conjointe du compte Supabase Auth et de l'enregistrement `restaurants` via client isolé sans déconnecter la session Master active.
  - **Suspension / Réactivation** : Bascule immédiate de l'état `is_active` avec saisie obligatoire d'un motif de suspension enregistré en base.
  - **Suppression en cascade sécurisée** : Nettoyage relationnel complet (commandes, articles, logs, notifications) avec confirmation explicite.
- **Paramètres Master (`MasterSettingsPage`)** :
  - Bascule du thème d'affichage Super Admin (Clair / Sombre).
  - Tableau de bord des habilitations, statut de sécurité PostgreSQL RLS et audit d'architecture.

---

### 2.2. Niveau 2 — Espace Restaurateur ("Tenant Admin")
Accessible via `/login` pour les propriétaires de restaurants avec authentification Supabase Auth et isolation des données via Row Level Security (`owner_id = auth.uid()`).
- **Tunnel d'Inscription & Authentification Sécurisée (`LoginPage.tsx`)** :
  - Connexion rapide email / mot de passe pour les gérants de restaurant et le compte Master.
  - **Flux de Récupération de Mot de Passe Oublié (`ResetPasswordPage.tsx` — `/reset-password`)** :
    - Option « Mot de passe oublié ? » intégrée sur la page de connexion.
    - Saisie et vérification de l'adresse email avec envoi automatique du lien sécurisé de confirmation Supabase Auth.
    - Page dédiée de réinitialisation `/reset-password` interceptant le token de récupération Supabase :
      - Saisie du nouveau mot de passe avec confirmation et affichage/masquage sécurisé.
      - Enregistrement immédiat comme mot de passe par défaut du compte (`supabase.auth.updateUser`).
      - Notification de succès et redirection vers la connexion.
  - **Onboarding Progressif en 4 Étapes (`RestaurantOnboardingModal.tsx`)** :
  - **Étape 1 : Responsable** (Nom complet du gérant, email pro, mot de passe et confirmation).
  - **Étape 2 : Établissement & Localisation** (Nom de l'établissement, slogan avec badge *Facultatif*, description culinaire, localisation au Togo avec détection GPS automatique `navigator.geolocation`, ville, quartier et repère visuel).
  - **Étape 3 : Réception des Encaissements Clients Multi-Canaux** :
    - Moyen principal : Mixx by Yas Togocom, Moov Flooz ou Carte bancaire.
    - **Ajout dynamique de numéros de secours (2ᵉ, 3ᵉ, 4ᵉ et 5ᵉ coordonnées)** : Possibilité d'ajouter plusieurs numéros de secours avec bouton `+` et suppression unitaire.
    - **Préservation permanente de l'option Carte Bancaire** : Les 3 opérateurs (Mixx, Flooz, Carte Bancaire) restent accessibles sur chaque coordonnée de réception et les données de carte ne s'effacent jamais.
  - **Étape 4 : Choix de la Formule SaaS — Présentation Horizontale & Avantages** :
    - Grille horizontale de 4 colonnes côte à côte (sur modale élargie `max-w-6xl`) avec avantages détaillés sous chaque offre (qualité, durée, support, économie).
    - **Formule Trimestrielle mise en avant comme [RECOMMANDÉ]** (badge terracotta prominent, bordure et anneau d'accentuation, 40 000 FCFA avec économie de 5 000 FCFA).
    - Essai gratuit 14 jours à 0 FCFA sans carte requise, Mensuel à 15 000 FCFA / mois, et Annuel à 100 000 FCFA / an (-80 000 FCFA d'économie).
- **Protection & Coupure Automatique d'Accès (Paywall Admin — `AdminLayout.tsx`)** :
  - **Bannière d'Alerte J-5** : Notifie automatiquement le gérant dans son dashboard 5 jours avant la fin de validité pour anticiper son renouvellement.
  - **Période de Grâce de 3 Jours** : Dès la date d'échéance dépassée, bandeau d'alerte rouge d'urgence accordant 3 jours de tolérance pour régulariser.
  - **Paywall Bloquant Automatique** : Passé les 3 jours de grâce, verrouillage de toutes les fonctionnalités opérationnelles avec écran d'interruption et sélection de formule pour réactivation immédiate par Mobile Money ou Carte.
- **Tableau de bord (`DashboardPage`)** :
  - 5 indicateurs opérationnels du jour : Commandes du jour, Commandes en attente, Commandes validées, Chiffre d'affaires du jour en FCFA, et **Satisfaction client moyenne (Note globale sur 5 + nombre d'avis)**.
  - **Module d'Avis & Retours Clients Récents** : Visualisation en direct des retours d'expérience déposés par les clients avec note en étoiles, extrait de commentaire, date et badge « Commande vérifiée ».
- **Gestion des Commandes en Direct (`OrdersPage`)** :
  - Pipeline de commande complet en 6 statuts (`pending`, `preparing`, `ready`, `served`, `validated`, `reported`).
  - **Module d'Encaissement & Badges de Paiement Multi-Canal (`PaymentBadge.tsx`)** :
    - Statut de règlement sur chaque ticket : `[Mixx by Yas Payé]`, `[Flooz Payé]`, `[Carte Payée]`, ou `[À régler à table]`.
    - Bouton d'action directe pour le caissier / serveur : *"Encaisser (Cash)"*.
    - Suivi de la référence de transaction.
  - **Gestion Audio Discrète & Silencieuse par Défaut** :
    - Son désactivé par défaut (`soundEnabled = false`) pour préserver le calme en salle et en cuisine.
    - Suppression des bips sur les changements d'état et validations de paiement.
    - Bouton haut-parleur dans la barre d'outils permettant d'activer manuellement les alertes sonores si souhaité.
- **Gestion du Menu & Promotions (`MenuPage`)** :
  - CRUD complet des plats avec photos réelles via Supabase Storage.
  - **Catalogue & Base de Données Gastronomique Hybride (`FoodCatalogModal.tsx`)** :
    - *Large éventail de spécialités* : Spécialités togolaises (Ayimolou, Fufu, Djenkoumé, Gboma Dessi, Ablo, Kom, Tilapia braisé, Alloco, Tchitchinga...), Fast-food & Street food (Burgers gourmets, Cheeseburgers, Shawarmas poulet/bœuf, Pizzas Reine/Margherita/4 Fromages, Tacos, Paninis, Frites croustillantes...), Plats principaux & Pâtes (Spaghetti sautés, Bolognaise, Riz sauté au poisson, Riz au gras/Jollof, Poulet DG...), Entrées fraîches (Salade César, Avocat crevettes, Nems, Samoussas...), Boissons & Bières locales (Pils locale du Togo, Awooyo, Beaufort, Coca, Fanta, Jus de Bissap, Gingembre, Baobab, Mojito...), et Desserts (Crêpes chocolat, Glaces, Fondant, Tiramisu, Salade de fruits, Botokoin).
    - *Connexion API en direct* : Intégration transparente aux APIs ouvertes TheMealDB et TheCocktailDB (`foodApi.ts`) permettant la recherche en direct de milliers de recettes et cocktails internationaux.
    - *Personnalisation intégrale avant ajout (`CustomizeCatalogItemModal.tsx`)* : Lorsqu'un restaurateur clique sur un repas, il peut modifier librement le **nom de l'article**, ajuster la **description et les ingrédients**, choisir sa **catégorie**, et **fixer son propre prix de vente en FCFA** avant validation sur son menu.
    - *Création sur-mesure de A à Z (`CreateCustomDishModal.tsx`)* : Si le restaurateur ne trouve pas son bonheur dans le catalogue existant ou via la recherche API en ligne, il dispose d'un bouton direct **« Créer un plat sur-mesure »** pour ajouter son propre plat de toutes pièces avec :
      - Téléversement direct de la photo réelle du plat depuis son appareil (JPG, PNG, WebP jusqu'à 5 Mo) stockée automatiquement dans Supabase Storage (`menu-images`).
      - Nom du plat personnalisé.
      - Catégorie de rattachement (Plats principaux, Spécialités togolaises, Entrées, Boissons, Desserts).
      - Prix de vente fixé en FCFA.
      - Description commerciale et liste détaillée des ingrédients.
      - Option de mise en vente immédiate sur le menu client.
      - Intégration instantanée dans le menu du restaurant et conservation dans la session du catalogue avec le badge distinctif **« Votre création »**.
  - Module Promotions : remises %, prix barrés et bandeau d'annonces visible sur le menu client.
- **Paramètres Unifiés & Plein Écran (`SettingsPage`)** :
  - *Fusion Compte & Paramètres* : Intégration de la rubrique « Mon Compte & Identifiants » directement dans les paramètres (profil gérant, email, établissement, rôle et déconnexion sécurisée). Suppression du lien doublon "Compte" dans la barre latérale. Redirection automatique de `/admin/account` vers `/admin/settings?section=account`.
  - *Refonte Visuelle Épurée sur Fond Blanc* : Fond blanc pur (`bg-white`), suppression intégrale des cadres arrondis et des lignes horizontales. Les icônes professionnelles sont sans aucun bord (flottantes et directes). Les rubriques s'affichent de façon fluide et moderne, sans flèches ni mention « Ouvrir », avec survol doux. L'encadré d'information inutile dans l'onboarding a également été retiré pour un parcours immédiat et limpide.
  - *Sous-pages dédiées interactives* : Chaque rubrique s'ouvre en pleine largeur avec bouton de retour « Retour aux paramètres ».
  - *Abonnement & Facturation SaaS* : Visualisation du plan en cours, date d'échéance, alerte J-5, période de grâce, et sélection horizontale des 3 formules de renouvellement avec avantages et mise en avant de la formule Trimestrielle.
  - *Réception des Encaissements Clients* : Mixx by Yas, Flooz et Carte Bancaire avec coordonnées réelles (titulaire, numéro 16 chiffres, date d'expiration, CVV).
  - *Informations générales, Localisation GPS, Logo, Thème, Verrouillage caisse, et QR Code chevalet*.

---

### 2.3. Niveau 3 — PWA Client (Commande sur Smartphone)
Accessible instantanément par scan du QR Code à l'adresse `/client/:slug` sans création de compte requise.
- **Installation Progressive Web App (PWA)** :
  - Support Android natif via l'événement `beforeinstallprompt`.
  - Modale interactive guidée pour l'installation sur Apple Safari iOS ("Sur votre écran d'accueil").
  - Fichiers `manifest.webmanifest`, Service Worker généré par `vite-plugin-pwa`, mode `standalone`.
- **Menu Public Interactif (`ClientMenuPage`)** :
  - Bannière de l'établissement avec logo officiel, badge d'état, quartier/repère togolais et bouton direct « Itinéraire » vers Google Maps.
  - **Badge de Réputation & Avis Clients Vérifiés** : Affichage de la note moyenne étoilée (ex: Note 4.9 · 12 avis) dans la bannière d'en-tête avec modale interactive permettant aux clients de lire les retours d'expérience des autres convives.
  - **Bannière d'annonces & Promotions du chef** : Bandeau chaleureux paramétré par le restaurateur pour mettre en avant les plats du jour ou réductions spéciales.
  - Onglets horizontaux de catégories avec compteur d'articles et filtre spécial « En promo ».
  - Recherche instantanée par mot-clé.
  - Cartes de plats avec visuels réels, prix remisés barrés avec badge d'économie en %, et affichage clair des articles indisponibles.
  - Barre flottante sticky du panier affichant le total et le nombre d'articles en temps réel.
- **Système de Commande & Paiements In-App Intégrés (`ClientCartPage` + `PaymentModal.tsx`)** :
  - Gestion d'un panier persistant via **Zustand** (`cartStore.ts`).
  - Séparation en 2 modes opérationnels étanches :
    1. **Déjà sur place** :
       - Sélection directe du numéro de table (1 à 30).
       - Nom du client (optionnel).
       - Choix libre du mode de règlement : **Espèces au serveur** (après dégustation) OU **Paiement mobile immédiat** (T-Money, Flooz, Carte bancaire).
    2. **Pas encore arrivé (Précommande)** :
       - Nom complet obligatoire.
       - **Numéro de téléphone togolais obligatoire (`+228`)**.
       - Choix du créneau d'arrivée estimé (dans 15 min, 30 min, 60 min, ou heure personnalisée).
       - **Paiement immédiat requis** : Pour garantir la préparation des plats avant l'arrivée et prémunir le restaurant contre les no-shows.
  - **Modale de Paiement Mobile Money & Carte (`PaymentModal.tsx`)** :
    - Prise en charge de **T-Money (Togocom)**, **Moov Money Flooz** et **Carte Visa/Mastercard**.
    - Simulation interactive réaliste adaptée au contexte togolais : invitation push USSD / code secret sur mobile, validation OTP 3D Secure pour cartes bancaires.
    - Génération automatique d'une référence de transaction unique (`TMG-...`, `FLZ-...`, `CB-...`) et passage instantané au statut `paid`.
  - Champ libre d'instructions pour la cuisine (cuisson, sans piment, allergies).
  - **Bouton d'annulation de commande** positionné directement à côté du bouton de validation.
- **Suivi des Commandes en Temps Réel (`ClientOrdersPage`)** :
  - Isolation des commandes du client via son `client_session_id` local unique.
  - **Badge de statut de paiement en temps réel** avec affichage de la référence de transaction.
  - **Timeline visuelle à 4 étapes en direct** :
    $$\text{Reçue (En attente)} \longrightarrow \text{En cuisine} \longrightarrow \text{Prête} \longrightarrow \text{Servie}$$
  - **Module d'Avis Client Vérifié Intégré** :
    - Dès qu'une commande passe au statut `served` (servie) ou `validated` (clôturée), un bandeau interactif invite le client à partager son ressenti : *« Votre repas vous a plu ? Donnez votre avis »*.
    - Modale de notation conviviale avec sélecteur interactif de 1 à 5 étoiles dorées, appréciation textuelle contextuelle (*« Exceptionnel ! »*, *« Très bon moment »*...), nom optionnel et commentaire libre.
    - Enregistrement immédiat dans la table `restaurant_reviews` avec rattachement à la commande (`order_id`) et marquage `is_verified: true`.
    - Sauvegarde locale anti-doublon dans le `localStorage` pour éviter de solliciter plusieurs fois pour la même commande.
  - **Bouton d'annulation par le client** : Actif et fonctionnel tant que la commande est au statut `pending` (En attente).
- **Centre d'Alertes Client (`ClientNotificationsPage`)** :
  - Notification sonore et visuelle lors du passage d'étape de la commande.
- **Paramètres Client (`ClientSettingsPage`)** :
  - **Sélecteur Multilingue Intégré (Français / Anglais)** : Choix de la langue de navigation avec cartes tactiles et drapeaux, mémorisé via le store Zustand persistant `languageStore.ts`.
  - Bascule du thème clair/sombre pour le confort de lecture du client.
  - Fiche de contact du restaurant avec bouton d'appel direct togolais en 1 clic (`tel:+228...`).
- **Moteur Multilingue Réactif (`languageStore.ts` + `translations.ts` + `LanguageSelector.tsx`)** :
  - Support instantané du Français (`fr`) et de l'Anglais (`en`) sans rechargement de page.
  - Composant `LanguageSelector` disponible en format compact (pilule `FR | EN` avec icône globe) dans l'en-tête client (`ClientLayout`), dans la barre latérale restaurateur (`AdminLayout`), et dans les en-têtes de pages (`AdminPageHeader`).
  - Traduction intégrale des statuts de commandes (*Received, Cooking, Ready, Served, Completed*), du panier, de la recherche, des avis clients et des options de commande.
- **Barre de Navigation Basse Mobile (Mobile Bottom Bar — `ClientLayout`)** :
  - 4 onglets ergonomiques au pouce : Menu, Notifications (avec pastille rouge temps réel), Commandes, Paramètres.

---

### 2.4. Infrastructure de Données & Sécurité (Supabase)
- **Tables PostgreSQL** :
  - `restaurants` : Identité, gérant, téléphone, géolocalisation (quartier, ville, repère, latitude, longitude), bannière promotionnelle, statut d'abonnement, suspension, PIN de verrouillage.
  - `menu_items` : Plats, catégories, prix en FCFA, prix promotionnel barré, badge promo, disponibilité, URL image.
  - `orders` : Commandes, mode, session client, montant total, heure d'arrivée, statut enum.
  - `order_items` : Lignes d'articles rattachées à la commande.
  - `restaurant_reviews` : Avis clients vérifiés (restaurant_id, order_id, customer_name, rating 1-5, comment, is_verified, created_at).
  - `activity_logs` : Journal d'audit des actions administratives.
  - `notifications` : Alertes restaurants.
- **Sécurité RLS (Row Level Security)** :
  - Cloisonnement strict multi-tenants : chaque restaurateur n'a accès qu'à ses propres tables (`owner_id = auth.uid()`).
  - Fonction `is_master()` permettant la supervision globale pour le Super Admin.
  - Politiques publiques restreintes pour la consultation des menus et la création de commandes par les clients.
- **Buckets Storage** :
  - `menu-images` (Photos des plats).
  - `restaurant-logos` (Logos des restaurants).
  - Politiques RLS actives limitant les téléversements aux utilisateurs authentifiés.

---

## 3. Matrice de ce qu'on Doit Faire ("To-Do & Feuille de Route")

Voici les chantiers techniques et fonctionnels classés par ordre de priorité opérationnelle :

| Priorité | Chantier | Complexité | Impact Business | Statut |
| :--- | :--- | :---: | :---: | :---: |
| **P1** | Intégration Paiements Mobile Money Togo (T-Money / Flooz) | Moyenne | [Critique] | À concevoir |
| **P2** | Module Livraison & Attribution Coursiers (`DeliveryPage`) | Élevée | [Majeur] | À implémenter |
| **P3** | Gestion Avancée des Tables & QR Code Unique par Table | Faible | [Important] | À faire |
| **P4** | Impression Tickets Thermiques Cuisine (58mm / 80mm ESC/POS) | Moyenne | [Important] | À faire |
| **P5** | Notifications Web Push (VAPID) & Alertes SMS Locales | Moyenne | [Important] | À faire |
| **P6** | Optimisation Bundle (Code-Splitting / Dynamic Imports) | Faible | [Performance] | À faire |
| **P7** | Facturation SaaS & Automatisation des Abonnements | Élevée | [Monétisation] | Prévu |

---

### Détail des Chantiers à Réaliser

#### Chantier 1 : Paiements Mobile Money Togo (T-Money / Moov Flooz)
- **Constat actuel** : Les commandes sont enregistrées sans paiement préalable ; le règlement se fait uniquement en caisse à table.
- **À implémenter** :
  - Connexion à une passerelle de paiement opérant au Togo (PayGate Global Togo, FeexPay, ou CinetPay).
  - Support natif de **T-Money (Togocom)** et **Moov Money Flooz**.
  - Possibilité pour le restaurateur d'activer ou désactiver le paiement obligatoire avant préparation.
  - Webhook de confirmation de paiement mettant automatiquement à jour le statut de la commande.

#### Chantier 2 : Rendre le Module Livraison Opérationnel (`DeliveryPage`)
- **Constat actuel** : La page `DeliveryPage.tsx` est un écran d'attente "Bientôt disponible".
- **À implémenter** :
  - Côté client (`ClientCartPage`) : Ajout d'un 3ᵉ mode de commande : *Livraison à domicile/bureau* (saisie de l'adresse, quartier de Lomé, repère visuel, géolocalisation GPS).
  - Côté restaurant (`OrdersPage` / `DeliveryPage`) :
    - Gestion des frais de livraison par zones/quartiers de Lomé (ex: Hedzranawoé, Agoè, Bè, Tokoin, Baguida).
    - Attribution manuelle ou automatique d'une commande à un coursier.
  - Interface dédiée ou lien mobile pour le livreur avec confirmation de remise.

#### Chantier 3 : Gestion Avancée de Salle & QR Code Unique par Table
- **Constat actuel** : Le numéro de table est un simple sélecteur générique de 1 à 30 choisi par le client.
- **À implémenter** :
  - Configuration de la salle dans `SettingsPage` : définition des zones (Terrasse, Salle Climatisée, VIP) et des numéros/noms de tables réels.
  - **Génération de QR Codes individualisés par table** (ex: URL `https://bonappetit.tg/client/saveurs-de-lome?table=12`).
  - À l'ouverture du lien, le champ table est verrouillé et pré-rempli automatiquement, évitant toute erreur de saisie du client.
  - Vue synoptique de la salle en direct (Plan de table avec statut : *Libre*, *Commande en cours*, *Addition demandée*).

#### Chantier 4 : Impression des Bons de Cuisine & Additions
- **Constat actuel** : Seul le QR code chevalet dispose d'un bouton d'impression navigateur.
- **À implémenter** :
  - Génération de bons de commande compacts prêts pour imprimantes tickets thermiques (largeurs 58mm et 80mm).
  - Styles CSS `@media print` optimisés pour masquer les éléments superflus de navigation.
  - Déclenchement automatique de l'impression dès validation de la commande en cuisine.
  - Option d'impression de l'addition détaillée pour le client en fin de repas.

#### Chantier 5 : Notifications Push Mobiles (Web Push) & SMS
- **Constat actuel** : Les notifications sonores et visuelles dépendent d'un onglet de navigateur actif.
- **À implémenter** :
  - Mise en place du protocole Web Push API (Service Worker + clés VAPID) pour réveiller le téléphone du restaurateur même écran éteint.
  - Passerelle SMS togolaise (ou Twilio / Africa's Talking) pour envoyer un SMS automatique de confirmation au client lors de sa commande pré-réservée :  
    *"Votre commande chez Saveurs de Lomé est validée. Elle sera prête à 13h15."*

#### Chantier 6 : Optimisation des Performances & Code-Splitting
- **Constat actuel** : Le bundle JavaScript principal généré par Vite pèse 1 073 kB (avertissement de taille > 500 kB).
- **À implémenter** :
  - Découpage par routes avec `React.lazy()` et `Suspense` pour charger séparément l'espace Client (`/client/*`), l'espace Restaurant (`/admin/*`) et l'espace Master (`/master/*`).
  - Réduction drastique du temps de premier chargement (FCP) pour les clients sur smartphones avec connexion 3G/4G modeste au Togo.

#### Chantier 7 : Système de Facturation SaaS & Automatisation Master
- **Constat actuel** : Les statuts d'abonnement (`trial`, `active`, `suspended`, `cancelled`) sont modifiés manuellement par le Master.
- **À implémenter** :
  - Période d'essai automatique de 14 jours dès inscription.
  - Compte à rebours dans le header restaurateur.
  - Page de paiement d'abonnement mensuel/annuel pour le gérant.
  - Suspension automatisée avec motif par défaut en cas d'expiration sans renouvellement.

---

## 4. Règles d'Or & Conventions de Développement

1. **Actualisation Systématique** : Tout changement structurel, ajout de page ou modification de table Supabase doit être répercuté dans le présent fichier `memoire.md`.
2. **Intégrité Visuelle** : Respect strict du document `imperatif/point_de_verite_site_web.txt`. Pas de styles génériques IA, typographies adaptées, contrastes soignés.
3. **Respect de la Localisation** : Toujours utiliser le format de prix togolais (`1 500 FCFA`), l'indicatif téléphonique `+228`, et valider les formats de dates en français (`fr`).
4. **Vérification de Compilation** : Avant chaque validation, exécuter `npm run build` afin de s'assurer de l'absence totale d'erreurs TypeScript et de bundling.
5. **Bannissement des Émojis et Tirets Quadratins** : Utilisation exclusive d'icônes vectorielles professionnelles (Lucide React) et de séparateurs standards (`:`, `-`). Bannissement total des étoiles et couronnes typées décoratives ou emojis.
6. **Politique RLS pour l'Onboarding** : L'insertion de restaurants lors de l'inscription bénéficie de la politique PostgreSQL `Allow restaurant creation on signup` (`WITH CHECK (true)`), garantissant la création du restaurant même si la session auth est en cours d'initialisation, tandis que la consultation et modification restent strictement restreintes à `owner_id = auth.uid()` ou au Master.
7. **Configuration Supabase Auth 'Confirm email' & Gestion des Inscriptions** : Dans Supabase (*Authentication > Providers > Email*), il est recommandé de désactiver *Confirm email* pour fluidifier le tunnel d'onboarding (accès direct au tableau de bord sans blocage de confirmation). Quand *Confirm email* est actif et qu'un email est déjà présent en base, Supabase renvoie `identities: []` ; l'application intercepte désormais ce cas pour éviter l'erreur de clé étrangère PostgreSQL `restaurants_owner_id_fkey`.
8. **Fond Blanc Pur & Quotas SMTP Supabase** :
   - Le fond de l'espace d'administration et de tous les modules (Dashboard, Commandes, Menu, Historique, Notifications, Livraison, Paramètres) est en blanc pur (`bg-white` / `#FFFFFF`) avec bordures sobres `border-gray-200`.
   - L'erreur `email rate limit exceeded` est déclenchée par le plafond strict de Supabase Free (max 3-4 e-mails/heure sur le SMTP partagé). Elle est interceptée avec un message explicite et se débloque définitivement via la configuration d'un Custom SMTP (Resend, Brevo, SendGrid ou Gmail) dans *Project Settings > Authentication > SMTP Settings*.
9. **Page Tarifs & Cycle Fin d'Essai (14j + 2j de sursis silencieux = 16j)** :
   - Ajout de l'onglet **Tarifs** (`/admin/pricing` via `PricingPage.tsx`) dans le menu de gauche affichant uniquement les 3 formules payantes (Mensuel, Trimestriel, Annuel).
   - **Jours 14 à 16 (Sursis silencieux)** : À chaque connexion après la fin des 14 jours, une page impérative s'affiche pour demander le choix d'un abonnement (sans mentionner les 2 jours supplémentaires) avec une croix (`X`) permettant de la fermer temporairement.
   - **Après le 16e jour** : Verrouillage complet de l'espace restaurant (navigation et contenu masqués) avec le message *« Votre compte a été suspendu. Veuillez choisir un abonnement. »* jusqu'à souscription.
10. **Intégration SasPay (Paiements réels SaaS) & Personnalisation Image Catalogue** :
   - **Catalogue Menu** : `CustomizeCatalogItemModal.tsx` permet désormais de modifier ou remplacer l'image par défaut du catalogue (téléversement vers Supabase Storage `menu-images` ou rétablissement de l'image par défaut).
   - **SasPay Backend (Supabase Edge Functions)** : `saspay-create-payment`, `saspay-verify-payment` et `saspay-webhook` (vérification HMAC SHA-256 sur corps brut, `Idempotency-Key`, table `subscription_payments`, activation unique sur `SUCCESS`). La clé `SASPAY_API_KEY` reste strictement côté serveur (Supabase Secrets).
11. **Modales Responsive & PWA Post-Inscription** :
   - `Modal.tsx` et `FoodCatalogModal.tsx` : Centrage et défilement interne (`max-h-[92vh] sm:max-h-[88vh]`, corps `overflow-y-auto`) afin qu'aucune modale ne déborde sur petits écrans ou ordinateurs portables.
   - `public/manifest.json` + `PwaInstallPrompt.tsx` + `pwaStore.ts` : Capture de l'événement `beforeinstallprompt` et affichage automatique d'une invite d'installation PWA (PC, Android, iOS) immédiatement après la création d'un compte restaurant.
   - Navigation rapide horizontale sur mobile/tablette (`AdminLayout.tsx`) pour accéder à l'ensemble des sections (Tarifs, Analyse, Historique, Livraison) sans débordement horizontal.
12. **Paiements Clients Filtrés, Dashboard Temps Réel & 5 Onglets Clients** :
   - `ClientCartPage.tsx` & `PaymentModal.tsx` : Correction du bug `Invalid time value` sur le champ heure précise (`HH:mm`), filtrage strict des moyens de paiement selon la configuration du restaurant (`getRestaurantPaymentChannels` grise et désactive les canaux non configurés), suppression du USSD au profit de SasPay (Encaissement + Décaissement auto via Fixie `FIXIE_URL`), mode « Sur place » simplifié sans section paiement, et sécurité anti-fraude stricte (validation uniquement sur `SUCCESS` serveur).
   - `DashboardPage.tsx` & `AnalyticsPage.tsx` : Écoute temps réel (`subscribeToOrders`) et comptabilisation immédiate dans `Validées` et `Revenus du jour` dès que la commande passe au statut `ready`, `served` ou `validated`.
   - `ClientLayout.tsx`, `ClientOrdersPage.tsx`, `visitedRestaurantsStore.ts` & `cartStore.ts` : Navigation client à 6 onglets (*Restaurants*, *Menu*, *Mes commandes*, *Notifications*, *Historique*, *Paramètres*) avec tiroir latéral gauche mémorisant en privé les restaurants scannés sur l'appareil et isolation stricte du panier par `restaurant_id`.
13. **Décaissements Cumulatifs SasPay par Restaurant (Seuil >= 2 500 FCFA)** :
   - Les petites commandes clients (ex: 1 000 FCFA, 1 500 FCFA) sont encaissées normalement sans exiger de minimum côté client.
   - Dans `order_payments` (`supabase/schema.sql`), les colonnes `payout_batch_id` et les statuts `QUEUED` / `PROCESSING` permettent d'isoler et cumuler les montants `net_amount` strictement par `restaurant_id`.
   - Dans `saspay-verify-order-payment` et `saspay-webhook`, dès que la somme des paiements `QUEUED` d'un même `restaurant_id` atteint ou dépasse `2 500` FCFA (`MIN_PAYOUT_XOF = 2500`), un lot atomique (`payout_batch_id`) est verrouillé (`PROCESSING`) et déclenche un unique appel `POST /payouts/initialize/` (via proxy Fixie `FIXIE_URL` et `Idempotency-Key: payout-batch-<uuid>`) vers le `recipient_phone` du restaurant.
14. **Durcissement Sécurité Complet (RLS, SasPay, XSS, Storage, CSP)** :
   - **PostgreSQL & RLS** (`supabase/schema.sql`) : Suppression des lectures/insertions publiques sur `restaurants`, `orders`, `order_items` et `restaurant_reviews`. Création de la RPC vitrine filtrée `get_public_restaurant_by_slug` (sans `Security Definer View`), des triggers serveur `enforce_restaurant_insert_defaults` et `protect_restaurant_privileged_fields` (anti-contournement d'abonnement), et des 4 RPCs `SECURITY DEFINER` (`create_onsite_order`, `get_client_orders`, `cancel_client_order`, `create_verified_review`).
   - **Storage & Uploads** : Cloisonnement par dossier `${restaurant_id}` (`(storage.foldername(name))[1]`), restriction MIME images (`jpeg`/`png`/`webp`/`gif`, max 5 Mo) dans Storage et `api.ts`.
   - **Edge Functions SasPay** : CORS restreint (`https://bon-appetit-n8e1.onrender.com` + dev local), vérification d'appartenance dans `saspay-verify-payment`, validation stricte montant/devise (`XOF`), disponibilité des plats, contrôle d'erreur `.insert()`, anti-spam par session, et conservation atomique de `payout_batch_id` en cas d'erreur réseau incertaine.
   - **Frontend & Render** : Échappement HTML anti-XSS dans `printQR`, masquage des cartes (`maskCardNumber`), correction de l'étape 4 payante dans `RestaurantOnboardingModal.tsx`, validation de session dans `ResetPasswordPage.tsx`, et en-têtes CSP / sécurité (`index.html`, `public/_headers`, `render.yaml`).
