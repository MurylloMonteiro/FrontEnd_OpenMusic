import { getAccessToken } from "@/lib/auth"

/** Faixa musical normalizada retornada pela busca ou pelas playlists. */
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

/** Stream de áudio extraído da resposta de reprodução da API. */
export interface AudioStream {
    url: string
    mimeType: string
    httpHeaders: Record<string, string>
}

/** Playlist cadastrada na API OpenMusic. */
export interface ApiPlaylist {
    id: number
    name: string
    isPrivate?: boolean
    genere?: string
    thumbnail?: string
    nameUserCreate?: string
}

/** Registro de música armazenado em uma playlist na API OpenMusic. */
export interface ApiMusic {
    id: number
    idMusic?: string
    name?: string
    artist?: string
    author?: string
    genere?: string
    thumbnail?: string
    posTime?: number
}

/** Estação de rádio retornada pelos endpoints de rádio da API. */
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

const API_URL = (import.meta.env.VITE_OPENMUSIC_API_URL ?? (import.meta.env.DEV ? "/api" : "https://api.openmusic.online")).replace(/\/$/, "")
const API_MUSIC_IDS_CACHE_KEY = "openmusic:api-music-ids"

/** Verifica se a estação possui pelo menos uma URL de transmissão HTTPS válida. */
export function hasHttpsStream(station: RadioStation): boolean {
    return [station.url_resolved, station.url].some(value => {
        if (!value) return false
        try {
            return new URL(value).protocol === "https:"
        } catch {
            return false
        }
    })
}

/** Remove favicons que não utilizam HTTPS para evitar conteúdo misto no navegador. */
export function withSecureFavicon(station: RadioStation): RadioStation {
    if (!station.favicon) return station
    try {
        if (new URL(station.favicon).protocol === "https:") return station
    } catch {
        /* Ignore malformed icon URLs. */
    }
    return { ...station, favicon: undefined }
}

const SAFE_ERROR_MESSAGES: Record<string, string> = {
    BAD_REQUEST: "Confira os dados e tente novamente.",
    UNAUTHORIZED: "Entre novamente para continuar.",
    FORBIDDEN: "Você não tem permissão para esta ação.",
    NOT_FOUND: "O conteúdo solicitado não foi encontrado.",
    CONFLICT: "Não foi possível concluir esta ação.",
    VALIDATION_ERROR: "Confira os dados enviados.",
    UPSTREAM_ERROR: "Não foi possível concluir agora. Tente novamente.",
    SERVICE_UNAVAILABLE: "Serviço indisponível. Tente novamente.",
    UPSTREAM_TIMEOUT: "A solicitação demorou demais. Tente novamente.",
    INTERNAL_ERROR: "Ocorreu um erro. Tente novamente mais tarde.",
    REQUEST_ERROR: "Não foi possível concluir a solicitação.",
}

/** Converte erros da API em mensagens curtas, sem exibir detalhes internos. */
async function responseError(response: Response, fallback: string): Promise<Error> {
    try {
        const payload: unknown = await response.json()
        if (payload && typeof payload === "object") {
            const body = payload as { error?: { code?: unknown; fields?: unknown } }
            const code = body.error?.code
            if (code === "VALIDATION_ERROR" && Array.isArray(body.error?.fields)) {
                const fields = body.error.fields.flatMap(item => {
                    if (!item || typeof item !== "object") return []
                    const field = (item as { field?: unknown }).field
                    if (typeof field !== "string" || !field) return []
                    const labels: Record<string, string> = { name: "nome da playlist", playlist_id: "playlist" }
                    return [labels[field] ?? field]
                })
                if (fields.length) return new Error(`Confira o campo ${fields.join(", ")}.`)
            }
            if (typeof code === "string" && SAFE_ERROR_MESSAGES[code]) return new Error(SAFE_ERROR_MESSAGES[code])
        }
    } catch {
        /* Use a local message when the server response has no JSON body. */
    }
    return new Error(fallback)
}

