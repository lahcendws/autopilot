# E3.6 — Première interface et design system

## Résumé

Livrable de la phase **E3.6 : Première interface et design system** pour l'application DetailFlow. Une page d'accueil (tableau de bord) responsive est construite à partir d'un en-tête, d'une barre latérale réductible et de données de démonstration statiques. Aucune page Supabase n'est interrogée ; aucun formulaire métier fonctionnel n'est créé.

## Fichiers créés

| Chemin | Rôle |
|---|---|
| `src/components/layout/sidebar.tsx` | Barre latérale de navigation (logo textuel "DetailFlow", 11 items, état actif, repliable, profil en bas) |
| `src/components/layout/header.tsx` | En-tête : titre, fil d'Ariane, champ de recherche désactivé, notifications avec compteur, action principale contextuelle désactivée |
| `src/features/dashboard/demo-data.ts` | Données fictives (démonstration) : indicateurs financiers, interventions du jour, activité récente, évolution financière, raccourcis |
| `docs/e3-6-ui-foundation.md` | Ce document |

## Fichiers modifiés

| Chemin | Modification |
|---|---|
| `src/app/page.tsx` | Remplacement de la page d'accueil par défaut Next.js par le tableau de bord DetailFlow (responsive, intègre Sidebar + Header + demo-data) |

`src/app/layout.tsx`, `src/app/globals.css`, `next.config.ts`, `package.json`, `.env.local`, `supabase/` n'ont **pas** été modifiés.

## Organisation du code

- `src/components/layout/` : composants de mise en page (sidebar, header)
- `src/features/dashboard/` : logique et données de la page d'accueil
- `src/app/page.tsx` : page d'accueil, client component, utilise `useState` pour le sélecteur de période et l'état de la sidebar

## Palette et identité (DetailFlow, indépendante de Qlyo)

- Navigation : bleu nuit (`#0f1e33`)
- Actions / accents : bleu turquoise (`#2dd4bf` et `#0f9488`)
- Cartes : blanc (`#ffffff`) / zinc-900 en sombre
- Fond : gris clair (`bg-zinc-50`) / noir en sombre
- Texte : contrasté, niveaux de gris z-ink
- Aucune ombre portée, aucun dégradé, disposition aérée

## Routes disponibles

| Route | Page | Statut |
|---|---|---|
| `/` | Tableau de bord | Créé (démo) |
| `/calendrier` | Calendrier | Naviguable, pas de page |
| `/interventions` | Interventions | Naviguable, pas de page |
| `/clients` | Clients | Naviguable, pas de page |
| `/vehicules` | Véhicules | Naviguable, pas de page |
| `/prestations` | Prestations | Naviguable, pas de page |
| `/devis` | Devis | Naviguable, pas de page |
| `/factures` | Factures | Naviguable, pas de page |
| `/depenses` | Dépenses | Naviguable, pas de page |
| `/statistiques` | Statistiques | Naviguable, pas de page |
| `/paramètres` | Paramètres | Naviguable, pas de page |

Seule `/` est rendue ; les autres sont des cibles de lien dans la sidebar et les raccourcis, sans page associée pour l'instant.

## Validations effectuées

- `npm run lint` : 0 erreur, 0 avertissement (sur tous les fichiers créés/modifiés)
- `npm run build` : OK
- L'identité visuelle est distincte de Qlyo (pas de copie d'identifiants visuels protégés, pas de ressources Qlyo)

## Fonctionnalités non développées (à venir)

- Pages des autres routes (calendrier, interventions, clients, véhicules, prestations, devis, factures, dépenses, statistiques, paramètres)
- Formulaires métier fonctionnels (création/édition de client, véhicule, devis, facture…)
- Requêtes Supabase (données réelles, authentification, RLS)
- Recherche et notifications réellement fonctionnelles
- Sélecteur de période persistant
- Graphique d'évolution financière évolué

## Contraintes respectées

- Pas de modification de la configuration Supabase, du `.env.local` ou des migrations
- Aucun utilisateur ou donnée créé dans Supabase
- Pas de formulaire métier fonctionnel
- Aucune donnée Supabase interrogée — `demo-data.ts` uniquement
- Identité propre : DetailFlow, palette dédiée, pas de copie Qlyo
- `@phosphor-icons/react` utilisé pour les icônes
- Aucune librairie dupliquée installée