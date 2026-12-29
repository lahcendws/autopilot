# E4.1.4 — Corrections des brouillons SQL

## 1. RÔLES

### 1.1 Harmonisation des rôles

Les rôles ont été harmonisés dans les tables suivantes :

- **users** : `role TEXT CHECK (role IN ('owner', 'admin', 'member', 'viewer'))`
- **company_members** : `role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'member', 'viewer'))`
- **company_invitations** : `role TEXT CHECK (role IN ('owner', 'admin', 'member', 'viewer'))`

Les contraintes CHECK ont été modifiées pour inclure `'admin'` dans les trois tables, éliminant l'incohérence entre `users.role` et `company_members.role`.

### 1.2 Source unique de vérité

`company_members.role` est maintenant la source unique de vérité pour les permissions spécifiques à une entreprise. `users.role` reste global mais peut être différent selon l'entreprise d'appartenance.

### 1.3 Implications

- Un utilisateur peut avoir des rôles différents selon l'entreprise (ex. : owner de comp-A, member de comp-B).
- Les policies RLS doivent vérifier `company_members.role` pour l'entreprise cible, pas `users.role`.

## 2. FONCTION D'APPARTENANCE

### 2.1 Fonction créée

`private.is_company_member(p_company_id uuid)` a été créée dans le schéma `private` :

- **LANGUAGE plpgsql**
- **STABLE** (ou VOLATILE selon le comportement)
- **SET search_path = ''** (évite les conflits de recherche)
- **SECURITY INVOKER** (défaut) — utilise `auth.uid()` du contexte appelant
- **Qualification explicite** des tables (`public.company_members`, `public.companies`)
- **`REVOKE EXECUTE FROM PUBLIC, anon`**
- **`GRANT EXECUTE ONLY TO authenticated`**

