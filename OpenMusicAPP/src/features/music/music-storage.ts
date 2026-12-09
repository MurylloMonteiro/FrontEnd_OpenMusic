import {
    getPlaylistMusics,
    getPlaylists,
    hasHttpsStream,
    withSecureFavicon,
    type MusicResult,
    type RadioStation,
} from "@/lib/openMusicApi"

/** Chaves usadas em `sessionStorage` e `localStorage` pelo player e biblioteca. */
export const currentTrackKey = "openmusic:current-track"
export const playbackStreamKey = "openmusic:playback"
export const playbackQueueKey = "openmusic:playback-queue"
export const currentRadioStationKey = "openmusic:radio-station"
export const currentRadioStreamKey = "openmusic:radio-stream"
export const recentTracksKey = "openmusic:recent-tracks"
export const recentRadiosKey = "openmusic:recent-radios"
export const playlistsKey = "openmusic:playlists"
export const favoritesKey = "openmusic:favorites"
export const lastTrackKey = "openmusic:last-track"
export const playbackPositionKey = "openmusic:playback-position"

/** Temas rápidos exibidos na tela de busca. */
export const searchThemes = [
    { name: "Pop", color: "from-[#29201b] to-[#171615]" },
    { name: "Rock", color: "from-[#29201b] to-[#171615]" },
    { name: "Sertanejo", color: "from-[#29201b] to-[#171615]" },
    { name: "Funk", color: "from-[#29201b] to-[#171615]" },
    { name: "Forró", color: "from-[#29201b] to-[#171615]" },
    { name: "Hip Hop", color: "from-[#29201b] to-[#171615]" },
    { name: "Eletrônica", color: "from-[#29201b] to-[#171615]" },
    { name: "MPB", color: "from-[#29201b] to-[#171615]" },
]

/** Playlist armazenada localmente (sincronizada ou em cache). */
export interface UserPlaylist {
    id: string
    name: string
    tracks: MusicResult[]
}

/** Carrega playlists do cache local, migrando favoritos antigos quando não houver cache. */
export function loadPlaylists(): UserPlaylist[] {
    try {
        const value: unknown = JSON.parse(localStorage.getItem(playlistsKey) ?? "null")
        if (Array.isArray(value)) {
            return value.filter(
                (item): item is UserPlaylist =>
                    Boolean(item) &&
                    typeof item === "object" &&
                    typeof item.id === "string" &&
                    typeof item.name === "string" &&
                    Array.isArray(item.tracks),
            )
        }
        const oldFavorites: unknown = JSON.parse(localStorage.getItem(favoritesKey) ?? "[]")
        return [{ id: "favorites", name: "Favoritos", tracks: Array.isArray(oldFavorites) ? (oldFavorites as MusicResult[]) : [] }]
    } catch {
        return [{ id: "favorites", name: "Favoritos", tracks: [] }]
    }
}

/** Persiste a lista de playlists no `localStorage`. */
export function savePlaylists(playlists: UserPlaylist[]): void {
    localStorage.setItem(playlistsKey, JSON.stringify(playlists))
}

/** Busca todas as playlists e suas faixas na API, preservando metadados locais e atualizando o cache. */
export async function fetchAndSyncPlaylists(): Promise<UserPlaylist[]> {
    const remote = await getPlaylists()
    const existing = loadPlaylists()
    const loaded = await Promise.all(
        remote.map(async item => {
            const id = String(item.id)
            const cachedTracks = existing.find(value => value.id === id)?.tracks ?? []
            const remoteTracks = await getPlaylistMusics(item.id)
            return {
                id,
                name: item.name,
                tracks: mergePlaylistTracks(remoteTracks.map(fromApiMusic), cachedTracks),
            }
        }),
    )
    savePlaylists(loaded)
    return loaded
}

/** Carrega as músicas marcadas como favoritas no navegador. */
export function loadFavorites(): MusicResult[] {
    try {
        const value: unknown = JSON.parse(localStorage.getItem(favoritesKey) ?? "[]")
        return Array.isArray(value) ? (value as MusicResult[]) : []
    } catch {
        return []
    }
}

/** Carrega o histórico recente de músicas reproduzidas (até 12 itens). */
export function loadRecentTracks(): MusicResult[] {
    try {
        const value: unknown = JSON.parse(localStorage.getItem(recentTracksKey) ?? "[]")
        return Array.isArray(value) ? (value as MusicResult[]) : []
    } catch {
        return []
    }
}

/** Adiciona uma faixa ao topo do histórico recente e notifica ouvintes na página. */
export function saveRecentTrack(track: MusicResult): void {
    const recent = [track, ...loadRecentTracks().filter(item => !sameTrack(item, track))].slice(0, 12)
    localStorage.setItem(recentTracksKey, JSON.stringify(recent))
    window.dispatchEvent(new Event("openmusic:recent-tracks-change"))
}

/** Carrega o histórico recente de rádios reproduzidas com stream HTTPS válido. */
export function loadRecentRadios(): RadioStation[] {
    try {
        const value: unknown = JSON.parse(localStorage.getItem(recentRadiosKey) ?? "[]")
        return Array.isArray(value) ? (value as RadioStation[]).filter(hasHttpsStream).map(withSecureFavicon) : []
    } catch {
        return []
    }
}

/** Adiciona uma estação de rádio ao topo do histórico recente e notifica ouvintes. */
export function saveRecentRadio(station: RadioStation): void {
    const recent = [station, ...loadRecentRadios().filter(item => item.stationuuid !== station.stationuuid)].slice(0, 12)
    localStorage.setItem(recentRadiosKey, JSON.stringify(recent))
    window.dispatchEvent(new Event("openmusic:recent-radios-change"))
}

/** Compara duas faixas pela origem e identificador no catálogo. */
export function sameTrack(left: MusicResult, right: MusicResult): boolean {
    return left.id === right.id && left.sourceApplication === right.sourceApplication
}

/** Lê a fila atual de reprodução salva na sessão da aba. */
export function readPlaybackQueue(): { tracks: MusicResult[]; index: number } | null {
    try {
        const value: unknown = JSON.parse(sessionStorage.getItem(playbackQueueKey) ?? "null")
        if (!value || typeof value !== "object") return null
        const queue = value as { tracks?: unknown; index?: unknown }
        if (!Array.isArray(queue.tracks) || !Number.isInteger(queue.index)) return null
        return { tracks: queue.tracks as MusicResult[], index: queue.index as number }
    } catch {
        return null
    }
}

/** Converte um registro de música da API para o formato `MusicResult` usado na interface. */
export function fromApiMusic(music: {
    id?: number
    idMusic?: string
    name?: string
    artist?: string
    author?: string
    genere?: string
    thumbnail?: string
}): MusicResult {
    return {
        id: music.idMusic ?? "",
        apiMusicId: music.id,
        title: music.name ?? "",
        artist: music.artist ?? music.author ?? "",
        cover: music.thumbnail || "",
        sourceApplication: music.genere ?? "",
    }
}

/** Combina faixas vindas da API preservando o nome do artista já presente no cache local. */
export function mergePlaylistTracks(remote: MusicResult[], cached: MusicResult[]): MusicResult[] {
    return remote.map(track => {
        const previous = cached.find(item => sameTrack(item, track))
        return previous ? { ...track, artist: previous.artist || track.artist } : track
    })
}

/** Retorna o elemento `<audio>` global compartilhado por música, rádio e mini-player. */
export function sharedAudio(): HTMLAudioElement | null {
    return document.getElementById("openmusic-audio") as HTMLAudioElement | null
}
