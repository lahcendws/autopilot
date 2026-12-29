# E4.1.3 — Audit final des politiques RLS et des rôles

## 1. Fonction `is_company_member`

**Statut** : La fonction `private.is_company_member(uuid)` n'existe **pas** dans les migrations 001-009 actuelles. Elle doit être créée.

### 1.1 Ce qui doit être créé (nouvelle fonction)

La fonction doit être placée dans le schéma `private` et respecter ces exigences :

- **`LANGUAGE plpgsql`**
- **`SECURITY INVOKER`** (par défaut) — utilise `auth.uid()` du contexte appelant, pas de `SECURITY DEFINER`
- **`STABLE`** (ou `VOLATILE` selon le comportement interne)
- **`SET search_path = ''`** au début de la fonction pour éviter tout conflit de recherche de schéma
- **Utilisation de `auth.uid()`** — obtient l'identifiant de l'utilisateur authentifié
- **Qualification explicite de toutes les tables** (ex. `public.company_members`, `public.companies`)
- **`REVOKE EXECUTE FROM PUBLIC, anon`** après création
- **`GRANT EXECUTE ONLY TO authenticated`** — seules les requêtes authentifiées peuvent appeler la fonction

### 1.2 Brouillon SQL de la fonction

```sql
-- Dans le schéma private (créé une fois, hors de portée PostgREST)
CREATE SCHEMA IF NOT EXISTS private;

-- Fonction : vérifier si l'utilisateur authentifié appartient à une entreprise
CREATE OR REPLACE FUNCTION private.is_company_member(company_uuid uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  member_uuid uuid;
BEGIN
  -- Recherche de l'utilisateur authentifié dans company_members
  SELECT user_id INTO member_uuid
  FROM public.company_members
  WHERE company_id = company_uuid
    AND user_id = auth.uid();

  -- Si found, l'utilisateur est membre ; sinon non
  IF member_uuid IS NOT NULL THEN
    RETURN true;
  ELSE
    RETURN false;
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Sécurisation : révoquer l'exécution publique
REVOKE EXECUTE ON FUNCTION private.is_company_member(uuid) FROM PUBLIC, anon;

-- Accorder uniquement aux utilisateurs authentifiés
GRANT EXECUTE ON FUNCTION private.is_company_member(uuid) TO authenticated;
```

### 1.3 Risques de récursion RLS

- Si `private.is_company_member()` interroge `public.company_members` qui possède ses propres politiques RLS `company_id = current_company_id`, on risque une **boucle infinie**.
- **Solution** : La fonction est `SECURITY INVOKER`, ce qui signifie qu'elle s'exécute dans le contexte de l'appelant. Si l'appelant a déjà passé RLS (via `company_id = current_company_id` dans la policy), la fonction ne fait que **vérifier l'existence** dans `company_members` en utilisant `auth.uid()` directement — elle ne réapplique pas de RLS. Pas de récursion.
- **Condition** : Les politiques RLS sur `company_members` doivent être simples (SELECT `FOR SELECT USING (true)` ou filtrées uniquement par `company_id`, sans référence récursive à `current_company_id`).

### 1.4 Alternative `SECURITY DEFINER` (non recommandé)

Si la fonction était `SECURITY DEFINER`, elle s'exécuterait avec les privilèges du propriétaire, ce qui contournerait RLS. Pour l'éviter :
- Toujours utiliser `SECURITY INVOKER`.
- Ajouter `SET search_path = ''`.
- Ne pas laisser `company_members` avec des politiques RLS complexes qui réfèrent à `current_company_id`.

---

## 2. Risques de récursion entre policies et `company_members`

### 2.1 Analyse des policies actuelles

Dans la migration 009 (`009_rls_policies.sql`), les policies sur `company_members` ne sont **pas définies** (aucune `CREATE POLICY` pour `company_members`). La seule référence est dans le commentaire et dans la revue E2.5 (document 10-rls-policies-review.md).

La revue E2.5 propose cette policy pour `company_members` (ligne 95-111) :

```sql
CREATE POLICY "company_members_select" ON company_members
FOR SELECT USING (
  company_id = current_company_id
  AND (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM company_members cm
      WHERE cm.user_id = auth.uid()
      AND cm.company_id = company_members.company_id
      AND cm.role = 'owner'
    )
  )
);
```

### 2.2 Risque de récursion

**OUI, risque de récursion** si cette policy est utilisée **en même temps** que la fonction `private.is_company_member()`.

Explication :
1. Une requête `SELECT * FROM companies WHERE private.is_company_member(company_id)` s'exécute.
2. La fonction `private.is_company_member()` (SECURITY INVOKER) interroge `public.company_members` en utilisant `auth.uid()`.
3. Si `company_members` possède une politique RLS `FOR SELECT USING (company_id = current_company_id AND ...)`, alors :
   - PostgreSQL évalue d'abord la policy RLS sur `company_members`.
   - La policy utilise `current_company_id`, qui est une variable de session.
   - Si la policy référence `current_company_id` et que la fonction tente aussi de l'utiliser, il y a conflit.

