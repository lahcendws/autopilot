"use client"

import { useMemo, useState } from "react"
import { FloppyDisk } from "@phosphor-icons/react"

import { Card, CardContent } from "@/components/ui/card"

type Template = {
  key: string
  title: string
  body: string
}

const VARIABLES = [
  "client_prenom",
  "client_nom",
  "client_societe",
  "entreprise_nom",
  "entreprise_telephone",
  "date",
  "date_longue",
  "heure",
  "jour_semaine",
  "vehicule",
  "immatriculation",
  "prestations",
]

const SAMPLE: Record<string, string> = {
  client_prenom: "Julie",
  client_nom: "Dupont",
  client_societe: "ABCD",
  entreprise_nom: "lapastequeAutoDrive",
  entreprise_telephone: "06 12 34 56 87",
  date: "mardi 29 décembre 2026",
  date_longue: "mardi 29 décembre 2026",
  heure: "12 h 34",
  jour_semaine: "mardi",
  vehicule: "Peugeot 208",
  immatriculation: "AB-123-CD",
  prestations: "Lavage complet",
}

const DEFAULT_TEMPLATES: Template[] = [
  {
    key: "confirmation",
    title: "Confirmation de rendez-vous",
    body:
      "Bonjour {{client_prenom}} 👋 C'est {{entreprise_nom}}. Votre rendez-vous est confirmé le {{date}} à {{heure}} — {{prestations}} sur votre {{vehicule}} ({{immatriculation}}). Adresse : {{adresse}}. À très vite !",
  },
  {
    key: "rappel",
    title: "Rappel de rendez-vous (J-1)",
    body:
      "Bonjour {{client_prenom}}, petit rappel : nous avons rendez-vous demain ({{date}}) à {{heure}} pour {{prestations}} sur votre {{vehicule}} ({{immatriculation}}). Merci de me confirmer 👋 — {{entreprise_nom}}",
  },
  {
    key: "en-route",
    title: "En route",
    body:
      "Bonjour {{client_prenom}}, je suis en route, j'arrive dans une quinzaine de minutes. — {{entreprise_nom}}",
  },
  {
    key: "terminee",
    title: "Prestation terminée",
    body:
      "{{client_prenom}}, votre {{vehicule}} est prête ✨ Voici les photos avant/après : {{lien_photos}}. Montant : {{montant_ttc}}. Merci de votre confiance ! — {{entreprise_nom}}",
  },
  {
    key: "avis",
    title: "Demande d'avis",
    body:
      "Bonjour {{client_prenom}}, j'espère que le résultat vous a plu ! Un avis Google m'aiderait énormément 🙏 {{lien_avis_google}} — {{entreprise_nom}}",
  },
  {
    key: "devis",
    title: "Envoi de devis",
    body:
      "Bonjour {{client_prenom}}, voici votre devis {{numero_devis}} d'un montant de {{montant_ttc}}, valable jusqu'au {{date_echeance}}. Dites-moi si ça vous convient !",
  },
  {
    key: "relance-facture",
    title: "Relance de facture",
    body:
      "Bonjour {{client_prenom}}, sauf erreur de ma part, la facture {{numero_facture}} de {{montant_ttc}} reste en attente de règlement (échéance {{date_echeance}}). Merci de votre retour 👋 — {{entreprise_nom}}",
  },
  {
    key: "relance-client",
    title: "Relance client inactif",
    body:
      "Bonjour {{client_prenom}}, cela fait un moment que votre {{vehicule}} n'a pas eu droit à un bon nettoyage 🚗 Je vous propose un créneau cette semaine si vous le souhaitez. — {{entreprise_nom}}",
  },
]

function renderPreview(body: string): string {
  return body.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (match, name: string) => SAMPLE[name] ?? match)
}

