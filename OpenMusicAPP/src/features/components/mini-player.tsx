import { useEffect, useState } from "react"
import { ListMusic, Pause, Play, Radio } from "lucide-react"
import type { MusicResult, RadioStation } from "@/lib/openMusicApi"
import { currentRadioStationKey, currentTrackKey, sharedAudio } from "@/features/music/music-storage"

function readSessionJson<T>(key: string): T | null {
    try {
        const value = sessionStorage.getItem(key)
        return value ? (JSON.parse(value) as T) : null
    } catch {
        return null
    }
}

/** Mini-player flutuante exibido sobre a navegação quando há música ou rádio ativa na sessão. */
export function MiniPlayer({ navigate }: { navigate: (path: string) => void }) {
    const [track, setTrack] = useState<MusicResult | null>(() => readSessionJson<MusicResult>(currentTrackKey))
    const [station, setStation] = useState<RadioStation | null>(() => readSessionJson<RadioStation>(currentRadioStationKey))
    const [playing, setPlaying] = useState(() => sharedAudio()?.paused === false)
    const [progress, setProgress] = useState(0)

    useEffect(() => {
        const audio = sharedAudio()

        const syncTrack = () => {
            setTrack(readSessionJson<MusicResult>(currentTrackKey))
            setStation(readSessionJson<RadioStation>(currentRadioStationKey))
        }
        const syncPlay = () => setPlaying(Boolean(audio && !audio.paused))
        const syncProgress = () => {
            setProgress(audio?.duration ? (audio.currentTime / audio.duration) * 100 : 0)
        }

        window.addEventListener("openmusic:trackchange", syncTrack)
        audio?.addEventListener("play", syncPlay)
        audio?.addEventListener("pause", syncPlay)
        audio?.addEventListener("timeupdate", syncProgress)
        audio?.addEventListener("ended", syncPlay)

        return () => {
            window.removeEventListener("openmusic:trackchange", syncTrack)
            audio?.removeEventListener("play", syncPlay)
            audio?.removeEventListener("pause", syncPlay)
            audio?.removeEventListener("timeupdate", syncProgress)
            audio?.removeEventListener("ended", syncPlay)
        }
    }, [])

    async function togglePlayback() {
        const audio = sharedAudio()
        if (!audio) return

        if (audio.paused) {
            try {
                await audio.play()
            } catch {
                /* Autoplay may require a direct user gesture. */
            }
        } else {
            audio.pause()
        }
    }

    if (!track && !station) return null

    const target = station ? "/radio/player" : "/player"
    const title = station?.name ?? track?.title ?? ""
    const subtitle = station
        ? `Rádio ao vivo${station.country ? ` · ${station.country}` : ""}`
        : (track?.artist ?? "")

    return (
        <div className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 mx-auto max-w-3xl sm:inset-x-6 lg:inset-x-auto lg:bottom-5 lg:left-[calc(50%+7.5rem)] lg:right-auto lg:mx-0 lg:w-[min(27rem,calc(100vw-18rem))] lg:-translate-x-1/2">
            <div className="relative flex h-[4.25rem] items-center gap-3 overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-1)] px-2.5 shadow-[var(--app-shadow)] sm:px-3">
                <button
                    type="button"
                    onClick={() => navigate(target)}
                    aria-label={`Abrir ${title} no player`}
                    className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-[var(--app-surface-2)] focus-visible:outline"
                >
                    {station ? (
                        station.favicon ? (
                            <img
                                src={station.favicon}
                                alt=""
                                width={40} height={40} className="h-10 w-10 shrink-0 rounded-xl object-cover"
                                onError={event => {
                                    event.currentTarget.onerror = null
                                    event.currentTarget.src = "/favicon.svg"
                                }}
                            />
                        ) : (
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--app-surface-2)] text-[var(--app-accent-text)]">
                                <Radio size={19} />
                            </span>
                        )
                    ) : track?.cover ? (
                        <img src={track.cover} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-xl object-cover" />
                    ) : (
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center text-zinc-400">
                            <ListMusic size={19} />
                        </span>
                    )}
                </button>

                <button onClick={() => navigate(target)} aria-label={`Abrir ${title} no player`} className="flex min-w-0 min-h-11 flex-1 items-center text-left">
                    <span className="min-w-0">
                        <span className="block truncate text-xs font-semibold">{title}</span>
                        <span className="mt-0.5 block truncate text-xs text-[var(--app-text-muted)]">{subtitle}</span>
                    </span>
                </button>

                <button onClick={() => navigate(target)} aria-label="Abrir player" className="hidden h-11 w-11 place-items-center rounded-xl text-[var(--app-text-muted)] hover:bg-[var(--app-surface-2)] lg:grid">
                    {station ? <Radio size={18} /> : <ListMusic size={18} />}
                </button>

                <button
                    onClick={() => void togglePlayback()}
                    aria-label={playing ? (station ? "Pausar rádio" : "Pausar") : station ? "Reproduzir rádio" : "Reproduzir"}
                    className="mr-1 grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--app-accent)] text-[var(--app-accent-contrast)] transition hover:bg-[var(--app-accent-hover)]"
                >
                    {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
                </button>

                {!station && (
                    <div className="absolute inset-x-0 bottom-0 h-0.5 bg-[var(--app-border)]">
                        <div style={{ width: `${progress}%` }} className="h-full bg-[var(--app-accent)] transition-[width]" />
                    </div>
                )}
            </div>
        </div>
    )
}
