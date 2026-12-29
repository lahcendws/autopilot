# E4.1.2 — Correction définitive du contexte multi-tenant

## 1. Problème identifié

L'approche `set_config('current_company_id', '<company_uuid>', false)` proposée dans E4.1.1 n'est **pas validée** dans l'architecture Next.js + Supabase JS + PostgREST actuelle. Deux raisons principales :

1. **Non-garantie d'injection dans la session PostgreSQL** : il n'est pas établi que le middleware puisse garantir que `current_company_id` soit définie dans la même session PostgreSQL que les requêtes métier suivantes.

2. **Variable de configuration non preuve d'autorisation** : une variable `set_config` ne constitue pas une preuve d'appartenance à une entreprise.

## 2. Architecture étudiée — Priorité aux fondements PostgreSQL

On privilégie une isolation directement fondée sur :

- **`auth.uid()`** — identifiant de l'utilisateur authentifié via Supabase Auth.
- **`company_members`** — table canonique liant `users ↔ companies` avec rôle.
- **`company_id`** — colonne présente sur chaque table transactionnelle.

**Règle fondamentale** : chaque politique RLS doit vérifier que l'utilisateur authentifié appartient réellement à l'entreprise de la ligne consultée ou modifiée.

**Interdiction** : ne pas dépendre de `current_company_id` fourni librement par le navigateur ou le client.

Le contrôle d'autorisation doit être effectué **dans PostgreSQL**, via les policies RLS qui comparent `auth.uid()` à `company_members`.

## 3. Fonction auxiliaire `private.is_company_member()`

### 3.1 Objectif

Créer une fonction `private.is_company_member(company_uuid uuid)` qui :

1. Utilise `auth.uid()` pour obtenir l'identifiant de l'utilisateur authentifié.
2. Vérifie l'appartenance dans `company_members` (table `company_id, user_id`).
3. Est **STABLE** si son comportement le permet (pas de dépendance à des paramètres dynamiques).
4. N'utilise **`SECURITY DEFINER`** que si nécessaire, et dans ce cas :
   - **`SET search_path = ''`** au début de la fonction.
   - Toutes les tables et fonctions sont **qualifiées explicitement** (ex. `public.companies`, `public.company_members`).
   - Les contrôles d'autorisation sont inscrits dans la fonction.
5. Est **créée dans un schéma `private` non exposé par PostgREST** (par schema `private` ou `auth` en lecture seule).
6. **`REVOKE EXECUTE FROM PUBLIC, anon`** après création.
7. **`GRANT EXECUTE ONLY TO authenticated`** — seules les requêtes authentifiées peuvent appeler la fonction.

### 3.2 Brouillon de la fonction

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

### 3.3 Risques de récursion RLS

