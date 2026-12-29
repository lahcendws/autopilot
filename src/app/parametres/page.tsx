"use client"

import {
  UserCircle,
  Buildings,
  Receipt,
  ChatCircle,
  CalendarCheck,
  Users,
  PaintBrush,
  Database,
  FileText,
  CreditCard,
  Camera,
  ShieldCheck,
  Key,
  SignOut,
  FloppyDisk,
  CheckCircle,
  LinkSimple,
  ShareNetwork,
  Trash,
  Plus,
  Clock,
  ArrowSquareOut,
  House,
  Storefront,
} from "@phosphor-icons/react"
import { useEffect, useState } from "react"
import { z } from "zod"

import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardHeader, CardContent, CardFooter, CardTitle } from "@/components/ui/card"
import { useToast } from "@/components/ui/toast"
import { AppShell } from "@/components/layout/app-shell"
import { Sidebar } from "@/components/layout/sidebar"
import { Header } from "@/components/layout/header"
import { cn } from "@/lib/utils"
import { MessagesTab } from "./messages-tab"
import { EquipeTab } from "./equipe-tab"
import { ApparenceTab } from "./apparence-tab"
import { MesDonneesTab } from "./mes-donnees-tab"
import { FacturationTab } from "./facturation-tab"
import { AbonnementTab } from "./abonnement-tab"

type SettingsTab =
  | "profil"
  | "entreprise"
  | "facturation"
  | "messages"
  | "reservation"
  | "quipe"
  | "apparence"
  | "mes-donnees"
  | "facturation-2026"
  | "abonnement"

const SETTINGS_TABS: { id: SettingsTab; label: string; icon: any }[] = [
  { id: "profil", label: "Mon profil", icon: UserCircle },
  { id: "entreprise", label: "Mon entreprise", icon: Buildings },
  { id: "facturation", label: "Facturation", icon: Receipt },
  { id: "messages", label: "Messages", icon: ChatCircle },
  { id: "reservation", label: "Réservation en ligne", icon: CalendarCheck },
  { id: "quipe", label: "Équipe", icon: Users },
  { id: "apparence", label: "Apparence", icon: PaintBrush },
  { id: "mes-donnees", label: "Mes données", icon: Database },
  { id: "facturation-2026", label: "Facturation 2026", icon: FileText },
  { id: "abonnement", label: "Abonnement", icon: CreditCard },
]

const EMPTY_PROFILE = {
  full_name: "",
  email: "",
  role: "member" as "owner" | "admin" | "member" | "viewer",
  active: true,
  company_id: undefined,
  company_name: "",
  siret: "",
  vat_number: "",
  fonction: "Gérant",
  phone: "+33612345687",
}

const CATEGORY_LABEL: Record<string, string> = {
  essence: "Essence",
  entretien: "Entretien",
  repas: "Repas",
  frais: "Frais",
  autre: "Autre",
}

