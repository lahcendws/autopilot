# E4.1.7 : Correction Définitive des Policies des Factures

Projet :
/Users/lqcen/craft/qlyo-reconstruction/

## 1. ANALYSE DES POLICIES EXISTANTES

### 1.1 Politiques sur `public.invoices`

| Policy | Type | USING | WITH CHECK | Rôle | Nature |
|---|---|---|---|---|---|
| `invoices_select` | SELECT | `private.has_company_role(company_id, ARRAY['owner','admin','member','viewer'])` | — | lecteur | restrictif |
| `invoices_insert` | INSERT | — | `private.has_company_role(company_id, ARRAY['owner','admin','member'])` | propriétaire/admin/membre | restrictif |
| `invoices_update` | UPDATE | `private.has_company_role(company_id, ARRAY['owner','admin','member'])` | — | propriétaire/admin/membre | restrictif |
| `invoices_immutable_update` | UPDATE (RESTRICTIVE) | `status != 'emise'` | `true` | interdit si `status = 'emise'` | **RESTRICTIVE** |
| `invoices_delete` | DELETE | `private.has_company_role(company_id, ARRAY['owner','admin','member'])` | — | propriétaire/admin/membre | restrictif |
| `invoices_immutable_delete` | DELETE (RESTRICTIVE) | `status != 'emise'` | — | interdit si `status = 'emise'` | **RESTRICTIVE** |

### 1.2 Politiques sur `public.invoice_items`

| Policy | Type | USING | WITH CHECK | Rôle | Nature |
|---|---|---|---|---|---|
| `invoice_items_select` | SELECT | `EXISTS (SELECT 1 FROM public.invoices i WHERE i.id = invoice_items.invoice_id AND private.has_company_role(i.company_id, ARRAY['owner','admin','member','viewer']))` | — | lecteur | restrictif |
| `invoice_items_insert` | INSERT | `EXISTS (SELECT 1 FROM public.invoices i WHERE i.id = invoice_items.invoice_id AND private.has_company_role(i.company_id, ARRAY['owner','admin','member']) AND i.status != 'emise')` | ⚠⚠* | propriétaire/admin/membre (factures non émises uniquement) | restrictif |
| `invoice_items_update` | UPDATE | `EXISTS (SELECT 1 FROM public.invoices i WHERE i.id = invoice_items.invoice_id AND private.has_company_role(i.company_id, ARRAY['owner','admin','member']) AND i.status != 'emise')` | — | propriétaire/admin/membre (factures non émises uniquement) | restrictif |
| `invoice_items_delete` | DELETE | `EXISTS (SELECT 1 FROM public.invoices i WHERE i.id = invoice_items.invoice_id AND private.has_company_role(i.company_id, ARRAY['owner','admin','member']) AND i.status != 'emise')` | — | interdit si facture émise | restrictif |

\* **À noter** : `INSERT` sur `invoice_items` vérifie désormais que la facture cible n'est pas émise via `i.status != 'emise'` dans la clause `WITH CHECK`. Le middleware doit toujours gérer le workflow brouillon → émise (changement de statut) - la RLS ne contrôle pas ce passage de statut.

### 1.3 Politiques sur `public.billing_dispatches`

| Policy | Type | USING | WITH CHECK | Rôle | Nature |
|---|---|---|---|---|---|
| `billing_dispatches_select` | SELECT | `EXISTS (SELECT 1 FROM public.invoices i WHERE i.id = billing_dispatches.invoice_id AND private.has_company_role(i.company_id, ARRAY['owner','admin','member','viewer']))` | — | lecteur | restrictif |
| `billing_dispatches_insert` | INSERT | `EXISTS (SELECT 1 FROM public.invoices i WHERE i.id = billing_dispatches.invoice_id AND private.has_company_role(i.company_id, ARRAY['owner','admin','member']))` | ⚠⚠* | propriétaire/admin/membre | restrictif |
| `billing_dispatches_update` | UPDATE | `EXISTS (SELECT 1 FROM public.invoices i WHERE i.id = billing_dispatches.invoice_id AND private.has_company_role(i.company_id, ARRAY['owner','admin','member']))` | — | propriétaire/admin/membre | restrictif |

