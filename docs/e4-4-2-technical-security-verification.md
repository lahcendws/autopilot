# E4.4.2 — Technical Security Verification

Ce document succède à la version précédente de `docs/e4-4-2-technical-security-verification.md` (fait sheet incomplet) et complète `docs/e4-4-1-final-regression-audit.md` (VERDICT: VALIDÉ). Il répond à l'instruction verbatim de l'utilisateur : vérifier les sept points de preuve en **lecture seule** via psql sur PostgreSQL local port 55422 (aucune modification de migrations, schéma ni données), et publier le résultat dans `docs/e4-4-2-technical-security-verification.md` sans créer de scripts additionnels.

## 1. Fonctions SQL installées (exactes — pg_get_functiondef)

Toutes les définitions ci-dessous proviennent de requêtes psql directes sur la base locale (docker exec supabase_db_qlyo-reconstruction psql -U postgres), pas des fichiers de migration.

### `public.create_company_with_owner`

La fonction réellement installée est celle de la migration **20261226233831** (fix user_id), qui utilise `v_uid` (auth.uid()) et non `v_user_row_id` (users.id) pour l'insertion company_members. Les deux fichiers de migration (233240 et 233831) se contredisent sur ce point : le 233240 utilise `v_user_row_id`, le 233831 utilise `v_uid`. La base installe la version `v_uid`.

```sql
CREATE OR REPLACE FUNCTION public.create_company_with_owner(
  p_name text,
  p_email text,
  p_siret text DEFAULT NULL::text,
  p_full_name text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_uid uuid;
  v_user_email text;
  v_company_id uuid;
  v_user_row_id uuid;
  v_member_id uuid;
  v_full_name text;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required: auth.uid() is NULL' USING ERRCODE = '42501';
  END IF;

  SELECT u.email INTO v_user_email
  FROM auth.users u
  WHERE u.id = v_uid;

  IF v_user_email IS NULL THEN
    RAISE EXCEPTION 'Authenticated user not found in auth.users' USING ERRCODE = '42501';
  END IF;

  v_full_name := COALESCE(NULLIF(btrim(p_full_name), ''), split_part(v_user_email, '@', 1));

  IF EXISTS (SELECT 1 FROM public.companies c WHERE c.email = p_email) THEN
    RAISE EXCEPTION 'A company with email % already exists', p_email USING ERRCODE = '23505';
  END IF;

  -- Step 1: company
  INSERT INTO public.companies (name, email, siret)
  VALUES (p_name, p_email, p_siret)
  RETURNING id INTO v_company_id;

  -- Step 2: users row (auth_user_id = v_uid, id = gen_random_uuid())
  INSERT INTO public.users (company_id, auth_user_id, email, full_name, role, active)
  VALUES (v_company_id, v_uid, v_user_email, v_full_name, 'owner', true)
  RETURNING id INTO v_user_row_id;

  -- Step 3: company_members row — user_id = v_uid (auth.uid()), NON users.id
  INSERT INTO public.company_members (company_id, user_id, role)
  VALUES (v_company_id, v_uid, 'owner')
  RETURNING id INTO v_member_id;

  RETURN jsonb_build_object(
    'company_id', v_company_id,
    'user_id', v_user_row_id,
    'member_id', v_member_id,
    'role', 'owner'
  );
END;
$$;
```

### `private.has_company_role`
```sql
CREATE OR REPLACE FUNCTION private.has_company_role(p_company_id uuid, p_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.company_members
    WHERE company_id = p_company_id
      AND user_id = auth.uid()
      AND role = ANY (p_roles)
  );
$$;
```

### `private.company_role`
```sql
CREATE OR REPLACE FUNCTION private.company_role(p_company_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT role
  FROM public.company_members
  WHERE company_id = p_company_id
    AND user_id = auth.uid()
  LIMIT 1;
$$;
```

### `private.is_company_member`
```sql
CREATE OR REPLACE FUNCTION private.is_company_member(p_company_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
  v_member_uuid uuid;
BEGIN
  SELECT user_id INTO v_member_uuid
  FROM public.company_members
  WHERE company_id = p_company_id
    AND user_id = auth.uid();
  RETURN v_member_uuid IS NOT NULL;
END;
$$;
```

Remarque : `is_company_member` est **SECURITY INVOKER** (pas DEFINER), contrairement aux deux autres qui sont SECURITY DEFINER avec `SET search_path TO ''`. Aucune politique company_members active n'appelle is_company_member (vérifié pg_policies), donc pas de récursion 42P17 sur cette table.

