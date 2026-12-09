import { useEffect, useRef, useState, type FormEvent } from "react"
import { ListMusic, MessageCircle, Mic, Play, Radio, Send, Square, X } from "lucide-react"
import {
    searchMusic,
    searchRadioStations,
    searchRadioStationsByCriteria,
    type MusicResult,
    type RadioStation,
} from "@/lib/openMusicApi"
import {
    askMusicAssistant,
    topMusicFromResults,
    type AssistantTurn,
    type MusicAssistantResult,
} from "@/features/music/music-assistant"
import { startPlayback, startRadioPlayback } from "@/features/music/playback"
import { sharedAudio } from "@/features/music/music-storage"

type ChatMessage = AssistantTurn & {
    tracks?: MusicResult[]
    stations?: RadioStation[]
    audioUrl?: string
}

interface ChatbotWidgetProps {
    navigate: (path: string) => void
    onPlaybackError: (message: string) => void
}

const MAX_RECORDING_SECONDS = 30
const TARGET_SAMPLE_RATE = 16000

/** Converte um Blob (WAV) em string Base64 pura (sem o prefixo data URL). */
function blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onerror = () => reject(new Error("Não foi possível ler o áudio gravado."))
        reader.onload = () => {
            const result = typeof reader.result === "string" ? reader.result : ""
            const separator = result.indexOf(",")
            if (separator < 0) {
                reject(new Error("O áudio gravado está em um formato inválido."))
            } else {
                resolve(result.slice(separator + 1))
            }
        }
        reader.readAsDataURL(blob)
    })
}

