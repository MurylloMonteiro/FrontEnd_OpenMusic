import { useEffect, useMemo, useState } from "react"
import { Clock, Music2, Play, Search as SearchIcon, X } from "lucide-react"
import { Input } from "@/components/ui/input"

/* ------------------------------ Tipos e dados ----------------------------- */

// CORREÇÃO: `Music` não estava definido/importado, o que quebrava o TypeScript.
// Se você já tem esse tipo em outro arquivo, apague esta interface e importe-o,
// ex.: import type { Music } from "@/types/music"
export interface Music {
    id: number
    title: string
    artist: string
    cover: string
}

interface Track extends Music {
    genre: string
}

interface Artist {
    name: string
    cover: string
    tracks: number
}

type Tab = "all" | "tracks" | "artists"

const GENRES = [
    { name: "Pop", color: "from-pink-500 to-rose-600" },
    { name: "Rock", color: "from-red-500 to-orange-600" },
    { name: "Sertanejo", color: "from-amber-500 to-yellow-600" },
    { name: "Funk", color: "from-fuchsia-500 to-purple-600" },
    { name: "Forró", color: "from-orange-500 to-amber-600" },
    { name: "Hip Hop", color: "from-slate-500 to-zinc-700" },
    { name: "Eletrônica", color: "from-cyan-500 to-blue-600" },
    { name: "MPB", color: "from-emerald-500 to-teal-600" },
]

const ALL_TRACKS: Track[] = Array.from({ length: 48 }, (_, i) => ({
    id: i + 1,
    title: `Música ${i + 1}`,
    artist: `Artista ${(i % 8) + 1}`,
    genre: GENRES[i % GENRES.length].name,
    cover: `https://picsum.photos/seed/music-${i + 1}/300/300`,
}))

const STORAGE_KEY = "openmusic:recent-searches"
const MAX_RECENT = 8

const TABS: { id: Tab; label: string }[] = [
    { id: "all", label: "Tudo" },
    { id: "tracks", label: "Músicas" },
    { id: "artists", label: "Artistas" },
]

/* -------------------------------- Utilitários ----------------------------- */

// Ignora acentos e maiúsculas: "eletronica" encontra "Eletrônica"
function normalize(text: string): string {
    return text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()
}

function loadRecent(): string[] {
    try {
        const raw = localStorage.getItem(STORAGE_KEY)
        const parsed: unknown = raw ? JSON.parse(raw) : []
        return Array.isArray(parsed)
            ? parsed.filter((v): v is string => typeof v === "string")
            : []
    } catch {
        return []
    }
}

function saveRecent(list: string[]): void {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
    } catch {
        /* storage indisponível: segue sem salvar */
    }
}

function useDebounce<T>(value: T, delay = 2000): T {
    const [debounced, setDebounced] = useState<T>(value)

    useEffect(() => {
        const id = setTimeout(() => setDebounced(value), delay)
        return () => clearTimeout(id)
    }, [value, delay])

    return debounced
}

/* -------------------------------- Componente ------------------------------ */

interface SearchProps {
    items?: Track[]
    onPlay?: (music: Music) => void
}

