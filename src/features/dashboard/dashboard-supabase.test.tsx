import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react"
import DashboardPage from "@/app/page"
import { createClient } from "../../lib/supabase/client"
import { ToastProvider } from "@/components/ui/toast"

vi.mock("../../lib/supabase/client", () => ({
  createClient: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  usePathname: vi.fn(() => "/"),
  useRouter: vi.fn(() => ({ push: vi.fn() })),
}))

const renderWithProviders = (component: React.ReactNode) =>
  render(<ToastProvider>{component}</ToastProvider>)

const mockedCreateClient = vi.mocked(createClient)

// Construit un mock de requête Supabase (thenable, comme le vrai client JS)
function buildQueryMock(data: any[], error: any = null) {
  const query: any = {
    select: () => query,
    eq: () => query,
    order: () => query,
    single: () => Promise.resolve({ data: data[0] ?? null, error }),
  }
  query.then = (resolve: (value: { data: any[]; error: any }) => void) =>
    resolve({ data, error })
  return query
}

// Données de test représentatives (miroir du seed.sql)
const TEST_USER = {
  id: "b1111111-2222-2222-2222-222222222222",
  email: "proprietaire@qlyo-detail.fr",
  full_name: "Jean Dupont",
  role: "owner",
  company_id: "c1111111-1111-1111-1111-111111111111",
}

const TEST_APPOINTMENTS = [
  {
    id: "a6666666-6666-6666-6666-666666666666",
    client_id: "e4444444-4444-4444-4444-444444444444",
    vehicle_id: "c5555555-5555-5555-5555-555555555555",
    type: "nettoyage",
    title: "Nettoyage extérieur",
    start_at: "2026-12-29T09:00:00Z",
    end_at: "2026-12-29T11:00:00Z",
    status: "termine",
    assigned_to: "d2222222-2222-2222-2222-222222222222",
  },
  {
    id: "b6666666-6666-6666-6666-666666666666",
    client_id: "f4444444-4444-4444-4444-444444444444",
    vehicle_id: "d5555555-5555-5555-5555-555555555555",
    type: "nettoyage",
    title: "Nettoyage complet",
    start_at: "2026-12-29T14:00:00Z",
    end_at: "2026-12-29T17:00:00Z",
    status: "en_cours",
    assigned_to: "d2222222-2222-2222-2222-222222222222",
  },
  {
    id: "c6666666-6666-6666-6666-666666666666",
    client_id: "a5555555-5555-5555-5555-555555555555",
    vehicle_id: "e5555555-5555-5555-5555-555555555555",
    type: "nettoyage",
    title: "Nettoyage intérieur/extérieur",
    start_at: "2026-12-30T09:00:00Z",
    end_at: "2026-12-30T13:00:00Z",
    status: "planifie",
    assigned_to: "d2222222-2222-2222-2222-222222222222",
  },
]

const TEST_INVOICES = [
  {
    id: "f6666666-6666-6666-6666-666666666666",
    client_id: "e4444444-4444-4444-4444-444444444444",
    vehicle_id: "c5555555-5555-5555-5555-555555555555",
    status: "payee",
    amount_ht: 8500,
    amount_ttc: 10200,
    created_at: "2026-12-28T10:00:00Z",
  },
  {
    id: "a7777777-7777-7777-7777-777777777777",
    client_id: "f4444444-4444-4444-4444-444444444444",
    vehicle_id: "d5555555-5555-5555-5555-555555555555",
    status: "emise",
    amount_ht: 12000,
    amount_ttc: 14400,
    created_at: "2026-12-28T14:00:00Z",
  },
  {
    id: "b7777777-7777-7777-7777-777777777777",
    client_id: "a5555555-5555-5555-5555-555555555555",
    vehicle_id: "e5555555-5555-5555-5555-555555555555",
    status: "annulee",
    amount_ht: 15000,
    amount_ttc: 18000,
    created_at: "2026-12-27T09:00:00Z",
  },
  {
    id: "c7777777-7777-7777-7777-777777777777",
    client_id: "b5555555-5555-5555-5555-555555555555",
    vehicle_id: "f5555555-5555-5555-5555-555555555555",
    status: "brouillon",
    amount_ht: 8000,
    amount_ttc: 9600,
    created_at: "2026-12-26T11:00:00Z",
  },
]

