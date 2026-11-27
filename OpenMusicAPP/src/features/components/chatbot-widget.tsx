import { useEffect, useRef, useState, type FormEvent } from "react"
import { MessageCircle, Mic, Play, Send, Square, X } from "lucide-react"
import { searchMusic, type MusicResult } from "@/lib/openMusicApi"
import { startPlayback } from "@/features/music/playback"

type ChatMessage = { role: "user" | "assistant"; text: string; tracks?: MusicResult[] }
type ChatbotWidgetProps = { navigate: (path: string) => void; onPlaybackError: (message: string) => void }

export function ChatbotWidget({ navigate, onPlaybackError }: ChatbotWidgetProps) {
    const [open, setOpen] = useState(false)
    const [input, setInput] = useState("")
    const [busy, setBusy] = useState(false)
    const [recording, setRecording] = useState(false)
    const [audioUrl, setAudioUrl] = useState("")
    const [voiceError, setVoiceError] = useState("")
    const [messages, setMessages] = useState<ChatMessage[]>([
        { role: "assistant", text: "Oi! Me diga o que você gostaria de ouvir e eu procuro no catálogo." },
    ])
    const recorderRef = useRef<MediaRecorder | null>(null)
    const recordingStreamRef = useRef<MediaStream | null>(null)
    const audioChunksRef = useRef<Blob[]>([])

    async function sendMessage(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const query = input.trim()
        if (!query || busy) return
        setInput("")
        setMessages(current => [...current, { role: "user", text: query }])
        setBusy(true)
        try {
            const tracks = await searchMusic(query, 4)
            setMessages(current => [...current, tracks.length
                ? { role: "assistant", text: "Encontrei estas opções para você:", tracks }
                : { role: "assistant", text: "Não encontrei resultados para essa busca. Tente outro artista ou estilo." }])
        } catch (cause) {
            setMessages(current => [...current, { role: "assistant", text: cause instanceof Error ? cause.message : "Não consegui buscar agora. Tente novamente." }])
        } finally { setBusy(false) }
    }

    async function toggleRecording() {
        if (recorderRef.current?.state === "recording") {
            recorderRef.current.stop()
            setRecording(false)
            return
        }
        setVoiceError("")
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
            recordingStreamRef.current = stream
            const recorder = new MediaRecorder(stream)
            recorderRef.current = recorder
            audioChunksRef.current = []
            recorder.ondataavailable = event => { if (event.data.size) audioChunksRef.current.push(event.data) }
            recorder.onstop = async () => {
                stream.getTracks().forEach(track => track.stop())
                recordingStreamRef.current = null
                let audioContext: AudioContext | undefined
                try {
                    audioContext = new AudioContext()
                    const decoded = await audioContext.decodeAudioData(await new Blob(audioChunksRef.current).arrayBuffer())
                    const channels = Math.min(decoded.numberOfChannels, 2)
                    const frameCount = decoded.length
                    const wavBuffer = new ArrayBuffer(44 + frameCount * channels * 2)
                    const view = new DataView(wavBuffer)
                    const writeText = (offset: number, text: string) => { for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i)) }
                    writeText(0, "RIFF"); view.setUint32(4, wavBuffer.byteLength - 8, true); writeText(8, "WAVE")
                    writeText(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true)
                    view.setUint16(22, channels, true); view.setUint32(24, decoded.sampleRate, true)
                    view.setUint32(28, decoded.sampleRate * channels * 2, true); view.setUint16(32, channels * 2, true); view.setUint16(34, 16, true)
                    writeText(36, "data"); view.setUint32(40, frameCount * channels * 2, true)
                    const channelData = Array.from({ length: channels }, (_, channel) => decoded.getChannelData(channel))
                    let offset = 44
                    for (let frame = 0; frame < frameCount; frame++) for (let channel = 0; channel < channels; channel++) {
                        const sample = Math.max(-1, Math.min(1, channelData[channel][frame]))
                        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
                        offset += 2
                    }
                    const wav = new Blob([wavBuffer], { type: "audio/wav" })
                    setAudioUrl(previous => { if (previous) URL.revokeObjectURL(previous); return URL.createObjectURL(wav) })
                } catch {
                    setVoiceError("Não foi possível preparar o áudio. Tente gravar novamente.")
                } finally { await audioContext?.close() }
            }
            recorder.start()
            setRecording(true)
        } catch {
            setVoiceError("Não foi possível acessar o microfone. Verifique a permissão do navegador.")
        }
    }

    useEffect(() => () => {
        recorderRef.current?.stop()
        recordingStreamRef.current?.getTracks().forEach(track => track.stop())
        if (audioUrl) URL.revokeObjectURL(audioUrl)
    }, [audioUrl])

    return <>
        {open && <section aria-label="Chat de música" className="fixed bottom-24 right-4 z-40 flex h-[min(32rem,calc(100dvh-8rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#171719] shadow-2xl shadow-black/60 sm:bottom-24 sm:right-6">
            <header className="flex items-center justify-between border-b border-white/[.07] px-4 py-3"><div><p className="text-sm font-semibold">Assistente musical</p><p className="text-[11px] text-zinc-500">Encontre músicas no catálogo</p></div><button type="button" aria-label="Fechar chat" onClick={() => setOpen(false)} className="rounded-lg p-2 text-zinc-400 hover:bg-white/10 hover:text-white"><X size={17}/></button></header>
            <div className="flex-1 space-y-3 overflow-y-auto p-3" aria-live="polite">{messages.map((message, index) => <div key={index} className={`max-w-[90%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${message.role === "user" ? "ml-auto bg-orange-600 text-white" : "bg-white/[.06] text-zinc-200"}`}><p>{message.text}</p>{message.tracks?.map(track => <button key={track.id} type="button" onClick={() => void startPlayback(track, navigate, onPlaybackError, message.tracks)} className="mt-2 flex w-full items-center gap-2 rounded-xl bg-black/20 p-2 text-left hover:bg-black/30"><img src={track.cover} alt="" className="h-9 w-9 rounded-lg object-cover"/><span className="min-w-0"><span className="block truncate font-medium">{track.title}</span><span className="block truncate text-[10px] text-zinc-400">{track.artist}</span></span><Play size={14} className="ml-auto shrink-0"/></button>)}</div>)}{busy && <p className="w-fit rounded-2xl bg-white/[.06] px-3 py-2 text-xs text-zinc-400">Procurando músicas…</p>}</div>
            <form onSubmit={event => void sendMessage(event)} className="space-y-2 border-t border-white/[.07] p-3">{audioUrl && <div className="flex items-center gap-2"><audio controls src={audioUrl} className="h-9 min-w-0 flex-1"/><span className="text-[10px] text-zinc-500">WAV</span></div>}{voiceError && <p role="alert" className="text-[10px] text-red-300">{voiceError}</p>}{recording && <p className="text-[10px] text-red-300">Gravando mensagem de voz…</p>}<div className="flex items-center gap-2"><button type="button" aria-label={recording ? "Parar gravação" : "Gravar mensagem de voz"} title={recording ? "Parar gravação" : "Gravar mensagem de voz"} onClick={() => void toggleRecording()} className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 transition ${recording ? "bg-red-600 text-white" : "bg-white/[.05] text-zinc-300 hover:bg-white/10"}`}>{recording ? <Square size={15}/> : <Mic size={17}/>}</button><input value={input} onChange={event => setInput(event.target.value)} aria-label="Mensagem para o assistente" placeholder="Digite uma mensagem…" className="h-10 min-w-0 flex-1 rounded-xl border border-white/10 bg-black/20 px-3 text-xs text-white outline-none placeholder:text-zinc-600 focus:border-orange-500"/><button type="submit" aria-label="Enviar mensagem" disabled={!input.trim() || busy} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-600 text-white transition hover:bg-orange-500 disabled:opacity-40"><Send size={16}/></button></div></form>
        </section>}
        <button type="button" aria-label={open ? "Fechar chat" : "Conversar com o assistente musical"} aria-expanded={open} onClick={() => setOpen(value => !value)} className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-[#252527] text-orange-300 shadow-lg shadow-black/30 transition hover:scale-105 hover:bg-[#323234] sm:bottom-6 sm:right-6"><MessageCircle size={20}/></button>
    </>
}
