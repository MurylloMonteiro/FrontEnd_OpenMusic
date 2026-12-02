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

    useEffect(() => {
        let active = true
        fetchAndSyncPlaylists()
            .then(loaded => {
                if (active) setPlaylists(loaded)
            })
            .catch(cause => {
                if (active) setError(cause instanceof Error ? cause.message : "Não foi possível carregar suas playlists.")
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
            <div className="mb-5 flex items-end justify-between">
                <div>
                    <h1 className="text-lg font-bold">Biblioteca</h1>
                    <p className="mt-1 text-xs text-zinc-500">Suas playlists salvas.</p>
                </div>

                <button
                    onClick={() => setCreating(value => !value)}
                    className="flex items-center gap-2 rounded-xl bg-orange-600 px-3 py-2.5 text-xs font-semibold text-white"
                >
                    <Plus size={15} /> Nova playlist
                </button>
            </div>

            {creating && (
                <form onSubmit={event => void createPlaylist(event)} className="mb-5 rounded-2xl border border-white/10 bg-[#1c1c1e] p-4">
                    <label className="mb-3 block text-xs text-zinc-400">
                        Nome da playlist
                        <input
                            required
                            autoFocus
                            maxLength={60}
                            value={name}
                            onChange={event => setName(event.target.value)}
                            placeholder="Ex.: Para viajar"
                            className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-[#202022] px-3 text-sm text-white outline-none focus:border-orange-500"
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
                            className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                        >
                            {submitting ? "Criando…" : "Criar"}
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setCreating(false)
                                setError("")
                            }}
                            className="rounded-xl bg-white/10 px-4 py-2 text-xs"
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

            <h2 className="mb-3 text-sm font-semibold">
                Playlists <span className="text-xs font-normal text-zinc-500">{playlists.length}</span>
            </h2>

            <div className="space-y-2">
                {playlists.map(playlist => (
                    <button
                        key={playlist.id}
                        onClick={() => navigate(`/playlist/${playlist.id}`)}
                        className="flex w-full items-center gap-3 rounded-xl bg-[#1c1c1e] p-2.5 text-left"
                    >
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-950/60 text-orange-300">
                            <ListMusic size={20} />
                        </div>
                        <span className="min-w-0 flex-1">
                            <span className="block text-xs font-medium">{playlist.name}</span>
                            <span className="mt-1 block text-[10px] text-zinc-500">
                                {playlist.tracks.length} {playlist.tracks.length === 1 ? "música" : "músicas"}
                            </span>
                        </span>
                        <ChevronRight size={16} className="text-zinc-500" />
                    </button>
                ))}
            </div>
        </MusicLayout>
    )
}

export default LibraryPage
