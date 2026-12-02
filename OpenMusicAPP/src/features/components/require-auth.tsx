import { useEffect, useState, type ReactNode } from "react"
import { Navigate } from "react-router-dom"
import { clearSession, getCurrentUser, hasSession } from "@/lib/auth"

/** Guarda rotas protegidas validando o token JWT com a API antes de renderizar o conteúdo. */
export function RequireAuth({ children }: { children: ReactNode }) {
    const [status, setStatus] = useState<"checking" | "valid" | "invalid">(() =>
        hasSession() ? "checking" : "invalid",
    )

    useEffect(() => {
        if (!hasSession()) return
        let active = true

        getCurrentUser()
            .then(() => {
                if (active) setStatus("valid")
            })
            .catch(() => {
                clearSession()
                if (active) setStatus("invalid")
            })

        return () => {
            active = false
        }
    }, [])

    if (status === "checking") {
        return <div className="grid min-h-[100dvh] place-items-center text-sm text-zinc-500">Validando sua sessão…</div>
    }
    if (status === "invalid") {
        return <Navigate to="/login" replace />
    }
    return <>{children}</>
}

export default RequireAuth
