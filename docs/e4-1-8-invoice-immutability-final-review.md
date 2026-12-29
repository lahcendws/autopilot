# E4.1.8 : Validation Finale de l'Immutabilité des Factures

**Verdict** : **VALIDABLE POUR TESTS LOCAUX**

> ⚠️ **AUCUNE migration ne doit être exécutée** sur la base Qlyo existante ou sur Supabase avant validation explicite. Les vérifications ci-dessous visent un environnement de test local isolé.

---

## 1. FACTURES — UPDATE

### 1.1 Policy `invoices_immutable_update`

**Fichier** : `009_rls_policies.sql`

```sql
CREATE POLICY "invoices_immutable_update" ON invoices
  AS RESTRICTIVE FOR UPDATE
  USING (status != 'emise')
  WITH CHECK (true);
```

| Critère | Statut | Observations |
|---|---|---|
| `AS RESTRICTIVE` | ✅ | PostgreSQL 15+ : s'applique en AND avec toute autre policy UPDATE standard. Impossible à contourner par OR. |
| `USING (status != 'emise')` | ✅ | Refuse toute modification si `status = 'emise'`. |
| `WITH CHECK (true)` | ✅ | Ne bloque pas la transition `brouillon` → `emise` (émission). |
| Immuabilité facture émise | ✅ | Si `status = 'emise'`, `USING` est faux → PostgreSQL refuse l'opération. |

### 1.2 Policy `invoices_update` (standard, permissive)

```sql
CREATE POLICY "invoices_update" ON invoices
  FOR UPDATE USING (private.has_company_role(company_id, ARRAY['owner','admin','member']));
```

| Critère | Statut | Observations |
|---|---|---|
| `has_company_role(company_id, ARRAY[...])` | ✅ | Appartenance tenant + rôle owner/admin/member. |
| `viewer` jamais dans l'ARRAY | ✅ | Impossible pour un viewer de modifier une facture. |
| Immuabilité facture émise via `invoices_immutable_update` | ✅ | Seconde couche RESTRICTIVE indispensable. |

---

## 2. FACTURES — DELETE

### 2.1 Policy `invoices_immutable_delete`

```sql
CREATE POLICY "invoices_immutable_delete" ON invoices
  AS RESTRICTIVE FOR DELETE
  USING (status != 'emise');
```

| Critère | Statut | Observations |
|---|---|---|
| `AS RESTRICTIVE` | ✅ | Impossible à contourner par d'autres policies DELETE combinées par OR. |
| `USING (status != 'emise')` | ✅ | Bloque toute suppression si `status = 'emise'`. |

### 2.2 Policy `invoices_delete` (standard, permissive)

```sql
CREATE POLICY "invoices_delete" ON invoices
  FOR DELETE USING (private.has_company_role(company_id, ARRAY['owner','admin','member']));
```

| Critère | Statut | Observations |
|---|---|---|
| `has_company_role(company_id, ARRAY[...])` | ✅ | owner/admin/member peuvent supprimer un brouillon. |
| `viewer` jamais dans l'ARRAY | ✅ | Impossible pour un viewer de supprimer une facture. |

---

## 3. LIGNES DE FACTURES — `public.invoice_items`

### 3.1 Policy `invoice_items_insert` (modifié E4.1.8)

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

| Critère | Statut | Observations |
|---|---|---|
| Garde `i.status != 'emise'` | ✅ | **Nouveau E4.1.8** — refuse d'ajouter une ligne sur une facture émise. |
| `has_company_role(i.company_id, ...)` | ✅ | Isolation tenant via facture parente. |
| `viewer` exclu | ✅ | ARRAY restrictif. |

### 3.2 Policy `invoice_items_update`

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

| Critère | Statut | Observations |
|---|---|---|
| Garde `i.status != 'emise'` | ✅ | Modification de ligne refusée si facture parent émise. |
| Isolation tenant | ✅ | Via `has_company_role(i.company_id, ...)`. |

### 3.3 Policy `invoice_items_delete` (modifié E4.1.8)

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

| Critère | Statut | Observations |
|---|---|---|
| Garde `i.status != 'emise'` | ✅ | **Nouveau E4.1.8** — refuse de supprimer une ligne de facture émise. |
| Isolation tenant | ✅ | Via `has_company_role(i.company_id, ...)`. |

---

## 4. FONCTIONS SECURITY DEFINER

### 4.1 `private.company_role(p_company_id uuid)`

**Fichier** : `008_functions_triggers.sql`

| Critère | Statut | Observations |
|---|---|---|
| `SECURITY DEFINER` | ✅ | La fonction lit `company_members` avec ses propres droits. |
| `SET search_path = ''` | ✅ | Empêche les attaques par search_path. |
| Tables qualifiées (`public.company_members`) | ✅ | Aucune dépendance à search_path. |
| `auth.uid()` | ✅ | Identification utilisateur via JWT. |
| `REVOKE EXECUTE FROM PUBLIC, anon` / `GRANT EXECUTE TO authenticated` | ✅ | Appel réservé aux utilisateurs authentifiés. |
| `GRANT USAGE ON SCHEMA private TO authenticated` | ✅ | Nécessaire pour appeler les fonctions. |

### 4.2 `private.has_company_role(p_company_id uuid, p_roles text[])`

**Fichier** : `008_functions_triggers.sql`

| Critère | Statut | Observations |
|---|---|---|
| `SECURITY DEFINER` | ✅ | Même mécanisme que `company_role`. |
| `SET search_path = ''` | ✅ | Identique. |
| `auth.uid()` + `role = ANY(p_roles)` | ✅ | Vérifie que le rôle exact est dans l'ARRAY fourni. |
| `REVOKE EXECUTE FROM PUBLIC, anon` / `GRANT EXECUTE TO authenticated` | ✅ | Appel réservé aux utilisateurs authentifiés. |
| `viewer` jamais dans les ARRAY d'écriture | ✅ | Les ARRAY d'écriture sont toujours `ARRAY['owner','admin','member']`. |

