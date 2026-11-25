# Bon Appétit — Plateforme de Gestion Restaurant & Commande en Ligne

PWA TypeScript conçue pour la restauration en Afrique de l'Ouest (Togo).
Identité visuelle gastronomique chaleureuse : palette Terracotta, Pêche, Crème et Café.

## Fonctionnalités

### Administrateur (gestion restaurant)
- **Onboarding progressif en 4 étapes** : création guidée du compte responsable, informations de l'établissement avec géolocalisation GPS Togo native, configuration des numéros de réception Mobile Money (Mixx by Yas, Moov Flooz) avec numéro de secours, et choix de la formule d'abonnement.
- **Abonnements SaaS & Facturation** :
  - Formules au Togo : Essai Découverte (14 jours offerts, 0 FCFA), Mensuelle (15 000 FCFA), Trimestrielle (40 000 FCFA), Annuelle (100 000 FCFA).
  - Alertes automatiques d'échéance à J-5 pour anticiper le renouvellement.
  - Période de grâce de 3 jours après échéance sans coupure de service.
  - Paywall bloquant automatique avec réactivation instantanée par Mobile Money ou Carte bancaire.
- **Dashboard** : aperçu du restaurant, indicateurs clés du jour et module de satisfaction client (note globale sur 5 et derniers avis vérifiés)
- **Commandes** : suivi en temps réel (en attente, prêt, validé) avec badges de paiement Mobile Money / Espèces et bouton d'encaissement direct
- **Analyse** : statistiques journalières et graphiques
- **Menu & Promotions** : CRUD des plats, prix promotionnels, remises % et bannières d'annonces
- **Avis & Réputation** : consultation des retours et commentaires des clients ayant commandé
- **Historique** : journal des actions
- **Localisation & GPS** : quartier togolais, repère visuel et coordonnées Google Maps
- **Internationalisation** : sélecteur de langue bilingue (FR / EN) dans la barre latérale et l'en-tête
- **Personnalisation** : thème, verrouillage, code QR client
- **Notifications** : récapitulatif des alertes
- **Compte** : déconnexion

### Super-Admin Master (`/master`)
- Supervision centralisée de la flotte de restaurants multi-tenants.
- Suivi en temps réel des formules d'abonnements, dates d'échéance et statuts (Actif, Alerte J-5, Grâce 3j, Bloqué Paywall, Suspendu).
- Prolongation manuelle d'abonnement en 1 clic (+14 jours, +30 jours, +90 jours, +365 jours).
- Création manuelle, suspension motivée et suppression sécurisée en cascade.

### Client (via QR code)
- Accès sans compte
- Installation PWA
- Consultation du menu et commande
- Localisation du restaurant et itinéraire direct Google Maps en 1 clic
- Heure d'arrivée prévue
- Suivi de commande en temps réel
- **Paiements In-App intégrés** : T-Money (Togocom), Moov Money Flooz, Carte bancaire (Visa/Mastercard) et Espèces à table
- **Multilingue (FR / EN)** : bascule instantanée Français / Anglais
- **Avis clients vérifiés** : notation 1 à 5 étoiles dorées et commentaires déposés une fois la commande servie
- Historique personnel
- Thème clair/sombre

## Stack

- React 19 + TypeScript + Vite
- Tailwind CSS 4
- Supabase (auth, base de données, realtime, storage)
- Zustand (état local)
- Recharts (graphiques)
- Lucide React (icônes)

## Installation

```bash
npm install
cp .env.example .env
# Renseigner VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY
```

## Configuration Supabase

1. Exécuter `supabase/schema.sql` dans l'éditeur SQL Supabase
2. Créer un bucket Storage `menu-images` (public)
3. Activer Realtime sur la table `orders`

## Développement

```bash
npm run dev
```

## Build production

```bash
npm run build
```

## Structure

```
src/
  components/   # UI réutilisable
  config/       # Configuration (variables d'environnement)
  hooks/        # Hooks React
  lib/          # Utilitaires et client Supabase
  pages/        # Pages admin et client
  services/     # Couche API Supabase
  stores/       # État global Zustand
  types/        # Types TypeScript
```
