/**
 * Demo data for DetailFlow dashboard.
 * These are fictitious demonstration values — no connection to real Supabase data.
 * Used for UI preview and design validation only.
 *
 * Financial coherence formulas (documentation):
 * - CA HT : base amount of sale (HT)
 * - CA TTC : total amount due to customer = CA HT × (1 + TVA), TVA rate 20%
 * - Encaissements : total collected from customers (can be less than CA HT)
 * - Dépenses : total operating expenses
 * - Résultat estimé = CA HT − Dépenses (profit before tax)
 * - Panier moyen = CA HT / interventions (average order value of interventions)
 * - Encaissements do not include pending/unpaid amounts
 */

export interface FinancialIndicators {
  caHt: number
  caTtc: number
  encaissements: number
  depenses: number
  resultEstime: number
  interventions: number
  impayes: number
  panierMoyen: number
}

export interface DailyIntervention {
  id: string
  client: string
  vehicule: string
  prestation: string
  duree: string
  cout: number
  statut: "terminée" | "en-cours" | "reportée"
}

export interface RecentActivity {
  id: string
  type: "intervention" | "paiement" | "devis" | "facture"
  titre: string
  description: string
  timestamp: string
}

export interface FinancialPeriod {
  label: string
  caHt: number
  caTtc: number
}

export const financialIndicators: FinancialIndicators = {
  caHt: 45230,
  // caTtc = caHt × (1 + TVA 20%) = 45230 × 1.2 = 54276
  caTtc: 54276,
  encaissements: 38950,
  depenses: 12450,
  // resultEstime = caHt − depenses = 45230 − 12450 = 32780
  resultEstime: 32780,
  interventions: 142,
  // impayes = caHt − encaissements = 45230 − 38950 = 6280
  impayes: 6280,
  // panierMoyen = caHt / interventions = 45230 / 142 ≈ 318.5
  panierMoyen: 318.5,
}

export const dailyInterventions: DailyIntervention[] = [
  {
    id: "1",
    client: "Madame Dubois",
    vehicule: "Citroën C3",
    prestation: "Nettoyage extérieur",
    duree: "2h",
    cout: 85,
    statut: "terminée",
  },
  {
    id: "2",
    client: "M. Martin",
    vehicule: "Peugeot 208",
    prestation: "Nettoyage complet",
    duree: "3h",
    cout: 120,
    statut: "en-cours",
  },
  {
    id: "3",
    client: "Société X",
    vehicule: "Renault Clio",
    prestation: "Nettoyage intérieur/extérieur",
    duree: "4h",
    cout: 150,
    statut: "terminée",
  },
  {
    id: "4",
    client: "Madame Sophie",
    vehicule: "Citroën C4",
    prestation: "Nettoyage extérieur",
    duree: "2h",
    cout: 80,
    statut: "reportée",
  },
]

export const recentActivity: RecentActivity[] = [
  {
    id: "1",
    type: "intervention",
    titre: "Intervention terminée",
    description: "Madame Dubois - Citroën C3 - Nettoyage extérieur",
    timestamp: "Aujourd'hui à 14h30",
  },
  {
    id: "2",
    type: "paiement",
    titre: "Nouveau paiement",
    description: "Encaissement de 150€ - Société X",
    timestamp: "Hier à 16h15",
  },
  {
    id: "3",
    type: "devis",
    titre: "Devis émis",
    description: "Devis n°45 - M. Martin - Peugeot 208",
    timestamp: "Hier à 10h45",
  },
  {
    id: "4",
    type: "facture",
    titre: "Facture émise",
    description: "Facture n°12 - Madame Sophie - Citroën C4",
    timestamp: "2 jours ago",
  },
]

export const financialPeriods: FinancialPeriod[] = [
  // caTtc = caHt × 1.2 (TVA 20%)
  { label: "Ce mois-ci", caHt: 45230, caTtc: 54276 },
  { label: "Mois dernier", caHt: 38950, caTtc: 46740 },
  { label: "Trimestre dernier", caHt: 112340, caTtc: 134808 },
]

export const shortcutLinks = [
  { label: "Tableau de bord", href: "/", icon: "home" },
  { label: "Calendrier", href: "/calendrier", icon: "calendar" },
  { label: "Clients", href: "/clients", icon: "users" },
  { label: "Véhicules", href: "/vehicules", icon: "car" },
  { label: "Prestations", href: "/prestations", icon: "wrench" },
  { label: "Devis", href: "/devis", icon: "file-text" },
  { label: "Factures", href: "/factures", icon: "receipt" },
  { label: "Dépenses", href: "/depenses", icon: "trending-down" },
  { label: "Statistiques", href: "/statistiques", icon: "bar-chart" },
  { label: "Paramètres", href: "/parametres", icon: "gear" },
]
