"use client"

import { useEffect, useMemo, useState } from "react"
import { useToast } from "@/components/ui/toast"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardHeader, CardContent, CardTitle, CardFooter } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { AppShell } from "@/components/layout/app-shell"

type ExpenseCategory = "essence" | "entretien" | "repas" | "frais" | "autre"
type ExpenseRecurrence = "aucune" | "mensuelle" | "trimestrielle" | "semestrielle" | "annuelle"

interface DatabaseExpense {
  id: string
  company_id: string
  label: string
  category: ExpenseCategory | null
  supplier: string | null
  amount_ht: number | string | null
  vat_amount: number | string | null
  amount_ttc: number | string | null
  expense_date: string
  is_fixed: boolean | null
  recurrence: ExpenseRecurrence | null
  notes: string | null
  created_at: string
}

interface DatabaseCompany {
  id: string
  name: string | null
}

interface ExpenseForm {
  label: string
  category: ExpenseCategory
  supplier: string
  amount_ht: string
  vat_amount: string
  expense_date: string
  is_fixed: boolean
  recurrence: ExpenseRecurrence
  notes: string
}

const EMPTY_FORM: ExpenseForm = {
  label: "",
  category: "frais",
  supplier: "",
  amount_ht: "",
  vat_amount: "",
  expense_date: new Date().toISOString().slice(0, 10),
  is_fixed: false,
  recurrence: "aucune",
  notes: "",
}

const CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  essence: "Essence",
  entretien: "Entretien",
  repas: "Repas",
  frais: "Frais",
  autre: "Autre",
}

const CATEGORY_BADGE: Record<ExpenseCategory, string> = {
  essence: "bg-sky-100 text-sky-800",
  entretien: "bg-amber-100 text-amber-800",
  repas: "bg-violet-100 text-violet-800",
  frais: "bg-zinc-100 text-zinc-700",
  autre: "bg-orange-100 text-orange-800",
}

