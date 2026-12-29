"use client"

import { useState } from "react"
import { Check, Copy, ArrowSquareOut } from "@phosphor-icons/react"
import { Card, CardContent } from "@/components/ui/card"
import { useToast } from "@/components/ui/toast"

export function AbonnementTab() {
  const { toast } = useToast()
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("monthly")

  const handleCopy = () => {
    navigator.clipboard.writeText("76727CB5")
    toast({ title: "Copié", description: "Code de parrainage copié dans le presse-papier", variant: "success" })
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {/* 1. Votre abonnement / Status Card */}
      <Card className="bg-[#11151f] border-zinc-800">
        <CardContent className="p-6 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800 pb-6">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Votre abonnement</span>
              <div className="flex items-center gap-3 mt-1">
                <h2 className="text-2xl font-bold text-white">Starter</h2>
                <span className="rounded-md bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 text-xs font-semibold text-amber-400">
                  Essai &bull; 10 jours restants
                </span>
              </div>
            </div>
            <div className="flex items-center bg-[#151a26] p-1 rounded-xl border border-zinc-800">
              <button
                type="button"
                onClick={() => setBillingCycle("monthly")}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
                  billingCycle === "monthly" ? "bg-[#00c5cb] text-[#0a0d14]" : "text-zinc-400 hover:text-white"
                }`}
              >
                Mensuel
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle("annual")}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
                  billingCycle === "annual" ? "bg-[#00c5cb] text-[#0a0d14]" : "text-zinc-400 hover:text-white"
                }`}
              >
                Annuel — deux mois offerts
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Utilisateurs</p>
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-bold text-white">1</span>
                <span className="text-sm text-zinc-500">/ 3</span>
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Interventions / mois</p>
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-bold text-white">1</span>
                <span className="text-sm text-zinc-500">/ &infin;</span>
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Stockage</p>
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-bold text-white">0 o</span>
                <span className="text-sm text-zinc-500">/ 10 Go</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Plans Pricing Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Gratuit */}
        <Card className="bg-[#11151f] border-zinc-800 flex flex-col justify-between">
          <CardContent className="p-6 space-y-6 flex-1 flex flex-col justify-between">
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-bold text-white">Gratuit</h3>
                <p className="text-xs text-zinc-400 mt-1">Pour démarrer, sans limite de durée et sans carte bancaire.</p>
              </div>
              <div>
                <span className="text-3xl font-extrabold text-white">0 €</span>
                <span className="text-xs text-zinc-500"> / pour toujours</span>
              </div>
              <div className="space-y-2.5 pt-2 border-t border-zinc-800/80 text-xs text-zinc-300">
                <div className="flex items-center gap-2"><Check size={14} className="text-[#00c5cb]" /> 1 utilisateur</div>
                <div className="flex items-center gap-2"><Check size={14} className="text-[#00c5cb]" /> 10 interventions par mois</div>
                <div className="flex items-center gap-2"><Check size={14} className="text-[#00c5cb]" /> 1 Go de stockage</div>
                <div className="flex items-center gap-2"><Check size={14} className="text-[#00c5cb]" /> Devis et factures PDF</div>
                <div className="flex items-center gap-2"><Check size={14} className="text-[#00c5cb]" /> Photos avant / après</div>
              </div>
            </div>
            <button
              type="button"
              className="w-full rounded-lg border border-zinc-700 bg-[#151a26] py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 transition-colors mt-6"
            >
              Revenir à l&apos;offre gratuite
            </button>
          </CardContent>
        </Card>

        {/* Starter (Current) */}
        <Card className="bg-[#11151f] border-[#00c5cb] relative flex flex-col justify-between ring-1 ring-[#00c5cb]">
          <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#00c5cb] text-[#0a0d14] text-[10px] font-bold uppercase tracking-wider px-3 py-0.5 rounded-full">
            Votre offre
          </div>
          <CardContent className="p-6 space-y-6 flex-1 flex flex-col justify-between pt-7">
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-bold text-white">Starter</h3>
                <p className="text-xs text-zinc-400 mt-1">Pour un indépendant ou une petite équipe. Interventions illimitées.</p>
              </div>
              <div>
                {billingCycle === "monthly" ? (
                  <div>
                    <span className="text-3xl font-extrabold text-white">29,99 €</span>
                    <span className="text-xs text-zinc-500"> / mois HT</span>
                  </div>
                ) : (
                  <div>
                    <span className="text-3xl font-extrabold text-white">24,99 €</span>
                    <span className="text-xs text-zinc-500"> / mois en annuel</span>
                    <p className="text-[11px] text-[#00c5cb] mt-1 font-medium">299,90 € HT, deux mois offerts</p>
                  </div>
                )}
              </div>
              <div className="space-y-2.5 pt-2 border-t border-zinc-800/80 text-xs text-zinc-300">
                <div className="flex items-center gap-2"><Check size={14} className="text-[#00c5cb]" /> 3 utilisateurs</div>
                <div className="flex items-center gap-2"><Check size={14} className="text-[#00c5cb]" /> Interventions illimitées</div>
                <div className="flex items-center gap-2"><Check size={14} className="text-[#00c5cb]" /> 10 Go de stockage</div>
                <div className="flex items-center gap-2"><Check size={14} className="text-[#00c5cb]" /> Devis et factures PDF</div>
                <div className="flex items-center gap-2"><Check size={14} className="text-[#00c5cb]" /> Photos avant / après</div>
                <div className="flex items-center gap-2"><Check size={14} className="text-[#00c5cb]" /> Votre logo sur les documents</div>
              </div>
            </div>
            <button
              type="button"
              disabled
              className="w-full rounded-lg bg-zinc-800 py-2.5 text-xs font-semibold text-zinc-400 cursor-not-allowed mt-6"
            >
              Offre en cours
            </button>
          </CardContent>
        </Card>

        {/* Pro */}
        <Card className="bg-[#11151f] border-zinc-800 flex flex-col justify-between">
          <CardContent className="p-6 space-y-6 flex-1 flex flex-col justify-between">
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-bold text-white">Pro</h3>
                <p className="text-xs text-zinc-400 mt-1">Pour un centre ou plusieurs techniciens. Tarifs négociés et facturation groupée.</p>
              </div>
              <div>
                {billingCycle === "monthly" ? (
                  <div>
                    <span className="text-3xl font-extrabold text-white">49,99 €</span>
                    <span className="text-xs text-zinc-500"> / mois HT</span>
                  </div>
                ) : (
                  <div>
                    <span className="text-3xl font-extrabold text-white">41,66 €</span>
                    <span className="text-xs text-zinc-500"> / mois en annuel</span>
                    <p className="text-[11px] text-[#00c5cb] mt-1 font-medium">499,90 € HT, deux mois offerts</p>
                  </div>
                )}
              </div>
              <div className="space-y-2.5 pt-2 border-t border-zinc-800/80 text-xs text-zinc-300">
                <div className="flex items-center gap-2"><Check size={14} className="text-[#00c5cb]" /> 10 utilisateurs</div>
                <div className="flex items-center gap-2"><Check size={14} className="text-[#00c5cb]" /> Interventions illimitées</div>
                <div className="flex items-center gap-2"><Check size={14} className="text-[#00c5cb]" /> 50 Go de stockage</div>
                <div className="flex items-center gap-2"><Check size={14} className="text-[#00c5cb]" /> Devis et factures PDF</div>
                <div className="flex items-center gap-2"><Check size={14} className="text-[#00c5cb]" /> Travail en équipe</div>
                <div className="flex items-center gap-2"><Check size={14} className="text-[#00c5cb]" /> Tarifs négociés par client</div>
              </div>
            </div>
            <button
              type="button"
              className="w-full rounded-lg bg-[#00c5cb] py-2.5 text-xs font-semibold text-[#0a0d14] hover:bg-[#00b2b8] transition-colors mt-6"
            >
              Choisir cette offre
            </button>
          </CardContent>
        </Card>

        {/* Enterprise */}
        <Card className="bg-[#11151f] border-zinc-800 flex flex-col justify-between">
          <CardContent className="p-6 space-y-6 flex-1 flex flex-col justify-between">
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-bold text-white">Enterprise</h3>
                <p className="text-xs text-zinc-400 mt-1">Plusieurs sites, volumes importants, accompagnement dédié.</p>
              </div>
              <div>
                <span className="text-3xl font-extrabold text-white">Sur devis</span>
              </div>
              <div className="space-y-2.5 pt-2 border-t border-zinc-800/80 text-xs text-zinc-300">
                <div className="flex items-center gap-2"><Check size={14} className="text-[#00c5cb]" /> Utilisateurs illimités</div>
                <div className="flex items-center gap-2"><Check size={14} className="text-[#00c5cb]" /> Interventions illimitées</div>
                <div className="flex items-center gap-2"><Check size={14} className="text-[#00c5cb]" /> 1 To de stockage</div>
                <div className="flex items-center gap-2"><Check size={14} className="text-[#00c5cb]" /> Support prioritaire</div>
                <div className="flex items-center gap-2"><Check size={14} className="text-[#00c5cb]" /> Multi-sites</div>
              </div>
            </div>
            <a
              href="mailto:contact@qlyo.fr?subject=Offre%20Enterprise"
              className="w-full rounded-lg border border-zinc-700 bg-[#151a26] py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 transition-colors flex items-center justify-center gap-2 mt-6"
            >
              Nous contacter <ArrowSquareOut size={14} />
            </a>
          </CardContent>
        </Card>
      </div>

      {/* 3. Parrainez un confrère */}
      <Card className="bg-[#11151f] border-zinc-800">
        <CardContent className="p-6 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-white">Parrainez un confrère</h3>
              <p className="text-xs text-zinc-400 mt-1">
                Un mois offert pour lui, un mois offert pour vous, dès son premier abonnement payant.
              </p>
            </div>
            <div className="flex items-center gap-3 bg-[#0a0d14] px-4 py-2.5 rounded-xl border border-zinc-800">
              <div>
                <span className="block text-[10px] uppercase font-bold text-zinc-500">Votre code</span>
                <span className="text-sm font-mono font-bold text-white tracking-widest">76727CB5</span>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="p-2 rounded-lg bg-zinc-800 text-zinc-300 hover:text-white transition-colors"
                title="Copier le code"
              >
                <Copy size={16} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-zinc-800">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Entreprises parrainées</span>
              <p className="text-xl font-bold text-white mt-1">0</p>
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Mois gagnés</span>
              <p className="text-xl font-bold text-white mt-1">0</p>
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">En attente</span>
              <p className="text-xl font-bold text-white mt-1">0</p>
            </div>
          </div>

          <p className="text-[11px] text-zinc-500 italic">
            Le mois est crédité au premier abonnement payant de votre filleul, pas à son inscription — il est déduit de votre facture suivante.
          </p>
        </CardContent>
      </Card>

      {/* Footer stripe info */}
      <p className="text-[11px] text-zinc-500 text-center px-4 leading-relaxed">
        Aucune donnée bancaire ne transite par <span className="text-zinc-400 font-semibold">QLYO</span>. Le paiement est traité par Stripe. Vous pouvez résilier à tout moment : l’accès reste ouvert jusqu’au terme de la période réglée, puis passe en lecture seule. L’export de vos données reste possible en permanence.
      </p>
    </div>
  )
}
