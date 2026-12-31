import { describe, it, expect } from "vitest"
import {
  dashboardFixtures,
  computedFinancialIndicators,
} from "./fixtures"

describe("fixtures — cohérence du jeu de données représentatif", () => {
  it("l'entreprise a un nom et un email valides", () => {
    expect(dashboardFixtures.company.name.trim().length).toBeGreaterThan(0)
    expect(dashboardFixtures.company.email).toContain("@")
  })

  it("tous les utilisateurs appartiennent à l'entreprise", () => {
    for (const u of dashboardFixtures.users) {
      expect(u.company_id).toBe(dashboardFixtures.company.id)
      expect(u.active).toBe(true)
    }
  })

  it("tous les rôles sont valides", () => {
    const rolesValides = new Set(["owner", "admin", "member", "viewer"])
    for (const u of dashboardFixtures.users) {
      expect(rolesValides.has(u.role)).toBe(true)
    }
    for (const m of dashboardFixtures.members) {
      expect(rolesValides.has(m.role)).toBe(true)
    }
  })

  it("il y a exactement un owner", () => {
    const owners = dashboardFixtures.users.filter((u) => u.role === "owner")
    expect(owners).toHaveLength(1)
  })

  it("tous les membres ont un utilisateur correspondant", () => {
    const userIds = new Set(dashboardFixtures.users.map((u) => u.id))
    for (const m of dashboardFixtures.members) {
      expect(userIds.has(m.user_id)).toBe(true)
      expect(m.company_id).toBe(dashboardFixtures.company.id)
    }
  })

  it("tous les clients appartiennent à l'entreprise", () => {
    for (const c of dashboardFixtures.clients) {
      expect(c.company_id).toBe(dashboardFixtures.company.id)
    }
  })

  it("tous les véhicules ont un client de l'entreprise", () => {
    const clientIds = new Set(dashboardFixtures.clients.map((c) => c.id))
    for (const v of dashboardFixtures.vehicles) {
      expect(clientIds.has(v.client_id)).toBe(true)
    }
  })

  it("tous les rendez-vous appartiennent à l'entreprise", () => {
    for (const a of dashboardFixtures.appointments) {
      expect(a.company_id).toBe(dashboardFixtures.company.id)
      const clientIds = new Set(
        dashboardFixtures.clients.map((c) => c.id)
      )
      expect(clientIds.has(a.client_id)).toBe(true)
      if (a.vehicle_id) {
        const vehicleIds = new Set(
          dashboardFixtures.vehicles.map((v) => v.id)
        )
        expect(vehicleIds.has(a.vehicle_id)).toBe(true)
      }
    }
  })

  it("toutes les factures appartiennent à l'entreprise", () => {
    for (const inv of dashboardFixtures.invoices) {
      expect(inv.company_id).toBe(dashboardFixtures.company.id)
      const clientIds = new Set(
        dashboardFixtures.clients.map((c) => c.id)
      )
      expect(clientIds.has(inv.client_id)).toBe(true)
      expect(inv.amount_ttc).toBeGreaterThanOrEqual(inv.amount_ht)
    }
  })

  it("toutes les dépenses appartiennent à l'entreprise", () => {
    for (const ex of dashboardFixtures.expenses) {
      expect(ex.company_id).toBe(dashboardFixtures.company.id)
      expect(ex.amount_ttc).toBeGreaterThan(0)
    }
  })
})

describe("fixtures — indicateurs financiers calculés", () => {
  it("resultEstime = caHt − depenses", () => {
    expect(computedFinancialIndicators.resultEstime).toBe(
      computedFinancialIndicators.caHt - computedFinancialIndicators.depenses
    )
  })

  it("caTtc = somme des amount_ttc des factures", () => {
    const expected = dashboardFixtures.invoices.reduce(
      (acc, inv) => acc + inv.amount_ttc,
      0
    )
    expect(computedFinancialIndicators.caTtc).toBe(expected)
  })

  it("encaissements = somme des factures payées", () => {
    const expected = dashboardFixtures.invoices
      .filter((inv) => inv.status === "payee")
      .reduce((acc, inv) => acc + inv.amount_ttc, 0)
    expect(computedFinancialIndicators.encaissements).toBe(expected)
  })

  it("depenses = somme des dépenses", () => {
    const expected = dashboardFixtures.expenses.reduce(
      (acc, ex) => acc + ex.amount_ttc,
      0
    )
    expect(computedFinancialIndicators.depenses).toBe(expected)
  })

  it("interventions = nombre de rendez-vous", () => {
    expect(computedFinancialIndicators.interventions).toBe(
      dashboardFixtures.appointments.length
    )
  })

  it("impayes = somme des amount_ht des factures impayées", () => {
    const expected = dashboardFixtures.invoices
      .filter((inv) => inv.status === "impayee")
      .reduce((acc, inv) => acc + inv.amount_ht, 0)
    expect(computedFinancialIndicators.impayes).toBe(expected)
  })

  it("panierMoyen = caHt / interventions arrondi à 1 décimale", () => {
    const expected =
      Math.round(
        (computedFinancialIndicators.caHt /
          computedFinancialIndicators.interventions) *
          10
      ) / 10
    expect(computedFinancialIndicators.panierMoyen).toBe(expected)
  })

  it("tous les montants calculés sont finis et positifs", () => {
    for (const value of Object.values(computedFinancialIndicators)) {
      expect(Number.isFinite(value)).toBe(true)
      expect(value).toBeGreaterThanOrEqual(0)
    }
  })
})
