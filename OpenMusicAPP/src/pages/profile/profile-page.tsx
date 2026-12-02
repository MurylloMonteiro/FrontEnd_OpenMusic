import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { ChevronRight, CircleHelp, Settings } from "lucide-react"
import { getCurrentUser, type AuthUser } from "@/lib/auth"
import { MusicLayout } from "@/features/components/music-layout"

/** Resumo do perfil com atalhos para edição da conta e configurações. */
export function ProfilePage() {
    const navigate = useNavigate()
    const [user, setUser] = useState<AuthUser | null>(null)
    const [error, setError] = useState("")

    useEffect(() => {
        let active = true
        getCurrentUser()
            .then(value => {
                if (active) setUser(value)
            })
            .catch(cause => {
                if (active) setError(cause instanceof Error ? cause.message : "Não foi possível carregar sua conta.")
            })

        return () => {
            active = false
        }
    }, [])

    return (
        <MusicLayout>
            <h1 className="mb-5 text-lg font-bold">Perfil</h1>

            {error && (
                <p role="alert" className="mb-4 rounded-xl bg-red-950/50 p-3 text-xs text-red-300">
                    {error}
                </p>
            )}

            <button
                onClick={() => navigate("/account")}
                className="mb-5 flex w-full items-center gap-3 rounded-xl bg-[#1c1c1e] p-3 text-left"
            >
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-orange-700 text-xs font-bold">
                    {user?.name.slice(0, 2).toUpperCase() || "…"}
                </div>
                <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">{user?.name || "Carregando conta…"}</p>
                    <p className="truncate text-xs text-zinc-500">{user?.email ?? ""}</p>
                </div>
                <ChevronRight size={16} />
            </button>

            <button
                onClick={() => navigate("/settings")}
                className="flex w-full items-center gap-3 rounded-xl bg-[#1c1c1e] p-3 text-sm"
            >
                <Settings size={17} /> Configurações <ChevronRight size={16} className="ml-auto" />
            </button>

            <div className="mt-3 flex w-full items-center gap-3 rounded-xl bg-[#1c1c1e] p-3 text-sm text-zinc-300">
                <CircleHelp size={17} /> Ajuda
            </div>
        </MusicLayout>
    )
}

export default ProfilePage
