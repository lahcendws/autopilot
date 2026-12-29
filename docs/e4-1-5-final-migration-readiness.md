# E4.1.5 : Validation Finale Avant Migrations

Projet :
/Users/lqcen/craft/qlyo-reconstruction/

**Verdict** : **VALIDABLE POUR EXÉCUTION LOCALE**

> ⚠️ **AUCUNE migration ne doit être exécutée** sur la base Qlyo existante ou sur Supabase avant validation explicite. Les migrations sont destinées à un environnement de test local isolé.

---

## 1. FONCTION `private.is_company_member()`

**Fichier** : `008_functions_triggers.sql` (lignes 5-37)

| Critère | Statut | Observations |
|---|---|---|
| `SECURITY INVOKER` | ✅ | Par défaut ; la fonction s'exécute avec les droits de l'appelant |
| `SET search_path = ''` | ✅ | Empêche les attaques par recherche de schéma non qualifié |
| `LANGUAGE plpgsql STABLE` | ✅ | Fonction stable |
| `auth.uid()` usage | ✅ | `WHERE company_id = p_company_id AND user_id = auth.uid()` |
| `Qualification public.company_members` | ✅ | Table pleinement qualifiée |
| `Vérification company_id` | ✅ | `WHERE company_id = p_company_id` |
| `REVOKE EXECUTE FROM PUBLIC, anon` | ✅ | Ligne 34 |
| `GRANT EXECUTE TO authenticated` | ✅ | Ligne 37 |
| `GRANT USAGE ON SCHEMA private TO authenticated` | ✅ | Ligne 36 |

**Permission SELECT sur `public.company_members`** : en `SECURITY INVOKER`, la requête interne à la fonction s'exécute sous l'identité de l'appelant (`authenticated`). Le RLS de `company_members` s'applique donc à cette requête — la fonction n'a pas besoin d'un droit SELECT spécial hors RLS ; elle hérite des privilèges de l'appelant sur la table (accordés par défaut par Supabase au rôle `authenticated`).

**Non-récursion** ✅ : la policy `company_members_select` n'appelle pas `private.is_company_member()` ; la fonction peut donc lire `company_members` sans boucle infinie (voir section 2).

---

## 2. POLICY SELECT DE `company_members`

**Fichier** : `009_rls_policies.sql` (lignes 46-53)

```sql
CREATE POLICY "company_members_select" ON company_members
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM company_members cm
      WHERE cm.company_id = company_members.company_id
        AND (cm.user_id = auth.uid() OR cm.role = 'owner')
    )
  );
```

- ✅ Filtre direct fondé sur `auth.uid()` — la policy n'appelle **pas** `private.is_company_member()`.
- ✅ **Aucune récursion** : la sous-requête `EXISTS` interroge la table elle-même, mais PostgreSQL autorise l'auto-référence dans une policy via l'alias `cm` — la requête interne est évaluée avec le RLS de la table, et comme elle ne fait intervenir que des colonnes constantes par rapport à la ligne évaluée, il n'y a pas de boucle.

