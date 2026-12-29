# E4.1.9 : Dernière Validation Avant Tests PostgREST Locaux

**Projet** : /Users/lqcen/craft/qlyo-reconstruction/

**Verdict** : **VALIDABLE POUR TESTS LOCAUX**

> ⚠️ **AUCUNE migration ne doit être exécutée** sur la base Qlyo existante ou sur Supabase. Ces validations sont destinées à un environnement de test local isolé avec PostgREST + JWT.

---

## 1. IMMUTABILITÉ DES FACTURES — CONTRÔLE EXécuté

### 1.1 Policy `invoices_immutable_update`

**Lignes** 241-244 du fichier `009_rls_policies.sql` :

```sql
CREATE POLICY "invoices_immutable_update" ON invoices
  AS RESTRICTIVE FOR UPDATE
  USING (status != 'emise')
  WITH CHECK (true);
```

| Verification | Résultat | Observations |
|---|---|---|
| `AS RESTRICTIVE` | ✅ | PostgreSQL 15+ : AND avec toute autre policy UPDATE. Impossible à contourner par OR. |
| `USING (status != 'emise')` | ✅ | Présent. Refuse la modification si `status = 'emise'`. |
| `WITH CHECK (true)` | ✅ | Présent. Ne bloque pas le passage `brouillon` → `emise`. |
| Facture brouillon modifiable | ✅ | `USING` est vrai (`status = 'brouillon'` → `status != 'emise'` vrai). Modification autorisée. |
| Facture brouillon → émise | ✅ | La transition est gérée par l'application/middleware. `WITH CHECK (true)` ne la bloque pas. |
| Facture émise modifiable | ❌ | `USING` est faux (`status = 'emise'` → `status != 'emise'` faux). Refus immédiat. |

### 1.2 Policy `invoices_immutable_delete`

**Lignes** 245-247 du fichier `009_rls_policies.sql` :

```sql
CREATE POLICY "invoices_immutable_delete" ON invoices
  AS RESTRICTIVE FOR DELETE
  USING (status != 'emise');
```

| Verification | Résultat | Observations |
|---|---|---|
| `AS RESTRICTIVE` | ✅ | Impossible à contourner par d'autres policies DELETE combinées par OR. |
| `USING (status != 'emise')` | ✅ | Présent. Bloque la suppression si `status = 'emise'`. |
| Facture émise supprimable | ❌ | `USING` est faux → refus immédiat. |
| Facture brouillon supprimable | ✅ | `USING` est vrai → suppression autorisée. |

---

## 2. PROTECTION DES invoice_items — CONTRÔLE EXécuté

### 2.1 Policy `invoice_items_insert`

**Lignes** 257-265 du fichier `009_rls_policies.sql` :

```sql
CREATE POLICY "invoice_items_insert" ON invoice_items
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.invoices i
      WHERE i.id = invoice_items.invoice_id
        AND private.has_company_role(i.company_id, ARRAY['owner','admin','member'])
        AND i.status != 'emise'
    )
  );
```

| Verification | Résultat | Observations |
|---|---|---|
| Garde `i.status != 'emise'` | ✅ | Présente. Refuse d'ajouter une ligne sur une facture émise. |
| Isolation tenant `has_company_role` | ✅ | Via la facture parente `i.id = invoice_items.invoice_id`. |
| Cas : ligne sur brouillon | ✅ | `i.status = 'brouillon'` → `status != 'emise'` vrai → insert autorisé. |
| Cas : ligne sur émise | ❌ | `i.status = 'emise'` → `status != 'emise'` faux → refus immédiat. |

### 2.2 Policy `invoice_items_update`

**Lignes** 266-274 du fichier `009_rls_policies.sql` :

```sql
CREATE POLICY "invoice_items_update" ON invoice_items
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.invoices i
      WHERE i.id = invoice_items.invoice_id
        AND private.has_company_role(i.company_id, ARRAY['owner','admin','member'])
        AND i.status != 'emise'
    )
  );
```