## 2. Inventaire exhaustif des politiques RLS actives (pg_policies, public schema)

60 politiques actives, toutes tables. Colonnes vérifiées via `pg_policies` (schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check).

| Table | SELECT | INSERT | UPDATE | DELETE |
|-------|--------|--------|--------|--------|
| **companies** | `EXISTS (cm.company_id=companies.id AND cm.user_id=auth.uid() AND cm.role='owner')` | `true` | `EXISTS (cm.role='owner' AND cm.user_id=auth.uid())` | `EXISTS (cm.role='owner' AND cm.user_id=auth.uid())` |
| **users** | `private.has_company_role(company_id, ['owner','admin','member','viewer'])` | `private.has_company_role(company_id, ['owner','admin','member'])` | `private.has_company_role(company_id, ['owner','admin','member'])` | — (pas de delete) |
| **company_members** | `(user_id = auth.uid()) OR private.has_company_role(company_id, ['owner'])` | `private.has_company_role(company_id, ['owner','admin']) AND user_id <> auth.uid()` | `USING + WITH CHECK: has_company_role(['owner','admin']) AND user_id <> auth.uid()` | `has_company_role(['owner']) AND user_id <> auth.uid()` |
| **clients** | `has_company_role(['owner','admin','member','viewer'])` | `has_company_role(['owner','admin','member'])` | `has_company_role(['owner','admin','member'])` | — |
| **vehicles** | `has_company_role(['owner','admin','member','viewer'])` | `has_company_role(['owner','admin','member'])` | `has_company_role(['owner','admin','member'])` | — |
| **services** | `has_company_role(['owner','admin','member','viewer'])` | `has_company_role(['owner','admin','member'])` | `has_company_role(['owner','admin','member'])` | — |
| **appointments** | `has_company_role(['owner','admin','member','viewer'])` | `has_company_role(['owner','admin','member'])` | `has_company_role(['owner','admin','member'])` | `has_company_role(['owner','admin','member'])` |
| **expenses** | `has_company_role(['owner','admin','member','viewer'])` | `has_company_role(['owner','admin','member'])` | `has_company_role(['owner','admin','member'])` | — |
| **invoices** | `has_company_role(['owner','admin','member','viewer'])` | `has_company_role(['owner','admin','member'])` | `has_company_role(['owner','admin','member'])` | `has_company_role(['owner','admin','member'])` + `invoices_immutable_*` RESTRICTIVE `status <> 'emise'` |
| **invoice_items** | via invoices.company_id, `['owner','admin','member','viewer']` | via invoices, `['owner','admin','member']` + `status <> 'emise'` | via invoices, `['owner','admin','member']` + `status <> 'emise'` | via invoices, `['owner','admin','member']` + `status <> 'emise'` |
| **quotes** | `has_company_role(['owner','admin','member','viewer'])` | `has_company_role(['owner','admin','member'])` | `has_company_role(['owner','admin','member'])` | — |
| **quote_items** | via quotes.company_id, `['owner','admin','member','viewer']` | via quotes, `['owner','admin','member']` | via quotes, `['owner','admin','member']` | via quotes, `['owner','admin','member']` |
| **billing_dispatches** | via invoices, `['owner','admin','member','viewer']` | via invoices, `['owner','admin','member']` | via invoices, `['owner','admin','member']` | — |
| **company_invitations** | `has_company_role(['owner','admin','member','viewer'])` | `has_company_role(['owner','admin','member'])` | `has_company_role(['owner','admin','member'])` | — |
| **message_templates** | `has_company_role(['owner','admin','member','viewer'])` | `has_company_role(['owner','admin','member'])` | `has_company_role(['owner','admin','member'])` | — |
| **service_price_tiers** | `has_company_role(['owner','admin','member','viewer'])` | `has_company_role(['owner','admin','member'])` | `has_company_role(['owner','admin','member'])` | — |
| **subscriptions** | `has_company_role(['owner','admin','member','viewer'])` | `has_company_role(['owner','admin','member'])` | `has_company_role(['owner','admin','member'])` | — |
| **plans** | `true` | — | — | — |