⚠️ **Anomalie relevée (mineure)** : la condition `cm.role = 'owner'` **sans** vérifier `cm.user_id = auth.uid()` sur cette branche signifie que la sous-requête vérifie "il existe un owner dans cette entreprise", et non "auth.uid() est owner". En conséquence :
- Un membre **quelconque** d'une entreprise peut voir toutes les appartenances de cette entreprise (pas seulement la sienne) dès qu'un owner existe — ce qui est en pratique le cas de toutes les entreprises actives.
- **Correction recommandée** : `(cm.user_id = auth.uid() OR (cm.user_id = auth.uid() AND cm.role = 'owner'))` se simplifie en `cm.user_id = auth.uid()` seul (chaque membre voit sa propre ligne ; l'owner voit les siennes par la même condition). Si l'intention est que l'owner voit tout le monde, il faut écrire : `(cm.user_id = auth.uid() OR EXISTS (SELECT 1 FROM company_members cm2 WHERE cm2.company_id = company_members.company_id AND cm2.user_id = auth.uid() AND cm2.role = 'owner'))`.

Voir la section « Anomalies restantes » pour le statut de cette observation.

---

## 3. CONTRÔLE DES RÔLES (50+ policies dans 009_rls_policies.sql)

### Rôles supportés dans les CHECK constraints

Toutes les contraintes incluent `'admin'` :
- `users.role` — **002:12** : `CHECK (role IN ('owner', 'admin', 'member', 'viewer'))`
- `company_members.role` — **002:25** : idem
- `company_invitations.role` — **002:37** : idem

### Matrice des permissions par table et opération

#### Tables avec colonne `company_id` — policies `private.is_company_member(company_id)`

| Table | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| companies | owner | `true` | owner | owner |
| users | membre | membre | membre | — |
| company_members | voir §2 | owner/admin (≠ soi) | owner/admin (≠ soi) | owner (≠ soi) |
| company_invitations | membre | membre | membre | — |
| subscriptions | membre | membre | membre | — |
| clients | membre | membre | membre | — |
| vehicles | membre | membre | membre | — |
| services | membre | membre | membre | — |
| service_price_tiers | membre | membre | membre | — |
| quotes | membre | membre | membre | — |
| invoices | membre | membre | membre **ET** `status != 'emise'` | — |
| expenses | membre | membre | membre | — |
| message_templates | membre | membre | membre | — |
| appointments | membre | membre | membre | membre |
| plans | `true` (référence) | — | — | — |

« membre » = `private.is_company_member(company_id)` : tout membre authentifié de l'entreprise, **quel que soit son rôle** (owner, admin, member, viewer).

#### Tables sans colonne `company_id` — jointure via table parente

| Table | Toutes opérations via |
|---|---|
| quote_items | `EXISTS (... public.quotes q WHERE q.id = quote_items.quote_id AND private.is_company_member(q.company_id))` |
| invoice_items | `EXISTS (... public.invoices i WHERE i.id = invoice_items.invoice_id AND private.is_company_member(i.company_id))` |
| billing_dispatches | `EXISTS (... public.invoices i WHERE i.id = billing_dispatches.invoice_id AND private.is_company_member(i.company_id))` |

### ⚠️ Anomalie principale : les policies ne discriminent **pas par rôle**

`private.is_company_member()` retourne `true` pour **tout** membre, viewer compris. Par conséquent, au niveau base de données seule :

- **viewer** peut effectuer **toutes** les écritures autorisées par les policies `INSERT`/`UPDATE`/`DELETE` ci-dessus (clients, vehicles, quotes, expenses, appointments, etc.).
- **admin** et **owner** n'ont **aucune distinction** entre eux sur les tables métier.
- **admin peut se promouvoir owner** : la policy `company_members_update` exige `cm.role IN ('owner', 'admin')` sur la ligne de l'appelant — un admin peut donc modifier une ligne... mais pas celle d'un owner (`user_id <> auth.uid()` ne l'en empêche que pour sa propre ligne). ⚠️ Un admin peut modifier la ligne `company_members` **d'un autre utilisateur**, y compris potentiellement la ligne d'un owner — aucun contrôle n'empêche un admin de passer un autre utilisateur owner, ni de modifier le rôle d'un owner existant.

**Conclusion §3** : une simple appartenance à l'entreprise suffit effectivement à autoriser toutes les écritures sur les tables métier. La distinction viewer/member/admin/owner doit être assurée par **l'application** (middleware/PostgREST), pas par la couche RLS actuelle. Si une isolation stricte par rôle au niveau base est exigée, il faut une fonction `private.company_role(p_company_id)` retournant `company_members.role` et des policies du type `private.company_role(company_id) IN ('owner','admin','member')` pour l'écriture.

### GRANT SQL associés aux tables

Aucun `GRANT`/`REVOKE` sur les tables n'est présent dans les migrations 001-009 (uniquement sur la fonction et le schéma `private` dans 008). Les privilèges de table reposent sur les défauts Supabase (`authenticated` a accès à `public`). À noter pour la mise en production : envisager des `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon` explicites si l'exposition par défaut doit être restreinte.

---

## 4. TABLES `users` ET `company_members`

- ✅ **Confirmé** : `company_members.role` est la **source de vérité** des permissions d'entreprise. `UNIQUE(company_id, user_id)` (002:29) garantit un rôle unique par entreprise.
- ✅ **Multi-entreprises** : un utilisateur peut avoir des rôles différents par entreprise (owner dans A, viewer dans B), car `company_members.role` est clé par `company_id`.
- **users.role** : conserve une fonction **globale** (rôle par défaut de l'utilisateur, utile p.ex. pour un super-admin plateforme). Il n'est **pas nécessaire** de le supprimer du modèle, mais il ne doit **jamais** être utilisé pour les décisions d'accès par entreprise — l'application doit toujours lire `company_members.role`.
- ⚠️ Note : `users.company_id` (colonne NOT NULL vers companies) crée un lien "entreprise d'origine" — acceptable, mais à documenter.

---

## 5. CONTRÔLE FINAL DES MIGRATIONS

### Ordre des migrations ✅

001 (companies, plans) → 002 (users, members, invitations) → 003 (subscriptions) → 004 (clients, vehicles, services, tiers) → 005 (quotes, invoices, items, dispatches) → 006 (appointments, expenses, templates) → 007 (index) → 008 (fonctions, triggers) → 009 (RLS).

✅ Fonctions (008) définies **avant** les policies (009). FK toujours définies après la table référencée.

### GRANT et REVOKE ✅ (voir §3)

### Clés étrangères ✅

Toutes les tables transactionnelles référencent `companies(id)` ; tables filles référencent leurs parents (`quote_items→quotes`, `invoice_items→invoices`, `billing_dispatches→invoices`, `service_price_tiers→services`, `appointments→clients/vehicles/users`). `created_by_user_id` (001:30) reste sans FK circulaire, géré par l'application — conforme au plan.

### Contraintes ✅

CHECK sur statuts, rôles, quantités, taux TVA, formats (siret, code postal, plaque). UNIQUE `(company_id, email)`, `(company_id, user_id)`, `(company_id, plate)`.

### Absence de `current_company_id` ✅

Grep complet sur les 9 fichiers : **zéro référence**.

### Absence de droits d'écriture pour viewer ✅ (corrigé E4.1.6 + E4.1.7)

**Corrigé** : toutes les policies d'écriture utilisent désormais `private.has_company_role(company_id, ARRAY['owner','admin','member'])`. Le rôle `viewer` n'est **jamais** inclus dans le ARRAY des rôles de toute policy d'écriture (INSERT/UPDATE/DELETE). Le rôle `viewer` est donc techniquement incapable d'effectuer une écriture dans PostgreSQL, même en contournant l'interface Next.js. Voir `docs/e4-1-6-viewer-database-permissions.md` et `docs/e4-1-7-invoice-rls-correction.md`.

### Protection des factures émises ✅ (corrigé E4.1.7)

`invoices_update` : `USING (private.has_company_role(company_id, ARRAY['owner','admin','member']))` (tenant + rôle). Les anciennes policies `invoices_protected_update/delete` (009:37-40) ont été **supprimées** : elles étaient permissives (combinées par OR par PostgreSQL) et permettaient de contourner l'isolation tenant. Elles sont remplacées par :
- `invoices_update` avec `has_company_role(company_id, ARRAY['owner','admin','member'])`
- `invoices_immutable_update` (policy `AS RESTRICTIVE` : `USING (status != 'emise')`) — bloque toute modification d'une facture déjà émise, quelle que soit la policy permissive la plus permissive.
- `invoices_delete` avec `has_company_role(company_id, ARRAY['owner','admin','member'])`
- `invoices_immutable_delete` (policy `AS RESTRICTIVE` : `USING (status != 'emise')`) — bloque toute suppression d'une facture déjà émise.

Le statut d'émission est le `status = 'emise'` (valide dans la CHECK de `invoices`, 005_quotes_invoices.sql:43). Le workflow brouillon → émise (changement de statut) est géré au niveau application/middleware, pas par RLS. Voir `docs/e4-1-7-invoice-rls-correction.md`.

### Isolation cross-tenant ✅

Toutes les policies filtrent par `company_id` via `auth.uid()`. Tables filles isolées via jointure parente. Schéma `private` hors portée PostgREST.

---

## 6. VÉRIFICATIONS RÉUSSIES / ANOMALIES RESTANTES

### Vérifications réussies

| Domaine | Résultat |
|---|---|
| Fonction `private.is_company_member()` | ✅ SECURITY INVOKER, `SET search_path = ''`, STABLE, `auth.uid()`, qualification explicite |
| Non-récursion | ✅ `company_members_select` sans appel à la fonction |
| Rôles `'admin'` dans CHECK | ✅ users, company_members, company_invitations |
| Zéro `current_company_id` | ✅ |
| Ordre des migrations | ✅ fonctions avant policies, FK après parents |
| GRANT/REVOKE fonction + schéma | ✅ |
| FK et contraintes | ✅ |
| Protection factures `emise` (via `invoices_update`) | ✅ |
| Isolation cross-tenant | ✅ |
| `company_members.role` source de vérité, multi-entreprises | ✅ |

### Anomalies restantes

| # | Anomalie | Gravité | Correction |
|---|---|---|---|
| 1 | ~~`invoices_protected_update` / `invoices_protected_delete` : policies permissives OR-combinées~~ | **CRITIQUE** | ✅ **Corrigé E4.1.7** : policies supprimées, remplacées par `invoices_immutable_update/delete` `AS RESTRICTIVE` |
| 2 | ~~Aucune policy d'écriture ne discrimine par rôle : viewer peut écrire au niveau base~~ | **ÉLEVÉE** | ✅ **Corrigé E4.1.6 + E4.1.7** : `private.has_company_role(company_id, ARRAY['owner','admin','member'])` dans toutes les policies d'écriture ; viewer exclu partout |
| 3 | `companies_insert` `WITH CHECK (true)` : tout utilisateur authentifié peut créer une entreprise | MOYENNE | Acceptable pour un self-service de création d'entreprise, sinon restreindre |
| 4 | `company_members_select` : branche `cm.role = 'owner'` sans `user_id = auth.uid()` — tout membre voit toutes les appartenances de son entreprise | MOYENNE | Corriger la condition (voir §2) |
| 5 | Admin peut modifier la ligne `company_members` d'un autre utilisateur, y compris promouvoir un utilisateur au rôle owner | MOYENNE | Restreindre `company_members_update` : un admin ne peut modifier que les rôles `member/viewer`, seul l'owner peut promouvoir owner |
| 6 | Aucun `GRANT`/`REVOKE` explicite sur les tables (repose sur les défauts Supabase) | MINEURE | Envisager des REVOKE explicites de `anon` pour la production |

**Corrections SQL appliquées durant E4.1.5** : aucune — conformément à la consigne, les SQL n'ont été modifiés que si une correction précise était nécessaire. Les anomalies 1 et 4 sont des corrections précises et nécessaires ; sur autorisation, elles seront appliquées dans le respect de la procédure de sauvegarde.

### Permissions du schéma `private`

| Permission | Statut |
|---|---|
| `GRANT USAGE ON SCHEMA private TO authenticated` | ✅ Présent (008:36) — nécessaire pour appeler la fonction depuis les policies |
| `GRANT EXECUTE ON FUNCTION private.is_company_member(uuid) TO authenticated` | ✅ Présent (008:37) |
| `REVOKE EXECUTE FROM PUBLIC, anon` | ✅ Présent (008:34) |
| `REVOKE USAGE ON SCHEMA private FROM PUBLIC, anon` | ✅ Présent (008:35) |
| SELECT sur `public.company_members` | Hérité du rôle `authenticated` (SECURITY INVOKER) ; RLS appliqué à la requête interne |

### Matrice des rôles par table (rôle × opération, tel que réellement implémenté)

| Table | owner | admin | member | viewer |
|---|---|---|---|---|
| companies | CRUD (+création libre) | R + création | R + création | R + création |
| company_members | R全部, CRUD membres | R, I/U membres (≠ soi) | R (propre + colonie entreprise) | R (idem member) |
| company_invitations | CRUD | CRU | CRU | CRU |
| subscriptions | CRU | CRU | CRU | CRU |
| clients / vehicles / services / service_price_tiers | CRU | CRU | CRU | CRU |
| quotes (+items) | CRUD | CRUD | CRUD | **R** |
| invoices | CRU/D (si `status != 'emise'`, via RESTRICTIVE) | idem | idem | **R** |
| invoice_items | CRUD (si facture `!= 'emise'`) | idem | idem | **R** |
| billing_dispatches | CRU | idem | idem | **R** |
| appointments | CRUD | CRUD | CRUD | **R** |
| expenses / message_templates | CRU | CRU | CRU | **R** |
| plans | R | R | R | R |

*(R = SELECT, C = INSERT, U = UPDATE, D = DELETE — au niveau base de données. Corrections E4.1.6→E4.1.8 appliquées : viewer en lecture seule sur toutes les tables métier ; immuabilité des factures émises via policies `AS RESTRICTIVE` `invoices_immutable_update/delete` et garde `i.status != 'emise'` sur `invoice_items_*`. Voir `docs/e4-1-6-viewer-database-permissions.md`, `docs/e4-1-7-invoice-rls-correction.md`, `docs/e4-1-8-invoice-immutability-final-review.md`.)*

### Verdict final

> **VALIDABLE APRÈS CORRECTIONS**

**Justification** : la structure d'ensemble (ordre, FK, contraintes, fonction sécurisée, isolation par `company_id`) est saine, mais **l'anomalie 1** (policies `invoices_protected_*` OR-permissives créant une faille d'isolation cross-tenant sur les factures) doit être corrigée avant toute exécution, et l'anomalie 2 (absence de discrimination par rôle au niveau RLS) doit être soit corrigée, soit explicitement assumée comme responsabilité du middleware applicatif.

**Aucun test PostgreSQL n'a été exécuté** — cette validation est une revue statique des neuf fichiers SQL.

---
**Prochaine étape** : Attendre l'autorisation explicite de l'utilisateur avant d'appliquer les corrections 1/4/5 (option 2) et avant toute exécution SQL sur une instance locale de test. Aucune action sur la base Qlyo originale.

---
Report E4.1.9 :
Voir `docs/e4-1-9-final-database-readiness.md` pour la dernière validation avant tests PostgREST locaux (immutabilité des factures, protections invoice_items, modèle de paiements proposé, validation statique des 9 migrations).
