import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { ArrowLeft, ListMusic, Plus, Search, SlidersHorizontal } from "lucide-react"
import { addMusicToPlaylist, getPlaylistMusics, getPlaylists, searchMusic, type MusicResult } from "@/lib/openMusicApi"
import { hasSession } from "@/lib/auth"
import { loadPlaylists, mergePlaylistTracks, fromApiMusic, savePlaylists, sameTrack, searchThemes, type UserPlaylist } from "@/features/music/music-storage"
import { startPlayback } from "@/features/music/playback"
import { ApiTrackCard } from "@/features/components/api-track-card"
import { MusicLayout } from "@/features/components/music-layout"

export function SearchPage() {
    const navigate = useNavigate()
    const [query, setQuery] = useState("")
    const [results, setResults] = useState<MusicResult[]>([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")
    const [trackToAdd, setTrackToAdd] = useState<MusicResult | null>(null)
    const [playlists, setPlaylists] = useState<UserPlaylist[]>(loadPlaylists)
    const [adding, setAdding] = useState(false)
    useEffect(() => {
        const term = query.trim()
        if (!term) { setResults([]); setError(""); return }
        let active = true
        const timer = window.setTimeout(async () => {
            setLoading(true)
            setError("")
            try {
                const found = await searchMusic(term)
                if (active) setResults(found)
            } catch (cause) {
                if (active) setError(cause instanceof Error ? cause.message : "Não foi possível buscar músicas.")
            } finally {
                if (active) setLoading(false)
            }
        }, 350)
        return () => { active = false; window.clearTimeout(timer) }
    }, [query])
    async function refreshPlaylists() {
        try {
            const remote = await getPlaylists()
            const existing = loadPlaylists()
            const loaded = await Promise.all(remote.map(async item => {
                const id = String(item.id)
                const cached = existing.find(value => value.id === id)?.tracks ?? []
                const tracks = await getPlaylistMusics(item.id)
                return { id, name: item.name, tracks: mergePlaylistTracks(tracks.map(fromApiMusic), cached) }
            }))
            setPlaylists(loaded); savePlaylists(loaded)
        } catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível carregar suas playlists.") }
    }
    async function addTrack(playlist: UserPlaylist) {
        if (!trackToAdd || adding) return
        if (!hasSession()) { navigate("/login", { state: { returnTo: "/search" } }); return }
        setAdding(true); setError("")
        try {
            await addMusicToPlaylist(Number(playlist.id), trackToAdd)
            const updated = playlists.map(item => item.id === playlist.id && !item.tracks.some(track => sameTrack(track, trackToAdd))
                ? { ...item, tracks: [...item.tracks, trackToAdd] } : item)
            savePlaylists(updated); setPlaylists(updated); setTrackToAdd(null)
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Não foi possível adicionar a música.")
        } finally { setAdding(false) }
    }
    const userPlaylists = playlists.filter(item => /^\d+$/.test(item.id))
    return <MusicLayout><h1 className="text-lg font-bold">Buscar</h1><p className="mb-4 text-xs text-zinc-500">Encontre sua próxima música.</p><label className="flex h-11 items-center gap-3 rounded-xl bg-[#202022] px-3 text-zinc-500"><Search size={15}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Artistas, músicas, álbuns..." className="w-full bg-transparent text-xs text-white outline-none placeholder:text-zinc-600"/><SlidersHorizontal size={15}/></label>{query.trim() ? <div className="mt-6 space-y-2">{error && <p role="alert" className="rounded-xl bg-red-950/50 p-3 text-xs text-red-300">{error}</p>}{!loading && !error && results.length === 0 && <p className="text-xs text-zinc-500">Nenhuma música encontrada na API.</p>}{results.map((t, index) => <div key={`${t.id}-${t.title}`} className="flex items-center gap-2"><div className="min-w-0 flex-1"><ApiTrackCard compact track={t} onPlay={track => void startPlayback(track, navigate, setError, results, index)}/></div><button type="button" onClick={() => { if (!hasSession()) { navigate("/login", { state: { returnTo: "/search" } }); return } void refreshPlaylists(); setPlaylists(loadPlaylists()); setTrackToAdd(t); setError("") }} aria-label={`Adicionar ${t.title} a uma playlist`} className="rounded-xl bg-orange-600/15 p-3 text-orange-400 hover:bg-orange-600/25"><Plus size={18}/></button></div>)}</div> : <section className="mt-6 space-y-3"><h2 className="text-sm font-semibold">Explore por tema</h2><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">{searchThemes.map(theme => <button key={theme.name} type="button" onClick={() => setQuery(theme.name)} className={`flex h-24 items-end rounded-xl bg-gradient-to-br ${theme.color} p-3 text-left text-sm font-bold text-white shadow-md transition-transform hover:scale-[1.02]`}>{theme.name}</button>)}</div></section>}{trackToAdd && <div className="fixed inset-0 z-40 flex items-end justify-center overflow-x-hidden bg-black/70 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label="Escolher playlist"><div className="w-full min-w-0 max-w-md overflow-hidden rounded-2xl border border-white/10 bg-[#191919] p-5"><div className="mb-4 flex min-w-0 items-center justify-between gap-3"><div className="min-w-0 flex-1"><h2 className="truncate text-sm font-semibold">Adicionar à playlist</h2><p className="mt-1 max-w-full truncate text-xs text-zinc-500" title={trackToAdd.title}>{trackToAdd.title}</p></div><button onClick={() => setTrackToAdd(null)} aria-label="Fechar" className="ml-2 shrink-0 rounded-lg p-2 text-zinc-400 hover:bg-white/10"><ArrowLeft size={17}/></button></div>{userPlaylists.length ? <div className="max-h-64 space-y-2 overflow-y-auto">{userPlaylists.map(playlist => <button key={playlist.id} disabled={adding} onClick={() => void addTrack(playlist)} className="flex w-full min-w-0 items-center gap-3 rounded-xl bg-white/[.05] p-3 text-left text-xs hover:bg-white/10 disabled:opacity-50"><ListMusic size={17} className="shrink-0 text-orange-400"/><span className="min-w-0 flex-1 truncate">{playlist.name}</span><span className="ml-auto shrink-0 text-zinc-500">{adding ? "Salvando…" : "Adicionar"}</span></button>)}</div> : <div className="rounded-xl bg-white/[.04] p-4 text-xs text-zinc-400">Crie uma playlist na Biblioteca para adicionar esta música.<button onClick={() => { setTrackToAdd(null); navigate("/library") }} className="mt-3 block font-semibold text-orange-400">Abrir Biblioteca</button></div>}{error && <p role="alert" className="mt-3 break-words text-xs text-red-300">{error}</p>}</div></div>}</MusicLayout>
}

export default SearchPage