export default function ParametresPage() {
  const supabase = createClient()
  const { toast } = useToast()

    const [user, setUser] = useState<typeof EMPTY_PROFILE & { company_id?: string; company_name?: string; siret?: string; vat_number?: string }>(EMPTY_PROFILE)
  const [companies, setCompanies] = useState<{ id: string; name: string }[]>([])
  const [selectedCompany, setSelectedCompany] = useState<string>("")
  const [currentTab, setCurrentTab] = useState<SettingsTab>("profil")
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  useEffect(() => {
    let mounted = true

    async function loadData() {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession()
      if (sessionError || !session?.user?.id || !mounted) return

      const { data: userData, error: userError } = await supabase
        .from("users")
        .select("id, full_name, email, role, active, company_id")
        .eq("id", session.user.id)
        .single()

      const { data: companiesData, error: companiesError } = await supabase
        .from("companies")
        .select("id, name")

      if (!mounted) return

      if (userData && !userError) {
        setUser({
          ...EMPTY_PROFILE,
          ...userData,
          company_id: userData.company_id,
        })
      }
      if (companiesData && !companiesError) setCompanies(companiesData)

      if (companiesData?.length && !selectedCompany) {
        setSelectedCompany(companiesData[0].id)
      }
    }

    loadData()
    return () => { mounted = false }
  }, [])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()

    const validated = z.object({
      full_name: z.string().min(2, "Nom requis"),
      email: z.string().email("Email invalide"),
      role: z.enum(["owner", "admin", "member", "viewer"]),
      active: z.boolean(),
    }).parse({
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      active: user.active,
    })

    const payload = {
      full_name: validated.full_name,
      email: validated.email,
      role: validated.role,
      active: validated.active,
    }

    const { error } = await supabase
      .from("users")
      .upsert(payload, { onConflict: "id" })

    if (error) {
      toast({ title: "Erreur", description: "Impossible d'enregistrer", variant: "error" })
      console.error("Erreur update user:", error)
      return
    }

    toast({ title: "Succès", description: "Profil mis à jour", variant: "success" })
  }

  return (
    <div className="flex min-h-screen bg-zinc-50 text-zinc-900">
      <Sidebar
        open={true}
        onClose={() => {}}
        collapsed={false}
        onToggleCollapse={() => {}}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          title="Paramètres"
          breadcrumb={[{ label: "Accueil", href: "/" }, { label: "Paramètres" }]}
          primaryAction={undefined}
        />

        <main className="flex-1 p-4 md:p-6">
          {/* Onglets */}
          <div className="flex border-b border-zinc-800/80 mb-8">
            {SETTINGS_TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setCurrentTab(tab.id as SettingsTab)}
                className={cn(
                  "px-4 py-2.5 text-sm font-medium border-b-2 transition-colors flex items-center gap-2",
                  currentTab === tab.id
                    ? "border-[#00c5cb] text-white"
                    : "border-transparent text-zinc-400 hover:text-zinc-200"
                )}
              >
                <tab.icon size={16} />
                {tab.label}
              </button>
            ))}
          </div>

          {/* Contenu par onglet */}
          {currentTab === "profil" && (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Mon profil</CardTitle>
                  <p className="text-sm text-zinc-500 mt-1">
                    Ce nom apparaît sur les interventions que vous réalisez et dans le calendrier de l'équipe.
                  </p>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-4 mb-6">
                    <div className="flex size-16 items-center justify-center rounded-full bg-[#2dd4bf] text-white text-xl font-bold">
                      {user.full_name?.charAt(0).toUpperCase() || "?"}
                    </div>
                    <div>
                      <Button variant="outline" size="sm">Ajouter une photo</Button>
                      <p className="text-xs text-zinc-500 mt-1">Réduite à 256 px avant l'envoi. Sans photo, vos initiales s'affichent sur la couleur qui vous est attribuée dans le calendrier.</p>
                    </div>
                  </div>
                  <form onSubmit={handleSave} className="space-y-4">
                    <div>
                      <Label>Nom affiché</Label>
                      <Input
                        placeholder="Prénom Nom"
                        value={user.full_name}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setUser((prev) => ({ ...prev, full_name: e.target.value }))}
                      />
                    </div>
                    <div>
                      <Label>Fonction</Label>
                      <Input
                        placeholder="Gérant"
                        value={user.fonction}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setUser((prev) => ({ ...prev, fonction: e.target.value }))}
                      />
                      <p className="text-xs text-zinc-500 mt-1">Gérant, chef d'atelier, apprenti... C'est ce qui s'affiche sous votre nom, à la place du rôle.</p>
                    </div>
                    <div>
                      <Label>Téléphone</Label>
                      <Input
                        placeholder="+33612345687"
                        value={user.phone}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setUser((prev) => ({ ...prev, phone: e.target.value }))}
                      />
                      <p className="text-xs text-zinc-500 mt-1">Visible par votre équipe uniquement.</p>
                    </div>
                    <div>
                      <Label>Adresse email</Label>
                      <Input
                        placeholder="email@exemple.com"
                        type="email"
                        value={user.email}
                        disabled
                      />
                      <p className="text-xs text-zinc-500 mt-1">L'adresse de connexion ne se change pas depuis cet écran : elle identifie votre compte et vos invitations.</p>
                    </div>
                    <div className="flex justify-end pt-2">
                      <Button type="submit" className="bg-[#2dd4bf] text-[#0f1e33] hover:bg-[#2dd4bf]/90">
                        Enregistrer
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Mes droits</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex justify-between border-b pb-2">
                    <span className="text-sm text-zinc-500">Rôle</span>
                    <span className="text-sm font-medium">Propriétaire</span>
                  </div>
                  <div className="flex justify-between pt-2">
                    <span className="text-sm text-zinc-500">Téléphone enregistré</span>
                    <span className="text-sm font-medium">06 12 34 56 87</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Changer mon mot de passe</CardTitle>
                  <p className="text-sm text-zinc-500 mt-1">Huit caractères minimum. Le mot de passe actuel n'est pas redemandé : votre session est déjà la preuve que vous le connaissez.</p>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label>Nouveau mot de passe</Label>
                    <Input type="password" />
                  </div>
                  <div>
                    <Label>Confirmation</Label>
                    <Input type="password" />
                  </div>
                  <Button variant="outline">Changer le mot de passe</Button>
                </CardContent>
              </Card>
            </div>
          )}

          {currentTab === "entreprise" && (
            <div className="space-y-6">
              {/* Card 1: Votre logo */}
              <Card>
                <CardHeader>
                  <CardTitle>Votre logo</CardTitle>
                  <p className="text-sm text-zinc-500 mt-1">
                    Il apparaît uniquement sur ce qui part chez vos clients : devis, factures et bons d'intervention. Le logiciel, lui, garde son propre logo — vos clients doivent reconnaître votre entreprise sur vos documents, pas dans votre outil de gestion.
                  </p>
                </CardHeader>
                <CardContent className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-200 rounded-xl p-8 bg-zinc-50/50">
                  <div className="flex size-12 items-center justify-center rounded-lg bg-zinc-100 mb-4">
                    <Buildings size={24} className="text-zinc-400" />
                  </div>
                  <Button variant="outline" size="sm" className="bg-white">
                    <Camera size={16} className="mr-2" />
                    Ajouter un logo
                  </Button>
                  <p className="text-[11px] text-zinc-400 mt-4 text-center">
                    PNG ou SVG sur fond transparent, 2 Mo maximum. Il est réduit à 600 px de large avant d'être intégré aux PDF.
                  </p>
                </CardContent>
              </Card>

              {/* Card 2: Identité */}
              <Card>
                <CardHeader>
                  <CardTitle>Identité</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Nom commercial <span className="text-red-500">*</span></Label>
                    <Input value="lapastequeAutoDrive" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Raison sociale</Label>
                      <Input />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Forme juridique</Label>
                      <Input value="sasu" />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs">SIRET</Label>
                      <Input value="71990529106649" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">RCS</Label>
                      <Input />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Code APE</Label>
                      <Input />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">N° TVA intracommunautaire</Label>
                    <Input />
                  </div>
                </CardContent>
              </Card>

              {/* Card 3: Coordonnées */}
              <Card>
                <CardHeader>
                  <CardTitle>Coordonnées</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Adresse</Label>
                    <Input value="rue de la pasteque" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Complément</Label>
                    <Input />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Code postal</Label>
                      <Input value="75000" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Ville</Label>
                      <Input value="paris" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Téléphone</Label>
                      <Input value="06 12 34 56 87" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Email</Label>
                      <Input value="difebo3069@obcma.com" />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Site web</Label>
                    <Input />
                  </div>
                </CardContent>
              </Card>

              {/* Card 4: Intervention */}
              <Card>
                <CardHeader>
                  <CardTitle>Intervention</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Rayon d'intervention (km)</Label>
                      <Input />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Marge de trajet (minutes)</Label>
                      <Input value="15" />
                      <p className="text-[11px] text-zinc-500">Ajoutée à la durée quand vous vous déplacez.</p>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Lien pour les avis Google</Label>
                    <Input placeholder="https://g.page/r/..." />
                    <p className="text-[11px] text-zinc-500">Inséré dans le message de demande d'avis.</p>
                  </div>
                </CardContent>
              </Card>

              {/* Card 5: Assurance RC Pro */}
              <Card>
                <CardHeader>
                  <CardTitle>Assurance RC Pro</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Assureur</Label>
                    <Input />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Couverture géographique</Label>
                    <Input value="France métropolitaine" />
                  </div>
                </CardContent>
              </Card>

              <div className="flex justify-end pt-4">
                <Button className="bg-[#2dd4bf] text-[#0f1e33] hover:bg-[#2dd4bf]/90">
                  <FloppyDisk size={18} className="mr-2" />
                  Enregistrer
                </Button>
              </div>
            </div>
          )}

          {currentTab === "facturation" && <FacturationTab />}

          {currentTab === "reservation" && (
            <div className="space-y-6">
              {/* Card 1: Réservation en ligne Toggle & Address */}
              <Card>
                <CardHeader className="flex flex-row items-start justify-between pb-2">
                  <div className="space-y-1">
                    <CardTitle>Réservation en ligne</CardTitle>
                    <p className="text-sm text-zinc-500">
                      Vos clients choisissent une prestation et un créneau libre, 24 h/24. Chaque demande arrive « À confirmer » : vous l'acceptez ou la refusez depuis la fiche intervention.
                    </p>
                  </div>
                  <div className="flex items-center">
                    <div className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent bg-zinc-700 transition-colors duration-200 focus:outline-none">
                      <span className="translate-x-0 pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out" />
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Adresse de votre page <span className="text-red-500">*</span></Label>
                    <Input value="lapastequeautodrive" />
                    <p className="text-[11px] text-zinc-500">app.qlyo.fr/reserver/lapastequeautodrive</p>
                  </div>

                  <div className="rounded-xl border border-zinc-800 bg-[#111622] p-4">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <LinkSimple size={18} className="text-zinc-500" />
                        <span className="text-sm text-zinc-400">Aucune adresse enregistrée</span>
                      </div>
                      <span className="text-[10px] uppercase font-bold text-zinc-500 bg-zinc-800 px-2 py-0.5 rounded">Désactivée</span>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="flex-1 bg-[#161c28] border-zinc-700 text-xs">
                        <LinkSimple size={14} className="mr-2" /> Copier le lien
                      </Button>
                      <Button variant="outline" size="sm" className="flex-1 bg-[#161c28] border-zinc-700 text-xs">
                        <ArrowSquareOut size={14} className="mr-2" /> Ouvrir ma page
                      </Button>
                      <Button variant="outline" size="sm" className="flex-1 bg-[#161c28] border-zinc-700 text-xs">
                        <ShareNetwork size={14} className="mr-2" /> Partager
                      </Button>
                    </div>
                    <p className="text-[11px] text-zinc-500 mt-3">Activez la réservation et enregistrez : le lien fonctionnera aussitôt.</p>
                  </div>
                </CardContent>
              </Card>

              {/* Card 2: Horaires d'ouverture */}
              <Card>
                <CardHeader>
                  <CardTitle>Horaires d'ouverture</CardTitle>
                  <p className="text-sm text-zinc-500">
                    Les créneaux proposés tombent dans ces plages. Vos rendez-vous, congés et indisponibilités de l'agenda sont retirés automatiquement.
                  </p>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="bg-[#102434] border border-[#00c5cb]/20 rounded-xl p-4 flex gap-3">
                    <Clock size={20} className="text-[#00c5cb] shrink-0" />
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Horaires proposés par défaut : du lundi au vendredi de 9 h à 12 h et de 14 h à 18 h, le samedi matin. Ajustez-les, puis enregistrez.
                    </p>
                  </div>

                  <Button variant="outline" size="sm" className="bg-[#161c28] border-zinc-700 text-xs">
                    <Plus size={14} className="mr-2" /> Copier le lundi du mardi au vendredi
                  </Button>

                  <div className="space-y-6">
                    {["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"].map((day, idx) => {
                      const isClosed = day === "Dimanche"
                      return (
                        <div key={day} className="flex flex-col gap-4 border-b border-zinc-800 pb-6 last:border-0 last:pb-0">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4">
                              <span className="text-sm font-semibold w-20">{day}</span>
                              <div className="flex items-center gap-2">
                                <span className={cn("text-[10px] uppercase font-bold", isClosed ? "text-zinc-500" : "text-[#00c5cb]")}>{isClosed ? "Fermé" : "Ouvert"}</span>
                                <div className={cn("relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none", isClosed ? "bg-zinc-700" : "bg-[#00c5cb]")}>
                                  <span className={cn("pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out", isClosed ? "translate-x-0" : "translate-x-4")} />
                                </div>
                              </div>
                            </div>
                            {!isClosed && idx === 2 && (
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-zinc-500 mr-2 italic">Réglages à jour</span>
                                <Button size="sm" className="bg-[#00c5cb] text-[#0a0d14] font-semibold text-xs py-1.5 h-8">
                                  <FloppyDisk size={14} weight="bold" className="mr-2" /> Enregistrer
                                </Button>
                              </div>
                            )}
                          </div>

                          {!isClosed && (
                            <div className="space-y-2">
                              {[0, 1].map((row) => (
                                <div key={row} className="flex items-center gap-3">
                                  <div className="flex items-center gap-2 flex-1">
                                    <div className="relative flex-1">
                                      <Input value={row === 0 ? "09:00" : "14:00"} className="bg-[#0a0d14] border-zinc-800 h-9 text-xs pr-8" />
                                      <Clock size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500" />
                                    </div>
                                    <span className="text-xs text-zinc-500">à</span>
                                    <div className="relative flex-1">
                                      <Input value={row === 0 ? "12:00" : "18:00"} className="bg-[#0a0d14] border-zinc-800 h-9 text-xs pr-8" />
                                      <Clock size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500" />
                                    </div>
                                  </div>
                                  <button className="text-zinc-600 hover:text-red-400 transition-colors">
                                    <Trash size={16} />
                                  </button>
                                </div>
                              ))}
                              <button className="text-xs text-zinc-500 hover:text-white flex items-center gap-1.5 pt-1">
                                <Plus size={14} /> Ajouter une plage
                              </button>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>

              {/* Card 3: Créneaux */}
              <Card>
                <CardHeader>
                  <CardTitle>Créneaux</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Délai minimum (heures)</Label>
                      <Input value="12" className="bg-[#0a0d14] border-zinc-800 h-10" />
                      <p className="text-[11px] text-zinc-500">Ex. 12 : pas de réservation moins de 12 heures à l'avance.</p>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Réservable jusqu'à (jours)</Label>
                      <Input value="30" className="bg-[#0a0d14] border-zinc-800 h-10" />
                      <p className="text-[11px] text-zinc-500">Combien de jours à l'avance un client peut réserver.</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Intervalle des créneaux</Label>
                      <select className="flex h-10 w-full rounded-lg border border-zinc-800 bg-[#0a0d14] px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#00c5cb] text-white">
                        <option>30 minutes</option>
                        <option>60 minutes</option>
                      </select>
                      <p className="text-[11px] text-zinc-500">Écart entre deux horaires proposés : 9 h, 9 h 30, 10 h...</p>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Véhicules en même temps</Label>
                      <Input value="1" className="bg-[#0a0d14] border-zinc-800 h-10" />
                      <p className="text-[11px] text-zinc-500">Combien de prestations vous pouvez assurer en parallèle.</p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">Fuseau horaire</Label>
                    <select className="flex h-10 w-full rounded-lg border border-zinc-800 bg-[#0a0d14] px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#00c5cb] text-white">
                      <option>France métropolitaine (Paris)</option>
                    </select>
                    <p className="text-[11px] text-zinc-500">Il est actuellement 12 h 34 dans ce fuseau. Les heures de votre page y sont affichées.</p>
                  </div>
                </CardContent>
              </Card>

              {/* Card 4: Lieu et message */}
              <Card>
                <CardHeader>
                  <CardTitle>Lieu et message</CardTitle>
                  <p className="text-sm text-zinc-500">Où ont lieu les prestations</p>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid grid-cols-3 gap-2">
                    <button className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl border border-[#00c5cb] bg-[#102434] text-[#00c5cb]">
                      <Storefront size={20} />
                      <span className="text-xs font-semibold">Atelier</span>
                    </button>
                    <button className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl border border-zinc-800 bg-[#111622] text-zinc-400">
                      <House size={20} />
                      <span className="text-xs font-semibold">À domicile</span>
                    </button>
                    <button className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl border border-zinc-800 bg-[#111622] text-zinc-400">
                      <Users size={20} />
                      <span className="text-xs font-semibold">Les deux</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-zinc-500 -mt-2">Le client vient à votre atelier.</p>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Message affiché à vos clients</Label>
                    <textarea
                      className="w-full min-h-24 bg-[#0a0d14] border border-zinc-800 rounded-xl p-4 text-sm text-white"
                      placeholder="Bienvenue. Choisissez votre prestation et le créneau qui vous convient."
                    />
                    <p className="text-[11px] text-zinc-500">Facultatif. Ex. : « Prévoyez un accès à l'eau et à l'électricité. » &bull; 0/500</p>
                  </div>
                </CardContent>
              </Card>

              {/* Card 5: Prestations proposées en ligne */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Prestations proposées en ligne</CardTitle>
                  <button className="text-xs text-[#00c5cb] hover:underline">Gérer le catalogue</button>
                </CardHeader>
                <CardContent className="space-y-6">
                  <p className="text-xs text-zinc-500">
                    Enregistré dès que vous touchez l'interrupteur. Les prix affichés au client sont TTC, « à partir de ».
                  </p>
                  <p className="text-xs font-semibold text-white">6 prestations proposées sur 6</p>

                  <div className="space-y-4 divide-y divide-zinc-800/50">
                    {[
                      { name: "Lavage extérieur simple", price: "à partir de 18 €", duration: "45 min" },
                      { name: "Lavage intérieur simple", price: "à partir de 15 €", duration: "45 min" },
                      { name: "Lavage complet (intérieur + extérieur)", price: "à partir de 30 €", duration: "1 h 30" },
                      { name: "Nettoyage complet premium (finition)", price: "à partir de 90 €", duration: "3 h" },
                      { name: "Nettoyage sièges / moquettes (injection-extraction)", price: "à partir de 70 €", duration: "2 h" },
                      { name: "Traitement cuir", price: "à partir de 60 €", duration: "1 h 30" },
                    ].map((service, i) => (
                      <div key={i} className="flex items-center justify-between pt-4 first:pt-0">
                        <div>
                          <p className="text-sm font-semibold text-white">{service.name}</p>
                          <p className="text-xs text-zinc-500 mt-0.5">{service.price} &bull; {service.duration}</p>
                        </div>
                        <div className="relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent bg-[#00c5cb] transition-colors duration-200">
                          <span className="translate-x-4 pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200" />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <ChatCircle size={16} className="text-zinc-500" />
                    <p className="text-[11px] text-zinc-500 italic">
                      Les demandes reçues apparaissent dans Interventions, filtre « Réservations à confirmer ».
                    </p>
                  </div>
                </CardContent>
              </Card>

              <div className="flex justify-end pt-2">
                <Button className="bg-[#00c5cb] hover:bg-[#00b2b8] text-[#0a0d14] font-semibold text-xs px-5 py-2.5 rounded-lg flex items-center gap-2">
                  <FloppyDisk size={16} weight="bold" />
                  Enregistrer
                </Button>
              </div>
            </div>
          )}

          {currentTab === "messages" && <MessagesTab />}

          {currentTab === "quipe" && <EquipeTab />}

          {currentTab === "apparence" && <ApparenceTab />}

          {currentTab === "mes-donnees" && <MesDonneesTab />}

          {currentTab === "abonnement" && <AbonnementTab />}
        </main>
      </div>
    </div>
  )
}
