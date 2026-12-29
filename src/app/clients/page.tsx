"use client"

import { useEffect, useMemo, useState } from "react"
import { z } from "zod"
import { cn } from "@/lib/utils"
import { useToast } from "@/components/ui/toast"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardHeader, CardContent, CardFooter, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { AppShell } from "@/components/layout/app-shell"

const clientSchema = z.object({
  email: z.string().email("Email invalide"),
  first_name: z.string().min(2, "Prénom requis"),
  last_name: z.string().min(2, "Nom requis"),
  company_id: z.string(),
  type: z.enum(["particulier", "professionnel"]),
  email_secondary: z.string().email("Email secondaire invalide"),
  address_line1: z.string(),
  postal_code: z.string().regex(/^\d{5}$/, "Code postal invalide"),
  city: z.string().min(2, "Ville requise"),
  siret: z.string().regex(/^\d{9}$|^\d{14}$/, "SIRET invalide"),
  vat_number: z.string(),
  phone: z.string().regex(/^\d{10}$/, "Téléphone invalide"),
  phone_secondary: z.string().regex(/^\d{10}$/, "Téléphone secondaire invalide"),
  notes: z.string(),
})

interface DatabaseClient {
  id: string
  company_id: string
  type: "particulier" | "professionnel"
  email: string
  phone: string | null
  phone_secondary: string | null
  address_line1: string | null
  postal_code: string | null
  city: string | null
  siret: string | null
  vat_number: string | null
  email_secondary: string | null
  source: string | null
  notes: string | null
  is_pro_fleet: boolean
  first_name: string | null
  last_name: string | null
  company_name: string | null
  created_at: string
  updated_at: string
}

interface DatabaseCompany {
  id: string
  name: string | null
}

type ClientTypeFilter = "tous" | "particulier" | "professionnel"

const TYPE_LABEL: Record<ClientTypeFilter, string> = {
  tous: "Tous",
  particulier: "Particuliers",
  professionnel: "Pros",
}

const TYPE_FILTERS: ClientTypeFilter[] = ["tous", "particulier", "professionnel"]

