"use client"

import { useEffect, useMemo, useState } from "react"
import { z } from "zod"
import { useToast } from "@/components/ui/toast"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardHeader, CardContent, CardFooter, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { AppShell } from "@/components/layout/app-shell"

type VehicleStatus = "actif" | "en_reparation" | "envente" | "vendu"

interface DatabaseVehicle {
  id: string
  company_id: string
  client_id: string
  plate: string | null
  brand: string | null
  model: string | null
  color: string | null
  year: number | null
  category: string | null
  status: VehicleStatus | null
  registration: string | null
  status_badge: string | null
  created_at: string
  updated_at: string
}

interface DatabaseClient {
  id: string
  company_id: string
  first_name: string | null
  last_name: string | null
  company_name: string | null
  email: string | null
}

interface VehicleForm {
  client_id: string
  plate: string
  brand: string
  model: string
  color: string
  year: string
  category: string
  status: VehicleStatus
  registration: string
}

const EMPTY_FORM: VehicleForm = {
  client_id: "",
  plate: "",
  brand: "",
  model: "",
  color: "",
  year: "",
  category: "",
  status: "actif",
  registration: "",
}

// Doit correspondre au CHECK de la colonne plate (migration 004).
const PLATE_PATTERN = /^(AA-\d{2,4}-AA|\d{1,3} [A-Z]{3} \d{2})$/

const vehicleSchema = z.object({
  plate: z.string().regex(PLATE_PATTERN, "Format attendu : AA-123-AA ou 123 ABC 12"),
  brand: z.string().trim().min(1, "Marque requise"),
  model: z.string().trim().min(1, "Modèle requis"),
  color: z.string().trim(),
  year: z.coerce.number().min(1900, "Année invalide").max(new Date().getFullYear(), "Année invalide"),
  category: z.string().trim(),
  status: z.enum(["actif", "en_reparation", "envente", "vendu"]),
  registration: z.string().trim(),
})

const STATUS_LABEL: Record<VehicleStatus, string> = {
  actif: "Actif",
  en_reparation: "En réparation",
  envente: "En vente",
  vendu: "Vendu",
}

const STATUS_BADGE: Record<VehicleStatus, string> = {
  actif: "bg-emerald-100 text-emerald-800",
  en_reparation: "bg-amber-100 text-amber-800",
  envente: "bg-sky-100 text-sky-800",
  vendu: "bg-zinc-200 text-zinc-700",
}

