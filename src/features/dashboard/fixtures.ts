/**
 * Jeux de données représentatif pour le tableau de bord.
 * Données fictives cohérentes avec le schéma Supabase (companies, users,
 * company_members, appointments, invoices, expenses, clients, vehicles).
 * Destiné aux tests et à la prévisualisation UI.
 */

export type Role = "owner" | "admin" | "member" | "viewer"
export type AppointmentStatus =
  | "planifie"
  | "en_cours"
  | "termine"
  | "annule"
export type InvoiceStatus = "brouillon" | "emise" | "payee" | "impayee"
export type ExpenseCategory =
  | "essence"
  | "entretien"
  | "repas"
  | "frais"
  | "autre"

export interface FixtureUser {
  id: string
  auth_user_id: string
  company_id: string
  email: string
  phone: string | null
  full_name: string
  role: Role
  active: boolean
}

export interface FixtureCompanyMember {
  id: string
  company_id: string
  user_id: string
  role: Role
  joined_at: string
  active: boolean
}

export interface FixtureCompany {
  id: string
  name: string
  email: string
  phone: string | null
  city: string | null
  subscription_status: "active" | "cancelled" | "pending"
  seats_limit: number | null
}

export interface FixtureAppointment {
  id: string
  company_id: string
  client_id: string
  vehicle_id: string | null
  type: "entretien" | "nettoyage" | "inspection" | "autre"
  title: string
  start_at: string
  end_at: string | null
  status: AppointmentStatus
  assigned_to: string | null
}

export interface FixtureClient {
  id: string
  company_id: string
  first_name: string | null
  last_name: string | null
  company_name: string | null
  email: string | null
  phone: string | null
}

export interface FixtureVehicle {
  id: string
  client_id: string
  plate: string | null
}

export interface FixtureInvoice {
  id: string
  company_id: string
  client_id: string
  status: InvoiceStatus
  amount_ht: number
  amount_ttc: number
  status_label: string
  created_at: string
}

export interface FixtureExpense {
  id: string
  company_id: string
  category: ExpenseCategory
  amount_ttc: number
  expense_date: string
}

export interface DashboardFixtures {
  company: FixtureCompany
  users: FixtureUser[]
  members: FixtureCompanyMember[]
  appointments: FixtureAppointment[]
  clients: FixtureClient[]
  vehicles: FixtureVehicle[]
  invoices: FixtureInvoice[]
  expenses: FixtureExpense[]
}

