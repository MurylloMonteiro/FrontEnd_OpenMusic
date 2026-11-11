import { useEffect, useMemo, useState } from "react"
import {
    ListMusic,
    Play,
    Plus,
    Search as SearchIcon,
    Trash2,
    X,
} from "lucide-react"
import { Input } from "@/components/ui/input"
// Ajuste os caminhos conforme a sua estrutura de pastas.
import type { Music } from "@/features/components/carousel/carousel"
import type { Playlist } from "./playlists"

/* ------------------------------ Dados de exemplo -------------------------- */

const DEMO_PLAYLISTS: Playlist[] = [
    { id: 1, name: "Para ouvir no fim de tarde", owner: "Você", size: 14 },
    { id: 2, name: "Treino pesado", owner: "Você", size: 20 },
    { id: 3, name: "Forró de domingo", owner: "Você", size: 9 },
    { id: 4, name: "Foco total", owner: "Você", size: 12 },
    { id: 5, name: "Viagem de carro", owner: "Você", size: 0 },
].map(({ size, ...p }, pi) => ({
    ...p,
    tracks: Array.from({ length: size }, (_, i) => {
        const seed = pi * 20 + i + 1
        return {
            id: seed,
            title: `Música ${seed}`,
            artist: `Artista ${(seed % 6) + 1}`,
            cover: `https://picsum.photos/seed/music-${seed}/300/300`,
            duration: 150 + ((seed * 37) % 130),
        }
    }),
}))

/* -------------------------------- Utilitários ----------------------------- */

function normalize(text: string): string {
    return text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()
}

/* -------------------------------- Componente ------------------------------ */

interface PlaylistsPageProps {
    playlists?: Playlist[]
    /** Abre a página da playlist */
    onOpen?: (playlist: Playlist) => void
    /** Toca a primeira música da playlist */
    onPlay?: (music: Music) => void
    onCreate?: (playlist: Playlist) => void
    onDelete?: (playlist: Playlist) => void
}

