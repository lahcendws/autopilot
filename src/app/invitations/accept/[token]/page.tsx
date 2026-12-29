"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { CheckCircle, ExclamationMark } from "@phosphor-icons/react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useToast } from "@/components/ui/toast"

export default function AcceptInvitationPage({
  params,
}: {
  params: Promise<{ token: string }> | { token: string }
}) {
  const router = useRouter()
  const { toast } = useToast()
  const supabase = createClient()
  const [token, setToken] = useState<string | null>(null)
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle")
  const [errorMessage, setErrorMessage] = useState("")

  useEffect(() => {
    ;(async () => {
      const resolved = await Promise.resolve(params)
      setToken(resolved.token)
    })()
  }, [params])

  const searchToken =
    typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("token") : null
  const effectiveToken = token ?? searchToken ?? null

  useEffect(() => {
    if (!effectiveToken) return
    async function accept() {
      setStatus("loading")
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.user) {
        setStatus("error")
        setErrorMessage(
          "Veuillez vous connecter (ou créer un compte) pour accepter cette invitation.",
        )
        return
      }
      const res = await fetch("/api/invitations/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: effectiveToken }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setStatus("error")
        setErrorMessage(json.error || "Impossible d'accepter l'invitation.")
        return
      }
      setStatus("success")
      toast({
        title: "Invitation acceptée",
        description: `Vous avez rejoint l'entreprise avec le rôle ${json.invitation?.role}.`,
        variant: "success",
      })
      setTimeout(() => router.push("/parametres?tab=quipe"), 1200)
    }
    accept()
  }, [effectiveToken, router, toast, supabase])

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 p-4">
      <Card className="w-full max-w-md">
        {status === "loading" && (
          <>
            <CardHeader>
              <CardTitle>Acceptation de l'invitation…</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-2">
              <p className="text-sm text-zinc-500">Vérification en cours…</p>
            </CardContent>
          </>
        )}
        {status === "error" && (
          <>
            <CardHeader>
              <CardTitle className="text-red-500">
                <ExclamationMark size={24} className="mr-2" />
                Impossible d'accepter
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-zinc-600">{errorMessage}</p>
              {!errorMessage.includes("connecter") && (
                <Button onClick={() => window.location.reload()}>
                  Réessayer
                </Button>
              )}
            </CardContent>
          </>
        )}
        {status === "success" && (
          <>
            <CardHeader>
              <CardTitle className="text-[#00c5cb]">
                <CheckCircle size={24} className="mr-2" />
                Invitation acceptée
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-zinc-600">
                Vous avez rejoint l'entreprise. Votre rôle vous a été attribué
                et ne peut plus être modifié par vous-même.
              </p>
              <Button onClick={() => router.push("/parametres?tab=quipe")}>
                Accéder à l'équipe
              </Button>
            </CardContent>
          </>
        )}
        {status === "idle" && effectiveToken && (
          <>
            <CardHeader>
              <CardTitle>Acceptation de l'invitation</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-zinc-600">
                Vérification de l'invitation et affectation de votre rôle…
              </p>
            </CardContent>
          </>
        )}
      </Card>
    </div>
  )
}
