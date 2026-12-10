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
            const playlist: UserPlaylist = {
                id: String(created.id), name: created.name, tracks: [], isPrivate: created.isPrivate,
                genere: created.genere, thumbnail: created.thumbnail, nameUserCreate: created.nameUserCreate,
            }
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

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {playlists.map(playlist => (
                    <div key={playlist.id} className="group min-w-0 overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-1)] p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[var(--app-accent)]/40 hover:bg-[var(--app-surface-2)] hover:shadow-lg hover:shadow-black/10">
                        <button onClick={() => navigate(`/playlist/${playlist.id}`)} className="group/link flex min-h-[5.5rem] w-full min-w-0 items-center gap-4 text-left">
                        <div className="relative grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-[var(--app-surface-2)] text-[var(--app-accent-text)] shadow-inner sm:h-[4.5rem] sm:w-[4.5rem]">
                            {playlist.tracks.find(track => track.cover)?.cover ? <img src={playlist.tracks.find(track => track.cover)?.cover} alt="" width={72} height={72} className="h-full w-full object-cover transition duration-300 group-hover/link:scale-105" /> : <ListMusic size={26} strokeWidth={1.5} />}
                        </div>
                        <span className="min-w-0 flex-1">
                            <span className="block truncate text-base font-semibold tracking-tight">{playlist.name}</span>
                            <span className="mt-1.5 block text-xs text-[var(--app-text-muted)]">
                                {playlist.tracks.length} {playlist.tracks.length === 1 ? "música" : "músicas"}
                            </span>
                        </span>
                        <ChevronRight size={18} className="shrink-0 text-[var(--app-text-muted)] transition group-hover/link:translate-x-0.5 group-hover/link:text-[var(--app-accent-text)]" />
                        </button>
                    </div>
                ))}
            </div>
            {loading && playlists.length === 0 && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 4 }, (_, index) => <div key={index} className="h-28 animate-pulse rounded-2xl bg-[var(--app-surface-1)]" />)}</div>}
            {!loading && !error && playlists.length === 0 && <div className="rounded-2xl border border-dashed border-[var(--app-border)] px-5 py-12 text-center"><ListMusic size={24} className="mx-auto mb-3 text-[var(--app-text-muted)]" /><p className="text-sm font-medium">Sua biblioteca está vazia</p><p className="mt-1 text-xs text-[var(--app-text-muted)]">Crie uma playlist para guardar suas músicas.</p></div>}
        </MusicLayout>
    )
}

export default LibraryPage
