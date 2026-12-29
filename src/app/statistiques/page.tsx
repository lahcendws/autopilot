import { AppShell, ModulePlaceholder } from "@/components/layout/app-shell"

export default function StatistiquesPage() {
  return (
    <AppShell
      title="Statistiques"
      breadcrumb={[{ label: "Accueil", href: "/" }, { label: "Statistiques" }]}
    >
      <ModulePlaceholder moduleName="Statistiques" />
    </AppShell>
  )
}