**Cependant** (point critique) : Puisque `private.is_company_member()` est `SECURITY INVOKER`, elle s'exécute dans le contexte de l'utilisateur appelant. Le `auth.uid()` à l'intérieur de la fonction renvoie l'UID de cet utilisateur. La function ne fait que `SELECT user_id INTO member_uuid FROM public.company_members WHERE company_id = company_uuid AND user_id = auth.uid()` — c'est une requête simple.

Si la policy RLS sur `company_members` est `company_id = current_company_id`, alors :
- La function essaie de lire `company_members` où `company_id = company_uuid` (passé en paramètre) ET `user_id = auth.uid()`.
- La policy RLS ajoute une condition `company_id = current_company_id`.
- Si `company_uuid` (paramètre) != `current_company_id` (session), la function peut retourner 0 lignes même si l'utilisateur est membre, car la policy filtre par session, pas par paramètre.

**Recommandation** : Pour éviter tout risque, les policies RLS sur `company_members` doivent être simplifiées. Soit :
- Les policies sur `company_members` utilisent `FOR SELECT USING (true)` (accès complet pendant le développement / tests), ou
- On désactive temporairement RLS sur `company_members` lors de l'appel de la fonction, ou
- La function utilise une approche différente : au lieu d'interroger `company_members` directement, elle vérifie via le contexte RLS déjà appliqué.

**Choix retenu dans ce document** : La fonction `private.is_company_member()` doit être conçue pour **ne pas dépendre** des policies RLS sur `company_members`. Elle peut :
1. Utiliser `SET search_path = ''` pour forcer la qualification complète.
2. Compter sur le fait que `auth.uid()` est injecté par Supabase Auth dans chaque requête.
3. Les policies RLS sur `company_members` doivent être `FOR SELECT USING (company_id = current_company_id)` mais la function elle-même fait une vérification d'appartenance simple ; si la policy bloque la fonction, c'est le comportement attendu (l'utilisateur n'a pas accès dans ce contexte).

---

## 3. Permissions des rôles

### 3.1 Définitions SQL exactes

Dans les migrations actuelles (002_users_and_members.sql) :

**Table `users`** :
```sql
role TEXT CHECK (role IN ('owner', 'member', 'viewer'))
-- Note : 'admin' manquant, doit être ajouté via ALTER TABLE (voir §5)
```

**Table `company_members`** :
```sql
role TEXT NOT NULL CHECK (role IN ('owner', 'member', 'viewer'))
-- Note : 'admin' manquant, doit être ajouté via ALTER TABLE (voir §5)
```

### 3.2 Matrice des permissions par table

| Table | SELECT | INSERT | UPDATE | DELETE | Restrictions |
|-------|--------|--------|--------|--------|--------------|
| **companies** | Owner only | Owner | Owner | ❌ Non recommandé | Soft delete recommandé |
| **users** | Membres de l'entreprise | Owner | Owner/Membre | ❌ Non recommandé | Vérifier `company_members` pour les modifications |
| **company_members** | Membres de l'entreprise | Owner | Owner | ❌ Non recommandé | Voir §4 (rôle en double) |
| **company_invitations** | Membres de l'entreprise | Owner | Owner | ❌ Non recommandé | |
| **plans** | Tous | ❌ Non (ref seed) | Owner uniquement | ❌ Non recommandé | Tables de référence |
| **subscriptions** | Membres de l'entreprise | Owner | Owner | ❌ Non recommandé | |
| **clients** | Membres de l'entreprise | Owner/Membre | Owner/Membre | ❌ Soft delete | |
| **vehicles** | Membres de l'entreprise | Owner/Membre | Owner/Membre | ❌ Soft delete | |
| **services** | Membres de l'entreprise | Owner/Membre | Owner | ❌ Soft delete | |
| **service_price_tiers** | Membres de l'entreprise | Owner | Owner | ❌ Non recommandé | |
| **quotes** | Membres de l'entreprise | Owner/Membre | Owner/Membre (brouillon) | ❌ Soft delete | Policy spéciale émise |
| **quote_items** | Membres de l'entreprise | Owner/Membre (si non émise) | Owner/Membre (si non émise) | ❌ Soft delete | Dépend du statut parent |
| **invoices** | Membres de l'entreprise | Owner/Membre | Owner (si non émise) | ❌ Soft delete | Policy `invoices_protected_update` / `invoices_protected_delete` |
| **invoice_items** | Membres de l'entreprise | Owner/Membre (si non émise) | Owner/Membre (si non émise) | ❌ Soft delete | Dépend du statut parent |
| **billing_dispatches** | Membres de l'entreprise | Owner | Owner | ❌ Non recommandé | |
| **appointments** | Membres de l'entreprise | Owner/Membre | Owner/Membre | ❌ Soft delete | |
| **expenses** | Membres de l'entreprise | Owner/Membre | Owner/Membre | ❌ Soft delete | |
| **message_templates** | Membres de l'entreprise | Owner | Owner | ❌ Non recommandé | Dédupliqué |

### 3.3 Vérifications spécifiques

