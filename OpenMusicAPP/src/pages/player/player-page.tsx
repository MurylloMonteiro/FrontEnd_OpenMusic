import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { ArrowLeft, Heart, ListMusic, Pause, Play, Repeat, Shuffle, SkipBack, SkipForward, Volume2, X } from "lucide-react"
import { addMusicToPlaylist, findAudioStream, getPlaylists, requestPlayback, type MusicResult } from "@/lib/openMusicApi"
import { hasSession } from "@/lib/auth"
import {
    currentTrackKey,
    favoritesKey,
    lastTrackKey,
    loadFavorites,
    loadPlaylists,
    playbackStreamKey,
    playbackPositionKey,
    readPlaybackQueue,
    sameTrack,
    savePlaylists,
    sharedAudio,
    type UserPlaylist,
} from "@/features/music/music-storage"
import { startPlayback } from "@/features/music/playback"
import { MusicLayout } from "@/features/components/music-layout"

function readStoredTrack(): MusicResult | null {
    try {
        const stored = sessionStorage.getItem(currentTrackKey) ?? localStorage.getItem(lastTrackKey)
        return stored ? (JSON.parse(stored) as MusicResult) : null
    } catch {
        return null
    }
}

function readSavedVolume(): number {
    try {
        const saved = Number(localStorage.getItem("openmusic:volume"))
        return Number.isFinite(saved) && saved >= 0 && saved <= 1 ? saved : 0.8
    } catch {
        return 0.8
    }
}

function readStoredStreamUrl(): string {
    try {
        const raw = sessionStorage.getItem(playbackStreamKey)
        if (!raw) return ""
        const parsed: unknown = JSON.parse(raw)
        if (parsed && typeof parsed === "object" && typeof (parsed as Record<string, unknown>).url === "string") {
            return (parsed as Record<string, unknown>).url as string
        }
        return ""
    } catch {
        return ""
    }
}