// Données cohérentes : une entreprise "QLYO Detail" avec un owner,
// un administrateur, un membre et un observateur.
export const dashboardFixtures: DashboardFixtures = {
  company: {
    id: "c1111111-1111-1111-1111-111111111111",
    name: "QLYO Detail Auto",
    email: "contact@qlyo-detail.fr",
    phone: "0612345678",
    city: "Paris",
    subscription_status: "active",
    seats_limit: 10,
  },

  users: [
    {
      id: "u1111111-1111-1111-1111-111111111111",
      auth_user_id: "auth-owner-001",
      company_id: "c1111111-1111-1111-1111-111111111111",
      email: "proprietaire@qlyo-detail.fr",
      phone: "0612345678",
      full_name: "Jean Dupont",
      role: "owner",
      active: true,
    },
    {
      id: "u2222222-2222-2222-2222-222222222222",
      auth_user_id: "auth-admin-002",
      company_id: "c1111111-1111-1111-1111-111111111111",
      email: "admin@qlyo-detail.fr",
      phone: "0612345679",
      full_name: "Sophie Martin",
      role: "admin",
      active: true,
    },
    {
      id: "u3333333-3333-3333-3333-333333333333",
      auth_user_id: "auth-member-003",
      company_id: "c1111111-1111-1111-1111-111111111111",
      email: "technicien@qlyo-detail.fr",
      phone: "0612345680",
      full_name: "Lucas Bernard",
      role: "member",
      active: true,
    },
    {
      id: "u4444444-4444-4444-4444-444444444444",
      auth_user_id: "auth-viewer-004",
      company_id: "c1111111-1111-1111-1111-111111111111",
      email: "observateur@qlyo-detail.fr",
      phone: null,
      full_name: "Claire Petit",
      role: "viewer",
      active: true,
    },
  ],

  members: [
    {
      id: "m1111111-1111-1111-1111-111111111111",
      company_id: "c1111111-1111-1111-1111-111111111111",
      user_id: "u1111111-1111-1111-1111-111111111111",
      role: "owner",
      joined_at: "2026-01-10T09:00:00Z",
      active: true,
    },
    {
      id: "m2222222-2222-2222-2222-222222222222",
      company_id: "c1111111-1111-1111-1111-111111111111",
      user_id: "u2222222-2222-2222-2222-222222222222",
      role: "admin",
      joined_at: "2026-02-15T09:00:00Z",
      active: true,
    },
    {
      id: "m3333333-3333-3333-3333-333333333333",
      company_id: "c1111111-1111-1111-1111-111111111111",
      user_id: "u3333333-3333-3333-3333-333333333333",
      role: "member",
      joined_at: "2026-03-01T09:00:00Z",
      active: true,
    },
    {
      id: "m4444444-4444-4444-4444-444444444444",
      company_id: "c1111111-1111-1111-1111-111111111111",
      user_id: "u4444444-4444-4444-4444-444444444444",
      role: "viewer",
      joined_at: "2026-03-10T09:00:00Z",
      active: true,
    },
  ],

  clients: [
    {
      id: "cl1111111-1111-1111-1111-111111111111",
      company_id: "c1111111-1111-1111-1111-111111111111",
      first_name: "Madame",
      last_name: "Dubois",
      company_name: null,
      email: "dubois@example.fr",
      phone: "0601020304",
    },
    {
      id: "cl2222222-2222-2222-2222-222222222222",
      company_id: "c1111111-1111-1111-1111-111111111111",
      first_name: "M.",
      last_name: "Martin",
      company_name: null,
      email: "martin@example.fr",
      phone: "0601020305",
    },
    {
      id: "cl3333333-3333-3333-3333-333333333333",
      company_id: "c1111111-1111-1111-1111-111111111111",
      first_name: null,
      last_name: null,
      company_name: "Société X",
      email: "contact@societex.fr",
      phone: "0102030405",
    },
    {
      id: "cl4444444-4444-4444-4444-444444444444",
      company_id: "c1111111-1111-1111-1111-111111111111",
      first_name: "Madame",
      last_name: "Sophie",
      company_name: null,
      email: "sophie@example.fr",
      phone: "0601020306",
    },
  ],

  vehicles: [
    { id: "v1111111-1111-1111-1111-111111111111", client_id: "cl1111111-1111-1111-1111-111111111111", plate: "AA-123-AA" },
    { id: "v2222222-2222-2222-2222-222222222222", client_id: "cl2222222-2222-2222-2222-222222222222", plate: "BB-456-BB" },
    { id: "v3333333-3333-3333-3333-333333333333", client_id: "cl3333333-3333-3333-3333-333333333333", plate: "CC-789-CC" },
    { id: "v4444444-4444-4444-4444-444444444444", client_id: "cl4444444-4444-4444-4444-444444444444", plate: null },
  ],

  appointments: [
    {
      id: "ap1111111-1111-1111-1111-111111111111",
      company_id: "c1111111-1111-1111-1111-111111111111",
      client_id: "cl1111111-1111-1111-1111-111111111111",
      vehicle_id: "v1111111-1111-1111-1111-111111111111",
      type: "nettoyage",
      title: "Nettoyage extérieur",
      start_at: "2026-12-29T09:00:00Z",
      end_at: "2026-12-29T11:00:00Z",
      status: "termine",
      assigned_to: "u3333333-3333-3333-3333-333333333333",
    },
    {
      id: "ap2222222-2222-2222-2222-222222222222",
      company_id: "c1111111-1111-1111-1111-111111111111",
      client_id: "cl2222222-2222-2222-2222-222222222222",
      vehicle_id: "v2222222-2222-2222-2222-222222222222",
      type: "nettoyage",
      title: "Nettoyage complet",
      start_at: "2026-12-29T14:00:00Z",
      end_at: "2026-12-29T17:00:00Z",
      status: "en_cours",
      assigned_to: "u3333333-3333-3333-3333-333333333333",
    },
    {
      id: "ap3333333-3333-3333-3333-333333333333",
      company_id: "c1111111-1111-1111-1111-111111111111",
      client_id: "cl3333333-3333-3333-3333-333333333333",
      vehicle_id: "v3333333-3333-3333-3333-333333333333",
      type: "nettoyage",
      title: "Nettoyage intérieur/extérieur",
      start_at: "2026-12-30T09:00:00Z",
      end_at: "2026-12-30T13:00:00Z",
      status: "planifie",
      assigned_to: "u3333333-3333-3333-3333-333333333333",
    },
    {
      id: "ap4444444-4444-4444-4444-444444444444",
      company_id: "c1111111-1111-1111-1111-111111111111",
      client_id: "cl4444444-4444-4444-4444-444444444444",
      vehicle_id: null,
      type: "nettoyage",
      title: "Nettoyage extérieur",
      start_at: "2026-12-30T10:00:00Z",
      end_at: "2026-12-30T12:00:00Z",
      status: "annule",
      assigned_to: null,
    },
    {
      id: "ap5555555-5555-5555-5555-555555555555",
      company_id: "c1111111-1111-1111-1111-111111111111",
      client_id: "cl1111111-1111-1111-1111-111111111111",
      vehicle_id: "v1111111-1111-1111-1111-111111111111",
      type: "entretien",
      title: "Entretien véhicule",
      start_at: "2026-12-31T08:00:00Z",
      end_at: "2026-12-31T10:00:00Z",
      status: "planifie",
      assigned_to: "u2222222-2222-2222-2222-222222222222",
    },
  ],

  invoices: [
    {
      id: "inv1111111-1111-1111-1111-111111111111",
      company_id: "c1111111-1111-1111-1111-111111111111",
      client_id: "cl1111111-1111-1111-1111-111111111111",
      status: "payee",
      amount_ht: 85,
      amount_ttc: 102,
      status_label: "Payée",
      created_at: "2026-12-28T10:00:00Z",
    },
    {
      id: "inv2222222-2222-2222-2222-222222222222",
      company_id: "c1111111-1111-1111-1111-111111111111",
      client_id: "cl2222222-2222-2222-2222-222222222222",
      status: "emise",
      amount_ht: 120,
      amount_ttc: 144,
      status_label: "Émise",
      created_at: "2026-12-28T14:00:00Z",
    },
    {
      id: "inv3333333-3333-3333-3333-333333333333",
      company_id: "c1111111-1111-1111-1111-111111111111",
      client_id: "cl3333333-3333-3333-3333-333333333333",
      status: "impayee",
      amount_ht: 150,
      amount_ttc: 180,
      status_label: "Impayée",
      created_at: "2026-12-27T09:00:00Z",
    },
    {
      id: "inv4444444-4444-4444-4444-444444444444",
      company_id: "c1111111-1111-1111-1111-111111111111",
      client_id: "cl4444444-4444-4444-4444-444444444444",
      status: "brouillon",
      amount_ht: 80,
      amount_ttc: 96,
      status_label: "Brouillon",
      created_at: "2026-12-26T11:00:00Z",
    },
  ],

  expenses: [
    {
      id: "ex1111111-1111-1111-1111-111111111111",
      company_id: "c1111111-1111-1111-1111-111111111111",
      category: "essence",
      amount_ttc: 60,
      expense_date: "2026-12-27",
    },
    {
      id: "ex2222222-2222-2222-2222-222222222222",
      company_id: "c1111111-1111-1111-1111-111111111111",
      category: "entretien",
      amount_ttc: 120,
      expense_date: "2026-12-26",
    },
    {
      id: "ex3333333-3333-3333-3333-333333333333",
      company_id: "c1111111-1111-1111-1111-111111111111",
      category: "autre",
      amount_ttc: 45,
      expense_date: "2026-12-25",
    },
  ],
}