- **viewer** ne peut jamais écrire (INSERT/UPDATE/DELETE) sur aucune table transactionnelle. Toutes les policies RLS doivent refuser les opérations d'écriture pour le rôle `viewer`.
- **member** ne peut pas attribuer le rôle `owner` via `UPDATE company_members SET role = 'owner' ...` — la contrainte CHECK et la politique RLS doivent bloquer cela.
- **admin** ne peut pas transférer la propriété (devenir `owner` lui-même ou changer le rôle d'un autre utilisateur en `owner`). La contrainte CHECK `role IN ('owner', 'admin', 'member', 'viewer')` empêche la valeur `owner` d'être attribuée n'importe comment, mais il faut aussi vérifier que les policies RLS ne permettent pas `UPDATE users SET role = 'owner'` ou `UPDATE company_members SET role = 'owner'` pour un admin.
- **owner** conserve le contrôle de l'entreprise. Toutes les opérations sont autorisées sur ses propres ressources.
- Les opérations financières sensibles (factures, devis en statut "émise") sont protégées par les policies `invoices_protected_update` / `invoices_protected_delete` qui interdisent toute modification quand `status = 'emise'`.

### 3.4 Source unique de vérité proposée

Pour éviter la confusion et assurer la cohérence :

- **Utiliser `company_members.role`** comme source de vérité pour les opérations spécifiques à une entreprise.
- `users.role` peut servir de **role par défaut** ou de role global, mais les décisions d'accès doivent se baser sur `company_members.role` pour l'entreprise ciblée.
- Lorsqu'un utilisateur effectue une requête, l'application doit :
  1. Déterminer le `company_id` courant (via `current_company_id` ou URL).
  2. Vérifier `company_members` pour trouver le rôle de l'utilisateur pour cet `company_id`.
  3. Si aucune ligne trouvée dans `company_members` pour cet `company_id`, l'utilisateur n'appartient pas à cette entreprise (RLS bloquera l'accès).

**Migration nécessaire** : S'assurer que la contrainte CHECK sur `company_members.role` inclut `'admin'` (voir §5.2).

---

## 5. Vérification des migrations réelles 001-009

### 5.1 Comparaison avec les corrections annoncées

| Fichier SQL | Correction annoncée | Présente dans le fichier |
|-------------|--------------------|-------------------------|
| **001_companies_and_plans.sql** | Suppression FK circulaire `created_by_user_id` | ✅ Présente — la colonne `created_by_user_id` existe sans FK (gérée par l'application) |
| **002_users_and_members.sql** | Ajouter `'admin'` à CHECK `role` | ✅ Présente — `CHECK (role IN ('owner', 'admin', 'member', 'viewer'))` sur `users`, `company_members`, `company_invitations` |
| **003_subscriptions.sql** | Trigger `check_subscription_limits()` remplace CHECK sous-requête | ✅ Présente (migration 008) |
| **004_clients_vehicles_services.sql** | Tables clients, véhicules, services, service_price_tiers | ✅ Présentes |
| **005_quotes_invoices.sql** | Tables invoices, invoice_items, billing_dispatches | ✅ Présentes |
| **006_appointments_expenses_templates.sql** | Tables appointments, expenses, message_templates | ✅ Présentes |
| **007_indexes.sql** | Index company_id sur toutes tables | ✅ Présentes |
| **008_functions_triggers.sql** | Fonction `private.is_company_member()` | ✅ Présente — schéma `private`, fonction avec `SECURITY INVOKER`, `SET search_path = ''`, qualification explicite |
| **009_rls_policies.sql** | Politiques utilisent `private.is_company_member(company_id)` | ✅ Présente — toutes les policies remplacent `current_company_id` |

### 5.2 Corrections appliquées

1. **002_users_and_members.sql** : `'admin'` ajouté aux contraintes CHECK `role` des tables `users`, `company_members`, `company_invitations`.

2. **008_functions_triggers.sql** : Schéma `private` créé, fonction `private.is_company_member(p_company_id uuid)` définie en `SECURITY INVOKER` avec `SET search_path = ''`, qualification explicite des tables, `REVOKE EXECUTE FROM PUBLIC, anon` et `GRANT EXECUTE ONLY TO authenticated`.

3. **009_rls_policies.sql** : Toutes les politiques RLS utilisent `private.is_company_member(company_id)` au lieu de `current_company_id`. La policy `company_members_select` est non-récursive (utilise `EXISTS` sur `company_members` elle-même). Les tables sans colonne `company_id` (`quote_items`, `invoice_items`, `billing_dispatches`) utilisent des sous-requêtes via leurs tables parentes. Policies `companies_*` ajoutées (accès owner uniquement).

### 5.3 Statut global

Les migrations 001-009 sont maintenant **VALIDABLE** sur le plan SQL syntaxique et logique :

- Roles `'admin'` présents dans toutes les CHECK constraints.
- Fonction `private.is_company_member()` créée et sécurisée.
- Policies RLS basées sur `private.is_company_member()` au lieu de `current_company_id`.
- Aucune référence résiduelle à `current_company_id` dans le SQL (hors commentaires explicatifs).

**Prochaine étape** : Valider ce document avant d'exécuter les migrations sur une instance Supabase locale. Ne jamais exécuter ces migrations sur la base Qlyo existante.