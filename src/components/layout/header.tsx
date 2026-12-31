"use client"

import { useEffect, useState } from "react"
import { MagnifyingGlass, Bell, Plus, CaretRight } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { MobileNavToggle } from "@/components/layout/sidebar"
import { cn } from "cn"
import { createClient } from "@/lib/supabase/client"

export interface HeaderProps {
  title: string
  breadcrumb?: { label: string; href?: string }[]
  primaryAction?: {
    label: string
    onClick?: () => void
    disabled?: boolean
  }
}

export function Header({ title, breadcrumb, primaryAction }: HeaderProps) {
  const [query, setQuery] = useState("")
  const [userEmail, setUserEmail] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true
    async function loadSession() {
      try {
        const supabase = createClient()
        const { data: { session } } = await supabase.auth.getSession()
        if (mounted) {
          setUserEmail(session?.user?.email ?? null)
          setLoading(false)
        }
      } catch {
        if (mounted) setLoading(false)
      }
    }
    loadSession()
    return () => { mounted = false }
  }, [])

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-zinc-200 bg-white px-4 md:px-6">
      <MobileNavToggle onOpen={() => window.dispatchEvent(new Event("detailflow:open-nav"))} />

      <div className="min-w-0 flex-1">
        {breadcrumb && breadcrumb.length > 0 && (
          <nav aria-label="Fil d'Ariane" className="mb-0.5 hidden items-center gap-1 text-xs text-zinc-500 sm:flex">
            {breadcrumb.map((item, i) => (
              <span key={item.label} className="flex items-center gap-1">
                {i > 0 && <CaretRight size={10} aria-hidden />}
                {item.href ? (
                  <a href={item.href} className="hover:text-zinc-700 hover:underline">
                    {item.label}
                  </a>
                ) : (
                  <span className="text-zinc-400">{item.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        <h1 className="truncate text-base font-semibold text-zinc-900 md:text-lg">{title}</h1>
      </div>

      <div className="relative hidden md:block">
        <MagnifyingGlass
          size={15}
          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400"
          aria-hidden
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher un client, un véhicule…"
          aria-label="Rechercher"
          disabled
          title="Recherche bientôt disponible"
          className="h-8 w-52 rounded-md border border-zinc-200 bg-zinc-50 pl-8 pr-3 text-sm text-zinc-700 placeholder:text-zinc-400 disabled:cursor-not-allowed disabled:opacity-60 lg:w-64"
        />
      </div>

      <button
        type="button"
        disabled
        title="Notifications bientôt disponibles"
        aria-label="Notifications (bientôt disponible)"
        className="relative flex size-9 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Bell size={17} aria-hidden />
        <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-[#2dd4bf] text-[10px] font-semibold text-[#0f1e33]">
          3
        </span>
      </button>

      {!loading && userEmail && (
        <div className="flex items-center gap-2">
          <div className="hidden md:flex flex-col items-end gap-0.5">
            <span className="text-xs font-medium text-zinc-900">{userEmail}</span>
          </div>
        </div>
      )}

      {primaryAction && (
        <Button
          size="sm"
          onClick={primaryAction.onClick}
          disabled={primaryAction.disabled}
          className={cn("bg-[#0f9488] text-white hover:bg-[#0f1e33]")}
        >
          <Plus size={14} weight="bold" data-icon="inline-start" aria-hidden />
          {primaryAction.label}
        </Button>
      )}
    </header>
  )
}