/** Executa chamadas HTTP autenticadas (quando há token) contra a API OpenMusic. */
async function apiFetch(path: string, init: RequestInit, fallbackError: string): Promise<Response> {
    const accessToken = getAccessToken()
    const headers = new Headers(init.headers)
    if (accessToken) {
        headers.set("Authorization", `Bearer ${accessToken}`)
    }

    let response: Response
    try {
        response = await fetch(`${API_URL}${path}`, { ...init, headers })
    } catch {
        throw new Error("Não foi possível conectar ao serviço. Tente novamente.")
    }

    if (!response.ok) {
        if (response.status === 401) throw new Error("Sua sessão expirou. Entre novamente.")
        throw await responseError(response, fallbackError)
    }

    return response
}

async function get<T>(path: string): Promise<T> {
    const response = await apiFetch(path, { method: "GET" }, "Não foi possível carregar os dados. Tente novamente.")
    try {
        return (await response.json()) as T
    } catch {
        throw new Error("O serviço retornou uma resposta inválida. Tente novamente.")
    }
}

async function post<T>(path: string, body: unknown): Promise<T> {
    const response = await apiFetch(
        path,
        {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        },
        "Não foi possível concluir a solicitação. Tente novamente.",
    )
    try {
        return (await response.json()) as T
    } catch {
        throw new Error("O serviço retornou uma resposta inválida. Tente novamente.")
    }
}

async function put<T>(path: string, body: unknown): Promise<T> {
    const response = await apiFetch(path, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }, "Não foi possível atualizar a playlist. Tente novamente.")
    try { return (await response.json()) as T } catch { throw new Error("O serviço retornou uma resposta inválida. Tente novamente.") }
}

/** Extrai uma lista de objetos planos de diferentes formatos de resposta da API. */
function extractRecords(data: unknown): Record<string, unknown>[] {
    if (Array.isArray(data)) {
        return data.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    }
    if (data && typeof data === "object") {
        const object = data as Record<string, unknown>
        for (const key of ["results", "musics", "music", "tracks", "items", "data"]) {
            if (Array.isArray(object[key])) return extractRecords(object[key])
        }
    }
    return []
}

function readStringField(item: Record<string, unknown>, keys: string[], fallback: string): string {
    for (const key of keys) {
        if (typeof item[key] === "string" && item[key]) {
            return item[key] as string
        }
    }
    return fallback
}

function extractThumbnail(item: Record<string, unknown>): string {
    const images = item.thumbnails
    if (Array.isArray(images)) {
        const last = images.at(-1)
        if (typeof last === "string") return last
        if (last && typeof last === "object" && typeof (last as Record<string, unknown>).url === "string") {
            return (last as Record<string, unknown>).url as string
        }
    }
    return readStringField(item, ["thumbnail", "cover", "image", "img"], "")
}

function extractViewCount(item: Record<string, unknown>): number | undefined {
    for (const key of ["view_count", "viewCount", "views"]) {
        if (typeof item[key] === "number") return item[key] as number
    }
    return undefined
}

/** Busca faixas musicais e podcasts na API OpenMusic. */
export async function searchMusic(query: string, quantity = 20): Promise<MusicResult[]> {
    const data = await post<unknown>("/search", {
        searchContent: query,
        requestQuantityMusics: quantity,
        artist: "",
    })

    return extractRecords(data).flatMap(item => {
        const rawId = [item.idMusic, item.id, item.videoId, item.url].find(
            value => typeof value === "string" || typeof value === "number",
        )
        const id = rawId === undefined ? "" : String(rawId)
        const title = readStringField(item, ["title", "name", "musicName"], "")

        // MainAPI currently delegates search to a YouTube-only scraper, whose
        // response has no sourceApplication field. Treat it as YouTube until
        // the API returns an explicit provider.
        const sourceApplication = readStringField(item, ["sourceApplication", "source", "application"], "YOUTUBE").toUpperCase()
        if (!id || !title) return []

        return [
            {
                id,
                title,
                artist: readStringField(item, ["artist", "author", "channel", "uploader"], ""),
                cover: extractThumbnail(item),
                sourceApplication,
                urlSuffix: readStringField(item, ["url_suffix"], ""),
                viewCount: extractViewCount(item),
            },
        ]
    })
}

