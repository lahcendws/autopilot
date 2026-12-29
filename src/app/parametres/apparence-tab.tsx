"use client"

import { useState } from "react"
import { FloppyDisk, Eyedropper, Check } from "@phosphor-icons/react"
import { Card, CardContent } from "@/components/ui/card"
import { useToast } from "@/components/ui/toast"

type ThemeOption = {
  id: string
  label: string
  icon: React.ReactNode
}

function SunIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  )
}

function MoonIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  )
}

function HalfIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" />
    </svg>
  )
}

function MonitorIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </svg>
  )
}

const THEMES: ThemeOption[] = [
  { id: "light", label: "Clair", icon: <SunIcon /> },
  { id: "dark", label: "Sombre", icon: <MoonIcon /> },
  { id: "white", label: "Blanc", icon: <HalfIcon /> },
  { id: "system", label: "Système", icon: <MonitorIcon /> },
]

const SWATCHES = [
  "#20484F",
  "#25605E",
  "#1B8875",
  "#2E6F4E",
  "#A64B1E",
  "#C05A22",
  "#7D2B5B",
  "#571E9B",
  "#2E3A52",
  "#2F4157",
  "#8C2F31",
  "#474747",
]

export function ApparenceTab() {
  const { toast } = useToast()
  const [theme, setTheme] = useState("dark")
  const [primaryColor, setPrimaryColor] = useState("#20484F")

  const handleSave = () => {
    toast({ title: "Apparence", description: "Paramètres enregistrés", variant: "success" })
  }

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Thème de l'interface */}
      <Card className="bg-[#11151f] border-zinc-800">
        <CardContent className="p-6 space-y-5">
          <div>
            <h3 className="text-base font-semibold text-white">Thème de l&apos;interface</h3>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
              Réglage personnel, mémorisé sur cet appareil. Il ne suit pas votre compte : vous pouvez préférer le sombre sur le téléphone et le clair à l&apos;atelier.
            </p>
          </div>

          <div className="grid grid-cols-4 gap-3">
            {THEMES.map((option) => {
              const active = theme === option.id
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setTheme(option.id)}
                  className={[
                    "flex flex-col items-center justify-center gap-2 rounded-xl border p-4 transition-colors",
                    active
                      ? "border-[#00c5cb] bg-[#102434] text-white"
                      : "border-zinc-800 bg-[#151a26] text-zinc-500 hover:border-zinc-700 hover:text-zinc-300",
                  ].join(" ")}
                >
                  <span className={active ? "text-[#00c5cb]" : "text-zinc-400"}>{option.icon}</span>
                  <span className="text-sm font-medium">{option.label}</span>
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Couleur de vos documents */}
      <Card className="bg-[#11151f] border-zinc-800">
        <CardContent className="p-6 space-y-5">
          <div>
            <h3 className="text-base font-semibold text-white">Couleur de vos documents</h3>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
              Elle s&apos;applique à vos devis, factures et bons d&apos;intervention. L&apos;interface du logiciel garde sa propre identité : ce sont deux choses distinctes.
            </p>
          </div>

          {/* Aperçu */}
          <div
            className="rounded-xl px-6 py-5 flex items-center justify-between"
            style={{ backgroundColor: primaryColor }}
          >
            <span className="text-lg font-bold text-white">lapastequeAutoDrive</span>
            <span className="text-sm text-white/85">FAC-2026-0001</span>
          </div>

          <p className="text-xs text-zinc-400">
            Encre calculée automatiquement : <span className="text-white font-medium">blanc</span>, contraste <span className="text-white font-medium">9,99:1</span> (AAA).
          </p>

          {/* Palette */}
          <div className="flex flex-wrap gap-3">
            {SWATCHES.map((color) => {
              const active = primaryColor.toLowerCase() === color.toLowerCase()
              return (
                <button
                  key={color}
                  type="button"
                  onClick={() => setPrimaryColor(color)}
                  aria-label={`Couleur ${color}`}
                  className={[
                    "size-10 rounded-lg flex items-center justify-center transition-transform",
                    active ? "ring-2 ring-[#00c5cb] ring-offset-2 ring-offset-[#11151f]" : "hover:scale-105",
                  ].join(" ")}
                  style={{ backgroundColor: color }}
                >
                  {active && <Check size={16} weight="bold" className="text-white" />}
                </button>
              )
            })}
          </div>

          {/* Pipette + champ */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="size-11 rounded-lg border border-zinc-800 bg-[#151a26] flex items-center justify-center text-zinc-400 hover:text-white transition-colors"
              title="Choisir une couleur"
            >
              <Eyedropper size={18} />
            </button>
            <input
              value={primaryColor}
              onChange={(e) => setPrimaryColor(e.target.value)}
              className="h-11 flex-1 max-w-xs rounded-lg border border-zinc-800 bg-[#0a0d14] px-4 text-sm font-mono text-white focus:outline-none focus:ring-1 focus:ring-[#00c5cb]"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-2 rounded-lg bg-[#00c5cb] px-5 py-2.5 text-sm font-semibold text-[#0a0d14] hover:bg-[#00b2b8] transition-colors"
            >
              <FloppyDisk size={16} weight="bold" />
              Enregistrer
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
