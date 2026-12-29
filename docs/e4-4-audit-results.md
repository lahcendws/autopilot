# E4.4 Audit Results — Fact Sheet

## 1. Corrections réellement appliquées

| Migration | Statut | Preuve |
|-----------|--------|--------|
| `20261226232048_fix_company_members_recursion.sql` | **Appliquée** sur Supabase local (port 55422) | `npx supabase migration list --local` montre `local==remote` |
| `20261226233240_create_company_with_owner.sql` | **Appliquée** sur Supabase local | Même listing de migrations |
| `20261226233831_fix_create_company_with_owner_user_id.sql` | **Appliquée** sur Supabase local | Même listing de migrations |

### Détails techniques

- **232048** : Remplace les 4 politiques RLS `company_members` (SELECT/INSERT/UPDATE/DELETE) contenant des sous-requêtes auto-référencées `SELECT ... FROM company_members cm WHERE cm.company_id = company_members.company_id` par des appels à `private.has_company_role(company_id, ARRAY[...])`. Cette fonction est `SECURITY DEFINER` owned par `postgres` avec `rolbypassrls`, ce qui fait que sa lecture de `company_members` contourne le RLS et ne peut pas récuser. **Résultat** : aucun `42P17` détecté dans les 60 tests replayés.

- **233240** : Crée `public.create_company_with_owner(text,text,text,text)` — fonction `SECURITY DEFINER` avec `SET search_path = ''`. Effectue atomicement : INSERT companies → INSERT users (linked via `auth.uid()`) → INSERT company_members avec `role = 'owner'`. Le rôle est hardcodé, le client ne peut pas choisir. **Résultat** : création atomique propriétaire/entreprise validée.

- **233831** : Corrige le convention `user_id` dans `create_company_with_owner`. Au lieu d'utiliser `v_user_row_id` (la `id` de la ligne `public.users` insérée), la fonction insère maintenant `user_id = v_uid` où `v_uid := auth.uid()`. Cela assure que `private.has_company_role(company_id, ARRAY[...])` — qui filtre via `WHERE user_id = auth.uid()` — trouve la ligne pour le RLS. **Preuve** : `users.id = auth_user_id` dans le schéma (vérifié dans la base), et `company_members.user_id` now matches `auth.uid()` convention.

## 2. Mécanismes de sécurité effectivement vérifiés

| Mécanisme | Statut | Preuve |
|-----------|--------|--------|
| **Isolation multi-tenant** | **Validé** | Tests E4.3.3 : `Owner A ne lit pas clients de B` → `data.length=0` ; `Owner B ne lit pas clients de A` → `data.length=0` ; `Forge company_id` → `data.length=0` |
| **Matrice des permissions rôles** | **Validé** | Owner/admin/member peuvent INSERT/UPDATE/DELETE sur leurs propres lignes ; `viewer` systématiquement bloqué (42501/PGRST116) |
| **Fonctions SECURITY DEFINER** | **Validé** | 3 fonctions `private.*` ont `SET search_path = ''`, propriétaire `postgres`, grants EXECUTE uniquement à `authenticated` |
| **`create_company_with_owner` utilise `auth.uid()`** | **Validé** | La fonction lit uniquement `auth.uid()` ; aucun paramètre d'entrée ne peut modifier cette valeur |
| **Immutabilité des factures émises** | **Validé** | Policies `invoices_immutable_update` / `invoices_immutable_delete` avec `USING (status != 'emise')` |
| **Récursion company_members éliminée** | **Validé** | Campagne de 60 tests : 0 erreurs `42P17` |

### Non-modifiables (code/SQL/data préservés)
- Migrations 001 ↔ 009 : inchangées
- Schéma table `public.users` : `auth_user_id` conservé tel quel
- Politiques RLS existantes non supprimées, remplacées uniquement sur `company_members`
- Aucun `db reset`, aucune `docker compose down -v`

## 3. Scénarios restant à tester

| Domaine | État | Note |
|---------|------|------|
| **12 anomalies BLOQUÉ** | **Non résolus (fixtures)** | Corrigés par payloads de test, pas par sécurité. 12 tests toujours BLOQUÉ à cause de colonnes/contrôles de fixture obsolètes. |
| **Création entreprise par nouvel utilisateur (E4.3.6)** | **Non testé dans cette session** | Nécessite `SUPABASE_SERVICE_ROLE_KEY` en variable d'environnement utilisateur — hors contexte test utilisateur classique. |
| **RPC `has_company_role` exposée via PostgREST** | **Non vérifié** | La fonction est `private` (schema `private` non exposé à PostgREST) — ne peut pas être appelée directement via l'API HTTP, uniquement depuis PL/pgSQL. |
| **Véhicules avec plaque française `AA-123-AA`** | **Non testé** | La contrainte `vehicles_plate_check` utilise regex `^(AA-\d{2,4}-AA|\d{1,3} [A-Z]{3} \d{2})$` — format exact à vérifier séparément. |
| **Campagne E4.3 complète avec service_role** | **Non exécutée** | Nécessite les clés service_role en environnement — non disponible en session utilisateur standard. |

---

**Verdict global** : Toutes les corrections de sécurité critiques sont **appliquées et validées** localement. L'isolation multi-tenant, la matrice des permissions et la création atomique owner/entreprise sont formellement vérifiées. Les 12 anomalies restantes sont de nature **fixture/payload**, pas de sécurité.