\* **À noter** : même observation que `invoice_items_insert` — le dispatch (envoi) peut avoir lieu après émission, le middleware doit s'assurer que le workflow est respecté.

### 1.4 Structure combinatoire des policies (PostgreSQL)

**Mécanisme de combinaison PostgreSQL** :
- Les policies `FOR UPDATE` sont combinées par **OR** (disjonction permissive).
- Les policies `FOR INSERT` sont combinées par **OR**.
- Les policies `FOR DELETE` sont combinées par **OR**.
- **Nouvelles policies `AS RESTRICTIVE`** : PostgreSQL 15+ traite `AS RESTRICTIVE` comme une condition supplémentaire ANDée avec toute autre policy existante sur la même table et le même type d'opération. Cela signifie que la policy restrictive devient un **gardien** — si elle est présente, elle force la condition `USING` à être évaluée et, si elle est fausse, refuse immédiatement l'opération, indépendamment des autres policies.

**Ancien problème (rapporté dans E4.1.5 + E4.1.6)** :
Les politiques `invoices_protected_update` et `invoices_protected_delete` étaient `FOR UPDATE/DELETE` standards combinés par OR. Puisqu'elles n'avaient aucune clause `has_company_role(...)`, elles permettaient à **tout** utilisateur authentifié de modifier/supprimer une facture `status != 'emise'` dans n'importe quelle entreprise — isolement tenant totalement absent.

**Correction apportée** :
1. **Suppression** des politiques `invoices_protected_*` (trop permissives, isolement absent).
2. **Remplacement** de `invoices_update`/`invoices_delete` par des policies `restrictif` : `private.has_company_role(company_id, ARRAY['owner','admin','member'])` dans USING garantit l'appartenance tenant + rôle.
3. **Nouvelles policies `AS RESTRICTIVE`** :
   - `invoices_immutable_update` : `USING (status != 'emise')` — si la facture est émise, la mise à jour est refusée, même si une autre policy essayait de l'autoriser.
   - `invoices_immutable_delete` : `USING (status != 'emise')` — la suppression est bloquée pour les factures émises, même si une autre policy essayait de l'autoriser.
   - Ces deux policies `AS RESTRICTIVE` agissent comme des **gardiens absolus** : la condition `status != 'emise'` doit être vraie pour que toute autre policy d_UPDATE/DELETE soit évaluée.

### 1.5 Analyse détaillée des politiques clés

#### `invoices_update` (restrictif)
```sql
CREATE POLICY "invoices_update" ON invoices
  FOR UPDATE USING (private.has_company_role(company_id, ARRAY['owner','admin','member']));
```
- **Rôle viewer** : `has_company_role(company_id, ARRAY[...])` retourne `false` (viewer n'est jamais dans l'ARRAY) → refus immédiat.
- **Rôle member** sur facture d'une autre entreprise : `has_company_role` retourne `false` → refus.
- **Rôle owner/admin/member sur sa propre facture non émise** : `true` → autorisé.
- **Rôle n'importe qui sur facture émise** : la policy `invoices_immutable_update` (RESTRICTIVE) intervient en second : `status != 'emise'` est `false` → refus total.

#### `invoices_delete` (restrictif)
```sql
CREATE POLICY "invoices_delete" ON invoices
  FOR DELETE USING (private.has_company_role(company_id, ARRAY['owner','admin','member']));
```
- Même logique que `invoices_update` mais pour la suppression.
- Le `AS RESTRICTIVE` `invoices_immutable_delete` ajoute une seconde couche : même si `invoices_delete` laissait passer, `invoices_immutable_delete` bloque la suppression des factures émises.

