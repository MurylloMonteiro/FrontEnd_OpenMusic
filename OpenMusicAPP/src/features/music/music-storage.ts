import { hasHttpsStream, type MusicResult, type RadioStation } from "@/lib/openMusicApi"

export const currentTrackKey = "openmusic:current-track"
export const playbackQueueKey = "openmusic:playback-queue"
export const currentRadioStationKey = "openmusic:radio-station"
export const currentRadioStreamKey = "openmusic:radio-stream"
export const recentTracksKey = "openmusic:recent-tracks"
export const recentRadiosKey = "openmusic:recent-radios"
export const playlistsKey = "openmusic:playlists"
export const favoritesKey = "openmusic:favorites"
export const searchThemes = [
    { name: "Pop", color: "from-pink-500 to-rose-600" },
    { name: "Rock", color: "from-red-500 to-orange-600" },
    { name: "Sertanejo", color: "from-amber-500 to-yellow-600" },
    { name: "Funk", color: "from-fuchsia-500 to-purple-600" },
    { name: "Forró", color: "from-orange-500 to-amber-600" },
    { name: "Hip Hop", color: "from-slate-500 to-zinc-700" },
    { name: "Eletrônica", color: "from-cyan-500 to-blue-600" },
    { name: "MPB", color: "from-emerald-500 to-teal-600" },
]

export interface UserPlaylist { id: string; name: string; tracks: MusicResult[] }

export function loadPlaylists(): UserPlaylist[] {
    try {
        const value: unknown = JSON.parse(localStorage.getItem(playlistsKey) ?? "null")
        if (Array.isArray(value)) return value.filter((item): item is UserPlaylist => !!item && typeof item === "object" && typeof item.id === "string" && typeof item.name === "string" && Array.isArray(item.tracks))
        const oldFavorites: unknown = JSON.parse(localStorage.getItem("openmusic:favorites") ?? "[]")
        return [{ id: "favorites", name: "Favoritos", tracks: Array.isArray(oldFavorites) ? oldFavorites as MusicResult[] : [] }]
    } catch { return [{ id: "favorites", name: "Favoritos", tracks: [] }] }
}

export function savePlaylists(playlists: UserPlaylist[]): void { localStorage.setItem(playlistsKey, JSON.stringify(playlists)) }

export function loadFavorites(): MusicResult[] {
    try {
        const value: unknown = JSON.parse(localStorage.getItem(favoritesKey) ?? "[]")
        return Array.isArray(value) ? value as MusicResult[] : []
    } catch { return [] }
}

export function loadRecentTracks(): MusicResult[] {
    try {
        const value: unknown = JSON.parse(localStorage.getItem(recentTracksKey) ?? "[]")
        return Array.isArray(value) ? value as MusicResult[] : []
    } catch { return [] }
}

export function saveRecentTrack(track: MusicResult): void {
    const recent = [track, ...loadRecentTracks().filter(item => !sameTrack(item, track))].slice(0, 12)
    localStorage.setItem(recentTracksKey, JSON.stringify(recent))
    window.dispatchEvent(new Event("openmusic:recent-tracks-change"))
}

export function loadRecentRadios(): RadioStation[] {
    try {
        const value: unknown = JSON.parse(localStorage.getItem(recentRadiosKey) ?? "[]")
        return Array.isArray(value) ? (value as RadioStation[]).filter(hasHttpsStream).map(station => {
            if (!station.favicon) return station
            try { if (new URL(station.favicon).protocol === "https:") return station } catch { /* Ignore malformed icon URLs. */ }
            return { ...station, favicon: undefined }
        }) : []
    } catch { return [] }
}

export function saveRecentRadio(station: RadioStation): void {
    const recent = [station, ...loadRecentRadios().filter(item => item.stationuuid !== station.stationuuid)].slice(0, 12)
    localStorage.setItem(recentRadiosKey, JSON.stringify(recent))
    window.dispatchEvent(new Event("openmusic:recent-radios-change"))
}

export function sameTrack(left: MusicResult, right: MusicResult): boolean {
    return left.id === right.id && left.sourceApplication === right.sourceApplication
}

export function readPlaybackQueue(): { tracks: MusicResult[]; index: number } | null {
    try {
        const value: unknown = JSON.parse(sessionStorage.getItem(playbackQueueKey) ?? "null")
        if (!value || typeof value !== "object") return null
        const queue = value as { tracks?: unknown; index?: unknown }
        if (!Array.isArray(queue.tracks) || !Number.isInteger(queue.index)) return null
        return { tracks: queue.tracks as MusicResult[], index: queue.index as number }
    } catch { return null }
}

export function fromApiMusic(music: { id?: number; idMusic?: string; name?: string; artist?: string; author?: string; genere?: string; thumbnail?: string }): MusicResult {
    return {
        id: music.idMusic ?? "",
        apiMusicId: music.id,
        title: music.name ?? "",
        artist: music.artist ?? music.author ?? "",
        cover: music.thumbnail || "",
        sourceApplication: music.genere ?? "",
    }
}

export function mergePlaylistTracks(remote: MusicResult[], cached: MusicResult[]): MusicResult[] {
    return remote.map(track => {
        const previous = cached.find(item => sameTrack(item, track))
        return previous ? { ...track, artist: previous.artist } : track
    })
}

export function sharedAudio(): HTMLAudioElement | null {
    return document.getElementById("openmusic-audio") as HTMLAudioElement | null
}

