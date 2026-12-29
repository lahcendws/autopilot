"use client"

import { useEffect, useState } from "react"
import { Hammer } from "@phosphor-icons/react"
import { Sidebar } from "@/components/layout/sidebar"
import { Header } from "@/components/layout/header"

export interface AppShellProps {
  title: string
  breadcrumb?: { label: string; href?: string }[]
  primaryAction?: {
    label: string
    onClick?: () => void
    disabled?: boolean
  }
  children: React.ReactNode
}

export function AppShell({
  title,
  breadcrumb,
  primaryAction,
  children,
}: AppShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)

  useEffect(() => {
    const handler = () => setSidebarOpen(true)
    window.addEventListener("detailflow:open-nav", handler)
    return () => window.removeEventListener("detailflow:open-nav", handler)
  }, [])

  return (
    <div className="flex min-h-screen bg-zinc-50 text-zinc-900">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          title={title}
          breadcrumb={breadcrumb}
          primaryAction={primaryAction}
        />

        <main className="flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  )
}

export interface ModulePlaceholderProps {
  moduleName: string
}

export function ModulePlaceholder({ moduleName }: ModulePlaceholderProps) {
  return (
    <section className="flex flex-col items-center justify-center rounded-lg border border-zinc-200 bg-white px-6 py-16 text-center">
      <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-zinc-100">
        <Hammer size={26} className="text-zinc-400" aria-hidden />
      </div>
      <h2 className="text-lg font-semibold">Module en préparation</h2>
      <p className="mt-2 max-w-md text-sm text-zinc-500">
        Le module <span className="font-medium text-zinc-700">{moduleName}</span> n&apos;est
        pas encore disponible. Il sera livré dans une prochaine étape de la
        feuille de route.
      </p>
      <p className="mt-4 text-xs text-zinc-400">
        Donn&eacute;es de d&eacute;monstration &mdash; aucune donnée réelle n&apos;est chargée.
      </p>
    </section>
  )
}