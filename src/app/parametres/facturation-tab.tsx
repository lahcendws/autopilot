"use client"

import { useState } from "react"
import { FloppyDisk } from "@phosphor-icons/react"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/components/ui/toast"

const TVA_OPTIONS = [
  { id: "assujetti", label: "Assujetti à la TVA", description: "La TVA est calculée et détaillée par taux sur vos documents." },
  { id: "franchise", label: "Franchise en base — TVA non applicable, art. 293 B du CGI", description: "Micro-entreprise sous le seuil de franchise. La mention est ajoutée automatiquement." },
  { id: "guyane", label: "Guyane ou Mayotte — TVA non applicable, art. 294 du CGI", description: "La TVA n'est provisoirement pas applicable dans ces deux départements. La mention est ajoutée automatiquement." },
]

export function FacturationTab() {
  const { toast } = useToast()
  const [tva, setTva] = useState("franchise")
  const [form, setForm] = useState({
    prefixDevis: "DEV",
    nextDevis: "1",
    prefixFacture: "FAC",
    nextFacture: "1",
    delaiPaiement: "30",
    validiteDevis: "30",
    iban: "",
    bic: "",
    mentionPenalites: "",
    piedDePage: "",
    conditionsGenerales: "",
  })

  const update = (key: keyof typeof form, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const handleSave = () => {
    toast({ title: "Facturation", description: "Paramètres enregistrés", variant: "success" })
  }

  return (
    <div className="space-y-5 max-w-3xl">
      {/* TVA */}
      <Card className="bg-[#11151f] border-zinc-800">
        <CardContent className="p-6 space-y-3">
          <h3 className="text-base font-semibold text-white">TVA</h3>
          <div className="space-y-3 pt-1">
            {TVA_OPTIONS.map((option) => {
              const active = tva === option.id
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setTva(option.id)}
                  className={[
                    "w-full text-left flex items-start gap-3 p-4 rounded-xl border transition-colors",
                    active
                      ? "border-[#00c5cb] bg-[#102434]"
                      : "border-zinc-800 bg-[#0f131c] hover:border-zinc-700",
                  ].join(" ")}
                >
                  <span
                    className={[
                      "size-4 mt-1 rounded-full border-2 flex items-center justify-center shrink-0",
                      active ? "border-[#00c5cb]" : "border-zinc-600",
                    ].join(" ")}
                  >
                    {active && <span className="size-2 rounded-full bg-[#00c5cb]" />}
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-white">{option.label}</span>
                    <span className="block text-xs text-zinc-400 mt-0.5">{option.description}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Numérotation */}
      <Card className="bg-[#11151f] border-zinc-800">
        <CardContent className="p-6 space-y-4">
          <h3 className="text-base font-semibold text-white">Numérotation</h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs text-zinc-400">Préfixe des devis</Label>
              <Input
                value={form.prefixDevis}
                onChange={(e) => update("prefixDevis", e.target.value)}
                className="bg-[#0a0d14] border-zinc-800 h-11 text-white"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-zinc-400">Prochain n° de devis</Label>
              <Input
                value={form.nextDevis}
                onChange={(e) => update("nextDevis", e.target.value)}
                className="bg-[#0a0d14] border-zinc-800 h-11 text-white"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-zinc-400">Préfixe des factures</Label>
              <Input
                value={form.prefixFacture}
                onChange={(e) => update("prefixFacture", e.target.value)}
                className="bg-[#0a0d14] border-zinc-800 h-11 text-white"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-zinc-400">Prochain n° de facture</Label>
              <Input
                value={form.nextFacture}
                onChange={(e) => update("nextFacture", e.target.value)}
                className="bg-[#0a0d14] border-zinc-800 h-11 text-white"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Conditions commerciales */}
      <Card className="bg-[#11151f] border-zinc-800">
        <CardContent className="p-6 space-y-4">
          <h3 className="text-base font-semibold text-white">Conditions commerciales</h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs text-zinc-400">Délai de paiement (jours)</Label>
              <Input
                value={form.delaiPaiement}
                onChange={(e) => update("delaiPaiement", e.target.value)}
                className="bg-[#0a0d14] border-zinc-800 h-11 text-white"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-zinc-400">Validité des devis (jours)</Label>
              <Input
                value={form.validiteDevis}
                onChange={(e) => update("validiteDevis", e.target.value)}
                className="bg-[#0a0d14] border-zinc-800 h-11 text-white"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs text-zinc-400">IBAN</Label>
              <Input
                value={form.iban}
                onChange={(e) => update("iban", e.target.value)}
                className="bg-[#0a0d14] border-zinc-800 h-11 text-white"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-zinc-400">BIC</Label>
              <Input
                value={form.bic}
                onChange={(e) => update("bic", e.target.value)}
                className="bg-[#0a0d14] border-zinc-800 h-11 text-white"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-zinc-400">Mention de pénalités de retard</Label>
            <textarea
              value={form.mentionPenalites}
              onChange={(e) => update("mentionPenalites", e.target.value)}
              className="w-full min-h-24 bg-[#0a0d14] border border-zinc-800 rounded-lg p-3 text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#00c5cb]"
            />
            <p className="text-[11px] text-zinc-500">Laisser vide pour utiliser la mention légale par défaut.</p>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-zinc-400">Pied de page des documents</Label>
            <textarea
              value={form.piedDePage}
              onChange={(e) => update("piedDePage", e.target.value)}
              className="w-full min-h-24 bg-[#0a0d14] border border-zinc-800 rounded-lg p-3 text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#00c5cb]"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-zinc-400">Conditions générales</Label>
            <textarea
              value={form.conditionsGenerales}
              onChange={(e) => update("conditionsGenerales", e.target.value)}
              className="w-full min-h-24 bg-[#0a0d14] border border-zinc-800 rounded-lg p-3 text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#00c5cb]"
            />
          </div>
        </CardContent>
      </Card>

      <p className="text-[11px] text-zinc-500 px-1">
        Ces mentions sont pré-configurées comme aide à la saisie. Vous restez responsable de leur conformité à votre situation fiscale : faites-les valider par votre comptable.
      </p>

      <div className="flex justify-end pt-1">
        <button
          type="button"
          onClick={handleSave}
          className="inline-flex items-center gap-2 rounded-lg bg-[#00c5cb] px-5 py-2.5 text-sm font-semibold text-[#0a0d14] hover:bg-[#00b2b8] transition-colors"
        >
          <FloppyDisk size={16} weight="bold" />
          Enregistrer
        </button>
      </div>
    </div>
  )
}
