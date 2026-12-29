# Plan : Reproduction fidèle de app.qlyo.fr

**Source** : exploration manuelle de https://app.qlyo.fr (compte `difebo3069@obcma.com`, Propriétaire déjà connecté)
**Complexité** : Grande (9 pages à implémenter/améliorer)

## Restatement des exigences

Reproduire exactement l'UI et l'UX du site de référence `app.qlyo.fr` dans le projet local `/Users/lqcen/craft/qlyo-reconstruction`, en commençant par : Calendrier, Interventions, Clients, Véhicules, Prestations, Devis, Factures, Dépenses, et en conservant la cohérence avec les modules déjà implémentés.

L'utilisateur est déjà authentifié sur le site de référence (pas de page de connexion à répliquer — le compte est actif).

## État actuel du projet

| Page | Statut | Gap avec la référence |
|------|--------|----------------------|
| `/` Dashboard | Implémenté | OK |
| `/calendrier` | Implémenté (table mensuelle simple) | Grille de jours, vues Mois/Semaine/Jour/Agenda, boutons .ics/Rendez-vous/Aujourd'hui/Précédent/Suivant |
| `/interventions` | Implémenté (table simple) | Searchbox "Référence…", filtre par statut, bouton "Nouvelle", CTA quand vide |
| `/clients` | Implémenté (Zod, 28 règles) | Tabs Tous/Particuliers/Pros, searchbox "Nom, société, email, téléphone…" |
| `/vehicules` | Implémenté | Filtre par gabarit, searchbox "Immatriculation, marque, modèle…" |
| `/prestations` | Implémenté (17 prestations) | Affichage détaillé par catégorie (EXTÉRIEUR/INTÉRIEUR/COMPLET), coût, marge %, prix par type véhicule, boutons Désactiver/Dupliquer/Modifier |
| `/devis` | Implémenté | Searchbox "Numéro…", filtre par statut, bouton Voir les archives |
| `/factures` | Manquant | Nouveau module : Nouvelle facture, searchbox, filtre statut, archives, CTA quand vide |
| `/depenses` | Implémenté | Charges fixes mensuelles, tabs Ponctuelles/Frais fixes |
| `/parametres` | Implémenté (Équipe) | OK |

## Patterns à miroir (déjà validés par `npx next build` 0 erreurs)

| Catégorie | Source | Pattern |
|-----------|--------|---------|
| Layout | `src/app/layout.tsx`, `src/components/layout/app-shell.tsx` | `<AppShell title="X" breadcrumb={[...]}>` avec `<Providers>{children}</Providers>` |
| Data access | `src/app/interventions/page.tsx` | `createClient()`, `useToast()`, `supabase.from("table").select("*")`, `mounted` guard, `toast` pour erreurs |
| Validation | `src/app/clients/page.tsx` | `z.object({...})` + `safeParse` avant insert/update |
| UI primitives | `src/components/ui/card.tsx`, `input.tsx`, `label.tsx`, `select.tsx`, `toast.tsx` | shadcn-style composants, `cn()` from `@/lib/utils` |
| Build check | `npx next build` | Doit retourner "Errors: 0 / Warnings: 0" |

## Fichiers à changer

| File | Action | Why |
|------|--------|-----|
| `src/app/calendrier/page.tsx` | UPDATE | Grille de jours cliquables, navigation mois/semaine/jour/agenda, boutons .ics/Rendez-vous/Aujourd'hui/Précédent/Suivant |
| `src/app/interventions/page.tsx` | UPDATE | Ajouter searchbox "Référence…", filtre par statut, bouton "Nouvelle", CTA quand vide |
| `src/app/clients/page.tsx` | UPDATE | Ajouter tabs Tous/Particuliers/Pros, searchbox "Nom, société, email, téléphone…" |
| `src/app/vehicules/page.tsx` | UPDATE | Ajouter filtre par gabarit, searchbox "Immatriculation, marque, modèle…" |
| `src/app/prestations/page.tsx` | UPDATE | Affichage détaillé par catégorie, coût, marge %, prix par type véhicule, boutons Désactiver/Dupliquer/Modifier |
| `src/app/devis/page.tsx` | UPDATE | Ajouter searchbox "Numéro…", filtre par statut, bouton Voir les archives |
| `src/app/factures/page.tsx` | CREATE | Nouveau module : Nouvelle facture, searchbox, filtre statut, archives, CTA quand vide |
| `src/app/depenses/page.tsx` | UPDATE | Charges fixes mensuelles, tabs Ponctuelles/Frais fixes |