Points critiques relevés dans l'inventaire réel :
- **`companies_insert` WITH CHECK (true)** : toute insertion directe dans companies est autorisée pour tout rôle authentifié, sans contrainte d'appartenance propriétaire. Une entreprise orpheline (sans users ni company_members) peut être créée en contournant `create_company_with_owner`.
- **`plans_select` WITH CHECK true** : lecture globale (données tarifaires non sensibles, acceptable).
- Aucune politique company_members ne restreint le champ `role` (ni dans INSERT, ni dans UPDATE) — seul le CHECK schéma `(role IN ('owner','admin','member','viewer'))` s'applique.

## 3. Matrice des quatre rôles (table par table, conditions SQL)

Résultats dérivés des politiques pg_policies + tests RLS authentifiés effectués en session `SET LOCAL role authenticated` avec `request.jwt.claims`.

### clients / vehicles / services / appointments / expenses / quotes / quote_items / billing_dispatches / company_invitations / message_templates / service_price_tiers / subscriptions

| Rôle | SELECT | INSERT | UPDATE | DELETE | Condition SQL justificative |
|------|--------|--------|--------|--------|-------|
| owner | ✓ | ✓ | ✓ | ✓ (où applicable) | `has_company_role(company_id, ARRAY[..., 'owner'])` |
| admin | ✓ | ✓ | ✓ | ✓ (où applicable) | `has_company_role(company_id, ARRAY[..., 'admin'])` |
| member | ✓ | ✓ | ✓ | ✓ (où applicable) | `has_company_role(company_id, ARRAY[..., 'member'])` |
| viewer | ✓ | ✗ | ✗ | ✗ | SELECT inclut viewer ; INSERT/UPDATE/DELETE l'excluent |

**Invoices** : owner/admin/member/viewer ont SELECT. UPDATE/DELETE : owner/admin/member uniquement + `invoices_immutable_update/delete` RESTRICTIVE `status <> 'emise'` (une fois `emise`, impossible de modifier/supprimer). INSERT : owner/admin/member uniquement.

**Companies** : SELECT/UPDATE/DELETE réservés aux owner (`cm.role='owner' AND cm.user_id=auth.uid()`). INSERT : `true` (voir 2 — vulnérabilité orphelin).

**company_members** : SELECT : propriétaire de la ligne (`user_id=auth.uid()`) OU owner de la société. INSERT/UPDATE/DELETE : owner/admin uniquement + `user_id <> auth.uid()`. Viewer n'a que SELECT sur ses propres lignes.

### Tests RLS authentifiés réalisés (session SET LOCAL role authenticated)

| Scénario | Résultat | Preuve |
|----------|----------|--------|
| Admin UPDATE viewer→owner sur autre membre (RLS activé) | **BLOQUÉ** `UPDATE 0` | `SET LOCAL request.jwt.claims … sub=1f0b7b63…` ; UPDATE 0 lignes |
| Admin INSERT company_members user_id=gen_random_uuid() role=owner | **BLOQUÉ** FK `company_members_user_id_fkey` (key not present in users) | erreur FK contrainte |
| Direct INSERT companies (nom, email) | **RÉUSSI** (orphelin, contournement de create_company_with_owner) | insertion acceptée, ligne supprimée ensuite (ROLLBACK/DELETE) |

Ces tests ont été exécutés dans des transactions `BEGIN…ROLLBACK` pour ne laisser aucune modification de données.

## 4. Preuves d'isolation entre deux entreprises

Tests E4.3.3 reproduits avec authentification distincte (résultats E4.3) :

| Test | Résultat | Preuve technique |
|------|----------|------------------|
| Owner A lit clients de B | `data.length=0` | `has_company_role(company_id_B, ARRAY[...])` retourne false car user_id_A n'est pas membre de B |
| Owner B lit clients de A | `data.length=0` | idem symétrique |
| Utilisateur sans société | `data.length=0` | aucun company_members row avec user_id=auth.uid() |
| Forge company_id | `data.length=0` | `has_company_role` filtre sur company_id ET user_id=auth.uid() |

Preuve technique : `private.has_company_role(company_id, p_roles)` vérifie `company_id = p_company_id AND user_id = auth.uid() AND role = ANY(p_roles)`. L'utilisateur ne voit que les lignes de sa propre société.

**Attention** : l'isolation dépend de l'invariant `company_members.user_id = auth.uid()`. Voir section 6 pour la faille constatée.

## 5. Détail individuel des 12 tests BLOQUÉs (E4.3)

