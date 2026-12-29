"use client"

import { useEffect, useMemo, useState } from "react"
import { useToast } from "@/components/ui/toast"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useRouter } from "next/navigation"
import { Card, CardHeader, CardContent, CardTitle, CardFooter } from "@/components/ui/card"
import { AppShell } from "@/components/layout/app-shell"

type InvoiceStatus = "brouillon" | "emise" | "payee" | "annulee"

interface DatabaseInvoice {
  id: string
  company_id: string
  client_id: string
  vehicle_id: string | null
  issue_date: string
  due_date: string | null
  payed_at: string | null
  status: InvoiceStatus
  amount_ht: number | string | null
  vat_rate: number | string | null
  vat_amount: number | string | null
  amount_ttc: number | string | null
  payment_method: string | null
  transaction_id: string | null
  notes: string | null
  created_at: string
}

interface DatabaseClient {
  id: string
  first_name: string | null
  last_name: string | null
  company_name: string | null
  email: string | null
}

interface DatabaseVehicle {
  id: string
  plate: string | null
}

interface DatabaseCompany {
  id: string
  name: string | null
}

interface InvoiceForm {
  client_id: string
  vehicle_id: string
  issue_date: string
  due_date: string
  amount_ht: string
  vat_rate: string
  notes: string
}

const EMPTY_FORM: InvoiceForm = {
  client_id: "",
  vehicle_id: "",
  issue_date: new Date().toISOString().slice(0, 10),
  due_date: "",
  amount_ht: "0",
  vat_rate: "20",
  notes: "",
}

const STATUS_LABEL: Record<InvoiceStatus, string> = {
  brouillon: "Brouillon",
  emise: "Émise",
  payee: "Payée",
  annulee: "Annulée",
}

const STATUS_BADGE: Record<InvoiceStatus, string> = {
  brouillon: "bg-zinc-200 text-zinc-700",
  emise: "bg-blue-100 text-blue-800",
  payee: "bg-emerald-100 text-emerald-800",
  annulee: "bg-red-100 text-red-800",
}

