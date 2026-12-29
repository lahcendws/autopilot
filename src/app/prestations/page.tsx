"use client"

import { useCallback, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select } from "@/components/ui/select"
import { useToast } from "@/components/ui/toast"
import { createClient } from "@/lib/supabase/client"
import { AppShell } from "@/components/layout/app-shell"

const VEHICLE_TYPES: { value: string; label: string }[] = [
  { value: "moto", label: "Moto" },
  { value: "citadine", label: "Citadine" },
  { value: "berline", label: "Berline" },
  { value: "break", label: "Break" },
  { value: "suv_4x4", label: "SUV / 4×4" },
  { value: "monospace", label: "Monospace" },
  { value: "utilitaire", label: "Utilitaire" },
]

const CATEGORIES: { value: string; label: string }[] = [
  { value: "complet", label: "Complet" },
  { value: "exterieur", label: "Extérieur" },
  { value: "interieur", label: "Intérieur" },
  { value: "renovation", label: "Rénovation" },
  { value: "protection", label: "Protection" },
  { value: "option", label: "Option" },
  { value: "abonnement", label: "Abonnement" },
]

const CATEGORY_LABELS: Record<string, string> = {
  complet: "COMPLET",
  exterieur: "EXTÉRIEUR",
  interieur: "INTÉRIEUR",
  renovation: "RÉNOVATION",
  protection: "PROTECTION",
  option: "OPTION",
  abonnement: "ABONNEMENT",
}

interface DatabaseService {
  id: string
  company_id: string
  name: string
  description: string | null
  category: string | null
  base_price_ht: number | string | null
  vat_rate: number | string | null
  cost_estimate: number | string | null
  duration_minutes: number | null
  online_booking: boolean | null
  active: boolean | null
  position: number | null
  archived_at: string | null
  created_at: string
}

interface ServiceVehicleTier {
  id: string
  company_id: string
  service_id: string
  vehicle_type: string
  price_ht: number | string | null
  active: boolean | null
}

interface Company {
  id: string
  name: string | null
}