/**
 * Indicateurs financiers calculés à partir des fixtures (source de vérité).
 * Ces valeurs sont ce que le dashboard doit afficher une fois connecté à Supabase.
 */
interface ComputedFinancialIndicators {
  caHt: number
  caTtc: number
  encaissements: number
  depenses: number
  interventions: number
  impayes: number
  resultEstime: number
  panierMoyen: number
}

const base = {
  caHt: dashboardFixtures.invoices.reduce((acc, inv) => acc + inv.amount_ht, 0),
  caTtc: dashboardFixtures.invoices.reduce((acc, inv) => acc + inv.amount_ttc, 0),
  encaissements: dashboardFixtures.invoices
    .filter((inv) => inv.status === "payee")
    .reduce((acc, inv) => acc + inv.amount_ttc, 0),
  depenses: dashboardFixtures.expenses.reduce((acc, ex) => acc + ex.amount_ttc, 0),
  interventions: dashboardFixtures.appointments.length,
  impayes: dashboardFixtures.invoices
    .filter((inv) => inv.status === "impayee")
    .reduce((acc, inv) => acc + inv.amount_ht, 0),
}

export const computedFinancialIndicators: ComputedFinancialIndicators = {
  ...base,
  resultEstime: base.caHt - base.depenses,
  panierMoyen: Math.round((base.caHt / base.interventions) * 10) / 10,
}