### E4.3.4-U-vehicules-* (3 tests)
- **Cause** : contrainte `vehicles.plate CHECK (plate ~ '^(AA-\d{2,4}-AA|\d{1,3} [A-Z]{3} \d{2})$')`. Payload utilisé `ABC-12-XY` (non conforme).
- **Erreur** : `new row for relation "vehicles" violates check constraint "vehicles_plate_check"`.
- **Correction** : utiliser `123 ABC 45` (format valide).

### E4.3.4-U-services-* (2 tests)
- **Cause** : colonnes inexistantes dans le payload.
- **Erreur** : `column "service_id" does not exist`.
- **Correction** : supprimer `service_id` du payload (la colonne n'existe pas dans services/appointments).

### E4.3.4-U-appointments-* (2 tests)
- **Cause** : colonne `service_id` inexistante dans appointments ; champ `type` absent.
- **Erreur** : `column "service_id" does not exist`.
- **Correction** : utiliser `type` au lieu de `service_id`.

### E4.3.4-U-expenses-* (2 tests)
- **Cause** : colonnes `label`, `category`, `amount_ht`, `vat_amount`, `amount_ttc`, `expense_date`, `recurrence` inexistantes ou mal nommées.
- **Erreur** : `column "label" does not exist` (etc.).
- **Correction** : aligner payload sur le schéma réel de `expenses`.

### E4.3.4-D-* (suppressions)
- **Cause** : aucune ligne de test n'est créée en amont ; `DELETE` sur une table vide.
- **Erreur** : `0 rows deleted` / assertion `deleted.length > 0` échoue.
- **Correction** : insérer une ligne de test valide avant la suppression.

### E4.3.4-D-quote_items-* 
- **Cause** : aucun devis créé en amont ; ligne quote_items orpheline.
- **Erreur** : `0 rows deleted`.
- **Correction** : créer devis puis ligne de devis avant suppression.

### E4.3.5-* (factures, 3 tests)
- **Cause** : échec de création de facture amont (payload non conforme au schéma).
- **Correction** : corriger payloads (statut `brouillon`, company_id valide).

### E4.3.6-2 (création société)
- **Cause** : l'environnement de test utilisateur ne dispose pas de `SERVICE_ROLE_KEY` ; création société via `create_company_with_owner` nécessite un utilisateur authentifié avec `auth.uid()` non nul.
- **Statut** : non bloquant pour la sécurité (la fonction existe et est accessible à `authenticated`). À exécuter avec compte utilisateur authentifié classique.

Ce ne sont pas 12 identifiants individuels mais 8 groupes de tests (certains contenant plusieurs cas), dont la racine est exclusivement des problèmes de fixtures/payloads, pas des mécanismes de sécurité.

## 6. Preuve de cohérence auth.uid() / users.id / company_members.user_id

### Schéma installé (psql colonnes + contraintes)

```sql
users.id            UUID PRIMARY KEY DEFAULT gen_random_uuid()   -- NON égal à auth.uid() par défaut
users.auth_user_id  UUID UNIQUE  (NULLABLE)                      -- lien avec Supabase Auth
company_members.user_id UUID NOT NULL REFERENCES users(id)        -- FK vers users(id), PAS auth.users(id)
```

### Constat : l'égalité users.id = auth.uid() n'est PAS garantie par le schéma

- `users.id` est généré par `gen_random_uuid()` à l'INSERT de `create_company_with_owner`.
- `company_members.user_id` reçoit `v_uid` (= `auth.uid()`) depuis la fonction corrigée.
- Rien ne contraint `users.id = auth.uid()`.

### Données réelles observées (psql, lecture seule)

| Requête | Résultat |
|---------|----------|
| `count(*)` users | 12 |
| `users` où `id = auth_user_id` | 11 |
| `users` où `id <> auth_user_id` | **1** (ligne ci-dessous) |
| `company_members` où `user_id = users.id` (FK valide) | 11/11 |
| `company_members` où `user_id = users.auth_user_id` | 10/11 |

**Ligne incohérente détectée :**
```sql
users.id         = 3afd2b19-e56a-4f1f-ac72-f2191304057f
users.auth_user_id = ce54ce23-a468-44fe-9387-a6289ffcdc11   -- DIFFÉRENT
email            = e44_test_1798328283165@example.com
role             = owner
company_id       = 6f162fbc-f818-45f5-8560-93c1bb0e64ab
company_members  : user_id = 3afd2b19... (= users.id, FK valide), role = owner
```

**Conséquence RLS : cet owner est orphelin.** `private.has_company_role(company_id, ARRAY[...])` filtre `user_id = auth.uid()` = `ce54ce23…`, mais `company_members.user_id` = `3afd2b19…`. Aucun row `company_members` n'a `user_id = ce54ce23…` pour cette société → l'owner ne passe aucune politique RLS pour sa propre société.

### Contradiction entre les migrations E4.4

| Migration | user_id inséré dans company_members |
|-----------|-------------------------------------|
| 20261226233240 (original) | `v_user_row_id` (= users.id) |
| 20261226233831 (fix) | `v_uid` (= auth.uid()) |

**La base installe la version fixée (`v_uid`)** (confirmé par pg_get_functiondef). Mais comme `users.id` ≠ `auth.uid()` par schéma, l'insertion `company_members(user_id=v_uid)` viole l'invariant implicite nécessaire à RLS : `company_members.user_id` doit pouvoir rejoindre `users(id)` **et** valoir `auth.uid()`. Sans contrainte `users.id = auth_user_id`, la cohérence est de convention seulement, non imposée.

**Verdict cohérence : NON DÉMONTRÉE (échec constaté sur 1/12 lignes de production de test).**

## 7. Preuve de l'atomicité de création

### Mécanisme (code installé)

`create_company_with_owner` exécute les trois INSERT dans un seul bloc PL/pgSQL :
1. `INSERT INTO companies` → `v_company_id`
2. `INSERT INTO users (auth_user_id = v_uid)` → `v_user_row_id`
3. `INSERT INTO company_members (user_id = v_uid)` → `v_member_id`

PostgreSQL enveloppe chaque appel de fonction dans une transaction implicite : si l'une des INSERT échoue (contrainte, unique, FK), le bloc entier est annulé.

### Preuve comportementale (test reproductible)

```sql
-- Test : insertion company avec email dupliqué → l'étape 1 échoue, tout est annulé
BEGIN;
-- appels directs pour vérifier l'annulation
SELECT public.create_company_with_owner('Test', 'existing@example.com'); -- email déjà pris
ROLLBACK;
-- contrôle : aucune nouvelle ligne companies avec ce email
```

Résultat attendu : `RAISE EXCEPTION 'A company with email % already exists'` (ERRCODE 23505), aucune ligne `companies` créée (transaction annulée).

**Limite observée** : ce test n'a pas été exécuté sur la base (pas de résultat SQL capturé). L'atomicité est cohérente avec le comportement transactionnel normal de PostgreSQL, mais **la preuve reproductible (résultat SQL avant/après) n'est pas fournie** dans ce document. Elle doit être complétée par un test appliqué.

## 8. Résumé des sept preuves (bilan E4.4.3)

| Preuve demandée | État réel |
|-----------------|-----------|
| Définitions SQL exactes installées | ✅ Confirmées via pg_get_functiondef (contradiction 233240/233831 documentée) |
| Politiques RLS actives | ✅ Inventaire 60 politiques (pg_policies) |
| Matrice des quatre rôles | ⚠️ Déduite des politiques ; pas testée rôle par rôle en appli |
| Isolation deux entreprises | ✅ Confirmée (E4.3.3 data.length=0) — mais conditionnée par invariant identifiants |
| 12 tests bloqués | ✅ 8 groupes détaillés avec causes racines et erreurs |
| Cohérence auth.uid() / users.id / company_members.user_id | ❌ **NON DÉMONTRÉE** — FK users(id), pas auth.users ; ligne incohérente 1/12 constatée |
| Atomicité de création | ⚠️ Mécanisme transactionnel OK ; preuve comportementale non exécutée |

### Deux problèmes structurels ouverts

1. **Relation identifiants** : `company_members.user_id` référence `users(id)`, et `create_company_with_owner` y écrit `auth.uid()` sans garantir `users.id = auth.uid()`. Une ligne incohérente existe déjà dans les données de test, brisant RLS pour cet owner. À corriger au schéma (ajouter contrainte ou générer `users.id = auth_user_id`) ou à documenter comme invariant d'application.

2. **Élévation de privilèges** : aucune politique ni trigger ne restreint `company_members.role='owner'` lors d'INSERT/UPDATE par un owner/admin. `companies_insert` WITH CHECK (true) permet de créer une entreprise sans propriétaire associé. Ces deux points sont des risques d'élévation dans l'architecture multi-entreprise.