function PlaylistsPage({
    playlists = DEMO_PLAYLISTS,
    onOpen,
    onPlay,
    onCreate,
    onDelete,
}: PlaylistsPageProps) {
    const [items, setItems] = useState<Playlist[]>(playlists)
    const [filter, setFilter] = useState<string>("")
    const [debouncedFilter, setDebouncedFilter] = useState(filter)
    const [creating, setCreating] = useState<boolean>(false)
    const [newName, setNewName] = useState<string>("")
    const [confirmingId, setConfirmingId] = useState<number | null>(null)

    useEffect(() => {
        const timer = window.setTimeout(() => setDebouncedFilter(filter), 2000)
        return () => window.clearTimeout(timer)
    }, [filter])

    const visible = useMemo<Playlist[]>(() => {
        const q = normalize(debouncedFilter)
        if (!q) return items
        return items.filter((p) => normalize(p.name).includes(q))
    }, [items, debouncedFilter])

    /* ------------------------------- Ações ---------------------------------- */

    function handleCreate(e: React.FormEvent) {
        e.preventDefault()
        const name = newName.trim()
        if (!name) return

        const playlist: Playlist = {
            id: items.reduce((max, p) => Math.max(max, p.id), 0) + 1,
            name,
            owner: "Você",
            tracks: [],
        }

        setItems((prev) => [playlist, ...prev])
        onCreate?.(playlist)
        setNewName("")
        setCreating(false)
    }

    function cancelCreate() {
        setNewName("")
        setCreating(false)
    }

    function handleDelete(playlist: Playlist) {
        setItems((prev) => prev.filter((p) => p.id !== playlist.id))
        setConfirmingId(null)
        onDelete?.(playlist)
    }

    /* ---------------------------------- Render --------------------------------- */

    return (
        <section className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 pb-24 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-2xl font-bold tracking-tight text-white">
                    Suas playlists
                </h2>

                {!creating && (
                    <button
                        type="button"
                        onClick={() => setCreating(true)}
                        className="flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-transform hover:scale-105"
                    >
                        <Plus className="h-4 w-4" />
                        Nova playlist
                    </button>
                )}
            </div>

            {/* Criar playlist */}
            {creating && (
                <form
                    onSubmit={handleCreate}
                    onKeyDown={(e) => {
                        if (e.key === "Escape") cancelCreate()
                    }}
                    className="flex flex-col gap-3 rounded-xl bg-white/10 p-4 sm:flex-row sm:items-center"
                >
                    <Input
                        autoFocus
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        maxLength={60}
                        placeholder="Nome da playlist"
                        aria-label="Nome da playlist"
                        className="h-10 flex-1 rounded-full bg-muted/50 px-4 text-sm"
                    />
                    <div className="flex gap-2">
                        <button
                            type="submit"
                            disabled={!newName.trim()}
                            className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity disabled:opacity-50"
                        >
                            Criar playlist
                        </button>
                        <button
                            type="button"
                            onClick={cancelCreate}
                            className="rounded-full bg-white/10 px-4 py-2 text-sm font-medium text-white/80 transition-colors hover:bg-white/20 hover:text-white"
                        >
                            Cancelar
                        </button>
                    </div>
                </form>
            )}

            {/* Filtro */}
            {items.length > 0 && (
                <div className="relative w-full sm:max-w-sm">
                    <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                        placeholder="Filtrar playlists"
                        aria-label="Filtrar playlists"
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
            )}

            {/* Estados vazios */}
            {items.length === 0 && (
                <div className="flex flex-col items-center gap-3 py-16 text-center text-white/60">
                    <ListMusic className="h-10 w-10" />
                    <p className="text-sm font-semibold text-white">
                        Você ainda não tem playlists
                    </p>
                    <p className="text-xs">
                        Toque em “Nova playlist” para criar a primeira.
                    </p>
                </div>
            )}

            {items.length > 0 && visible.length === 0 && (
                <div className="flex flex-col items-center gap-3 py-16 text-center text-white/60">
                    <SearchIcon className="h-10 w-10" />
                    <p className="text-sm">
                        Nenhuma playlist encontrada para{" "}
                        <span className="font-semibold text-white">
                            “{filter.trim()}”
                        </span>
                    </p>
                </div>
            )}

            {/* Grade de playlists */}
            {visible.length > 0 && (
                <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                    {visible.map((playlist) => {
                        const collage = playlist.tracks.slice(0, 4)
                        const count = playlist.tracks.length
                        const first = playlist.tracks[0]
                        const confirming = confirmingId === playlist.id

                        return (
                            <li key={playlist.id} className="group relative">
                                {/* Abrir playlist */}
                                <button
                                    type="button"
                                    onClick={() => onOpen?.(playlist)}
                                    className="block w-full space-y-2 text-left"
                                >
                                    <div className="grid aspect-square grid-cols-2 overflow-hidden rounded-lg bg-muted">
                                        {collage.length > 0 ? (
                                            collage.map((t) => (
                                                <img
                                                    key={t.id}
                                                    src={t.cover}
                                                    alt=""
                                                    loading="lazy"
                                                    draggable={false}
                                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                />
                                            ))
                                        ) : (
                                            <div className="col-span-2 flex items-center justify-center text-white/40">
                                                <ListMusic className="h-10 w-10" />
                                            </div>
                                        )}
                                    </div>
                                    <div>
                                        <p className="truncate text-sm font-medium text-white">
                                            {playlist.name}
                                        </p>
                                        <p className="truncate text-xs text-white/70">
                                            {count} {count === 1 ? "música" : "músicas"}
                                        </p>
                                    </div>
                                </button>

                                {/* Tocar: irmão do botão acima, para não aninhar botões */}
                                <div className="pointer-events-none absolute inset-x-0 top-0 aspect-square">
                                    {first && (
                                        <button
                                            type="button"
                                            aria-label={`Tocar ${playlist.name}`}
                                            onClick={() => onPlay?.(first)}
                                            className="pointer-events-auto absolute bottom-2 right-2 flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-all duration-200 focus-visible:translate-y-0 focus-visible:opacity-100 md:translate-y-2 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100"
                                        >
                                            <Play className="h-5 w-5 fill-current" />
                                        </button>
                                    )}

                                    <button
                                        type="button"
                                        aria-label={`Excluir ${playlist.name}`}
                                        onClick={() => setConfirmingId(playlist.id)}
                                        className="pointer-events-auto absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white/80 transition-all hover:text-white focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>

                                {/* Confirmação de exclusão */}
                                {confirming && (
                                    <div
                                        role="alertdialog"
                                        aria-label={`Excluir ${playlist.name}?`}
                                        className="absolute inset-x-0 top-0 flex aspect-square flex-col items-center justify-center gap-3 rounded-lg bg-black/85 p-3 text-center"
                                    >
                                        <p className="text-sm font-semibold text-white">
                                            Excluir esta playlist?
                                        </p>
                                        <div className="flex gap-2">
                                            <button
                                                type="button"
                                                autoFocus
                                                onClick={() => handleDelete(playlist)}
                                                className="rounded-full bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-500"
                                            >
                                                Excluir
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setConfirmingId(null)}
                                                className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/20"
                                            >
                                                Cancelar
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </li>
                        )
                    })}
                </ul>
            )}
        </section>
    )
}

export default PlaylistsPage
