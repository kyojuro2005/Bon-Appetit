# Los Amigos - Plateforme de gestion restaurant

PWA TypeScript pour la gestion et la commande en restaurant.

## Fonctionnalités

### Administrateur (gestion)
- **Dashboard** : aperçu du restaurant et du menu
- **Commandes** : suivi en temps réel (en attente, prêt, validé)
- **Analyse** : statistiques journalières et graphiques
- **Menu** : CRUD des plats (image, nom, description, prix FCFA)
- **Historique** : journal des actions
- **Personnalisation** : thème, verrouillage, code QR client
- **Notifications** : récapitulatif des alertes
- **Compte** : déconnexion

### Client (via QR code)
- Accès sans compte
- Installation PWA
- Consultation du menu et commande
- Heure d'arrivée prévue
- Suivi de commande en temps réel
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
