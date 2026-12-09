import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Radio } from "lucide-react"
import { getCurrentUser } from "@/lib/auth"
import { searchMusic, type MusicResult, type RadioStation } from "@/lib/openMusicApi"
import { topMusicFromResults } from "@/features/music/music-assistant"
import { loadRecentRadios, loadRecentTracks } from "@/features/music/music-storage"
import { startPlayback, startRadioPlayback } from "@/features/music/playback"
import { ChatbotWidget } from "@/features/components/chatbot-widget"
import { ApiTrackCard } from "@/features/components/api-track-card"
import { HorizontalCarousel } from "@/features/components/horizontal-carousel"
import { MusicLayout } from "@/features/components/music-layout"
import { Section } from "@/features/components/section"

/** Página inicial de descoberta com histórico recente, músicas populares, podcasts e assistente musical. */
export function HomePage() {
    const navigate = useNavigate()
    const [homeTracks, setHomeTracks] = useState<MusicResult[]>([])
    const [homePodcasts, setHomePodcasts] = useState<MusicResult[]>([])
    const [recentTracks, setRecentTracks] = useState<MusicResult[]>(loadRecentTracks)
    const [recentRadios, setRecentRadios] = useState<RadioStation[]>(loadRecentRadios)
    const [userName, setUserName] = useState("")
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [playError, setPlayError] = useState("")

    useEffect(() => {
        const syncRecentTracks = () => setRecentTracks(loadRecentTracks())
        const syncRecentRadios = () => setRecentRadios(loadRecentRadios())

        window.addEventListener("openmusic:recent-tracks-change", syncRecentTracks)
        window.addEventListener("openmusic:recent-radios-change", syncRecentRadios)
        return () => {
            window.removeEventListener("openmusic:recent-tracks-change", syncRecentTracks)
            window.removeEventListener("openmusic:recent-radios-change", syncRecentRadios)
        }
    }, [])

    useEffect(() => {
        let active = true
        getCurrentUser()
            .then(user => {
                if (active) setUserName(user.name)
            })
            .catch(() => {
                if (active) setUserName("")
            })

        return () => {
            active = false
        }
    }, [])

    useEffect(() => {
        let active = true
        searchMusic("músicas mais tocadas Brasil", 12)
            .then(items => {
                if (active) setHomeTracks(topMusicFromResults(items))
            })
            .catch(cause => {
                if (active) setError(cause instanceof Error ? cause.message : "Não foi possível carregar as músicas.")
            })
            .finally(() => {
                if (active) setLoading(false)
            })

        return () => {
            active = false
        }
    }, [])

    useEffect(() => {
        let active = true
        searchMusic("podcast", 20)
            .then(items => {
                if (active) setHomePodcasts(topMusicFromResults(items).slice(0, 12))
            })
            .catch(() => {
                if (active) setHomePodcasts([])
            })

        return () => {
            active = false
        }
    }, [])

    const initials = userName.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase() || "…"

    return (
        <MusicLayout>
            <div className="mb-7 flex min-w-0 items-end justify-between gap-3">
                <div className="min-w-0">
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-[.18em] text-[var(--app-accent-text)]">
                        Sua trilha sonora
                    </p>
                    <p className="text-2xl font-bold tracking-tight sm:text-3xl">Descobrir música</p>
                    <p className="mt-1 text-xs text-zinc-500 sm:text-sm">Resultados carregados do catálogo.</p>
                </div>

                <button
                    onClick={() => navigate("/account")}
                    aria-label="Seu perfil"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--app-border)] bg-[var(--app-surface-1)] text-xs font-bold text-[var(--app-accent-text)]"
                >
                    <span>{initials}</span>
                </button>
            </div>

            {playError && (
                <p role="alert" className="mb-4 rounded-xl bg-red-950/50 p-3 text-xs text-red-300">
                    {playError}
                </p>
            )}

            {recentTracks.length > 0 && (
                <div className="mb-8">
                    <Section title="Tocadas recentemente">
                        <HorizontalCarousel label="Tocadas recentemente">
                            {recentTracks.map((track, index) => (
                                <ApiTrackCard
                                    key={`${track.sourceApplication}:${track.id}`}
                                    track={track}
                                    onPlay={item => void startPlayback(item, navigate, setPlayError, recentTracks, index)}
                                />
                            ))}
                        </HorizontalCarousel>
                    </Section>
                </div>
            )}

            {recentRadios.length > 0 && (
                <div className="mb-8">
                    <Section title="Rádios ouvidas recentemente">
                        <HorizontalCarousel label="Rádios ouvidas recentemente">
                            {recentRadios.map(station => (
                                <button
                                    key={station.stationuuid}
                                    type="button"
                                    onClick={() => void startRadioPlayback(station, navigate, setPlayError)}
                                    className="w-36 shrink-0 snap-start rounded-2xl border border-white/[.05] bg-white/[.035] p-3 text-left transition hover:bg-white/[.07] sm:w-40"
                                >
                                    <span className="mb-3 flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-orange-950/40 text-orange-300">
                                        {station.favicon ? (
                                            <img
                                                src={station.favicon}
                                                alt=""
                                                className="h-full w-full object-cover"
                                                onError={event => {
                                                    event.currentTarget.onerror = null
                                                    event.currentTarget.src = "/favicon.svg"
                                                }}
                                            />
                                        ) : (
                                            <Radio size={32} />
                                        )}
                                    </span>
                                    <span className="block truncate text-xs font-semibold">
                                        {station.name || "Rádio sem nome"}
                                    </span>
                                    <span className="mt-1 block truncate text-[10px] text-zinc-500">
                                        {station.country || "Rádio ao vivo"}
                                    </span>
                                </button>
                            ))}
                        </HorizontalCarousel>
                    </Section>
                </div>
            )}

            <div className="min-w-0 space-y-9">
                <Section title="Mais populares do Brasil" action="Ver busca" onAction={() => navigate("/search")}>
                    <HorizontalCarousel label="Mais populares do Brasil">
                        {homeTracks.map((track, index) => (
                            <ApiTrackCard key={`${track.sourceApplication}:${track.id}`} track={track}
                                onPlay={item => void startPlayback(item, navigate, setPlayError, homeTracks, index)} />
                        ))}
                        {loading && homeTracks.length === 0 && Array.from({ length: 6 }, (_, index) => <div key={index} className="w-40 shrink-0 sm:w-44 lg:w-48"><div className="aspect-square animate-pulse rounded-lg bg-[var(--app-surface-1)]" /><div className="mt-3 h-3 w-3/4 animate-pulse rounded bg-[var(--app-surface-1)]" /><div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-[var(--app-surface-1)]" /></div>)}
                    </HorizontalCarousel>
                    {error && <p role="alert" className="mt-3 rounded-xl border border-red-500/15 bg-red-950/30 p-3 text-xs text-red-300">{error}</p>}
                    {!loading && !error && homeTracks.length === 0 && <p className="rounded-xl border border-[var(--app-border)] p-5 text-sm text-[var(--app-text-muted)]">Nenhuma música disponível agora.</p>}
                </Section>

                <Section title="Podcasts" action="Buscar podcasts" onAction={() => navigate("/search")}>
                    <HorizontalCarousel label="Podcasts">
                        {homePodcasts.map((track, index) => <ApiTrackCard key={`${track.sourceApplication}:${track.id}`} track={track}
                            onPlay={item => void startPlayback(item, navigate, setPlayError, homePodcasts, index)} />)}
                        {loading && homePodcasts.length === 0 && Array.from({ length: 5 }, (_, index) => <div key={index} className="w-40 shrink-0 sm:w-44 lg:w-48"><div className="aspect-square animate-pulse rounded-lg bg-[var(--app-surface-1)]" /><div className="mt-3 h-3 w-3/4 animate-pulse rounded bg-[var(--app-surface-1)]" /></div>)}
                    </HorizontalCarousel>
                    {!loading && homePodcasts.length === 0 && <p className="text-sm text-[var(--app-text-muted)]">Nenhum podcast disponível agora.</p>}
                </Section>
            </div>

            <ChatbotWidget navigate={navigate} onPlaybackError={setPlayError} />
        </MusicLayout>
    )
}

export default HomePage