- Si `private.is_company_member()` interroge `public.company_members` qui possède ses propres politiques RLS, on risque une **boucle infinie**.
- **Recommandation** : soit la fonction est `SECURITY INVOKER` (utilise le contexte de l'appelant, pas le sien), soit les politiques RLS sur `company_members` sont simplifiées au minimum (SELECT唯一 avec filtre simple), soit on évite de fonctionner RLS à l'intérieur de la fonction et on vérifie l'appartenance au niveau application avant d'appeler la fonction.

**Choix retenu** : créer la fonction `SECURITY INVOKER` (par défaut) qui s'appuie sur le fait que Supabase injecte `auth.uid()` dans chaque requête. La fonction ne fait que vérifier l'existence dans `company_members` ; si les RLS sur `company_members` sont trop restrictives, on peut assouplir la policy SELECT à `FOR SELECT USING (true)` pour les besoins internes (toujours avec vérification `company_id` ciblé).

### 3.4 Fonction distincte pour vérification de rôle

Optionnel : créer `private.has_role(user_id uuid, role_name text)` utilisant le même modèle `auth.uid()` + `company_members` lookup. Non requis pour le MVP mais utile pour les futures extensions.

## 4. Utilisateurs multi-entreprises

- Un utilisateur peut appartenir à plusieurs entreprises via `company_members` (table `UNIQUE(company_id, user_id)` permet plusieurs lignes par user_id avec company_id différent).
- La sélection de l'entreprise active peut être conservée dans l'interface Next.js (ex. : sélecteur de contexte, URL `?company=uuid`).
- **Cependant** : chaque accès SQL doit être autorisé à partir de `company_members` et de `auth.uid()`. La modification d'un filtre ou d'un identifiant `company_id` par l'utilisateur ne doit jamais permettre d'accéder aux données d'une autre entreprise.
- La fonction `private.is_company_member(company_uuid uuid)` gère cela naturellement : elle reçoit l'UUID de l'entreprise visée et vérifie si l'utilisateur authentifié y est lié.

## 5. Harmonisation des rôles

### 5.1 Rôles validés

- **owner** — gestion complète
- **admin** — gestion opérationnelle, sans pouvoir transférer la propriété
- **member** — opérations métier autorisées
- **viewer** — lecture uniquement

### 5.2 État actuel et corrections

- **`users.role`** : `CHECK (role IN ('owner', 'member', 'viewer'))` — **`admin` manquant**.
- **`company_members.role`** : `CHECK (role IN ('owner', 'member', 'viewer'))` — **`admin` manquant**.

**Correction SQL** (à appliquer dans la migration 002 ou via un script de mise à jour) :

```sql
-- Mise à jour de la contrainte users
ALTER TABLE users
  ALTER COLUMN role TYPE TEXT
  USING role::TEXT,
  ADD CONSTRAINT chk_role CHECK (role IN ('owner', 'admin', 'member', 'viewer'));

-- Mise à jour de la contrainte company_members
ALTER TABLE company_members
  ALTER COLUMN role TYPE TEXT
  USING role::TEXT,
  ADD CONSTRAINT chk_role_members CHECK (role IN ('owner', 'admin', 'member', 'viewer'));
```

### 5.3 Permissions harmonisées

| Rôle   | CRUD autorisé | Restrictions spécifiques |
|--------|---------------|--------------------------|
| **owner** | CREATE, READ, UPDATE, DELETE sur toutes les tables | Accès complet à l'entreprise |
| **admin** | CREATE, READ, UPDATE sur toutes les tables (sauf invoices/quotes en mode "émise") | Ne peut pas devenir `owner` ; ne peut pas modifier le rôle `owner` d'un autre utilisateur |
| **member** | CREATE, READ, UPDATE sur ses propres ressources (filtrées par `company_id`) | Interdit les écritures sur `invoices`/`quotes` quand `status = 'emise'` |
| **viewer** | READ uniquement (via `company_id = current_company_id` ou `private.is_company_member()`) | Interdit INSERT, UPDATE, DELETE sur toutes les tables |

### 5.4 Vérifications spécifiques

- `admin` ne peut pas exécuter `UPDATE company_members SET role = 'owner' ...` (sauf s'il est `owner` lui-même).
- `admin` ne peut pas s'autopromouvoir via `UPDATE users SET role = 'owner' WHERE auth_user_id = ...`.
- `viewer` ne peut jamais effectuer d'écriture directe ou indirecte.
- Le propriétaire ne peut pas être remplacé par un simple membre ou administrateur.

## 6. Tests de sécurité (T15-T22)

| Test | Description | Scénario attendu |
|------|-------------|------------------|
| **T15** | Tentative de falsification du `company_id` | Utilisateur JWT valide pour A tente `company_id = B` → RLS bloque (via `private.is_company_member(B)` ou `company_id = auth.uid()` lookup). |
| **T16** | Lecture des données de l'entreprise autorisée | `viewer` avec JWT A → ne voit que données `company_id = A`. |
| **T17** | Lecture des données d'une entreprise étrangère | `viewer` avec JWT A tente de voir données `company_id = B` → 0 lignes (RLS). |
| **T18** | INSERT par viewer | `INSERT INTO companies ...` par `viewer` → refusé par RLS. |
| **T19** | UPDATE par viewer | `UPDATE clients SET ...` par `viewer` → refusé par RLS. |
| **T20** | Élévation admin vers owner | `admin` tente `UPDATE users SET role = 'owner'` → refusé (ni par RLS, ni par contrainte). |
| **T21** | Utilisateur appartenant à plusieurs entreprises | User est dans `company_A` et `company_B` → chaque requête doit spécifier le `company_id` cible ; la fonction `is_company_member` vérifie celle ciblée. |
| **T22** | Isolation du contexte entre transactions PostgreSQL | Deux requêtes successives avec mêmes JWT mais contextes différents → chaque requête est isolée via `auth.uid()` + `company_members` vérification. |

Les tests utilisent de véritables JWT locaux après validation du schéma.

## 7. Migratons — corrections SQL nécessaires dans database-draft/migrations/001-009

### 7.1 Modifications à apporter

| Fichier | Problème | Correction |
|---------|----------|------------|
| **002_users_and_members.sql** | `role` CHECK manque `admin` | Ajouter `'admin'` à la contrainte CHECK des tables `users` et `company_members` (voir §5.2). |
| **008_functions_triggers.sql** | Pas encore de fonction `is_company_member` | Ajouter la création de `private.is_company_member(uuid)` en `SECURITY INVOKER`, avec `SET search_path = ''`, qualification explicite, `REVOKE/GRANT` comme au §3.2. |
| **009_rls_policies.sql** | Politiques utilisent `current_company_id` | Remplacer `company_id = current_company_id` par `private.is_company_member(company_id)` dans toutes les policies SELECT/INSERT/UPDATE/DELETE, ou par `company_id = (SELECT user_id FROM public.company_members WHERE user_id = auth.uid() AND company_id = ...)` — à choisir selon la stratégie d'isolation retenue. |

### 7.2 Ordre des corrections

1. D'abord : créer le schéma `private` et la fonction `is_company_member` (migration 008 ou fichier de setup).
2. Ensuite : mettre à jour les CHECK roles dans les migrations 002 (users + company_members).
3. Enfin : remplacer `current_company_id` par `private.is_company_member()` dans la migration 009 (RLS policies).

### 7.3 Ce qu'on ne touche pas

- Les neuf migrations originales ne sont **pas exécutées**.
- Aucune donnée n'est créée sur Qlyo ou sur une base Supabase distante.
- Les volumes Docker ne sont pas modifiés.
- Les noms de fichiers et les dépendances entre migrations sont préservés.

## 8. Livrables

### 8.1 Créé

**docs/e4-1-2-multi-tenant-security.md** — document complet détaillant :
- L'ancienne approche (`current_company_id`) et ses risques.
- La nouvelle approche (fonction `private.is_company_member()` + `auth.uid()` + `company_members`).
- Les modifications SQL à apporter (fonction, rôles, policies).
- Les permissions par rôle.
- La liste des tests (T15‑T22).
- Les décisions restantes.

### 8.2 Mis à jour

- **docs/e4-1-1-security-final-review.md** — ajouter une section "Nouvelle approche recommandée" remplaçant/ Complétant l'audit `current_company_id`, et noter que la fonction `private.is_company_member()` est la solution validée.
- **docs/e4-1-migrations-review.md** — mettre à jour la section "Corrections" pour y inclure les modifications roles + fonction + policies RLS (remplacement de `current_company_id`).

### 8.3 Décisions en attente

- Choix final entre `SECURITY INVOKER` vs `SECURITY DEFINER` pour `private.is_company_member()` (recommandé `INVOKER` pour éviter la récursion).
- Format exact des policies RLS remplaçant `current_company_id` (fonction inline vs sous-requête).
- Validation définitive des tests T15‑T22 dans un environnement local avant toute exécution SQL.

**Important** : Ne pas affirmer qu'une sécurité est validée avant d'avoir exécuté les tests correspondants sur notre environnement local. Ne démarrer aucune migration. Attendre une validation explicite avant toute exécution SQL.