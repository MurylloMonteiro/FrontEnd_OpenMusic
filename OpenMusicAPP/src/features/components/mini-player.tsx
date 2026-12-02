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
        <div className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 mx-auto max-w-3xl sm:inset-x-6">
            <div className="relative flex h-[4.5rem] items-center gap-3 overflow-hidden rounded-2xl border border-white/10 bg-[#242120]/95 px-2.5 shadow-[0_12px_40px_rgba(0,0,0,.5)] backdrop-blur-2xl">
                <button onClick={() => navigate(target)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    {station ? (
                        station.favicon ? (
                            <img
                                src={station.favicon}
                                alt=""
                                className="h-10 w-10 shrink-0 rounded-xl object-cover"
                                onError={event => {
                                    event.currentTarget.onerror = null
                                    event.currentTarget.src = "/favicon.svg"
                                }}
                            />
                        ) : (
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-950/50 text-orange-300">
                                <Radio size={19} />
                            </span>
                        )
                    ) : track?.cover ? (
                        <img src={track.cover} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover" />
                    ) : (
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[.05] text-zinc-400">
                            <ListMusic size={19} />
                        </span>
                    )}

                    <span className="min-w-0">
                        <span className="block truncate text-xs font-semibold">{title}</span>
                        <span className="mt-0.5 block truncate text-[10px] text-zinc-400">{subtitle}</span>
                    </span>
                </button>

                <button onClick={() => navigate(target)} aria-label="Abrir player" className="hidden text-zinc-400 sm:block">
                    {station ? <Radio size={18} /> : <ListMusic size={18} />}
                </button>

                <button
                    onClick={() => void togglePlayback()}
                    aria-label={playing ? (station ? "Pausar rádio" : "Pausar") : station ? "Reproduzir rádio" : "Reproduzir"}
                    className="mr-1 rounded-full p-2.5 text-white transition hover:bg-white/10"
                >
                    {playing ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}
                </button>

                {!station && (
                    <div className="absolute inset-x-0 bottom-0 h-0.5 bg-white/10">
                        <div style={{ width: `${progress}%` }} className="h-full bg-orange-500 transition-[width]" />
                    </div>
                )}
            </div>
        </div>
    )
}