function formatTime(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00"
    if (seconds >= 3600) {
        const hours = Math.floor(seconds / 3600)
        const minutes = Math.floor((seconds % 3600) / 60)
        const remainingSeconds = Math.floor(seconds % 60)
        return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${remainingSeconds.toString().padStart(2, "0")}`
    }
    return `${Math.floor(seconds / 60)}:${Math.floor(seconds % 60).toString().padStart(2, "0")}`
}

/** Player completo de música com barra de progresso, fila de reprodução, favoritos e playlists. */
export function PlayerPage() {
    const navigate = useNavigate()
    const [current, setCurrent] = useState<MusicResult | null>(readStoredTrack)
    const [audioUrl, setAudioUrl] = useState<string>(readStoredStreamUrl)
    const [queue, setQueue] = useState(readPlaybackQueue)
    const [audioStatus, setAudioStatus] = useState("")
    const [playing, setPlaying] = useState(() => sharedAudio()?.paused === false)
    const [currentTime, setCurrentTime] = useState(() => sharedAudio()?.currentTime ?? 0)
    const [duration, setDuration] = useState(() => {
        const audio = sharedAudio()
        return audio && Number.isFinite(audio.duration) ? audio.duration : 0
    })
    const [queueOpen, setQueueOpen] = useState(false)
    const [shuffle, setShuffle] = useState(false)
    const [repeat, setRepeat] = useState(false)
    const [volume, setVolume] = useState(readSavedVolume)
    const lastPositionSavedAt = useRef(0)
    const isRestoringPosition = useRef(false)
    const originalQueue = useRef<{ tracks: MusicResult[]; index: number } | null>(null)

    const [isFavorite, setIsFavorite] = useState(() => {
        const track = readStoredTrack()
        return track ? loadFavorites().some(item => sameTrack(item, track)) : false
    })

    const [playlistDialog, setPlaylistDialog] = useState(false)
    const [playlists, setPlaylists] = useState<UserPlaylist[]>(loadPlaylists)
    const [loadingPlaylists, setLoadingPlaylists] = useState(false)
    const [addingToPlaylist, setAddingToPlaylist] = useState(false)
    const [playlistMessage, setPlaylistMessage] = useState("")
    const [playlistError, setPlaylistError] = useState("")

    useEffect(() => {
        const syncTrack = () => {
            try {
                const track = readStoredTrack()
                const nextUrl = readStoredStreamUrl()
                setCurrent(track)
                setIsFavorite(track ? loadFavorites().some(item => sameTrack(item, track)) : false)
                setQueue(readPlaybackQueue())
                if (nextUrl) {
                    setAudioUrl(nextUrl)
                    setAudioStatus("")
                }
            } catch {
                setCurrent(null)
                setAudioUrl("")
                setAudioStatus("Não foi possível ler os dados da faixa.")
            }
        }

        window.addEventListener("openmusic:trackchange", syncTrack)
        const syncQueue = () => setQueue(readPlaybackQueue())
        window.addEventListener("openmusic:queuechange", syncQueue)
        return () => {
            window.removeEventListener("openmusic:trackchange", syncTrack)
            window.removeEventListener("openmusic:queuechange", syncQueue)
        }
    }, [])

    useEffect(() => {
        const audio = sharedAudio()
        if (!audioUrl || !audio) return

        // Só carrega e inicia automaticamente quando o elemento <audio> ainda não está nessa faixa.
        if (audio.src !== audioUrl) {
            isRestoringPosition.current = true
            audio.addEventListener("loadedmetadata", () => {
                try {
                    const saved = JSON.parse(localStorage.getItem(playbackPositionKey) ?? "null") as { id?: string; sourceApplication?: string; seconds?: number } | null
                    const track = readStoredTrack()
                    if (saved && track && saved.id === track.id && saved.sourceApplication === track.sourceApplication && Number.isFinite(saved.seconds)) {
                        audio.currentTime = Math.min(saved.seconds ?? 0, audio.duration || 0)
                    }
                } catch {
                    // Ignore an invalid saved position.
                } finally {
                    isRestoringPosition.current = false
                }
            }, { once: true })
            audio.src = audioUrl
            audio.load()
            void audio.play().catch(() => {
                setAudioStatus("O navegador bloqueou o início automático. Use o botão de reprodução.")
            })
        }
    }, [audioUrl])

    useEffect(() => {
        if (audioUrl || !current) return
        let active = true
        requestPlayback(current)
            .then(result => {
                const stream = findAudioStream(result)
                if (!stream || !active) return
                sessionStorage.setItem(playbackStreamKey, JSON.stringify(stream))
                setAudioUrl(stream.url)
            })
            .catch(() => {
                if (active) setAudioStatus("Não foi possível restaurar a última faixa.")
            })
        return () => {
            active = false
        }
    }, [audioUrl, current])

    useEffect(() => {
        const audio = sharedAudio()
        if (!audio) return
        audio.volume = volume
        audio.loop = repeat
        try {
            localStorage.setItem("openmusic:volume", String(volume))
        } catch {
            // Volume remains available for the current session.
        }
    }, [volume, repeat])

    useEffect(() => {
        const audio = sharedAudio()
        if (!audio) return

        const onPlay = () => {
            setPlaying(true)
            setAudioStatus("Reproduzindo")
        }
        const onPause = () => {
            setPlaying(false)
            if (isRestoringPosition.current) return
            const track = readStoredTrack()
            if (!track) return
            try {
                localStorage.setItem(playbackPositionKey, JSON.stringify({ id: track.id, sourceApplication: track.sourceApplication, seconds: audio.currentTime }))
            } catch {
                // Ignore unavailable storage.
            }
        }
        const onTime = () => {
            setCurrentTime(audio.currentTime)
            if (isRestoringPosition.current) return
            if (audio.currentTime - lastPositionSavedAt.current < 5) return
            const track = readStoredTrack()
            if (!track) return
            try {
                localStorage.setItem(playbackPositionKey, JSON.stringify({ id: track.id, sourceApplication: track.sourceApplication, seconds: audio.currentTime }))
                lastPositionSavedAt.current = audio.currentTime
            } catch {
                // Playback continues even when storage is unavailable.
            }
        }
        const onDuration = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0)
        const onWaiting = () => setAudioStatus("")
        const onError = () => {
            isRestoringPosition.current = false
            setAudioStatus("Não foi possível carregar este áudio.")
        }
        const onEnded = () => {
            const activeQueue = readPlaybackQueue()
            const nextIndex = (activeQueue?.index ?? -1) + 1
            if (activeQueue && nextIndex < activeQueue.tracks.length) {
                void startPlayback(activeQueue.tracks[nextIndex], navigate, setAudioStatus, activeQueue.tracks, nextIndex)
            } else {
                setAudioStatus("Fim da fila")
            }
        }

        audio.addEventListener("play", onPlay)
        audio.addEventListener("pause", onPause)
        audio.addEventListener("timeupdate", onTime)
        audio.addEventListener("durationchange", onDuration)
        audio.addEventListener("waiting", onWaiting)
        audio.addEventListener("error", onError)
        audio.addEventListener("ended", onEnded)

        return () => {
            audio.removeEventListener("play", onPlay)
            audio.removeEventListener("pause", onPause)
            audio.removeEventListener("timeupdate", onTime)
            audio.removeEventListener("durationchange", onDuration)
            audio.removeEventListener("waiting", onWaiting)
            audio.removeEventListener("error", onError)
            audio.removeEventListener("ended", onEnded)
        }
    }, [navigate])

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            const target = event.target as HTMLElement | null
            if (target?.matches("input, textarea, select, [contenteditable='true']") || event.altKey || event.ctrlKey || event.metaKey) return
            if (event.code === "Space") {
                event.preventDefault()
                void togglePlayback()
            } else if (event.code === "ArrowLeft") {
                const audio = sharedAudio()
                if (audio) audio.currentTime = Math.max(0, audio.currentTime - 5)
            } else if (event.code === "ArrowRight") {
                const audio = sharedAudio()
                if (audio) audio.currentTime = Math.min(audio.duration || Infinity, audio.currentTime + 5)
            }
        }
        window.addEventListener("keydown", onKeyDown)
        return () => window.removeEventListener("keydown", onKeyDown)
    }, [])

    async function togglePlayback() {
        const audio = sharedAudio()
        if (!audio) return

        if (audio.paused) {
            try {
                await audio.play()
            } catch {
                setAudioStatus("Não foi possível iniciar a reprodução.")
            }
        } else {
            audio.pause()
        }
    }

    function playQueueOffset(offset: -1 | 1) {
        const activeQueue = readPlaybackQueue()
        const index = (activeQueue?.index ?? 0) + offset
        if (!activeQueue || index < 0 || index >= activeQueue.tracks.length) return
        void startPlayback(activeQueue.tracks[index], navigate, setAudioStatus, activeQueue.tracks, index)
    }

    function toggleShuffle() {
        if (!queue?.tracks.length) return
        if (shuffle && originalQueue.current) {
            sessionStorage.setItem("openmusic:playback-queue", JSON.stringify(originalQueue.current))
            setQueue(originalQueue.current)
            originalQueue.current = null
            setShuffle(false)
            return
        }
        const currentIndex = Math.max(0, queue.index)
        originalQueue.current = queue
        const upcoming = queue.tracks.slice(currentIndex + 1)
        const reordered = [...upcoming]
        for (let index = reordered.length - 1; index > 0; index--) {
            const randomIndex = Math.floor(Math.random() * (index + 1))
            ;[reordered[index], reordered[randomIndex]] = [reordered[randomIndex], reordered[index]]
        }
        const nextQueue = { tracks: [...queue.tracks.slice(0, currentIndex + 1), ...reordered], index: currentIndex }
        sessionStorage.setItem("openmusic:playback-queue", JSON.stringify(nextQueue))
        setQueue(nextQueue)
        setShuffle(true)
    }

    function toggleFavorite() {
        if (!current) return
        if (!hasSession()) {
            navigate("/login", { state: { returnTo: "/player" } })
            return
        }

        const favorites = loadFavorites()
        const alreadySaved = favorites.some(item => sameTrack(item, current))
        const updated = alreadySaved ? favorites.filter(item => !sameTrack(item, current)) : [current, ...favorites]
        localStorage.setItem(favoritesKey, JSON.stringify(updated))
        setIsFavorite(!alreadySaved)
    }

    async function openPlaylistDialog() {
        if (!current) return
        if (!hasSession()) {
            navigate("/login", { state: { returnTo: "/player" } })
            return
        }

        setPlaylistDialog(true)
        setPlaylistError("")
        setLoadingPlaylists(true)
        try {
            const remote = await getPlaylists()
            const cached = loadPlaylists()
            const loaded = remote.map(item => ({
                id: String(item.id),
                name: item.name,
                tracks: cached.find(value => value.id === String(item.id))?.tracks ?? [],
            }))
            setPlaylists(loaded)
            savePlaylists(loaded)
        } catch (cause) {
            setPlaylistError(cause instanceof Error ? cause.message : "Não foi possível carregar suas playlists.")
        } finally {
            setLoadingPlaylists(false)
        }
    }

    async function addCurrentToPlaylist(playlist: UserPlaylist) {
        if (!current || addingToPlaylist) return
        if (!hasSession()) {
            navigate("/login", { state: { returnTo: "/player" } })
            return
        }

        setAddingToPlaylist(true)
        setPlaylistError("")
        try {
            const apiMusicId = await addMusicToPlaylist(Number(playlist.id), current)
            const storedTrack: MusicResult = { ...current, apiMusicId }
            const updated = playlists.map(item =>
                item.id === playlist.id && !item.tracks.some(track => sameTrack(track, storedTrack))
                    ? { ...item, tracks: [...item.tracks, storedTrack] }
                    : item,
            )
            setPlaylists(updated)
            savePlaylists(updated)
            setPlaylistMessage(`Adicionada a “${playlist.name}”.`)
            setPlaylistDialog(false)
        } catch (cause) {
            setPlaylistError(cause instanceof Error ? cause.message : "Não foi possível adicionar a música.")
        } finally {
            setAddingToPlaylist(false)
        }
    }

    function retryAudio() {
        const audio = sharedAudio()
        if (!audio) return
        setAudioStatus("")
        audio.load()
        void audio.play().catch(() => setAudioStatus("Áudio carregado. Toque em reproduzir para iniciar."))
    }

    const title = current?.title ?? "Selecione uma música"
    const artist = current?.artist ?? ""
    const cover = current?.cover ?? ""
    const progress = duration ? Math.min((currentTime / duration) * 100, 100) : 0
    const hasPrevious = Boolean(queue && queue.index > 0)
    const hasNext = Boolean(queue && queue.index < queue.tracks.length - 1)

    return (
        <MusicLayout>
            <div className="relative mx-auto flex min-h-[calc(100dvh-1rem)] max-w-xl flex-col justify-start rounded-2xl px-1 py-2 sm:px-5 lg:min-h-[calc(100dvh-2rem)] lg:max-w-5xl lg:flex-row lg:items-center lg:justify-center lg:gap-16">
                <div className="relative flex shrink-0 items-center justify-between lg:absolute lg:inset-x-5 lg:top-5">
                    <button
                        onClick={() => navigate(-1)}
                        aria-label="Voltar"
                        className="rounded-full border border-white/10 bg-white/[.04] p-2.5 text-zinc-300 transition hover:bg-white/10"
                    >
                        <ArrowLeft size={18} />
                    </button>
                    <div className="text-center">
                        <p className="text-[9px] font-semibold uppercase tracking-[.22em] text-orange-400">Tocando agora</p>
                        <p className="mt-1 text-[10px] text-zinc-500">OpenMusic</p>
                    </div>
                    <span aria-hidden="true" className="w-9" />
                </div>

                <div className="relative mx-auto flex w-full min-h-0 flex-1 flex-col items-center justify-center gap-6 py-5 lg:flex-row lg:gap-16">
                    <div className="flex aspect-square w-[min(100%,36dvh)] items-center justify-center overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-1)] lg:w-[min(42vw,60dvh)]">
                        {cover ? (
                            <img src={cover} alt={`Capa de ${title}`} width={640} height={640} className="h-full w-full object-cover" />
                        ) : (
                            <ListMusic className="aspect-square w-full p-16 text-zinc-600" strokeWidth={1} />
                        )}
                    </div>

                    <div className="w-full max-w-md">
                        <div className="mb-6 flex items-center justify-between gap-4">
                            <div className="min-w-0">
                                <h1 className="truncate text-xl font-bold tracking-tight text-white sm:text-2xl">{title}</h1>
                                <p className="mt-1 truncate text-sm text-zinc-400">{artist}</p>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                                <button
                                    onClick={() => void openPlaylistDialog()}
                                    disabled={!current}
                                    aria-label="Adicionar à playlist"
                                    title="Adicionar à playlist"
                                    className="rounded-full border border-white/10 bg-white/[.04] p-3 text-zinc-400 transition hover:border-orange-500/30 hover:text-orange-400 disabled:opacity-40"
                                >
                                    <ListMusic size={19} />
                                </button>

                                <button
                                    onClick={toggleFavorite}
                                    disabled={!current}
                                    aria-label={isFavorite ? "Remover dos Favoritos" : "Adicionar aos Favoritos"}
                                    title={isFavorite ? "Remover dos Favoritos" : "Adicionar aos Favoritos"}
                                    aria-pressed={isFavorite}
                                    className={`rounded-full border border-white/10 bg-white/[.04] p-3 transition hover:border-orange-500/30 hover:text-orange-400 disabled:opacity-40 ${
                                        isFavorite ? "text-orange-500" : "text-zinc-400"
                                    }`}
                                >
                                    <Heart size={19} fill={isFavorite ? "currentColor" : "none"} />
                                </button>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <input
                                aria-label="Progresso da música"
                                type="range"
                                min={0}
                                max={duration || 0}
                                step={0.1}
                                value={Math.min(currentTime, duration || 0)}
                                onChange={event => {
                                    const time = Number(event.target.value)
                                    setCurrentTime(time)
                                    const audio = sharedAudio()
                                    if (audio) audio.currentTime = time
                                }}
                                disabled={!duration}
                                style={{ background: `linear-gradient(to right, var(--app-accent) ${progress}%, color-mix(in srgb, var(--app-text-muted) 25%, transparent) ${progress}%)` }}
                                className="h-2 w-full cursor-pointer appearance-none rounded-full accent-orange-500 shadow-[0_0_14px_rgba(255,106,26,.2)] disabled:cursor-default disabled:opacity-50"
                            />
                            <div className="flex justify-between text-[10px] font-medium tabular-nums text-zinc-500">
                                <span>{formatTime(currentTime)}</span>
                                <span>{duration ? formatTime(duration) : "--:--"}</span>
                            </div>
                        </div>

                        <div className="mt-4 flex items-center justify-between px-1 sm:px-5">
                            <button onClick={toggleShuffle} aria-label={shuffle ? "Desativar aleatório" : "Ativar aleatório"} aria-pressed={shuffle} disabled={!queue?.tracks.length} className={`grid h-11 w-11 place-items-center rounded-full transition ${shuffle ? "text-[var(--app-accent-text)]" : "text-[var(--app-text-muted)] hover:text-[var(--app-text)]"} disabled:opacity-40`}>
                                <Shuffle size={17} />
                            </button>
                            <button
                                onClick={() => playQueueOffset(-1)}
                                aria-label="Anterior"
                                disabled={!hasPrevious}
                                className="grid h-11 w-11 place-items-center rounded-full text-[var(--app-text-muted)] transition hover:text-[var(--app-text)] disabled:opacity-40"
                            >
                                <SkipBack size={20} fill="currentColor" />
                            </button>

                            <button
                                onClick={() => void togglePlayback()}
                                disabled={!audioUrl}
                                aria-label={playing ? "Pausar" : "Tocar"}
                                className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--app-accent)] text-[var(--app-accent-contrast)] shadow-[var(--app-player-shadow)] transition hover:scale-105 hover:bg-[var(--app-accent-hover)] active:scale-95 disabled:opacity-50"
                            >
                                {playing ? (
                                    <Pause size={25} fill="currentColor" />
                                ) : (
                                    <Play size={25} fill="currentColor" className="translate-x-0.5" />
                                )}
                            </button>

                            <button
                                onClick={() => playQueueOffset(1)}
                                aria-label="Próxima"
                                disabled={!hasNext}
                                className="grid h-11 w-11 place-items-center rounded-full text-[var(--app-text-muted)] transition hover:text-[var(--app-text)] disabled:opacity-40"
                            >
                                <SkipForward size={20} fill="currentColor" />
                            </button>
                            <button onClick={() => setRepeat(value => !value)} aria-label={repeat ? "Desativar repetição" : "Repetir faixa"} aria-pressed={repeat} className={`grid h-11 w-11 place-items-center rounded-full transition ${repeat ? "text-[var(--app-accent-text)]" : "text-[var(--app-text-muted)] hover:text-[var(--app-text)]"}`}>
                                <Repeat size={17} />
                            </button>
                        </div>

                        <div className="mt-4 flex items-center justify-between gap-4 border-t border-[var(--app-border)] pt-3">
                            <label className="flex min-w-0 flex-1 items-center gap-2 text-[var(--app-text-muted)]"><Volume2 size={16} className="shrink-0" /><input aria-label="Volume" type="range" min={0} max={1} step={0.01} value={volume} onChange={event => setVolume(Number(event.target.value))} className="h-1.5 w-full cursor-pointer accent-orange-500" /></label>
                            <button type="button" onClick={() => setQueueOpen(true)} aria-label="Abrir fila de reprodução" className="relative flex min-h-11 items-center gap-2 rounded-xl px-3 text-xs font-medium text-[var(--app-text-muted)] transition hover:bg-[var(--app-surface-2)] hover:text-[var(--app-text)]"><ListMusic size={17} /> Fila <span className="rounded-full bg-[var(--app-surface-2)] px-1.5 py-0.5 text-[10px] tabular-nums">{queue?.tracks.length ?? 0}</span></button>
                        </div>

                        <div className="mt-4 flex min-h-4 items-center justify-between text-[10px] text-zinc-500">
                            <span role="status">{playlistMessage || audioStatus}</span>
                            {audioUrl && (
                                <button
                                    type="button"
                                    onClick={retryAudio}
                                    className="text-orange-400 transition hover:text-orange-300"
                                >
                                    Recarregar áudio
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {queueOpen && (
                <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/65 p-0 sm:items-center sm:p-5" role="dialog" aria-modal="true" aria-label="Fila de reprodução">
                    <section className="w-full max-w-lg overflow-hidden rounded-t-2xl border border-[var(--app-border)] bg-[var(--app-surface-1)] sm:rounded-2xl">
                        <header className="flex items-center justify-between border-b border-[var(--app-border)] px-5 py-4"><div><h2 className="text-base font-semibold">Fila de reprodução</h2><p className="mt-1 text-xs text-[var(--app-text-muted)]">{queue?.tracks.length ?? 0} faixas</p></div><button onClick={() => setQueueOpen(false)} aria-label="Fechar fila" className="grid h-11 w-11 place-items-center rounded-xl text-[var(--app-text-muted)] hover:bg-[var(--app-surface-2)]"><X size={18} /></button></header>
                        <ol className="max-h-[65dvh] divide-y divide-[var(--app-border)] overflow-y-auto p-2">
                            {queue?.tracks.map((track, index) => (
                                <li key={`${track.sourceApplication}:${track.id}:${index}`}>
                                    <button onClick={() => { void startPlayback(track, navigate, setAudioStatus, queue.tracks, index); setQueueOpen(false) }} className={`flex min-h-14 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-[var(--app-surface-2)] ${index === queue.index ? "text-[var(--app-accent-text)]" : "text-[var(--app-text)]"}`}>
                                        <span className="grid w-5 place-items-center text-xs tabular-nums text-[var(--app-text-muted)]">{index === queue.index && playing ? <span aria-label="Tocando agora" className="h-2 w-2 rounded-full bg-[var(--app-accent)]" /> : String(index + 1)}</span>
                                        {track.cover ? <img src={track.cover} alt="" width={40} height={40} className="h-10 w-10 rounded-md object-cover" /> : <span className="grid h-10 w-10 place-items-center rounded-md bg-[var(--app-surface-2)]"><ListMusic size={16} /></span>}
                                        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{track.title}</span><span className="mt-0.5 block truncate text-xs text-[var(--app-text-muted)]">{track.artist}</span></span>
                                    </button>
                                </li>
                            ))}
                        </ol>
                    </section>
                </div>
            )}

            {playlistDialog && (
                <div
                    className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 p-4 sm:items-center"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Escolher playlist"
                >
                    <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#191919] p-5">
                        <div className="mb-4 flex items-center justify-between">
                            <div>
                                <h2 className="text-sm font-semibold">Adicionar à playlist</h2>
                                <p className="mt-1 truncate text-xs text-zinc-500">{current?.title}</p>
                            </div>
                            <button
                                onClick={() => {
                                    setPlaylistDialog(false)
                                    setPlaylistError("")
                                }}
                                aria-label="Fechar"
                                className="rounded-lg p-2 text-zinc-400 hover:bg-white/10"
                            >
                                <ArrowLeft size={17} />
                            </button>
                        </div>

                        {loadingPlaylists ? (
                            <p className="py-5 text-center text-xs text-zinc-500">Carregando playlists…</p>
                        ) : playlists.length > 0 ? (
                            <div className="max-h-64 space-y-2 overflow-y-auto">
                                {playlists.map(playlist => (
                                    <button
                                        key={playlist.id}
                                        disabled={addingToPlaylist}
                                        onClick={() => void addCurrentToPlaylist(playlist)}
                                        className="flex w-full items-center gap-3 rounded-xl bg-white/[.05] p-3 text-left text-xs hover:bg-white/10 disabled:opacity-50"
                                    >
                                        <ListMusic size={17} className="text-orange-400" />
                                        {playlist.name}
                                        <span className="ml-auto text-zinc-500">
                                            {addingToPlaylist ? "Salvando…" : "Adicionar"}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <div className="rounded-xl bg-white/[.04] p-4 text-xs text-zinc-400">
                                Você ainda não tem playlists.
                                <button
                                    onClick={() => {
                                        setPlaylistDialog(false)
                                        navigate("/library")
                                    }}
                                    className="mt-3 block font-semibold text-orange-400"
                                >
                                    Criar playlist
                                </button>
                            </div>
                        )}

                        {playlistError && (
                            <p role="alert" className="mt-3 text-xs text-red-300">
                                {playlistError}
                            </p>
                        )}
                    </div>
                </div>
            )}
        </MusicLayout>
    )
}

export default PlayerPage