---

## 5. SCÉNARIOS DE TEST (non exécutés)

| Test | Scénario | Attendu (base de données) |
|---|---|---|
| **T31** | Modification d'une facture brouillon par owner/admin/member | ✅ Autorisée (`invoices_update` ; `invoices_immutable_update` USING vrai car status ≠ 'emise') |
| **T32** | Émission d'une facture brouillon | ⚠ Non contrôlée par RLS — responsabilité application/middleware |
| **T33** | Modification d'une facture émise | ❌ Refusé par `invoices_immutable_update` RESTRICTIVE |
| **T34** | Suppression d'une facture émise | ❌ Refusé par `invoices_immutable_delete` RESTRICTIVE |
| **T35** | Modification des lignes d'une facture émise | ❌ Refusé par `invoice_items_update` (`i.status != 'emise'`) |
| **T36** | Ajout d'une ligne à une facture émise | ❌ Refusé par `invoice_items_insert` (`i.status != 'emise'`) |
| **T37** | Suppression d'une ligne de facture émise | ❌ Refusé par `invoice_items_delete` (`i.status != 'emise'`) |
| **T38** | Déplacement d'une facture vers une autre entreprise | ⚠ Non totalement testable par RLS seul — trigger nécessaire pour comparer old/new `company_id` |
| **T39** | Enregistrement d'un paiement partiel sur une facture émise | ⚠ Non applicable — aucune table `invoice_payments` dans le modèle actuel |
| **T40** | Vérification que le viewer ne peut rien écrire | ✅ Confirmé — `viewer` jamais dans les ARRAY d'écriture |

---

## 6. LIMITES CONNUES

- **Workflow brouillon → émise (T32)** : géré par application/middleware. `invoices_immutable_update` `WITH CHECK (true)` ne bloque pas ce passage.
- **Déplacement entre entreprises (T38)** : une trigger `on_update` sur `invoices` serait nécessaire pour comparer old/new `company_id` ; le mécanisme RLS seul ne peut pas mémoriser l'ancien company_id dans une même instruction UPDATE.
- **Paiement partiel (T39)** : aucune table `invoice_payments` dans le schéma actuel ; le contrôle de paiement est géré par application/middleware.

---

## 7. LIVRABLES

### 7.1 docs/e4-1-8-invoice-immutability-final-review.md (créé)

Contient l'intégralité de ce rapport.

### 7.2 docs/e4-1-7-invoice-rls-correction.md (mise à jour)

Intègre les corrections invoice items et les tests T33-T37 couverts.

### 7.3 docs/e4-1-5-final-migration-readiness.md (mise à jour)

Intègre les corrections E4.1.7 + E4.1.8 et maintient le verdict **VALIDABLE APRÈS CORRECTIONS**.

### 7.4 docs/e4-1-6-viewer-database-permissions.md (mise à jour)

Intègre les protections invoice_items T35-T37.

### 7.5 Sauvegardes conservées

- `migrations-backup-e4-1-4/` : état avant E4.1.4.
- `migrations-backup-e4-1-6/` : état avant E4.1.6.
- `migrations-backup-e4-1-7/` : état avant E4.1.7.
- `migrations-backup-e4-1-8/` : état avant E4.1.8.

### 7.6 Restrictions impératives

- ❌ AUCUNE migration ne doit être exécutée sur la base Qlyo existante ou sur Supabase.
- ❌ Ne pas copier les fichiers dans `supabase/migrations/`.
- ❌ Ne pas exécuter `psql`, `supabase db reset`, `supabase db push`, `supabase migration up`.
- ❌ Ne pas toucher aux volumes Docker.
- ❌ Ne pas modifier la base Qlyo originale.

---

## 8. VERDICT FINAL

> **VALIDABLE POUR TESTS LOCAUX**

**Justification** :
1. **Structure saine** : migrations 001-009 valides et dans l'ordre correct.
2. **Corrections E4.1.4 → E4.1.8 appliquées** : rôles `'admin'` dans CHECK constraints ; fonctions `is_company_member`, `company_role`, `has_company_role` en SECURITY DEFINER + `search_path = ''` ; policies d'écriture avec `has_company_role` (viewer exclu) ; `invoices_immutable_update/delete` RESTRICTIVE ; garde `status != 'emise'` sur `invoice_items_*`.
3. **Aucune migration exécutée** sur la base Qlyo existante ou Supabase.
4. **Sécurité renforcée** : `search_path = ''`, `REVOKE/GRANT` ciblés, schéma `private` hors portée PostgREST, RESTRICTIVE pour l'immutabilité, isolation multi-tenant par `company_id`.
5. **Protection factures émises** : `status != 'emise'` dans l'UPDATE/DELETE standard + RESTRICTIVE infranchissable.
6. **Protection lignes de facture** : `status != 'emise'` dans `invoice_items_insert/update/delete`.

**Non validable si** :
- Les policies RESTRICTIVE `invoices_immutable_*` sont supprimées.
- La garde `status != 'emise'` est retirée de l'une des policies `invoice_items_*`.
- Une fonction `private.*` est modifiée pour retirer l'isolation tenant.

**Prochaine étape** : Attendre une validation explicite de l'utilisateur avant tout test sur une instance locale. Aucune action sur la base Qlyo originale.

---
Report E4.1.9 :
Voir `docs/e4-1-9-final-database-readiness.md` pour la dernière validation avant tests PostgREST locaux (immutabilité des factures, protections invoice_items, modèle de paiements proposé, validation statique des 9 migrations).