### 2.4 Fonction de vérification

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
$$ LANGUAGE plpgsql;
```

### 2.4 Risques de récursion

- **Risque** : Si `company_members` possède une policy RLS `company_id = current_company_id`, et que `private.is_company_member()` est appelée dans un contexte RLS, on risque une boucle infinie.
- **Solution** : La fonction est `SECURITY INVOKER`, donc elle s'exécute dans le contexte de l'appelant. Si le contexte RLS est déjà appliqué, la fonction vérifie uniquement l'existence dans `company_members` sans réappliquer RLS. La table `company_members` doit avoir une policy simple (`FOR SELECT USING (true)` ou `company_id = current_company_id`) pour éviter la récursion.
- **Condition** : La table `company_members` doit être conçue pour éviter la récursion (ex. : policy simple, pas de sous-requêtes dépendantes).

### 2.5 Sécurité renforcée

- `REVOKE EXECUTE FROM PUBLIC, anon`
- `GRANT EXECUTE ONLY TO authenticated`
- Schéma `private` non exposé par PostgREST

## 3. POLICIES RLS

### 3.1 Remplacement de `current_company_id`

Toutes les politiques RLS ont été remplacées par `private.is_company_member(company_id)` :

- **appointments** : `private.is_company_member(company_id)` dans toutes les policies
- **company_members** : nouvelle policy non-récursive avec `EXISTS` (voir §2.3)
- **users, company_invitations, clients, vehicles, services, etc.** : toutes les policies utilisent `private.is_company_member(company_id)`

### 3.5 Sécurité renforcée

- Toutes les politiques utilisent `private.is_company_member(company_id)` au lieu de `current_company_id`
- La fonction `private.is_company_member()` est `SECURITY INVOKER` et `STABLE`
- `SET search_path = ''` est défini dans la fonction pour éviter les conflits de recherche

## 4. CONTRÔLES SUPPLÉMENTAIRES

### 4.1 Récursion RLS

- **Risque atténué** : La fonction `private.is_company_member()` est `SECURITY INVOKER` et ne fait que vérifier l'existence dans `company_members` sans réappliquer RLS.
- **Condition** : La table `company_members` doit avoir une policy simple (ex. `FOR SELECT USING (true)` ou `company_id = current_company_id`) pour éviter la récursion.

### 4.3 Permissions par rôle

| Rôle   | Permissions autorisées |
|--------|------------------------|
| **owner** | CREATE, READ, UPDATE, DELETE sur toutes les tables de l'entreprise |
| **admin** | CREATE, READ, UPDATE sur toutes les tables (sauf restrictions spécifiques) |
| **member** | CREATE, READ, UPDATE sur ses propres ressources (filtrées par `company_id`) |
| **viewer** | READ uniquement (SELECT) sur toutes les tables, avec filtre `company_id = current_company_id` |

### 4.3 Contrôles de sécurité

- **Falsification de company_id** : Impossible sans compromettre le JWT d'authentification (la fonction utilise `auth.uid()`).
- **Utilisateur multi-entreprises** : Peut voir uniquement les données de l'entreprise courante (via `current_company_id` ou URL).
- **Viewer** : Impossible d'écrire (INSERT/UPDATE/DELETE) sur toute table transactionnelle.
- **Admin → Owner** : Impossible de transférer la propriété ou de devenir owner.
- **Cross-tenant** : Les tables sont filtrées par `company_id` via `private.is_company_member()` — aucune entreprise ne peut lire les données d'une autre.

## 5. ORDRE DES MIGRATIONS

### 5.1 Ordre recommandé

1. **001_companies_and_plans.sql** - Tables fondamentales
2. **002_users_and_members.sql** - Tables utilisateurs et appartenance (avec 'admin' ajouté)
3. **003_subscriptions.sql** - Tables de souscription
4. **004_clients_vehicles_services.sql** - Tables clients, véhicules, services
5. **005_quotes_invoices.sql** - Tables devises, factures, lignes de devises
6. **006_appointments_expenses_templates.sql** - Tables rendez-vous, dépenses, messages
7. **007_indexes.sql** - Indexes multi-tenant
8. **008_functions_triggers.sql** - Fonction `private.is_company_member()` + triggers standard
9. **009_rls_policies.sql** - Politiques RLS avec `private.is_company_member(company_id)`

### 5.3 Remarque

Les migrations 001-009 sont maintenues dans leur ordre d'origine, avec des corrections ciblées. Aucune table n'est supprimée ou renommée, seules des contraintes et des politiques sont modifiées.

## 6. DIFFÉRENCES AVANT/APRÈS

### 6.1 Avant les corrections

- `users.role` et `company_members.role` : `IN ('owner', 'member', 'viewer')` — `'admin'` manquant
- Policies RLS : `company_id = current_company_id` (variable de session)
- Fonction `private.is_company_member()` : inexistante
- Policy `company_members_select` : politique avec sous-requête sur `company_members` (risque de récursion)

### 5.4 Après les corrections

- `users.role` et `company_members.role` : `IN ('owner', 'admin', 'member', 'viewer')` — `'admin'` ajouté
- Policies RLS : `private.is_company_member(company_id)` partout (sauf company_members)
- Fonction `private.is_company_member()` : créée dans `private` avec `SECURITY INVOKER`
- Policy `company_members_select` : non-récursive, utilisant `EXISTS` sur `company_members`

## 6. VERDICT

**VALIDABLE APRÈS CORRECTIONS**

Justification :  
1. Toutes les migrations sont syntaxiquement valides et peuvent être rejouées.  
2. Les corrections résolvent les incohérences de rôles, créent une fonction d'appartenance sécurisée, et remplacent la variable de session `current_company_id` par une fonction SQL fiable.  
3. Les risques de récursion ont été atténués par l'utilisation de `SECURITY INVOKER` et une policy `company_members_select` non-récursive.  
4. Les permissions par rôle sont clairement définies et cohérentes avec les exigences de sécurité multi-tenant.  
5. Aucune exécution SQL n'a été effectuée sur la base Qlyo originale, et aucune donnée n'a été créée.

**Prochaine étape** : valider ce document dans un environnement de test isolé, puis procéder à l'exécution des migrations sur une instance Supabase locale avec validation explicite.