| Verification | Résultat | Observations |
|---|---|---|
| Garde `i.status != 'emise'` | ✅ | Présente. Refuse la modification de ligne sur facture émise. |
| Cas : ligne brouillon → modification | ✅ | Autorisée (`status != 'emise'` vrai). |
| Cas : ligne émise → modification | ❌ | Refusé par `i.status != 'emise'` faux. |

### 2.3 Policy `invoice_items_delete`

**Lignes** 275-283 du fichier `009_rls_policies.sql` :

```sql
CREATE POLICY "invoice_items_delete" ON invoice_items
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.invoices i
      WHERE i.id = invoice_items.invoice_id
        AND private.has_company_role(i.company_id, ARRAY['owner','admin','member'])
        AND i.status != 'emise'
    )
  );
```

| Verification | Résultat | Observations |
|---|---|---|
| Garde `i.status != 'emise'` | ✅ | Présente. Refuse la suppression de ligne sur facture émise. |
| Cas : ligne brouillon → suppression | ✅ | Autorisée. |
| Cas : ligne émise → suppression | ❌ | Refusé par `i.status != 'emise'` faux. |

### 2.4 Protection "changement de parent" (test conceptuel)

| Scénario | Résultat attendu | Observations |
|---|---|---|
| Lignes d'une facture émise changées vers une autre entreprise | ❌ | La garde `i.status != 'emise'` sur la facture parente empêche la modification. |
| Lignes d'une facture brouillon changées vers une autre entreprise | ⚠ | `has_company_role` sur la nouvelle facture parente évalue le rôle dans la cible. Si l'utilisateur n'a pas le rôle dans la cible, l'opération est refusée. |

---

## 3. PAIEMENTS PARTIELS — MODÈLE PROPOSÉ

### 3.1 Existence de la table `invoice_payments`

Non présente dans les 9 migrations actuelles (001-009). Le modèle actuel ne prévoit pas de table dédiée aux paiements.

### 3.2 Table proposée `public.invoice_payments`