export default function ClientsPage() {
  const supabase = createClient()
  const { toast } = useToast()

  const [clients, setClients] = useState<DatabaseClient[]>([])
  const [companies, setCompanies] = useState<DatabaseCompany[]>([])
  const [currentCompany, setCurrentCompany] = useState<string | null>(null)
  const [typeFilter, setTypeFilter] = useState<ClientTypeFilter>("tous")
  const [search, setSearch] = useState("")
  const [isEditing, setIsEditing] = useState(false)
  const [editingClient, setEditingClient] = useState<DatabaseClient | null>(null)

  useEffect(() => {
    let mounted = true

    async function loadData() {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession()
      if (sessionError || !session?.user?.id || !mounted) return

      const [companiesResult, clientsResult] = await Promise.all([
        supabase.from("companies").select("id, name"),
        supabase.from("clients").select("*"),
      ])

      if (companiesResult.error) {
        toast({ title: "Erreur", description: "Impossible de charger les compagnies", variant: "error" })
        console.error("Erreur companies:", companiesResult.error)
      }
      if (clientsResult.error) {
        toast({ title: "Erreur", description: "Impossible de charger les clients", variant: "error" })
        console.error("Erreur clients:", clientsResult.error)
      }

      if (!mounted) return

      if (companiesResult.data) setCompanies(companiesResult.data)
      if (clientsResult.data) setClients(clientsResult.data)

      if (companiesResult.data?.length && !currentCompany) {
        setCurrentCompany(companiesResult.data[0].id)
      }
    }

    loadData()
    return () => { mounted = false }
  }, [currentCompany, toast])

  const filteredClients = useMemo(() => {
    return clients.filter((client) => {
      if (currentCompany && client.company_id !== currentCompany) return false
      if (typeFilter !== "tous" && client.type !== typeFilter) return false
      const q = search.toLowerCase()
      const name = [client.first_name, client.last_name].filter(Boolean).join(" ").toLowerCase()
      const email = (client.email || "").toLowerCase()
      const company = (client.company_name || "").toLowerCase()
      const phone = (client.phone || "").toLowerCase()
      return name.includes(q) || email.includes(q) || company.includes(q) || phone.includes(q)
    })
  }, [clients, currentCompany, typeFilter, search])

  const clientLabel = (client: DatabaseClient) => {
    const fullName = [client.first_name, client.last_name].filter(Boolean).join(" ")
    return fullName || client.company_name || client.email || "-"
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingClient) return

    const parse = clientSchema.safeParse({
      email: editingClient.email,
      first_name: editingClient.first_name,
      last_name: editingClient.last_name,
      company_id: editingClient.company_id,
      type: editingClient.type,
      email_secondary: editingClient.email_secondary,
      address_line1: editingClient.address_line1,
      postal_code: editingClient.postal_code,
      city: editingClient.city,
      siret: editingClient.siret,
      vat_number: editingClient.vat_number,
      phone: editingClient.phone,
      phone_secondary: editingClient.phone_secondary,
      notes: editingClient.notes,
    })

    if (!parse.success) {
      toast({ title: "Erreur", description: "Données invalides", variant: "error" })
      return
    }

    const payload = parse.data

    if (editingClient.id) {
      const { error: updErr } = await supabase
        .from("clients")
        .update(payload)
        .eq("id", editingClient.id)
      if (updErr) {
        toast({ title: "Erreur", description: "Mise à jour échouée", variant: "error" })
        console.error("Erreur update:", updErr)
        return
      }
    } else {
      const { error: insErr } = await supabase.from("clients").insert(payload)
      if (insErr) {
        toast({ title: "Erreur", description: "Insertion échouée", variant: "error" })
        console.error("Erreur insert:", insErr)
        return
      }
    }

    toast({ title: "Succès", description: "Client enregistré", variant: "success" })
    setIsEditing(false)
    setEditingClient(null)
  }

  return (
    <AppShell
      title="Clients"
      breadcrumb={[{ label: "Accueil", href: "/" }, { label: "Clients" }]}
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Clients</h2>
            <p className="text-sm text-zinc-500">
              {filteredClients.length} client{filteredClients.length > 1 ? "s" : ""}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" onClick={() => setIsEditing(true)}>
              Nouveau client
            </Button>
          </div>
        </div>

        <div className="relative w-full sm:w-80">
          <Input
            id="clients-search"
            placeholder="Nom, société, email, téléphone…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex gap-2">
          {TYPE_FILTERS.map((t) => (
            <Button
              key={t}
              type="button"
              variant={typeFilter === t ? "default" : "outline"}
              size="sm"
              onClick={() => setTypeFilter(t)}
            >
              {TYPE_LABEL[t]}
            </Button>
          ))}
        </div>

        {isEditing && (
          <Card>
            <CardHeader>
              <CardTitle>{editingClient ? "Modifier client" : "Nouveau client"}</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSave}>
                <div className="space-y-3">
                  <div>
                    <Label>Email</Label>
                    <Input
                      placeholder="email@exemple.com"
                      defaultValue={editingClient?.email || ""}
                    />
                  </div>
                  <div>
                    <Label>Prénom</Label>
                    <Input
                      placeholder="Jean"
                      defaultValue={editingClient?.first_name || ""}
                    />
                  </div>
                  <div>
                    <Label>Nom</Label>
                    <Input
                      placeholder="Dupont"
                      defaultValue={editingClient?.last_name || ""}
                    />
                  </div>
                  <div>
                    <Label>Compagnie</Label>
                    <select
                      defaultValue={editingClient?.company_id || ""}
                      className="block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
                    >
                      <option value="">Sélectionner</option>
                      {companies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name || c.id.substring(0, 8)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label>Type</Label>
                    <select
                      defaultValue={editingClient?.type || "particulier"}
                      className="block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-500 focus:ring-offset-2"
                    >
                      <option value="particulier">Particulier</option>
                      <option value="professionnel">Professionnel</option>
                    </select>
                  </div>
                  <div>
                    <Label>Email secondaire</Label>
                    <Input
                      placeholder="email@exemple.com"
                      defaultValue={editingClient?.email_secondary || ""}
                    />
                  </div>
                  <div>
                    <Label>Adresse</Label>
                    <Input
                      placeholder="123 Rue Principale"
                      defaultValue={editingClient?.address_line1 || ""}
                    />
                  </div>
                  <div>
                    <Label>Code postal</Label>
                    <Input
                      placeholder="75001"
                      defaultValue={editingClient?.postal_code || ""}
                    />
                  </div>
                  <div>
                    <Label>Ville</Label>
                    <Input
                      placeholder="Paris"
                      defaultValue={editingClient?.city || ""}
                    />
                  </div>
                  <div>
                    <Label>SIRET</Label>
                    <Input
                      placeholder="123456789"
                      defaultValue={editingClient?.siret || ""}
                    />
                  </div>
                  <div>
                    <Label>TVA</Label>
                    <Input
                      placeholder="FR12345678901"
                      defaultValue={editingClient?.vat_number || ""}
                    />
                  </div>
                  <div>
                    <Label>Téléphone</Label>
                    <Input
                      placeholder="0612345678"
                      defaultValue={editingClient?.phone || ""}
                    />
                  </div>
                  <div>
                    <Label>Téléphone secondaire</Label>
                    <Input
                      placeholder="0612345678"
                      defaultValue={editingClient?.phone_secondary || ""}
                    />
                  </div>
                  <div>
                    <Label>Notes</Label>
                    <Input
                      placeholder="Client important"
                      defaultValue={editingClient?.notes || ""}
                    />
                  </div>
                </div>
                <CardFooter>
                  <Button type="submit" className="w-full">
                    {editingClient?.id ? "Enregistrer" : "Ajouter"}
                  </Button>
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="mt-2 w-full text-sm text-zinc-500 hover:underline"
                  >
                    Annuler
                  </button>
                </CardFooter>
              </form>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Liste des clients</CardTitle>
          </CardHeader>
          <CardContent>
            {filteredClients.length === 0 ? (
              <p className="text-zinc-500">Aucun client</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="text-left text-sm text-zinc-500 border-b border-zinc-200">
                      <th className="py-3">Email</th>
                      <th className="py-3">Nom</th>
                      <th className="py-3">Société</th>
                      <th className="py-3">Type</th>
                      <th className="py-3">Email secondaire</th>
                      <th className="py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredClients.map((client) => (
                      <tr key={client.id} className="border-b border-zinc-100">
                        <td className="py-3 font-medium text-zinc-900">{client.email}</td>
                        <td className="py-3 text-zinc-500">{clientLabel(client)}</td>
                        <td className="py-3 text-zinc-500">{client.company_name || "-"}</td>
                        <td className="py-3">
                          <span
                            className={cn(
                              "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
                              client.type === "particulier"
                                ? "bg-red-100 text-red-800"
                                : "bg-green-100 text-green-800"
                            )}
                          >
                            {client.type}
                          </span>
                        </td>
                        <td className="py-3 text-zinc-500">{client.email_secondary || "-"}</td>
                        <td className="py-3">
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              size="icon"
                              onClick={() => {
                                setEditingClient(client)
                                setIsEditing(true)
                              }}
                              className="p-1 rounded bg-white/10 hover:bg-white/20"
                              aria-label={`Modifier ${client.email}`}
                            >
                              Modifier
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              onClick={() => {}}
                              className="p-1 rounded bg-white/10 hover:bg-white/20 text-red-600"
                              aria-label={`Supprimer ${client.email}`}
                            >
                              Supprimer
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