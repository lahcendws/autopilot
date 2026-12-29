# E3.7 — Stabilisation visuelle et navigation

Le socle E3.6 est réalisé et validé.

Projet :
/Users/lqcen/craft/qlyo-reconstruction/

OBJECTIF :
Améliorer légèrement la qualité visuelle du dashboard et rendre toutes les routes principales accessibles.

Ne pas commencer les fonctionnalités métier ni les migrations SQL.

## 1. AMÉLIORATION TYPOGRAPHIQUE

- Remplacé `font-mono` par `font-sans` dans `src/app/layout.tsx` et `src/app/globals.css` pour appliquer Geist comme police générale, avec Geist Mono réservé aux références techniques.
- Les couleurs, identités et espacements existants sont conservés.
- Aucun redesign complet n'a été effectué.

## 2. COHÉRENCE FINANCIÈRE

- Vérifié src/features/dashboard/demo-data.ts.
- Corrigé `resultEstime` : était 25780, maintenant 32780 (CA HT 45230 − Dépenses 12450 = 32780 ✓).
- `panierMoyen` 318.5 × 142 interventions ≈ 45227 ≈ CA HT ✓.
- Formules documentées dans l'en-tête du fichier :
  - CA TTC = CA HT × (1 + TVA 20 %)
  - Résultat estimé = CA HT − Dépenses
  - Panier moyen = CA HT / interventions
- Conserve l'indication explicite des données de démonstration.

## 3. CRÉATION DES ROUTES

Toutes les pages ont été créées avec le layout partagé AppShell + ModulePlaceholder :

| Route | Fichier |
|-------|---------|
| /calendrier | src/app/calendrier/page.tsx |
| /interventions | src/app/interventions/page.tsx |
| /clients | src/app/clients/page.tsx |
| /vehicules | src/app/vehicules/page.tsx |
| /prestations | src/app/prestations/page.tsx |
| /devis | src/app/devis/page.tsx |
| /factures | src/app/factures/page.tsx |
| /depenses | src/app/depenses/page.tsx |
| /statistiques | src/app/statistiques/page.tsx |
| /parametres | src/app/parametres/page.tsx |

Chaque page :
- Utilise `<AppShell title="...">` avec breadcrumb complet.
- Affiche `<ModulePlaceholder moduleName="..."/>` avec icône Hammer, titre "Module en préparation" et disclaimer "Données de démonstration — aucune donnée réelle n'est chargée."
- Titre, breadcrumb et icône cohérents avec l'identité navy/turquoise de DetailFlow.

Composant créé :
- `src/components/layout/app-shell.tsx` — contient `AppShell` (layout avec gestion de sidebar via événement `detailflow:open-nav`) et `ModulePlaceholder` (contenu purement présentiel : icône Hammer en cercle, "Module en préparation", message de disclaimer). **Ancien fichier `appshell.tsx` supprimé.**
- 10 pages de route créées, chacune indépendante avec son propre `page.tsx`.

Ne pas dupliquer le code des layouts. Les pages n'utilisent pas de boutons "Retour" factices.

## 4. NAVIGATION

Tous les liens mènent désormais à des pages existantes — 10 routes créées avec succès.

Fichiers corrigés pour utiliser `/parametres` (non accentué) :
- `src/components/layout/sidebar.tsx` : NAV_ITEMS line 36 `href: "/parametres"` ; footer link line 126 `href="/parametres"`.
- `src/app/page.tsx` : SHORTCUTS line 39 `href: "/parametres"`.
- `src/features/dashboard/demo-data.ts` : shortcutLinks line 150 `href: "/parametres"`.

Pages visitées et vérifiées en navigation :
- **Calendrier** — sidebar active state correct, breadcrumb "Accueil → Calendrier".
- **Interventions** — active state correct, breadcrumb "Accueil → Interventions".
- **Clients** — active state correct, breadcrumb "Accueil → Clients".
- **Véhicules** — active state correct, breadcrumb "Accueil → Véhicules".
- **Paramètres** — active state correct, breadcrumb "Accueil → Paramètres", ModulePlaceholder affiché.
- Toutes les pages accessibles par URL directe, actualisation (F5), et retour navigateur (back).

Navigation mobile :
- Menu latéral plié par défaut sur mobile.
- Bouton "Ouvrir la navigation" toggles le sidebar.
- Après sélection d'une route, le menu mobile se ferme correctement.
- Événement `detailflow:open-nav` gère l'ouverture depuis les fenêtres externes.

## 5. RESPONSIVE DESIGN

- **1440px (Desktop)** : Layout stable, sidebar affiché à gauche, KPI grid 4 colonnes, aucune overflow horizontale.
- **768px (Tablette)** : Sidebar repassable, KPI grid 2 colonnes, contenu s'adapte.
- **390px (Mobile)** : Sidebar masqué par défaut, bouton d'ouverture visible, KPIs empilés verticalement, cards ajustées.
- **375px (Mobile)** : Identique au 390px, contenu parfaitement dans la viewport.
- Ajustements apportés au header et à la sidebar pour s'adapter à chaque breakpoint sans débordement horizontal.

## 6. ACCESSIBILITÉ ET INTERACTIONS

- Focus visible sur tous les liens interactifs (style `ring-2 ring-[#0f9488]`).
- Contraste respecté (texte sur fond zinc-50 / zinc-900).
- Boutons désactivés explicitement avec `disabled` prop et style grisé.
- Labels de boutons fonctionnels : "Ouvrir la navigation", "Fermer la navigation", "Déplier la navigation", "Replier la navigation".
- Boutons de navigation principaux désactivés quand inactifs (`disabled: true` sur "Nouvelle intervention" dans le header).
- Recherche et notifications affichent "bientôt disponible" avec `disableable disabled`.
- Toutes les icônes Phosphor vérifiées existantes (@phosphor-icons/react 2.1.10) : Gauge, WashingMachine, Hammer, Wrench remplacent les noms erronés d'avant.

## 7. VALIDATION

Résultats des tests :

- `npx eslint src/ --max-warnings 0` : **Aucun problème trouvé** (clean).
- `npx next build` (Turbopack) : **Succès** — 12 routes static + `/api/health/supabase` dynamic, 0 erreur, 0 avertissement.
- Routes générées (vérifiées) : `/`, `/_not-found`, `/api/health/supabase`, `/calendrier`, `/clients`, `/depenses`, `/devis`, `/factures`, `/interventions`, `/parametres`, `/prestations`, `/statistiques`, `/vehicules`.
- `/api/health/supabase` : **Fonctionne** (`{"service":"Supabase Auth","ok":true,"upstreamStatus":200}`).
- `.env.local` : **Non modifié**.
- Aucune migration SQL n'a été modifiée.
- Aucune donnée Supabase n'a été créée.
- Aucune configuration Docker n'a été modifiée.
- Aucun module métier n'a été commencé.

Fichier créé :
- `docs/e3-7-routing-stabilization.md` — présente les fichiers créés, les routes vérifiées, les ajustements visuels et les résultats des tests.

Ne commencer aucun module métier.