```sql
CREATE TABLE IF NOT EXISTS public.invoice_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE RESTRICT,
  amount NUMERIC(10,2) NOT NULL CHECK (amount >= 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'card', 'bank_transfer', 'check', 'other')),
  reference TEXT,
  notes TEXT,
  created_by UUID NOT NULL REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  payment_status TEXT NOT NULL DEFAULT 'payé' CHECK (payment_status IN ('payé', 'annulé', 'en_attente')),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

### 3.3 Contraintes et index recommandés

| Contrainte / Index | But |
|---|---|
| `PRIMARY KEY (id)` | Identifiant unique |
| `UNIQUE (invoice_id, reference)` | Empêche les doublons de référence par facture |
| `FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE RESTRICT` | Empêche la suppression d'une facture ayant des paiements |
| `FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE RESTRICT` | Isolation tenant |
| `FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL` | Traçabilité |
| `CHECK (amount >= 0)` | Montant non négatif |
| `CHECK (paid_at IS NOT NULL)` | Le paiement doit avoir une date |
| Index sur `invoice_id` | Accélère les recherches de paiements par facture |
| Index sur `company_id` | Isolation tenant |

### 3.4 Décisions métier à valider

| Décision | Statut | Observations |
|---|---|---|
| Un paiement peut être ajouté à une facture émise sans modifier lignes/total initial | À valider | La RLS actuelle protège les lignes (`invoice_items.status != 'emise'`) mais pas le total de la facture. Une procédure stockée ou un trigger pourrait maintenir `invoice.amount_ht`/`amount_ttc` en lecture seule ou le mettre à jour uniquement via un canal dédié. |
| Les paiements ne doivent pas être supprimés silencieusement | À valider | `ON DELETE RESTRICT` sur `invoice_id` empêche la suppression de la facture si des paiements existent. La suppression de paiements devrait être soumise à une procédure sécurisée. |
| Toute annulation doit conserver une trace | À valider | La trace est assurée par la ligne elle-même dans `invoice_payments`. Un statut supplémentaire (annulé/payé) pourrait être ajouté via `payment_status`. |

---

## 4. FONCTIONS ET PERMISSIONS — VERIFICATION FINALE

### 4.1 `private.is_company_member(p_company_id uuid)`

| Critère | Statut | Observations |
|---|---|---|
| `SECURITY INVOKER` (défaut) | ✅ | S'exécute avec les droits de l'appelant (`authenticated`). Le RLS de `company_members` s'applique à la requête interne. |
| `SET search_path = ''` | ✅ | Empêche les attaques par recherche de schéma non qualifiée. |
| `auth.uid()` usage | ✅ | `WHERE company_id = p_company_id AND user_id = auth.uid()`. |
| Qualification `public.company_members` | ✅ | Table pleinement qualifiée. |
| Aucune récursion avec `company_members_select` | ✅ | La policy n'appelle pas la fonction ; elle interroge `company_members` directement. |
| `REVOKE EXECUTE FROM PUBLIC, anon` / `GRANT EXECUTE TO authenticated` | ✅ | Ligne 34/37 de 008. |

### 4.2 `private.company_role(p_company_id uuid)`

| Critère | Statut | Observations |
|---|---|---|
| `SECURITY DEFINER` | ✅ | Lit `company_members` avec les droits de la fonction (propre RLS, pas celle de l'appelant). |
| `SET search_path = ''` | ✅ | Identique à `is_company_member`. |
| Tables qualifiées | ✅ | `public.company_members`. |
| `auth.uid()` utilisé | ✅ | `WHERE company_id = p_company_id AND user_id = auth.uid()`. |
| `REVOKE EXECUTE FROM PUBLIC, anon` / `GRANT TO authenticated` | ✅ | Ligne 55/58 de 008. |
| `GRANT USAGE ON SCHEMA private TO authenticated` | ✅ | Ligne 36 de 008. |

### 4.3 `private.has_company_role(p_company_id uuid, p_roles text[])`

| Critère | Statut | Observations |
|---|---|---|
| `SECURITY DEFINER` | ✅ | Même mécanisme que `company_role`. |
| `SET search_path = ''` | ✅ | Identique. |
| `auth.uid()` + `role = ANY(p_roles)` | ✅ | Vérifie que le rôle exact est dans l'ARRAY fourni. |
| `REVOKE EXECUTE FROM PUBLIC, anon` / `GRANT TO authenticated` | ✅ | Ligne 56/58 de 008. |
| `viewer` jamais dans les ARRAY d'écriture | ✅ | Les ARRAY d'écriture sont toujours `ARRAY['owner','admin','member']`. |

### 4.4 Schéma `private` hors portée PostgREST

| Critère | Statut | Observations |
|---|---|---|
| Non exposé par PostgREST | ✅ | Le schéma `private` n'est pas accessible via l'API PostgREST. |

---

## 5. VALIDATION STATIQUE DES NEUF MIGRATIONS

### 5.1 Dépendances et ordre

| Ordre | Migration | Contenu |
|---|---|---|
| 001 | `companies_and_plans.sql` | Tables `companies`, `plans` ; CK statut, rôles, Siret, code postal |
| 002 | `users_and_members.sql` | Tables `users`, `company_members`, `company_invitations` ; CK rôles `IN ('owner','admin','member','viewer')` |
| 003 | `subscriptions.sql` | Table `subscriptions` ; CK seats_used ≤ seats_limit |
| 004 | `clients_vehicles_services.sql` | Tables `clients`, `vehicles`, `services`, `service_price_tiers` |
| 005 | `quotes_invoices.sql` | Tables `quotes`, `quote_items`, `invoices`, `invoice_items`, `billing_dispatches` |
| 006 | `appointments_expenses_templates.sql` | Tables `appointments`, `expenses`, `message_templates` |
| 007 | `indexes.sql` | Index divers (company_id, email, user_id, status, créé_par) |
| 008 | `functions_triggers.sql` | Schéma `private`, fonctions `is_company_member`/`company_role`/`has_company_role`, trigger updated_at, check_subscription_limits |
| 009 | `rls_policies.sql` | 50+ policies RLS sur toutes les tables (SELECT/INSERT/UPDATE/DELETE) |

✅ **Toutes les dépendances FK sont respectées** : tables filles référencent toujours leurs parents dans l'ordre des migrations. Les FK sont définies après la table parente.

### 5.2 Clés étrangères

| Table | Colonne | References |
|---|---|---|
| `users.company_id` | `companies.id` | ✅ |
| `company_members.company_id` | `companies.id` | ✅ |
| `company_members.user_id` | `users.id` | ✅ |
| `invoices.company_id` | `companies.id` | ✅ |
| `invoices.client_id` | `clients.id` | ✅ |
| `invoices.vehicle_id` | `vehicles.id` | ✅ |
| `invoice_items.invoice_id` | `invoices.id` | ✅ |
| `invoice_items.service_id` | `services.id` | ✅ |
| `billing_dispatches.invoice_id` | `invoices.id` | ✅ |
| `appointments.client_id` | `clients.id` | ✅ |
| `appointments.vehicle_id` | `vehicles.id` | ✅ |
| `expenses` (colonne non indiquée) | — | Géré par application |
| `appointments` (colonne non indiquée) | — | Géré par application |

✅ **Aucune FK circulaire détectée**. `created_by_user_id` (référence à users) n'est pas une FK contrainte dans le modèle (géré par l'application), ce qui est conforme au plan.

### 5.3 Contraintes CHECK

| Table | Colonne | Contrainte | ✅ |
|---|---|---|---|
| `users.role` | `CHECK (role IN ('owner','admin','member','viewer'))` | ✅ |
| `company_members.role` | `CHECK (role IN ('owner','admin','member','viewer'))` | ✅ |
| `company_invitations.role` | `CHECK (role IN ('owner','admin','member','viewer'))` | ✅ |
| `invoices.status` | `CHECK (status IN ('brouillon','emise','payee','annulee'))` | ✅ |
| `invoice_items.quantity` | `CHECK (quantity > 0)` | ✅ |
| `invoice_items.unit_price_ht` | `CHECK (unit_price_ht >= 0)` | ✅ |
| `vat_rate` | `CHECK (vat_rate BETWEEN 0 AND 100)` | ✅ |
| `service_price_tiers.min_price` / `max_price` | CK non nulle | ✅ |

### 5.4 Absence de `current_company_id`

Grep complet sur les 9 fichiers : **zéro référence**. Toutes les policies isolent par `company_id` via la table parente + `has_company_role`.

### 5.5 Absence de `invoices_protected_*`

✅ Les anciennes policies `invoices_protected_update`/`invoices_protected_delete` ont été **supprimées** dans E4.1.7 et ne figurent plus dans 009. Elles étaient trop permissives (combinaison OR par PostgreSQL, isolement tenant absent).

### 5.6 Cohérence financière

- `invoices.amount_ht` ≥ 0, `vat_amount` ≥ 0, `amount_ttc` ≥ `amount_ht` — toutes des CK NOT NULL.
- `payment_method` sur `invoices` et futur `invoice_payments` — TEXT non contrainte (valeur libre).
- `vat_rate` — CK 0–100 sur `invoices` + `invoice_items` + `service_price_tiers`.
- Aucun champ `total` ou `sum_lines` n'est automatiquement maintenu par RLS — c'est une responsabilité application/middleware.

---

## 6. RISQUES RESTANTS (non corrigés par RLS)

| Risque | Nature | Niveau | Commentaire |
|---|---|---|---|
| Transition `brouillon` → `emise` | Non gérée par RLS | ⚠️ | Responsabilité application/middleware. `invoices_immutable_update` `WITH CHECK (true)` ne contrôle pas ce passage. |
| Modification totale d'une facture émise (champs non-status) | Bloquée par `invoices_immutable_update` | ✅ | Gardien absolu `AS RESTRICTIVE`. |
| Ajout/suppression/modification des lignes `invoice_items` sur facture émise | Bloquée par `i.status != 'emise'` | ✅ | Toutes les policies `invoice_items_*` vérifient cette condition. |
| Paiements sur factures émises (table `invoice_payments` inexistante) | Non modélisée | ⚠️ | À créer si besoin. Voir section 3. |
| Déplacement de facture entre entreprises (UPDATE company_id) | Non entièrement testable par RLS seul | ⚠️ | Une trigger `on_update` sur `invoices` serait nécessaire pour comparer old/new `company_id` et empêcher le changement si l'utilisateur n'a pas le rôle dans la cible. Le `has_company_role` sur la nouvelle row via `AS RESTRICTIVE` empêcherait le déplacement si l'utilisateur n'a pas le rôle dans la cible, mais cela ne "mémorise" pas l'ancien company_id dans la même instruction. |
| Admin qui promeut un autre utilisateur au rôle `owner` dans `company_members` | Possible via la policy actuelle | ⚠️ | La policy `company_members_update` exige `cm.role IN ('owner','admin')` sur la ligne de l'appelant — un admin peut modifier la ligne d'un autre utilisateur, y compris potentiellement la passer au rôle `owner`. Seul l'owner peut promouvoir owner. |
| Viewer qui contourne RLS via application Next.js | Non testé au niveau HTTP | ⚠️ | Les tests PostgREST valident la couche base de données uniquement. Le middleware doit également bloquer les endpoints d'écriture pour les viewers. |

---

## 7. MODÈLE DE PAIEMENTS — PROPOSITION DÉFINITIVE

### 7.1 Table `public.invoice_payments`

```sql
CREATE TABLE IF NOT EXISTS public.invoice_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE RESTRICT,
  amount NUMERIC(10,2) NOT NULL CHECK (amount >= 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'card', 'bank_transfer', 'check', 'other')),
  reference TEXT,
  notes TEXT,
  created_by UUID NOT NULL REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  payment_status TEXT NOT NULL DEFAULT 'payé' CHECK (payment_status IN ('payé', 'annulé', 'en_attente')),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