export function MessagesTab() {
  const [templates, setTemplates] = useState<Template[]>(DEFAULT_TEMPLATES)
  const [savedKeys, setSavedKeys] = useState<Record<string, boolean>>({})
  const [activeKey, setActiveKey] = useState<string>("confirmation")
  const [cursor, setCursor] = useState<number | null>(null)

  const active = useMemo(
    () => templates.find((t) => t.key === activeKey) ?? templates[0],
    [templates, activeKey],
  )

  const updateBody = (key: string, value: string) => {
    setTemplates((prev) => prev.map((t) => (t.key === key ? { ...t, body: value } : t)))
    setSavedKeys((prev) => ({ ...prev, [key]: false }))
  }

  const insertVariable = (variable: string) => {
    const token = `{{${variable}}}`
    setTemplates((prev) =>
      prev.map((t) => {
        if (t.key !== active.key) return t
        if (cursor === null || cursor < 0 || cursor > t.body.length) {
          return { ...t, body: `${t.body}${token}` }
        }
        const next = t.body.slice(0, cursor) + token + t.body.slice(cursor)
        setCursor(cursor + token.length)
        return { ...t, body: next }
      }),
    )
    setSavedKeys((prev) => ({ ...prev, [active.key]: false }))
  }

  const save = (key: string) => {
    setSavedKeys((prev) => ({ ...prev, [key]: true }))
  }

  return (
    <div className="max-w-3xl">
      <h2 className="text-2xl font-semibold text-white mb-1">Messages WhatsApp</h2>
      <p className="text-sm text-zinc-400 mb-6">
        Ces messages s&apos;ouvrent depuis votre WhatsApp, prêts à envoyer. Les variables entre accolades sont remplacées automatiquement ; une variable sans valeur disparaît.
      </p>

      <div className="space-y-5">
        {templates.map((template) => {
          const isActive = template.key === activeKey
          const hasPreview = template.body.trim().length > 0
          return (
            <Card key={template.key} className="bg-[#11151f] border-zinc-800">
              <CardContent className="p-5 space-y-4">
                <h3 className="text-base font-semibold text-white">{template.title}</h3>

                <textarea
                  value={template.body}
                  onFocus={() => setActiveKey(template.key)}
                  onChange={(e) => updateBody(template.key, e.target.value)}
                  onSelect={(e) => {
                    setActiveKey(template.key)
                    setCursor(e.currentTarget.selectionStart)
                  }}
                  rows={4}
                  className="w-full resize-y rounded-xl border border-zinc-800 bg-[#0a0d14] p-3 text-sm text-zinc-100 focus:outline-none focus:ring-1 focus:ring-[#00c5cb]"
                />

                <div className="flex flex-wrap gap-2">
                  {VARIABLES.map((variable) => (
                    <button
                      type="button"
                      key={variable}
                      onClick={() => {
                        setActiveKey(template.key)
                        insertVariable(variable)
                      }}
                      className="rounded-md bg-zinc-800/70 px-2 py-1 text-[11px] font-mono text-zinc-300 hover:bg-zinc-700 hover:text-white transition-colors"
                    >
                      {`{{${variable}}}`}
                    </button>
                  ))}
                </div>

                {hasPreview && (
                  <div className="rounded-xl border border-zinc-800 bg-[#0a0d14] p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 mb-2">
                      Aperçu
                    </p>
                    <p className="text-sm text-zinc-200 whitespace-pre-wrap break-words">
                      {renderPreview(template.body)}
                    </p>
                  </div>
                )}

                <div className="flex items-center justify-end gap-3">
                  {savedKeys[template.key] && (
                    <span className="text-xs text-[#00c5cb]">Enregistré</span>
                  )}
                  <button
                    type="button"
                    onClick={() => save(template.key)}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#00c5cb] px-4 py-2 text-xs font-semibold text-[#0a0d14] hover:bg-[#00b2b8] transition-colors"
                  >
                    <FloppyDisk size={16} weight="bold" />
                    Enregistrer
                  </button>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