/** Codifica amostras PCM mono float32 em um arquivo WAV PCM 16-bit de até 30s. */
function createWav(samples: Float32Array, sampleRate: number): Blob {
    const sampleCount = Math.min(samples.length, sampleRate * MAX_RECORDING_SECONDS)
    const buffer = new ArrayBuffer(44 + sampleCount * 2)
    const view = new DataView(buffer)

    const writeText = (offset: number, text: string) => {
        for (let i = 0; i < text.length; i += 1) {
            view.setUint8(offset + i, text.charCodeAt(i))
        }
    }

    writeText(0, "RIFF")
    view.setUint32(4, buffer.byteLength - 8, true)
    writeText(8, "WAVE")
    writeText(12, "fmt ")
    view.setUint32(16, 16, true)
    view.setUint16(20, 1, true)
    view.setUint16(22, 1, true)
    view.setUint32(24, sampleRate, true)
    view.setUint32(28, sampleRate * 2, true)
    view.setUint16(32, 2, true)
    view.setUint16(34, 16, true)
    writeText(36, "data")
    view.setUint32(40, sampleCount * 2, true)

    for (let i = 0; i < sampleCount; i += 1) {
        const sample = Math.max(-1, Math.min(1, samples[i]))
        view.setInt16(44 + i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
    }

    return new Blob([buffer], { type: "audio/wav" })
}

/** Reamostra um áudio gravado para WAV mono 16 kHz esperado pelo modelo de voz. */
async function convertRecordingToWav(chunks: Blob[]): Promise<Blob> {
    const audioContext = new AudioContext()
    try {
        const rawBuffer = await new Blob(chunks).arrayBuffer()
        const decoded = await audioContext.decodeAudioData(rawBuffer)
        const frameCount = Math.max(1, Math.ceil(decoded.duration * TARGET_SAMPLE_RATE))
        const offlineContext = new OfflineAudioContext(1, frameCount, TARGET_SAMPLE_RATE)

        const source = offlineContext.createBufferSource()
        source.buffer = decoded
        source.connect(offlineContext.destination)
        source.start()

        const resampled = await offlineContext.startRendering()
        return createWav(resampled.getChannelData(0), TARGET_SAMPLE_RATE)
    } finally {
        await audioContext.close()
    }
}

/** Busca estações de rádio com fallback progressivo dos critérios mais específicos para os mais amplos. */
async function findStationsForAssistant(result: MusicAssistantResult): Promise<RadioStation[]> {
    const criteria = {
        name: result.radioName,
        tag: result.radioTag,
        country: result.radioCountry,
        language: result.radioLanguage,
    }
    const hasCriteria = Object.values(criteria).some(value => value?.trim())

    let stations = await searchRadioStationsByCriteria(hasCriteria ? criteria : { tag: result.query }, 20)
    if (!stations.length && criteria.tag) stations = await searchRadioStationsByCriteria({ tag: criteria.tag }, 20)
    if (!stations.length && criteria.name) stations = await searchRadioStationsByCriteria({ name: criteria.name }, 20)
    if (!stations.length && criteria.country) stations = await searchRadioStationsByCriteria({ country: criteria.country }, 20)
    if (!stations.length && criteria.language) stations = await searchRadioStationsByCriteria({ language: criteria.language }, 20)

    if (!stations.length && result.query.trim()) {
        stations = await searchRadioStationsByCriteria({ tag: result.query }, 20)
        if (!stations.length) {
            stations = await searchRadioStations(result.query, 20)
        }
    }

    return stations
}

function describeMicrophoneError(cause: unknown): string {
    if (cause instanceof Error && (cause.message.startsWith("O microfone exige") || cause.message.startsWith("Este navegador"))) {
        return cause.message
    }
    if (cause instanceof DOMException && cause.name === "NotAllowedError") {
        return "A permissão do microfone foi negada. Ative o microfone nas configurações do navegador para este site e tente novamente."
    }
    if (cause instanceof DOMException && cause.name === "NotFoundError") {
        return "Nenhum microfone foi encontrado neste dispositivo."
    }
    return "Não foi possível iniciar o microfone. Confira a permissão do site e tente novamente."
}

/** Widget flutuante de chat musical com suporte a texto, voz (WAV) e ações de reprodução. */
export function ChatbotWidget({ navigate, onPlaybackError }: ChatbotWidgetProps) {
    const [open, setOpen] = useState(false)
    const [input, setInput] = useState("")
    const [busy, setBusy] = useState(false)
    const [recording, setRecording] = useState(false)
    const [voiceError, setVoiceError] = useState("")
    const [messages, setMessages] = useState<ChatMessage[]>([
        { role: "assistant", text: "Oi! Posso conversar sobre música, buscar faixas e tocar o que você pedir." },
    ])

    const mountedRef = useRef(true)
    const recorderRef = useRef<MediaRecorder | null>(null)
    const recordingStreamRef = useRef<MediaStream | null>(null)
    const recordingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
    const audioChunksRef = useRef<Blob[]>([])
    const objectUrlsRef = useRef<string[]>([])

    function appendAssistantMessage(message: Omit<ChatMessage, "role">) {
        setMessages(current => [...current, { role: "assistant", ...message }])
    }

    function clearRecordingTimeout() {
        if (recordingTimeoutRef.current) {
            clearTimeout(recordingTimeoutRef.current)
            recordingTimeoutRef.current = null
        }
    }

    async function handleRadioIntent(result: MusicAssistantResult) {
        const hasCriteria = [result.radioName, result.radioTag, result.radioCountry, result.radioLanguage].some(value =>
            value?.trim(),
        )
        if (!hasCriteria && !result.query.trim()) {
            appendAssistantMessage({ text: "Qual rádio, gênero, país ou idioma você quer procurar?" })
            return
        }

        const stations = await findStationsForAssistant(result)
        if (!stations.length) {
            appendAssistantMessage({ text: "Não encontrei rádios para essa busca. Tente outro gênero, país ou nome de estação." })
            return
        }

        if (result.intent === "radio_play") {
            const station = stations[0]
            appendAssistantMessage({
                text: `Vou sintonizar ${station.name}${station.country ? `, ${station.country}` : ""}.`,
                stations: stations.slice(0, 4),
            })
            await startRadioPlayback(station, navigate, onPlaybackError)
            return
        }

        appendAssistantMessage({
            text: result.reply || "Encontrei estas estações de rádio:",
            stations: stations.slice(0, 8),
        })
    }

    async function handleMusicIntent(result: MusicAssistantResult) {
        const query = result.intent === "top" ? "músicas mais tocadas no Brasil hoje" : result.query
        if (!query && result.intent !== "top") {
            appendAssistantMessage({ text: result.reply || "Qual música ou artista você quer ouvir?" })
            return
        }

        const found = await searchMusic(query, 20)
        const tracks = result.intent === "top" ? topMusicFromResults(found) : found
        if (!tracks.length) {
            appendAssistantMessage({ text: "Não encontrei músicas para essa busca. Tente outro artista ou título." })
            return
        }

        if (result.intent === "play") {
            const firstTrack = tracks[0]
            appendAssistantMessage({
                text: `Vou tocar ${firstTrack.title}${firstTrack.artist ? `, de ${firstTrack.artist}` : ""}.`,
                tracks: tracks.slice(0, 4),
            })
            await startPlayback(firstTrack, navigate, onPlaybackError, tracks, 0)
            return
        }

        const reply =
            result.intent === "top"
                ? "Estas são as faixas mais populares que encontrei agora, ordenadas pelas visualizações retornadas pela busca:"
                : result.reply || "Encontrei estas opções no catálogo:"

        appendAssistantMessage({ text: reply, tracks: tracks.slice(0, 8) })
    }

    async function processUserTurn(userMessage: ChatMessage, audioBase64?: string) {
        const history: AssistantTurn[] = messages.map(({ role, text }) => ({ role, text }))
        setMessages(current => [...current, userMessage])
        setBusy(true)
        setVoiceError("")
        onPlaybackError("")

        try {
            const result = await askMusicAssistant({
                history,
                text: audioBase64 ? undefined : userMessage.text,
                audioBase64,
            })

            if (result.intent === "off_topic") {
                appendAssistantMessage({ text: "Posso ajudar apenas com música e com os recursos musicais do aplicativo." })
                return
            }

            if (result.intent === "chat") {
                appendAssistantMessage({ text: result.reply || "Posso ajudar você a buscar ou tocar uma música." })
                return
            }

            if (result.intent === "radio_search" || result.intent === "radio_play") {
                await handleRadioIntent(result)
                return
            }

            await handleMusicIntent(result)
        } catch (cause) {
            appendAssistantMessage({
                text: cause instanceof Error ? cause.message : "Não consegui responder agora. Tente novamente.",
            })
        } finally {
            if (mountedRef.current) setBusy(false)
        }
    }

    async function sendTextMessage(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const text = input.trim()
        if (!text || busy || recording) return
        setInput("")
        await processUserTurn({ role: "user", text })
    }

    async function toggleRecording() {
        if (recorderRef.current?.state === "recording") {
            clearRecordingTimeout()
            recorderRef.current.stop()
            setRecording(false)
            return
        }

        setVoiceError("")
        try {
            if (!window.isSecureContext) {
                throw new Error("O microfone exige uma conexão segura. Abra o OpenMusic pelo endereço HTTPS no celular.")
            }
            if (!navigator.mediaDevices?.getUserMedia) {
                throw new Error("Este navegador não oferece acesso ao microfone. Abra o app no Safari ou Chrome atualizado.")
            }

            const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
            recordingStreamRef.current = stream
            const recorder = new MediaRecorder(stream)
            recorderRef.current = recorder
            audioChunksRef.current = []

            recorder.ondataavailable = event => {
                if (event.data.size) audioChunksRef.current.push(event.data)
            }

            recorder.onstop = async () => {
                clearRecordingTimeout()
                stream.getTracks().forEach(track => track.stop())
                recordingStreamRef.current = null
                if (!mountedRef.current) return

                try {
                    const wav = await convertRecordingToWav(audioChunksRef.current)
                    if (!mountedRef.current) return
                    const audioUrl = URL.createObjectURL(wav)
                    objectUrlsRef.current.push(audioUrl)
                    const audioBase64 = await blobToBase64(wav)
                    if (!mountedRef.current) return
                    await processUserTurn({ role: "user", text: "Mensagem de voz", audioUrl }, audioBase64)
                } catch (cause) {
                    if (mountedRef.current) {
                        setVoiceError(cause instanceof Error ? cause.message : "Não foi possível processar a mensagem de voz.")
                    }
                }
            }

            recorder.start()
            setRecording(true)
            recordingTimeoutRef.current = setTimeout(() => {
                if (recorder.state === "recording") {
                    recorder.stop()
                    setRecording(false)
                }
                recordingTimeoutRef.current = null
            }, MAX_RECORDING_SECONDS * 1000)
        } catch (cause) {
            setVoiceError(describeMicrophoneError(cause))
        }
    }

    useEffect(() => {
        mountedRef.current = true
        const objectUrls = objectUrlsRef.current
        return () => {
            mountedRef.current = false
            clearRecordingTimeout()
            if (recorderRef.current?.state === "recording") {
                recorderRef.current.stop()
            }
            recordingStreamRef.current?.getTracks().forEach(track => track.stop())
            objectUrls.forEach(url => URL.revokeObjectURL(url))
        }
    }, [])

    useEffect(() => {
        if (!open) return
        sharedAudio()?.pause()
        const scrollY = window.scrollY
        const body = document.body
        const previousStyles = {
            position: body.style.position,
            top: body.style.top,
            width: body.style.width,
            overflow: body.style.overflow,
        }

        body.style.position = "fixed"
        body.style.top = `-${scrollY}px`
        body.style.width = "100%"
        body.style.overflow = "hidden"

        return () => {
            body.style.position = previousStyles.position
            body.style.top = previousStyles.top
            body.style.width = previousStyles.width
            body.style.overflow = previousStyles.overflow
            window.scrollTo(0, scrollY)
        }
    }, [open])

    return (
        <>
            {open && (
                <button
                    type="button"
                    aria-label="Fechar chat"
                    onClick={() => setOpen(false)}
                    className="fixed inset-0 z-40 cursor-default bg-black/55 backdrop-blur-[1px]"
                />
            )}

            {open && (
                <section
                    aria-label="Chat de música"
                    aria-modal="true"
                    role="dialog"
                    className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-3 right-3 z-50 flex h-[min(32rem,calc(100dvh-8rem))] w-auto flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#171719] shadow-[var(--app-shadow)] sm:bottom-6 sm:left-auto sm:right-6 sm:h-[min(32rem,calc(100dvh-3rem))] sm:w-[min(24rem,calc(100vw-3rem))]"
                >
                    <header className="flex items-center justify-between border-b border-white/[.07] px-4 py-3">
                        <div>
                            <p className="text-sm font-semibold">Assistente musical</p>
                            <p className="text-[11px] text-zinc-500">Busca e reprodução por texto ou voz</p>
                        </div>
                        <button
                            type="button"
                            aria-label="Fechar chat"
                            onClick={() => setOpen(false)}
                            className="rounded-lg p-2 text-zinc-400 hover:bg-white/10 hover:text-white"
                        >
                            <X size={17} />
                        </button>
                    </header>

                    <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain p-3" aria-live="polite">
                        {messages.map((message, index) => (
                            <div
                                key={index}
                                className={`max-w-[90%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                                    message.role === "user" ? "ml-auto bg-orange-600 text-white" : "bg-white/[.06] text-zinc-200"
                                }`}
                            >
                                <p>{message.text}</p>

                                {message.audioUrl && <audio controls src={message.audioUrl} className="mt-2 h-9 max-w-full" />}

                                {message.tracks?.map((track, trackIndex) => (
                                    <button
                                        key={`${track.sourceApplication}:${track.id}-${trackIndex}`}
                                        type="button"
                                        onClick={() => void startPlayback(track, navigate, onPlaybackError, message.tracks)}
                                        className="mt-2 flex w-full items-center gap-2 rounded-xl bg-black/20 p-2 text-left hover:bg-black/30"
                                    >
                                        {track.cover ? (
                                            <img src={track.cover} alt="" className="h-9 w-9 shrink-0 rounded-lg object-cover" />
                                        ) : (
                                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/[.06] text-zinc-400">
                                                <ListMusic size={15} />
                                            </span>
                                        )}
                                        <span className="min-w-0">
                                            <span className="block truncate font-medium">{track.title}</span>
                                            <span className="block truncate text-[10px] text-zinc-400">{track.artist}</span>
                                        </span>
                                        <Play size={14} className="ml-auto shrink-0" />
                                    </button>
                                ))}

                                {message.stations?.map(station => (
                                    <button
                                        key={station.stationuuid}
                                        type="button"
                                        onClick={() => void startRadioPlayback(station, navigate, onPlaybackError)}
                                        className="mt-2 flex w-full items-center gap-2 rounded-xl bg-black/20 p-2 text-left hover:bg-black/30"
                                    >
                                        {station.favicon ? (
                                            <img src={station.favicon} alt="" className="h-9 w-9 shrink-0 rounded-lg object-cover" />
                                        ) : (
                                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-500/10 text-orange-300">
                                                <Radio size={15} />
                                            </span>
                                        )}
                                        <span className="min-w-0">
                                            <span className="block truncate font-medium">{station.name}</span>
                                            <span className="block truncate text-[10px] text-zinc-400">
                                                {[station.country, station.language, station.tags].filter(Boolean).join(" · ")}
                                            </span>
                                        </span>
                                        <Play size={14} className="ml-auto shrink-0" />
                                    </button>
                                ))}
                            </div>
                        ))}

                        {busy && (
                            <p className="w-fit rounded-2xl bg-white/[.06] px-3 py-2 text-xs text-zinc-400">
                                Consultando o assistente…
                            </p>
                        )}
                    </div>

                    <form onSubmit={event => void sendTextMessage(event)} className="space-y-2 border-t border-white/[.07] p-3">
                        {voiceError && (
                            <p role="alert" className="text-[10px] text-red-300">
                                {voiceError}
                            </p>
                        )}
                        {recording ? (
                            <p className="text-[10px] text-red-300">Gravando mensagem de voz… (máximo de 30 segundos)</p>
                        ) : (
                            <p className="text-[10px] text-zinc-500">Áudios de até 30 segundos</p>
                        )}

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                aria-label={recording ? "Parar gravação" : "Gravar mensagem de voz"}
                                title={recording ? "Parar gravação" : "Gravar mensagem de voz"}
                                onClick={() => void toggleRecording()}
                                disabled={busy}
                                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 transition disabled:opacity-40 ${
                                    recording ? "bg-red-600 text-white" : "bg-white/[.05] text-zinc-300 hover:bg-white/10"
                                }`}
                            >
                                {recording ? <Square size={15} /> : <Mic size={17} />}
                            </button>

                            <input
                                value={input}
                                onChange={event => setInput(event.target.value)}
                                aria-label="Mensagem para o assistente"
                                placeholder="Digite uma mensagem…"
                                disabled={busy || recording}
                                className="h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-black/20 px-3 text-xs text-white outline-none placeholder:text-zinc-600 focus:border-orange-500 disabled:opacity-50"
                            />

                            <button
                                type="submit"
                                aria-label="Enviar mensagem"
                                disabled={!input.trim() || busy || recording}
                                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-600 text-white transition hover:bg-orange-500 disabled:opacity-40"
                            >
                                <Send size={16} />
                            </button>
                        </div>
                    </form>
                </section>
            )}

            {!open && (
                <button
                    type="button"
                    aria-label="Conversar com o assistente musical"
                    aria-expanded={false}
                    onClick={() => setOpen(true)}
                    className="fixed bottom-[calc(9.5rem+env(safe-area-inset-bottom))] right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-[#252527] text-orange-300 shadow-[var(--app-shadow)] transition hover:scale-105 hover:bg-[#323234] sm:bottom-6 sm:right-6"
                >
                    <MessageCircle size={20} />
                </button>
            )}
        </>
    )
}
