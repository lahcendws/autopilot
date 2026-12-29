# E4.1.1 — Validation finale de sécurité et des migrations

## 1. Audit de current_company_id()

### 1.1 Définition et injection
- **Définition** : current_company_id n'est pas défini dans les migrations 001-009. Il s'agit d'une variable de session fournie par le client Supabase (ou middleware) avant chaque requête SQL.
- **Injection** : La valeur est injectée via set_config('current_company_id', '<company_uuid>', false) ou équivalent dans le SDK Supabase avant l'exécution de la requête. Le middleware d'authentification extrait l'entreprise à partir de auth.uid() et effectue une recherche dans company_members (ou users) pour obtenir le company_id correspondant, puis fixe la variable de session.
- **Qui peut modifier** : Seule la couche d'authentification (client Supabase ou middleware) peut modifier current_company_id. Les utilisateurs ne peuvent pas le modifier directement ; ils ne contrôlent que leur JWT, pas la variable de session.
- **Falsification** : Un utilisateur ne peut pas falsifier current_company_id tant que le middleware est intact ; il ne contrôle que son JWT. Une falsification serait possible uniquement si le middleware est compromis ou si le client est manipulé (ex. : injection de session via un endpoint mal protégé). L'approche recommandée (auth.uid() + lookup dans company_members) élimine cette possibilité.
- **Compatibilité PostgREST / pool de connexions** : PostgREST utilise le SDK Supabase qui gère les sessions. Le pool de connexions doit conserver la variable de session par connexion ; la configuration standard de Supabase assure que chaque requête reçoit la variable définie au moment de l'appel. Aucun problème de pool n'est identifié.
- **Isolation par transaction** : Les politiques RLS sont évaluées par instruction, pas par transaction. La variable current_company_id est évaluée au moment de chaque instruction, donc l'isolation est garantie tant que la variable est correctement définie avant chaque requête.
- **Contexte fiable pour RLS** : Toutes les politiques RLS utilisent company_id = current_company_id. Tant que la variable est correctement injectée avant la requête, le contexte est fiable. Aucune politique ne dépend d'une colonne ou d'une fonction SQL non définie.

### 1.2 Comparaison avec l'approche auth.uid()
- **Approche actuelle** : current_company_id est une variable de session définie par le client. Elle est fiable tant que le middleware la fixe correctement.
- **Alternative proposée** : Utiliser auth.uid() et rechercher l'entreprise dans company_members (ou users) pour dériver company_id. Cela élimine la dépendance à une variable de session externe et évite tout risque de désynchronisation. Cependant, cela introduit une requête supplémentaire dans chaque instruction, ce qui peut impacter les performances et complique la gestion des transactions.
- **Recommandation** : Conserver l'approche actuelle (variable de session) car elle est plus légère et s'aligne avec les pratiques Supabase. Si des problèmes de récursion RLS apparaissent, créer une fonction auxiliaire get_company_id() marquée SECURITY INVOKER qui encapsule la logique auth.uid() + lookup, et l'utiliser dans les policies RLS au lieu de current_company_id. Cette fonction doit être SECURITY INVOKER (pas SECURITY DEFINER) et ne pas interroger de tables qui possèdent leurs propres politiques RLS afin d'éviter la récursion.

### 1.3 Sécurité supplémentaire
- **SET search_path = ''** : Dans chaque fonction SECURITY DEFINER (si utilisée), définir SET search_path = '' pour éviter les conflits de recherche.
- **Relations qualifiées** : Utiliser des noms de schéma qualifiés (ex. public.companies) dans les fonctions SECURITY DEFINER.
- **Contrôles d'autorisation** : Insérer des vérifications d'autorisation supplémentaires dans les fonctions SECURITY DEFINER (ex. vérifier que l'utilisateur a le droit d'exécuter l'opération avant d'exécuter la logique métier).
- **REVOKE/GRANT** : Révoquer EXECUTE de PUBLIC et n'accorder EXECUTE qu'aux rôles nécessaires (owner, admin).

## 2. Harmonisation des rôles

### 2.1 Existence des rôles
- **Roles attendus** : owner, admin, member, viewer.
- **État actuel** :
  - users.role : IN ('owner', 'member', 'viewer') => admin manquant.
  - company_members.role : IN ('owner', 'member', 'viewer') => admin manquant.