export default function DepensesPage() {
  const supabase = createClient()
  const { toast } = useToast()

  const [expenses, setExpenses] = useState<DatabaseExpense[]>([])
  const [companies, setCompanies] = useState<DatabaseCompany[]>([])
  const [selectedCompany, setSelectedCompany] = useState("")
  const [tab, setTab] = useState<"toutes" | "ponctuelles" | "fixes">("toutes")
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<ExpenseForm>(EMPTY_FORM)

  useEffect(() => {
    let mounted = true

    async function loadData() {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession()
      if (sessionError || !session?.user?.id || !mounted) return

      const [companiesResult, expensesResult] = await Promise.all([
        supabase.from("companies").select("id, name"),
        supabase.from("expenses").select("*"),
      ])

      if (companiesResult.error) {
        toast({ title: "Erreur", description: "Impossible de charger les compagnies", variant: "error" })
        console.error("Erreur companies:", companiesResult.error)
      }
      if (expensesResult.error) {
        toast({ title: "Erreur", description: "Impossible de charger les dépenses", variant: "error" })
        console.error("Erreur expenses:", expensesResult.error)
      }

      if (mounted) {
        if (companiesResult.data) setCompanies(companiesResult.data)
        if (expensesResult.data) setExpenses(expensesResult.data)
        if (companiesResult.data?.length) {
          setSelectedCompany(companiesResult.data[0].id)
        }
      }
    }

    loadData()
    return () => { mounted = false }
  }, [toast])

  const filteredExpenses = useMemo(
    () =>
      expenses
        .filter((e) => !selectedCompany || e.company_id === selectedCompany)
        .filter((e) => {
          if (tab === "ponctuelles") return !e.is_fixed
          if (tab === "fixes") return e.is_fixed
          return true
        })
        .sort((a, b) => b.expense_date.localeCompare(a.expense_date)),
    [expenses, selectedCompany, tab]
  )

  const totalTtc = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + Number(e.amount_ttc ?? 0), 0),
    [filteredExpenses]
  )

  const totalFixed = useMemo(
    () => filteredExpenses.filter((e) => e.is_fixed).length,
    [filteredExpenses]
  )

  const fixedMonthlyTotal = useMemo(
    () =>
      expenses
        .filter((e) => !selectedCompany || e.company_id === selectedCompany)
        .filter((e) => e.is_fixed && (e.recurrence === "mensuelle" || e.recurrence === null))
        .reduce((sum, e) => sum + Number(e.amount_ttc ?? 0), 0),
    [expenses, selectedCompany]
  )

  const updateField = <K extends keyof ExpenseForm>(key: K, value: ExpenseForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return

    if (!form.label.trim()) {
      toast({ title: "Libellé requis", description: "Le libellé de la dépense est obligatoire", variant: "error" })
      return
    }

    const amountHt = Number(form.amount_ht)
    const vatAmount = Number(form.vat_amount)

    if (!Number.isFinite(amountHt) || amountHt < 0) {
      toast({ title: "Montant HT invalide", description: "Le montant HT doit être un nombre positif", variant: "error" })
      return
    }
    if (!Number.isFinite(vatAmount) || vatAmount < 0) {
      toast({ title: "Montant TVA invalide", description: "Le montant TVA doit être un nombre positif", variant: "error" })
      return
    }
    if (vatAmount > amountHt) {
      toast({ title: "Montant incohérent", description: "Le montant TVA ne peut pas dépasser le montant HT", variant: "error" })
      return
    }
    if (!form.expense_date) {
      toast({ title: "Date requise", description: "La date de la dépense est obligatoire", variant: "error" })
      return
    }
    if (!selectedCompany) {
      toast({ title: "Compagnie requise", description: "Sélectionnez une compagnie", variant: "error" })
      return
    }

    setSaving(true)
    const { error } = await supabase.from("expenses").insert({
      company_id: selectedCompany,
      label: form.label.trim(),
      category: form.category,
      supplier: form.supplier.trim() || null,
      amount_ht: amountHt,
      vat_amount: vatAmount,
      amount_ttc: amountHt + vatAmount,
      expense_date: form.expense_date,
      is_fixed: form.is_fixed,
      recurrence: form.is_fixed ? form.recurrence : "aucune",
      notes: form.notes.trim() || null,
    })
    setSaving(false)

    if (error) {
      toast({ title: "Enregistrement impossible", description: error.message, variant: "error" })
      console.error("Erreur insert expense:", error)
      return
    }

    toast({ title: "Succès", description: "Dépense enregistrée", variant: "success" })
    setForm(EMPTY_FORM)
    setShowForm(false)

    const { data, error: reloadError } = await supabase.from("expenses").select("*")
    if (reloadError) return
    if (data) setExpenses(data)
  }

  const toggleFixed = async (expense: DatabaseExpense) => {
    const nextFixed = !expense.is_fixed
    const { error } = await supabase
      .from("expenses")
      .update({
        is_fixed: nextFixed,
        recurrence: nextFixed ? (expense.recurrence ?? "mensuelle") : "aucune",
      })
      .eq("id", expense.id)
    if (error) {
      toast({ title: "Mise à jour impossible", description: error.message, variant: "error" })
      return
    }
    setExpenses((prev) =>
      prev.map((e) =>
        e.id === expense.id
          ? {
              ...e,
              is_fixed: nextFixed,
              recurrence: nextFixed ? e.recurrence ?? "mensuelle" : "aucune",
            }
          : e
      )
    )
  }

  return (
    <AppShell
      title="Dépenses"
      breadcrumb={[{ label: "Accueil", href: "/" }, { label: "Dépenses" }]}
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Suivi des dépenses</h2>
            <p className="text-sm text-zinc-500">
              {filteredExpenses.length} dépense{filteredExpenses.length > 1 ? "s" : ""} — total TTC{" "}
              {totalTtc.toFixed(2)} €
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={() => setShowForm((v) => !v)}>
              {showForm ? "Fermer le formulaire" : "Enregistrer une dépense"}
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-1">
            <Button
              type="button"
              variant={tab === "toutes" ? "default" : "outline"}
              size="sm"
              onClick={() => setTab("toutes")}
            >
              Toutes
            </Button>
            <Button
              type="button"
              variant={tab === "ponctuelles" ? "default" : "outline"}
              size="sm"
              onClick={() => setTab("ponctuelles")}
            >
              Ponctuelles
            </Button>
            <Button
              type="button"
              variant={tab === "fixes" ? "default" : "outline"}
              size="sm"
              onClick={() => setTab("fixes")}
            >
              Frais fixes
            </Button>
          </div>
          <Card className="flex-1 max-w-xs">
            <CardHeader>
              <CardTitle className="text-xs font-semibold text-zinc-700">Charges fixes mensuelles</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-semibold text-zinc-900">{fixedMonthlyTotal.toFixed(2)} € / mois</p>
            </CardContent>
          </Card>
        </div>

        <div>
          <Label htmlFor="company-filter">Compagnie</Label>
          <select
            id="company-filter"
            value={selectedCompany}
            onChange={(e) => setSelectedCompany(e.target.value)}
            className="mt-1 block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2 sm:max-w-xs"
          >
            <option value="">Toutes les compagnies</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name || c.id.substring(0, 8)}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-zinc-500">Total TTC filtré</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-semibold">{totalTtc.toFixed(2)} €</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-zinc-500">Dépenses fixes</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-semibold">{totalFixed}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-zinc-500">
                Dépenses ponctuelles
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-semibold">{filteredExpenses.length - totalFixed}</p>
            </CardContent>
          </Card>
        </div>

        {showForm && (
          <Card>
            <CardHeader>
              <CardTitle>Nouvelle dépense</CardTitle>
            </CardHeader>
            <form onSubmit={handleSave}>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="d-label">Libellé</Label>
                    <Input
                      id="d-label"
                      value={form.label}
                      onChange={(e) => updateField("label", e.target.value)}
                      placeholder="Carburant — entretien mensuel"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="d-category">Catégorie</Label>
                    <select
                      id="d-category"
                      value={form.category}
                      onChange={(e) => updateField("category", e.target.value as ExpenseCategory)}
                      className="flex h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
                    >
                      <option value="essence">Essence</option>
                      <option value="entretien">Entretien</option>
                      <option value="repas">Repas</option>
                      <option value="frais">Frais</option>
                      <option value="autre">Autre</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="d-supplier">Fournisseur</Label>
                    <Input
                      id="d-supplier"
                      value={form.supplier}
                      onChange={(e) => updateField("supplier", e.target.value)}
                      placeholder="Total Energies"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="d-ht">Montant HT (€)</Label>
                    <Input
                      id="d-ht"
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.amount_ht}
                      onChange={(e) => updateField("amount_ht", e.target.value)}
                      placeholder="120.00"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="d-vat">Montant TVA (€)</Label>
                    <Input
                      id="d-vat"
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.vat_amount}
                      onChange={(e) => updateField("vat_amount", e.target.value)}
                      placeholder="24.00"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="d-date">Date</Label>
                    <Input
                      id="d-date"
                      type="date"
                      value={form.expense_date}
                      onChange={(e) => updateField("expense_date", e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="d-fixed">Charge fixe</Label>
                    <input
                      id="d-fixed"
                      type="checkbox"
                      checked={form.is_fixed}
                      onChange={(e) => updateField("is_fixed", e.target.checked)}
                      className="mt-2"
                    />
                  </div>
                  {form.is_fixed && (
                    <div className="space-y-1">
                      <Label htmlFor="d-recurrence">Récurrence</Label>
                      <select
                        id="d-recurrence"
                        value={form.recurrence}
                        onChange={(e) =>
                          updateField("recurrence", e.target.value as ExpenseRecurrence)
                        }
                        className="flex h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
                      >
                        <option value="mensuelle">Mensuelle</option>
                        <option value="trimestrielle">Trimestrielle</option>
                        <option value="semestrielle">Semestrielle</option>
                        <option value="annuelle">Annuelle</option>
                      </select>
                    </div>
                  )}
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="d-notes">Notes</Label>
                    <Input
                      id="d-notes"
                      value={form.notes}
                      onChange={(e) => updateField("notes", e.target.value)}
                      placeholder="Notes facultative"
                    />
                  </div>
                </div>
              </CardContent>
              <CardFooter className="justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  Annuler
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Enregistrement…" : "Enregistrer"}
                </Button>
              </CardFooter>
            </form>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Liste des dépenses</CardTitle>
          </CardHeader>
          <CardContent>
            {filteredExpenses.length === 0 ? (
              <p className="text-sm text-zinc-500">Aucune dépense enregistrée.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 text-left text-zinc-500">
                      <th className="py-3 pr-4 font-medium">Date</th>
                      <th className="py-3 pr-4 font-medium">Libellé</th>
                      <th className="py-3 pr-4 font-medium">Catégorie</th>
                      <th className="py-3 pr-4 font-medium">HT</th>
                      <th className="py-3 pr-4 font-medium">TVA</th>
                      <th className="py-3 pr-4 font-medium">TTC</th>
                      <th className="py-3 pr-4 font-medium">Type</th>
                      <th className="py-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredExpenses.map((expense) => (
                      <tr
                        key={expense.id}
                        className="border-b border-zinc-100 last:border-0"
                      >
                        <td className="py-3 pr-4 text-zinc-500">
                          {new Date(expense.expense_date).toLocaleDateString("fr-FR")}
                        </td>
                        <td className="py-3 pr-4 font-medium text-zinc-900">
                          {expense.label}
                          {expense.supplier && (
                            <span className="ml-2 text-xs font-normal text-zinc-400">
                              {expense.supplier}
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                              CATEGORY_BADGE[expense.category ?? "autre"]
                            }`}
                          >
                            {expense.category ? CATEGORY_LABEL[expense.category] : "-"}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-zinc-500">
                          {Number(expense.amount_ht ?? 0).toFixed(2)} €
                        </td>
                        <td className="py-3 pr-4 text-zinc-500">
                          {Number(expense.vat_amount ?? 0).toFixed(2)} €
                        </td>
                        <td className="py-3 pr-4 font-medium text-zinc-900">
                          {Number(expense.amount_ttc ?? 0).toFixed(2)} €
                        </td>
                        <td className="py-3 pr-4 text-zinc-500">
                          {expense.is_fixed ? (
                            <span className="text-amber-700">Fixe</span>
                          ) : (
                            <span className="text-zinc-400">Ponctuelle</span>
                          )}
                        </td>
                        <td className="py-3">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => toggleFixed(expense)}
                          >
                            {expense.is_fixed ? "Passer ponctuelle" : "Marquer fixe"}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <p className="text-xs text-zinc-400">
          Les justificatifs (PDF, photos, liens de partage) et la génération automatique des
          charges fixes récurrentes sont en cours d&apos;implémentation.
        </p>
      </div>
    </AppShell>
  )
}