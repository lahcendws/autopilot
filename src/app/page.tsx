"use client"

import Link from "next/link"
import { useEffect, useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import {
  CalendarDots,
  Car,
  WashingMachine,
  ChartBar,
  FileText,
  GearSix,
  Receipt,
  SprayBottle,
  Gauge,
  TrendDown,
  UsersThree,
  Clock,
  ArrowUpRight,
  ExclamationMark,
} from "@phosphor-icons/react"
import { Sidebar } from "@/components/layout/sidebar"
import { Header } from "@/components/layout/header"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/components/ui/toast"
type Role = "owner" | "admin" | "member" | "viewer"
type InvoiceStatus = "brouillon" | "emise" | "payee" | "annulee"
type AppointmentStatus = "planifie" | "en_cours" | "termine" | "annule"

interface DashboardUser {
  id: string
  email: string
  full_name: string
  role: Role
  company_id: string
}

interface DashboardAppointment {
  id: string
  client_id: string
  vehicle_id: string | null
  type: string
  title: string
  start_at: string
  end_at: string | null
  status: AppointmentStatus
  assigned_to: string | null
}

interface DashboardInvoice {
  id: string
  client_id: string
  vehicle_id: string | null
  status: InvoiceStatus
  amount_ht: number
  amount_ttc: number
  created_at: string
}

interface DashboardExpense {
  id: string
  category: string
  amount_ttc: number
  expense_date: string
}

interface FinancialIndicators {
  caHt: number
  caTtc: number
  encaissements: number
  depenses: number
  resultEstime: number
  interventions: number
  impayes: number
  panierMoyen: number
}

const PERIODS: { label: string; months: number }[] = [
  { label: "Ce mois-ci", months: 0 },
  { label: "Mois dernier", months: 1 },
  { label: "Trimestre dernier", months: 3 },
]

function formatCurrency(value: number) {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(value)
}

function formatPeriod(value: number) {
  return new Intl.NumberFormat("fr-FR").format(value)
}

export default function DashboardPage() {
  const router = useRouter()
  const { toast } = useToast()
  const supabase = createClient()

  const [period, setPeriod] = useState(PERIODS[0].label)
const [userRole, setUserRole] = useState<Role | null>(null)
const [appointments, setAppointments] = useState<DashboardAppointment[]>([])
  const [invoices, setInvoices] = useState<DashboardInvoice[]>([])
  const [expenses, setExpenses] = useState<DashboardExpense[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [signInEmail, setSignInEmail] = useState("")
  const [signInPassword, setSignInPassword] = useState("")

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!signInEmail || !signInPassword) return
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: signInEmail,
      password: signInPassword,
    })
    if (signInError) {
      setError(signInError.message)
      return
    }
    window.location.reload()
  }

  useEffect(() => {
    let mounted = true

    async function loadData() {
      try {
        setLoading(true)
        setError(null)

        const { data: { session }, error: sessionError } =
          await supabase.auth.getSession()
        if (sessionError || !session?.user) {
          if (mounted) {
            setError("Non authentifié")
            setLoading(false)
          }
          return
        }

        // Charger l'utilisateur et son rôle
        const { data: userData, error: userError } = await supabase
          .from("users")
          .select("id, email, full_name, role, company_id")
          .eq("id", session.user.id)
          .single()

        if (userError || !userData) {
          if (mounted) {
            setError("Utilisateur introuvable")
            setLoading(false)
          }
          return
        }

        const user = userData as unknown as DashboardUser
        if (mounted) {
          setUserRole(user.role as Role)
        }

        // Charger les données du tableau de bord
        const companyId = user.company_id
        const [apptsResult, invsResult, expsResult] = await Promise.all([
          supabase
            .from("appointments")
            .select("*")
            .eq("company_id", companyId)
            .order("start_at", { ascending: true }),
          supabase
            .from("invoices")
            .select("*")
            .eq("company_id", companyId)
            .order("created_at", { ascending: false }),
          supabase
            .from("expenses")
            .select("*")
            .eq("company_id", companyId)
            .order("expense_date", { ascending: false }),
        ])

        if (mounted) {
          if (apptsResult.error) throw apptsResult.error
          if (invsResult.error) throw invsResult.error
          if (expsResult.error) throw expsResult.error

          setAppointments(
            (apptsResult.data ?? []) as unknown as DashboardAppointment[]
          )
          setInvoices((invsResult.data ?? []) as unknown as DashboardInvoice[])
          setExpenses((expsResult.data ?? []) as unknown as DashboardExpense[])
          setLoading(false)
        }
      } catch (err) {
        if (mounted) {
          setError(
            err instanceof Error ? err.message : "Erreur inconnue"
          )
          setLoading(false)
          toast({
            title: "Erreur",
            description: "Impossible de charger le tableau de bord",
            variant: "error",
          })
        }
      }
    }

    loadData()
    return () => { mounted = false }
  }, [supabase, toast])

  const selectedPeriod = useMemo(
    () => PERIODS.find((p) => p.label === period) ?? PERIODS[0],
    [period]
  )

  const now = useMemo(() => new Date(), [])
  const periodStart = useMemo(() => {
    const d = new Date(now.getFullYear(), now.getMonth(), 1)
    d.setMonth(d.getMonth() - selectedPeriod.months)
    return d
  }, [selectedPeriod.months, now])

  const filteredAppointments = useMemo(() => {
    const start = new Date(periodStart)
    start.setDate(1)
    return appointments.filter((a) => {
      const d = new Date(a.start_at)
      return d >= start
    })
  }, [appointments, periodStart])

  const filteredInvoices = useMemo(() => {
    const start = new Date(periodStart)
    start.setDate(1)
    return invoices.filter((i) => {
      const d = new Date(i.created_at)
      return d >= start
    })
  }, [invoices, periodStart])

  const filteredExpenses = useMemo(() => {
    const start = new Date(periodStart)
    start.setDate(1)
    return expenses.filter((e) => {
      const d = new Date(e.expense_date)
      return d >= start
    })
  }, [expenses, periodStart])

  const indicators = useMemo<FinancialIndicators>(() => {
    const caHt = filteredInvoices.reduce((acc, inv) => acc + inv.amount_ht, 0)
    const caTtc = filteredInvoices.reduce(
      (acc, inv) => acc + inv.amount_ttc,
      0
    )
    const encaissements = filteredInvoices
      .filter((inv) => inv.status === "payee")
      .reduce((acc, inv) => acc + inv.amount_ttc, 0)
    const depenses = filteredExpenses.reduce(
      (acc, ex) => acc + ex.amount_ttc,
      0
    )
    const interventions = filteredAppointments.length
    const impayes = filteredInvoices
      .filter((inv) => inv.status === "annulee")
      .reduce((acc, inv) => acc + inv.amount_ht, 0)
    return {
      caHt,
      caTtc,
      encaissements,
      depenses,
      resultEstime: caHt - depenses,
      interventions,
      impayes,
      panierMoyen:
        interventions > 0
          ? Math.round((caHt / interventions) * 10) / 10
          : 0,
    }
  }, [filteredAppointments, filteredInvoices, filteredExpenses])

  const canCreateIntervention =
    userRole === "owner" || userRole === "admin"

  const handleNewIntervention = () => {
    router.push("/calendrier")
  }

  const KPI_LIST = [
    { label: "Chiffre d'affaires HT", value: indicators.caHt, suffix: "€" },
    { label: "Chiffre d'affaires TTC", value: indicators.caTtc, suffix: "€" },
    { label: "Encaissements", value: indicators.encaissements, suffix: "€" },
    { label: "Dépenses", value: indicators.depenses, suffix: "€" },
    { label: "Résultat estimé", value: indicators.resultEstime, suffix: "€" },
    { label: "Interventions", value: indicators.interventions, suffix: "" },
    { label: "Impayés", value: indicators.impayes, suffix: "" },
    { label: "Panier moyen", value: indicators.panierMoyen, suffix: "€" },
  ]

  const SHORTCUTS = [
    { label: "Calendrier", href: "/calendrier", icon: CalendarDots },
    { label: "Interventions", href: "/interventions", icon: WashingMachine },
    { label: "Clients", href: "/clients", icon: UsersThree },
    { label: "Véhicules", href: "/vehicules", icon: Car },
    { label: "Prestations", href: "/prestations", icon: SprayBottle },
    { label: "Devis", href: "/devis", icon: FileText },
    { label: "Factures", href: "/factures", icon: Receipt },
    { label: "Dépenses", href: "/depenses", icon: TrendDown },
    { label: "Statistiques", href: "/statistiques", icon: ChartBar },
    { label: "Paramètres", href: "/parametres", icon: GearSix },
  ] as const

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50">
        <div className="flex flex-col items-center gap-3">
          <Clock size={24} className="text-[#0f9488] animate-spin" />
          <p className="text-sm text-zinc-500">Chargement du tableau de bord…</p>
        </div>
      </div>
    )
  }

  if (!userRole) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 p-4">
        <div className="max-w-md w-full">
          <div className="rounded-lg border border-zinc-200 bg-white p-6">
            <div className="mb-6 text-center">
              <h2 className="text-lg font-semibold text-zinc-900">
                Connexion requise
              </h2>
              <p className="text-sm text-zinc-500 mt-1">
                Connectez-vous pour accéder au tableau de bord.
              </p>
            </div>
            <form onSubmit={handleSignIn} className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-zinc-700">
                  Email
                </label>
                <input
                  type="email"
                  value={signInEmail}
                  onChange={(e) => setSignInEmail(e.target.value)}
                  placeholder="proprietaire@qlyo-detail.fr"
                  className="flex h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-zinc-700">
                  Mot de passe
                </label>
                <input
                  type="password"
                  value={signInPassword}
                  onChange={(e) => setSignInPassword(e.target.value)}
                  placeholder="••••••••"
                  className="flex h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
                  required
                />
              </div>
              {error && (
                <p className="text-sm text-red-600">{error}</p>
              )}
              <button
                type="submit"
                className="flex w-full justify-center rounded-md border border-transparent bg-[#0f9488] px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#0f1e33]"
              >
                Se connecter
              </button>
            </form>
            <p className="mt-3 text-center text-xs text-zinc-500">
              Pas de compte ?{" "}
              <a href="/signup" className="font-medium text-[#0f9488]">
                Créer un compte
              </a>
            </p>
            <p className="mt-4 text-center text-xs text-zinc-500">
              Comptes de démo :{" "}
              <span className="font-medium text-zinc-700">
                propriétaire@AutoPilot-detail.fr / admin@AutoPilot-detail.fr /
                technicien@AutoPilot-detail.fr / observateur@AutoPilot-detail.fr
              </span>
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-zinc-50 text-zinc-900">
      <Sidebar
        open={true}
        onClose={() => {}}
        collapsed={false}
        onToggleCollapse={() => {}}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          title="Tableau de bord"
          breadcrumb={[{ label: "Accueil", href: "/" }, { label: "Tableau de bord" }]}
          primaryAction={
            canCreateIntervention
              ? {
                  label: "Nouvelle intervention",
                  onClick: handleNewIntervention,
                }
              : undefined
          }
        />

        <main className="flex-1 space-y-6 p-4 md:p-6">
          {!canCreateIntervention && (
            <div className="rounded-lg border border-zinc-200 bg-white p-4">
              <div className="flex items-center gap-2 p-3 rounded-lg border border-zinc-800/50 bg-[#0a0d14]/50">
                <ExclamationMark size={16} className="text-zinc-500" />
                <p className="text-sm text-zinc-400">
                  Vous n&apos;avez pas accès à la création d&apos;interventions. Seuls
                  le propriétaire et l&apos;administrateur peuvent ajouter des
                  rendez-vous.
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-zinc-500">
              Données en temps réel depuis votre base Qlyo.
            </p>
            <div className="flex items-center gap-1 rounded-md border border-zinc-200 bg-white p-1">
              {PERIODS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setPeriod(p.label)}
                  className={
                    p.label === period
                      ? "rounded bg-[#0f9488] px-2.5 py-1 text-xs font-medium text-white"
                      : "rounded px-2.5 py-1 text-xs font-medium text-zinc-500 hover:bg-zinc-100"
                  }
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <section aria-labelledby="kpi-heading">
            <h2 id="kpi-heading" className="sr-only">
              Indicateurs financiers
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {KPI_LIST.map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-lg border border-zinc-200 bg-white p-4"
                >
                  <p className="text-xs text-zinc-500">{kpi.label}</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-zinc-900">
                    {kpi.suffix === "€"
                      ? formatCurrency(kpi.value)
                      : formatPeriod(kpi.value)}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section aria-labelledby="shortcuts-heading">
            <h2 id="shortcuts-heading" className="mb-3 text-base font-semibold">
              Accès rapides
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {SHORTCUTS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-3 text-sm font-medium text-zinc-700 hover:border-[#2dd4bf] hover:bg-[#f0fdfa]"
                >
                  <item.icon size={18} className="shrink-0 text-[#0f9488]" aria-hidden />
                  <span className="truncate">{item.label}</span>
                </Link>
              ))}
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section
              aria-labelledby="today-heading"
              className="rounded-lg border border-zinc-200 bg-white"
            >
              <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3">
                <h2 id="today-heading" className="text-base font-semibold">
                  Interventions du jour
                </h2>
                <Clock size={18} className="text-zinc-400" aria-hidden />
              </div>
              <ul className="divide-y divide-zinc-100">
                {filteredAppointments.length === 0 && (
                  <li className="px-4 py-3">
                    <p className="text-sm text-zinc-500 italic">
                      Aucune intervention pour cette période.
                    </p>
                  </li>
                )}
                {filteredAppointments.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                    <span
                      className={
                        item.status === "termine"
                          ? "size-2 shrink-0 rounded-full bg-emerald-500"
                          : item.status === "en_cours"
                            ? "size-2 shrink-0 rounded-full bg-amber-500"
                            : item.status === "annule"
                              ? "size-2 shrink-0 rounded-full bg-rose-400"
                              : "size-2 shrink-0 rounded-full bg-zinc-400"
                      }
                      aria-hidden
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {item.title}
                      </p>
                      <p className="truncate text-xs text-zinc-500">
                        {item.status}
                      </p>
                    </div>
                    <div className="text-right text-xs">
                      <p className="font-medium tabular-nums">
                        {formatCurrency(0)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section
              aria-labelledby="activity-heading"
              className="rounded-lg border border-zinc-200 bg-white"
            >
              <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3">
                <h2 id="activity-heading" className="text-base font-semibold">
                  Activité récente
                </h2>
                <ArrowUpRight size={18} className="text-zinc-400" aria-hidden />
              </div>
              <ul className="divide-y divide-zinc-100">
                {filteredInvoices.length === 0 && (
                  <li className="px-4 py-3">
                    <p className="text-sm text-zinc-500 italic">
                      Aucune activité récente.
                    </p>
                  </li>
                )}
                {filteredInvoices.slice(0, 4).map((item) => (
                  <li key={item.id} className="px-4 py-3">
                    <p className="text-sm font-medium">
                      Facture {item.status}
                    </p>
                    <p className="truncate text-xs text-zinc-500">
                      {formatCurrency(item.amount_ttc)}
                    </p>
                    <p className="mt-1 text-[11px] text-zinc-400">
                      {new Date(item.created_at).toLocaleDateString("fr-FR")}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section
            aria-labelledby="evolution-heading"
            className="rounded-lg border border-zinc-200 bg-white p-4"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 id="evolution-heading" className="text-base font-semibold">
                Évolution financière — {selectedPeriod.label}
              </h2>
              <Gauge size={18} className="text-[#0f9488]" aria-hidden />
            </div>
            <ul className="space-y-3">
              {PERIODS.map((p) => {
                const d = new Date(now.getFullYear(), now.getMonth(), 1)
                d.setMonth(d.getMonth() - p.months)
                const periodInvoices = invoices.filter((i) => {
                  const di = new Date(i.created_at)
                  const ds = new Date(d)
                  ds.setDate(1)
                  return di >= ds
                })
                const periodCaTtc = periodInvoices.reduce(
                  (acc, inv) => acc + inv.amount_ttc,
                  0
                )
                const maxValue = Math.max(
                  ...PERIODS.map((pp) => {
                    const d2 = new Date(now.getFullYear(), now.getMonth(), 1)
                    d2.setMonth(d2.getMonth() - pp.months)
                    const pi = invoices.filter((i) => {
                      const di = new Date(i.created_at)
                      const ds2 = new Date(d2)
                      ds2.setDate(1)
                      return di >= ds2
                    })
                    return pi.reduce((acc, inv) => acc + inv.amount_ttc, 0)
                  })
                )
                return (
                  <li key={p.label} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-zinc-600">{p.label}</span>
                      <span className="font-medium tabular-nums">
                        {formatCurrency(periodCaTtc)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100">
                      <div
                        className="h-full rounded-full bg-[#0f9488]"
                        style={{
                          width: `${maxValue > 0 ? Math.round((periodCaTtc / maxValue) * 100) : 0}%`,
                        }}
                      />
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>
        </main>
      </div>
    </div>
  )
}
