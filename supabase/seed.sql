-- DRAFT SEED — jeu de données représentatif pour le tableau de bord
-- ⚠️ BROUILLON : ne doit JAMAIS être exécuté sur une base Supabase ou Qlyo en production.
-- Ce script peuple la base avec des données de démonstration cohérentes avec le schéma
-- migrations 001-010. Les UUID sont fixes pour rendre le jeu reproductible.

-- Nettoyage (ordre inverse des dépendances FK)
DELETE FROM invoice_items;
DELETE FROM invoices;
DELETE FROM quote_items;
DELETE FROM quotes;
DELETE FROM appointments;
DELETE FROM expenses;
DELETE FROM services;
DELETE FROM vehicles;
DELETE FROM clients;
DELETE FROM company_invitations;
DELETE FROM company_members;
DELETE FROM users;
DELETE FROM auth.users;
DELETE FROM subscriptions;
DELETE FROM plans;
DELETE FROM companies;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Entreprise
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO companies (
  id, name, legal_name, legal_form, siret, vat_number, email, phone,
  address_line1, postal_code, city, website, iban, bic,
  subscription_status, plan_code, seats_limit, storage_used_bytes,
  vat_exemption, booking_enabled, created_by_user_id
) VALUES (
  'c1111111-1111-1111-1111-111111111111',
  'QLYO Detail Auto',
  'QLYO Detail Auto SAS',
  'SAS',
  '71990529106649',
  'FR12719905291',
  'contact@qlyo-detail.fr',
  '0612345678',
  '12 rue de la Pasteque',
  '75000',
  'Paris',
  'https://qlyo-detail.fr',
  'FR7612345678901234567890123',
  'QLYOFRPP',
  'active', 'starter', 10, NULL,
  FALSE, TRUE, NULL
);

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Plans et abonnement
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO plans (id, code, name, price_ht, seats_included, storage_gb, features) VALUES
  ('d1111111-1111-1111-1111-111111111111', 'starter', 'Starter', 2900, 3, 5, ARRAY['interventions','factures','devis','calendrier']),
  ('e1111111-1111-1111-1111-111111111111', 'pro', 'Pro', 6900, 10, 50, ARRAY['interventions','factures','devis','calendrier','statistiques','equipe']),
  ('f1111111-1111-1111-1111-111111111111', 'premium', 'Premium', 12900, 25, 200, ARRAY['tous']);

INSERT INTO subscriptions (
  id, company_id, plan_id, start_date, end_date, status, seats_used, storage_used_bytes
) VALUES (
  'a1111111-2222-2222-2222-222222222222',
  'c1111111-1111-1111-1111-111111111111',
  'd1111111-1111-1111-1111-111111111111',
  '2026-01-01', NULL, 'active', 4, 0
);