export default function PrestationsPage() {
  const supabase = createClient()
  const { toast } = useToast()

  const [services, setServices] = useState<DatabaseService[]>([])
  const [tiers, setTiers] = useState<ServiceVehicleTier[]>([])
  const [companies, setCompanies] = useState<Company[]>([])
  const [selectedCompany, setSelectedCompany] = useState("")
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({
    name: "",
    description: "",
    category: "exterieur",
    base_price_ht: "",
    cost_estimate: "",
    vat_rate: "20",
    duration_minutes: "60",
    online_booking: true,
    tiers: Object.fromEntries(VEHICLE_TYPES.map((vt) => [vt.value, ""])),
  })

  const loadServices = useCallback(async (companyId: string) => {
    const { data, error } = await supabase
      .from("services")
      .select("*, service_vehicle_price_tiers(*)")
      .order("position", { ascending: true })
      .order("name", { ascending: true })

    if (error) {
      toast({ title: "Erreur", description: "Impossible de charger les prestations", variant: "error" })
      console.error("Erreur services:", error)
      return
    }
    setServices(data ?? [])
  }, [])

  const loadTiers = useCallback(async (companyId: string) => {
    const { data, error } = await supabase
      .from("service_vehicle_price_tiers")
      .select("*")
      .eq("company_id", companyId)

    if (error) {
      console.error("Erreur tiers:", error)
      return
    }
    setTiers(data ?? [])
  }, [])

  useEffect(() => {
    let mounted = true

    async function loadData() {
      setLoading(true)

      const { data: companiesData } = await supabase.from("companies").select("id, name")
      if (companiesData) setCompanies(companiesData)

      if (companiesData?.length && !selectedCompany) {
        const firstId = companiesData[0].id
        setSelectedCompany(firstId)
        if (mounted) {
          await loadServices(firstId)
          await loadTiers(firstId)
          setLoading(false)
        }
        return
      }

      if (mounted) {
        setLoading(false)
      }
    }

    loadData()
    return () => { mounted = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!selectedCompany) {
      setServices([])
      setTiers([])
      return
    }
    let mounted = true
    loadServices(selectedCompany)
    loadTiers(selectedCompany)
    return () => { mounted = false }
  }, [selectedCompany, loadServices, loadTiers])

  const tiersForService = (serviceId: string) =>
    tiers.filter((t) => t.service_id === serviceId)

  const updateField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const updateTier = (vehicleType: string, value: string) =>
    setForm((prev) => ({
      ...prev,
      tiers: { ...prev.tiers, [vehicleType]: value },
    }))

  const resetForm = () => {
    setForm({
      name: "",
      description: "",
      category: "exterieur",
      base_price_ht: "",
      cost_estimate: "",
      vat_rate: "20",
      duration_minutes: "60",
      online_booking: true,
      tiers: Object.fromEntries(VEHICLE_TYPES.map((vt) => [vt.value, ""])),
    })
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return

    const company_id = selectedCompany
    if (!company_id) {
      toast({ title: "Compagnie requise", description: "Sélectionnez une compagnie", variant: "error" })
      return
    }

    const basePrice = Number(form.base_price_ht)
    const costEstimate = Number(form.cost_estimate) || 0
    const vatRate = Number(form.vat_rate)
    const duration = Number(form.duration_minutes)

    if (!form.name.trim()) {
      toast({ title: "Champ requis", description: "Le nom de la prestation est obligatoire", variant: "error" })
      return
    }
    if (!Number.isFinite(basePrice) || basePrice < 0) {
      toast({ title: "Prix invalide", description: "Le prix HT doit être un nombre positif", variant: "error" })
      return
    }
    if (costEstimate < 0) {
      toast({ title: "Coût invalide", description: "Le coût de revient doit être positif", variant: "error" })
      return
    }
    if (!Number.isFinite(vatRate) || vatRate < 0 || vatRate > 100) {
      toast({ title: "TVA invalide", description: "Le taux de TVA doit être compris entre 0 et 100", variant: "error" })
      return
    }
    if (!Number.isFinite(duration) || duration < 5 || duration > 1440) {
      toast({ title: "Durée invalide", description: "La durée doit être comprise entre 5 et 1440 minutes", variant: "error" })
      return
    }

    setSaving(true)

    const { error: serviceError, data: newService } = await supabase
      .from("services")
      .insert({
        company_id,
        name: form.name.trim(),
        description: form.description.trim() || null,
        category: form.category,
        base_price_ht: basePrice,
        cost_estimate: costEstimate,
        vat_rate: vatRate,
        duration_minutes: duration,
        online_booking: form.online_booking,
        active: true,
        position: services.length,
      })
      .select()
      .single()

    if (serviceError || !newService) {
      setSaving(false)
      toast({ title: "Enregistrement impossible", description: serviceError?.message || "Inconnu", variant: "error" })
      console.error("Erreur insert service:", serviceError)
      return
    }

    const tierRows = VEHICLE_TYPES.map((vt) => {
      const price = Number(form.tiers[vt.value])
      if (!Number.isFinite(price) || price < 0) return null
      return {
        company_id,
        service_id: newService.id,
        vehicle_type: vt.value,
        price_ht: price,
        active: true,
      }
    }).filter((r): r is { company_id: string; service_id: string; vehicle_type: string; price_ht: number; active: boolean } => r != null)

    if (tierRows.length) {
      const { error: tierError } = await supabase.from("service_vehicle_price_tiers").insert(tierRows)
      if (tierError) {
        setSaving(false)
        toast({ title: "Tiers de prix", description: tierError.message, variant: "error" })
        console.error("Erreur insert tiers:", tierError)
        return
      }
    }

    setSaving(false)
    toast({ title: "Succès", description: "Prestation ajoutée au catalogue", variant: "success" })
    resetForm()
    setShowForm(false)
    await loadServices(selectedCompany!)
    await loadTiers(selectedCompany!)
  }

  const toggleActive = async (service: DatabaseService) => {
    const { error } = await supabase
      .from("services")
      .update({ active: !service.active })
      .eq("id", service.id)
    if (error) {
      toast({ title: "Mise à jour impossible", description: error.message, variant: "error" })
      return
    }
    setServices((prev) => prev.map((s) => (s.id === service.id ? { ...s, active: !s.active } : s)))
  }

  const handleDuplicate = async (service: DatabaseService) => {
    const { error } = await supabase
      .from("services")
      .insert({
        company_id: service.company_id,
        name: `${service.name} (copie)`,
        description: service.description,
        category: service.category,
        base_price_ht: service.base_price_ht,
        cost_estimate: service.cost_estimate,
        vat_rate: service.vat_rate,
        duration_minutes: service.duration_minutes,
        online_booking: service.online_booking,
        active: true,
        position: services.length,
      })
    if (error) {
      toast({ title: "Duplication impossible", description: error.message, variant: "error" })
      return
    }
    toast({ title: "Succès", description: "Prestation dupliquée", variant: "success" })
    await loadServices(selectedCompany!)
    await loadTiers(selectedCompany!)
  }

  const startEdit = (service: DatabaseService) => {
    const serviceTiers = tiersForService(service.id)
    setForm({
      name: service.name,
      description: service.description ?? "",
      category: service.category ?? "exterieur",
      base_price_ht: service.base_price_ht != null ? String(service.base_price_ht) : "",
      cost_estimate: service.cost_estimate != null ? String(service.cost_estimate) : "",
      vat_rate: service.vat_rate != null ? String(service.vat_rate) : "20",
      duration_minutes: service.duration_minutes != null ? String(service.duration_minutes) : "60",
      online_booking: service.online_booking ?? true,
      tiers: Object.fromEntries(
        VEHICLE_TYPES.map((vt) => [
          vt.value,
          serviceTiers.find((t) => t.vehicle_type === vt.value)?.price_ht != null
            ? String(serviceTiers.find((t) => t.vehicle_type === vt.value)!.price_ht)
            : "",
        ])
      ),
    })
    setEditingId(service.id)
    setShowForm(true)
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving || !editingId) return

    const company_id = selectedCompany
    if (!company_id) return

    const basePrice = Number(form.base_price_ht)
    const costEstimate = Number(form.cost_estimate) || 0
    const vatRate = Number(form.vat_rate)
    const duration = Number(form.duration_minutes)

    if (!form.name.trim()) {
      toast({ title: "Champ requis", description: "Le nom de la prestation est obligatoire", variant: "error" })
      return
    }
    if (!Number.isFinite(basePrice) || basePrice < 0) {
      toast({ title: "Prix invalide", description: "Le prix HT doit être un nombre positif", variant: "error" })
      return
    }

    setSaving(true)

    const { error } = await supabase
      .from("services")
      .update({
        name: form.name.trim(),
        description: form.description.trim() || null,
        category: form.category,
        base_price_ht: basePrice,
        cost_estimate: costEstimate,
        vat_rate: vatRate,
        duration_minutes: duration,
        online_booking: form.online_booking,
      })
      .eq("id", editingId)

    if (error) {
      setSaving(false)
      toast({ title: "Mise à jour impossible", description: error.message, variant: "error" })
      return
    }

    const tierRows = VEHICLE_TYPES.map((vt) => {
      const price = Number(form.tiers[vt.value])
      if (!Number.isFinite(price) || price < 0) return null
      return {
        company_id,
        service_id: editingId,
        vehicle_type: vt.value,
        price_ht: price,
        active: true,
      }
    }).filter((r): r is { company_id: string; service_id: string; vehicle_type: string; price_ht: number; active: boolean } => r != null)

    if (tierRows.length) {
      const { error: tierError } = await supabase
        .from("service_vehicle_price_tiers")
        .upsert(tierRows, { onConflict: "service_id, vehicle_type" })
      if (tierError) {
        setSaving(false)
        toast({ title: "Tiers de prix", description: tierError.message, variant: "error" })
        return
      }
    }

    setSaving(false)
    setEditingId(null)
    toast({ title: "Succès", description: "Prestation modifiée", variant: "success" })
    resetForm()
    setShowForm(false)
    await loadServices(selectedCompany!)
    await loadTiers(selectedCompany!)
  }

  const marginEuro = (service: DatabaseService) => {
    const base = Number(service.base_price_ht || 0)
    const cost = Number(service.cost_estimate || 0)
    return base - cost
  }

  const marginPercent = (service: DatabaseService) => {
    const base = Number(service.base_price_ht || 0)
    const cost = Number(service.cost_estimate || 0)
    if (base <= 0) return 0
    return ((base - cost) / base) * 100
  }

  const categoryColor = (category: string | null) => {
    switch (category) {
      case "exterieur": return "bg-orange-100 text-orange-800"
      case "interieur": return "bg-blue-100 text-blue-800"
      case "complet": return "bg-green-100 text-green-800"
      case "renovation": return "bg-purple-100 text-purple-800"
      case "protection": return "bg-indigo-100 text-indigo-800"
      case "option": return "bg-zinc-100 text-zinc-800"
      case "abonnement": return "bg-rose-100 text-rose-800"
      default: return "bg-zinc-100 text-zinc-500"
    }
  }

  return (
    <AppShell
      title="Prestations"
      breadcrumb={[{ label: "Accueil", href: "/" }, { label: "Prestations" }]}
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Catalogue des prestations</h2>
            <p className="text-sm text-zinc-500">
              {services.length} prestation{services.length > 1 ? "s" : ""} dans ce catalogue.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={() => setShowForm((v) => !v)} disabled={editingId !== null}>
              {showForm ? "Fermer le formulaire" : "Nouvelle prestation"}
            </Button>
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
            <option value="">Sélectionner une compagnie</option>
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
              <CardTitle>{editingId ? "Modifier la prestation" : "Nouvelle prestation"}</CardTitle>
            </CardHeader>
            <form onSubmit={editingId ? handleUpdate : handleSave}>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="s-name">Nom</Label>
                    <Input
                      id="s-name"
                      value={form.name}
                      onChange={(e) => updateField("name", e.target.value)}
                      placeholder="Lavage complète extérieur"
                      required
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="s-desc">Description</Label>
                    <Input
                      id="s-desc"
                      value={form.description}
                      onChange={(e) => updateField("description", e.target.value)}
                      placeholder="Description facultative"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="s-category">Catégorie</Label>
                    <select
                      id="s-category"
                      value={form.category}
                      onChange={(e) => updateField("category", e.target.value)}
                      className="flex h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="s-price">Prix HT de base (€)</Label>
                    <Input
                      id="s-price"
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.base_price_ht}
                      onChange={(e) => updateField("base_price_ht", e.target.value)}
                      placeholder="89.00"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="s-cost">Coût de revient (€)</Label>
                    <Input
                      id="s-cost"
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.cost_estimate}
                      onChange={(e) => updateField("cost_estimate", e.target.value)}
                      placeholder="30.00"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="s-vat">TVA (%)</Label>
                    <Input
                      id="s-vat"
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={form.vat_rate}
                      onChange={(e) => updateField("vat_rate", e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="s-duration">Durée (minutes)</Label>
                    <Input
                      id="s-duration"
                      type="number"
                      min="5"
                      max="1440"
                      value={form.duration_minutes}
                      onChange={(e) => updateField("duration_minutes", e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="s-booking">Réservation en ligne</Label>
                    <input
                      id="s-booking"
                      type="checkbox"
                      checked={form.online_booking}
                      onChange={(e) => updateField("online_booking", e.target.checked)}
                      className="mt-2"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="font-semibold text-zinc-700">Prix par type de véhicule (HT)</Label>
                  <div className="grid gap-2 sm:grid-cols-4">
                    {VEHICLE_TYPES.map((vt) => (
                      <div key={vt.value} className="space-y-1">
                        <Label htmlFor={`s-tier-${vt.value}`} className="text-xs font-medium text-zinc-600">
                          {vt.label}
                        </Label>
                        <Input
                          id={`s-tier-${vt.value}`}
                          type="number"
                          min="0"
                          step="0.01"
                          value={form.tiers[vt.value]}
                          onChange={(e) => updateTier(vt.value, e.target.value)}
                          placeholder="0.00"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
              <CardFooter className="justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  Annuler
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Enregistrement…" : editingId ? "Enregistrer" : "Ajouter au catalogue"}
                </Button>
              </CardFooter>
            </form>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Prestations disponibles</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-zinc-500">Chargement…</p>
            ) : services.length === 0 ? (
              <p className="text-sm text-zinc-500">
                Aucune prestation dans ce catalogue.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 text-left text-zinc-500">
                      <th className="py-3 pr-4 font-medium">Nom</th>
                      <th className="py-3 pr-4 font-medium">Catégorie</th>
                      <th className="py-3 pr-4 font-medium">Coût</th>
                      <th className="py-3 pr-4 font-medium">Marge €</th>
                      <th className="py-3 pr-4 font-medium">Marge %</th>
                      <th className="py-3 pr-4 font-medium">Prix HT</th>
                      <th className="py-3 pr-4 font-medium">Durée</th>
                      <th className="py-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {services.map((service) => (
                      <tr key={service.id} className="border-b border-zinc-100 last:border-0">
                        <td className="py-3 pr-4">
                          <div className="font-medium text-zinc-900">{service.name}</div>
                          <span className={`inline-block mt-1 px-2 py-0.5 rounded text-xs font-semibold ${categoryColor(service.category)}`}>
                            {CATEGORY_LABELS[service.category ?? ""] || (service.category ?? "-")}
                          </span>
                          {service.description && (
                            <div className="text-xs text-zinc-500 mt-1">{service.description}</div>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-zinc-500">
                          {service.cost_estimate != null ? `${Number(service.cost_estimate).toFixed(2)} €` : "-"}
                        </td>
                        <td className="py-3 pr-4 text-zinc-500 font-medium">{marginEuro(service).toFixed(2)} €</td>
                        <td className="py-3 pr-4 text-zinc-500 font-medium">{marginPercent(service).toFixed(0)} %</td>
                        <td className="py-3 pr-4 text-zinc-500">
                          {service.base_price_ht != null ? `${Number(service.base_price_ht).toFixed(2)} €` : "-"}
                        </td>
                        <td className="py-3 pr-4 text-zinc-500">
                          {service.duration_minutes != null ? `${service.duration_minutes} min` : "-"}
                        </td>
                        <td className="py-3">
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => toggleActive(service)}
                            >
                              {service.active ? "Désactiver" : "Réactiver"}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => handleDuplicate(service)}
                            >
                              Dupliquer
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => startEdit(service)}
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

        <Card>
          <CardHeader>
            <CardTitle>Prix par type de véhicule</CardTitle>
          </CardHeader>
          <CardContent>
            {services.length === 0 ? (
              <p className="text-sm text-zinc-500">Aucune prestation configurée.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 text-left text-zinc-500">
                      <th className="py-3 pr-4 font-medium">Prestation</th>
                      {VEHICLE_TYPES.map((vt) => (
                        <th key={vt.value} className="py-3 pr-4 font-medium text-right">
                          {vt.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {services.map((service) => (
                      <tr key={service.id} className="border-b border-zinc-100 last:border-0">
                        <td className="py-3 pr-4 font-medium text-zinc-900">{service.name}</td>
                        {VEHICLE_TYPES.map((vt) => {
                          const tier = tiers.find((t) => t.service_id === service.id && t.vehicle_type === vt.value)
                          return (
                            <td key={vt.value} className="py-3 pr-4 text-right text-zinc-500">
                              {tier?.price_ht != null ? `${Number(tier.price_ht).toFixed(2)} €` : "-"}
                            </td>
                          )
                        })}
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
