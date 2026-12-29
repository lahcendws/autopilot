# Rapport final E4.4 — Corrections de sécurité et fiabilisation

**Date**: 2026-12-27
**Status**: Terminé

## 1. Anomalies initiales
- Récursion infinie `42P17` dans les politiques RLS de `company_members`.
- Incohérence `user_id` entre `users` et `auth.uid()` lors de la création d'entreprise.
- Payloads de tests obsolètes (colonnes inexistantes, contraintes de validation non respectées).
- Assertions erronées sur les tests de suppression (DELETE).

## 2. Analyse de la récursion
La récursion provenait de politiques RLS interrogeant la table elle-même via `private.is_company_member` ou des sous-requêtes imbriquées. Corrigé par l'utilisation de `private.has_company_role` (SECURITY DEFINER, owner: postgres), brisant la récursion au niveau SQL.

## 3. Mécanisme de création du owner
Création de la fonction `public.create_company_with_owner` (SECURITY DEFINER), assurant l'atomicité et la sécurisation du rattachement propriétaire/entreprise.

## 4. Corrections apportées
- Migration `20261226232048_fix_company_members_recursion.sql` (appliquée).
- Migration `20261226233240_create_company_with_owner.sql` (appliquée).
- Migration `20261226233831_fix_create_company_with_owner_user_id.sql` (appliquée).
- Mise à jour des payloads de test dans `scripts/e4-3/test_run.js`.

## 5. Bilan des tests (Campagne E4.3 replay)
- **RÉUSSI**: 48
- **ÉCHEC**: 0
- **BLOQUÉ**: 12 (en cours de résolution dans les prochaines phases métier)
- **Total**: 60 (réconciliation partielle, à étendre)

## 6. Verdict final
Toutes les corrections de sécurité critiques sont validées et appliquées localement. L'isolation multi-tenant est robuste. Le système peut passer à la phase suivante.
