import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { ArrowLeft, Pause, Play, Radio } from "lucide-react"
import type { RadioStation } from "@/lib/openMusicApi"
import { currentRadioStationKey, currentRadioStreamKey, sharedAudio } from "@/features/music/music-storage"
import { MusicLayout } from "@/features/components/music-layout"

function readStoredStation(): RadioStation | null {
    try {
        const value = sessionStorage.getItem(currentRadioStationKey)
        return value ? (JSON.parse(value) as RadioStation) : null
    } catch {
        return null
    }
}

function readStoredVolume(): number {
    try {
        const value = Number(localStorage.getItem("openmusic:volume"))
        return Number.isFinite(value) && value >= 0 && value <= 1 ? value : 0.8
    } catch {
        return 0.8
    }
}

/** Player dedicado à reprodução ao vivo de estações de rádio, com controle de volume. */
export function RadioPlayerPage() {
    const navigate = useNavigate()
    const [station] = useState<RadioStation | null>(readStoredStation)
    const [streamUrl] = useState(() => sessionStorage.getItem(currentRadioStreamKey) ?? "")
    const [playing, setPlaying] = useState(() => sharedAudio()?.paused === false)
    const [volume, setVolume] = useState(readStoredVolume)
    const [status, setStatus] = useState(() => (sharedAudio() ? "" : "Player de áudio indisponível."))

    useEffect(() => {
        if (!station || !streamUrl) {
            navigate("/radio", { replace: true })
            return
        }

        const audio = sharedAudio()
        if (!audio) return

        if (audio.src !== streamUrl) {
            audio.src = streamUrl
            audio.load()
        }

        const onPlay = () => {
            setPlaying(true)
            setStatus("Ao vivo")
        }
        const onPause = () => {
            setPlaying(false)
            setStatus("Transmissão pausada")
        }
        const onWaiting = () => setStatus("")
        const onError = () => {
            setPlaying(false)
            setStatus("Não foi possível carregar esta transmissão.")
        }

        audio.addEventListener("play", onPlay)
        audio.addEventListener("pause", onPause)
        audio.addEventListener("waiting", onWaiting)
        audio.addEventListener("error", onError)

        void audio.play().catch(() => setStatus("Toque em reproduzir para iniciar a transmissão."))

        return () => {
            audio.removeEventListener("play", onPlay)
            audio.removeEventListener("pause", onPause)
            audio.removeEventListener("waiting", onWaiting)
            audio.removeEventListener("error", onError)
        }
    }, [navigate, station, streamUrl])

    useEffect(() => {
        const audio = sharedAudio()
        if (!audio) return
        audio.volume = volume
        try {
            localStorage.setItem("openmusic:volume", String(volume))
        } catch {
            // Keep the current playback volume for this session.
        }
    }, [volume])

    async function togglePlayback() {
        const audio = sharedAudio()
        if (!audio) return

        if (audio.paused) {
            try {
                await audio.play()
            } catch {
                setStatus("Não foi possível iniciar a transmissão.")
            }
        } else {
            audio.pause()
        }
    }

    return (
        <MusicLayout>
            <div className="relative mx-auto flex min-h-[calc(100dvh-1.5rem)] w-full max-w-6xl flex-col justify-start gap-5 px-1 py-3 sm:px-5 xl:flex-row xl:items-center xl:justify-center xl:gap-12 xl:px-10">
                <div className="relative flex shrink-0 items-center justify-between xl:absolute xl:inset-x-5 xl:top-5">
                    <button
                        onClick={() => navigate("/radio")}
                        aria-label="Voltar às estações"
                        className="grid h-11 w-11 place-items-center rounded-full border border-white/10 bg-white/[.04] text-zinc-300 transition hover:bg-white/10"
                    >
                        <ArrowLeft size={18} />
                    </button>
                    <div className="text-center">
                        <p className="text-[9px] font-semibold uppercase tracking-[.22em] text-orange-400">Rádio ao vivo</p>
                        <p className="mt-1 text-[10px] text-zinc-500">OpenMusic</p>
                    </div>
                    <span className="w-10" />
                </div>

                <div className="relative mx-auto flex w-full min-w-0 flex-1 flex-col items-center justify-center gap-6 py-3 xl:flex-row xl:gap-12">
                    <div className="flex aspect-square w-[min(78vw,28rem)] shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-1)] text-[var(--app-accent-text)] xl:w-[min(42vw,60dvh)]">
                        {station?.favicon ? (
                            <img
                                src={station.favicon}
                                alt={`Logo de ${station.name}`}
                                className="h-full w-full object-cover"
                                onError={event => {
                                    event.currentTarget.onerror = null
                                    event.currentTarget.src = "/favicon.svg"
                                }}
                            />
                        ) : (
                            <Radio size={100} strokeWidth={1.2} />
                        )}
                    </div>

                    <div className="w-full max-w-md min-w-0">
                        <div className="mb-7 text-center xl:text-left">
                            <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-red-500/10 px-3 py-1 text-[9px] font-bold uppercase tracking-widest text-red-400">
                                <span className="h-1.5 w-1.5 rounded-full bg-red-500" /> Ao vivo
                            </p>
                            <h1 className="truncate text-2xl font-bold tracking-tight sm:text-3xl">{station?.name ?? "Rádio"}</h1>
                            <p className="mt-2 truncate text-sm text-zinc-400">
                                {[station?.country, station?.language].filter(Boolean).join(" · ") || "Transmissão de rádio"}
                            </p>
                            {station?.tags && <p className="mt-2 line-clamp-2 text-xs text-zinc-500">{station.tags}</p>}
                        </div>

                        <div className="flex items-center justify-center gap-5">
                            <button
                                onClick={() => void togglePlayback()}
                                aria-label={playing ? "Pausar rádio" : "Reproduzir rádio"}
                                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[var(--app-accent)] text-[var(--app-accent-contrast)] transition hover:bg-[var(--app-accent-hover)] active:scale-95"
                            >
                                {playing ? (
                                    <Pause size={25} fill="currentColor" />
                                ) : (
                                    <Play size={25} fill="currentColor" className="translate-x-0.5" />
                                )}
                            </button>
                        </div>

                        <div className="mt-7 flex min-w-0 items-center gap-3">
                            <span className="text-[10px] text-zinc-500">Volume</span>
                            <input
                                aria-label="Volume da rádio"
                                type="range"
                                min={0}
                                max={1}
                                step={0.01}
                                value={volume}
                                onChange={event => setVolume(Number(event.target.value))}
                                className="h-1.5 min-w-0 flex-1 cursor-pointer accent-orange-500"
                            />
                            <span className="w-8 text-right text-[10px] tabular-nums text-zinc-500">
                                {Math.round(volume * 100)}%
                            </span>
                        </div>

                        {status && (
                            <p role="status" className="mt-5 text-center text-[10px] text-zinc-500">
                                {status}
                            </p>
                        )}
                    </div>
                </div>
            </div>
        </MusicLayout>
    )
}

export default RadioPlayerPage