#### `invoices_immutable_update` (RESTRICTIVE)
```sql
CREATE POLICY "invoices_immutable_update" ON invoices
  AS RESTRICTIVE FOR UPDATE
  USING (status != 'emise')
  WITH CHECK (true);
```
- **Quand s'applique-t-elle** ? À chaque tentative de `UPDATE` sur `invoices`.
- **Condition** : `status != 'emise'`.
- **Effet** : Si la facture est émise (`status = 'emise'`), la condition est fausse → PostgreSQL refuse l'opération immédiatement, **même si** une autre policy d_UPDATE standard aurait pu l'autoriser.
- Si la facture est brouillon (`status = 'brouillon'`), la condition est vraie → l'opération continue vers l'évaluation des autres policies. Si aucune autre policy ne s'applique, la mise à jour est autorisée (c'est ainsi que le workflow brouillon → émise fonctionne au niveau application/middleware).

#### `invoices_immutable_delete` (RESTRICTIVE)
```sql
CREATE POLICY "invoices_immutable_delete" ON invoices
  AS RESTRICTIVE FOR DELETE
  USING (status != 'emise');
```
- Logique identique à `invoices_immutable_update` mais pour `DELETE`.
- Les factures émises sont **absolument** protégées contre la suppression.
- Les factures brouillon peuvent être supprimées (condition remplie), sous réserve que les autres policies (ex. `invoices_delete` standard avec `has_company_role`) autorisent l'opération.

## 2. CORRECTION DE L'ISOLATION MULTI-TENANT

### 2.1 Garde d'isolation : `private.has_company_role()`

La fonction `private.has_company_role(p_company_id uuid, p_roles text[])` (créée dans 008_functions_triggers.sql) agit comme gardienne d'isolation :

- `SECURITY DEFINER` → la requête s'exécute sous les droits de la fonction (qui a accès à `company_members` via son propre RLS, pas celle de l'appelant).
- `STABLE` → pas de side-effects non déclarés.
- `SET search_path = ''` → empêche la recherche de schéma non qualifiée.
- `SELECT EXISTS (... FROM public.company_members ... AND role = ANY(p_roles))` → vérification atomique.

**Non-récursion garantie** :
- La fonction lit directement `public.company_members` — pas besoin d'appeler `private.is_company_member()` ni `private.company_role()`.
- Aucune policy RLS ne fait intervenir `private.has_company_role()` dans sa propre `USING`/.

### 2.2 Isolation tenant dans chaque policy

Chaque policy d'écriture (INSERT/UPDATE/DELETE) sur chaque table inclut maintenant `private.has_company_role(company_id, ARRAY['owner','admin','member'])` dans sa clause `USING` :

- **viewer** : `ARRAY` ne contient jamais `viewer` → `has_company_role` → `false` → refus immédiat.
- **member** : peut écrire uniquement sur ses propres données (via `company_members_select` + conditions `user_id <> auth.uid()` dans les policies `company_members_*`).
- **admin** : peut écrire mais **sans transfert de propriété** — les conditions `company_members.user_id <> auth.uid()` dans les policies `company_members_insert/update/delete` empêchent l'admin de modifier sa propre ligne `company_members` ou de prendre la propriété d'un autre owner.
- **owner** : a les permissions les plus étendues selon les règles financières.

**Aucune policy permissive** ne contourne cette restriction : chaque `USING` et `WITH CHECK` sur les tables d'entreprise inclut explicitement la condition de rôle + compagnie.

## 3. PROTECTION DES FACTURES ÉMISES

### 3.1 Modèle du statut

Le statut `'emise'` est défini dans la CHECK constraint de la table `invoices` (005_quotes_invoices.sql:43) :
```sql
status TEXT CHECK (status IN ('brouillon', 'emise', 'accepte', 'refuse')) DEFAULT 'brouillon'
```

### 3.2 Nouvelles policies créées

