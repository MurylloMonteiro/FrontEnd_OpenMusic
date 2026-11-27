import { getAccessToken } from "@/lib/auth"

export interface MusicResult {
    id: string
    apiMusicId?: number
    title: string
    artist: string
    cover: string
    sourceApplication: string
    urlSuffix?: string
    viewCount?: number
}

export interface AudioStream {
    url: string
    mimeType: string
    httpHeaders: Record<string, string>
}

export interface ApiPlaylist { id: number; name: string }
export interface ApiMusic { id: number; idMusic?: string; name?: string; artist?: string; author?: string; genere?: string; thumbnail?: string; posTime?: number }

export interface RadioStation {
    stationuuid: string
    name: string
    country?: string
    countrycode?: string
    language?: string
    tags?: string
    favicon?: string
    url?: string
    url_resolved?: string
    codec?: string
    bitrate?: number
    votes?: number
}

export function hasHttpsStream(station: RadioStation): boolean {
    return [station.url_resolved, station.url].some(value => {
        if (!value) return false
        try { return new URL(value).protocol === "https:" } catch { return false }
    })
}

function withSecureFavicon(station: RadioStation): RadioStation {
    if (!station.favicon) return station
    try {
        if (new URL(station.favicon).protocol === "https:") return station
    } catch { /* Ignore malformed icon URLs. */ }
    return { ...station, favicon: undefined }
}

const API_URL = (import.meta.env.VITE_OPENMUSIC_API_URL ?? "https://api.openmusic.online").replace(/\/$/, "")

async function responseError(response: Response, fallback: string): Promise<Error> {
    try {
        const payload: unknown = await response.json()
        if (payload && typeof payload === "object") {
            const body = payload as Record<string, unknown>
            if (typeof body.detail === "string" && body.detail) return new Error(body.detail)
            if (typeof body.message === "string" && body.message) return new Error(body.message)
        }
    } catch { /* Use a local message when the server response has no JSON body. */ }
    return new Error(fallback)
}

