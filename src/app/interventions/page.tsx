"use client"

import { useEffect, useMemo, useState } from "react"
import { useToast } from "@/components/ui/toast"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardHeader, CardContent, CardTitle, CardFooter } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { AppShell } from "@/components/layout/app-shell"

type AppointmentStatus = "planifie" | "en_cours" | "termine" | "annule"
type AppointmentType = "entretien" | "nettoyage" | "inspection" | "autre"

interface DatabaseAppointment {
  id: string
  company_id: string
  client_id: string
  vehicle_id: string | null
  type: AppointmentType | null
  title: string
  description: string | null
  start_at: string
  end_at: string | null
  all_day: boolean | null
  status: AppointmentStatus | null
  color: string | null
  assigned_to: string | null
  location_text: string | null
  status_badge: string | null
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
  client_id: string
}

interface DatabaseCompany {
  id: string
  name: string | null
}

interface AppointmentForm {
  client_id: string
  vehicle_id: string
  type: AppointmentType
  title: string
  description: string
  start_at: string
  end_at: string
  status: AppointmentStatus
  assigned_to: string
}

const EMPTY_FORM: AppointmentForm = {
  client_id: "",
  vehicle_id: "",
  type: "nettoyage",
  title: "",
  description: "",
  start_at: "",
  end_at: "",
  status: "planifie",
  assigned_to: "",
}

const STATUS_LABEL: Record<AppointmentStatus, string> = {
  planifie: "Planifié",
  en_cours: "En cours",
  termine: "Terminé",
  annule: "Annulé",
}

const STATUS_BADGE: Record<AppointmentStatus, string> = {
  planifie: "bg-sky-100 text-sky-800",
  en_cours: "bg-amber-100 text-amber-800",
  termine: "bg-emerald-100 text-emerald-800",
  annule: "bg-zinc-200 text-zinc-700",
}

const TYPE_LABEL: Record<AppointmentType, string> = {
  entretien: "Entretien",
  nettoyage: "Nettoyage",
  inspection: "Inspection",
  autre: "Autre",
}

const INTERVENTION_STATUS_LABEL: Record<AppointmentStatus, string> = {
  planifie: "À planifier",
  en_cours: "En cours",
  termine: "Clôturée",
  annule: "Annulée",
}

