import { describe, it, expect } from "vitest"
import {
  financialIndicators,
  dailyInterventions,
  recentActivity,
  financialPeriods,
  type FinancialIndicators,
  type DailyIntervention,
  type RecentActivity,
  type FinancialPeriod,
} from "./demo-data"

describe("demo-data — indicateurs financiers", () => {
  it("resultEstime = caHt − depenses", () => {
    expect(financialIndicators.resultEstime).toBe(
      financialIndicators.caHt - financialIndicators.depenses
    )
  })

  it("panierMoyen = caHt / interventions (arrondi à 1 décimale)", () => {
    const expected = Math.round(
      (financialIndicators.caHt / financialIndicators.interventions) * 10
    ) / 10
    expect(financialIndicators.panierMoyen).toBe(expected)
  })

  it("tous les montants sont positifs ou nuls", () => {
    const f = financialIndicators
    expect(f.caHt).toBeGreaterThanOrEqual(0)
    expect(f.caTtc).toBeGreaterThanOrEqual(0)
    expect(f.encaissements).toBeGreaterThanOrEqual(0)
    expect(f.depenses).toBeGreaterThanOrEqual(0)
    expect(f.impayes).toBeGreaterThanOrEqual(0)
    expect(f.interventions).toBeGreaterThanOrEqual(0)
  })

  it("caTtc >= caHt (TVA positive)", () => {
    expect(financialIndicators.caTtc).toBeGreaterThanOrEqual(
      financialIndicators.caHt
    )
  })

  it("encaissements <= caHt (encaissements ne dépassent pas le CA facturé)", () => {
    expect(financialIndicators.encaissements).toBeLessThanOrEqual(
      financialIndicators.caHt
    )
  })

  it("impayes = caHt - encaissements", () => {
    expect(financialIndicators.impayes).toBe(
      financialIndicators.caHt - financialIndicators.encaissements
    )
  })
})

describe("demo-data — interventions du jour", () => {
  it("chaque intervention a un statut valide", () => {
    const statutsValides = new Set([
      "terminée",
      "en-cours",
      "reportée",
    ])
    for (const item of dailyInterventions) {
      expect(statutsValides.has(item.statut)).toBe(true)
    }
  })

  it("chaque intervention a un cout positif", () => {
    for (const item of dailyInterventions) {
      expect(item.cout).toBeGreaterThan(0)
    }
  })

  it("chaque intervention a un client, véhicule et prestation non vides", () => {
    for (const item of dailyInterventions) {
      expect(item.client.trim().length).toBeGreaterThan(0)
      expect(item.vehicule.trim().length).toBeGreaterThan(0)
      expect(item.prestation.trim().length).toBeGreaterThan(0)
    }
  })
})

describe("demo-data — activité récente", () => {
  const typesValides = new Set([
    "intervention",
    "paiement",
    "devis",
    "facture",
  ])

  it("chaque activité a un type valide", () => {
    for (const item of recentActivity) {
      expect(typesValides.has(item.type)).toBe(true)
    }
  })

  it("chaque activité a un titre et une description non vides", () => {
    for (const item of recentActivity) {
      expect(item.titre.trim().length).toBeGreaterThan(0)
      expect(item.description.trim().length).toBeGreaterThan(0)
      expect(item.timestamp.trim().length).toBeGreaterThan(0)
    }
  })
})

describe("demo-data — périodes financières", () => {
  it("chaque période a un libellé et des montants cohérents", () => {
    for (const p of financialPeriods) {
      expect(p.label.trim().length).toBeGreaterThan(0)
      expect(p.caHt).toBeGreaterThanOrEqual(0)
      expect(p.caTtc).toBeGreaterThanOrEqual(p.caHt)
    }
  })

  it("la première période est celle en cours", () => {
    expect(financialPeriods[0].label).toBe("Ce mois-ci")
  })
})

describe("demo-data — types exportés", () => {
  it("FinancialIndicators a tous les champs requis", () => {
    const f: FinancialIndicators = financialIndicators
    expect(typeof f.caHt).toBe("number")
    expect(typeof f.caTtc).toBe("number")
    expect(typeof f.encaissements).toBe("number")
    expect(typeof f.depenses).toBe("number")
    expect(typeof f.resultEstime).toBe("number")
    expect(typeof f.interventions).toBe("number")
    expect(typeof f.impayes).toBe("number")
    expect(typeof f.panierMoyen).toBe("number")
  })

  it("DailyIntervention a tous les champs requis", () => {
    const item: DailyIntervention = dailyInterventions[0]
    expect(typeof item.id).toBe("string")
    expect(typeof item.statut).toBe("string")
  })

  it("RecentActivity a tous les champs requis", () => {
    const item: RecentActivity = recentActivity[0]
    expect(["intervention", "paiement", "devis", "facture"]).toContain(
      item.type
    )
  })

  it("FinancialPeriod a tous les champs requis", () => {
    const p: FinancialPeriod = financialPeriods[0]
    expect(typeof p.label).toBe("string")
    expect(typeof p.caHt).toBe("number")
    expect(typeof p.caTtc).toBe("number")
  })
})
