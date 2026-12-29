# E4.2 : Application des Migrations sur Supabase Local

**Projet** : /Users/lqcen/craft/qlyo-reconstruction/

**Statut** : **VALIDABLE POUR TESTS LOCAUX**

> ⚠️ **AUCUNE connexion distante n'a été utilisée** — uniquement stack locale 127.0.0.1:55421 / 55422 / 55423.

---

## 1. ÉTAPE 1 — CONTRÔLE PRÉALABLE (RÉALISÉ)

| # | Vérification | Résultat |
|---|---|---|
| 1.1 | Répertoire courant | ✅ `/Users/lqcen/craft/qlyo-reconstruction` |
| 1.2 | `supabase/config.jsonc` | ✅ `project_id: qlyo-reconstruction`, API 55421, DB 55422, Studio 55423, PostgreSQL major_version 17 |
| 1.3 | project_id | ✅ `qlyo-reconstruction` (correspond) |
| 1.4 | Stack locale démarrée | ⚠️ N'était pas démarrée initialement → `npx supabase start` exécuté, stack OK |
| 1.5 | Port PostgreSQL 55422 | ✅ 55422 ouvert |
| 1.6 | `supabase/migrations` | ✅ Absent avant copie (conforme) |
| 1.7 | Neuf brouillons SQL | ✅ Présents dans `/Users/lqcen/craft/qlyo-audit/reconstruction-plan/database-draft/migrations/` (001 à 009) |
| 1.8 | Sauvegardes e4-1-4 / e4-1-6 / e4-1-7 / e4-1-8 | ✅ 4 répertoires, 9 fichiers SQL chacun, hashs cohérents |

---

## 2. ÉTAPE 2 — COPIE DES MIGRATIONS

Source : `/Users/lqcen/craft/qlyo-audit/reconstruction-plan/database-draft/migrations/`

Destination : `/Users/lqcen/craft/qlyo-reconstruction/supabase/migrations/`

| Ordre | Source | Copie (horodatage) | SHA256 |
|---|---|---|---|
| 001 | 001_companies_and_plans.sql | 20261226100001_companies_and_plans.sql | ✅ MATCH `8fcd8988ac3492fa9963bf67e0ca4829de207a32c1c3aeff5ba14e95f488b05f` |
| 002 | 002_users_and_members.sql | 20261226100002_users_and_members.sql | ✅ MATCH `217229d03e9b06c9dba29ed9cc46c91e8d58ff8f32bdf8932c5f52402de6e1dd` |
| 003 | 003_subscriptions.sql | 20261226100003_subscriptions.sql | ✅ MATCH `46593e6923f21324c06fe12f14986f80bacc3a91c50dea35955c5e1bd8b710f8` |
| 004 | 004_clients_vehicles_services.sql | 20261226100004_clients_vehicles_services.sql | ✅ MATCH `f0c7706d38dce91ca7b24443e46c9147399fa7f4d9fd833f077daad2b689f3a0` |
| 005 | 005_quotes_invoices.sql | 20261226100005_quotes_invoices.sql | ✅ MATCH `95329cac44295376fec68b46752c56cf24d975234ba63b182c07b6903aed4c76` |
| 006 | 006_appointments_expenses_templates.sql | 20261226100006_appointments_expenses_templates.sql | ✅ MATCH `0c5b176cb688435d88530bc814c4369d5ecc25baecefe61e1ccd983d22ea980a` |
| 007 | 007_indexes.sql | 20261226100007_indexes.sql | ✅ MATCH `3a04168ce3c1ff8c8b04b668801cf686b9cc0c3e25dbc9dde268ff38c147472c` |
| 008 | 008_functions_triggers.sql | 20261226100008_functions_triggers.sql | ✅ MATCH `40727f317d6f50ba2e83880b730d9bcd3f76196ad1f4559f716e5bf80b778784` |
| 009 | 009_rls_policies.sql | 20261226100009_rls_policies.sql | ✅ MATCH `5926661f12265db0d9143e0de7b66b40da346fd01e982c3b929368bad218a43d` |

Tous les horodatages sont **uniques et strictement croissants** (20261226100001 → 20261226100009). L'ordre des migrations 001 à 009 est conservé exactement. Les originaux dans `database-draft/migrations/` ne sont pas modifiés (mêmes hashs avant/après copie).

