"use client"

import { useEffect, useMemo, useState } from "react"
import { useToast } from "@/components/ui/toast"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectTrigger } from "@/components/ui/select"
import { useRouter } from "next/navigation"
import { Card, CardHeader, CardContent, CardTitle, CardFooter } from "@/components/ui/card"
import { AppShell } from "@/components/layout/app-shell"
import { z } from "zod"

type QuoteStatus = "brouillon" | "emise" | "accepte" | "refuse"
type DiscountType = "montant" | "pourcentage"

const quoteSchema = z.object({
  client_id: z.string().min(1, "Client requis"),
  vehicle_id: z.string().optional(),
  issue_date: z.string().min(1, "Date d'émission requise"),
  valid_until: z.string().optional(),
  discount_type: z.enum(["montant", "pourcentage"]),
  discount_amount: z.number().min(0, "Le montant doit être positif").optional(),
  discount_percent: z.number().min(0).max(100, "Le pourcentage doit être compris entre 0 et 100").optional(),
  notes: z.string().optional(),
})

interface DatabaseQuote {
  id: string
  company_id: string
  client_id: string
  vehicle_id: string | null
  issue_date: string
  valid_until: string | null
  discount_amount: number | string | null
  discount_percent: number | string | null
  notes: string | null
  status: QuoteStatus
  created_at: string
}

interface DatabaseClient {
  id: string
  first_name: string | null
  last_name: string | null
  company_name: string | null
  email: string | null
}

interface DatabaseUser {
  id: string
  full_name: string | null
  email: string | null
}

interface DatabaseVehicle {
  id: string
  plate: string | null
}

interface DatabaseService {
  id: string
  name: string | null
  category: string | null
  base_price_ht: number | string | null
}

interface DatabaseCompany {
  id: string
  name: string | null
}

interface DatabaseQuoteItem {
  id: string
  quote_id: string
  service_id: string | null
  label: string
  description: string | null
  quantity: number
  unit_price_ht: number | string | null
  vat_rate: number | string | null
  cost_estimate: number | string | null
  position: number
}

interface QuoteForm {
  client_id: string
  vehicle_id: string
  issue_date: string
  valid_until: string
  discount_type: DiscountType
  discount_amount: string
  discount_percent: string
  notes: string
}

const EMPTY_FORM: QuoteForm = {
  client_id: "",
  vehicle_id: "",
  issue_date: new Date().toISOString().slice(0, 10),
  valid_until: "",
  discount_type: "montant",
  discount_percent: "0",
  discount_amount: "0",
  notes: "",
}

const STATUS_LABEL: Record<QuoteStatus, string> = {
  brouillon: "Brouillon",
  emise: "Émis",
  accepte: "Accepté",
  refuse: "Refusé",
}

const STATUS_BADGE: Record<QuoteStatus, string> = {
  brouillon: "bg-zinc-200 text-zinc-700",
  emise: "bg-emerald-100 text-emerald-800",
  accepte: "bg-emerald-100 text-emerald-800",
  refuse: "bg-red-200 text-red-800",
}