const TEST_EXPENSES = [
  {
    id: "d7777777-7777-7777-7777-777777777777",
    category: "essence",
    amount_ttc: 6000,
    expense_date: "2026-12-27",
  },
  {
    id: "e7777777-7777-7777-7777-777777777777",
    category: "entretien",
    amount_ttc: 12000,
    expense_date: "2026-12-26",
  },
  {
    id: "f7777777-7777-7777-7777-777777777777",
    category: "repas",
    amount_ttc: 4500,
    expense_date: "2026-12-25",
  },
]

function setupMockSupabase({
  userRole = "owner",
  appointments = TEST_APPOINTMENTS,
  invoices = TEST_INVOICES,
  expenses = TEST_EXPENSES,
  dbError = null,
}: {
  userRole?: string
  appointments?: any[]
  invoices?: any[]
  expenses?: any[]
  dbError?: any
} = {}) {
  mockedCreateClient.mockReturnValue({
    from: vi.fn((table: string) => {
      let data: any[] = []
      if (table === "users") {
        data = [{ ...TEST_USER, role: userRole }]
      } else if (table === "appointments") {
        data = appointments
      } else if (table === "invoices") {
        data = invoices
      } else if (table === "expenses") {
        data = expenses
      }
      return buildQueryMock(data, dbError)
    }),
    auth: {
      getSession: vi.fn().mockResolvedValue({
        data: { session: { user: { id: TEST_USER.id } } },
        error: null,
      }),
    } as any,
  } as any)
}

const el = (text: string | RegExp) => screen.getAllByText(text)[0]

describe("DashboardPage — intégration Supabase", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    cleanup()
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it("charge les données depuis Supabase au montage", async () => {
    setupMockSupabase()
    renderWithProviders(<DashboardPage />)
    await waitFor(() => {
      expect(mockedCreateClient).toHaveBeenCalled()
    })
  })

  it("affiche les indicateurs financiers calculés depuis les données réelles", async () => {
    setupMockSupabase()
    renderWithProviders(<DashboardPage />)
    await waitFor(() => {
      expect(el("Chiffre d'affaires HT")).toBeDefined()
    })
    expect(el("Résultat estimé")).toBeDefined()
  })

  it("affiche les interventions depuis Supabase", async () => {
    setupMockSupabase()
    renderWithProviders(<DashboardPage />)
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Interventions du jour" })
      ).toBeDefined()
    })
    expect(screen.getAllByRole("listitem").length).toBeGreaterThan(0)
  })

  it("filtre par période sélectionnée", async () => {
    setupMockSupabase()
    renderWithProviders(<DashboardPage />)
    await waitFor(() => {
      expect(
        screen.getByRole("heading", {
          name: "Évolution financière — Ce mois-ci",
        })
      ).toBeDefined()
    })
    fireEvent.click(screen.getAllByText("Mois dernier")[0])
    await waitFor(() => {
      expect(
        screen.getByRole("heading", {
          name: "Évolution financière — Mois dernier",
        })
      ).toBeDefined()
    })
  })

  it("masque le bouton 'Nouvelle intervention' pour un viewer (RBAC)", async () => {
    setupMockSupabase({ userRole: "viewer" })
    renderWithProviders(<DashboardPage />)
    await waitFor(() => {
      expect(el("Tableau de bord")).toBeDefined()
    })
    const btns = screen.queryAllByRole("button", { name: /Nouvelle intervention/i })
    expect(btns.length).toBe(0)
  })

  it("affiche le bouton 'Nouvelle intervention' activé pour un owner (RBAC)", async () => {
    setupMockSupabase({ userRole: "owner" })
    renderWithProviders(<DashboardPage />)
    await waitFor(() => {
      expect(el("Tableau de bord")).toBeDefined()
    })
    const btns = screen.getAllByRole("button", { name: /Nouvelle intervention/i })
    expect(btns.length).toBeGreaterThan(0)
    expect((btns[0] as HTMLButtonElement).disabled).toBe(false)
  })

  it("affiche un état d'erreur si Supabase échoue", async () => {
    setupMockSupabase({ dbError: new Error("Connexion impossible") })
    renderWithProviders(<DashboardPage />)
    await waitFor(() => {
      expect(el(/introuvable|impossible|erreur|échoué/i)).toBeDefined()
    })
  })
})
