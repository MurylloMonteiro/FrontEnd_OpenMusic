import { findAudioStream, playRadioStation, requestPlayback, type MusicResult, type RadioStation } from "@/lib/openMusicApi"
import {
    currentRadioStationKey,
    currentRadioStreamKey,
    currentTrackKey,
    lastTrackKey,
    playbackQueueKey,
    playbackPositionKey,
    playbackStreamKey,
    sameTrack,
    saveRecentRadio,
    saveRecentTrack,
    sharedAudio,
    readPlaybackQueue,
} from "@/features/music/music-storage"

/** Acrescenta uma faixa à fila atual e dá feedback sem interromper a reprodução. */
export function enqueueTrack(track: MusicResult): void {
    const queue = readPlaybackQueue()
    const tracks = queue?.tracks ?? []
    if (tracks.some(item => sameTrack(item, track))) {
        window.dispatchEvent(new CustomEvent("openmusic:toast", { detail: "Esta faixa já está na fila." }))
        return
    }
    const updated = { tracks: [...tracks, track], index: queue?.index ?? -1 }
    sessionStorage.setItem(playbackQueueKey, JSON.stringify(updated))
    window.dispatchEvent(new Event("openmusic:queuechange"))
    window.dispatchEvent(new CustomEvent("openmusic:toast", { detail: "Adicionada à fila." }))
}

/**
 * Solicita o stream de áudio da faixa à API, atualiza a sessão de reprodução,
 * inicia o elemento `<audio>` compartilhado e navega para `/player`.
 */
export async function startPlayback(
    track: MusicResult,
    navigate: (path: string) => void,
    onError: (message: string) => void,
    queue: MusicResult[] = [track],
    queueIndex = Math.max(
        0,
        queue.findIndex(item => sameTrack(item, track)),
    ),
): Promise<void> {
    onError("")
    try {
        const response = await requestPlayback(track)
        const stream = findAudioStream(response)
        if (!stream) {
            throw new Error("Não foi possível reproduzir esta faixa.")
        }

        sessionStorage.setItem(currentTrackKey, JSON.stringify(track))
        try {
            localStorage.setItem(lastTrackKey, JSON.stringify(track))
        } catch {
            // The current session can continue if persistent storage is unavailable.
        }
        sessionStorage.setItem(playbackStreamKey, JSON.stringify(stream))
        sessionStorage.setItem(playbackQueueKey, JSON.stringify({ tracks: queue, index: queueIndex }))
        sessionStorage.removeItem(currentRadioStationKey)
        sessionStorage.removeItem(currentRadioStreamKey)

        saveRecentTrack(track)

        const audio = sharedAudio()
        if (audio) {
            if (audio.src !== stream.url) {
                let savedSeconds = 0
                try {
                    const saved = JSON.parse(localStorage.getItem(playbackPositionKey) ?? "null") as {
                        id?: string
                        sourceApplication?: string
                        seconds?: number
                    } | null
                    if (
                        saved?.id === track.id &&
                        saved.sourceApplication === track.sourceApplication &&
                        Number.isFinite(saved.seconds) &&
                        (saved.seconds ?? 0) > 0
                    ) {
                        savedSeconds = saved.seconds ?? 0
                    }
                } catch {
                    // Ignore an invalid saved position.
                }

                audio.dataset.openMusicRestoringPosition = "true"
                audio.addEventListener(
                    "loadedmetadata",
                    () => {
                        if (savedSeconds > 0 && Number.isFinite(audio.duration)) {
                            audio.currentTime = Math.min(savedSeconds, Math.max(0, audio.duration - 1))
                        }
                        delete audio.dataset.openMusicRestoringPosition
                    },
                    { once: true },
                )
                audio.addEventListener(
                    "error",
                    () => delete audio.dataset.openMusicRestoringPosition,
                    { once: true },
                )
            }
            audio.src = stream.url
            void audio.play().catch(() => undefined)
        }

        window.dispatchEvent(new Event("openmusic:trackchange"))
        navigate("/player")
    } catch (cause) {
        onError(cause instanceof Error ? cause.message : "Não foi possível iniciar a reprodução.")
    }
}

/**
 * Resolve uma URL de transmissão HTTPS para a estação escolhida, limpa o estado
 * anterior de música e abre `/radio/player`.
 */
export async function startRadioPlayback(
    station: RadioStation,
    navigate: (path: string) => void,
    onError: (message: string) => void,
): Promise<void> {
    onError("")
    try {
        let apiStreamUrl = ""
        try {
            apiStreamUrl = await playRadioStation(station.stationuuid)
        } catch {
            /* Use the secure stream URL supplied with the station when available. */
        }

        const streamUrl = [apiStreamUrl, station.url_resolved, station.url].find(value => {
            if (!value) return false
            try {
                return new URL(value).protocol === "https:"
            } catch {
                return false
            }
        })

        if (!streamUrl) {
            onError("Esta estação não possui uma transmissão HTTPS compatível.")
            return
        }

        const parsed = new URL(streamUrl)
        sessionStorage.removeItem(currentTrackKey)
        sessionStorage.removeItem(playbackStreamKey)
        sessionStorage.removeItem(playbackQueueKey)
        sessionStorage.setItem(currentRadioStationKey, JSON.stringify(station))
        sessionStorage.setItem(currentRadioStreamKey, parsed.toString())

        saveRecentRadio(station)
        window.dispatchEvent(new Event("openmusic:trackchange"))
        navigate("/radio/player")
    } catch (cause) {
        onError(cause instanceof Error ? cause.message : "Não foi possível iniciar esta rádio. Tente novamente.")
    }
}
