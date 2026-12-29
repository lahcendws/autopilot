"use client"

import { useState } from "react"
import { HardDrive, UploadSimple, DownloadSimple, FileArrowDown, Warning } from "@phosphor-icons/react"
import { Card, CardContent } from "@/components/ui/card"
import { useToast } from "@/components/ui/toast"

export function MesDonneesTab() {
  const { toast } = useToast()
  const [showDeleteModal, setShowDeleteModal] = useState(false)

  const handleAction = (msg: string) => {
    toast({ title: "Action", description: msg, variant: "info" })
  }

  return (
    <div className="space-y-6 max-w-3xl">
      {/* 1. Espace de stockage */}
      <Card className="bg-[#11151f] border-zinc-800">
        <CardContent className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <HardDrive size={18} className="text-zinc-400" />
              Espace de stockage
            </h3>
            <span className="text-xs text-zinc-400 font-medium">0 %</span>
          </div>
          <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden">
            <div className="h-full bg-[#00c5cb]" style={{ width: "0%" }} />
          </div>
          <p className="text-xs text-zinc-500">0 o utilisés sur 10 Go</p>
        </CardContent>
      </Card>

      {/* 2. Importer depuis un fichier */}
      <Card className="bg-[#11151f] border-zinc-800">
        <CardContent className="p-6 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <UploadSimple size={18} className="text-zinc-400" />
              Importer depuis un fichier
            </h3>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
              Reprenez un fichier existant — export d&apos;un autre logiciel, tableur, carnet d&apos;adresses. Les colonnes sont reconnues automatiquement et rien n&apos;est écrit avant votre validation.
            </p>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => handleAction("Import Clients")}
              className="rounded-lg border border-zinc-800 bg-[#151a26] px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 transition-colors flex items-center gap-2"
            >
              Clients
            </button>
            <button
              type="button"
              onClick={() => handleAction("Import Véhicules")}
              className="rounded-lg border border-zinc-800 bg-[#151a26] px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 transition-colors flex items-center gap-2"
            >
              Véhicules
            </button>
          </div>
        </CardContent>
      </Card>

      {/* 3. Export CSV */}
      <Card className="bg-[#11151f] border-zinc-800">
        <CardContent className="p-6 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <DownloadSimple size={18} className="text-zinc-400" />
              Export CSV
            </h3>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
              Fichiers séparés par point-virgule, encodés en UTF-8 : ouvrables directement dans Excel et LibreOffice.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {[
              { label: "Clients", key: "clients" },
              { label: "Véhicules", key: "vehicules" },
              { label: "Interventions", key: "interventions" },
              { label: "Factures", key: "factures" },
              { label: "Dépenses", key: "depenses" },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => handleAction(`Export ${item.label}`)}
                className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-[#151a26] px-4 py-3 text-xs font-semibold text-white hover:bg-zinc-800 transition-colors text-left"
              >
                <DownloadSimple size={16} className="text-zinc-400" />
                {item.label}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 4. Sauvegarde complète */}
      <Card className="bg-[#11151f] border-zinc-800">
        <CardContent className="p-6 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <FileArrowDown size={18} className="text-zinc-400" />
              Sauvegarde complète
            </h3>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
              Un fichier JSON contenant l&apos;intégralité de vos données. Conservez-le en lieu sûr.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleAction("Téléchargement JSON")}
            className="rounded-lg border border-zinc-800 bg-[#151a26] px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 transition-colors flex items-center gap-2"
          >
            <FileArrowDown size={16} className="text-zinc-400" />
            Télécharger la sauvegarde JSON
          </button>
        </CardContent>
      </Card>

      {/* 5. Zone dangereuse */}
      <Card className="bg-[#11151f] border-red-900/50">
        <CardContent className="p-6 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-red-400 flex items-center gap-2">
              <Warning size={18} />
              Zone dangereuse
            </h3>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
              La suppression de l&apos;entreprise efface définitivement clients, véhicules, interventions, factures et photos. Cette action est irréversible : exportez vos données avant.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowDeleteModal(true)}
            className="rounded-lg bg-red-600/20 border border-red-500/30 px-4 py-2.5 text-xs font-semibold text-red-400 hover:bg-red-600/30 transition-colors flex items-center gap-2"
          >
            <Warning size={16} />
            Supprimer mon entreprise
          </button>
        </CardContent>
      </Card>
    </div>
  )
}