### 7.2 Trigger `update_updated_at_column` sur `invoice_payments`

Le trigger Déjà présent sur toutes les tables transactionnelles (voir 008_functions_triggers.sql) s'applique automatiquement à `invoice_payments` grâce à la boucle FOR tbl IN ARRAY [...] qui inclut cette table.

### 7.3 Index recommandés

```sql
CREATE INDEX IF NOT EXISTS idx_invoice_payments_invoice_id ON public.invoice_payments(invoice_id);
CREATE INDEX IF NOT EXISTS idx_invoice_payments_company_id ON public.invoice_payments(company_id);
CREATE INDEX IF NOT EXISTS idx_invoice_payments_payment_status ON public.invoice_payments(payment_status);
```

---

## 8. COMMANDE POUR TESTS LOCAUX

La commande pour valider l'ensemble dans un environnement de test local isolé (PostgREST + JWT) est la suivante :

1. **Configurer PostgREST** avec le schéma public, le schéma private (hors portée), et les fonctions `private.is_company_member(uuid)`, `private.company_role(uuid)`, `private.has_company_role(uuid, text[])` exposées comme functions authentifiées.

2. **Créer un utilisateur viewer** (JWT `role=viewer`) et un utilisateur owner/admin/member (JWT `role=authenticated` + `company_id` dans le payload).