async function post<T>(path: string, body: unknown): Promise<T> {
    const accessToken = getAccessToken()
    let response: Response
    try {
        response = await fetch(`${API_URL}${path}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
            },
            body: JSON.stringify(body),
        })
    } catch {
        throw new Error("Não foi possível conectar ao serviço. Tente novamente.")
    }
    if (response.status === 401) throw new Error("Sua sessão expirou. Entre novamente.")
    if (!response.ok) throw await responseError(response, "Não foi possível concluir a solicitação. Tente novamente.")
    try { return await response.json() as T }
    catch { throw new Error("O serviço retornou uma resposta inválida. Tente novamente.") }
}

async function get<T>(path: string): Promise<T> {
    const accessToken = getAccessToken()
    let response: Response
    try {
        response = await fetch(`${API_URL}${path}`, {
            headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
        })
    } catch {
        throw new Error("Não foi possível conectar ao serviço. Tente novamente.")
    }
    if (response.status === 401) throw new Error("Sua sessão expirou. Entre novamente.")
    if (!response.ok) throw await responseError(response, "Não foi possível carregar os dados. Tente novamente.")
    try { return await response.json() as T }
    catch { throw new Error("O serviço retornou uma resposta inválida. Tente novamente.") }
}

function records(data: unknown): Record<string, unknown>[] {
    if (Array.isArray(data)) return data.filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    if (data && typeof data === "object") {
        const object = data as Record<string, unknown>
        for (const key of ["results", "musics", "music", "tracks", "items", "data"]) {
            if (Array.isArray(object[key])) return records(object[key])
        }
    }
    return []
}

function thumbnail(item: Record<string, unknown>): string {
    const images = item.thumbnails
    if (Array.isArray(images)) {
        const last = images.at(-1)
        if (typeof last === "string") return last
        if (last && typeof last === "object" && typeof (last as Record<string, unknown>).url === "string") {
            return (last as Record<string, unknown>).url as string
        }
    }
    return stringField(item, ["thumbnail", "cover", "image", "img"], "")
}

function stringField(item: Record<string, unknown>, keys: string[], fallback: string): string {
    for (const key of keys) if (typeof item[key] === "string" && item[key]) return item[key] as string
    return fallback
}

export async function searchMusic(query: string, quantity = 20): Promise<MusicResult[]> {
    const data = await post<unknown>("/search", {
        searchContent: query,
        requestQuantityMusics: quantity,
        artist: "",
    })
    return records(data).flatMap(item => {
        const rawId = [item.idMusic, item.id, item.videoId, item.url].find(value => typeof value === "string" || typeof value === "number")
        const id = rawId === undefined ? "" : String(rawId)
        const title = stringField(item, ["title", "name", "musicName"], "")
        // MainAPI currently delegates search to a YouTube-only scraper, whose
        // response has no sourceApplication field. Treat it as YouTube until
        // the API returns an explicit provider.
        const sourceApplication = stringField(item, ["sourceApplication", "source", "application"], "YOUTUBE").toUpperCase()
        if (!id || !title) return []
        return [{
            id,
            title,
            artist: stringField(item, ["artist", "author", "channel", "uploader"], ""),
            cover: thumbnail(item),
            sourceApplication,
            urlSuffix: stringField(item, ["url_suffix"], ""),
            viewCount: typeof item.view_count === "number" ? item.view_count
                : typeof item.viewCount === "number" ? item.viewCount
                    : typeof item.views === "number" ? item.views : undefined,
        }]
    })
}

export async function createPlaylist(name: string, owner: string): Promise<ApiPlaylist> {
    return post<ApiPlaylist>("/playlist", {
        name, isPrivate: true, genere: "Geral", thumbnail: "", nameUserCreate: owner || "Usuário",
    })
}

export async function getPlaylists(): Promise<ApiPlaylist[]> {
    return get<ApiPlaylist[]>("/playlist")
}

export async function getPlaylistMusics(playlistId: number): Promise<ApiMusic[]> {
    return get<ApiMusic[]>(`/playlist/${playlistId}/music`)
}

export async function removeMusicFromPlaylist(playlistId: number, musicId: number): Promise<void> {
    const accessToken = getAccessToken()
    let response: Response
    try {
        response = await fetch(`${API_URL}/playlist/${playlistId}/music/${musicId}`, {
            method: "DELETE",
            headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
        })
    } catch {
        throw new Error("Não foi possível conectar ao serviço. Tente novamente.")
    }
    if (response.status === 401) throw new Error("Sua sessão expirou. Entre novamente.")
    if (!response.ok) throw await responseError(response, "Não foi possível remover a música. Tente novamente.")
}

export async function getTopRadioStations(limit = 30): Promise<RadioStation[]> {
    return (await get<RadioStation[]>(`/radio/stations/top?limit=${limit}`)).filter(hasHttpsStream).map(withSecureFavicon)
}

export async function getBrazilRadioStations(limit = 30): Promise<RadioStation[]> {
    const params = new URLSearchParams({ countrycode: "BR", hidebroken: "true", order: "votes", reverse: "true", limit: String(limit) })
    return (await get<RadioStation[]>(`/radio/stations?${params.toString()}`)).filter(hasHttpsStream).map(withSecureFavicon)
}

export async function searchRadioStations(name: string, limit = 50): Promise<RadioStation[]> {
    const params = new URLSearchParams({ limit: String(limit), hidebroken: "true", order: "votes", reverse: "true" })
    if (name.trim()) params.set("name", name.trim())
    return (await get<RadioStation[]>(`/radio/stations?${params.toString()}`)).filter(hasHttpsStream).map(withSecureFavicon)
}

export async function searchRadioStationsByCriteria(criteria: { name?: string; tag?: string; country?: string; language?: string }, limit = 50): Promise<RadioStation[]> {
    const params = new URLSearchParams({ limit: String(limit), hidebroken: "true", order: "votes", reverse: "true" })
    for (const field of ["name", "tag", "country", "language"] as const) {
        const value = criteria[field]?.trim()
        if (value) params.set(field, value)
    }
    return (await get<RadioStation[]>(`/radio/stations?${params.toString()}`)).filter(hasHttpsStream).map(withSecureFavicon)
}

export async function playRadioStation(stationUuid: string): Promise<string> {
    const result = await post<unknown>(`/radio/stations/${encodeURIComponent(stationUuid)}/play`, {})
    if (typeof result === "string") return result
    if (result && typeof result === "object") {
        const payload = result as Record<string, unknown>
        for (const key of ["url", "url_resolved", "streamUrl", "stream_url"]) {
            if (typeof payload[key] === "string" && payload[key]) return payload[key] as string
        }
    }
    throw new Error("A API não retornou o endereço de transmissão da rádio.")
}

export async function addMusicToPlaylist(playlistId: number, track: MusicResult): Promise<void> {
    const cacheKey = "openmusic:api-music-ids"
    let ids: Record<string, number> = {}
    try { ids = JSON.parse(localStorage.getItem(cacheKey) ?? "{}") as Record<string, number> } catch { /* Rebuild a malformed cache. */ }
    const trackKey = `${track.sourceApplication}:${track.id}`
    let musicId = track.apiMusicId ?? ids[trackKey]
    if (!Number.isInteger(musicId)) {
        const music = await post<ApiMusic>("/music", {
            name: track.title,
            idMusic: track.id,
            genere: track.sourceApplication,
            thumbnail: track.cover,
            posTime: 0,
        })
        musicId = music.id
        ids[trackKey] = musicId
        localStorage.setItem(cacheKey, JSON.stringify(ids))
    }
    if (!Number.isInteger(musicId)) throw new Error("A API não retornou o identificador da música.")
    await post(`/playlist/${playlistId}/music`, { music_id: musicId })
}

export async function requestPlayback(track: MusicResult): Promise<unknown> {
    return post<unknown>("/play", {
        idMusicContent: track.id,
        sourceApplication: track.sourceApplication,
    })
}

export function findAudioStream(response: unknown): AudioStream | null {
    const pending: unknown[] = [response]
    const visited = new WeakSet<object>()
    const candidates: { stream: AudioStream; score: number }[] = []
    let inspected = 0

    while (pending.length > 0 && inspected < 10_000) {
        const value = pending.pop()
        if (!value || typeof value !== "object" || visited.has(value)) continue
        visited.add(value)
        inspected += 1

        if (Array.isArray(value)) {
            for (let index = value.length - 1; index >= 0; index -= 1) pending.push(value[index])
            continue
        }

        const format = value as Record<string, unknown>
        if (typeof format.url === "string" && format.vcodec === "none" && format.acodec !== "none") {
            try {
                const url = new URL(format.url)
                const host = url.hostname.toLowerCase()
                if (host.startsWith("rr")) {
                    const ext = typeof format.ext === "string" ? format.ext.toLowerCase() : ""
                    const mimeType = ext === "webm" ? "audio/webm" : "audio/mp4"
                    const httpHeaders = format.http_headers && typeof format.http_headers === "object"
                        ? Object.fromEntries(Object.entries(format.http_headers).filter((entry): entry is [string, string] => typeof entry[1] === "string"))
                        : {}
                    const quality = typeof format.quality === "number" ? format.quality : 0
                    const abr = typeof format.abr === "number" ? format.abr : 0
                    candidates.push({
                        stream: { url: format.url, mimeType, httpHeaders },
                        score: (ext === "m4a" ? 1000 : 0) + quality * 10 + abr / 1000,
                    })
                }
            } catch {
                // Ignore malformed or non-absolute media URLs.
            }
        }

        // Visit playback collections before large metadata maps such as captions.
        const entries = Object.entries(format)
        const playbackEntries = entries.filter(([key]) => key === "formats" || key === "requested_formats")
        const otherEntries = entries.filter(([key]) => key !== "formats" && key !== "requested_formats")
        for (const [, child] of otherEntries) pending.push(child)
        for (const [, child] of playbackEntries) pending.push(child)
    }

    candidates.sort((a, b) => b.score - a.score)
    return candidates[0]?.stream ?? null
}