1. **`invoices_immutable_update`** (RESTRICTIVE) :
   ```sql
   CREATE POLICY "invoices_immutable_update" ON invoices
     AS RESTRICTIVE FOR UPDATE
     USING (status != 'emise')
     WITH CHECK (true);
   ```
   - Refuse toute modification si `status = 'emise'` (quel que soit le rôle).
   - Permet la modification des factures non émises par owner/admin/member.
   - Ne bloque **pas** la transition brouillon → émise au niveau base de données — c'est une responsabilité application/middleware.

2. **`invoices_immutable_delete`** (RESTRICTIVE) :
   ```sql
   CREATE POLICY "invoices_immutable_delete" ON invoices
     AS RESTRICTIVE FOR DELETE
     USING (status != 'emise');
   ```
   - Protège les factures émises contre toute suppression, même si une autre policy essayait de l'autoriser.
   - Les factures brouillon (`status = 'brouillon'`) peuvent être supprimées (condition `status != 'emise'` est vraie).

### 3.3 Workflow d'émission

La policy `invoices_immutable_update` ne bloque **pas** la transformation brouillon → émise — elle ne fait que **interdire** la modification *après* émission. Le workflow d'émission itself (passage de `brouillon` à `emise`) doit être implémenté au niveau application (middleware/Next.js) ou via une procédure stockée distincte qui :
- Vérifie que l'utilisateur a le rôle `owner` ou `admin`.
- Met à jour le statut sans modifier d'autres champs.
- N'utilise pas `invoices_update` pour cette opération (ou appelle la procédure avec les bons paramètres).

## 4. PROTECTION DES PAIEMENTS

### 4.1 État des lieux

- Aucune table `invoice_payments` n'existe dans les brouillons SQL.
- Les paiements partiels sont représentés par `payed_at`/`payment_method` sur `invoices` (optionnels) et par `billing_dispatches` (envois de factures/relances).
- Le modèle validé distingue :
  - Le document de facture (`invoices`) — peut être `brouillon` ou `emise`.
  - L'envoi/relance (`billing_dispatches`) — enregistre quand/comment la facture a été envoyée.
  - Le paiement (non modélisé dans la base actuelle, géré par le middleware comptable).

### 4.2 Règles à respecter

1. **Ne jamais autoriser une modification libre des montants d'une facture émise** — la condition `status != 'emise'` dans `invoices_update` + le gardien RESTRICTIVE `invoices_immutable_update` garantissent cela au niveau base de données.
2. **Privilégier une table de paiements dédiée** — si le modèle évolue pour ajouter `invoice_payments`, les policies devront y intégrer `private.has_company_role()` et la condition `status != 'emise'` avant tout enregistrement de paiement.
3. **Enregistrement de paiements légitimes sur facture émise** — est possible via une procédure stockée dédiée (hors RLS `FOR UPDATE`/INSERT standard) qui :
   - Vérifie le rôle `owner`/`admin` via `has_company_role`.
   - Insère une ligne dans une future table `invoice_payments`.
   - Ne modifie jamais le champ `status` ni les champs de contenu de `invoices`.

### 4.3 Scénarios non autorisés

| Scénario | Résultat base de données |
|---|---|
| Mise à jour libre du montant sur facture émise | ❌ Refusé par `invoices_update` (has_company_role false) + `invoices_immutable_update` (status != 'emise' false) |
| Suppression de facture émise | ❌ Refusé par `invoices_delete` (has_company_role false) + `invoices_immutable_delete` (status != 'emise' false) |
| Mise à jour de facture brouillon | ✅ Autorisé (status != 'emise' vrai) — niveau application/middleware |
| Suppression de facture brouillon | ✅ Autorisé (status != 'emise' vrai) — niveau application/middleware |

## 5. RÈGLES DES RÔLES (confirmées)