function Search({ items = ALL_TRACKS, onPlay }: SearchProps) {
    const [query, setQuery] = useState<string>("")
    const [tab, setTab] = useState<Tab>("all")
    // CORREÇÃO: começa vazio e carrega no efeito, evitando erro de hidratação
    // (SSR/Next) e acesso ao localStorage durante a renderização.
    const [recent, setRecent] = useState<string[]>([])

    useEffect(() => {
        setRecent(loadRecent())
    }, [])

    const debouncedValue = useDebounce(query)
    // CORREÇÃO: ao limpar o campo, a tela volta ao início na hora,
    // em vez de mostrar resultados antigos por 250 ms.
    const debouncedQuery = query.trim() ? debouncedValue : ""
    const hasQuery = debouncedQuery.trim().length > 0

    /* Filtra músicas por título, artista ou gênero */
    const trackResults = useMemo<Track[]>(() => {
        const q = normalize(debouncedQuery)
        if (!q) return []

        return items.filter(
            (t) =>
                normalize(t.title).includes(q) ||
                normalize(t.artist).includes(q) ||
                normalize(t.genre).includes(q)
        )
    }, [debouncedQuery, items])

    /* Agrupa os artistas encontrados */
    const artistResults = useMemo<Artist[]>(() => {
        const q = normalize(debouncedQuery)
        if (!q) return []

        const map = new Map<string, Artist>()
        for (const t of items) {
            if (!normalize(t.artist).includes(q)) continue
            const current = map.get(t.artist)
            if (current) current.tracks += 1
            else map.set(t.artist, { name: t.artist, cover: t.cover, tracks: 1 })
        }
        return [...map.values()]
    }, [debouncedQuery, items])

    const showTracks = tab === "all" || tab === "tracks"
    const showArtists = tab === "all" || tab === "artists"
    const totalResults =
        (showTracks ? trackResults.length : 0) +
        (showArtists ? artistResults.length : 0)

    /* ---------------------------- Histórico recente ---------------------------- */

    function addRecent(term: string) {
        const clean = term.trim()
        if (!clean) return

        const next = [
            clean,
            ...recent.filter((r) => normalize(r) !== normalize(clean)),
        ].slice(0, MAX_RECENT)

        setRecent(next)
        saveRecent(next)
    }

    function removeRecent(term: string) {
        const next = recent.filter((r) => r !== term)
        setRecent(next)
        saveRecent(next)
    }

    function clearRecent() {
        setRecent([])
        saveRecent([])
    }

    function pickTerm(term: string) {
        setQuery(term)
        setTab("all")
        addRecent(term)
    }

    function handlePlay(music: Music) {
        addRecent(query)
        onPlay?.(music)
    }

    /* ---------------------------------- Render --------------------------------- */

    return (
        <section className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 pb-24 sm:px-6">
            <h2 className="text-2xl font-bold tracking-tight text-white">
                Buscar
            </h2>

            {/* Campo de busca */}
            <form
                role="search"
                onSubmit={(e) => {
                    e.preventDefault()
                    addRecent(query)
                }}
                className="relative"
            >
                <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === "Escape") setQuery("")
                    }}
                    placeholder="Músicas, artistas ou gêneros"
                    aria-label="Buscar"
                    className="h-12 rounded-full bg-muted/50 pl-12 pr-12 text-base"
                />
                {query && (
                    <button
                        type="button"
                        aria-label="Limpar busca"
                        onClick={() => setQuery("")}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-white"
                    >
                        <X className="h-5 w-5" />
                    </button>
                )}
            </form>

            {/* ------------------------- Sem busca: início ------------------------- */}
            {!hasQuery && (
                <div className="space-y-8">
                    {recent.length > 0 && (
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <h3 className="text-lg font-semibold text-white">
                                    Buscas recentes
                                </h3>
                                <button
                                    type="button"
                                    onClick={clearRecent}
                                    className="text-sm text-white/60 transition-colors hover:text-white"
                                >
                                    Limpar tudo
                                </button>
                            </div>

                            <ul className="divide-y divide-white/10">
                                {recent.map((term) => (
                                    <li
                                        key={term}
                                        className="flex items-center gap-3 py-2"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => pickTerm(term)}
                                            className="flex flex-1 items-center gap-3 text-left text-white/80 transition-colors hover:text-white"
                                        >
                                            <Clock className="h-4 w-4 shrink-0 text-white/50" />
                                            <span className="truncate">{term}</span>
                                        </button>
                                        <button
                                            type="button"
                                            aria-label={`Remover ${term}`}
                                            onClick={() => removeRecent(term)}
                                            className="text-white/50 transition-colors hover:text-white"
                                        >
                                            <X className="h-4 w-4" />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}

                    <div className="space-y-3">
                        <h3 className="text-lg font-semibold text-white">
                            Navegar por gêneros
                        </h3>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                            {GENRES.map((genre) => (
                                <button
                                    key={genre.name}
                                    type="button"
                                    onClick={() => pickTerm(genre.name)}
                                    className={`flex h-24 items-end rounded-xl bg-gradient-to-br ${genre.color} p-3 text-left text-lg font-bold text-white shadow-md transition-transform hover:scale-[1.03]`}
                                >
                                    {genre.name}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* ------------------------- Com busca: resultados ---------------------- */}
            {hasQuery && (
                <div className="space-y-6">
                    {/* Abas de filtro */}
                    <div className="flex gap-2" role="tablist">
                        {TABS.map(({ id, label }) => (
                            <button
                                key={id}
                                type="button"
                                role="tab"
                                aria-selected={tab === id}
                                onClick={() => setTab(id)}
                                className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                                    tab === id
                                        ? "bg-primary text-primary-foreground"
                                        : "bg-white/10 text-white/80 hover:bg-white/20"
                                }`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>

                    {/* Nenhum resultado */}
                    {totalResults === 0 && (
                        <div className="flex flex-col items-center gap-3 py-16 text-center text-white/60">
                            <Music2 className="h-10 w-10" />
                            <p className="text-sm">
                                Nenhum resultado para{" "}
                                <span className="font-semibold text-white">
                                    “{debouncedQuery.trim()}”
                                </span>
                            </p>
                            <p className="text-xs">
                                Confira a ortografia ou tente outro termo.
                            </p>
                        </div>
                    )}

                    {/* Artistas */}
                    {showArtists && artistResults.length > 0 && (
                        <div className="space-y-3">
                            <h3 className="text-lg font-semibold text-white">
                                Artistas
                            </h3>
                            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7">
                                {artistResults.map((artist) => (
                                    <button
                                        key={artist.name}
                                        type="button"
                                        onClick={() => pickTerm(artist.name)}
                                        className="group space-y-2 text-center"
                                    >
                                        <div className="aspect-square overflow-hidden rounded-full bg-muted">
                                            <img
                                                src={artist.cover}
                                                alt={artist.name}
                                                loading="lazy"
                                                draggable={false}
                                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                            />
                                        </div>
                                        <div>
                                            <p className="truncate text-sm font-medium text-white">
                                                {artist.name}
                                            </p>
                                            <p className="text-xs text-white/60">
                                                {artist.tracks}{" "}
                                                {artist.tracks === 1
                                                    ? "música"
                                                    : "músicas"}
                                            </p>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Músicas */}
                    {showTracks && trackResults.length > 0 && (
                        <div className="space-y-3">
                            <h3 className="text-lg font-semibold text-white">
                                Músicas{" "}
                                <span className="text-sm font-normal text-white/60">
                                    ({trackResults.length})
                                </span>
                            </h3>
                            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7">
                                {trackResults.map((music) => (
                                    <div key={music.id} className="group space-y-2">
                                        <div className="relative aspect-square overflow-hidden rounded-lg bg-muted">
                                            <img
                                                src={music.cover}
                                                alt={`Capa de ${music.title}`}
                                                loading="lazy"
                                                draggable={false}
                                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                            />
                                            {/* CORREÇÃO: o botão só aparecia no hover, então
                                                era inacessível no celular e pelo teclado.
                                                Agora fica visível no mobile e no foco. */}
                                            <button
                                                type="button"
                                                aria-label={`Tocar ${music.title}`}
                                                onClick={() => handlePlay(music)}
                                                className="absolute bottom-2 right-2 flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-all duration-200 focus-visible:translate-y-0 focus-visible:opacity-100 md:translate-y-2 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100"
                                            >
                                                <Play className="h-5 w-5 fill-current" />
                                            </button>
                                        </div>
                                        <div>
                                            <p className="truncate text-sm font-medium text-white">
                                                {music.title}
                                            </p>
                                            <p className="truncate text-xs text-white/70">
                                                {music.artist} · {music.genre}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </section>
    )
}

export default Search
