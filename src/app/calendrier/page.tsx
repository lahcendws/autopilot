"use client"

import { useEffect, useMemo, useState } from "react"
import { useToast } from "@/components/ui/toast"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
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
  role: string | null
  company_id: string | null
}

interface AppointmentForm {
  client_id: string
  vehicle_id: string
  type: AppointmentType
  title: string
  description: string
  location_text: string
  start_date: string
  start_time: string
  end_date: string
  end_time: string
  status: AppointmentStatus
  assigned_to: string
}

const EMPTY_FORM: AppointmentForm = {
  client_id: "",
  vehicle_id: "",
  type: "nettoyage",
  title: "",
  description: "",
  location_text: "",
  start_date: "",
  start_time: "",
  end_date: "",
  end_time: "",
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

const WEEKDAYS = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."]

export default function CalendrierPage() {
  const supabase = createClient()
  const { toast } = useToast()

  const [appointments, setAppointments] = useState<DatabaseAppointment[]>([])
  const [clients, setClients] = useState<DatabaseClient[]>([])
  const [users, setUsers] = useState<DatabaseUser[]>([])
  const [vehicles, setVehicles] = useState<{ id: string; plate: string | null; client_id: string }[]>([])
  const [selectedCompany, setSelectedCompany] = useState("")
  const [companies, setCompanies] = useState<{ id: string; name: string | null }[]>([])
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [dataLoaded, setDataLoaded] = useState(false)
  const [dataError, setDataError] = useState<string | null>(null)
  const [userRole, setUserRole] = useState<string | null>(null)
  const [form, setForm] = useState<AppointmentForm>(EMPTY_FORM)
  const [viewDate, setViewDate] = useState(() => {
    const now = new Date()
    now.setDate(1)
    now.setHours(12, 0, 0, 0)
    return now
  })

  useEffect(() => {
    let mounted = true

    async function loadData() {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession()
      if (sessionError || !session?.user?.id || !mounted) return

      const [companiesResult, usersResult] = await Promise.all([
        supabase.from("companies").select("id, name"),
        supabase.from("users").select("id, full_name, email, role, company_id"),
      ])

      if (companiesResult.error) {
        toast({ title: "Erreur", description: "Impossible de charger les compagnies", variant: "error" })
        console.error("Erreur companies:", companiesResult.error)
      }
      if (usersResult.error) {
        toast({ title: "Erreur", description: "Impossible de charger les techniciens", variant: "error" })
        console.error("Erreur users:", usersResult.error)
      }

      if (!mounted) return

      if (companiesResult.data) setCompanies(companiesResult.data)
      if (usersResult.data) {
        setUsers(usersResult.data)
        const sessionEmail = session?.user?.email
        const user = usersResult.data.find((u) => u.email?.toLowerCase() === sessionEmail?.toLowerCase())
        if (user) {
          setUserRole(user.role)
          const userCompanyId = user.company_id
          if (user.role === 'owner') {
            if (companiesResult.data?.length) {
              setSelectedCompany(companiesResult.data[0].id)
              setDataLoaded(true)
            }
          } else if (userCompanyId) {
            setSelectedCompany(userCompanyId)
            setDataLoaded(true)
          } else {
            setDataError("Aucune compagnie assignée à votre compte")
            toast({ title: "Erreur", description: "Votre compte n'est associé à aucune compagnie", variant: "error" })
          }
        } else if (sessionEmail) {
          setDataError("Utilisateur non trouvé dans public.users - sélection manuelle requise")
          toast({ title: "Attention", description: "Compte non trouvé dans public.users - sélectionnez une compagnie manuellement" })
          console.error("User not found in public.users. Session email:", sessionEmail, "DB emails:", usersResult.data?.map(u => u.email))
          if (companiesResult.data?.length && !selectedCompany) {
            setSelectedCompany(companiesResult.data[0].id)
            setDataLoaded(true)
          }
        }
      } else {
        setDataError("Impossible de charger les utilisateurs")
        toast({ title: "Erreur", description: "Impossible de charger les informations utilisateur", variant: "error" })
        console.error("usersResult.data is undefined", usersResult)
      }

      const [clientsResult, vehiclesResult, appointmentsResult] = await Promise.all([
        supabase.from("clients").select("id, first_name, last_name, company_name, email"),
        supabase.from("vehicles").select("id, plate, client_id"),
        supabase.from("appointments").select("*"),
      ])

      if (clientsResult.error) {
        toast({ title: "Erreur", description: "Impossible de charger les clients", variant: "error" })
        console.error("Erreur clients:", clientsResult.error)
      }
      if (vehiclesResult.error) {
        toast({ title: "Erreur", description: "Impossible de charger les véhicules", variant: "error" })
        console.error("Erreur vehicles:", vehiclesResult.error)
      }
      if (appointmentsResult.error) {
        toast({ title: "Erreur", description: "Impossible de charger le planning", variant: "error" })
        console.error("Erreur appointments:", appointmentsResult.error)
      }

      if (mounted) {
        if (clientsResult.data) setClients(clientsResult.data)
        if (vehiclesResult.data) setVehicles(vehiclesResult.data)
        if (appointmentsResult.data) setAppointments(appointmentsResult.data)

        if (companiesResult.data?.length) {
          if (userRole !== 'owner' && selectedCompany) {
            // Keep the auto-selected company for non-owners
          } else if (!selectedCompany) {
            setSelectedCompany(companiesResult.data[0].id)
          }
        } else if (companiesResult.data?.length === 0 && !companiesResult.error) {
          setDataError("Aucune compagnie trouvée dans la base de données")
          toast({ title: "Erreur", description: "Aucune compagnie configurée - exécutez supabase db reset", variant: "error" })
          setDataLoaded(true)
        }
        if (selectedCompany) {
          setDataLoaded(true)
        }
      }
    }

    loadData()
    return () => { mounted = false }
  }, [toast])

  const filteredAppointments = useMemo(
    () => appointments.filter((a) => !selectedCompany || a.company_id === selectedCompany),
    [appointments, selectedCompany]
  )

  const clientsForCompany = useMemo(() => clients, [clients])

  const vehiclesForClient = useMemo(
    () => (form.client_id ? vehicles.filter((v) => v.client_id === form.client_id) : vehicles),
    [vehicles, form.client_id]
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

  const monthStart = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1)
  const monthEnd = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0)
  const monthStartOffset = monthStart.getDay()
  const daysInMonth = monthEnd.getDate()

  const monthKey = `${viewDate.getFullYear()}-${String(viewDate.getMonth() + 1).padStart(2, "0")}`

  const appointmentsOn = (day: number) => {
    const prefix = `${monthKey}-${String(day).padStart(2, "0")}T`
    return filteredAppointments.filter((a) => a.start_at.startsWith(prefix))
  }

  const todayStart = new Date()
  todayStart.setHours(12, 0, 0, 0)

  const updateField = <K extends keyof AppointmentForm>(key: K, value: AppointmentForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const combineDateTime = (dateStr: string, timeStr: string) => {
    if (!dateStr || !timeStr) return ""
    return new Date(`${dateStr}T${timeStr}:00`).toISOString()
  }

  const preFillDate = (dateStr: string) => {
    setForm((prev) => ({ ...prev, start_date: dateStr, end_date: dateStr }))
    setShowForm(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return

    if (!form.client_id) {
      toast({ title: "Client requis", description: "Sélectionnez un client", variant: "error" })
      return
    }
    if (!selectedCompany) {
      toast({ title: "Compagnie requis", description: "Sélectionnez une compagnie", variant: "error" })
      return
    }
    if (!form.title.trim()) {
      toast({ title: "Titre requis", description: "Le titre du rendez-vous est obligatoire", variant: "error" })
      return
    }
    if (!form.start_date || !form.start_time) {
      toast({ title: "Date requise", description: "La date et l'heure de début sont obligatoires", variant: "error" })
      return
    }

    const start_at = combineDateTime(form.start_date, form.start_time)
    const end_at = form.end_date && form.end_time ? combineDateTime(form.end_date, form.end_time) : null

    const payload = {
      company_id: selectedCompany,
      client_id: form.client_id,
      vehicle_id: form.vehicle_id || null,
      type: form.type,
      title: form.title.trim(),
      description: form.description.trim() || null,
      location_text: form.location_text.trim() || null,
      start_at,
      end_at,
      status: form.status,
      assigned_to: form.assigned_to || null,
    }

    setSaving(true)
    const { error } = await supabase.from("appointments").insert(payload)
    setSaving(false)

    if (error) {
      const errorMessage = error.message || "Erreur inconnue lors de l'enregistrement"
      toast({ title: "Enregistrement impossible", description: errorMessage, variant: "error" })
      console.error("Erreur insert appointment:", error)
      return
    }

    toast({ title: "Succès", description: "Rendez-vous ajouté au planning", variant: "success" })
    setForm(EMPTY_FORM)
    setShowForm(false)

    const { data, error: reloadError } = await supabase.from("appointments").select("*")
    if (reloadError) return
    if (data) setAppointments(data)
  }

  const updateStatus = async (appointment: DatabaseAppointment, status: AppointmentStatus) => {
    const { error } = await supabase
      .from("appointments")
      .update({ status })
      .eq("id", appointment.id)
    if (error) {
      toast({ title: "Mise à jour impossible", description: error.message, variant: "error" })
      return
    }
    setAppointments((prev) =>
      prev.map((a) => (a.id === appointment.id ? { ...a, status } : a))
    )
  }

  const goToMonth = (delta: number) => {
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + delta, 1))
  }

  const todayLabel = todayStart.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  })

  return (
    <AppShell
      title="Calendrier"
      breadcrumb={[{ label: "Accueil", href: "/" }, { label: "Calendrier" }]}
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Calendrier</h2>
            <p className="text-sm text-zinc-500">
              {filteredAppointments.length} rendez-vous
              {filteredAppointments.length > 1 ? "s" : ""}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm">
              .ics
            </Button>
            <Dialog>
              <DialogTrigger asChild>
                <Button type="button" variant="outline" size="sm">
                  Rendez-vous
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                  <DialogTitle>Nouveau rendez-vous</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSave} className="space-y-4">
                  {/* Type - matching Qlyo's first field */}
                  <div className="space-y-1.5">
                    <Label htmlFor="a-type">Type</Label>
                    <select
                      id="a-type"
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
                  {/* Titre* - required */}
                  <div className="space-y-1.5">
                    <Label htmlFor="a-title">Titre*</Label>
                    <Input
                      id="a-title"
                      value={form.title}
                      onChange={(e) => updateField("title", e.target.value)}
                      placeholder="Nettoyage complet"
                      required
                    />
                  </div>
                  {/* Date début + Heure début */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="a-start-date">Date de début</Label>
                      <Input
                        id="a-start-date"
                        type="date"
                        value={form.start_date}
                        onChange={(e) => updateField("start_date", e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="a-start-time">Heure de début</Label>
                      <Input
                        id="a-start-time"
                        type="time"
                        value={form.start_time}
                        onChange={(e) => updateField("start_time", e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  {/* Date fin + Heure fin */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="a-end-date">Date de fin</Label>
                      <Input
                        id="a-end-date"
                        type="date"
                        value={form.end_date}
                        onChange={(e) => updateField("end_date", e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="a-end-time">Heure de fin</Label>
                      <Input
                        id="a-end-time"
                        type="time"
                        value={form.end_time}
                        onChange={(e) => updateField("end_time", e.target.value)}
                      />
                    </div>
                  </div>
                  {/* Client - Rechercher un client… */}
                  <div className="space-y-1.5">
                    <Label htmlFor="a-client">Client</Label>
                    <select
                      id="a-client"
                      value={form.client_id}
                      onChange={(e) => {
                        updateField("client_id", e.target.value)
                        updateField("vehicle_id", "")
                      }}
                      className="flex h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
                      required
                    >
                      <option value="">Rechercher un client…</option>
                      {clientsForCompany.map((c) => (
                        <option key={c.id} value={c.id}>
                          {clientLabel(c.id)}
                        </option>
                      ))}
                    </select>
                  </div>
                  {/* Véhicule */}
                  <div className="space-y-1.5">
                    <Label htmlFor="a-vehicle">Véhicule</Label>
                    <select
                      id="a-vehicle"
                      value={form.vehicle_id}
                      onChange={(e) => updateField("vehicle_id", e.target.value)}
                      className="flex h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
                    >
                      <option value="">Aucun</option>
                      {vehiclesForClient.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.plate || v.id.substring(0, 8)}
                        </option>
                      ))}
                    </select>
                  </div>
                  {/* Technicien */}
                  <div className="space-y-1.5">
                    <Label htmlFor="a-assigned">Technicien</Label>
                    <select
                      id="a-assigned"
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
                  {/* Lieu */}
                  <div className="space-y-1.5">
                    <Label htmlFor="a-location">Lieu</Label>
                    <Input
                      id="a-location"
                      value={form.location_text}
                      onChange={(e) => updateField("location_text", e.target.value)}
                      placeholder="Adresse du client"
                    />
                  </div>
                  {/* Note */}
                  <div className="space-y-1.5">
                    <Label htmlFor="a-note">Note</Label>
                    <Input
                      id="a-note"
                      value={form.description}
                      onChange={(e) => updateField("description", e.target.value)}
                      placeholder="Note facultative"
                    />
                  </div>
                  {/* Statut */}
                  <div className="space-y-1.5">
                    <Label htmlFor="a-status">Statut</Label>
                    <select
                      id="a-status"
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
                  <div className="flex justify-end gap-2 pt-4">
                    <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                      Fermer
                    </Button>
                    <Button type="submit" disabled={saving}>
                      {saving ? "Enregistrement…" : "Enregistrer"}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setViewDate(new Date(todayStart.getFullYear(), todayStart.getMonth(), 1))
              }
            >
              Aujourd'hui
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => goToMonth(-1)}>
              Précédent
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => goToMonth(1)}>
              Suivant
            </Button>
          </div>
        </div>

        <div>
          <span className="text-zinc-900 font-medium text-sm">
            {viewDate.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}
          </span>
          <div className="flex items-center gap-2 mt-2">
            <Button type="button" variant="outline" size="sm">Mois</Button>
            <Button type="button" variant="outline" size="sm">Semaine</Button>
            <Button type="button" variant="outline" size="sm">Jour</Button>
            <Button type="button" variant="outline" size="sm">Agenda</Button>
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

        <div className="bg-zinc-50 p-4 rounded-lg border border-zinc-200">
          <div className="grid grid-cols-7 gap-px overflow-x-auto bg-zinc-200">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="min-w-[120px] bg-zinc-50 px-2 py-1 text-center text-xs font-medium text-zinc-500"
              >
                {day}
              </div>
            ))}
            {Array.from({ length: monthStartOffset }, (_, i) => (
              <div key={`empty-${i}`} className="min-w-[120px] bg-white px-2 py-2" />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const day = i + 1
              const dayAppointments = appointmentsOn(day)
              const isToday =
                day === todayStart.getDate() &&
                viewDate.getMonth() === todayStart.getMonth() &&
                viewDate.getFullYear() === todayStart.getFullYear()
              const dateStr = `${viewDate.getFullYear()}-${String(viewDate.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`
              return (
                <div
                  key={day}
                  className={`min-w-[120px] bg-white px-2 py-2 cursor-pointer hover:bg-zinc-100 ${isToday ? "ring-2 ring-inset ring-zinc-900" : ""}`}
                  onClick={() => preFillDate(dateStr)}
                >
                  <div className="text-xs text-zinc-500 font-medium">{day}</div>
                  <div className="mt-1 space-y-1">
                    {dayAppointments.slice(0, 3).map((appointment) => (
                      <button
                        key={appointment.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          updateStatus(
                            appointment,
                            appointment.status === "termine" ? "planifie" : "termine"
                          )
                        }}
                        className="block w-full truncate rounded bg-zinc-100 px-1 py-0.5 text-left text-[11px] text-zinc-700 hover:bg-zinc-200"
                        title={`${appointment.title} — ${clientLabel(appointment.client_id)}`}
                      >
                        {appointment.title}
                      </button>
                    ))}
                    {dayAppointments.length > 3 && (
                      <div className="text-[11px] text-zinc-400">
                        +{dayAppointments.length - 3} autre
                        {dayAppointments.length - 3 > 1 ? "s" : ""}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="mt-6">
          <h3 className="text-sm font-semibold text-zinc-900 mb-3">Rendez-vous du mois</h3>
          {filteredAppointments.length === 0 ? (
            <p className="text-sm text-zinc-500">Aucun rendez-vous.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 text-left text-zinc-500">
                    <th className="py-3 pr-4 font-medium">Date</th>
                    <th className="py-3 pr-4 font-medium">Titre</th>
                    <th className="py-3 pr-4 font-medium">Client</th>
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
                          {appointment.type ? TYPE_LABEL[appointment.type] : "-"}
                        </td>
                        <td className="py-3 pr-4 text-zinc-500">
                          {technicianLabel(appointment.assigned_to)}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_BADGE[appointment.status ?? "planifie"]}`}
                          >
                            {appointment.status ? STATUS_LABEL[appointment.status] : "-"}
                          </span>
                        </td>
                        <td className="py-3">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              updateStatus(
                                appointment,
                                appointment.status === "termine" ? "planifie" : "termine"
                              )
                            }
                          >
                            {appointment.status === "termine" ? "Rouvrir" : "Marquer terminé"}
                          </Button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <p className="text-xs text-zinc-400">
          Aujourd'hui : {todayLabel}. La détection automatique des conflits de planning et les
          disponibilités des techniciens sont en cours d'implémentation.
        </p>
      </div>
    </AppShell>
  )
}