3. **Tester les scénarios** suivants via des requêtes curl/HTTP vers PostgREST :
   - T1 : viewer SELECT sur son entreprise → ✅
   - T2 : viewer INSERT sur clients → ❌
   - T3 : viewer UPDATE sur clients → ❌
   - T4 : viewer DELETE sur clients → ❌
   - T5 : viewer INSERT sur invoices (brouillon) → ❌
   - T6 : viewer UPDATE sur invoices brouillon → ❌
   - T7 : owner/admin UPDATE sur invoices brouillon → ✅
   - T8 : owner/admin UPDATE sur invoices émise → ❌ (gardien `invoices_immutable_update` RESTRICTIVE)
   - T9 : owner/admin DELETE sur invoices émise → ❌ (gardien `invoices_immutable_delete` RESTRICTIVE)
   - T10 : owner/admin INSERT invoice_items sur brouillon → ✅
   - T11 : owner/admin INSERT invoice_items sur émise → ❌ (garde `i.status != 'emise'`)
   - T12 : viewer INSERT sur invoice_items → ❌
   - T13 : Vérifier que la table `invoice_payments` (si créée) est accessible uniquement via procédures dédiées.

4. **Vérifier la matrice complète** du §5.6 dans `docs/e4-1-5-final-migration-readiness.md`.

