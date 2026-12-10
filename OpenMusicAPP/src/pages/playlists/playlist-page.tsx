import { useEffect, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { ArrowLeft, Check, Heart, ListMusic, Pencil, Trash2, X } from "lucide-react"
import { getCurrentUser } from "@/lib/auth"
import { deletePlaylist as deleteApiPlaylist, getPlaylistMusics, removeMusicFromPlaylist, updatePlaylist as updateApiPlaylist, type MusicResult } from "@/lib/openMusicApi"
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
    const [trackPendingRemoval, setTrackPendingRemoval] = useState<MusicResult | null>(null)
    const [editingName, setEditingName] = useState(false)
    const [editName, setEditName] = useState("")
    const [playlistBusy, setPlaylistBusy] = useState(false)
    const [confirmPlaylistDelete, setConfirmPlaylistDelete] = useState(false)
    const [loading, setLoading] = useState(false)

    const isFavorites = id === "0" || id === "favorites"
    const playlist = playlists.find(item => item.id === id)
    const playlistTracks = isFavorites ? favorites : (playlist?.tracks ?? [])

    useEffect(() => {
        if (isFavorites || !/^\d+$/.test(id)) return
        let active = true
        setLoading(true)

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
            .finally(() => {
                if (active) setLoading(false)
            })

        return () => {
            active = false
        }
    }, [id, isFavorites])

    async function removeTrack(track: MusicResult): Promise<boolean> {
        if (isFavorites) {
            const updated = favorites.filter(item => !sameTrack(item, track))
            localStorage.setItem(favoritesKey, JSON.stringify(updated))
            setFavorites(updated)
            return true
        }

        if (!track.apiMusicId || !/^\d+$/.test(id)) {
            setPlayError("Não foi possível identificar esta música no servidor.")
            return false
        }

        const trackKey = `${track.sourceApplication}:${track.id}`
        setRemovingTrack(trackKey)
        setPlayError("")

        try {
            await removeMusicFromPlaylist(Number(id), track.apiMusicId)
        } catch (cause) {
            setPlayError(cause instanceof Error ? cause.message : "Não foi possível remover a música da playlist.")
            setRemovingTrack(null)
            return false
        }

        const updated = playlists.map(item =>
            item.id === id ? { ...item, tracks: item.tracks.filter(value => !sameTrack(value, track)) } : item,
        )
        savePlaylists(updated)
        setPlaylists(updated)
        setRemovingTrack(null)
        return true
    }

    async function savePlaylistName() {
        const name = editName.trim()
        if (!playlist || !name || playlistBusy) return
        setPlaylistBusy(true)
        setPlayError("")
        try {
            const user = await getCurrentUser()
            const result = await updateApiPlaylist(Number(id), {
                name,
                isPrivate: playlist.isPrivate ?? true,
                genere: playlist.genere ?? "Geral",
                thumbnail: playlist.thumbnail ?? playlist.tracks.find(track => track.cover)?.cover ?? "",
                nameUserCreate: playlist.nameUserCreate ?? user.name,
            })
            const updated = playlists.map(item => item.id === id ? { ...item, name: result.name } : item)
            savePlaylists(updated)
            setPlaylists(updated)
            setEditingName(false)
        } catch (cause) {
            setPlayError(cause instanceof Error ? cause.message : "Não foi possível renomear a playlist.")
        } finally { setPlaylistBusy(false) }
    }

    async function deleteCurrentPlaylist() {
        if (!playlist || playlistBusy) return
        setPlaylistBusy(true)
        setPlayError("")
        try {
            await deleteApiPlaylist(Number(id))
            savePlaylists(playlists.filter(item => item.id !== id))
            navigate("/library", { replace: true })
        } catch (cause) {
            setPlayError(cause instanceof Error ? cause.message : "Não foi possível excluir a playlist.")
        } finally { setPlaylistBusy(false); setConfirmPlaylistDelete(false) }
    }

    return (
        <MusicLayout>
            <div className="mb-4">
                <button onClick={() => navigate(-1)} aria-label="Voltar" className="grid h-11 w-11 place-items-center rounded-full text-[var(--app-text-muted)] hover:bg-[var(--app-surface-2)] hover:text-[var(--app-text)]">
                    <ArrowLeft size={18} />
                </button>
            </div>

            <div className="mb-7 flex items-end gap-4 sm:gap-6">
                <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)] text-[var(--app-accent-text)] sm:h-32 sm:w-32">
                    {playlistTracks.find(track => track.cover)?.cover ? <img src={playlistTracks.find(track => track.cover)?.cover} alt="" width={128} height={128} className="h-full w-full object-cover" /> : isFavorites ? <Heart size={38} strokeWidth={1.4} /> : <ListMusic size={38} strokeWidth={1.4} />}
                </div>
                <div className="min-w-0 pb-1">
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-[.18em] text-[var(--app-accent-text)]">{isFavorites ? "Coleção pessoal" : "Playlist"}</p>
                    {editingName && playlist ? <form onSubmit={event => { event.preventDefault(); void savePlaylistName() }} className="flex items-center gap-1">
                        <input autoFocus required maxLength={60} value={editName} onChange={event => setEditName(event.target.value)} aria-label="Nome da playlist" className="h-10 min-w-0 max-w-64 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-1)] px-3 text-lg font-bold outline-none focus:border-[var(--app-accent)]" />
                        <button type="submit" disabled={playlistBusy} aria-label="Salvar nome" className="grid h-10 w-10 place-items-center rounded-lg text-emerald-400 disabled:opacity-50"><Check size={17} /></button>
                        <button type="button" disabled={playlistBusy} onClick={() => setEditingName(false)} aria-label="Cancelar edição" className="grid h-10 w-10 place-items-center rounded-lg text-[var(--app-text-muted)]"><X size={17} /></button>
                    </form> : <h1 className="truncate text-2xl font-bold tracking-tight sm:text-3xl">{isFavorites ? "Favoritos" : (playlist?.name ?? "Playlist")}</h1>}
                    <p className="mt-2 text-xs text-[var(--app-text-muted)]">
                        {playlistTracks.length} {playlistTracks.length === 1 ? "música" : "músicas"}
                    </p>
                </div>
                {!isFavorites && playlist && !editingName && <div className="mb-1 ml-auto flex shrink-0 gap-1">
                    <button type="button" onClick={() => { setEditName(playlist.name); setEditingName(true) }} aria-label="Editar nome da playlist" title="Editar playlist" className="grid h-10 w-10 place-items-center rounded-xl text-[var(--app-text-muted)] transition hover:bg-[var(--app-surface-2)] hover:text-[var(--app-text)]"><Pencil size={16} /></button>
                    <button type="button" onClick={() => setConfirmPlaylistDelete(true)} aria-label="Excluir playlist" title="Excluir playlist" className="grid h-10 w-10 place-items-center rounded-xl text-[var(--app-text-muted)] transition hover:bg-red-500/10 hover:text-red-400"><Trash2 size={16} /></button>
                </div>}
            </div>

            {playError && (
                <p role="alert" className="mt-4 rounded-xl bg-red-950/50 p-3 text-xs text-red-300">
                    {playError}
                </p>
            )}

            {loading ? (
                <div className="mt-6 space-y-2">{Array.from({ length: 4 }, (_, index) => <div key={index} className="h-16 animate-pulse rounded-xl bg-[var(--app-surface-1)]" />)}</div>
            ) : playlistTracks.length > 0 ? (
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
                                    onClick={() => isFavorites ? void removeTrack(track) : setTrackPendingRemoval(track)}
                                    disabled={removingTrack === trackKey}
                                    aria-label={`Remover ${track.title} ${isFavorites ? "dos favoritos" : "da playlist"}`}
                                    title="Remover da playlist"
                                    className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-[var(--app-text-muted)] transition hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50"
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
                    <p className="text-sm font-semibold">{isFavorites ? "Nenhuma música favorita ainda" : "Esta playlist está vazia"}</p>
                    <p className="mt-1 text-xs text-zinc-500">Busque uma música e use + para adicionar aqui.</p>
                    <button
                        onClick={() => navigate("/search")}
                        className="mt-5 rounded-xl bg-orange-600 px-4 py-2.5 text-xs font-semibold text-white"
                    >
                        Buscar músicas
                    </button>
                </div>
            )}

            {trackPendingRemoval && (
                <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 pb-[env(safe-area-inset-bottom)] sm:items-center sm:p-5" onMouseDown={event => { if (event.target === event.currentTarget && !removingTrack) setTrackPendingRemoval(null) }}>
                    <section role="alertdialog" aria-modal="true" aria-labelledby="remove-track-title" aria-describedby="remove-track-description" className="w-full max-w-md rounded-t-3xl border border-[var(--app-border)] bg-[var(--app-surface-1)] p-5 shadow-2xl sm:rounded-2xl sm:p-6">
                        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-red-500/10 text-red-400"><Trash2 size={19} /></div>
                        <h2 id="remove-track-title" className="text-lg font-semibold">Remover música?</h2>
                        <p id="remove-track-description" className="mt-2 text-sm text-[var(--app-text-muted)]">
                            A música <span className="font-medium text-[var(--app-text)]">{trackPendingRemoval.title}</span> será removida desta playlist.
                        </p>
                        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                            <button type="button" disabled={removingTrack !== null} onClick={() => setTrackPendingRemoval(null)} className="min-h-11 rounded-xl bg-[var(--app-surface-2)] px-4 text-sm font-medium disabled:opacity-50">Cancelar</button>
                            <button type="button" disabled={removingTrack !== null} onClick={() => { void removeTrack(trackPendingRemoval).then(removed => { if (removed) setTrackPendingRemoval(null) }) }} className="min-h-11 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-500 disabled:cursor-wait disabled:opacity-60">{removingTrack ? "Removendo…" : "Remover música"}</button>
                        </div>
                    </section>
                </div>
            )}
            {confirmPlaylistDelete && playlist && <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 pb-[env(safe-area-inset-bottom)] sm:items-center sm:p-5">
                <section role="alertdialog" aria-modal="true" aria-labelledby="delete-playlist-title" className="w-full max-w-md rounded-t-3xl border border-[var(--app-border)] bg-[var(--app-surface-1)] p-5 shadow-2xl sm:rounded-2xl sm:p-6">
                    <h2 id="delete-playlist-title" className="text-lg font-semibold">Excluir playlist?</h2>
                    <p className="mt-2 text-sm text-[var(--app-text-muted)]">A playlist <span className="font-medium text-[var(--app-text)]">{playlist.name}</span> e suas músicas salvas serão excluídas.</p>
                    <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <button type="button" disabled={playlistBusy} onClick={() => setConfirmPlaylistDelete(false)} className="min-h-11 rounded-xl bg-[var(--app-surface-2)] px-4 text-sm font-medium">Cancelar</button>
                        <button type="button" disabled={playlistBusy} onClick={() => void deleteCurrentPlaylist()} className="min-h-11 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white disabled:opacity-60">{playlistBusy ? "Excluindo…" : "Excluir playlist"}</button>
                    </div>
                </section>
            </div>}
        </MusicLayout>
    )
}

export default PlaylistPage
