"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import React from "react"
import {
  SquaresFour,
  CalendarDots,
  WashingMachine,
  UsersThree,
  Car,
  SprayBottle,
  FileText,
  Receipt,
  TrendDown,
  GearSix,
  List,
  X,
  UserCircle,
  CaretDoubleLeft,
  Bell,
  BellSlash,
  Desktop,
  SidebarSimple,
  SignOut,
} from "@phosphor-icons/react"
import { cn } from "@/lib/utils"
import { signOut } from "@/app/_actions/sign-out"

export const NAV_ITEMS = [
  { label: "Tableau de bord", href: "/", icon: SquaresFour },
  { label: "Calendrier", href: "/calendrier", icon: CalendarDots },
  { label: "Interventions", href: "/interventions", icon: WashingMachine },
  { label: "Clients", href: "/clients", icon: UsersThree },
  { label: "Véhicules", href: "/vehicules", icon: Car },
  { label: "Prestations", href: "/prestations", icon: SprayBottle },
  { label: "Devis", href: "/devis", icon: FileText },
  { label: "Factures", href: "/factures", icon: Receipt },
  { label: "Dépenses", href: "/depenses", icon: TrendDown },
] as const

interface SidebarProps {
  open: boolean
  onClose: () => void
  collapsed: boolean
  onToggleCollapse: () => void
}

export function Sidebar({ open, onClose, collapsed, onToggleCollapse }: SidebarProps) {
  const pathname = usePathname()

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col bg-[#0b0f17] text-zinc-100 transition-all duration-200 border-r border-zinc-800/50",
          "lg:static lg:translate-x-0",
          collapsed ? "lg:w-16" : "lg:w-64",
          open ? "w-64 translate-x-0" : "w-64 -translate-x-full",
        )}
        aria-label="Navigation principale"
      >
        <div className="flex h-16 items-center px-6">
          <Link href="/" className="flex items-center gap-2.5 font-bold tracking-tight text-white text-lg" onClick={onClose}>
            <div className="grid grid-cols-2 gap-0.5">
              <div className="size-2 rounded-[2px] bg-[#00c5cb]" />
              <div className="size-2 rounded-[2px] bg-[#00c5cb]" />
              <div className="size-2 rounded-[2px] bg-[#00c5cb]" />
              <div className="size-2 rounded-[2px] bg-[#00c5cb]" />
            </div>
            {!collapsed && <span>AutoPilot</span>}
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-2 mt-2">
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onClose}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                      isActive
                        ? "bg-[#131c2a] font-medium text-white border border-zinc-800/80"
                        : "text-zinc-400 hover:bg-white/5 hover:text-white",
                    )}
                  >
                    <item.icon size={18} aria-hidden className={cn("shrink-0", isActive ? "text-[#00c5cb]" : "text-zinc-500")} />
                    {!collapsed && <span>{item.label}</span>}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="mt-auto p-3 space-y-4">
          <div className="space-y-1">
             <Link
                href="/parametres"
                onClick={onClose}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                  pathname.startsWith("/parametres")
                    ? "bg-[#131c2a] font-medium text-white border border-zinc-800/80"
                    : "text-zinc-400 hover:bg-white/5 hover:text-white",
                  collapsed && "justify-center px-0"
                )}
              >
                <GearSix size={18} className={cn("shrink-0", pathname.startsWith("/parametres") ? "text-[#00c5cb]" : "text-zinc-500")} />
                {!collapsed && <span>Paramètres</span>}
              </Link>
          </div>

          {!collapsed && (
            <div className="flex items-center justify-between px-3 text-zinc-500">
              <Bell size={18} className="hover:text-zinc-300 cursor-pointer" />
              <BellSlash size={18} className="hover:text-zinc-300 cursor-pointer" />
              <Desktop size={18} className="hover:text-zinc-300 cursor-pointer" />
              <SidebarSimple size={18} className="hover:text-zinc-300 cursor-pointer" />
            </div>
          )}

          <div className="rounded-xl border border-zinc-800/80 bg-[#111622]/50 p-3">
             <div className="flex items-center gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#00c5cb] text-white font-bold text-sm">
                  D
                </div>
                {!collapsed && (
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-white">difebo3069@obcma.com</p>
                    <p className="text-[10px] text-zinc-500 font-medium">Propriétaire</p>
                  </div>
                )}
             </div>
          </div>

          <button
            className={cn(
              "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-zinc-400 hover:bg-white/5 hover:text-white transition-colors",
              collapsed && "justify-center px-0"
            )}
            onClick={async () => {
              await signOut()
              window.location.href = "/"
            }}
          >
            <SignOut size={18} className="shrink-0 text-zinc-500" />
            {!collapsed && <span>Se déconnecter</span>}
          </button>
        </div>
      </aside>
    </>
  )
}

export function MobileNavToggle({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex size-9 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-700 lg:hidden"
      aria-label="Ouvrir la navigation"
    >
      <List size={18} aria-hidden />
    </button>
  )
}