/** Cria uma nova playlist privada na conta do usuário autenticado. */
export async function createPlaylist(name: string, owner: string): Promise<ApiPlaylist> {
    return post<ApiPlaylist>("/playlist", {
        name,
        isPrivate: true,
        genere: "Geral",
        thumbnail: "",
        nameUserCreate: owner || "Usuário",
    })
}

/** Lista todas as playlists do usuário autenticado. */
export async function getPlaylists(): Promise<ApiPlaylist[]> {
    return get<ApiPlaylist[]>("/playlist")
}

/** Lista as músicas pertencentes a uma playlist específica. */
export async function getPlaylistMusics(playlistId: number): Promise<ApiMusic[]> {
    return get<ApiMusic[]>(`/playlist/${playlistId}/music`)
}

/** Atualiza o nome de uma playlist existente. */
export async function updatePlaylist(playlistId: number, playlist: Omit<ApiPlaylist, "id">): Promise<ApiPlaylist> {
    return put<ApiPlaylist>(`/playlist/${playlistId}`, playlist)
}

/** Exclui uma playlist existente no servidor. */
export async function deletePlaylist(playlistId: number): Promise<void> {
    // The API database does not cascade playlist deletion to music_in_playlist rows.
    // Clear those references first so the parent DELETE is accepted by its FK constraint.
    const musics = await getPlaylistMusics(playlistId)
    for (const music of musics) {
        await removeMusicFromPlaylist(playlistId, music.id)
    }
    await apiFetch(`/playlist/${playlistId}`, { method: "DELETE" }, "Não foi possível excluir a playlist. Tente novamente.")
}

/** Remove uma música de uma playlist no servidor. */
export async function removeMusicFromPlaylist(playlistId: number, musicId: number): Promise<void> {
    await apiFetch(
        `/playlist/${playlistId}/music/${musicId}`,
        { method: "DELETE" },
        "Não foi possível remover a música. Tente novamente.",
    )
}

function normalizeStations(stations: RadioStation[]): RadioStation[] {
    return stations.filter(hasHttpsStream).map(withSecureFavicon)
}

/** Lista as estações de rádio mais populares com stream HTTPS. */
export async function getTopRadioStations(limit = 30): Promise<RadioStation[]> {
    return normalizeStations(await get<RadioStation[]>(`/radio/stations/top?limit=${limit}`))
}

/** Lista as estações de rádio brasileiras ordenadas por votos. */
export async function getBrazilRadioStations(limit = 30): Promise<RadioStation[]> {
    const params = new URLSearchParams({
        countrycode: "BR",
        hidebroken: "true",
        order: "votes",
        reverse: "true",
        limit: String(limit),
    })
    return normalizeStations(await get<RadioStation[]>(`/radio/stations?${params.toString()}`))
}

/** Pesquisa estações de rádio por nome. */
export async function searchRadioStations(name: string, limit = 50): Promise<RadioStation[]> {
    const params = new URLSearchParams({
        limit: String(limit),
        hidebroken: "true",
        order: "votes",
        reverse: "true",
    })
    if (name.trim()) {
        params.set("name", name.trim())
    }
    return normalizeStations(await get<RadioStation[]>(`/radio/stations?${params.toString()}`))
}

