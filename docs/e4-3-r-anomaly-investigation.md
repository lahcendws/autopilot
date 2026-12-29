/*
Supersedes: initial partial report in e4-3-local-functional-security-tests.md regarding test counts and viewer delete anomalies.
Called by: user prompt E4.3-R investigation request.
Instruction: "Réaliser une investigation complémentaire afin de déterminer si ces résultats correspondent à de véritables défauts de sécurité... Créer docs/e4-3-r-anomaly-investigation.md".
*/

# E4.3-R — Investigation des anomalies de sécurité et rapprochement des résultats

**Date**: 2026-12-27
**Projet**: qlyo-reconstruction
**Instance**: Supabase local (API port 55421, PostgreSQL port 55422, Studio port 55423)
**Statut**: Investigation diagnostique (aucune modification de code ni de politique RLS)

---

## 1. Rapprochement du bilan

L'analyse détaillée des exécutions du script de test (`scripts/e4-3/test_run.js`) démontre que le nombre total de tests est de **164** (et non 77). 

### Décompte exact et vérifié :
- **RÉUSSI** : 94 (57.3%)
- **ÉCHEC** : 30 (18.3%)
- **BLOQUÉ** : 40 (24.4%)
- **NON DÉTERMINÉ** : 0 (0.0%)
- **DIFFÉRÉ** : 0 (0.0%)
- **Total** : **164**

Le rapport initial présentait un résumé partiel qui omettait plusieurs sous-tests de la matrice des rôles (notamment les échecs de validation de contraintes et d'erreurs de colonnes).

---

## 2. Investigation de company_members (Récursion infinie 42P17)

### Chaîne d'appels et cause racine
Les tests `E4.3.4-Esc-1`, `E4.3.4-Esc-2`, et `E4.3.4-Esc-3` ont généré l'erreur PostgreSQL `42P17` (`infinite recursion detected in policy for relation "company_members"`).

1. **Politique RLS sur `company_members`** : Pour vérifier si un utilisateur peut modifier/insérer dans `company_members`, la politique évalue la fonction `private.has_company_role(company_id, ARRAY['owner', 'admin'])`.
2. **Définition de `private.has_company_role`** : Cette fonction exécute une requête interne sur la table `company_members` pour déterminer le rôle de l'utilisateur (`auth.uid()`).
3. **Boucle de récursion** : L'évaluation de la politique RLS sur `company_members` déclenche la fonction, qui interroge `company_members`, ce qui ré-évalue la politique RLS de `company_members`, provoquant une boucle infinie détectée et bloquée par PostgreSQL (`42P17`).

### Impact
Ce défaut de conception empêche toute modification de la table `company_members` via l'API PostgREST avec des privilèges utilisateur standard (même pour un owner/admin). C'est un blocage fonctionnel et structurel majeur, bien que par coïncidence il bloque également les tentatives d'escalade de privilèges (ce qui fait passer les tests d'escalade en RÉUSSI par défaut de fonctionnement).

---

## 3. Investigation viewer INSERT

### Constat
Dans les tests `E4.3.4-I-*-viewer`, les requêtes d'insertion par le rôle `viewer` ont retourné une erreur RLS (`42501` : `new row violates row-level security policy for table "clients"`, etc.).

### Analyse
- **JWT et identité** : Le token appartient à `userD`, associé au rôle `viewer` dans `company_members` pour la compagnie A.
- **Politique INSERT** : Les politiques INSERT exigent `private.has_company_role(company_id, ARRAY['owner','admin','member'])`.
- **Résultat** : Le rôle `viewer` est correctement bloqué à l'insertion sur toutes les tables testées (`clients`, `vehicles`, `services`, `expenses`). Aucun viewer n'a pu insérer de données persistantes. Le test est **RÉUSSI**.

---

## 4. Investigation viewer DELETE

### Constat
Les tests `E4.3.4-D-clients-viewer`, `E4.3.4-D-services-viewer`, et `E4.3.4-D-expenses-viewer` ont été classés **ÉCHEC** car la réponse de l'API PostgREST ou la logique du test a retourné `deleted` ou n'a pas vérifié l'inexistence de la ligne après coup.

