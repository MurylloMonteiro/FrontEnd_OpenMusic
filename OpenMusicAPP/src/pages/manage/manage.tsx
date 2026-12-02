import { useEffect, useState } from "react"
import { ArrowLeft, ChevronRight, ListMusic } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { getPlaylists, type ApiPlaylist } from "@/lib/openMusicApi"

/** Visão direta das playlists retornadas pela API para a conta autenticada. */
export default function ManagePage() {
    const navigate = useNavigate()
    const [playlists, setPlaylists] = useState<ApiPlaylist[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")

    useEffect(() => {
        let active = true
        getPlaylists()
            .then(items => {
                if (active) setPlaylists(items)
            })
            .catch(cause => {
                if (active) setError(cause instanceof Error ? cause.message : "Não foi possível carregar as playlists.")
            })
            .finally(() => {
                if (active) setLoading(false)
            })

        return () => {
            active = false
        }
    }, [])

    return (
        <main className="mx-auto min-h-[100dvh] max-w-5xl px-5 py-8 text-zinc-100 sm:px-8">
            <div className="mb-8 flex items-center gap-3">
                <button
                    onClick={() => navigate(-1)}
                    aria-label="Voltar"
                    className="rounded-full p-2 text-zinc-400 hover:bg-white/10"
                >
                    <ArrowLeft size={18} />
                </button>
                <div>
                    <p className="text-[10px] font-bold uppercase tracking-[.18em] text-orange-400">OpenMusic</p>
                    <h1 className="text-2xl font-bold">Playlists da conta</h1>
                </div>
            </div>

            <p className="mb-5 text-sm text-zinc-400">Esta lista vem da API da sua conta.</p>

            {error && (
                <p role="alert" className="mb-4 rounded-xl bg-red-950/50 p-3 text-xs text-red-300">
                    {error}
                </p>
            )}

            {loading ? (
                <p className="py-8 text-center text-sm text-zinc-500">Carregando playlists…</p>
            ) : (
                playlists.map(playlist => (
                    <button
                        key={playlist.id}
                        onClick={() => navigate(`/playlist/${playlist.id}`)}
                        className="mb-2 flex w-full items-center gap-3 rounded-xl border border-white/[.06] bg-[#191919] p-3 text-left"
                    >
                        <ListMusic size={18} className="text-orange-400" />
                        <span className="min-w-0 flex-1 truncate text-sm">{playlist.name}</span>
                        <ChevronRight size={16} className="text-zinc-500" />
                    </button>
                ))
            )}

            {!loading && !error && playlists.length === 0 && (
                <p className="rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-zinc-500">
                    A API não retornou playlists.
                </p>
            )}
        </main>
    )
}
