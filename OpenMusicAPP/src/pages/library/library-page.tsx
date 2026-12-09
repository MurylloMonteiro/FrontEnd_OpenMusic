import { useEffect, useState, type FormEvent } from "react"
import { useNavigate } from "react-router-dom"
import { ChevronRight, ListMusic, Plus } from "lucide-react"
import { getCurrentUser } from "@/lib/auth"
import { createPlaylist as createApiPlaylist } from "@/lib/openMusicApi"
import { fetchAndSyncPlaylists, loadPlaylists, savePlaylists, type UserPlaylist } from "@/features/music/music-storage"
import { MusicLayout } from "@/features/components/music-layout"

/** Biblioteca pessoal com listagem sincronizada e criação de novas playlists na API. */
export function LibraryPage() {
    const navigate = useNavigate()
    const [playlists, setPlaylists] = useState<UserPlaylist[]>(loadPlaylists)
    const [creating, setCreating] = useState(false)
    const [submitting, setSubmitting] = useState(false)
    const [name, setName] = useState("")
    const [error, setError] = useState("")
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        let active = true
        fetchAndSyncPlaylists()
            .then(loaded => {
                if (active) setPlaylists(loaded)
            })
            .catch(cause => {
                if (active) setError(cause instanceof Error ? cause.message : "Não foi possível carregar suas playlists.")
            })
            .finally(() => {
                if (active) setLoading(false)
            })

        return () => {
            active = false
        }
    }, [])

    async function createPlaylist(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        if (submitting) return

        const trimmedName = name.trim()
        if (!trimmedName) return

        if (playlists.some(item => item.name.toLocaleLowerCase() === trimmedName.toLocaleLowerCase())) {
            setError("Já existe uma playlist com esse nome.")
            return
        }

        setSubmitting(true)
        setError("")
        try {
            const user = await getCurrentUser()
            const created = await createApiPlaylist(trimmedName, user.name)
            const playlist: UserPlaylist = { id: String(created.id), name: created.name, tracks: [] }
            const updated = [...playlists, playlist]
            savePlaylists(updated)
            setPlaylists(updated)
            setName("")
            setCreating(false)
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Não foi possível criar a playlist.")
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <MusicLayout>
            <div className="mb-6 flex min-w-0 items-end justify-between gap-3 sm:gap-4">
                <div className="min-w-0">
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-[.18em] text-[var(--app-accent-text)]">Sua coleção</p>
                    <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Biblioteca</h1>
                    <p className="mt-1 text-sm text-[var(--app-text-muted)]">Playlists e músicas que você guardou.</p>
                </div>

                <button
                    onClick={() => setCreating(value => !value)}
                    aria-expanded={creating}
                    className="flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-[var(--app-accent)] px-3 text-xs font-semibold text-[var(--app-accent-contrast)] transition hover:bg-[var(--app-accent-hover)] sm:px-4 sm:text-sm"
                >
                    <Plus size={17} /> <span className="hidden sm:inline">Nova playlist</span><span className="sm:hidden">Criar</span>
                </button>
            </div>

            {creating && (
                <form onSubmit={event => void createPlaylist(event)} className="mb-5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-1)] p-4 sm:p-5">
                    <label className="mb-3 block text-xs text-zinc-400">
                        Nome da playlist
                        <input
                            required
                            autoFocus
                            maxLength={60}
                            value={name}
                            onChange={event => setName(event.target.value)}
                            placeholder="Ex.: Para viajar"
                            className="mt-2 h-12 w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-bg)] px-3 text-sm text-[var(--app-text)] outline-none focus:border-[var(--app-accent)]"
                        />
                    </label>

                    {error && (
                        <p role="alert" className="mb-3 text-xs text-red-300">
                            {error}
                        </p>
                    )}

                    <div className="flex gap-2">
                        <button
                            type="submit"
                            disabled={submitting}
                            className="min-h-11 rounded-full bg-[var(--app-accent)] px-5 text-sm font-semibold text-[var(--app-accent-contrast)] disabled:opacity-50"
                        >
                            {submitting ? "Criando…" : "Criar"}
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setCreating(false)
                                setError("")
                            }}
                            className="min-h-11 rounded-full bg-[var(--app-surface-2)] px-5 text-sm"
                        >
                            Cancelar
                        </button>
                    </div>
                </form>
            )}

            {!creating && error && (
                <p role="alert" className="mb-4 rounded-xl bg-red-950/50 p-3 text-xs text-red-300">
                    {error}
                </p>
            )}

            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                Playlists <span className="rounded-full bg-[var(--app-surface-2)] px-2 py-0.5 text-[11px] font-medium text-[var(--app-text-muted)]">{playlists.length}</span>
            </h2>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {playlists.map(playlist => (
                    <button
                        key={playlist.id}
                        onClick={() => navigate(`/playlist/${playlist.id}`)}
                        className="group flex min-h-20 w-full items-center gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-1)] p-3 text-left transition hover:-translate-y-0.5 hover:bg-[var(--app-surface-2)]"
                    >
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--app-surface-2)] text-[var(--app-accent-text)]">
                            {playlist.tracks.find(track => track.cover)?.cover ? <img src={playlist.tracks.find(track => track.cover)?.cover} alt="" width={48} height={48} className="h-full w-full object-cover" /> : <ListMusic size={20} />}
                        </div>
                        <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{playlist.name}</span>
                            <span className="mt-1 block text-xs text-[var(--app-text-muted)]">
                                {playlist.tracks.length} {playlist.tracks.length === 1 ? "música" : "músicas"}
                            </span>
                        </span>
                        <ChevronRight size={17} className="text-[var(--app-text-muted)] transition group-hover:translate-x-0.5 group-hover:text-[var(--app-accent-text)]" />
                    </button>
                ))}
            </div>
            {loading && playlists.length === 0 && <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 4 }, (_, index) => <div key={index} className="h-20 animate-pulse rounded-xl bg-[var(--app-surface-1)]" />)}</div>}
            {!loading && !error && playlists.length === 0 && <div className="rounded-2xl border border-dashed border-[var(--app-border)] px-5 py-12 text-center"><ListMusic size={24} className="mx-auto mb-3 text-[var(--app-text-muted)]" /><p className="text-sm font-medium">Sua biblioteca está vazia</p><p className="mt-1 text-xs text-[var(--app-text-muted)]">Crie uma playlist para guardar suas músicas.</p></div>}
        </MusicLayout>
    )
}

export default LibraryPage
