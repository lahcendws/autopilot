"use client"

import { useEffect, useState } from "react"
import { Trash, EnvelopeSimple, UserPlus, Shield } from "@phosphor-icons/react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { useToast } from "@/components/ui/toast"
import { allowedInviteeRoles, canInvite } from "@/features/invitations/rbac"
import type { Role } from "@/types/supabase"

type Member = { id: string; email: string; full_name: string; role: string }
type Invitation = {
  id: string
  email: string | null
  phone: string | null
  role: string
  created_at: string
}

const ROLE_LABELS: Record<Role, string> = {
  owner: "Propriétaire",
  admin: "Administrateur",
  member: "Technicien",
  viewer: "Observateur",
}

export function EquipeTab() {
  const supabase = createClient()
  const { toast } = useToast()
  const [members, setMembers] = useState<Member[]>([])
  const [invitations, setInvitations] = useState<Invitation[]>([])
  const [userRole, setUserRole] = useState<Role | null>(null)
  const [companyId, setCompanyId] = useState<string | null>(null)
  const [newInvite, setNewInvite] = useState({
    email: "",
    phone: "",
    role: "member" as Role,
  })
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    async function loadData() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.user?.id) return

      const { data: user } = await supabase
        .from("users")
        .select("id, company_id, role")
        .eq("id", session.user.id)
        .single()
      if (!user?.company_id) return
      setCompanyId(user.company_id)
      setUserRole(user.role as Role)

      const { data: membersData } = await supabase
        .from("company_members")
        .select("user_id, role, users(id, email, full_name)")
        .eq("company_id", user.company_id)
        .eq("active", true)

      if (membersData) {
        setMembers(
          membersData.map((m: any) => ({
            id: m.users.id,
            email: m.users.email,
            full_name: m.users.full_name,
            role: m.role,
          })),
        )
      }

      // Seuls owner/admin voient et gèrent les invitations
      if (user.role === "owner" || user.role === "admin") {
        const { data: invsData } = await supabase
          .from("company_invitations")
          .select("id, email, phone, role, created_at")
          .eq("company_id", user.company_id)
          .eq("accepted", false)
          .order("created_at", { ascending: false })

        if (invsData) setInvitations(invsData)
      }
    }
    loadData()
  }, [])

  const canManageInvitations =
    userRole === "owner" || userRole === "admin"

  const allowedRoles = canManageInvitations && userRole
    ? allowedInviteeRoles(userRole)
    : []

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!companyId || !userRole) return
    if (!canInvite(userRole, newInvite.role)) {
      toast({
        title: "Refusé",
        description: "Votre rôle ne permet pas d'inviter ce rôle.",
        variant: "error",
      })
      return
    }
    if (!newInvite.email && !newInvite.phone) {
      toast({
        title: "Champ requis",
        description: "Un email ou un numéro WhatsApp est requis.",
        variant: "error",
      })
      return
    }

    setLoading(true)
    const res = await fetch("/api/invitations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: newInvite.email || undefined,
        phone: newInvite.phone || undefined,
        role: newInvite.role,
        company_id: companyId,
      }),
    })
    setLoading(false)
    if (!res.ok) {
      toast({
        title: "Erreur",
        description: "Impossible de créer l'invitation.",
        variant: "error",
      })
      return
    }

    toast({
      title: "Invitation créée",
      description: "Le collaborateur a été invité avec le rôle sélectionné.",
      variant: "success",
    })
    setNewInvite({ email: "", phone: "", role: "member" })
    // Recharger les invitations
    void loadInvitations()
  }

  async function loadInvitations() {
    if (!companyId) return
    const { data } = await supabase
      .from("company_invitations")
      .select("id, email, phone, role, created_at")
      .eq("company_id", companyId)
      .eq("accepted", false)
      .order("created_at", { ascending: false })
    if (data) setInvitations(data)
  }

  const handleRevoke = async (id: string) => {
    if (!companyId) return
    const res = await fetch(`/api/invitations/${id}`, {
      method: "DELETE",
    })
    if (!res.ok) return
    toast({ title: "Invitation annulée", variant: "success" })
    void loadInvitations()
  }

  if (!canManageInvitations) {
    return (
      <div className="space-y-6 max-w-3xl">
        <Card className="bg-[#11151f] border-zinc-800">
          <CardHeader>
            <CardTitle className="text-white">Équipe</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {members.length === 0 && (
              <p className="text-sm text-zinc-500 italic">Aucun membre trouvé.</p>
            )}
            {members.map((member) => (
              <div
                key={member.id}
                className="flex items-center justify-between p-4 bg-[#0a0d14] rounded-xl border border-zinc-800"
              >
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-full bg-[#00c5cb] flex items-center justify-center text-[#0a0d14] font-bold">
                    {member.full_name?.charAt(0).toUpperCase() ||
                      member.email.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {member.email}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {member.full_name || "Sans nom"}
                    </p>
                  </div>
                </div>
                <span className="text-[10px] uppercase font-bold text-zinc-400 bg-zinc-800 px-2 py-1 rounded">
                  {ROLE_LABELS[member.role as Role] || member.role}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card className="bg-[#11151f] border-zinc-800">
          <CardHeader>
            <CardTitle className="text-white">Inviter un collaborateur</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2 p-4 rounded-xl border border-zinc-800 bg-[#0a0d14]/50">
              <Shield size={20} className="text-zinc-500" />
              <p className="text-sm text-zinc-400">
                Vous n\'avez pas accès à la gestion des invitations. Seuls le
                propriétaire et l\'administrateur peuvent inviter des
                collaborateurs.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Sièges */}
      <Card className="bg-[#11151f] border-zinc-800">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold flex justify-between text-white">
            <span>Sièges</span>
            <span className="text-zinc-400">
              {members.length + invitations.length} / 3
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden">
            <div className="h-full bg-[#00c5cb]" style={{ width: `${Math.min(((members.length + invitations.length) / 3) * 100, 100)}%` }} />
          </div>
          <p className="text-xs text-zinc-500 mt-2">
            Offre Starter — 3 sièges inclus.
          </p>
        </CardContent>
      </Card>

      {/* Membres */}
      <Card className="bg-[#11151f] border-zinc-800">
        <CardHeader>
          <CardTitle className="text-white">Membres</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {members.length === 0 && (
            <p className="text-sm text-zinc-500 italic">Aucun membre trouvé.</p>
          )}
          {members.map((member) => (
            <div
              key={member.id}
              className="flex items-center justify-between p-4 bg-[#0a0d14] rounded-xl border border-zinc-800"
            >
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-full bg-[#00c5cb] flex items-center justify-center text-[#0a0d14] font-bold">
                  {member.full_name?.charAt(0).toUpperCase() ||
                    member.email.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">
                    {member.email}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {member.full_name || "Sans nom"}
                  </p>
                </div>
              </div>
              <span className="text-[10px] uppercase font-bold text-zinc-400 bg-zinc-800 px-2 py-1 rounded">
                {ROLE_LABELS[member.role as Role] || member.role}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Inviter un collaborateur */}
      <Card className="bg-[#11151f] border-zinc-800">
        <CardHeader>
          <CardTitle className="text-white">Inviter un collaborateur</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleInvite} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs text-zinc-400">
                  Email <span className="text-red-500">*</span>
                </Label>
                <Input
                  placeholder="collaborateur@exemple.fr"
                  value={newInvite.email}
                  onChange={(e) =>
                    setNewInvite({ ...newInvite, email: e.target.value })
                  }
                  className="bg-[#0a0d14] border-zinc-800 h-10 text-white"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-zinc-400">
                  WhatsApp
                </Label>
                <Input
                  placeholder="+33 6 12 34 56 87"
                  value={newInvite.phone}
                  onChange={(e) =>
                    setNewInvite({ ...newInvite, phone: e.target.value })
                  }
                  className="bg-[#0a0d14] border-zinc-800 h-10 text-white"
                />
                <p className="text-xs text-zinc-500">
                  Envoyer l'invitation par WhatsApp (optionnel)
                </p>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-zinc-400">Rôle</Label>
              <Select
                value={newInvite.role}
                onChange={(e) =>
                  setNewInvite({ ...newInvite, role: e.target.value as Role })
                }
                className="bg-[#0a0d14] border-zinc-800 h-10 text-white"
                disabled={allowedRoles.length === 0}
              >
                {allowedRoles.map((role) => (
                  <option key={role} value={role}>
                    {ROLE_LABELS[role]}
                  </option>
                ))}
              </Select>
              <p className="text-xs text-zinc-500">
                Le rôle est enregistré dans l'invitation, vérifié en base et
                recopié à l'acceptation. L'invité ne peut jamais le modifier.
              </p>
            </div>
            <div className="flex justify-end">
              <Button
                onClick={handleInvite}
                disabled={loading}
                className="bg-[#00c5cb] text-[#0a0d14] font-semibold hover:bg-[#00b2b8] h-10 px-6"
              >
                <UserPlus size={18} weight="bold" className="mr-2" />
                {loading ? "Création..." : "Créer l'invitation"}
              </Button>
            </div>
          </form>

          {/* Invitations en attente */}
          {invitations.length > 0 && (
            <div className="mt-6 border-t border-zinc-800 pt-4 space-y-3">
              <h2 className="text-xs font-semibold text-zinc-400 uppercase mb-3">
                Invitations en attente
              </h2>
              {invitations.map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between p-3 bg-[#0a0d14] rounded-xl border border-zinc-800"
                >
                  <div className="flex items-center gap-3">
                    <EnvelopeSimple size={16} className="text-zinc-500" />
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {inv.email || inv.phone || "Contact"}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {inv.phone && inv.email ? "WhatsApp + Email" : inv.phone ? "WhatsApp" : "Email"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] uppercase font-bold text-zinc-400 bg-zinc-800 px-2 py-1 rounded">
                      {ROLE_LABELS[inv.role as Role] || inv.role}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleRevoke(inv.id)}
                      className="text-zinc-500 hover:text-red-400 border-zinc-800 hover:border-red-400"
                    >
                      <Trash size={14} className="mr-1" /> Révoquer
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
