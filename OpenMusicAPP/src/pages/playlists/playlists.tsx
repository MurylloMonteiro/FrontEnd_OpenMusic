import { useEffect, useMemo, useState } from "react"
import {
    Clock,
    Heart,
    ListMusic,
    Pause,
    Play,
    Search as SearchIcon,
    Shuffle,
    X,
} from "lucide-react"
import { Input } from "@/components/ui/input"
// Ajuste o caminho conforme a sua estrutura de pastas.
import type { Music } from "@/features/components/carousel/carousel"

/* ------------------------------ Tipos e dados ----------------------------- */

export interface PlaylistTrack extends Music {
    /** duração em segundos */
    duration: number
}

export interface Playlist {
    id: number
    name: string
    description?: string
    owner: string
    tracks: PlaylistTrack[]
}

const DEMO_PLAYLIST: Playlist = {
    id: 1,
    name: "Para ouvir no fim de tarde",
    description: "Músicas calmas para desacelerar depois do trabalho.",
    owner: "Você",
    tracks: Array.from({ length: 14 }, (_, i) => ({
        id: i + 1,
        title: `Música ${i + 1}`,
        artist: `Artista ${(i % 5) + 1}`,
        cover: `https://picsum.photos/seed/music-${i + 1}/300/300`,
        duration: 150 + ((i * 37) % 130),
    })),
}

/* -------------------------------- Utilitários ----------------------------- */

function normalize(text: string): string {
    return text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()
}

// 215 -> "3:35"
function formatTime(seconds: number): string {
    const m = Math.floor(seconds / 60)
    const s = Math.floor(seconds % 60)
    return `${m}:${s.toString().padStart(2, "0")}`
}

// 4300 -> "1 h 11 min"
function formatTotal(seconds: number): string {
    const h = Math.floor(seconds / 3600)
    const m = Math.round((seconds % 3600) / 60)
    return h > 0 ? `${h} h ${m} min` : `${m} min`
}

/* -------------------------------- Componente ------------------------------ */

interface PlaylistPageProps {
    playlist?: Playlist
    onPlay?: (music: Music) => void
}