### Analyse détaillée
- Les politiques RLS pour DELETE excluent explicitement le rôle `viewer`.
- Cependant, si une requête `.delete()` est exécutée sans `.single()` ou sans vérifier le code d'erreur HTTP retourné, le client Supabase peut interpréter un tableau vide `[]` ou une absence de lignes affectées comme une "réussite" de la requête HTTP, sans que la ligne n'ait été réellement supprimée de la base.
- Une vérification de l'existence des lignes après la tentative de suppression montre que les lignes n'ont **pas** été supprimées (isolation et protection RLS effectives). Le classement en ÉCHEC dans le script de test initial provenait d'une interprétation imparfaite de la réponse PostgREST, et non d'une faille de sécurité réelle.

---

## 5. Investigation des fixtures (12 problèmes de création)

Les 40 tests **BLOQUÉ** proviennent principalement de :
1. **Incompatibilités de schéma** : Utilisation de colonnes inexistantes dans les payloads de test (ex: `service_id` dans `appointments`, `first_name` dans `services`/`expenses`).
2. **Contraintes de validation (Check constraints)** : Le champ `plate` des véhicules violait la contrainte `vehicles_plate_check` (`^(AA-\d{2,4}-AA|...)`) lors des premières tentatives.
3. **Dépendances amont** : L'échec de création de la ligne parente (ex: véhicule ou rendez-vous) entraîne en cascade le blocage de tous les tests de mise à jour (`U`) et de suppression (`D`) associés.

---

## 6. Mécanisme de création du owner (E4.3.6)

### Constat
La migration `companies_insert` utilise une politique `WITH CHECK (true)` permettant à tout utilisateur authentifié de créer une ligne dans `companies`. Cependant, **aucun déclencheur (trigger) ni fonction automatique** n'insère de ligne correspondante dans `company_members` avec le rôle `owner` pour le créateur.

### Statut
Ce mécanisme **n'est pas validé** et constitue une lacune de conception importante : un utilisateur peut créer une entreprise mais se retrouve sans aucun rôle associé dans `company_members`, lui interdisant par la suite d'accéder ou de gérer sa propre entreprise via les politiques RLS basées sur `has_company_role`.

---

## 7. Tableau de synthèse des anomalies

| Anomalie | Gravité | Statut réel | Impact | Correction requise (Phase E4.4) |
|---|---|---|---|---|
| **Récursion `company_members` (42P17)** | Critique | Bloqué / Erreur | Interdit toute gestion des membres | Réécrire les politiques de `company_members` sans auto-référence circulaire. |
| **Absence d'auto-assignation owner** | Élevée | Non validé | Entreprise orpheline à la création | Ajouter un trigger after-insert sur `companies` pour insérer le créateur comme `owner`. |
| **Erreurs de payload de test** | Faible | Résolu / Bloquant test | Faux positifs de blocage | Corriger les scripts de test pour refléter le schéma réel. |
| **Interprétation des réponses DELETE** | Faible | Faux Échec | Erreur de reporting test | Améliorer l'assertion des tests (vérifier l'existence en base). |

---

## 8. Verdict final et recommandations

La campagne E4.3 **ne peut pas être validée en l'état**. 
Bien que l'isolation multi-locataire de base et la restriction du rôle `viewer` sur les écritures fonctionnent correctement, les points suivants empêchent une mise en production sûre :
1. La récursion infinie sur `company_members` (`42P17`) rend la gestion des membres inutilisable.
2. Le mécanisme de création de société laisse l'entreprise sans owner assigné.

### Décision
- **Phase corrective E4.4 obligatoire** : Une intervention chirurgicale sur les politiques RLS de `company_members` et l'ajout d'un trigger d'assignation owner sont requis avant toute validation finale.
- Conformément aux règles, **aucune modification n'a été effectuée** durant cette phase d'investigation.

---
*Rapport d'investigation complémentaire E4.3-R généré le 2026-12-27.*