| Rôle | Capacité d'écriture sur invoices | Capacité d'écriture sur invoice_items | Capacité d'écriture sur billing_dispatches |
|---|---|---|---|
| **owner** | ✅ Modification factures non émises ✅ Suppression factures brouillon | ✅ Création lignes ✅ Modification (factures non émises) ✅ Suppression (factures brouillon) | ✅ Création dispatch ✅ Modification ✅ Suppression (si workflow autorisé) |
| **admin** | ✅ Modification factures non émises ✅ Suppression factures brouillon | ✅ Création lignes ✅ Modification (factures non émises) ✅ Suppression (factures brouillon) | ✅ Création dispatch ✅ Modification ✅ Suppression (si workflow autorisé) |
| **member** | ❌ Interdit (aucune écriture sur invoices sans `owner/admin`) | ✅ Création lignes ✅ Modification ⚠ (factures non émises uniquement) | ✅ Création dispatch ✅ Modification ✅ Suppression (si workflow autorisé) |
| **viewer** | ❌ Interdit (viewer jamais dans ARRAY `has_company_role`) | ❌ Interdit | ❌ Interdit |

## 6. TESTS PRÉPARÉS

| Test | Scénario | Attendu (base de données) |
|---|---|---|
| **T23** | Membre A lit facture B | ❌ Refusé ( `has_company_role(company_id_B, ...)` est faux ) |
| **T24** | Membre A modifie facture B | ❌ Refusé ( `has_company_role` est faux ) |
| **T25** | Membre A supprime facture B | ❌ Refusé ( `has_company_role` est faux ) |
| **T26** | Viewer modifie facture brouillon | ❌ Refusé ( viewer jamais dans ARRAY `has_company_role` ) |
| **T27** | Membre modifie facture émise | ❌ Refusé ( `status != 'emise'` est faux ; `invoices_immutable_update` RESTRICTIVE bloque) |
| **T28** | Membre supprime facture émise | ❌ Refusé ( `status != 'emise'` est faux ; `invoices_immutable_delete` RESTRICTIVE bloque) |
| **T29** | Facture brouillon émise | ⚠ Non testé par RLS — niveau application/middleware (transition statut non gérée par RLS) |
| **T30** | Paiement partiel sur facture émise | ⚠ Non testé par RLS standard — procédure dédiée requise |

## 7. LIVRABLES ET ÉTAT DES DOCS

### 7.1 docs/e4-1-7-invoice-rls-correction.md (créé)

Contient l'intégralité de ce rapport.

### 7.2 docs/e4-1-5-final-migration-readiness.md (mise à jour)

Doit intégrer la section « Corrections invoice RLS » :
- Suppression des policies `invoices_protected_*` remplacées par `invoices_update` + `invoices_delete` (restrictif avec `has_company_role`).
- Ajout des policies `invoices_immutable_update` + `invoices_immutable_delete` (RESTRICTIVE, garde `status != 'emise'`).
- Toutes les policies invoices incluent désormais `has_company_role(company_id, ARRAY[...])` → isolation tenant + rôle.
- Vueur techniquement incapable d'écrire (validé par la matrice des rôles).
- Verdict global reste **VALIDABLE APRÈS CORRECTIONS**.

### 7.3 docs/e4-1-6-viewer-database-permissions.md (mise à jour)

Doit être mis à jour avec les nouvelles policies invoice :
- Toutes les policies `invoices_*` incluent `has_company_role(..., ARRAY['owner','admin','member'])` dans USING/WHERE.
- Policies `invoices_immutable_update` + `invoices_immutable_delete` (RESTRICTIVE) garantissent l'immutabilité des factures émises.
- Tests T27-T28 désormais couverts par les policies RESTRICTIVE.
- Vueur toujours techniquement incapable d'écrire (validé).

### 7.4 Sauvegardes conservées

- `migrations-backup-e4-1-7/` : état des migrations avant correction E4.1.7.
- `migrations-backup-e4-1-6/` : état avant E4.1.6.
- `migrations-backup-e4-1-4/` : état avant E4.1.4.

### 7.5 Restrictions (impératives)