export default function InterventionsPage() {
  const supabase = createClient()
  const { toast } = useToast()

  const [appointments, setAppointments] = useState<DatabaseAppointment[]>([])
  const [clients, setClients] = useState<DatabaseClient[]>([])
  const [users, setUsers] = useState<DatabaseUser[]>([])
  const [vehicles, setVehicles] = useState<DatabaseVehicle[]>([])
  const [companies, setCompanies] = useState<DatabaseCompany[]>([])
  const [selectedCompany, setSelectedCompany] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [searchQuery, setSearchQuery] = useState("")
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<AppointmentForm>(EMPTY_FORM)

  useEffect(() => {
    let mounted = true

    async function loadData() {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession()
      if (sessionError || !session?.user?.id || !mounted) return

      const [companiesResult, clientsResult, usersResult, vehiclesResult, appointmentsResult] =
        await Promise.all([
          supabase.from("companies").select("id, name"),
          supabase.from("clients").select("id, first_name, last_name, company_name, email"),
          supabase.from("users").select("id, full_name, email"),
          supabase.from("vehicles").select("id, plate, client_id"),
          supabase.from("appointments").select("*"),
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
      if (appointmentsResult.error) {
        toast({ title: "Erreur", description: "Impossible de charger les interventions", variant: "error" })
        console.error("Erreur appointments:", appointmentsResult.error)
      }

      if (!mounted) return

      if (companiesResult.data) setCompanies(companiesResult.data)
      if (clientsResult.data) setClients(clientsResult.data)
      if (usersResult.data) setUsers(usersResult.data)
      if (vehiclesResult.data) setVehicles(vehiclesResult.data)
      if (appointmentsResult.data) setAppointments(appointmentsResult.data)

      if (companiesResult.data?.length) {
        setSelectedCompany(companiesResult.data[0].id)
      }
    }

    loadData()
    return () => { mounted = false }
  }, [toast])

  const filteredAppointments = useMemo(
    () =>
      appointments.filter((a) => {
        if (selectedCompany && a.company_id !== selectedCompany) return false
        if (statusFilter && a.status !== statusFilter) return false
        if (searchQuery) {
          const q = searchQuery.toLowerCase()
          const haystack = `${a.title ?? ""} ${a.description ?? ""} ${a.id}`.toLowerCase()
          if (!haystack.includes(q)) return false
        }
        return true
      }),
    [appointments, selectedCompany, statusFilter, searchQuery]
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

  const updateField = <K extends keyof AppointmentForm>(key: K, value: AppointmentForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return

    if (!form.client_id) {
      toast({ title: "Client requis", description: "Sélectionnez un client", variant: "error" })
      return
    }
    if (!form.title.trim()) {
      toast({ title: "Titre requis", description: "Le titre de l'intervention est obligatoire", variant: "error" })
      return
    }
    if (!form.start_at) {
      toast({ title: "Date requise", description: "La date de début est obligatoire", variant: "error" })
      return
    }

    const start_at = new Date(form.start_at)
    if (Number.isNaN(start_at.getTime())) {
      toast({ title: "Date invalide", description: "La date de début n'est pas valide", variant: "error" })
      return
    }

    setSaving(true)
    const { error } = await supabase.from("appointments").insert({
      company_id: selectedCompany,
      client_id: form.client_id,
      vehicle_id: form.vehicle_id || null,
      type: form.type,
      title: form.title.trim(),
      description: form.description.trim() || null,
      start_at: start_at.toISOString(),
      end_at: form.end_at ? new Date(form.end_at).toISOString() : null,
      status: form.status,
      assigned_to: form.assigned_to || null,
    })
    setSaving(false)

    if (error) {
      toast({ title: "Enregistrement impossible", description: error.message, variant: "error" })
      console.error("Erreur insert appointment:", error)
      return
    }

    toast({ title: "Succès", description: "Intervention planifiée", variant: "success" })
    setForm(EMPTY_FORM)
    setShowForm(false)

    const { data, error: reloadError } = await supabase.from("appointments").select("*")
    if (reloadError) return
    if (data) setAppointments(data)
  }

  const advanceStatus = async (appointment: DatabaseAppointment) => {
    const current: AppointmentStatus = appointment.status ?? "planifie"
    const nextStatus: AppointmentStatus =
      current === "planifie"
        ? "en_cours"
        : current === "en_cours"
          ? "termine"
          : current === "termine"
            ? "planifie"
            : current

    const { error } = await supabase
      .from("appointments")
      .update({ status: nextStatus })
      .eq("id", appointment.id)

    if (error) {
      toast({ title: "Mise à jour impossible", description: error.message, variant: "error" })
      return
    }

    setAppointments((prev) =>
      prev.map((a) => (a.id === appointment.id ? { ...a, status: nextStatus } : a))
    )
    toast({
      title: "Statut mis à jour",
      description: `${INTERVENTION_STATUS_LABEL[nextStatus]} — ${appointment.title}`,
      variant: "success",
    })
  }

  const openCount = filteredAppointments.filter(
    (a) => a.status === "planifie" || a.status === "en_cours"
  ).length

  return (
    <AppShell
      title="Interventions"
      breadcrumb={[{ label: "Accueil", href: "/" }, { label: "Interventions" }]}
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Interventions</h2>
            <p className="text-sm text-zinc-500">
              {filteredAppointments.length} intervention
              {filteredAppointments.length > 1 ? "s" : ""}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowForm((v) => !v)}>
              Nouvelle
            </Button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="relative w-full sm:w-72">
            <Input
              id="i-search"
              placeholder="Référence…"
              className="pl-8"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="relative w-full sm:w-64">
            <Label htmlFor="i-status-filter">Filtrer par statut</Label>
            <select
              id="i-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="mt-1 block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
            >
              <option value="">Tous les statuts</option>
              <option value="planifie">Planifié</option>
              <option value="en_cours">En cours</option>
              <option value="termine">Terminé</option>
              <option value="annule">Annulé</option>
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
              <CardTitle>Nouvelle intervention</CardTitle>
            </CardHeader>
            <form onSubmit={handleSave}>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="i-client">Client</Label>
                    <select
                      id="i-client"
                      value={form.client_id}
                      onChange={(e) => {
                        updateField("client_id", e.target.value)
                        updateField("vehicle_id", "")
                      }}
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
                    <Label htmlFor="i-vehicle">Véhicule</Label>
                    <select
                      id="i-vehicle"
                      value={form.vehicle_id}
                      onChange={(e) => updateField("vehicle_id", e.target.value)}
                      className="flex h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
                    >
                      <option value="">Aucun</option>
                      {vehicles
                        .filter((v) => !form.client_id || v.client_id === form.client_id)
                        .map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.plate || v.id.substring(0, 8)}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="i-type">Type</Label>
                    <select
                      id="i-type"
                      value={form.type}
                      onChange={(e) => updateField("type", e.target.value as AppointmentType)}
                      className="flex h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
                    >
                      <option value="entretien">Entretien</option>
                      <option value="nettoyage">Nettoyage</option>
                      <option value="inspection">Inspection</option>
                      <option value="autre">Autre</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="i-assigned">Technicien</Label>
                    <select
                      id="i-assigned"
                      value={form.assigned_to}
                      onChange={(e) => updateField("assigned_to", e.target.value)}
                      className="flex h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
                    >
                      <option value="">Non assigné</option>
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.full_name || u.email || u.id.substring(0, 8)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="i-title">Titre</Label>
                    <Input
                      id="i-title"
                      value={form.title}
                      onChange={(e) => updateField("title", e.target.value)}
                      placeholder="Remplacement pare-brise"
                      required
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="i-desc">Description</Label>
                    <Input
                      id="i-desc"
                      value={form.description}
                      onChange={(e) => updateField("description", e.target.value)}
                      placeholder="Description facultative"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="i-start">Début</Label>
                    <Input
                      id="i-start"
                      type="datetime-local"
                      value={form.start_at}
                      onChange={(e) => updateField("start_at", e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="i-end">Fin</Label>
                    <Input
                      id="i-end"
                      type="datetime-local"
                      value={form.end_at}
                      onChange={(e) => updateField("end_at", e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="i-status">Statut initial</Label>
                    <select
                      id="i-status"
                      value={form.status}
                      onChange={(e) => updateField("status", e.target.value as AppointmentStatus)}
                      className="flex h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
                    >
                      <option value="planifie">Planifié</option>
                      <option value="en_cours">En cours</option>
                      <option value="termine">Terminé</option>
                      <option value="annule">Annulé</option>
                    </select>
                  </div>
                </div>
              </CardContent>
              <CardFooter className="justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  Annuler
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Enregistrement…" : "Planifier l'intervention"}
                </Button>
              </CardFooter>
            </form>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Liste des interventions</CardTitle>
          </CardHeader>
          <CardContent>
            {filteredAppointments.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-sm text-zinc-500">Aucune intervention</p>
            <p className="text-sm text-zinc-400">
              Planifiez votre première prestation : le rendez-vous se crée automatiquement
              dans votre agenda.
            </p>
            <Button type="button" onClick={() => setShowForm(true)} className="mt-4">
              Nouvelle intervention
            </Button>
          </div>
        ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 text-left text-zinc-500">
                      <th className="py-3 pr-4 font-medium">Date</th>
                      <th className="py-3 pr-4 font-medium">Titre</th>
                      <th className="py-3 pr-4 font-medium">Client</th>
                      <th className="py-3 pr-4 font-medium">Véhicule</th>
                      <th className="py-3 pr-4 font-medium">Type</th>
                      <th className="py-3 pr-4 font-medium">Technicien</th>
                      <th className="py-3 pr-4 font-medium">Statut</th>
                      <th className="py-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...filteredAppointments]
                      .sort((a, b) => a.start_at.localeCompare(b.start_at))
                      .map((appointment) => (
                        <tr
                          key={appointment.id}
                          className="border-b border-zinc-100 last:border-0"
                        >
                          <td className="py-3 pr-4 text-zinc-500">
                            {new Date(appointment.start_at).toLocaleString("fr-FR", {
                              day: "2-digit",
                              month: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>
                          <td className="py-3 pr-4 font-medium text-zinc-900">
                            {appointment.title}
                          </td>
                          <td className="py-3 pr-4 text-zinc-500">
                            {clientLabel(appointment.client_id)}
                          </td>
                          <td className="py-3 pr-4 text-zinc-500">
                            {vehicleLabel(appointment.vehicle_id)}
                          </td>
                          <td className="py-3 pr-4 text-zinc-500">
                            {appointment.type ? TYPE_LABEL[appointment.type] : "-"}
                          </td>
                          <td className="py-3 pr-4 text-zinc-500">
                            {technicianLabel(appointment.assigned_to)}
                          </td>
                          <td className="py-3 pr-4">
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                                STATUS_BADGE[appointment.status ?? "planifie"]
                              }`}
                            >
                              {appointment.status ? STATUS_LABEL[appointment.status] : "-"}
                            </span>
                          </td>
                          <td className="py-3">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => advanceStatus(appointment)}
                              disabled={appointment.status === "annule"}
                            >
                              {appointment.status === "planifie"
                                ? "Démarrer"
                                : appointment.status === "en_cours"
                                  ? "Clôturer"
                                  : appointment.status === "termine"
                                    ? "Rouvrir"
                                    : "Annulée"}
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
          Les photos avant/après et la signature électronique à la clôture sont en cours
          d&apos;implémentation ; le schéma ne dispose pas encore de table d&apos;interventions
          dédiée (les rendez-vous de la table appointments servent de support).
        </p>
      </div>
    </AppShell>
  )
}