## Plan par phase

### Phase 1 : Calendrier (`/calendrier`)
- Remplacer la table mensuelle par une grille de jours (boutons jour comme sur la référence)
- Ajouter vues Mois / Semaine / Jour / Agenda
- Ajouter boutons : .ics, Rendez-vous, Aujourd'hui, Précédent, Suivant
- Afficher le mois courant (ex: "décembre 2026")
- **Validate** : `npx next build` → 0 erreurs

### Phase 2 : Interventions (`/interventions`)
- Ajouter bouton "Nouvelle" en haut
- Ajouter searchbox "Référence…"
- Ajouter combobox "Filtrer par statut" (Tous les statuts)
- CTA "Nouvelle intervention" quand la liste est vide
- **Validate** : `npx next build` → 0 erreurs

### Phase 3 : Clients (`/clients`)
- Ajouter tabs Tous / Particuliers / Pros
- Ajouter searchbox "Nom, société, email, téléphone…"
- **Validate** : `npx next build` → 0 erreurs

### Phase 4 : Véhicules (`/vehicules`)
- Ajouter searchbox "Immatriculation, marque, modèle…"
- Ajouter combobox "Filtrer par gabarit" (Tous les gabarits)
- **Validate** : `npx next build` → 0 erreurs

### Phase 5 : Prestations (`/prestations`)
- Ajouter boutons Catalogue / Nouvelle prestation
- Afficher catégorie (EXTÉRIEUR / INTÉRIEUR / COMPLET) sous le titre
- Afficher coût, marge € et marge %
- Afficher prix par type de véhicule (Moto, Break, Berline, SUV/4×4, Citadine, Monospace, Utilitaire)
- Boutons Désactiver / Dupliquer / Modifier par prestation
- **Validate** : `npx next build` → 0 erreurs

### Phase 6 : Devis (`/devis`)
- Ajouter searchbox "Numéro…"
- Ajouter combobox "Filtrer par statut" (Tous les statuts)
- Ajouter bouton Voir les archives
- **Validate** : `npx next build` → 0 erreurs

### Phase 7 : Factures (`/factures`) — nouveau module
- Créer `src/app/factures/page.tsx`
- Bouton "Nouvelle facture", searchbox "Numéro…", filtre par statut, Voir les archives
- CTA "Nouvelle facture" quand vide
- **Validate** : `npx next build` → 0 erreurs

### Phase 8 : Dépenses (`/depenses`)
- Afficher "CHARGES FIXES MENSUELLES" avec montant
- Ajouter tabs Ponctuelles / Frais fixes
- **Validate** : `npx next build` → 0 erreurs

## Dépendances

- Aucune nouvelle dépendance npm nécessaire (zod, supabase, shadcn-ui déjà présents)
- Toutes les pages réutilisent `AppShell`, `createClient`, `useToast`, les ui primitives existantes
- L'ordre des phases est indépendant sauf Factures (nouveau) qui suit le pattern Devis

## Risques

| Risk | Likelihood | Mitigation |
|------|-----------|------------|
| RLS bloque l'insert/sélect sur nouvelles tables (factures) | Medium | Vérifier que la table `factures` existe dans les migrations ; sinon ajouter une migration |
| Table `factures` absente du schéma | Medium | Auditer `supabase/migrations/` avant d'écrire la page Factures |
| Régression sur pages déjà buildées | Low | Relancer `npx next build` après chaque phase |

## Acceptation

- [ ] Plan validé par l'utilisateur (oui/proceed)
- [ ] Chaque phase implémentée et `npx next build` → 0 erreurs
- [ ] UI correspond visuellement au site de référence (mêmes boutons, searchbox, filtres, tabs, libellés FR)
- [ ] TDD appliqué sur la nouvelle page Factures (tests écrits avant code)

---

**WAITING FOR CONFIRMATION**: Proceed with this plan? (yes/no/modify)