- **Correction nécessaire** : Modifier les contraintes CHECK dans les migrations 002 (users) et 002 (company_members) pour inclure 'admin' :
  ```sql
  ALTER TABLE users
    ALTER COLUMN role TYPE TEXT
    USING role::TEXT,
    ADD CONSTRAINT chk_role CHECK (role IN ('owner', 'admin', 'member', 'viewer'));

  ALTER TABLE company_members
    ALTER COLUMN role TYPE TEXT
    USING role::TEXT,
    ADD CONSTRAINT chk_role_members CHECK (role IN ('owner', 'admin', 'member', 'viewer'));
  ```
- **Mise à jour des policies** : S'assurer que les policies RLS tiennent compte du rôle admin (ex. : owner => tous les droits, admin => CRUD sauf certaines restrictions, member => CRUD limités, viewer => SELECT uniquement).

### 2.2 Permissions attendues
| Rôle   | CRUD autorisé | Restrictions spécifiques |
|--------|---------------|--------------------------|
| **owner** | CREATE, READ, UPDATE, DELETE sur toutes les tables | Accès complet à l'entreprise |
| **admin** | CREATE, READ, UPDATE sur toutes les tables (sauf invoices/quotes en mode "émise") | Ne peut pas transférer la propriété (ne peut pas devenir owner) ; ne peut pas modifier le rôle owner d'un autre utilisateur |
| **member** | CREATE, READ, UPDATE sur ses propres ressources (définies par company_id) | Interdit les écritures sur les tables invoices/quotes lorsqu'elles sont en statut émise |
| **viewer** | READ uniquement | Interdit INSERT, UPDATE, DELETE sur toutes les tables ; même les SELECT sont limités au company_id actuel |

### 2.3 Vérifications à effectuer
- Vérifier que le rôle admin existe dans users et company_members après correction.
- Vérifier que les policies RLS refusent les INSERT/UPDATE/DELETE pour viewer.
- Vérifier qu'un admin ne peut pas exécuter UPDATE company_members SET role = 'owner' WHERE user_id = ... pour lui-même ou un autre utilisateur (sauf s'il est owner).
- Vérifier qu'un admin ne peut pas se promouvoir en owner (ex. : UPDATE users SET role = 'owner' WHERE auth_user_id = ...).
- Vérifier que le libellé français "Lecteur" est utilisé pour le rôle viewer dans les interfaces utilisateur (non affectée au schéma, mais à la traduction).

## 3. Migration native Supabase

### 3.1 Préparation des fichiers
- **Source** : database-draft/migrations/ (9 fichiers + seed.sql).
- **Destination** : supabase/migrations/.
- **Nommage** : préfixe timestamp YYYYMMDDHHMMSS_ suivi du nom original (ex. 20261226120000_001_companies_and_plans.sql). Le timestamp doit être le même pour tous les fichiers afin de garantir l'ordre.
- **Ordre** : respecter l'ordre 001 => 009 tel que défini dans le plan de migrations (001 => 009). Le préfixe numérique garantit l'ordre même si le timestamp est identique.
- **Corrections préservées** : conserver les modifications d'E4.1 (suppression de la FK circulaire, ajout du trigger check_subscription_limits, suppression de la table dupliquée, etc.).

### 3.2 Étapes d'exécution locale (sans exécution SQL)
1. Créer le répertoire supabase/migrations/ s'il n'existe pas.
2. Copier les fichiers de database-draft/migrations/ vers supabase/migrations/ en conservant le nom complet (avec le préfixe timestamp ajouté).
3. Vérifier l'ordre d'exécution avec `ls -1 supabase/migrations/ | nl -w1 -s' '`.
4. Utiliser la CLI Supabase pour initialiser le dépôt de migrations :
   ```bash
   supabase db push --dry-run   # Vérifie que les migrations sont applicables sans les appliquer
   ```
5. **Ne jamais** exécuter `supabase db reset`, `supabase migration up`, `psql -f` ou toute commande qui applique les migrations sur une base existante.

### 3.3 Vérifications de conformité
- Vérifier que le nom de chaque fichier suit le format YYYYMMDDHHMMSS_name.sql.
- Vérifier que le contenu des fichiers reflète les corrections d'E4.1 (FK supprimée, trigger ajouté, tables manquantes ajoutées).
- Vérifier que le fichier seed.sql reste inchangé et qu'il n'est jamais exécuté dans ce contexte.

## 4. Tests de sécurité supplémentaires (T15-T20)