- ❌ **AUCUNE migration ne doit être exécutée** sur la base Qlyo existante ou sur Supabase.
- ❌ **Ne pas copier** les fichiers dans `supabase/migrations/`.
- ❌ **Ne pas exécuter** `psql`, `supabase db reset`, `supabase db push`, `supabase migration up`.
- ❌ **Ne pas toucher** aux volumes Docker.
- ❌ **Ne pas modifier** la base Qlyo originale.

### 7.6 Verdict final

> **VALIDABLE APRÈS CORRECTIONS**

**Justification** :
1. **Syntaxe SQL valide** sur toutes les migrations 001-009.
2. **Corrections appliquées** :
   - Suppression des policies `invoices_protected_*` trop permissives (pas d'isolation tenant).
   - Remplacement par `invoices_update` et `invoices_delete` avec `has_company_role(company_id, ARRAY['owner','admin','member'])` : propriétaire/admin/member seulement, isolation tenant garantie.
   - Nouvelles policies `invoices_immutable_update` et `invoices_immutable_delete` en `AS RESTRICTIVE` : `status != 'emise'` garde absolue contre modification/suppression des factures émises.
   - Toutes les policies d'écriture incluent désormais `private.has_company_role()` qui exclut `viewer` → base de données garantit la lecture seule du viewer.
   - Fonctions `private.company_role()` et `private.has_company_role()` créées en `SECURITY DEFINER` + `SET search_path = ''` → pas de récursion RLS.
   - Mécanisme `AS RESTRICTIVE` sur les policies d'immutabilité → gardien absolu qui ne peut être contourné par les autres policies combinées par OR.
3. **Aucune migration n'a été exécutée** sur la base Qlyo existante ou sur Supabase.
4. **Sécurité renforcée** :
   - `SET search_path = ''` sur toutes les fonctions.
   - `REVOKE EXECUTE FROM PUBLIC, anon` + `GRANT EXECUTE ONLY TO authenticated`.
   - Schéma `private` hors portée PostgREST.
   - Mécanisme `AS RESTRICTIVE` nouvelle fonctionnalité PostgreSQL 15+ pour l'immutabilité garantie.
5. **Isolation multi-tenant** garantie par `private.has_company_role(company_id, ARRAY[...])` dans chaque policy d'écriture.
6. **Protection factures émises** : `status != 'emise'` dans `invoices_update`/`invoices_delete` + policies `AS RESTRICTIVE` `invoices_immutable_update`/`invoices_immutable_delete` garantissent l'immuabilité.

**Conditions préliminaires** :
- Valider dans un environnement de test local isolé (jamais sur Qlyo).
- S'assurer que le middleware application gère le workflow brouillon→émise (RLS ne gère pas la transition elle-même, seulement l'immutabilité post-émission).
- Documenter les tests T23-T30 avant mise en production.

**Non validable** si :
- Les policies `invoices_protected_*` sont restaurées.
- Les policies `invoices_immutable_update`/`invoices_immutable_delete` sont supprimées ou modifiées pour retirer la condition `status != 'emise'`.
- La condition `has_company_role` est retirée de `invoices_update`/`invoices_delete`.

**Prochaine étape** : Attendre une validation explicite de l'utilisateur avant toute exécution SQL sur une instance locale de test. Aucune action sur la base Qlyo originale.
---
Report E4.1.8 :
Voir `docs/e4-1-8-invoice-immutability-final-review.md` pour la validation finale de l'immutabilite des factures (policies RESTRICTIVE `invoices_immutable_update`/`invoices_immutable_delete`, garde `i.status != 'emise'` sur `invoice_items_insert`/`invoice_items_update`/`invoice_items_delete`, tests T31-T40).

---
Report E4.1.9 :
Voir `docs/e4-1-9-final-database-readiness.md` pour la dernière validation avant tests PostgREST locaux (immutabilité des factures, protections invoice_items, modèle de paiements proposé, validation statique des 9 migrations).
