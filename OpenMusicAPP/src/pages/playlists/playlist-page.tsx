import { useEffect, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { ArrowLeft, Heart, ListMusic, Trash2 } from "lucide-react"
import { getPlaylistMusics, removeMusicFromPlaylist, type MusicResult } from "@/lib/openMusicApi"
import {
    favoritesKey,
    fromApiMusic,
    loadFavorites,
    loadPlaylists,
    mergePlaylistTracks,
    sameTrack,
    savePlaylists,
    type UserPlaylist,
} from "@/features/music/music-storage"
import { startPlayback } from "@/features/music/playback"
import { ApiTrackCard } from "@/features/components/api-track-card"
import { MusicLayout } from "@/features/components/music-layout"

/** Exibe os detalhes e as faixas de uma playlist do usuário ou da lista de Favoritos. */
export function PlaylistPage() {
    const navigate = useNavigate()
    const { id = "0" } = useParams()
    const [playlists, setPlaylists] = useState<UserPlaylist[]>(loadPlaylists)
    const [favorites, setFavorites] = useState<MusicResult[]>(loadFavorites)
    const [playError, setPlayError] = useState("")
    const [removingTrack, setRemovingTrack] = useState<string | null>(null)

    const isFavorites = id === "0" || id === "favorites"
    const playlist = playlists.find(item => item.id === id)
    const playlistTracks = isFavorites ? favorites : (playlist?.tracks ?? [])

    useEffect(() => {
        if (isFavorites || !/^\d+$/.test(id)) return
        let active = true

        getPlaylistMusics(Number(id))
            .then(musics => {
                if (!active) return
                const remoteTracks = musics.map(fromApiMusic)
                const updated = loadPlaylists().map(item =>
                    item.id === id ? { ...item, tracks: mergePlaylistTracks(remoteTracks, item.tracks) } : item,
                )
                savePlaylists(updated)
                setPlaylists(updated)
            })
            .catch(cause => {
                if (active) setPlayError(cause instanceof Error ? cause.message : "Não foi possível carregar as músicas da playlist.")
            })

        return () => {
            active = false
        }
    }, [id, isFavorites])

    async function removeTrack(track: MusicResult) {
        if (isFavorites) {
            const updated = favorites.filter(item => !sameTrack(item, track))
            localStorage.setItem(favoritesKey, JSON.stringify(updated))
            setFavorites(updated)
            return
        }

        if (!track.apiMusicId || !/^\d+$/.test(id)) {
            setPlayError("Não foi possível identificar esta música no servidor.")
            return
        }

        const trackKey = `${track.sourceApplication}:${track.id}`
        setRemovingTrack(trackKey)
        setPlayError("")

        try {
            await removeMusicFromPlaylist(Number(id), track.apiMusicId)
        } catch (cause) {
            setPlayError(cause instanceof Error ? cause.message : "Não foi possível remover a música da playlist.")
            setRemovingTrack(null)
            return
        }

        const updated = playlists.map(item =>
            item.id === id ? { ...item, tracks: item.tracks.filter(value => !sameTrack(value, track)) } : item,
        )
        savePlaylists(updated)
        setPlaylists(updated)
        setRemovingTrack(null)
    }

    return (
        <MusicLayout>
            <div className="mb-4">
                <button onClick={() => navigate(-1)} aria-label="Voltar" className="p-1">
                    <ArrowLeft size={18} />
                </button>
            </div>

            <div className="mx-auto mb-5 flex aspect-square w-44 items-center justify-center rounded-3xl border border-white/10 bg-gradient-to-br from-orange-950 to-rose-950 text-orange-200 shadow-xl sm:w-52">
                {isFavorites ? <Heart size={58} strokeWidth={1.4} /> : <ListMusic size={58} strokeWidth={1.4} />}
            </div>

            <div className="flex items-end justify-between">
                <div>
                    <h1 className="text-xl font-bold">{isFavorites ? "Favoritos" : (playlist?.name ?? "Playlist")}</h1>
                    <p className="mt-1 text-xs text-zinc-500">
                        {playlistTracks.length} {playlistTracks.length === 1 ? "música" : "músicas"}
                    </p>
                </div>
            </div>

            {playError && (
                <p role="alert" className="mt-4 rounded-xl bg-red-950/50 p-3 text-xs text-red-300">
                    {playError}
                </p>
            )}

            {playlistTracks.length > 0 ? (
                <div className="mt-6 space-y-2">
                    {playlistTracks.map((track, index) => {
                        const trackKey = `${track.sourceApplication}:${track.id}`
                        return (
                            <div key={`${trackKey}-${index}`} className="flex items-center gap-2">
                                <div className="min-w-0 flex-1">
                                    <ApiTrackCard
                                        compact
                                        track={track}
                                        onPlay={item => void startPlayback(item, navigate, setPlayError, playlistTracks, index)}
                                    />
                                </div>
                                <button
                                    onClick={() => void removeTrack(track)}
                                    disabled={removingTrack === trackKey}
                                    aria-label={`Remover ${track.title} ${isFavorites ? "dos favoritos" : "da playlist"}`}
                                    title="Remover da playlist"
                                    className="shrink-0 rounded-xl p-2 text-zinc-400 transition hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50"
                                >
                                    {isFavorites ? <Heart size={17} fill="currentColor" /> : <Trash2 size={17} />}
                                </button>
                            </div>
                        )
                    })}
                </div>
            ) : (
                <div className="mt-8 rounded-2xl border border-dashed border-white/15 bg-white/[.025] px-5 py-10 text-center">
                    <ListMusic size={24} className="mx-auto mb-3 text-orange-400" />
                    <p className="text-sm font-semibold">Esta playlist está vazia</p>
                    <p className="mt-1 text-xs text-zinc-500">Busque uma música e use + para adicionar aqui.</p>
                    <button
                        onClick={() => navigate("/search")}
                        className="mt-5 rounded-xl bg-orange-600 px-4 py-2.5 text-xs font-semibold text-white"
                    >
                        Buscar músicas
                    </button>
                </div>
            )}
        </MusicLayout>
    )
}

export default PlaylistPage
