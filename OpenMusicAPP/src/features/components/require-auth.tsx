import { useEffect, useState, type ReactNode } from "react"
import { Navigate } from "react-router-dom"
import { clearSession, getCurrentUser, hasSession } from "@/lib/auth"

export function RequireAuth({ children }: { children: ReactNode }) {
    const [status, setStatus] = useState<"checking" | "valid" | "invalid">("checking")
    useEffect(() => {
        let active = true
        if (!hasSession()) { setStatus("invalid"); return }
        getCurrentUser().then(() => { if (active) setStatus("valid") }).catch(() => { clearSession(); if (active) setStatus("invalid") })
        return () => { active = false }
    }, [])
    if (status === "checking") return <div className="grid min-h-[100dvh] place-items-center text-sm text-zinc-500">Validando sua sessão…</div>
    if (status === "invalid") return <Navigate to="/login" replace/>
    return <>{children}</>
}

export default RequireAuth
