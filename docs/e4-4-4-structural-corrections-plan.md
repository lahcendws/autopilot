# E4.4.4 — Plan de corrections structurelles (version corrigée, modèle A)

## Modèle d'identifiants retenu : Model A (identifiants distincts)

Le schéma possède déjà un identifiant interne généré par `gen_random_uuid()` (`users.id`) et une colonne distincte `auth_user_id` liée à Supabase Auth. Le modèle retenu conserve ces identifiants distincts :

| Couche | Identifiant | Source |
|--------|-------------|--------|
| Supabase Auth | `auth.uid()` | JWT de session (identité d'authentification) |
| `public.users` | `id` | clé primaire interne, `gen_random_uuid()` |
| `public.users` | `auth_user_id` | UUID distinct, `auth_user_id = auth.uid()` au sein de `users` |
| `public.company_members` | `user_id` | référence `users(id)` (FK existante) |

Dans ce modèle, `company_members.user_id` doit valoir `users.id` (jamais `auth.uid()` directement). C'est le pont `auth.uid() → users.auth_user_id → users.id → company_members.user_id` qui permet à RLS de fonctionner.

## État des lieux avant corrections

### Données clés

| Élément | Valeur observée |
|---------|----------------|
| `public.users` total | 12 lignes |
| `users.id <> users.auth_user_id` | 1 ligne (`3afd2b19…` ≠ `ce54ce23…`) |
| `users.auth_user_id IS NULL` | 0 |
| `public.company_members` total | 11 lignes |
| Roles : owner=5, admin=2, member=2, viewer=2 |
| `public.companies` total | 9 lignes |
| Companies sans owner (owner=0) | 4 (`compA`/`compB` E43, `bbdead40`/`4f696856` E44) |
| Companies avec 1 owner | 5 (`4d3a5bfa`, `c4620ffa`, `6f162fbc` newco, `250f9f22`, `fecf8d59`) |
| Companies avec 1 owner + membres supplémentaires | 2 (`4d3a5bfa` et `250f9f22`, 4 membres actives chacune) |
| FK `company_members.user_id` | référence `users(id)` |
| Aucune contrainte `users.id = users.auth_user_id` | non définie |

### Invariants brisés

1. **`users.id = users.auth_user_id`** non garanti par schéma. 1 ligne sur 12 violée. L'équivalence est de convention uniquement.
2. **`company_members.user_id = auth.uid()`** peut entrer en conflit avec `users.id` différent de `auth.uid()`. 1 ligne test le prouve (owner dont `company_members.user_id = users.id ≠ auth.uid()`).
3. **Insertions directes `companies` sans propriétaire** : politique `companies_insert` WITH CHECK (true) permet de créer une entreprise sans users/company_members associés.
4. **Admin peut promouvoir n'importe quel membre en owner** : aucune restriction SQL sur le champ `role` dans `company_members` INSERT/UPDATE (seul CHECK schéma autorise 'owner').

### Migrations existantes à conserver intactes

Migrations E4.4 déjà appliquées (vérifiées via `npx supabase migration list --local` → local==remote pour les 13 migrations) :
- 20261226100001 à 20261226100009 (fonctions privées, RLS, tables de base)
- 20261226232048 `fix_company_members_recursion.sql`
- 20261226233240 `create_company_with_owner.sql`
- 20261226233831 `fix_create_company_with_owner_user_id.sql`

Toutes ces migrations restent en lecture seule, non modifiées. Les nouvelles corrections portent dans de **nouvelles migrations versionnées** (après 20261226233831).

### Ordre de correction recommandé

#### 1. E4.4.4-A — Aligner identifiants et fonctions RLS (modèle A)
**But** : Établir le pont `auth.uid() → users.auth_user_id → users.id → company_members.user_id` et faire en sorte que toutes les fonctions RLS l'utilisent.

**Actions** :

1. **Contrainte sur `users`** : ajouter `NOT NULL` sur `users.auth_user_id` et une FK vers `auth.users(id)` (pas de CHECK `users.id = users.auth_user_id` - supprimer cette idée du plan). La contrainte doit garantir que `users.auth_user_id` est non nul et unique, et qu'il existe une relation FK vers `auth.users(id)`.

2. **`create_company_with_owner`** : utiliser `v_user_row_id` (users.id) pour `company_members.user_id` (corriger l'incohérence entre `v_uid` et `v_user_row_id`).

3. **`private.has_company_role`** : adapter pour utiliser le jointure `users` :
   ```sql
   SELECT EXISTS (
     SELECT 1
     FROM public.company_members cm
     JOIN public.users u ON u.id = cm.user_id
     WHERE cm.company_id = p_company_id
       AND u.auth_user_id = auth.uid()
       AND cm.role = ANY(p_roles)
   );
   ```

4. **`private.company_role`** : même jointure que ci-dessus.

5. **`private.is_company_member`** : même jointure via `users.id` :
   ```sql
   SELECT user_id IS NOT NULL
   FROM public.company_members
   WHERE company_id = p_company_id
     AND user_id = u.id
     AND u.auth_user_id = auth.uid();
   ```

6. **Politiques RLS `company_members_*`** : remplacer toutes les occurrences de `user_id = auth.uid()` par la jointure via `users.id` :
   - `company_members_select`: `EXISTS (SELECT 1 FROM company_members cm JOIN public.users u ON u.id = cm.user_id WHERE cm.company_id = company_members.company_id AND u.auth_user_id = auth.uid() AND (cm.user_id = u.id OR cm.role = 'owner'))`
   - `company_members_insert`: `EXISTS (SELECT 1 FROM company_members cm JOIN public.users u ON u.id = cm.user_id WHERE cm.company_id = company_members.company_id AND u.auth_user_id = auth.uid() AND cm.role IN ('owner', 'admin') AND cm.user_id <> u.id)`
   - `company_members_update`: `FOR UPDATE USING (EXISTS (SELECT 1 FROM company_members cm JOIN public.users u ON u.id = cm.user_id WHERE cm.company_id = company_members.company_id AND u.auth_user_id = auth.uid() AND cm.role IN ('owner', 'admin') AND cm.user_id <> u.id))`
   - `company_members_delete`: `FOR DELETE USING (EXISTS (SELECT 1 FROM company_members cm JOIN public.users u ON u.id = cm.user_id WHERE cm.company_id = company_members.company_id AND u.auth_user_id = auth.uid() AND cm.role = 'owner' AND cm.user_id <> u.id))`
   - `company_members_select`: `FOR SELECT USING (EXISTS (SELECT 1 FROM company_members cm JOIN public.users u ON u.id = cm.user_id WHERE cm.company_id = company_members.company_id AND u.auth_user_id = auth.uid() AND (cm.user_id = u.id OR cm.role = 'owner')))`

7. **Fonction `private.current_user_internal_id()`** : créer une fonction SECURITY DEFINER qui retourne `users.id` à partir de `users.auth_user_id = auth.uid()`. Elle doit utiliser `SET search_path = ''` et être possédée par un rôle avec les droits nécessaires pour contourner RLS.

8. **`is_company_member`** : vérifier que cette fonction ne cause pas de récursion en consultant `company_members` dans une politique de la même table. Son statut SECURITY INVOKER actuel doit être réexaminé pour s'assurer qu'elle ne cause pas de récursion.

**Impact** :
- RLS ne sera plus brisé par des lignes orphelines (ex: owner dont `company_members.user_id = users.id ≠ auth.uid()`).
- Les fonctions privées utiliseront le pont `auth.uid() → users.auth_user_id → users.id → company_members.user_id`.
- La ligne incohérente `3afd2b19…` sera gérée par le backfill avant ajout de la FK et de la contrainte NOT NULL.

#### E4.4.4-B — Protection des rôles (corrigée)
**But** : Empêcher les admins d'attribuer ou de modifier le rôle `owner`, protéger `user_id` et `company_id` des memberships et préserver le dernier propriétaire.

**Actions** :

1. **Contrainte métier** sur `company_members.role` : interdire `role='owner'` sauf si l'utilisateur authentifié est le propriétaire primaire (`user_id = users.id` et `role = 'owner'` dans company_members). Utiliser un trigger `BEFORE INSERT OR UPDATE` qui valide via une requête sécurisée (pas de sous-requête directe sur `company_members`).

2. **Politique `company_members_insert_fixed`** : ajouter `AND company_members.role <> 'owner'` à moins que l'utilisateur ne soit le propriétaire primaire (via `private.current_user_internal_id() = users.id`).

3. **Protéger `user_id` et `company_id`** des lignes existantes : trigger empêchant le changement de `user_id` ou `company_id` sur un membership déjà créé (sauf transfert de propriété explicite).

4. **Fonction RPC sécurisée** `transfer_company_ownership(company_id, new_owner_user_id)` pour les transferts de propriété contrôlés, avec verrouillage transactionnel adapté.

**Impact** :
- Les admins ne pourront pas attribuer `owner` à un autre membre via `UPDATE` ou `INSERT` sans validation explicite.
- Le "dernier propriétaire" (user_id = users.id et role = 'owner') sera préservé.
- Les transferts de propriété seront possibles via une procédure contrôlée.

#### E4.4.4-C — Protection des entreprises (principe validé)
**But** : Empêcher les insertions directes dans `companies` et sécuriser la création par RPC `create_company_with_owner`.

**Actions** :

1. **Révoquer les privilèges INSERT directs** sur `public.companies` pour `public`, `anon` et `authenticated` :
   ```sql
   REVOKE INSERT ON public.companies FROM public, anon, authenticated;
   ```

2. **Vérifier que `create_company_with_owner` conserve ses privilèges** (SECURITY DEFINER, `SET search_path = ''`, propriétaire `postgres` avec `rolbypassrls`).

3. **Vérifier `GRANT EXECUTE`** sur `create_company_with_owner` pour `authenticated` (déjà présent : lignes 77-78 de migration 233831).

**Impact** :
- Aucune entreprise ne peut être créée sans passer par `create_company_with_owner` (RPC contrôlée, atomicité, propriétaire attribué).
- Aucune entreprise orpheline (sans owner) ne pourra exister.

#### E4.4.4-D — Tests de sécurité (corrigé)
**But** : Vérifier les quatre rôles, la création d'entreprise, les changements de rôles, les accès inter-entreprises et l'atomicité.

**Actions** :

- **Préparer une campagne de tests transactionnels** :
  ```sql
  BEGIN;
  -- Configuration d'un utilisateur authentifié (SET LOCAL role authenticated + request.jwt.claims)
  -- Exécution du scénario de test
  -- Vérification du résultat
  ROLLBACK;
  ```
- **Vérifier l'atomicité** en provoquant une erreur après une première insertion effective (ex: contrainte sur `users` déjà existante avec le même `auth_user_id`).
- **Tester les 4 rôles** (owner/admin/member/viewer) sur SELECT/INSERT/UPDATE/DELETE de chaque table.
- **Tester les promotions interdites** : admin ne peut pas créer un `role = 'owner'` via `INSERT/UPDATE company_members`.
- **Tester les accès inter-entreprises** : Owner A ne lit pas les données de Company B (déjà validé E4.4.2).
- **Tester les scénarios d'élévation** : admin ne peut pas promouvoir un membre en owner sans validation explicite.
- **Tester la concurrence sur le dernier owner** : deux sessions simultanées avec `BEGIN...ROLLBACK` pour simuler des opérations concurrentes.

**Verdict** : Après application des migrations A+B+C, tous les tests de sécurité doivent passer en lecture seule.

## Chronologie des migrations proposées (à appliquer dans cet ordre)

```bash
-- Après migration 20261226233831 (déjà appliquée), appliquer :
20261227xxxx_A_users_auth_id_check.sql        -- E4.4.4-A : contrainte NOT NULL + FK sur users.auth_user_id + backfill de la ligne incohérente
20261227xxxx_B_create_company_with_owner_fix.sql -- E4.4.4-A : user_id = v_user_row_id (users.id) dans company_members
20261227xxxx_C_private_functions_pont.sql      -- E4.4.4-A : has_company_role, company_role, is_company_member via JOIN users
20261227xxxx_D_company_members_role_protect.sql -- E4.4.4-B : politiques/restrictions rôles avec protection des identifiants
20261227xxxx_E_companies_insert_revoke.sql      -- E4.4.4-C : REVOKE INSERT sur companies
```

Chaque migration porte un commentaire `-- ⚠️ BROUILLON : ne doit JAMAIS être exécuté sur une base Supabase ou Qlyo` (comme les précédentes) et inclut des vérifications en amont pour valider l'impact avant exécution.

## Étapes suivantes

1. Revue et validation du présent plan par l'équipe (aucune migration n'est appliquée à l'étape 1).
2. Création des fichiers de migration réels sous `/supabase/migrations/20261227xxxx_*.sql`.
3. Test en environnement local sur une **copie jetable** de la base (jamais `npx supabase migration reset --local` sur la base de travail actuelle, comme déconseillé).
4. Après validation, application progressive sur l'instance de production (toujours avec backup et rollback planifié).
5. Reprise des tests E4.4.2 pour vérifier que toutes les preuves sont désormais validées.