-- ─────────────────────────────────────────────────────────────────────────────
-- 0. Supabase Auth users — NON insérés ici.
--    GoTrue ne reconnaît pas les inserts SQL directs dans auth.users.
--    Créer les comptes via http://localhost:3000/signup (ex: test@qlyo-detail.fr / password123)
--    ou via l'API Supabase Auth. Les emails de démo attendus :
--    proprietaire@qlyo-detail.fr, admin@qlyo-detail.fr,
--    technicien@qlyo-detail.fr, observateur@qlyo-detail.fr
-- ─────────────────────────────────────────────────────────────────────────────

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Utilisateurs (lien Supabase Auth via auth_user_id)
--    ⚠️ DÉSACTIVÉ : auth.users ne peut pas être peuplé en SQL pur (GoTrue).
--    Les comptes sont créés par scripts/create-test-users.mjs (auth + public users).
-- ─────────────────────────────────────────────────────────────────────────────
-- INSERT INTO users (
--   id, auth_user_id, company_id, email, phone, full_name, role, active, last_login
-- ) VALUES
--   ('b1111111-2222-2222-2222-222222222222', 'b1111111-2222-2222-2222-222222222222', 'c1111111-1111-1111-1111-111111111111', 'proprietaire@qlyo-detail.fr', '0612345678', 'Jean Dupont', 'owner', TRUE, '2026-12-29T08:00:00Z'),
--   ('c2222222-2222-2222-2222-222222222222', 'c2222222-2222-2222-2222-222222222222', 'c1111111-1111-1111-1111-111111111111', 'admin@qlyo-detail.fr', '0612345679', 'Sophie Martin', 'admin', TRUE, '2026-12-29T07:30:00Z'),
--   ('d2222222-2222-2222-2222-222222222222', 'd2222222-2222-2222-2222-222222222222', 'c1111111-1111-1111-1111-111111111111', 'technicien@qlyo-detail.fr', '0612345680', 'Lucas Bernard', 'member', TRUE, '2026-12-29T07:45:00Z'),
--   ('e2222222-2222-2222-2222-222222222222', 'e2222222-2222-2222-2222-222222222222', 'c1111111-1111-1111-1111-111111111111', 'observateur@qlyo-detail.fr', NULL, 'Claire Petit', 'viewer', TRUE, NULL);

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Membres de l'entreprise
--    ⚠️ DÉSACTIVÉ : dépend de public.users (créé par create-test-users.mjs).
-- ─────────────────────────────────────────────────────────────────────────────
-- INSERT INTO company_members (id, company_id, user_id, role, joined_at, active) VALUES
--   ('f2222222-2222-2222-2222-222222222222', 'c1111111-1111-1111-1111-111111111111', 'b1111111-2222-2222-2222-222222222222', 'owner', '2026-01-10T09:00:00Z', TRUE),
--   ('a3333333-3333-3333-3333-333333333333', 'c1111111-1111-1111-1111-111111111111', 'c2222222-2222-2222-2222-222222222222', 'admin', '2026-02-15T09:00:00Z', TRUE),
--   ('b3333333-3333-3333-3333-333333333333', 'c1111111-1111-1111-1111-111111111111', 'd2222222-2222-2222-2222-222222222222', 'member', '2026-03-01T09:00:00Z', TRUE),
--   ('c3333333-3333-3333-3333-333333333333', 'c1111111-1111-1111-1111-111111111111', 'e2222222-2222-2222-2222-222222222222', 'viewer', '2026-03-10T09:00:00Z', TRUE);

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. Prestations / services
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO services (id, company_id, name, description, category, base_price_ht, vat_rate, duration_minutes, online_booking, active, position) VALUES
  ('d3333333-3333-3333-3333-333333333333', 'c1111111-1111-1111-1111-111111111111', 'Nettoyage extérieur simple', 'Lavage extérieur du véhicule', 'exterieur', 1800, 20, 45, TRUE, TRUE, 1),
  ('e3333333-3333-3333-3333-333333333333', 'c1111111-1111-1111-1111-111111111111', 'Nettoyage intérieur simple', 'Lavage intérieur du véhicule', 'interieur', 1500, 20, 45, TRUE, TRUE, 2),
  ('f3333333-3333-3333-3333-333333333333', 'c1111111-1111-1111-1111-111111111111', 'Nettoyage complet', 'Intérieur + extérieur', 'complet', 3000, 20, 90, TRUE, TRUE, 3),
  ('a4444444-4444-4444-4444-444444444444', 'c1111111-1111-1111-1111-111111111111', 'Traitement cuir', 'Nettoyage et protection des sièges cuir', 'protection', 6000, 20, 90, TRUE, TRUE, 4),
  ('b4444444-4444-4444-4444-444444444444', 'c1111111-1111-1111-1111-111111111111', 'Entretien véhicule', 'Vidange, filtres, contrôle général', 'renovation', 9000, 20, 120, TRUE, TRUE, 5);

-- ─────────────────────────────────────────────────────────────────────────────
-- 6. Clients
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO clients (id, company_id, type, first_name, last_name, company_name, email, phone, city) VALUES
  ('e4444444-4444-4444-4444-444444444444', 'c1111111-1111-1111-1111-111111111111', 'particulier', 'Madame', 'Dubois', NULL, 'dubois@example.fr', '0601020304', 'Paris'),
  ('f4444444-4444-4444-4444-444444444444', 'c1111111-1111-1111-1111-111111111111', 'particulier', 'M.', 'Martin', NULL, 'martin@example.fr', '0601020305', 'Paris'),
  ('a5555555-5555-5555-5555-555555555555', 'c1111111-1111-1111-1111-111111111111', 'professionnel', NULL, NULL, 'Société X', 'contact@societex.fr', '0102030405', 'Boulogne-Billancourt'),
  ('b5555555-5555-5555-5555-555555555555', 'c1111111-1111-1111-1111-111111111111', 'particulier', 'Madame', 'Sophie', NULL, 'sophie@example.fr', '0601020306', 'Paris');

-- ─────────────────────────────────────────────────────────────────────────────
-- 7. Véhicules
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO vehicles (id, company_id, client_id, plate, brand, model, color, year, category, status) VALUES
  ('c5555555-5555-5555-5555-555555555555', 'c1111111-1111-1111-1111-111111111111', 'e4444444-4444-4444-4444-444444444444', 'AA-123-AA', 'Citroën', 'C3', 'Bleu', 2018, 'citadine', 'actif'),
  ('d5555555-5555-5555-5555-555555555555', 'c1111111-1111-1111-1111-111111111111', 'f4444444-4444-4444-4444-444444444444', 'AA-456-AA', 'Peugeot', '208', 'Blanc', 2020, 'citadine', 'actif'),
  ('e5555555-5555-5555-5555-555555555555', 'c1111111-1111-1111-1111-111111111111', 'a5555555-5555-5555-5555-555555555555', 'AA-789-AA', 'Renault', 'Clio', 'Noir', 2019, 'citadine', 'actif'),
  ('f5555555-5555-5555-5555-555555555555', 'c1111111-1111-1111-1111-111111111111', 'b5555555-5555-5555-5555-555555555555', NULL, 'Citroën', 'C4', 'Gris', 2021, 'citadine', 'actif');