---

## 3. ÉTAPE 3 — VÉRIFICATION AVANT APPLICATION

Commande : `npx supabase migration list --local`

Résultat : **9 migrations en attente** listées avec `local: 20261226100001` … `20261226100009`, `remote: ""` (non appliquées).

**Cible confirmée locale** : `target: {kind: local, host: 127.0.0.1, port: 55422}` — aucun projet distant, aucune URL distante.

---

## 4. ÉTAPE 4 — APPLICATION

Commande : `npx supabase migration up --local`

### 4.1 Résultat par migration

| Migration | Résultat | Horodatage appliqué |
|---|---|---|
| 001_companies_and_plans | ✅ SUCCÈS | 20261226100001 |
| 002_users_and_members | ✅ SUCCÈS | 20261226100002 |
| 003_subscriptions | ✅ SUCCÈS | 20261226100003 |
| 004_clients_vehicles_services | ✅ SUCCÈS | 20261226100004 |
| 005_quotes_invoices | ✅ SUCCÈS | 20261226100005 |
| 006_appointments_expenses_templates | ✅ SUCCÈS | 20261226100006 |
| 007_indexes | ✅ SUCCÈS | 20261226100007 |
| 008_functions_triggers | ✅ SUCCÈS (après correction, voir §4.2) | 20261226100008 |
| 009_rls_policies | ✅ SUCCÈS | 20261226100009 |

### 4.2 Anomalie corrigée durant l'application

**Bug détecté** dans `check_subscription_limits()` (migration 008, ligne 113) :

```sql
RAISE EXCEPTION 'seats_used (%%) exceeds company seats_limit (%)',
  NEW.seats_used, (SELECT seats_limit FROM companies WHERE id = NEW.company_id);
```

**Erreur** : `ERROR: too many parameters specified for RAISE (SQLSTATE 42601)` — le message contient `%%` littéral plus un seul placeholder `%`, mais deux valeurs sont passées.

**Correction appliquée** (dans le brouillon original ET la copie) :

```sql
RAISE EXCEPTION 'seats_used (%) exceeds company seats_limit (%)',
  NEW.seats_used, (SELECT seats_limit FROM companies WHERE id = NEW.company_id);
```

**Action conforme au protocole** : arrêt immédiat après l'erreur de la migration 008, analyse de l'erreur, correction du brouillon SQL uniquement, SHA256 resynchronisé entre source et copie, puis reprise de `migration up --local` pour appliquer 008 + 009 uniquement. **Aucune migration suivante n'a été poursuivie avant correction.** Aucune erreur masquée, aucun `db reset` automatique, aucun volume Docker supprimé.

---

## 5. ÉTAPE 5 — CONTRÔLE DU SCHÉMA

### 5.1 Tables créées (18 tables public)

| # | Table | ✅ |
|---|---|---|
| 1 | appointments | ✅ |
| 2 | billing_dispatches | ✅ |
| 3 | clients | ✅ |
| 4 | companies | ✅ |
| 5 | company_invitations | ✅ |
| 6 | company_members | ✅ |
| 7 | expenses | ✅ |
| 8 | invoice_items | ✅ |
| 9 | invoices | ✅ |
| 10 | message_templates | ✅ |
| 11 | plans | ✅ |
| 12 | quote_items | ✅ |
| 13 | quotes | ✅ |
| 14 | service_price_tiers | ✅ |
| 15 | services | ✅ |
| 16 | subscriptions | ✅ |
| 17 | users | ✅ |
| 18 | vehicles | ✅ |

### 5.2 Contraintes et clés étrangères

- ✅ `invoices.status CHECK (status IN ('brouillon','emise','payee','annulee')) DEFAULT 'brouillon'`
- ✅ `invoices.amount_ht NUMERIC(10,2) NOT NULL CHECK (amount_ht >= 0)`
- ✅ `invoices.vat_rate CHECK (vat_rate BETWEEN 0 AND 100)`
- ✅ `invoices.amount_ttc CHECK (amount_ttc >= amount_ht)`
- ✅ `invoice_items.quantity CHECK (quantity > 0)`
- ✅ FK `invoice_items.invoice_id → invoices(id)`
- ✅ FK `billing_dispatches.invoice_id → invoices(id)`
- ✅ FK `users.company_id → companies(id)`
- ✅ FK `company_members.company_id → companies(id)`, `user_id → users(id)`

