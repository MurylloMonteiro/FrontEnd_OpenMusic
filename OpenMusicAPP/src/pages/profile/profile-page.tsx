import { useEffect, useState } from "react"
import { Disc3, ListMusic, LogOut, Mail, UserRound } from "lucide-react"
import { clearSession, getCurrentUser, type AuthUser } from "@/lib/auth"
import { useNavigate } from "react-router-dom"
import { getPlaylists, type ApiPlaylist } from "@/lib/openMusicApi"
import { MusicLayout } from "@/features/components/music-layout"

/** Exibe os dados básicos da conta autenticada. */
export function ProfilePage() {
    const navigate = useNavigate()
    const [user, setUser] = useState<AuthUser | null>(null)
    const [playlists, setPlaylists] = useState<ApiPlaylist[] | null>(null)
    const [error, setError] = useState("")
    const [playlistError, setPlaylistError] = useState("")

    useEffect(() => {
        let active = true
        getCurrentUser()
            .then(value => {
                if (active) setUser(value)
            })
            .catch(cause => {
                if (active) setError(cause instanceof Error ? cause.message : "Não foi possível carregar sua conta.")
            })

        getPlaylists()
            .then(value => {
                if (active) setPlaylists(value)
            })
            .catch(cause => {
                if (active) setPlaylistError(cause instanceof Error ? cause.message : "Não foi possível carregar suas playlists.")
            })

        return () => {
            active = false
        }
    }, [])

    const initials = user?.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase() || "…"

    return (
        <MusicLayout>
            <div className="mx-auto max-w-3xl">
                <header className="mb-7 flex min-w-0 items-start justify-between gap-3 sm:items-end sm:gap-4">
                    <div className="min-w-0 flex-1">
                        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[.24em] text-orange-400">Sua conta</p>
                        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Perfil</h1>
                        <p className="mt-2 text-sm text-zinc-400">Seus dados e sua coleção musical.</p>
                    </div>
                    <button type="button" onClick={() => { clearSession(); navigate("/login", { replace: true }) }} className="mt-1 inline-flex shrink-0 items-center gap-2 rounded-xl border border-red-400/20 bg-red-500/[.08] px-3 py-2.5 text-sm font-medium text-red-300 transition hover:bg-red-500/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 sm:mb-1" aria-label="Sair da conta"><LogOut size={16} /><span>Sair da conta</span></button>
                </header>

                {error && <p role="alert" className="mb-4 rounded-xl border border-red-400/10 bg-red-950/40 p-3 text-xs text-red-300">{error}</p>}

                <section aria-label="Dados da conta" className="relative overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-1)] shadow-[var(--app-shadow)]">
                    <div className="border-b border-[var(--app-border)] p-4 sm:p-8">
                        <div className="flex items-center gap-4 sm:gap-5">
                            <div className="grid h-[68px] w-[68px] shrink-0 place-items-center rounded-xl bg-[var(--app-accent)] text-lg font-bold text-[var(--app-accent-contrast)] sm:h-20 sm:w-20 sm:text-xl">
                                {initials}
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="mb-1 text-[10px] font-semibold uppercase tracking-[.2em] text-orange-300/90">OpenMusic member</p>
                                <h2 className="truncate text-xl font-bold tracking-tight sm:text-2xl">{user?.name || "Carregando conta…"}</h2>
                                <p className="mt-1 truncate text-xs text-zinc-400 sm:text-sm">{user?.email ?? ""}</p>
                            </div>
                            <Disc3 size={22} className="hidden shrink-0 text-orange-300/70 sm:block" />
                        </div>
                    </div>

                    <div className="grid min-w-0 gap-5 p-4 sm:gap-6 sm:p-8 md:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)]">
                        <div>
                            <div className="mb-3">
                                <p className="text-[10px] font-semibold uppercase tracking-[.2em] text-zinc-500">Dados da conta</p>
                                <h3 className="mt-1 text-sm font-semibold text-zinc-200">Informações pessoais</h3>
                            </div>
                            <div className="space-y-3">
                                <div className="rounded-2xl border border-white/[.06] bg-white/[.025] p-4">
                                    <div className="mb-3 flex items-center gap-2 text-orange-300"><UserRound size={15} /><span className="text-[10px] font-semibold uppercase tracking-[.16em]">Nome</span></div>
                                    <p className="break-words text-sm font-medium text-zinc-100">{user?.name || "—"}</p>
                                </div>
                                <div className="rounded-2xl border border-white/[.06] bg-white/[.025] p-4">
                                    <div className="mb-3 flex items-center gap-2 text-sky-300"><Mail size={15} /><span className="text-[10px] font-semibold uppercase tracking-[.16em]">E-mail</span></div>
                                    <p className="break-all text-sm font-medium text-zinc-100">{user?.email || "—"}</p>
                                </div>
                            </div>
                        </div>

                        <div className="min-w-0">
                            <div className="mb-3 flex items-end justify-between gap-3">
                                <div>
                                    <p className="text-[10px] font-semibold uppercase tracking-[.2em] text-zinc-500">Coleção pessoal</p>
                                    <h3 className="mt-1 text-sm font-semibold text-zinc-200">Suas playlists</h3>
                                </div>
                                <div className="flex items-center gap-2 rounded-xl border border-orange-300/15 bg-orange-400/[.08] px-3 py-2 text-orange-200">
                                    <ListMusic size={16} />
                                    <span className="text-lg font-bold leading-none">{playlists ? playlists.length : "—"}</span>
                                    <span className="text-[10px] text-orange-100/60">total</span>
                                </div>
                            </div>
                            {playlistError ? (
                                <p role="alert" className="rounded-xl border border-red-400/10 bg-red-950/40 p-3 text-xs text-red-300">{playlistError}</p>
                            ) : playlists?.length ? (
                                <ul className="max-h-72 divide-y divide-white/[.06] overflow-y-auto rounded-2xl border border-white/[.07] bg-black/15">
                                    {playlists.map((playlist, index) => (
                                        <li key={playlist.id} className="flex items-center gap-3 px-4 py-3.5 text-sm text-zinc-300">
                                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--app-surface-2)] text-[var(--app-accent-text)]"><ListMusic size={15} /></span>
                                            <span className="min-w-0 flex-1 truncate">{playlist.name}</span>
                                            <span className="text-[10px] tabular-nums text-zinc-600">{String(index + 1).padStart(2, "0")}</span>
                                        </li>
                                    ))}
                                </ul>
                            ) : playlists ? (
                                <div className="grid min-h-32 place-items-center rounded-2xl border border-dashed border-white/[.1] bg-white/[.015] p-5 text-center">
                                    <div><ListMusic size={21} className="mx-auto mb-2 text-zinc-600" /><p className="text-xs text-zinc-500">Sua coleção ainda está vazia.</p></div>
                                </div>
                            ) : (
                                <div className="min-h-32 animate-pulse rounded-2xl border border-white/[.06] bg-white/[.025]" aria-label="Carregando playlists" />
                            )}
                        </div>
                    </div>
                </section>
            </div>
        </MusicLayout>
    )
}

export default ProfilePage
