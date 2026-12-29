"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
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
} from "@phosphor-icons/react"
import { Sidebar } from "@/components/layout/sidebar"
import { Header } from "@/components/layout/header"
import {
  dailyInterventions,
  financialIndicators,
  financialPeriods,
  recentActivity,
} from "@/features/dashboard/demo-data"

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

const KPI_LIST = [
  { label: "Chiffre d'affaires HT", value: financialIndicators.caHt, suffix: "€" },
  { label: "Chiffre d'affaires TTC", value: financialIndicators.caTtc, suffix: "€" },
  { label: "Encaissements", value: financialIndicators.encaissements, suffix: "€" },
  { label: "Dépenses", value: financialIndicators.depenses, suffix: "€" },
  { label: "Résultat estimé", value: financialIndicators.resultEstime, suffix: "€" },
  { label: "Interventions", value: financialIndicators.interventions, suffix: "" },
  { label: "Impayés", value: financialIndicators.impayes, suffix: "" },
  { label: "Panier moyen", value: financialIndicators.panierMoyen, suffix: "€" },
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
  const [period, setPeriod] = useState(financialPeriods[0].label)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)

  useEffect(() => {
    const handler = () => setSidebarOpen(true)
    window.addEventListener("detailflow:open-nav", handler)
    return () => window.removeEventListener("detailflow:open-nav", handler)
  }, [])

  const selected = financialPeriods.find((p) => p.label === period) ?? financialPeriods[0]
  const maxValue = Math.max(...financialPeriods.map((p) => p.caTtc))

  return (
    <div className="flex min-h-screen bg-zinc-50 text-zinc-900">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          title="Tableau de bord"
          breadcrumb={[{ label: "Accueil", href: "/" }, { label: "Tableau de bord" }]}
          primaryAction={{ label: "Nouvelle intervention", disabled: true }}
        />

        <main className="flex-1 space-y-6 p-4 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-zinc-500">
              Données de démonstration — aucune donnée réelle n&apos;est chargée.
            </p>
            <div className="flex items-center gap-1 rounded-md border border-zinc-200 bg-white p-1">
              {financialPeriods.map((p) => (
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
                {dailyInterventions.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                    <span
                      className={
                        item.statut === "terminée"
                          ? "size-2 shrink-0 rounded-full bg-emerald-500"
                          : item.statut === "en-cours"
                            ? "size-2 shrink-0 rounded-full bg-amber-500"
                            : "size-2 shrink-0 rounded-full bg-rose-400"
                      }
                      aria-hidden
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{item.client}</p>
                      <p className="truncate text-xs text-zinc-500">
                        {item.vehicule} · {item.prestation}
                      </p>
                    </div>
                    <div className="text-right text-xs">
                      <p className="font-medium tabular-nums">{formatCurrency(item.cout)}</p>
                      <p className="text-zinc-400">{item.statut}</p>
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
                {recentActivity.map((item) => (
                  <li key={item.id} className="px-4 py-3">
                    <p className="text-sm font-medium">{item.titre}</p>
                    <p className="truncate text-xs text-zinc-500">{item.description}</p>
                    <p className="mt-1 text-[11px] text-zinc-400">{item.timestamp}</p>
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
                Évolution financière — {selected.label}
              </h2>
              <Gauge size={18} className="text-[#0f9488]" aria-hidden />
            </div>
            <ul className="space-y-3">
              {financialPeriods.map((p) => (
                <li key={p.label} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-zinc-600">{p.label}</span>
                    <span className="font-medium tabular-nums">
                      {formatCurrency(p.caTtc)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100">
                    <div
                      className="h-full rounded-full bg-[#0f9488]"
                      style={{ width: `${Math.round((p.caTtc / maxValue) * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </main>
      </div>
    </div>
  )
}