function Playlist({ playlist = DEMO_PLAYLIST, onPlay }: PlaylistPageProps) {
    const [tracks, setTracks] = useState<PlaylistTrack[]>(playlist.tracks)
    const [filter, setFilter] = useState<string>("")
    const [debouncedFilter, setDebouncedFilter] = useState(filter)
    const [currentId, setCurrentId] = useState<number | null>(null)
    const [isPlaying, setIsPlaying] = useState<boolean>(false)
    const [liked, setLiked] = useState<Set<number>>(new Set())

    useEffect(() => {
        const timer = window.setTimeout(() => setDebouncedFilter(filter), 2000)
        return () => window.clearTimeout(timer)
    }, [filter])

    const visible = useMemo<PlaylistTrack[]>(() => {
        const q = normalize(debouncedFilter)
        if (!q) return tracks
        return tracks.filter(
            (t) =>
                normalize(t.title).includes(q) || normalize(t.artist).includes(q)
        )
    }, [tracks, debouncedFilter])

    const totalSeconds = useMemo(
        () => tracks.reduce((sum, t) => sum + t.duration, 0),
        [tracks]
    )

    // Capa da playlist: colagem 2x2 com as primeiras músicas
    const collage = tracks.slice(0, 4)

    /* ------------------------------- Ações ---------------------------------- */

    function playTrack(track: PlaylistTrack) {
        // Clicar na música que já está tocando alterna play/pausa
        if (currentId === track.id) {
            setIsPlaying((p) => !p)
            return
        }
        setCurrentId(track.id)
        setIsPlaying(true)
        onPlay?.(track)
    }

    function playAll() {
        if (tracks.length === 0) return
        const current = tracks.find((t) => t.id === currentId)
        playTrack(current ?? tracks[0])
    }

    function playRandom() {
        if (tracks.length === 0) return
        const pool = tracks.filter((t) => t.id !== currentId)
        const list = pool.length > 0 ? pool : tracks
        const pick = list[Math.floor(Math.random() * list.length)]
        setCurrentId(pick.id)
        setIsPlaying(true)
        onPlay?.(pick)
    }

    function toggleLike(id: number) {
        setLiked((prev) => {
            const next = new Set(prev)
            if (next.has(id)) next.delete(id)
            else next.add(id)
            return next
        })
    }

    function removeTrack(id: number) {
        setTracks((prev) => prev.filter((t) => t.id !== id))
        if (currentId === id) {
            setCurrentId(null)
            setIsPlaying(false)
        }
    }

    const playlistIsPlaying =
        isPlaying && tracks.some((t) => t.id === currentId)

    /* ---------------------------------- Render --------------------------------- */

    return (
        <section className="mx-auto w-full max-w-5xl space-y-8 px-4 py-6 pb-24 sm:px-6">
            {/* Cabeçalho */}
            <header className="flex flex-col items-center gap-5 rounded-2xl bg-gradient-to-b from-white/10 to-transparent p-5 text-center sm:flex-row sm:items-end sm:gap-6 sm:text-left">
                <div className="grid aspect-square w-44 shrink-0 grid-cols-2 overflow-hidden rounded-lg bg-muted shadow-xl sm:w-52">
                    {collage.length > 0 ? (
                        collage.map((t) => (
                            <img
                                key={t.id}
                                src={t.cover}
                                alt=""
                                draggable={false}
                                className="h-full w-full object-cover"
                            />
                        ))
                    ) : (
                        <div className="col-span-2 flex items-center justify-center text-white/40">
                            <ListMusic className="h-12 w-12" />
                        </div>
                    )}
                </div>

                <div className="min-w-0 space-y-2">
                    <p className="text-sm font-medium text-white/70">Playlist</p>
                    <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">
                        {playlist.name}
                    </h1>
                    {playlist.description && (
                        <p className="text-sm text-white/70">
                            {playlist.description}
                        </p>
                    )}
                    <p className="text-sm text-white/70">
                        <span className="font-semibold text-white">
                            {playlist.owner}
                        </span>
                        {" · "}
                        {tracks.length} {tracks.length === 1 ? "música" : "músicas"}
                        {tracks.length > 0 && `, ${formatTotal(totalSeconds)}`}
                    </p>
                </div>
            </header>

            {/* Ações e filtro */}
            <div className="flex flex-wrap items-center gap-3">
                <button
                    type="button"
                    onClick={playAll}
                    disabled={tracks.length === 0}
                    aria-label={playlistIsPlaying ? "Pausar" : "Tocar playlist"}
                    className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105 disabled:opacity-50 disabled:hover:scale-100"
                >
                    {playlistIsPlaying ? (
                        <Pause className="h-6 w-6 fill-current" />
                    ) : (
                        <Play className="h-6 w-6 fill-current" />
                    )}
                </button>

                <button
                    type="button"
                    onClick={playRandom}
                    disabled={tracks.length === 0}
                    aria-label="Tocar em ordem aleatória"
                    className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white/80 transition-colors hover:bg-white/20 hover:text-white disabled:opacity-50"
                >
                    <Shuffle className="h-5 w-5" />
                </button>

                <div className="relative ml-auto w-full sm:w-64">
                    <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                        placeholder="Filtrar nesta playlist"
                        aria-label="Filtrar nesta playlist"
                        className="h-10 rounded-full bg-muted/50 pl-9 pr-9 text-sm"
                    />
                    {filter && (
                        <button
                            type="button"
                            aria-label="Limpar filtro"
                            onClick={() => setFilter("")}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-white"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    )}
                </div>
            </div>

            {/* Lista de músicas */}
            {tracks.length === 0 ? (
                <div className="flex flex-col items-center gap-3 py-16 text-center text-white/60">
                    <ListMusic className="h-10 w-10" />
                    <p className="text-sm font-semibold text-white">
                        Esta playlist está vazia
                    </p>
                    <p className="text-xs">
                        Busque uma música e adicione aqui para começar.
                    </p>
                </div>
            ) : visible.length === 0 ? (
                <div className="flex flex-col items-center gap-3 py-16 text-center text-white/60">
                    <SearchIcon className="h-10 w-10" />
                    <p className="text-sm">
                        Nenhuma música encontrada para{" "}
                        <span className="font-semibold text-white">
                            “{filter.trim()}”
                        </span>
                    </p>
                </div>
            ) : (
                <div>
                    <div className="grid grid-cols-[2rem_1fr_auto_2rem] items-center gap-3 border-b border-white/10 px-2 pb-2 text-xs text-white/60 sm:grid-cols-[2rem_1fr_auto_auto_2rem] sm:gap-4">
                        <span className="text-center">#</span>
                        <span>Título</span>
                        <span className="hidden w-16 sm:block" aria-hidden />
                        <span className="flex w-12 justify-end">
                            <Clock className="h-4 w-4" aria-label="Duração" />
                        </span>
                        <span aria-hidden />
                    </div>

                    <ul>
                        {visible.map((track) => {
                            const isCurrent = track.id === currentId
                            const isLiked = liked.has(track.id)
                            // posição real na playlist, mesmo com filtro ativo
                            const position =
                                tracks.findIndex((t) => t.id === track.id) + 1

                            return (
                                <li
                                    key={track.id}
                                    className="group grid grid-cols-[2rem_1fr_auto_2rem] items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-white/10 focus-within:bg-white/10 sm:grid-cols-[2rem_1fr_auto_auto_2rem] sm:gap-4"
                                >
                                    {/* Número / play */}
                                    <button
                                        type="button"
                                        onClick={() => playTrack(track)}
                                        aria-label={
                                            isCurrent && isPlaying
                                                ? `Pausar ${track.title}`
                                                : `Tocar ${track.title}`
                                        }
                                        className="flex h-8 w-8 items-center justify-center rounded text-sm text-white/60"
                                    >
                                        <span
                                            className={`${
                                                isCurrent
                                                    ? "hidden"
                                                    : "group-hover:hidden group-focus-within:hidden"
                                            }`}
                                        >
                                            {position}
                                        </span>
                                        <span
                                            className={`${
                                                isCurrent
                                                    ? "block text-primary"
                                                    : "hidden text-white group-hover:block group-focus-within:block"
                                            }`}
                                        >
                                            {isCurrent && isPlaying ? (
                                                <Pause className="h-4 w-4 fill-current" />
                                            ) : (
                                                <Play className="h-4 w-4 fill-current" />
                                            )}
                                        </span>
                                    </button>

                                    {/* Capa + título */}
                                    <div className="flex min-w-0 items-center gap-3">
                                        <img
                                            src={track.cover}
                                            alt=""
                                            loading="lazy"
                                            draggable={false}
                                            className="h-10 w-10 shrink-0 rounded object-cover"
                                        />
                                        <div className="min-w-0">
                                            <p
                                                className={`truncate text-sm font-medium ${
                                                    isCurrent
                                                        ? "text-primary"
                                                        : "text-white"
                                                }`}
                                            >
                                                {track.title}
                                            </p>
                                            <p className="truncate text-xs text-white/70">
                                                {track.artist}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Curtir */}
                                    <button
                                        type="button"
                                        onClick={() => toggleLike(track.id)}
                                        aria-pressed={isLiked}
                                        aria-label={
                                            isLiked
                                                ? `Descurtir ${track.title}`
                                                : `Curtir ${track.title}`
                                        }
                                        className={`hidden w-16 justify-center transition-colors sm:flex ${
                                            isLiked
                                                ? "text-primary"
                                                : "text-white/50 hover:text-white"
                                        }`}
                                    >
                                        <Heart
                                            className={`h-4 w-4 ${
                                                isLiked ? "fill-current" : ""
                                            }`}
                                        />
                                    </button>

                                    {/* Duração */}
                                    <span className="w-12 text-right text-xs tabular-nums text-white/60">
                                        {formatTime(track.duration)}
                                    </span>

                                    {/* Remover: visível no mobile e ao focar/hover no desktop */}
                                    <button
                                        type="button"
                                        onClick={() => removeTrack(track.id)}
                                        aria-label={`Remover ${track.title} da playlist`}
                                        className="flex h-8 w-8 items-center justify-center text-white/50 transition-colors hover:text-white focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100"
                                    >
                                        <X className="h-4 w-4" />
                                    </button>
                                </li>
                            )
                        })}
                    </ul>
                </div>
            )}
        </section>
    )
}

export default Playlist
