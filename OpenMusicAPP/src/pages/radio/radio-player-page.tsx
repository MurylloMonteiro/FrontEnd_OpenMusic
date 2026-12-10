import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { ArrowLeft, Pause, Play, Radio, RadioTower } from "lucide-react"
import { searchRadioStationsByCriteria, type RadioStation } from "@/lib/openMusicApi"
import { currentRadioStationKey, currentRadioStreamKey, sharedAudio } from "@/features/music/music-storage"
import { startRadioPlayback } from "@/features/music/playback"
import { MusicLayout } from "@/features/components/music-layout"

function readStoredStation(): RadioStation | null {
    try {
        const value = sessionStorage.getItem(currentRadioStationKey)
        return value ? (JSON.parse(value) as RadioStation) : null
    } catch {
        return null
    }
}

/** Player dedicado à reprodução ao vivo de estações de rádio. */
export function RadioPlayerPage() {
    const navigate = useNavigate()
    const [station, setStation] = useState<RadioStation | null>(readStoredStation)
    const [streamUrl, setStreamUrl] = useState(() => sessionStorage.getItem(currentRadioStreamKey) ?? "")
    const [playing, setPlaying] = useState(() => sharedAudio()?.paused === false)
    const [status, setStatus] = useState(() => (sharedAudio() ? "" : "Player de áudio indisponível."))
    const [tuning, setTuning] = useState(false)
    // Keep the initial station as the tuning anchor; subsequent picks must not drift the genre.
    const tuningAnchor = useRef<RadioStation | null>(readStoredStation())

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

    async function tuneNextStation() {
        const anchor = tuningAnchor.current
        if (!station || !anchor || tuning) return
        const anchorTags = (anchor.tags ?? "").split(/[;,]/).map(item => item.trim().toLocaleLowerCase()).filter(Boolean)
        const tag = anchorTags[0]
        if (!tag) {
            setStatus("A estação inicial não informa um tema para sintonizar outra rádio.")
            return
        }
        setTuning(true)
        setStatus(`Procurando outra estação de ${tag}…`)
        try {
            const matches = await searchRadioStationsByCriteria({ tag }, 100)
            const alternatives = matches.filter(item => {
                if (item.stationuuid === station.stationuuid || !(item.url_resolved?.startsWith("https://") || item.url?.startsWith("https://"))) return false
                const candidateTags = (item.tags ?? "").split(/[;,]/).map(value => value.trim().toLocaleLowerCase()).filter(Boolean)
                return candidateTags.some(value => anchorTags.includes(value))
            })
            if (!alternatives.length) {
                setStatus(`Não encontrei outra estação disponível de ${tag}.`)
                return
            }
            const next = alternatives[Math.floor(Math.random() * alternatives.length)]
            await startRadioPlayback(next, () => {}, message => setStatus(message))
            const saved = readStoredStation()
            if (saved?.stationuuid === next.stationuuid) {
                setStation(saved)
                setStreamUrl(sessionStorage.getItem(currentRadioStreamKey) ?? "")
                setStatus("Sintonizando…")
            }
        } catch {
            setStatus("Não foi possível encontrar outra estação agora. Tente novamente.")
        } finally {
            setTuning(false)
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
                    <div className="relative flex aspect-square w-[min(78vw,28rem)] shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-1)] text-[var(--app-accent-text)] xl:w-[min(42vw,60dvh)]">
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
                        <button
                            type="button"
                            onClick={() => void tuneNextStation()}
                            disabled={tuning || !station?.tags}
                            className="absolute bottom-3 left-1/2 inline-flex min-h-11 -translate-x-1/2 items-center gap-2 rounded-full border border-white/15 bg-black/70 px-4 text-sm font-medium text-white shadow-lg backdrop-blur transition hover:bg-black/85 disabled:opacity-50"
                        >
                            <RadioTower size={17} /> {tuning ? "Sintonizando…" : "Sintonizar"}
                        </button>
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