export default function DevisPage() {
  const supabase = createClient()
  const { toast } = useToast()
  const router = useRouter()

  const [quotes, setQuotes] = useState<DatabaseQuote[]>([])
  const [clients, setClients] = useState<DatabaseClient[]>([])
  const [users, setUsers] = useState<DatabaseUser[]>([])
  const [vehicles, setVehicles] = useState<DatabaseVehicle[]>([])
  const [services, setServices] = useState<DatabaseService[]>([])
  const [companies, setCompanies] = useState<DatabaseCompany[]>([])
  const [selectedCompany, setSelectedCompany] = useState("")
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<QuoteStatus | "tous">("tous")
  const [showArchived, setShowArchived] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editingQuote, setEditingQuote] = useState<DatabaseQuote | null>(null)
  const [form, setForm] = useState<QuoteForm>(EMPTY_FORM)
  const [quoteItems, setQuoteItems] = useState<DatabaseQuoteItem[]>([])
  const [showItemForm, setShowItemForm] = useState(false)
  const [editingItem, setEditingItem] = useState<DatabaseQuoteItem | null>(null)
  const [newItem, setNewItem] = useState<{
    service_id: string | null
    label: string
    description: string
    quantity: string
    unit_price_ht: string
    vat_rate: string
    cost_estimate: string
  }>({
    service_id: null,
    label: "",
    description: "",
    quantity: "1",
    unit_price_ht: "",
    vat_rate: "20",
    cost_estimate: "0",
  })

  useEffect(() => {
    let mounted = true

    async function loadData() {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession()
      if (sessionError || !session?.user?.id || !mounted) return

      const [companiesResult, clientsResult, usersResult, vehiclesResult, servicesResult, quotesResult, quoteItemsResult] =
        await Promise.all([
          supabase.from("companies").select("id, name"),
          supabase.from("clients").select("id, first_name, last_name, company_name, email"),
          supabase.from("users").select("id, full_name, email"),
          supabase.from("vehicles").select("id, plate"),
          supabase.from("services").select("id, name, category, base_price_ht"),
          supabase.from("quotes").select("*"),
          supabase.from("quote_items").select("*"),
        ])

      if (companiesResult.error) {
        toast({ title: "Erreur", description: "Impossible de charger les compagnies", variant: "error" })
        console.error("Erreur companies:", companiesResult.error)
      }
      if (clientsResult.error) {
        toast({ title: "Erreur", description: "Impossible de charger les clients", variant: "error" })
        console.error("Erreur clients:", clientsResult.error)
      }
      if (usersResult.error) {
        toast({ title: "Erreur", description: "Impossible de charger les techniciens", variant: "error" })
        console.error("Erreur users:", usersResult.error)
      }
      if (vehiclesResult.error) {
        toast({ title: "Erreur", description: "Impossible de charger les véhicules", variant: "error" })
        console.error("Erreur vehicles:", vehiclesResult.error)
      }
      if (servicesResult.error) {
        toast({ title: "Erreur", description: "Impossible de charger les services", variant: "error" })
        console.error("Erreur services:", servicesResult.error)
      }
      if (quotesResult.error) {
        toast({ title: "Erreur", description: "Impossible de charger les devis", variant: "error" })
        console.error("Erreur quotes:", quotesResult.error)
      }
      if (quoteItemsResult.error) {
        toast({ title: "Erreur", description: "Impossible de charger les lignes de devis", variant: "error" })
        console.error("Erreur quote_items:", quoteItemsResult.error)
      }

      if (!mounted) return

      if (companiesResult.data) setCompanies(companiesResult.data)
      if (clientsResult.data) setClients(clientsResult.data)
      if (usersResult.data) setUsers(usersResult.data)
      if (vehiclesResult.data) setVehicles(vehiclesResult.data)
      if (servicesResult.data) setServices(servicesResult.data)
      if (quotesResult.data) setQuotes(quotesResult.data)
      if (quoteItemsResult.data) setQuoteItems(quoteItemsResult.data)

      if (companiesResult.data?.length) {
        setSelectedCompany(companiesResult.data[0].id)
      }
    }

    loadData()
    return () => { mounted = false }
  }, [toast])

  const filteredQuotes = useMemo(
    () =>
      quotes
        .filter((q) => !selectedCompany || q.company_id === selectedCompany)
        .filter((q) => {
          const qn = (q.id || "").toLowerCase()
          const query = searchQuery.toLowerCase()
          return !query || qn.includes(query)
        })
        .filter((q) => {
          if (statusFilter === "tous") return true
          return q.status === statusFilter
        })
        .filter((q) => {
          const isArchived = q.status === "accepte" || q.status === "refuse"
          return showArchived ? isArchived : !isArchived
        }),
    [quotes, selectedCompany, searchQuery, statusFilter, showArchived]
  )

  const clientLabel = (clientId: string) => {
    const client = clients.find((c) => c.id === clientId)
    if (!client) return "-"
    const fullName = [client.first_name, client.last_name].filter(Boolean).join(" ")
    return fullName || client.company_name || client.email || "-"
  }

  const technicianLabel = (userId: string | null) => {
    if (!userId) return "Non assigné"
    const user = users.find((u) => u.id === userId)
    return user?.full_name || user?.email || "-"
  }

  const vehicleLabel = (vehicleId: string | null) => {
    if (!vehicleId) return "Aucun véhicule"
    const vehicle = vehicles.find((v) => v.id === vehicleId)
    return vehicle?.plate || vehicleId.substring(0, 8)
  }

  const serviceLabel = (serviceId: string | null) => {
    if (!serviceId) return "Non défini"
    const service = services.find((s) => s.id === serviceId)
    return service?.name || serviceId.substring(0, 8)
  }

  const updateField = <K extends keyof QuoteForm>(key: K, value: QuoteForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const updateNewItemField = <K extends keyof typeof newItem>(key: K, value: typeof newItem[K]) =>
    setNewItem((prev) => ({ ...prev, [key]: value }))

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return

    const result = quoteSchema.safeParse(form)
    if (!result.success) {
      toast({ title: "Validation impossible", description: result.error.issues[0].message, variant: "error" })
      return
    }

    if (!form.client_id) {
      toast({ title: "Client requis", description: "Sélectionnez un client", variant: "error" })
      return
    }
    if (!form.issue_date) {
      toast({ title: "Date requise", description: "La date d'émission est obligatoire", variant: "error" })
      return
    }

    const discountType = form.discount_type as DiscountType
    const discountAmount = Number(form.discount_amount)
    const discountPercent = Number(form.discount_percent)

    if (discountType === "pourcentage" && (discountPercent < 0 || discountPercent > 100)) {
      toast({ title: "Pourcentage invalide", description: "Le pourcentage de remise doit être compris entre 0 et 100", variant: "error" })
      return
    }
    if (discountType === "montant" && discountAmount < 0) {
      toast({ title: "Montant invalide", description: "Le montant de remise doit être positif", variant: "error" })
      return
    }

    setSaving(true)
    const payload = {
      company_id: selectedCompany,
      client_id: form.client_id,
      vehicle_id: form.vehicle_id || null,
      issue_date: form.issue_date,
      valid_until: form.valid_until || null,
      discount_amount: discountType === "montant" ? discountAmount : null,
      discount_percent: discountType === "pourcentage" ? discountPercent : null,
      notes: form.notes.trim() || null,
      status: "brouillon",
    }

    const { error } = await supabase.from("quotes").insert(payload)
    setSaving(false)

    if (error) {
      toast({ title: "Enregistrement impossible", description: error.message, variant: "error" })
      console.error("Erreur insert quote:", error)
      return
    }

    toast({ title: "Succès", description: "Devis créé en brouillon", variant: "success" })
    setForm(EMPTY_FORM)
    setShowForm(false)
    setEditingQuote(null)

    const { data, error: reloadError } = await supabase.from("quotes").select("*")
    if (reloadError) return
    if (data) setQuotes(data)
  }

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return

    if (!newItem.service_id) {
      toast({ title: "Service requis", description: "Sélectionnez un service", variant: "error" })
      return
    }
    if (!newItem.label.trim()) {
      toast({ title: "Libellé requis", description: "Le libellé de la ligne est obligatoire", variant: "error" })
      return
    }
    if (!Number.isFinite(Number(newItem.quantity)) || Number(newItem.quantity) < 1) {
      toast({ title: "Quantité invalide", description: "La quantité doit être ≥ 1", variant: "error" })
      return
    }
    if (!Number.isFinite(Number(newItem.unit_price_ht)) || Number(newItem.unit_price_ht) < 0) {
      toast({ title: "Prix HT invalide", description: "Le prix HT doit être positif", variant: "error" })
      return
    }

    const quantity = Number(newItem.quantity)
    const unitPrice = Number(newItem.unit_price_ht)
    const vatRate = Number(newItem.vat_rate)
    const costEstimate = Number(newItem.cost_estimate) || unitPrice * quantity * (1 + vatRate / 100)

    setSaving(true)
    const { error } = await supabase.from("quote_items").insert({
      quote_id: editingItem?.id || form.client_id || "",
      service_id: newItem.service_id,
      label: newItem.label.trim(),
      description: newItem.description.trim() || null,
      quantity,
      unit_price_ht: unitPrice,
      vat_rate: vatRate,
      cost_estimate: costEstimate,
      position: editingItem ? editingItem.position : 0,
    })
    setSaving(false)

    if (error) {
      toast({ title: "Enregistrement impossible", description: error.message, variant: "error" })
      console.error("Erreur insert quote_item:", error)
      return
    }

    toast({ title: "Succès", description: "Ligne de devis ajoutée", variant: "success" })
    setNewItem({
      service_id: null,
      label: "",
      description: "",
      quantity: "1",
      unit_price_ht: "",
      vat_rate: "20",
      cost_estimate: "0",
    })
    setEditingItem(null)
    setShowItemForm(false)

    const { data, error: reloadError } = await supabase.from("quote_items").select("*")
    if (reloadError) return
    if (data) setQuoteItems(data)
  }

  const toggleQuoteStatus = async (quote: DatabaseQuote, newStatus: QuoteStatus) => {
    const { error } = await supabase
      .from("quotes")
      .update({ status: newStatus })
      .eq("id", quote.id)
    if (error) {
      toast({ title: "Mise à jour impossible", description: error.message, variant: "error" })
      return
    }
    setQuotes((prev) =>
      prev.map((q) => (q.id === quote.id ? { ...q, status: newStatus } : q))
    )
    toast({ title: "Statut mis à jour", description: `Devis ${newStatus}`, variant: "success" })
  }

  const totalHt = useMemo(
    () =>
      quoteItems.reduce((sum, item) => sum + Number(item.unit_price_ht ?? 0) * Number(item.quantity ?? 1), 0),
    [quoteItems]
  )

  const totalTva = useMemo(
    () =>
      quoteItems.reduce(
        (sum, item) =>
          sum + Number(item.unit_price_ht ?? 0) * Number(item.quantity ?? 1) * (Number(item.vat_rate ?? 20) ?? 20) / 100,
        0,
      ),
    [quoteItems]
  )

  const totalTtc = useMemo(
    () => totalHt + totalTva,
    [totalHt, totalTva]
  )

  return (
    <AppShell
      title="Devis"
      breadcrumb={[{ label: "Accueil", href: "/" }, { label: "Devis" }]}
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Gestion des devis</h2>
            <p className="text-sm text-zinc-500">
              {filteredQuotes.length} devis{filteredQuotes.length > 1 ? "s" : ""}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={() => setShowForm((v) => !v)}>
              {showForm ? "Fermer le formulaire" : "Créer un devis"}
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:w-64">
            <Input
              id="d-search"
              placeholder="Numéro…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8"
            />
          </div>
          <select
            id="d-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter((e.target.value as QuoteStatus | "tous"))}
            className="mt-1 block w-full sm:w-48 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
          >
            <option value="tous">Tous les statuts</option>
            <option value="brouillon">Brouillon</option>
            <option value="emise">Émise</option>
            <option value="accepte">Accepté</option>
            <option value="refuse">Refusé</option>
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

        {showForm && (
          <Card>
            <CardHeader>
              <CardTitle>{editingQuote ? "Modifier le devis" : "Nouveau devis"}</CardTitle>
            </CardHeader>
            <form onSubmit={handleSave}>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="d-client">Client</Label>
                    <select
                      id="d-client"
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
                    <Label htmlFor="d-vehicle">Véhicule</Label>
                    <select
                      id="d-vehicle"
                      value={form.vehicle_id}
                      onChange={(e) => updateField("vehicle_id", e.target.value)}
                      className="flex h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
                    >
                      <option value="">Aucun</option>
                      {vehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.plate || v.id.substring(0, 8)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="d-issue-date">Date d'émission</Label>
                    <Input
                      id="d-issue-date"
                      type="date"
                      value={form.issue_date}
                      onChange={(e) => updateField("issue_date", e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="d-valid-until">Validité (date)</Label>
                    <Input
                      id="d-valid-until"
                      type="date"
                      value={form.valid_until}
                      onChange={(e) => updateField("valid_until", e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="d-discount-type">Type de remise</Label>
                    <select
                      id="d-discount-type"
                      value={form.discount_type}
                      onChange={(e) => updateField("discount_type", e.target.value as DiscountType)}
                      className="flex h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
                    >
                      <option value="montant">Montant</option>
                      <option value="pourcentage">Pourcentage</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="d-discount-amount">Montant de remise</Label>
                    <Input
                      id="d-discount-amount"
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.discount_amount}
                      onChange={(e) => updateField("discount_amount", e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="d-discount-percent">Pourcentage de remise</Label>
                    <Input
                      id="d-discount-percent"
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={form.discount_percent}
                      onChange={(e) => updateField("discount_percent", e.target.value)}
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="d-notes">Notes</Label>
                    <Input
                      id="d-notes"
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
                  {saving ? "Enregistrement…" : editingQuote ? "Mettre à jour" : "Créer"}
                </Button>
              </CardFooter>
            </form>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Devis existants</CardTitle>
          </CardHeader>
          <CardContent>
            {filteredQuotes.length === 0 ? (
              <p className="text-sm text-zinc-500">Aucun devis.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 text-left text-zinc-500">
                      <th className="py-3 pr-4 font-medium">Client</th>
                      <th className="py-3 pr-4 font-medium">Véhicule</th>
                      <th className="py-3 pr-4 font-medium">Date</th>
                      <th className="py-3 pr-4 font-medium">Validité</th>
                      <th className="py-3 pr-4 font-medium">Statut</th>
                      <th className="py-3 pr-4 font-medium">Montant HT</th>
                      <th className="py-3 pr-4 font-medium">TVA</th>
                      <th className="py-3 pr-4 font-medium">Total TTC</th>
                      <th className="py-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...filteredQuotes]
                      .sort((a, b) => b.issue_date.localeCompare(a.issue_date))
                      .map((quote) => (
                        <tr
                          key={quote.id}
                          className="border-b border-zinc-100 last:border-0"
                        >
                          <td className="py-3 pr-4 font-medium text-zinc-900">
                            {clientLabel(quote.client_id)}
                          </td>
                          <td className="py-3 pr-4 text-zinc-500">
                            {vehicleLabel(quote.vehicle_id)}
                          </td>
                          <td className="py-3 pr-4 text-zinc-500">
                            {new Date(quote.issue_date).toLocaleDateString("fr-FR")}
                          </td>
                          <td className="py-3 pr-4 text-zinc-500">
                            {quote.valid_until ? new Date(quote.valid_until).toLocaleDateString("fr-FR") : "Pas de limite"}
                          </td>
                          <td className="py-3 pr-4">
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                                STATUS_BADGE[quote.status]
                              }`}
                            >
                              {STATUS_LABEL[quote.status]}
                            </span>
                          </td>
                          <td className="py-3 pr-4 font-medium text-zinc-900">
                            {totalHt.toFixed(2)} €
                          </td>
                          <td className="py-3 pr-4 text-zinc-500">
                            {totalTva.toFixed(2)} €
                          </td>
                          <td className="py-3 pr-4 font-medium text-zinc-900">
                            {totalTtc.toFixed(2)} €
                          </td>
                          <td className="py-3">
                            <div className="flex items-center gap-1">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => toggleQuoteStatus(quote, "accepte")}
                                disabled={quote.status === "accepte" || quote.status === "refuse"}
                              >
                                Accepter
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => toggleQuoteStatus(quote, "refuse")}
                                disabled={quote.status === "accepte" || quote.status === "refuse"}
                              >
                                Refuser
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => router.push(`/devis/${quote.id}`)}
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

        <p className="text-xs text-zinc-400">
          La conversion en facture et l'envoi par email sont en cours d&apos;implémentation.
        </p>
      </div>
    </AppShell>
  )
}