/** Pesquisa estações de rádio combinando nome, gênero (tag), país e idioma. */
export async function searchRadioStationsByCriteria(
    criteria: { name?: string; tag?: string; country?: string; language?: string },
    limit = 50,
): Promise<RadioStation[]> {
    const params = new URLSearchParams({
        limit: String(limit),
        hidebroken: "true",
        order: "votes",
        reverse: "true",
    })
    for (const field of ["name", "tag", "country", "language"] as const) {
        const value = criteria[field]?.trim()
        if (value) params.set(field, value)
    }
    return normalizeStations(await get<RadioStation[]>(`/radio/stations?${params.toString()}`))
}

/** Solicita à API o link de reprodução ao vivo de uma estação de rádio. */
export async function playRadioStation(stationUuid: string): Promise<string> {
    const result = await post<unknown>(`/radio/stations/${encodeURIComponent(stationUuid)}/play`, {})
    if (typeof result === "string") return result
    if (result && typeof result === "object") {
        const payload = result as Record<string, unknown>
        for (const key of ["url", "url_resolved", "streamUrl", "stream_url"]) {
            if (typeof payload[key] === "string" && payload[key]) {
                return payload[key] as string
            }
        }
    }
    throw new Error("A API não retornou o endereço de transmissão da rádio.")
}

/**
 * Cadastra a música na API (caso ainda não exista no cache local) e a vincula à playlist.
 * Retorna o `apiMusicId` atribuído pelo servidor.
 */
export async function addMusicToPlaylist(playlistId: number, track: MusicResult): Promise<number> {
    let ids: Record<string, number> = {}
    try {
        ids = JSON.parse(localStorage.getItem(API_MUSIC_IDS_CACHE_KEY) ?? "{}") as Record<string, number>
    } catch {
        /* Rebuild a malformed cache. */
    }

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
        localStorage.setItem(API_MUSIC_IDS_CACHE_KEY, JSON.stringify(ids))
    }

    if (!Number.isInteger(musicId)) {
        throw new Error("A API não retornou o identificador da música.")
    }

    await post(`/playlist/${playlistId}/music`, { music_id: musicId })
    return musicId
}

/** Solicita à API os dados de stream para reproduzir uma faixa. */
export async function requestPlayback(track: MusicResult): Promise<unknown> {
    return post<unknown>("/play", {
        idMusicContent: track.id,
        sourceApplication: track.sourceApplication,
    })
}

/**
 * Percorre a árvore de resposta de `/play` em busca do melhor stream apenas de áudio
 * hospedado em servidores `rr*`, priorizando `m4a`, maior qualidade e maior bitrate (`abr`).
 */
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
            for (let index = value.length - 1; index >= 0; index -= 1) {
                pending.push(value[index])
            }
            continue
        }

        const format = value as Record<string, unknown>
        const hasExplicitAudioOnlyCodecs = format.vcodec === "none" && format.acodec !== "none"
        // The scraping service may return a privacy-preserving summary with only
        // `url` and `ext`, rather than yt-dlp's full format metadata.
        const hasSummarizedAudioUrl =
            typeof format.url === "string" &&
            typeof format.ext === "string" &&
            format.vcodec === undefined &&
            format.acodec === undefined

        if (typeof format.url === "string" && (hasExplicitAudioOnlyCodecs || hasSummarizedAudioUrl)) {
            try {
                const url = new URL(format.url)
                if (url.protocol === "https:" && url.hostname.toLowerCase().startsWith("rr")) {
                    const ext = typeof format.ext === "string" ? format.ext.toLowerCase() : ""
                    const mimeType =
                        ext === "webm" || ext === "opus" || ext === "ogg"
                            ? "audio/webm"
                            : ext === "mp3"
                              ? "audio/mpeg"
                              : "audio/mp4"
                    const httpHeaders =
                        format.http_headers && typeof format.http_headers === "object"
                            ? Object.fromEntries(
                                  Object.entries(format.http_headers).filter(
                                      (entry): entry is [string, string] => typeof entry[1] === "string",
                                  ),
                              )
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