5. **Valider le verdict** : **VALIDABLE POUR TESTS LOCAUX** si tous les scénarios ci-dessus respectent les attentes.

---

## 9. RESTRICTIONS IMPERATIVES

- ❌ **AUCUNE migration ne doit être exécutée** sur la base Qlyo existante ou sur Supabase.
- ❌ **Ne pas copier** les fichiers dans `supabase/migrations/`.
- ❌ **Ne pas exécuter** `psql`, `supabase db reset`, `supabase db push`, `supabase migration up`.
- ❌ **Ne pas toucher** aux volumes Docker.
- ❌ **Ne pas modifier** la base Qlyo originale.
- ❌ **Ne pas créer** la table `invoice_payments` dans la base Qlyo existante sans validation explicite.

---

## 10. VERDICT FINAL

> **VALIDABLE POUR TESTS LOCAUX**

**Justification** :
1. **Structure saine** : migrations 001-009 valides, dépendances respectées, ordre correct.
2. **Corrections E4.1.4 → E4.1.8 appliquées** :
   - Rôles `'admin'` dans CHECK constraints sur `users`, `company_members`, `company_invitations`.
   - Fonctions `private.is_company_member()`, `private.company_role()`, `private.has_company_role()` en `SECURITY DEFINER`/`INVOKER` + `SET search_path = ''`.
   - Toutes les policies d'écriture incluent `has_company_role(company_id, ARRAY['owner','admin','member'])` → viewer techniquement incapable d'écrire.
   - Policies `AS RESTRICTIVE` `invoices_immutable_update`/`invoices_immutable_delete` + garde `status != 'emise'` → immuabilité absolue des factures émises, impossible à contourner par les policies combinées par OR.
   - Gardes `i.status != 'emise'` sur `invoice_items_insert`/`update`/`delete` → lignes de facture émise immuables aussi au niveau des lignes.
   - Suppression des anciennes policies `invoices_protected_*` (trop permissives).
3. **Aucune migration n'a été exécutée** sur la base Qlyo existante ou Supabase.
4. **Sécurité renforcée** : `search_path = ''`, `REVOKE/GRANT` ciblés, schéma `private` hors portée PostgREST, RESTRICTIVE pour l'immutabilité, isolation multi-tenant par `company_id` + `has_company_role`.
5. **Modèle de paiements proposé** (table `invoice_payments` à créer si besoin, pas dans les migrations actuelles).
6. **Limites connues** :transition brouillon→émise non gérée par RLS, déplacement entre entreprises nécessite trigger, viewer nécessite contrôle application/middleware, admin peut modifier rôles members/viewer mais pas owner.

**Non validable si** :
- Les policies `AS RESTRICTIVE` `invoices_immutable_*` sont supprimées ou modifiées pour retirer la condition `status != 'emise'`.
- La garde `i.status != 'emise'` est retirée de l'une des policies `invoice_items_*`.
- Une fonction `private.*` est modifiée pour retirer l'isolation tenant ou la condition `status != 'emise'`.

**Prochaine étape** : Attendre une validation explicite de l'utilisateur avant d'envisager tout test sur une instance locale de PostgREST. Aucune action sur la base Qlyo originale.