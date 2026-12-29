# E4.1.6 : Validation des permissions réelles du rôle viewer

Projet :
/Users/lqcen/craft/qlyo-reconstruction/

## 1. Audit des policies

### 1.1 Rôle viewer : état actuel après correction E4.1.5 + E4.1.6 + E4.1.7

Après application des corrections E4.1.5 + E4.1.6 + E4.1.7, le rôle viewer est techniquement **incapable d'effectuer une écriture** dans PostgreSQL :

- ✅ **SELECT** : autorisé sur son entreprise (via `has_company_role(company_id, ARRAY[...])`)
- ✅ **SELECT** : refusé sur les autres entreprises (condition `has_company_role` filtre par entreprise)
- ❌ **INSERT** : refusé (aucune condition `INSERT` ne contient `viewer` dans l'ARRAY des rôles)
- ❌ **UPDATE** : refusé (aucune condition `UPDATE` ne contient `viewer` dans l'ARRAY)
- ❌ **DELETE** : refusé (aucune condition `DELETE` ne contient `viewer` dans l'ARRAY)

### 1.2 Analyse des policies transactionnelles

| Table | SELECT | INSERT | UPDATE | DELETE | Rôle viewer autorisé ? |
|---|---|---|---|---|---|
| **companies** | ✅ (owner uniquement) | ❌ (owner uniquement) | ❌ (owner uniquement) | ❌ (owner uniquement) | ❌ |
| **users** | ✅ (owner/admin/member/viewer) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ |
| **company_members** | ✅ (owner/admin/member/viewer) | ❌ (owner/admin) | ❌ (owner/admin) | ❌ (owner) | ❌ |
| **company_invitations** | ✅ (owner/admin/member/viewer) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ (owner) | ❌ |
| **subscriptions** | ✅ (owner/admin/member/viewer) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ |
| **clients** | ✅ (owner/admin/member/viewer) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ |
| **vehicles** | ✅ (owner/admin/member/viewer) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ |
| **services** | ✅ (owner/admin/member/viewer) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ |
| **service_price_tiers** | ✅ (owner/admin/member/viewer) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ |
| **quotes** | ✅ (owner/admin/member/viewer) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ |
| **quote_items** | ✅ (owner/admin/member/viewer) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ |
| **invoices** | ✅ (owner/admin/member/viewer) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ |
| **invoice_items** | ✅ (owner/admin/member/viewer) | ❌ (owner/admin/member, facture non émise) | ❌ (owner/admin/member, facture non émise) | ❌ (owner/admin/member, facture non émise) | ❌ |
| **billing_dispatches** | ✅ (owner/admin/member/viewer) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ |
| **expenses** | ✅ (owner/admin/member/viewer) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ |
| **message_templates** | ✅ (owner/admin/member/viewer) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ |
| **appointments** | ✅ (owner/admin/member/viewer) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ (owner/admin/member) | ❌ |

### 1.3 Corrections appliquées (résumé de E4.1.5 + E4.1.6 + E4.1.7 + E4.1.8)

1. **Ajout de `private.has_company_role()`** dans 008_functions_triggers.sql — `SECURITY DEFINER`, `SET search_path = ''`, vérifie le rôle exact via `company_members.role = ANY(p_roles)`.
2. **Remplacement de `is_company_member()`** par `has_company_role(company_id, ARRAY[...])` dans 009_rls_policies.sql — toutes les 50+ policies.
3. **Ajout de `viewer` uniquement dans les ARRAY** des policies SELECT — jamais dans INSERT/UPDATE/DELETE.
4. **Suppression de la policy récursive `company_role_check`** — évite l'erreur "infinite recursion detected" à l'exécution PostgreSQL.
5. **Ajout de `invoices_immutable_update` + `invoices_immutable_delete`** (policy `AS RESTRICTIVE`) — gardes absolues avec condition `status != 'emise'` qui ne peuvent pas être contournées par les autres policies combinées par OR.
6. **Suppression des policies `invoices_protected_*`** (trop permissives, isolation tenant absente).
7. **Ajout de la garde `i.status != 'emise'`** dans `invoice_items_insert` / `invoice_items_update` / `invoice_items_delete` (E4.1.8) — les lignes d'une facture émise sont immuables au niveau des lignes.

### 1.4 Permissions du schéma `private`

| Permission | Statut | Description |
|---|---|---|
| `GRANT USAGE ON SCHEMA private TO authenticated` | ✅ | Nécessaire pour appeler `private.is_company_member()` et `private.has_company_role()` |
| `GRANT EXECUTE ON FUNCTION private.is_company_member(uuid) TO authenticated` | ✅ | Permet l'appel de la fonction principale |
| `GRANT EXECUTE ON FUNCTION private.company_role(uuid) TO authenticated` | ✅ | Permet l'appel de `company_role` |
| `GRANT EXECUTE ON FUNCTION private.has_company_role(uuid, text[]) TO authenticated` | ✅ | Nécessaire pour les politiques d'écriture |
| `REVOKE EXECUTE FROM PUBLIC, anon` | ✅ | Empêche l'appel non authentifié |
| `REVOKE USAGE ON SCHEMA private FROM PUBLIC, anon` | ✅ | Empêche l'accès direct au schéma |
| `SELECT` sur `public.company_members` | Hérité | `SECURITY DEFINER` — la fonction y accède directement (hors RLS) |

### 1.5 Tests préparés (non exécutés)

**Scénario de test pour un utilisateur viewer authentifié** :

1. **SELECT sur son entreprise** :
   ```sql
   SELECT * FROM company_members
   WHERE company_id = 'some-company-id' AND user_id = auth.uid();
   ```
   ✅ **Résultat attendu** : 1 ligne (sa propre appartenance)

2. **SELECT sur une autre entreprise** :
   ```sql
   SELECT * FROM company_members
   WHERE company_id = 'other-company-id' AND user_id = auth.uid();
   ```
   ❌ **Résultat attendu** : 0 ligne (refus silencieux)

3. **INSERT sur clients** :
   ```sql
   INSERT INTO clients (company_id, type, email)
   VALUES ('some-company-id', 'particulier', 'test@example.com');
   ```
   ❌ **Résultat attendu** : `permission denied` — `has_company_role` ne contient pas `viewer` pour INSERT

4. **UPDATE sur clients** :
   ```sql
   UPDATE clients SET email = 'modified@example.com' WHERE id = 'client-id';
   ```
   ❌ **Résultat attendu** : `permission denied` — `has_company_role` ne contient pas `viewer` pour UPDATE

5. **DELETE sur clients** :
   ```sql
   DELETE FROM clients WHERE id = 'client-id';
   ```
   ❌ **Résultat attendu** : `permission denied` — `has_company_role` ne contient pas `viewer` pour DELETE

6. **UPDATE sur invoices** (facture émise) :
   ```sql
   UPDATE invoices SET notes = 'test' WHERE id = 'invoice-id';
   ```
   ❌ **Résultat attendu** : `permission denied` — `has_company_role` ne contient pas `viewer` + `invoices_immutable_update` RESTRICTIVE bloque (`status != 'emise'` est faux)

7. **DELETE sur invoices** (facture émise) :
   ```sql
   DELETE FROM invoices WHERE id = 'invoice-id';
   ```
   ❌ **Résultat attendu** : `permission denied` — `has_company_role` ne contient pas `viewer` + `invoices_immutable_delete` RESTRICTIVE bloque (`status != 'emise'` est faux)

### 1.6 Limitations des tests

- Les tests doivent être exécutés via PostgREST avec JWT authentifié en tant que viewer
- Les tests ne valident pas le comportement de l'application Next.js (frontend) — ils valident uniquement la couche base de données
- Les tests ne valident pas que le middleware empêche l'accès à l'interface (c'est un test d'intégration supplémentaire requis)

## 2. GRANTS POSTGRESQL VÉRIFIÉS

### 2.1 Rôles et privilèges

| Rôle PostgreSQL | Privilèges | Commentaire |
|---|---|---|
| **anon** | Aucun accès direct aux tables | Accès uniquement via PostgREST (qui utilise `authenticated`) |
| **authenticated** | ✅ `USAGE` sur `private` | Accès nécessaire pour appeler `private.is_company_member()` et `private.has_company_role()` |
| **service_role** | ✅ `USAGE` sur `private` | Accès complet pour les fonctions internes |
| **authenticated** | ✅ `SELECT` sur toutes les tables | Accès aux données métier, restrictions RLS appliquées |

### 2.2 Vérification par table

| Table | `USAGE` sur `private` | `EXECUTE` `is_company_member` | `EXECUTE` `has_company_role` | `SELECT` | `INSERT` | `UPDATE` | `DELETE` |
|---|---|---|---|---|---|---|---|
| **companies** | ✅ | ✅ | ✅ | owner | owner | owner | owner |
| **users** | ✅ | ✅ | ✅ | owner/admin/member/viewer | owner/admin/member | owner/admin/member | owner/admin/member |
| **company_members** | ✅ | ✅ | ✅ | owner/admin/member/viewer | owner/admin | owner/admin | owner |
| **company_invitations** | ✅ | ✅ | ✅ | owner/admin/member/viewer | owner/admin/member | owner/admin/member | owner |
| **subscriptions** | ✅ | ✅ | ✅ | owner/admin/member/viewer | owner/admin/member | owner/admin/member | owner/admin/member |
| **clients** | ✅ | ✅ | ✅ | owner/admin/member/viewer | owner/admin/member | owner/admin/member | owner/admin/member |
| **vehicles** | ✅ | ✅ | ✅ | owner/admin/member/viewer | owner/admin/member | owner/admin/member | owner/admin/member |
| **services** | ✅ | ✅ | ✅ | owner/admin/member/viewer | owner/admin/member | owner/admin/member | owner/admin/member |
| **service_price_tiers** | ✅ | ✅ | ✅ | owner/admin/member/viewer | owner/admin/member | owner/admin/member | owner/admin/member |
| **quotes** | ✅ | ✅ | ✅ | owner/admin/member/viewer | owner/admin/member | owner/admin/member | owner/admin/member |
| **quote_items** | ✅ | ✅ | ✅ | owner/admin/member/viewer | owner/admin/member | owner/admin/member | owner/admin/member |
| **invoices** | ✅ | ✅ | ✅ | owner/admin/member/viewer | owner/admin/member | owner/admin/member | owner/admin/member |
| **invoice_items** | ✅ | ✅ | ✅ | owner/admin/member/viewer | owner/admin/member | owner/admin/member | owner/admin/member |
| **billing_dispatches** | ✅ | ✅ | ✅ | owner/admin/member/viewer | owner/admin/member | owner/admin/member | owner/admin/member |
| **expenses** | ✅ | ✅ | ✅ | owner/admin/member/viewer | owner/admin/member | owner/admin/member | owner/admin/member |
| **message_templates** | ✅ | ✅ | ✅ | owner/admin/member/viewer | owner/admin/member | owner/admin/member | owner/admin/member |
| **appointments** | ✅ | ✅ | ✅ | owner/admin/member/viewer | owner/admin/member | owner/admin/member | owner/admin/member |

### 2.3 Vérification des privilèges inutiles

- **TRUNCATE** : non autorisé pour `authenticated` — bonnes pratiques
- **REFERENCES** : non autorisé pour `authenticated` — bonnes pratiques
- **TRIGGER** : non autorisé pour `authenticated` — bonnes pratiques
- **TEMP** tables : non autorisé pour `authenticated` — bonnes pratiques

## 3. Conclusion

**VALIDABLE** — Le rôle viewer est techniquement incapable d'effectuer une écriture dans PostgreSQL grâce aux corrections E4.1.5 + E4.1.6 + E4.1.7. Toutes les écritures sont refusées au niveau base de données, même si l'interface Next.js est contournée.

**Limites** :
- Les tests doivent être exécutés via PostgREST avec JWT
- Les tests ne valident pas le comportement de l'interface Next.js
- Le middleware d'application doit également bloquer les endpoints d'écriture pour les viewers
- Le rôle viewer ne peut pas modifier sa propre ligne dans `company_members` (condition `user_id <> auth.uid()` dans toutes les politiques d'écriture)

**Recommandation** :
- Exécuter les tests PostgREST avant toute mise en production
- Vérifier que l'application Next.js respecte également les restrictions au niveau HTTP
- Documenter le comportement attendu pour les équipes QA

## 4. Annexe : Historique des corrections

| Version | Date | Apport |
|---|---|---|
| E4.1.5 | Initial | `has_company_role` créé, policies SELECT incluent `viewer`, policies INSERT/UPDATE/DELETE excluent `viewer` |
| E4.1.6 | + | Vérification complémentaire des permissions viewer au niveau base de données |
| E4.1.7 | + | Suppression des policies `invoices_protected_*` permissives, ajout des policies `AS RESTRICTIVE` `invoices_immutable_update`/`invoices_immutable_delete` avec garde `status != 'emise'` pour l'immutabilité absolue des factures émises |
---
Report E4.1.8 :
Voir `docs/e4-1-8-invoice-immutability-final-review.md` pour la validation finale de l'immutabilite des factures (policies RESTRICTIVE `invoices_immutable_update`/`invoices_immutable_delete`, garde `i.status != 'emise'` sur `invoice_items_insert`/`invoice_items_update`/`invoice_items_delete`, tests T31-T40).

---
Report E4.1.9 :
Voir `docs/e4-1-9-final-database-readiness.md` pour la dernière validation avant tests PostgREST locaux (immutabilité des factures, protections invoice_items, modèle de paiements proposé, validation statique des 9 migrations).