-- ─────────────────────────────────────────────────────────────────────────────
-- 8. Rendez-vous / interventions
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO appointments (id, company_id, client_id, vehicle_id, type, title, start_at, end_at, status, assigned_to) VALUES
  ('a6666666-6666-6666-6666-666666666666', 'c1111111-1111-1111-1111-111111111111', 'e4444444-4444-4444-4444-444444444444', 'c5555555-5555-5555-5555-555555555555', 'nettoyage', 'Nettoyage extérieur', '2026-12-29T09:00:00Z', '2026-12-29T11:00:00Z', 'termine', NULL),
  ('b6666666-6666-6666-6666-666666666666', 'c1111111-1111-1111-1111-111111111111', 'f4444444-4444-4444-4444-444444444444', 'd5555555-5555-5555-5555-555555555555', 'nettoyage', 'Nettoyage complet', '2026-12-29T14:00:00Z', '2026-12-29T17:00:00Z', 'en_cours', NULL),
  ('c6666666-6666-6666-6666-666666666666', 'c1111111-1111-1111-1111-111111111111', 'a5555555-5555-5555-5555-555555555555', 'e5555555-5555-5555-5555-555555555555', 'nettoyage', 'Nettoyage intérieur/extérieur', '2026-12-30T09:00:00Z', '2026-12-30T13:00:00Z', 'planifie', NULL),
  ('d6666666-6666-6666-6666-666666666666', 'c1111111-1111-1111-1111-111111111111', 'b5555555-5555-5555-5555-555555555555', 'f5555555-5555-5555-5555-555555555555', 'nettoyage', 'Nettoyage extérieur', '2026-12-30T10:00:00Z', '2026-12-30T12:00:00Z', 'annule', NULL),
  ('e6666666-6666-6666-6666-666666666666', 'c1111111-1111-1111-1111-111111111111', 'e4444444-4444-4444-4444-444444444444', 'c5555555-5555-5555-5555-555555555555', 'entretien', 'Entretien véhicule', '2026-12-31T08:00:00Z', '2026-12-31T10:00:00Z', 'planifie', NULL);

-- ─────────────────────────────────────────────────────────────────────────────
-- 9. Factures
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO invoices (id, company_id, client_id, vehicle_id, issue_date, due_date, payed_at, status, amount_ht, vat_rate, vat_amount, amount_ttc, payment_method) VALUES
  ('f6666666-6666-6666-6666-666666666666', 'c1111111-1111-1111-1111-111111111111', 'e4444444-4444-4444-4444-444444444444', 'c5555555-5555-5555-5555-555555555555', '2026-12-28', '2026-12-28', '2026-12-28', 'payee', 8500, 20, 1700, 10200, 'carte'),
  ('a7777777-7777-7777-7777-777777777777', 'c1111111-1111-1111-1111-111111111111', 'f4444444-4444-4444-4444-444444444444', 'd5555555-5555-5555-5555-555555555555', '2026-12-28', '2026-12-31', NULL, 'emise', 12000, 20, 2400, 14400, NULL),
  ('b7777777-7777-7777-7777-777777777777', 'c1111111-1111-1111-1111-111111111111', 'a5555555-5555-5555-5555-555555555555', 'e5555555-5555-5555-5555-555555555555', '2026-12-27', '2026-12-31', NULL, 'annulee', 15000, 20, 3000, 18000, NULL),
  ('c7777777-7777-7777-7777-777777777777', 'c1111111-1111-1111-1111-111111111111', 'b5555555-5555-5555-5555-555555555555', 'f5555555-5555-5555-5555-555555555555', '2026-12-26', '2026-12-31', NULL, 'brouillon', 8000, 20, 1600, 9600, NULL);

-- ─────────────────────────────────────────────────────────────────────────────
-- 10. Dépenses
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO expenses (id, company_id, label, category, supplier, amount_ht, vat_amount, amount_ttc, expense_date) VALUES
  ('d7777777-7777-7777-7777-777777777777', 'c1111111-1111-1111-1111-111111111111', 'Carburant semaine 52', 'essence', 'TotalEnergies', 5000, 1000, 6000, '2026-12-27'),
  ('e7777777-7777-7777-7777-777777777777', 'c1111111-1111-1111-1111-111111111111', 'Vidange utilitaire', 'entretien', 'Norauto', 10000, 2000, 12000, '2026-12-26'),
  ('f7777777-7777-7777-7777-777777777777', 'c1111111-1111-1111-1111-111111111111', 'Petit déjeuner équipe', 'repas', 'Boulangerie', 3750, 750, 4500, '2026-12-25');

-- Fin du seed