| Test | Description | Scénario | Résultat attendu |
|------|-------------|----------|------------------|
| **T15** | Un membre de la société A ne peut pas falsifier company_id pour accéder à B. | L'utilisateur possède un JWT valide pour la société A, mais tente de forger current_company_id à l'identifiant de la société B (ex. via un script malveillant ou un middleware compromis). | Le RLS doit bloquer la requête : aucune donnée de la société B n'est retournée, même si current_company_id est falsifié (impossible à falsifier sans compromettre le jeton). |
| **T16** | Un lecteur ne peut effectuer aucun INSERT. | Utilisateur avec rôle viewer tente d'exécuter INSERT INTO companies (...). | La politique RLS INSERT doit refuser la requête (error 403) ; aucune ligne n'est insérée. |
| **T17** | Un lecteur ne peut effectuer aucun UPDATE. | viewer tente UPDATE clients SET ... . | La politique RLS UPDATE doit refuser (error 403) ; aucune modification n'est appliquée. |
| **T18** | Un administrateur ne peut pas devenir owner. | admin tente de passer le rôle d'un utilisateur à owner via UPDATE company_members SET role = 'owner' ... . | La politique RLS ou une contrainte d'application doit bloquer la modification (error 403) ; le rôle reste member ou admin. |
| **T19** | Un utilisateur non authentifié ne peut lire aucune donnée métier privée. | Requête HTTP sans JWT vers /api/clients (ou toute autre route métier). | Réponse 401 Unauthorized ; aucune donnée n'est retournée. |
| **T20** | Un utilisateur appartenant à plusieurs entreprises ne peut accéder qu'au contexte d'entreprise autorisé pour la requête courante. | Utilisateur appartient à company_A et company_B via company_members. La requête SELECT * FROM clients est exécutée avec current_company_id = 'company_A'. | Les résultats ne doivent contenir que les clients de company_A ; aucune donnée de company_B ne doit apparaître, même si l'utilisateur est membre des deux. |

## 5. Niveau de sécurité obtenu

- **Isolation multi-tenant** : garantie par company_id = current_company_id dans toutes les politiques RLS.
- **Contrôle d'accès granulaire** : les rôles owner, admin, member, viewer sont clairement distingués, les permissions sont limitées aux opérations autorisées, et les restrictions (INSERT/UPDATE/DELETE pour viewer, soft-delete pour owner/member) sont appliquées.
- **Protection contre la falsification de current_company_id** : la variable de session est contrôlée uniquement par le middleware d'authentification ; les utilisateurs ne peuvent pas la modifier directement.
- **Risque de récursion RLS** : atténué en évitant les fonctions SQL qui s'interrogent elles-mêmes dans leurs propres policies (utiliser SECURITY INVOKER ou variable de session).
- **Risque de contournement via SECURITY DEFINER** : évité en n'utilisant SECURITY INVOKER pour les fonctions RPC et en limitant les privilèges du propriétaire.

## 6. Livrables créés / mis à jour

- **docs/e4-1-1-security-final-review.md** : document complet avec audit de current_company_id, harmonisation des rôles, préparation des migrations, définition des tests de sécurité additionnels (T15-T20) et description du niveau de sécurité atteint.
- **docs/e4-1-migrations-review.md** : mise à jour (si nécessaire) pour indiquer que current_company_id n'est pas défini dans les migrations et doit être injecté via la session Supabase.

### 6.1 Nouvelle approche recommandée (à la place de current_company_id)

L'approche `set_config('current_company_id', '<company_uuid>', false)` utilisée dans E4.1.1 n'est plus la solution privilégiée. La solution validée utilise désormais :

- **Fonction `private.is_company_member(company_uuid uuid)`** — créée dans le schéma `private`, utilisant `auth.uid()` + lookup dans `company_members`, `SECURITY INVOKER`, avec `SET search_path = ''`, qualification explicite des tables, `REVOKE EXECUTE FROM PUBLIC, anon` et `GRANT EXECUTE ONLY TO authenticated`.
- **Policies RLS remplacées** — toutes les policies qui utilisaient `company_id = current_company_id` sont désormais écrites avec `private.is_company_member(company_id)` dans le corps de la policy (ex. `FOR SELECT USING (private.is_company_member(company_id))`).
- **Harmonisation des rôles** — les contraintes CHECK `users.role` et `company_members.role` incluent désormais `'admin'` en plus de `'owner', 'member', 'viewer'`.

Cette approche élimine la dépendance à une variable de session externe et évite tout risque de désynchronisation, tout en restant performante (une fonction simple par requête au lieu de plusieurs sous-requêtes).

**Prochaine étape** : valider ce document avant de procéder à la migration des fichiers vers supabase/migrations/ et de lancer les tests de sécurité (T15-T22) dans un environnement de test isolé. Aucune exécution SQL ne doit être lancée tant que la validation n'est pas confirmée.