export default function FacturesPage() {
  const supabase = createClient()
  const { toast } = useToast()
  const router = useRouter()

  const [invoices, setInvoices] = useState<DatabaseInvoice[]>([])
  const [clients, setClients] = useState<DatabaseClient[]>([])
  const [vehicles, setVehicles] = useState<DatabaseVehicle[]>([])
  const [companies, setCompanies] = useState<DatabaseCompany[]>([])
  const [selectedCompany, setSelectedCompany] = useState("")
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | "tous">("tous")
  const [showArchived, setShowArchived] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<InvoiceForm>(EMPTY_FORM)

  useEffect(() => {
    let mounted = true

    async function loadData() {
      const [companiesResult, clientsResult, vehiclesResult, invoicesResult] =
        await Promise.all([
          supabase.from("companies").select("id, name"),
          supabase.from("clients").select("id, first_name, last_name, company_name, email"),
          supabase.from("vehicles").select("id, plate"),
          supabase.from("invoices").select("*").order("issue_date", { ascending: false }),
        ])

      if (!mounted) return

      if (companiesResult.data) setCompanies(companiesResult.data)
      if (clientsResult.data) setClients(clientsResult.data)
      if (vehiclesResult.data) setVehicles(vehiclesResult.data)
      if (invoicesResult.data) setInvoices(invoicesResult.data)

      if (companiesResult.data?.length) {
        setSelectedCompany(companiesResult.data[0].id)
      }
    }

    loadData()
    return () => { mounted = false }
  }, [toast])

  const filteredInvoices = useMemo(
    () =>
      invoices
        .filter((i) => !selectedCompany || i.company_id === selectedCompany)
        .filter((i) => {
          const query = searchQuery.toLowerCase()
          return !query || (i.id || "").toLowerCase().includes(query)
        })
        .filter((i) => {
          if (statusFilter === "tous") return true
          return i.status === statusFilter
        })
        .filter((i) => {
          const isArchived = i.status === "payee" || i.status === "annulee"
          return showArchived ? isArchived : !isArchived
        }),
    [invoices, selectedCompany, searchQuery, statusFilter, showArchived]
  )

  const clientLabel = (clientId: string) => {
    const client = clients.find((c) => c.id === clientId)
    if (!client) return "-"
    const fullName = [client.first_name, client.last_name].filter(Boolean).join(" ")
    return fullName || client.company_name || client.email || "-"
  }

  const vehicleLabel = (vehicleId: string | null) => {
    if (!vehicleId) return "Aucun véhicule"
    const vehicle = vehicles.find((v) => v.id === vehicleId)
    return vehicle?.plate || vehicleId.substring(0, 8)
  }

  const updateField = <K extends keyof InvoiceForm>(key: K, value: InvoiceForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return

    if (!form.client_id) {
      toast({ title: "Client requis", description: "Sélectionnez un client", variant: "error" })
      return
    }

    const amountHt = Number(form.amount_ht)
    const vatRate = Number(form.vat_rate)
    const vatAmount = amountHt * (vatRate / 100)
    const amountTtc = amountHt + vatAmount

    if (!Number.isFinite(amountHt) || amountHt < 0) {
      toast({ title: "Montant invalide", description: "Le montant HT doit être positif", variant: "error" })
      return
    }
    if (!Number.isFinite(vatRate) || vatRate < 0 || vatRate > 100) {
      toast({ title: "TVA invalide", description: "Le taux de TVA doit être compris entre 0 et 100", variant: "error" })
      return
    }

    setSaving(true)

    const { error } = await supabase.from("invoices").insert({
      company_id: selectedCompany,
      client_id: form.client_id,
      vehicle_id: form.vehicle_id || null,
      issue_date: form.issue_date,
      due_date: form.due_date || null,
      amount_ht: amountHt,
      vat_rate: vatRate,
      vat_amount: vatAmount,
      amount_ttc: amountTtc,
      notes: form.notes.trim() || null,
      status: "brouillon",
    })
    setSaving(false)

    if (error) {
      toast({ title: "Enregistrement impossible", description: error.message, variant: "error" })
      console.error("Erreur insert invoice:", error)
      return
    }

    toast({ title: "Succès", description: "Facture créée", variant: "success" })
    setForm(EMPTY_FORM)
    setShowForm(false)

    const { data } = await supabase.from("invoices").select("*").order("issue_date", { ascending: false })
    if (data) setInvoices(data)
  }

  const toggleStatus = async (invoice: DatabaseInvoice, newStatus: InvoiceStatus) => {
    const payload: Record<string, unknown> = { status: newStatus }
    if (newStatus === "payee") {
      payload.payed_at = new Date().toISOString().slice(0, 10)
    }
    const { error } = await supabase.from("invoices").update(payload).eq("id", invoice.id)
    if (error) {
      toast({ title: "Mise à jour impossible", description: error.message, variant: "error" })
      return
    }
    setInvoices((prev) => prev.map((i) => (i.id === invoice.id ? { ...i, status: newStatus } : i)))
    toast({ title: "Statut mis à jour", description: `Facture ${STATUS_LABEL[newStatus]}`, variant: "success" })
  }

  return (
    <AppShell
      title="Factures"
      breadcrumb={[{ label: "Accueil", href: "/" }, { label: "Factures" }]}
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Gestion des factures</h2>
            <p className="text-sm text-zinc-500">
              {filteredInvoices.length} facture{filteredInvoices.length > 1 ? "s" : ""}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={() => setShowForm((v) => !v)}>
              {showForm ? "Fermer le formulaire" : "Nouvelle facture"}
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:w-64">
            <Input
              id="f-search"
              placeholder="Numéro…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8"
            />
          </div>
          <select
            id="f-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter((e.target.value as InvoiceStatus | "tous"))}
            className="mt-1 block w-full sm:w-48 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
          >
            <option value="tous">Tous les statuts</option>
            <option value="brouillon">Brouillon</option>
            <option value="emise">Émise</option>
            <option value="payee">Payée</option>
            <option value="annulee">Annulée</option>
          </select>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowArchived((v) => !v)}
          >
            {showArchived ? "Masquer les archives" : "Voir les archives"}
          </Button>
        </div>

        {showForm && (
          <Card>
            <CardHeader>
              <CardTitle>Nouvelle facture</CardTitle>
            </CardHeader>
            <form onSubmit={handleSave}>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="f-client">Client</Label>
                    <select
                      id="f-client"
                      value={form.client_id}
                      onChange={(e) => updateField("client_id", e.target.value)}
                      className="flex h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
                      required
                    >
                      <option value="">Sélectionner un client</option>
                      {clients.map((c) => (
                        <option key={c.id} value={c.id}>
                          {clientLabel(c.id)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="f-vehicle">Véhicule</Label>
                    <select
                      id="f-vehicle"
                      value={form.vehicle_id}
                      onChange={(e) => updateField("vehicle_id", e.target.value)}
                      className="flex h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
                    >
                      <option value="">Aucun véhicule</option>
                      {vehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.plate || v.id.substring(0, 8)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="f-issue-date">Date d'émission</Label>
                    <Input
                      id="f-issue-date"
                      type="date"
                      value={form.issue_date}
                      onChange={(e) => updateField("issue_date", e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="f-due-date">Date d'échéance</Label>
                    <Input
                      id="f-due-date"
                      type="date"
                      value={form.due_date}
                      onChange={(e) => updateField("due_date", e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="f-amount-ht">Montant HT (€)</Label>
                    <Input
                      id="f-amount-ht"
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.amount_ht}
                      onChange={(e) => updateField("amount_ht", e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="f-vat-rate">TVA (%)</Label>
                    <Input
                      id="f-vat-rate"
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={form.vat_rate}
                      onChange={(e) => updateField("vat_rate", e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="f-notes">Notes</Label>
                    <Input
                      id="f-notes"
                      value={form.notes}
                      onChange={(e) => updateField("notes", e.target.value)}
                      placeholder="Notes facultatives"
                    />
                  </div>
                </div>
              </CardContent>
              <CardFooter className="justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  Annuler
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Enregistrement…" : "Créer"}
                </Button>
              </CardFooter>
            </form>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Factures existantes</CardTitle>
          </CardHeader>
          <CardContent>
            {filteredInvoices.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-zinc-500">
                <p className="mb-3">Aucune facture.</p>
                <Button onClick={() => setShowForm(true)}>Nouvelle facture</Button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 text-left text-zinc-500">
                      <th className="py-3 pr-4 font-medium">Client</th>
                      <th className="py-3 pr-4 font-medium">Véhicule</th>
                      <th className="py-3 pr-4 font-medium">Émission</th>
                      <th className="py-3 pr-4 font-medium">Échéance</th>
                      <th className="py-3 pr-4 font-medium">Statut</th>
                      <th className="py-3 pr-4 font-medium text-right">Montant HT</th>
                      <th className="py-3 pr-4 font-medium text-right">TVA</th>
                      <th className="py-3 pr-4 font-medium text-right">Total TTC</th>
                      <th className="py-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredInvoices.map((invoice) => (
                      <tr key={invoice.id} className="border-b border-zinc-100 last:border-0">
                        <td className="py-3 pr-4 font-medium text-zinc-900">
                          {clientLabel(invoice.client_id)}
                        </td>
                        <td className="py-3 pr-4 text-zinc-500">
                          {vehicleLabel(invoice.vehicle_id)}
                        </td>
                        <td className="py-3 pr-4 text-zinc-500">
                          {new Date(invoice.issue_date).toLocaleDateString("fr-FR")}
                        </td>
                        <td className="py-3 pr-4 text-zinc-500">
                          {invoice.due_date ? new Date(invoice.due_date).toLocaleDateString("fr-FR") : "-"}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_BADGE[invoice.status]}`}
                          >
                            {STATUS_LABEL[invoice.status]}
                          </span>
                        </td>
                        <td className="py-3 pr-4 font-medium text-zinc-900 text-right">
                          {Number(invoice.amount_ht ?? 0).toFixed(2)} €
                        </td>
                        <td className="py-3 pr-4 text-zinc-500 text-right">
                          {Number(invoice.vat_amount ?? 0).toFixed(2)} €
                        </td>
                        <td className="py-3 pr-4 font-medium text-zinc-900 text-right">
                          {Number(invoice.amount_ttc ?? 0).toFixed(2)} €
                        </td>
                        <td className="py-3">
                          <div className="flex items-center gap-1">
                            {invoice.status === "brouillon" && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => toggleStatus(invoice, "emise")}
                              >
                                Émettre
                              </Button>
                            )}
                            {invoice.status === "emise" && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => toggleStatus(invoice, "payee")}
                              >
                                Marquer payée
                              </Button>
                            )}
                            {invoice.status !== "payee" && invoice.status !== "annulee" && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => toggleStatus(invoice, "annulee")}
                              >
                                Annuler
                              </Button>
                            )}
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => router.push(`/factures/${invoice.id}`)}
                            >
                              Voir
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  )
}