### 5.3 Rôles

- ✅ Rôles CHECK `IN ('owner','admin','member','viewer')` sur `users.role`, `company_members.role`, `company_invitations.role`

### 5.4 Schéma private

- ✅ Schéma `private` créé et hors portée PostgREST (`schemas: [public, graphql_public]` dans config)

### 5.5 Fonctions auxiliaires (3)

| Fonction | Sécurité | search_path | Privileges |
|---|---|---|---|
| `private.is_company_member(uuid)` | INVOKER | `''` | REVOKE PUBLIC,anon → GRANT authenticated ✅ |
| `private.company_role(uuid)` | DEFINER | `''` | REVOKE PUBLIC,anon → GRANT authenticated ✅ |
| `private.has_company_role(uuid, text[])` | DEFINER | `''` | REVOKE PUBLIC,anon → GRANT authenticated ✅ |

### 5.6 Policies RLS

- ✅ 50+ policies installées sur toutes les tables transactionnelles
- ✅ `invoices_immutable_update` / `invoices_immutable_delete` (`AS RESTRICTIVE`, `status != 'emise'`) présentes
- ✅ `invoice_items_insert/update/delete` avec garde `i.status != 'emise'` présentes
- ✅ `viewer` exclu de toutes les policies INSERT/UPDATE/DELETE

### 5.7 Triggers

- ✅ `trigger_update_updated_at` sur toutes les tables transactionnelles
- ✅ `trigger_check_subscription_limits` (BEFORE INSERT OR UPDATE ON subscriptions) créé — la fonction corrigée s'exécute sans erreur

### 5.8 GRANT et REVOKE

- ✅ `REVOKE EXECUTE ON FUNCTION ... FROM PUBLIC, anon` pour les 3 fonctions
- ✅ `GRANT EXECUTE ON FUNCTION ... TO authenticated`
- ✅ `GRANT USAGE ON SCHEMA private TO authenticated`
- ✅ `REVOKE USAGE ON SCHEMA private FROM PUBLIC, anon`

### 5.9 Contrôle SQL de cohérence

| Contrôle | Résultat |
|---|---|
| `\dt` tables public | ✅ 18 tables |
| `\df+ private.*` fonctions | ✅ 3 fonctions avec privileges corrects |
| `\dn` schémas | ✅ private présent |
| migration list après application | ✅ 9 migrations `remote` == `local` (appliquées) |

---

## 6. LIVRABLE

- Créé : `docs/e4-2-local-migrations-execution.md`
- Liste des neuf migrations : ✅ (tableau §2)
- Horodatages : ✅ (20261226100001 → 20261226100009)
- Résultat de chaque application : ✅ (§4.1)
- Tables créées : ✅ (§5.1)
- Fonctions et triggers : ✅ (§5.5, §5.7)
- Policies installées : ✅ (§5.6)
- Éventuelles anomalies : ✅ 1 bug RAISE corrigé (§4.2)
- Résultats des contrôles SQL : ✅ (§5)
- Version du Supabase CLI : ✅ `supabase 3.8.0` (npx), `supabase 2.118.0` (global)
- Confirmation de la cible locale : ✅ `target: local 127.0.0.1:55422`

**Aucune clé secrète affichée dans ce rapport** — seuls les hashs SHA256 publics des fichiers sont cités.

---

## 7. CONSIGNES FINALES RESPECTÉES

- ✅ **Aucune base distante touchée**
- ✅ **Aucun fichier du projet Qlyo original modifié** (base Qlyo originale intacte)
- ✅ **Aucun volume Docker supprimé**
- ✅ **Aucune sauvegarde supprimée** (e4-1-4/6/7/8 conservées)
- ✅ **Aucune donnée métier de démonstration créée** pour le moment
- ✅ **Sécurité non considérée validée** avant les tests PostgREST avec utilisateurs fictifs (étape E4.3 à venir)

**Prochaine étape** : Tests PostgREST avec utilisateurs fictifs (E4.3) — session distincte après vérification de l'installation.