import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Clock3, Disc3, ListMusic, Plus, Search, Sparkles, X } from "lucide-react"
import { addMusicToPlaylist, searchMusic, type MusicResult } from "@/lib/openMusicApi"
import { hasSession } from "@/lib/auth"
import {
    fetchAndSyncPlaylists,
    loadPlaylists,
    sameTrack,
    savePlaylists,
    searchThemes,
    type UserPlaylist,
} from "@/features/music/music-storage"
import { startPlayback } from "@/features/music/playback"
import { ApiTrackCard } from "@/features/components/api-track-card"
import { MusicLayout } from "@/features/components/music-layout"

const RECENT_SEARCHES_KEY = "openmusic:recent-searches"

function readRecentSearches(): string[] {
    try {
        const value: unknown = JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY) ?? "[]")
        return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").slice(0, 6) : []
    } catch {
        return []
    }
}

/** Tela de busca por músicas, artistas e temas, com opção de adicionar faixas às playlists. */
export function SearchPage() {
    const navigate = useNavigate()
    const [query, setQuery] = useState("")
    const [results, setResults] = useState<MusicResult[]>([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")
    const [trackToAdd, setTrackToAdd] = useState<MusicResult | null>(null)
    const [playlists, setPlaylists] = useState<UserPlaylist[]>(loadPlaylists)
    const [adding, setAdding] = useState(false)
    const [modalError, setModalError] = useState("")
    const [recentSearches, setRecentSearches] = useState<string[]>(readRecentSearches)

    function handleQueryChange(nextQuery: string) {
        setQuery(nextQuery)
        if (!nextQuery.trim()) {
            setResults([])
            setError("")
            setLoading(false)
        }
    }

    useEffect(() => {
        const term = query.trim()
        if (!term) return

        let active = true
        const timer = window.setTimeout(async () => {
            setLoading(true)
            setError("")
            try {
                const found = await searchMusic(term)
                if (active) {
                    setResults(found)
                    const currentRecents = readRecentSearches()
                    const updated = [term, ...currentRecents.filter(item => item.toLocaleLowerCase() !== term.toLocaleLowerCase())].slice(0, 6)
                    setRecentSearches(updated)
                    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated))
                }
            } catch (cause) {
                if (active) setError(cause instanceof Error ? cause.message : "Não foi possível buscar músicas.")
            } finally {
                if (active) setLoading(false)
            }
        }, 350)

        return () => {
            active = false
            window.clearTimeout(timer)
        }
    }, [query])

    async function refreshPlaylists() {
        try {
            const loaded = await fetchAndSyncPlaylists()
            setPlaylists(loaded)
        } catch (cause) {
            setModalError(cause instanceof Error ? cause.message : "Não foi possível carregar suas playlists.")
        }
    }

    function openAddDialog(track: MusicResult) {
        if (!hasSession()) {
            navigate("/login", { state: { returnTo: "/search" } })
            return
        }
        setPlaylists(loadPlaylists())
        setTrackToAdd(track)
        setModalError("")
        void refreshPlaylists()
    }

    async function addTrack(playlist: UserPlaylist) {
        if (!trackToAdd || adding) return
        if (!hasSession()) {
            navigate("/login", { state: { returnTo: "/search" } })
            return
        }

        setAdding(true)
        setModalError("")
        try {
            const apiMusicId = await addMusicToPlaylist(Number(playlist.id), trackToAdd)
            const storedTrack: MusicResult = { ...trackToAdd, apiMusicId }
            const updated = playlists.map(item =>
                item.id === playlist.id && !item.tracks.some(track => sameTrack(track, storedTrack))
                    ? { ...item, tracks: [...item.tracks, storedTrack] }
                    : item,
            )
            savePlaylists(updated)
            setPlaylists(updated)
            setTrackToAdd(null)
        } catch (cause) {
            setModalError(cause instanceof Error ? cause.message : "Não foi possível adicionar a música.")
        } finally {
            setAdding(false)
        }
    }

    const userPlaylists = playlists.filter(item => /^\d+$/.test(item.id))

    return (
        <MusicLayout>
            <header className="relative mb-6 overflow-hidden rounded-2xl border border-[var(--app-border)] bg-gradient-to-br from-[var(--app-surface-1)] via-[var(--app-surface-1)] to-[var(--app-accent)]/15 p-5 sm:p-7">
                <div className="relative z-10 max-w-xl">
                    <p className="mb-2 inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.2em] text-[var(--app-accent-text)]"><Sparkles size={13} /> Descubra seu próximo som</p>
                    <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Buscar música</h1>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--app-text-muted)]">Procure faixas, artistas, álbuns e podcasts. Explore estilos e encontre algo novo para ouvir.</p>
                </div>
                <Disc3 aria-hidden="true" className="absolute -right-3 -top-5 h-32 w-32 rotate-12 text-[var(--app-accent-text)] opacity-[.12] sm:right-6 sm:top-1 sm:h-40 sm:w-40" strokeWidth={1} />
            </header>

            <label className="flex min-h-14 items-center gap-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-1)] px-4 text-[var(--app-text-muted)] shadow-[var(--app-shadow)] transition focus-within:border-[var(--app-accent)] focus-within:ring-2 focus-within:ring-[var(--app-accent)]/20">
                <Search size={20} className="shrink-0 text-[var(--app-accent-text)]" />
                <input
                    type="search"
                    aria-label="Buscar músicas, artistas e álbuns"
                    value={query}
                    onChange={event => handleQueryChange(event.target.value)}
                    placeholder="Artistas, músicas, álbuns..."
                    className="w-full bg-transparent text-sm text-[var(--app-text)] outline-none placeholder:text-[var(--app-text-muted)]"
                />
                {query && <button type="button" aria-label="Limpar busca" onClick={() => handleQueryChange("")} className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-[var(--app-surface-2)]"><X size={17} /></button>}
            </label>

            {query.trim() ? (
                <div className="mt-6 space-y-2">
                    {loading && results.length === 0 && Array.from({ length: 5 }, (_, index) => <div key={index} className="h-[4.5rem] animate-pulse rounded-xl bg-[var(--app-surface-1)]" />)}
                    {!loading && results.length > 0 && <div className="mb-3 flex items-center justify-between px-1"><h2 className="text-sm font-semibold">Resultados</h2><span className="text-xs text-[var(--app-text-muted)]">{results.length} {results.length === 1 ? "faixa" : "faixas"}</span></div>}
                    {error && (
                        <p role="alert" className="rounded-xl bg-red-950/50 p-3 text-xs text-red-300">
                            {error}
                        </p>
                    )}

                    {!loading && !error && results.length === 0 && (
                        <p className="text-xs text-zinc-500">Nenhuma música encontrada na API.</p>
                    )}

                    {results.map((track, index) => (
                        <div key={`${track.sourceApplication}:${track.id}-${index}`} className="flex items-center gap-2">
                            <div className="min-w-0 flex-1">
                                <ApiTrackCard
                                    compact
                                    track={track}
                                    onPlay={selected => void startPlayback(selected, navigate, setError, results, index)}
                                />
                            </div>
                            <button
                                type="button"
                                onClick={() => openAddDialog(track)}
                                aria-label={`Adicionar ${track.title} a uma playlist`}
                                className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[var(--app-accent-text)] hover:bg-[var(--app-surface-2)]"
                            >
                                <Plus size={18} />
                            </button>
                        </div>
                    ))}
                </div>
            ) : (
                <section className="mt-7 space-y-7">
                    {recentSearches.length > 0 && <div>
                        <div className="mb-3 flex items-center gap-2 text-[var(--app-text-muted)]"><Clock3 size={15} /><h2 className="text-sm font-semibold">Buscas recentes</h2></div>
                        <div className="flex flex-wrap gap-2">{recentSearches.map(term => <button key={term} type="button" onClick={() => handleQueryChange(term)} className="min-h-10 rounded-full border border-[var(--app-border)] bg-[var(--app-surface-1)] px-4 text-xs text-[var(--app-text-muted)] hover:text-[var(--app-text)]">{term}</button>)}</div>
                    </div>}
                    <div><h2 className="text-sm font-semibold">Explore por estilo</h2><p className="mt-1 text-xs text-[var(--app-text-muted)]">Escolha um gênero para ver o que combina com você.</p></div>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                        {searchThemes.map(theme => (
                            <button
                                key={theme.name}
                                type="button"
                                onClick={() => handleQueryChange(theme.name)}
                                className="group relative flex min-h-24 items-end overflow-hidden rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-1)] p-4 text-left text-sm font-semibold text-[var(--app-text)] transition hover:bg-[var(--app-surface-2)] focus-visible:outline"
                            >
                                <span className="absolute inset-y-0 left-0 w-1 bg-[var(--app-accent)] opacity-70 transition group-hover:w-1.5" />
                                <span className="relative">{theme.name}</span>
                            </button>
                        ))}
                    </div>
                </section>
            )}

            {trackToAdd && (
                <div
                    className="fixed inset-0 z-40 flex items-end justify-center overflow-x-hidden bg-black/70 p-3 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:items-center sm:p-5"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Escolher playlist"
                >
                    <div className="w-full min-w-0 max-w-md overflow-hidden rounded-2xl border border-white/10 bg-[#191919] p-5">
                        <div className="mb-4 flex min-w-0 items-center justify-between gap-3">
                            <div className="min-w-0 flex-1">
                                <h2 className="truncate text-sm font-semibold">Adicionar à playlist</h2>
                                <p className="mt-1 max-w-full truncate text-xs text-zinc-500" title={trackToAdd.title}>
                                    {trackToAdd.title}
                                </p>
                            </div>
                            <button
                                onClick={() => {
                                    setTrackToAdd(null)
                                    setModalError("")
                                }}
                                aria-label="Fechar"
                                className="ml-2 shrink-0 rounded-lg p-2 text-zinc-400 hover:bg-white/10"
                            >
                                <X size={17} />
                            </button>
                        </div>

                        {userPlaylists.length > 0 ? (
                            <div className="max-h-64 space-y-2 overflow-y-auto">
                                {userPlaylists.map(playlist => (
                                    <button
                                        key={playlist.id}
                                        disabled={adding}
                                        onClick={() => void addTrack(playlist)}
                                        className="flex w-full min-w-0 items-center gap-3 rounded-xl bg-white/[.05] p-3 text-left text-xs hover:bg-white/10 disabled:opacity-50"
                                    >
                                        <ListMusic size={17} className="shrink-0 text-orange-400" />
                                        <span className="min-w-0 flex-1 truncate">{playlist.name}</span>
                                        <span className="ml-auto shrink-0 text-zinc-500">
                                            {adding ? "Salvando…" : "Adicionar"}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <div className="rounded-xl bg-white/[.04] p-4 text-xs text-zinc-400">
                                Crie uma playlist na Biblioteca para adicionar esta música.
                                <button
                                    onClick={() => {
                                        setTrackToAdd(null)
                                        navigate("/library")
                                    }}
                                    className="mt-3 block font-semibold text-orange-400"
                                >
                                    Abrir Biblioteca
                                </button>
                            </div>
                        )}

                        {modalError && (
                            <p role="alert" className="mt-3 break-words text-xs text-red-300">
                                {modalError}
                            </p>
                        )}
                    </div>
                </div>
            )}
        </MusicLayout>
    )
}

export default SearchPage