export default function VehiculesPage() {
  const supabase = createClient()
  const { toast } = useToast()

  const [companies, setCompanies] = useState<{ id: string; name: string | null }[]>([])
  const [clients, setClients] = useState<DatabaseClient[]>([])
  const [vehicles, setVehicles] = useState<DatabaseVehicle[]>([])
  const [selectedCompany, setSelectedCompany] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("")
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<VehicleForm>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let mounted = true

    async function loadData() {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession()
      if (sessionError || !session?.user?.id || !mounted) return

      const [companiesResult, clientsResult, vehiclesResult] = await Promise.all([
        supabase.from("companies").select("id, name"),
        supabase.from("clients").select("id, company_id, first_name, last_name, company_name, email"),
        supabase.from("vehicles").select("*"),
      ])

      if (companiesResult.error) {
        toast({ title: "Erreur", description: "Impossible de charger les compagnies", variant: "error" })
        console.error("Erreur companies:", companiesResult.error)
      }
      if (clientsResult.error) {
        toast({ title: "Erreur", description: "Impossible de charger les clients", variant: "error" })
        console.error("Erreur clients:", clientsResult.error)
      }
      if (vehiclesResult.error) {
        toast({ title: "Erreur", description: "Impossible de charger les véhicules", variant: "error" })
        console.error("Erreur vehicles:", vehiclesResult.error)
      }

      if (!mounted) return

      if (companiesResult.data) setCompanies(companiesResult.data)
      if (clientsResult.data) setClients(clientsResult.data)
      if (vehiclesResult.data) setVehicles(vehiclesResult.data)

      if (!selectedCompany && companiesResult.data?.length) {
        setSelectedCompany(companiesResult.data[0].id)
      }
    }

    loadData()
    return () => { mounted = false }
  }, [toast])

  const filteredVehicles = useMemo(() => {
    return vehicles.filter((v) => {
      if (selectedCompany && v.company_id !== selectedCompany) return false
      if (categoryFilter && v.category !== categoryFilter) return false
      return true
    })
  }, [vehicles, selectedCompany, categoryFilter])

  const availableClients = useMemo(
    () => (selectedCompany ? clients.filter((c) => c.company_id === selectedCompany) : clients),
    [clients, selectedCompany]
  )

  const clientLabel = (clientId: string) => {
    const client = clients.find((c) => c.id === clientId)
    if (!client) return "-"
    const fullName = [client.first_name, client.last_name].filter(Boolean).join(" ")
    return fullName || client.company_name || client.email || "-"
  }

  const updateField = <K extends keyof VehicleForm>(key: K, value: VehicleForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return

    const parse = vehicleSchema.safeParse(form)
    if (!parse.success) {
      toast({
        title: "Données invalides",
        description: parse.error.issues[0]?.message ?? "Vérifiez le formulaire",
        variant: "error",
      })
      return
    }

    const company_id = editingId ? vehicles.find((v) => v.id === editingId)?.company_id : selectedCompany
    if (!company_id) {
      toast({ title: "Compagnie requise", description: "Sélectionnez une compagnie avant d'ajouter un véhicule", variant: "error" })
      return
    }

    setSaving(true)
    const payload = {
      company_id,
      client_id: form.client_id,
      plate: form.plate.trim().toUpperCase(),
      brand: form.brand.trim(),
      model: form.model.trim(),
      color: form.color.trim() || null,
      year: parse.data.year,
      category: form.category.trim() || null,
      status: form.status,
      registration: form.registration.trim() || null,
    }

    const { error } = editingId
      ? await supabase.from("vehicles").update(payload).eq("id", editingId)
      : await supabase.from("vehicles").insert(payload)

    setSaving(false)

    if (error) {
      toast({ title: "Enregistrement impossible", description: error.message, variant: "error" })
      console.error("Erreur vehicles:", error)
      return
    }

    toast({ title: "Succès", description: editingId ? "Véhicule mis à jour" : "Véhicule ajouté", variant: "success" })
    setForm(EMPTY_FORM)
    setEditingId(null)
    setShowForm(false)

    const { data, error: reloadError } = await supabase.from("vehicles").select("*")
    if (reloadError) {
      toast({ title: "Erreur", description: "Impossible de rafraîchir la liste", variant: "error" })
      return
    }
    if (data) setVehicles(data)
  }

  const startEdit = (vehicle: DatabaseVehicle) => {
    setSelectedCompany(vehicle.company_id)
    setEditingId(vehicle.id)
    setForm({
      client_id: vehicle.client_id,
      plate: vehicle.plate ?? "",
      brand: vehicle.brand ?? "",
      model: vehicle.model ?? "",
      color: vehicle.color ?? "",
      year: vehicle.year != null ? String(vehicle.year) : "",
      category: vehicle.category ?? "",
      status: vehicle.status ?? "actif",
      registration: vehicle.registration ?? "",
    })
    setShowForm(true)
  }

  const cancelEdit = () => {
    setForm(EMPTY_FORM)
    setEditingId(null)
    setShowForm(false)
  }

  return (
    <AppShell
      title="Véhicules"
      breadcrumb={[{ label: "Accueil", href: "/" }, { label: "Véhicules" }]}
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Véhicules</h2>
            <p className="text-sm text-zinc-500">
              {filteredVehicles.length} véhicule{filteredVehicles.length > 1 ? "s" : ""}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" onClick={() => (editingId ? cancelEdit() : setShowForm(true))}>
              Nouveau véhicule
            </Button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="relative w-full sm:w-80">
            <Input
              id="v-search"
              placeholder="Immatriculation, marque, modèle…"
              className="pl-8"
            />
          </div>
          <div className="relative w-full sm:w-64">
            <Label htmlFor="v-category-filter">Filtrer par gabarit</Label>
            <select
              id="v-category-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="mt-1 block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
            >
              <option value="">Tous les gabarits</option>
              <option value="citadine">Citadine</option>
              <option value="berline">Berline</option>
              <option value="break">Break</option>
              <option value="suv">SUV / 4×4</option>
              <option value="monospace">Monospace</option>
              <option value="utilitaire">Utilitaire</option>
              <option value="moto">Moto</option>
            </select>
          </div>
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
              <CardTitle>{editingId ? "Modifier le véhicule" : "Ajouter un véhicule"}</CardTitle>
            </CardHeader>
            <form onSubmit={handleSave}>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="v-client">Client</Label>
                    <select
                      id="v-client"
                      value={form.client_id}
                      onChange={(e) => updateField("client_id", e.target.value)}
                      className="flex h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
                      required
                    >
                      <option value="">Sélectionner un client</option>
                      {availableClients.map((c) => (
                        <option key={c.id} value={c.id}>
                          {clientLabel(c.id)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="v-plate">Immatriculation</Label>
                    <Input
                      id="v-plate"
                      value={form.plate}
                      onChange={(e) => updateField("plate", e.target.value)}
                      placeholder="AA-123-AA"
                      required
                    />
                    <p className="text-xs text-zinc-500">Format : AA-123-AA ou 123 ABC 12.</p>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="v-brand">Marque</Label>
                    <Input
                      id="v-brand"
                      value={form.brand}
                      onChange={(e) => updateField("brand", e.target.value)}
                      placeholder="Toyota"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="v-model">Modèle</Label>
                    <Input
                      id="v-model"
                      value={form.model}
                      onChange={(e) => updateField("model", e.target.value)}
                      placeholder="Corolla"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="v-color">Couleur</Label>
                    <Input
                      id="v-color"
                      value={form.color}
                      onChange={(e) => updateField("color", e.target.value)}
                      placeholder="Blanc"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="v-year">Année</Label>
                    <Input
                      id="v-year"
                      type="number"
                      value={form.year}
                      onChange={(e) => updateField("year", e.target.value)}
                      placeholder="2020"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="v-category">Catégorie</Label>
                    <Input
                      id="v-category"
                      value={form.category}
                      onChange={(e) => updateField("category", e.target.value)}
                      placeholder="Berline"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="v-status">Statut</Label>
                    <select
                      id="v-status"
                      value={form.status}
                      onChange={(e) => updateField("status", e.target.value as VehicleStatus)}
                      className="flex h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
                    >
                      <option value="actif">Actif</option>
                      <option value="en_reparation">En réparation</option>
                      <option value="envente">En vente</option>
                      <option value="vendu">Vendu</option>
                    </select>
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="v-registration">Numéro d&apos;immatriculation (fichier)</Label>
                    <Input
                      id="v-registration"
                      value={form.registration}
                      onChange={(e) => updateField("registration", e.target.value)}
                      placeholder="CA-123456"
                    />
                  </div>
                </div>
              </CardContent>
              <CardFooter className="justify-end gap-2">
                <Button type="button" variant="outline" onClick={cancelEdit}>
                  Annuler
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Enregistrement…" : editingId ? "Enregistrer" : "Ajouter"}
                </Button>
              </CardFooter>
            </form>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Liste des véhicules</CardTitle>
          </CardHeader>
          <CardContent>
            {filteredVehicles.length === 0 ? (
              <p className="text-sm text-zinc-500">Aucun véhicule pour cette compagnie.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 text-left text-zinc-500">
                      <th className="py-3 pr-4 font-medium">Immatriculation</th>
                      <th className="py-3 pr-4 font-medium">Véhicule</th>
                      <th className="py-3 pr-4 font-medium">Couleur</th>
                      <th className="py-3 pr-4 font-medium">Année</th>
                      <th className="py-3 pr-4 font-medium">Client</th>
                      <th className="py-3 pr-4 font-medium">Statut</th>
                      <th className="py-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredVehicles.map((vehicle) => (
                      <tr key={vehicle.id} className="border-b border-zinc-100 last:border-0">
                        <td className="py-3 pr-4 font-medium text-zinc-900">{vehicle.plate || "-"}</td>
                        <td className="py-3 pr-4 text-zinc-500">
                          {[vehicle.brand, vehicle.model].filter(Boolean).join(" ") || "-"}
                          {vehicle.category && (
                            <span className="ml-2 text-xs text-zinc-400">{vehicle.category}</span>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-zinc-500">{vehicle.color || "-"}</td>
                        <td className="py-3 pr-4 text-zinc-500">{vehicle.year ?? "-"}</td>
                        <td className="py-3 pr-4 text-zinc-500">{clientLabel(vehicle.client_id)}</td>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                              STATUS_BADGE[vehicle.status ?? "actif"]
                            }`}
                          >
                            {vehicle.status ? STATUS_LABEL[vehicle.status] : "-"}
                          </span>
                        </td>
                        <td className="py-3">
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => startEdit(vehicle)}
                            >
                              Modifier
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