import { useEffect, useRef, useState, type ReactNode } from "react"
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom"
import { addMusicToPlaylist, createPlaylist as createApiPlaylist, findAudioStream, getBrazilRadioStations, getPlaylistMusics, getPlaylists, getTopRadioStations, hasHttpsStream, playRadioStation, removeMusicFromPlaylist, requestPlayback, searchMusic, searchRadioStations, type MusicResult, type RadioStation } from "@/lib/openMusicApi"
import { clearSession, getCurrentUser, hasSession, login, register, updateCurrentUser, type AuthUser } from "@/lib/auth"
import ManagePage from "@/pages/manage/manage"
import {
    ArrowLeft, ChevronRight, CircleHelp, Trash2,
    Headphones, Heart, Home, Library, ListMusic, LogOut, Pause,
    Play, Plus, Radio, Search, Settings, SkipBack, SkipForward,
    SlidersHorizontal, UserRound,
} from "lucide-react"

const currentTrackKey = "openmusic:current-track"
const playbackQueueKey = "openmusic:playback-queue"
const currentRadioStationKey = "openmusic:radio-station"
const currentRadioStreamKey = "openmusic:radio-stream"
const recentTracksKey = "openmusic:recent-tracks"
const recentRadiosKey = "openmusic:recent-radios"
const playlistsKey = "openmusic:playlists"
const favoritesKey = "openmusic:favorites"
const searchThemes = [
    { name: "Pop", color: "from-pink-500 to-rose-600" },
    { name: "Rock", color: "from-red-500 to-orange-600" },
    { name: "Sertanejo", color: "from-amber-500 to-yellow-600" },
    { name: "Funk", color: "from-fuchsia-500 to-purple-600" },
    { name: "Forró", color: "from-orange-500 to-amber-600" },
    { name: "Hip Hop", color: "from-slate-500 to-zinc-700" },
    { name: "Eletrônica", color: "from-cyan-500 to-blue-600" },
    { name: "MPB", color: "from-emerald-500 to-teal-600" },
]

interface UserPlaylist { id: string; name: string; tracks: MusicResult[] }

function loadPlaylists(): UserPlaylist[] {
    try {
        const value: unknown = JSON.parse(localStorage.getItem(playlistsKey) ?? "null")
        if (Array.isArray(value)) return value.filter((item): item is UserPlaylist => !!item && typeof item === "object" && typeof item.id === "string" && typeof item.name === "string" && Array.isArray(item.tracks))
        const oldFavorites: unknown = JSON.parse(localStorage.getItem("openmusic:favorites") ?? "[]")
        return [{ id: "favorites", name: "Favoritos", tracks: Array.isArray(oldFavorites) ? oldFavorites as MusicResult[] : [] }]
    } catch { return [{ id: "favorites", name: "Favoritos", tracks: [] }] }
}

function savePlaylists(playlists: UserPlaylist[]): void { localStorage.setItem(playlistsKey, JSON.stringify(playlists)) }

function loadFavorites(): MusicResult[] {
    try {
        const value: unknown = JSON.parse(localStorage.getItem(favoritesKey) ?? "[]")
        return Array.isArray(value) ? value as MusicResult[] : []
    } catch { return [] }
}

function loadRecentTracks(): MusicResult[] {
    try {
        const value: unknown = JSON.parse(localStorage.getItem(recentTracksKey) ?? "[]")
        return Array.isArray(value) ? value as MusicResult[] : []
    } catch { return [] }
}

function saveRecentTrack(track: MusicResult): void {
    const recent = [track, ...loadRecentTracks().filter(item => !sameTrack(item, track))].slice(0, 12)
    localStorage.setItem(recentTracksKey, JSON.stringify(recent))
    window.dispatchEvent(new Event("openmusic:recent-tracks-change"))
}

function loadRecentRadios(): RadioStation[] {
    try {
        const value: unknown = JSON.parse(localStorage.getItem(recentRadiosKey) ?? "[]")
        return Array.isArray(value) ? (value as RadioStation[]).filter(hasHttpsStream).map(station => {
            if (!station.favicon) return station
            try { if (new URL(station.favicon).protocol === "https:") return station } catch { /* Ignore malformed icon URLs. */ }
            return { ...station, favicon: undefined }
        }) : []
    } catch { return [] }
}

function saveRecentRadio(station: RadioStation): void {
    const recent = [station, ...loadRecentRadios().filter(item => item.stationuuid !== station.stationuuid)].slice(0, 12)
    localStorage.setItem(recentRadiosKey, JSON.stringify(recent))
    window.dispatchEvent(new Event("openmusic:recent-radios-change"))
}

function sameTrack(left: MusicResult, right: MusicResult): boolean {
    return left.id === right.id && left.sourceApplication === right.sourceApplication
}

function readPlaybackQueue(): { tracks: MusicResult[]; index: number } | null {
    try {
        const value: unknown = JSON.parse(sessionStorage.getItem(playbackQueueKey) ?? "null")
        if (!value || typeof value !== "object") return null
        const queue = value as { tracks?: unknown; index?: unknown }
        if (!Array.isArray(queue.tracks) || !Number.isInteger(queue.index)) return null
        return { tracks: queue.tracks as MusicResult[], index: queue.index as number }
    } catch { return null }
}

function fromApiMusic(music: { id?: number; idMusic?: string; name?: string; artist?: string; author?: string; genere?: string; thumbnail?: string }): MusicResult {
    return {
        id: music.idMusic ?? "",
        apiMusicId: music.id,
        title: music.name ?? "",
        artist: music.artist ?? music.author ?? "",
        cover: music.thumbnail || "",
        sourceApplication: music.genere ?? "",
    }
}

function mergePlaylistTracks(remote: MusicResult[], cached: MusicResult[]): MusicResult[] {
    return remote.map(track => {
        const previous = cached.find(item => sameTrack(item, track))
        return previous ? { ...track, artist: previous.artist } : track
    })
}

function sharedAudio(): HTMLAudioElement | null {
    return document.getElementById("openmusic-audio") as HTMLAudioElement | null
}

function Button({ children, onClick, secondary = false, type = "button" }: { children: ReactNode; onClick?: () => void; secondary?: boolean; type?: "button" | "submit" }) {
    return <button type={type} onClick={onClick} className={`flex min-h-11 w-full items-center justify-center rounded-xl px-4 text-sm font-semibold transition active:scale-[.98] ${secondary ? "bg-white/[.07] text-white hover:bg-white/10" : "bg-orange-600 text-white hover:bg-orange-500"}`}>{children}</button>
}

function AuthFrame({ children, withFooter = false }: { children: ReactNode; withFooter?: boolean }) {
    return <main className={`flex min-h-[100dvh] items-center justify-center px-4 ${withFooter ? "pb-28 pt-8" : "py-8 sm:py-12"}`}><div className="w-full max-w-sm rounded-3xl border border-white/[.06] bg-[#141414] p-6 shadow-2xl sm:p-8"><div className="mb-8 flex items-center gap-2 text-[11px] font-bold tracking-[.18em] text-orange-500"><Headphones size={15}/> OPENMUSIC</div>{children}</div></main>
}

function AuthPage({ mode }: { mode: "login" | "register" }) {
    const navigate = useNavigate()
    const location = useLocation()
    const registration = location.state as { email?: string; registered?: boolean } | null
    const isRegister = mode === "register"
    const [name, setName] = useState("")
    const [email, setEmail] = useState(registration?.email ?? "")
    const [password, setPassword] = useState("")
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState("")
    async function submit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault(); setBusy(true); setError("")
        try {
            if (isRegister) {
                await register(name.trim(), email.trim(), password)
                navigate("/login", { replace: true, state: { email: email.trim(), registered: true } })
            } else {
                await login(email.trim(), password)
                const returnTo = (location.state as { returnTo?: string } | null)?.returnTo
                navigate(returnTo || "/home", { replace: true })
            }
        } catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível autenticar.") }
        finally { setBusy(false) }
    }
    return <AuthFrame><h1 className="text-2xl font-bold">{isRegister ? "Crie sua conta" : "Bem-vindo de volta"}</h1><p className="mt-2 text-sm text-zinc-500">{isRegister ? "Salve suas playlists e descubra novas músicas." : "Entre para continuar ouvindo."}</p>{registration?.registered && !isRegister && <p role="status" className="mt-4 rounded-xl bg-emerald-950/40 p-3 text-xs text-emerald-300">Conta criada. Entre com seu e-mail e senha para obter seu token de acesso.</p>}<form onSubmit={event => void submit(event)} className="mt-6 space-y-4">{isRegister && <label className="block space-y-2 text-xs text-zinc-400"><span>Nome</span><input required autoComplete="name" value={name} onChange={event => setName(event.target.value)} minLength={2} maxLength={100} className="h-11 w-full rounded-xl border border-white/[.06] bg-[#202022] px-4 text-sm text-white outline-none focus:border-orange-600"/></label>}<label className="block space-y-2 text-xs text-zinc-400"><span>E-mail</span><input required type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} className="h-11 w-full rounded-xl border border-white/[.06] bg-[#202022] px-4 text-sm text-white outline-none focus:border-orange-600"/></label><label className="block space-y-2 text-xs text-zinc-400"><span>Senha</span><input required type="password" autoComplete={isRegister ? "new-password" : "current-password"} value={password} onChange={event => setPassword(event.target.value)} minLength={8} className="h-11 w-full rounded-xl border border-white/[.06] bg-[#202022] px-4 text-sm text-white outline-none focus:border-orange-600"/><span className="block text-[10px] text-zinc-500">Use pelo menos 8 caracteres.</span></label>{error && <p role="alert" className="rounded-xl bg-red-950/50 p-3 text-xs text-red-300">{error}</p>}<Button type="submit">{busy ? "Aguarde…" : isRegister ? "Criar conta" : "Entrar"}</Button></form><p className="mt-5 text-center text-xs text-zinc-500">{isRegister ? "Já tem uma conta?" : "Ainda não tem uma conta?"} <button onClick={() => navigate(isRegister ? "/login" : "/register")} className="font-semibold text-orange-500">{isRegister ? "Entrar" : "Criar conta"}</button></p></AuthFrame>
}

function RequireAuth({ children }: { children: ReactNode }) {
    const [status, setStatus] = useState<"checking" | "valid" | "invalid">("checking")
    useEffect(() => {
        let active = true
        if (!hasSession()) { setStatus("invalid"); return }
        getCurrentUser().then(() => { if (active) setStatus("valid") }).catch(() => { clearSession(); if (active) setStatus("invalid") })
        return () => { active = false }
    }, [])
    if (status === "checking") return <div className="grid min-h-[100dvh] place-items-center text-sm text-zinc-500">Validando sua sessão…</div>
    if (status === "invalid") return <Navigate to="/login" replace/>
    return <>{children}</>
}

function AccountDetails() {
    const navigate = useNavigate()
    const [user, setUser] = useState<AuthUser | null>(null)
    const [name, setName] = useState("")
    const [password, setPassword] = useState("")
    const [message, setMessage] = useState("")
    const [error, setError] = useState("")
    useEffect(() => { getCurrentUser().then(value => { setUser(value); setName(value.name) }).catch(cause => setError(cause instanceof Error ? cause.message : "Não foi possível carregar a conta.")) }, [])
    async function save(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault(); setError(""); setMessage("")
        try { await updateCurrentUser(name.trim(), password); setPassword(""); setMessage("Dados atualizados.") }
        catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível atualizar sua conta.") }
    }
    return <><AuthFrame withFooter><button onClick={() => navigate(-1)} className="mb-5 inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[.04] px-3 text-sm font-medium text-zinc-300 transition hover:bg-white/10"><ArrowLeft size={16}/> Voltar</button><h1 className="text-2xl font-bold">Perfil</h1><div className="my-6 flex items-center gap-3"><div className="flex h-12 w-12 items-center justify-center rounded-full bg-orange-600 font-bold text-white">{user?.name.slice(0, 2).toUpperCase() || "OM"}</div><div><p className="text-sm font-medium">{user?.name ?? "Carregando…"}</p><p className="text-xs text-zinc-500">{user?.email ?? ""}</p></div></div><form onSubmit={event => void save(event)} className="space-y-3"><label className="block space-y-2 text-xs text-zinc-400"><span>Nome completo</span><input required value={name} onChange={event => setName(event.target.value)} className="h-11 w-full rounded-xl border border-white/[.06] bg-[#202022] px-4 text-sm text-white outline-none focus:border-orange-600"/></label><label className="block space-y-2 text-xs text-zinc-400"><span>Nova senha (opcional)</span><input type="password" minLength={8} autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} className="h-11 w-full rounded-xl border border-white/[.06] bg-[#202022] px-4 text-sm text-white outline-none focus:border-orange-600"/></label>{error && <p role="alert" className="text-xs text-red-300">{error}</p>}{message && <p role="status" className="text-xs text-emerald-400">{message}</p>}<Button type="submit">Salvar alterações</Button></form><button onClick={() => { clearSession(); navigate("/home", { replace: true }) }} className="mt-6 flex items-center gap-2 py-2 text-xs text-orange-500"><LogOut size={14}/> Sair da conta</button></AuthFrame><AppNav/></>
}

function SettingsPage({ theme, onThemeChange }: { theme: "dark" | "light"; onThemeChange: () => void }) {
    const navigate = useNavigate()
    return <AuthFrame><div className="mb-6 flex items-center gap-3"><button onClick={() => navigate(-1)} aria-label="Voltar" className="rounded-full p-2 text-zinc-400 hover:bg-white/10"><ArrowLeft size={18}/></button><h1 className="text-xl font-bold">Configurações</h1></div><p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-orange-500">Preferências do aplicativo</p><button onClick={onThemeChange} aria-pressed={theme === "dark"} className="flex min-h-11 w-full items-center justify-between rounded-xl bg-[#202022] px-4 text-xs text-zinc-300"><span>Tema</span><span className="text-zinc-500">{theme === "dark" ? "Escuro" : "Claro"} · Toque para alterar</span></button><p className="mt-5 text-xs leading-relaxed text-zinc-500">Personalize a aparência do OpenMusic. As opções de conta ficam no Perfil.</p></AuthFrame>
}

function AppNav() {
    const navigate = useNavigate()
    const { pathname } = useLocation()
    const tabs = [{ path: "/home", label: "Home", icon: Home }, { path: "/search", label: "Buscar", icon: Search }, { path: "/radio", label: "Rádio", icon: Radio }, { path: "/library", label: "Biblioteca", icon: Library }, { path: "/account", label: "Perfil", icon: UserRound }]
    return <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[.07] bg-[#101010]/90 pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_32px_rgba(0,0,0,.24)] backdrop-blur-xl lg:hidden"><div className="mx-auto flex h-16 max-w-4xl items-center justify-around px-4">{tabs.map(({ path, label, icon: Icon }) => { const active = pathname === path || (path === "/radio" && pathname.startsWith("/radio/")) || (path === "/library" && pathname.startsWith("/playlist")); return <button key={path} onClick={() => navigate(path)} aria-current={active ? "page" : undefined} className={`flex min-w-14 flex-col items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] transition-colors ${active ? "text-orange-400" : "text-zinc-500 hover:text-zinc-200"}`}><Icon size={19} strokeWidth={active ? 2.4 : 1.8}/>{label}</button> })}</div></nav>
}

function Section({ title, children, action }: { title: string; children: ReactNode; action?: string }) {
    return <section className="space-y-3"><div className="flex items-center justify-between"><h2 className="text-sm font-semibold">{title}</h2>{action && <button className="text-[10px] text-zinc-500">{action}</button>}</div>{children}</section>
}

function HorizontalCarousel({ children, label }: { children: ReactNode; label: string }) {
    const scrollRef = useRef<HTMLDivElement>(null)
    const scroll = (direction: -1 | 1) => scrollRef.current?.scrollBy({ left: direction * scrollRef.current.clientWidth * 0.8, behavior: "smooth" })
    return <div className="group/carousel relative">
        <button type="button" aria-label={`Voltar ${label}`} onClick={() => scroll(-1)} className="absolute -left-5 top-1/3 z-10 hidden h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#242424] text-white shadow-xl transition hover:bg-orange-600 lg:flex"><ArrowLeft size={17}/></button>
        <div ref={scrollRef} aria-label={label} onWheel={event => { if (event.deltaY) event.currentTarget.scrollLeft += event.deltaY }} className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-5 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:-mx-8 sm:px-8 md:mx-0 md:px-0 lg:cursor-grab lg:active:cursor-grabbing">
            {children}
        </div>
        <button type="button" aria-label={`Avançar ${label}`} onClick={() => scroll(1)} className="absolute -right-5 top-1/3 z-10 hidden h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#242424] text-white shadow-xl transition hover:bg-orange-600 lg:flex"><ChevronRight size={17}/></button>
    </div>
}

function ApiTrackCard({ track, onPlay, compact = false }: { track: MusicResult; onPlay: (track: MusicResult) => void; compact?: boolean }) {
    return <button onClick={() => onPlay(track)} className={`group text-left ${compact ? "flex min-h-[4.5rem] w-full items-center gap-3 rounded-2xl border border-white/[.04] bg-white/[.035] p-2.5 transition hover:bg-white/[.07]" : "w-36 shrink-0 snap-start sm:w-40 lg:w-48 xl:w-52"}`}>
        {track.cover ? <img src={track.cover} alt={`Capa de ${track.title}`} loading="lazy" className={compact ? "h-12 w-12 shrink-0 rounded-xl object-cover" : "mb-2 aspect-square w-full rounded-2xl object-cover shadow-lg shadow-black/30 transition group-hover:-translate-y-0.5"}/> : <span className={`flex items-center justify-center rounded-xl bg-white/[.04] text-zinc-600 ${compact ? "h-12 w-12 shrink-0" : "mb-2 aspect-square w-full"}`}><ListMusic className={compact ? "h-5 w-5" : "h-10 w-10"}/></span>}
        <span className="min-w-0 flex-1"><span className="block truncate text-xs font-medium text-zinc-100">{track.title}</span>{track.artist && <span className="mt-1 block truncate text-[10px] text-zinc-500">{track.artist}</span>}</span>
        {compact && <Play size={16} className="shrink-0 text-orange-400"/>}
    </button>
}

async function startPlayback(track: MusicResult, navigate: (path: string) => void, onError: (message: string) => void, queue: MusicResult[] = [track], queueIndex = Math.max(0, queue.findIndex(item => sameTrack(item, track)))) {
    onError("")
    try {
        const response = await requestPlayback(track)
        const stream = findAudioStream(response)
        if (!stream) throw new Error("A API não retornou um formato de áudio rr1/rr2 compatível.")
        sessionStorage.setItem("openmusic:current-track", JSON.stringify(track))
        sessionStorage.setItem("openmusic:playback", JSON.stringify(stream))
        sessionStorage.setItem(playbackQueueKey, JSON.stringify({ tracks: queue, index: queueIndex }))
        sessionStorage.removeItem(currentRadioStationKey)
        sessionStorage.removeItem(currentRadioStreamKey)
        saveRecentTrack(track)
        const audio = sharedAudio()
        if (audio) {
            audio.src = stream.url
            void audio.play().catch(() => undefined)
        }
        window.dispatchEvent(new Event("openmusic:trackchange"))
        navigate("/player")
    } catch (cause) {
        onError(cause instanceof Error ? cause.message : "Não foi possível iniciar a reprodução.")
    }
}

async function startRadioPlayback(station: RadioStation, navigate: (path: string) => void, onError: (message: string) => void) {
    onError("")
    try {
        let apiStreamUrl = ""
        try { apiStreamUrl = await playRadioStation(station.stationuuid) } catch { /* Use the secure stream URL supplied with the station when available. */ }
        const streamUrl = [apiStreamUrl, station.url_resolved, station.url].find(value => {
            if (!value) return false
            try { return new URL(value).protocol === "https:" } catch { return false }
        })
        if (!streamUrl) { onError(""); return }
        const parsed = new URL(streamUrl)
        sessionStorage.removeItem(currentTrackKey)
        sessionStorage.removeItem("openmusic:playback")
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

function MusicLayout({ children }: { children: ReactNode }) {
    const navigate = useNavigate()
    const { pathname } = useLocation()
    const isPlayer = pathname === "/player" || pathname === "/radio/player"
    const showMiniPlayer = pathname !== "/player" && pathname !== "/radio/player"
    return <>{!isPlayer && <header className="sticky top-0 z-20 border-b border-white/[.04] bg-[#101010]/85 backdrop-blur-xl"><div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-12"><button onClick={() => navigate("/home")} className="flex items-center gap-2.5 text-left"><img src="/favicon.svg" alt="" className="h-8 w-8 rounded-xl shadow-lg shadow-orange-950/40"/><span className="text-sm font-bold tracking-wide">OPEN<span className="text-orange-400">MUSIC</span></span></button><nav aria-label="Navegação principal" className="hidden items-center gap-2 lg:flex">{[{path:"/home",label:"Home",icon:Home},{path:"/search",label:"Buscar",icon:Search},{path:"/radio",label:"Rádio",icon:Radio},{path:"/library",label:"Biblioteca",icon:Library},{path:"/account",label:"Perfil",icon:UserRound}].map(({path,label,icon:Icon}) => { const active = pathname === path || (path === "/radio" && pathname.startsWith("/radio/")) || (path === "/library" && pathname.startsWith("/playlist")); return <button key={path} onClick={() => navigate(path)} aria-current={active ? "page" : undefined} className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium transition-colors ${active ? "bg-white/[.06] text-orange-400" : "text-zinc-400 hover:bg-white/[.04] hover:text-white"}`}><Icon size={16}/>{label}</button> })}</nav><button aria-label="Configurações" onClick={() => navigate("/settings")} className="rounded-full border border-white/[.06] bg-white/[.04] p-2.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"><Settings size={16}/></button></div></header>}<main className={`mx-auto max-w-5xl px-5 sm:px-8 lg:max-w-7xl lg:px-12 ${isPlayer ? "h-[calc(100dvh-4rem)] overflow-hidden py-2" : "pb-36 pt-5 sm:pt-8 lg:pb-16 lg:pt-10"}`}>{children}</main>{showMiniPlayer && <MiniPlayer navigate={navigate}/>}<AppNav/></>
}

function MiniPlayer({ navigate }: { navigate: (path: string) => void }) {
    const [track, setTrack] = useState<MusicResult | null>(() => { try { const value = sessionStorage.getItem(currentTrackKey); return value ? JSON.parse(value) as MusicResult : null } catch { return null } })
    const [station, setStation] = useState<RadioStation | null>(() => { try { const value = sessionStorage.getItem(currentRadioStationKey); return value ? JSON.parse(value) as RadioStation : null } catch { return null } })
    const [playing, setPlaying] = useState(() => sharedAudio()?.paused === false)
    const [progress, setProgress] = useState(0)
    useEffect(() => {
        const audio = sharedAudio()
        const syncTrack = () => {
            try {
                const music = sessionStorage.getItem(currentTrackKey)
                const radio = sessionStorage.getItem(currentRadioStationKey)
                setTrack(music ? JSON.parse(music) as MusicResult : null)
                setStation(radio ? JSON.parse(radio) as RadioStation : null)
            } catch { setTrack(null); setStation(null) }
        }
        const syncPlay = () => setPlaying(Boolean(audio && !audio.paused))
        const syncProgress = () => setProgress(audio?.duration ? audio.currentTime / audio.duration * 100 : 0)
        window.addEventListener("openmusic:trackchange", syncTrack)
        audio?.addEventListener("play", syncPlay)
        audio?.addEventListener("pause", syncPlay)
        audio?.addEventListener("timeupdate", syncProgress)
        audio?.addEventListener("ended", syncPlay)
        return () => { window.removeEventListener("openmusic:trackchange", syncTrack); audio?.removeEventListener("play", syncPlay); audio?.removeEventListener("pause", syncPlay); audio?.removeEventListener("timeupdate", syncProgress); audio?.removeEventListener("ended", syncPlay) }
    }, [])
    async function toggle() {
        const audio = sharedAudio()
        if (!audio) return
        if (audio.paused) { try { await audio.play() } catch { /* Autoplay may require a direct user gesture. */ } }
        else audio.pause()
    }
    if (!track && !station) return null
    const target = station ? "/radio/player" : "/player"
    const title = station?.name ?? track?.title ?? ""
    const subtitle = station ? `Rádio ao vivo${station.country ? ` · ${station.country}` : ""}` : track?.artist ?? ""
    return <div className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 mx-auto max-w-3xl sm:inset-x-6"><div className="relative flex h-[4.5rem] items-center gap-3 overflow-hidden rounded-2xl border border-white/10 bg-[#242120]/95 px-2.5 shadow-[0_12px_40px_rgba(0,0,0,.5)] backdrop-blur-2xl"><button onClick={() => navigate(target)} className="flex min-w-0 flex-1 items-center gap-3 text-left">{station ? station.favicon ? <img src={station.favicon} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover" onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = "/favicon.svg" }}/> : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-950/50 text-orange-300"><Radio size={19}/></span> : <img src={track?.cover ?? ""} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover"/>}<span className="min-w-0"><span className="block truncate text-xs font-semibold">{title}</span><span className="mt-0.5 block truncate text-[10px] text-zinc-400">{subtitle}</span></span></button><button onClick={() => navigate(target)} aria-label="Abrir player" className="hidden text-zinc-400 sm:block">{station ? <Radio size={18}/> : <ListMusic size={18}/>}</button><button onClick={() => void toggle()} aria-label={playing ? (station ? "Pausar rádio" : "Pausar") : (station ? "Reproduzir rádio" : "Reproduzir")} className="mr-1 rounded-full p-2.5 text-white transition hover:bg-white/10">{playing ? <Pause size={19} fill="currentColor"/> : <Play size={19} fill="currentColor"/>}</button>{!station && <div className="absolute inset-x-0 bottom-0 h-0.5 bg-white/10"><div style={{ width: `${progress}%` }} className="h-full bg-orange-500 transition-[width]"/></div>}</div></div>
}

function HomePage() {
    const navigate = useNavigate()
    const [homeTracks, setHomeTracks] = useState<MusicResult[]>([])
    const [homePodcasts, setHomePodcasts] = useState<MusicResult[]>([])
    const [recentTracks, setRecentTracks] = useState<MusicResult[]>(loadRecentTracks)
    const [recentRadios, setRecentRadios] = useState<RadioStation[]>(loadRecentRadios)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [playError, setPlayError] = useState("")
    useEffect(() => {
        const syncRecentTracks = () => setRecentTracks(loadRecentTracks())
        const syncRecentRadios = () => setRecentRadios(loadRecentRadios())
        window.addEventListener("openmusic:recent-tracks-change", syncRecentTracks)
        window.addEventListener("openmusic:recent-radios-change", syncRecentRadios)
        return () => {
            window.removeEventListener("openmusic:recent-tracks-change", syncRecentTracks)
            window.removeEventListener("openmusic:recent-radios-change", syncRecentRadios)
        }
    }, [])
    useEffect(() => {
        let active = true
        searchMusic("músicas mais tocadas Brasil", 12).then(items => { if (active) setHomeTracks([...items].sort((a, b) => (b.viewCount ?? 0) - (a.viewCount ?? 0))) })
            .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : "Não foi possível carregar as músicas.") })
            .finally(() => { if (active) setLoading(false) })
        return () => { active = false }
    }, [])
    useEffect(() => {
        let active = true
        searchMusic("podcast", 20).then(items => { if (active) setHomePodcasts([...items].sort((a, b) => (b.viewCount ?? 0) - (a.viewCount ?? 0)).slice(0, 12)) })
            .catch(() => { if (active) setHomePodcasts([]) })
        return () => { active = false }
    }, [])
    return <MusicLayout><div className="mb-7 flex min-w-0 items-end justify-between gap-3"><div className="min-w-0"><p className="mb-1 text-[10px] font-semibold uppercase tracking-[.18em] text-orange-400">Sua trilha sonora</p><p className="text-2xl font-bold tracking-tight sm:text-3xl">Descobrir música</p><p className="mt-1 text-xs text-zinc-500 sm:text-sm">Resultados carregados do catálogo.</p></div><button onClick={() => navigate("/account")} aria-label="Seu perfil" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-gradient-to-br from-orange-500 to-orange-800 text-xs font-bold shadow-lg shadow-orange-950/30">OM</button></div>
        {playError && <p role="alert" className="mb-4 rounded-xl bg-red-950/50 p-3 text-xs text-red-300">{playError}</p>}
        {recentTracks.length > 0 && <div className="mb-8"><Section title="Tocadas recentemente"><HorizontalCarousel label="Tocadas recentemente">{recentTracks.map((track, index) => <ApiTrackCard key={`${track.sourceApplication}:${track.id}`} track={track} onPlay={item => void startPlayback(item, navigate, setPlayError, recentTracks, index)}/>)}</HorizontalCarousel></Section></div>}
        {recentRadios.length > 0 && <div className="mb-8"><Section title="Rádios ouvidas recentemente"><HorizontalCarousel label="Rádios ouvidas recentemente">{recentRadios.map(station => <button key={station.stationuuid} type="button" onClick={() => void startRadioPlayback(station, navigate, setPlayError)} className="w-36 shrink-0 snap-start rounded-2xl border border-white/[.05] bg-white/[.035] p-3 text-left transition hover:bg-white/[.07] sm:w-40"><span className="mb-3 flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-orange-950/40 text-orange-300">{station.favicon ? <img src={station.favicon} alt="" className="h-full w-full object-cover" onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = "/favicon.svg" }}/> : <Radio size={32}/>}</span><span className="block truncate text-xs font-semibold">{station.name || "Rádio sem nome"}</span><span className="mt-1 block truncate text-[10px] text-zinc-500">{station.country || "Rádio ao vivo"}</span></button>)}</HorizontalCarousel></Section></div>}
        <div className="grid min-w-0 gap-8 md:grid-cols-[1.35fr_.85fr] md:items-start"><div className="min-w-0 space-y-8"><Section title="Mais populares do Brasil"><HorizontalCarousel label="Mais populares do Brasil">{homeTracks.map((t, index) => <ApiTrackCard key={t.id} track={t} onPlay={track => void startPlayback(track, navigate, setPlayError, homeTracks, index)}/>)}</HorizontalCarousel>{error && <p role="alert" className="text-xs text-red-300">{error}. Confira se a API está rodando.</p>}{!loading && !error && homeTracks.length === 0 && <p className="text-xs text-zinc-500">Nenhuma música retornada pela API.</p>}</Section></div><div className="min-w-0 space-y-8"><Section title="Músicas encontradas"><div className="space-y-2">{homeTracks.slice(0,4).map((t, index) => <ApiTrackCard compact key={t.id} track={t} onPlay={track => void startPlayback(track, navigate, setPlayError, homeTracks.slice(0,4), index)}/>)}</div></Section><Section title="Podcasts"><HorizontalCarousel label="Podcasts">{homePodcasts.map((t, index) => <ApiTrackCard key={t.id} track={t} onPlay={track => void startPlayback(track, navigate, setPlayError, homePodcasts, index)}/>)}</HorizontalCarousel>{homePodcasts.length === 0 && !loading && <p className="text-xs text-zinc-500">Nenhum podcast retornado pela API.</p>}</Section><button onClick={() => navigate("/search")} className="text-left text-xs font-semibold text-orange-400">Buscar músicas <span aria-hidden>→</span></button></div></div></MusicLayout>
}

function SearchPage() {
    const navigate = useNavigate()
    const [query, setQuery] = useState("")
    const [results, setResults] = useState<MusicResult[]>([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")
    const [trackToAdd, setTrackToAdd] = useState<MusicResult | null>(null)
    const [playlists, setPlaylists] = useState<UserPlaylist[]>(loadPlaylists)
    const [adding, setAdding] = useState(false)
    useEffect(() => {
        const term = query.trim()
        if (!term) { setResults([]); setError(""); return }
        let active = true
        const timer = window.setTimeout(async () => {
            setLoading(true)
            setError("")
            try {
                const found = await searchMusic(term)
                if (active) setResults(found)
            } catch (cause) {
                if (active) setError(cause instanceof Error ? cause.message : "Não foi possível buscar músicas.")
            } finally {
                if (active) setLoading(false)
            }
        }, 350)
        return () => { active = false; window.clearTimeout(timer) }
    }, [query])
    async function refreshPlaylists() {
        try {
            const remote = await getPlaylists()
            const existing = loadPlaylists()
            const loaded = await Promise.all(remote.map(async item => {
                const id = String(item.id)
                const cached = existing.find(value => value.id === id)?.tracks ?? []
                const tracks = await getPlaylistMusics(item.id)
                return { id, name: item.name, tracks: mergePlaylistTracks(tracks.map(fromApiMusic), cached) }
            }))
            setPlaylists(loaded); savePlaylists(loaded)
        } catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível carregar suas playlists.") }
    }
    async function addTrack(playlist: UserPlaylist) {
        if (!trackToAdd || adding) return
        if (!hasSession()) { navigate("/login", { state: { returnTo: "/search" } }); return }
        setAdding(true); setError("")
        try {
            await addMusicToPlaylist(Number(playlist.id), trackToAdd)
            const updated = playlists.map(item => item.id === playlist.id && !item.tracks.some(track => sameTrack(track, trackToAdd))
                ? { ...item, tracks: [...item.tracks, trackToAdd] } : item)
            savePlaylists(updated); setPlaylists(updated); setTrackToAdd(null)
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Não foi possível adicionar a música.")
        } finally { setAdding(false) }
    }
    const userPlaylists = playlists.filter(item => /^\d+$/.test(item.id))
    return <MusicLayout><h1 className="text-lg font-bold">Buscar</h1><p className="mb-4 text-xs text-zinc-500">Encontre sua próxima música.</p><label className="flex h-11 items-center gap-3 rounded-xl bg-[#202022] px-3 text-zinc-500"><Search size={15}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Artistas, músicas, álbuns..." className="w-full bg-transparent text-xs text-white outline-none placeholder:text-zinc-600"/><SlidersHorizontal size={15}/></label>{query.trim() ? <div className="mt-6 space-y-2">{error && <p role="alert" className="rounded-xl bg-red-950/50 p-3 text-xs text-red-300">{error}</p>}{!loading && !error && results.length === 0 && <p className="text-xs text-zinc-500">Nenhuma música encontrada na API.</p>}{results.map((t, index) => <div key={`${t.id}-${t.title}`} className="flex items-center gap-2"><div className="min-w-0 flex-1"><ApiTrackCard compact track={t} onPlay={track => void startPlayback(track, navigate, setError, results, index)}/></div><button type="button" onClick={() => { if (!hasSession()) { navigate("/login", { state: { returnTo: "/search" } }); return } void refreshPlaylists(); setPlaylists(loadPlaylists()); setTrackToAdd(t); setError("") }} aria-label={`Adicionar ${t.title} a uma playlist`} className="rounded-xl bg-orange-600/15 p-3 text-orange-400 hover:bg-orange-600/25"><Plus size={18}/></button></div>)}</div> : <section className="mt-6 space-y-3"><h2 className="text-sm font-semibold">Explore por tema</h2><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">{searchThemes.map(theme => <button key={theme.name} type="button" onClick={() => setQuery(theme.name)} className={`flex h-24 items-end rounded-xl bg-gradient-to-br ${theme.color} p-3 text-left text-sm font-bold text-white shadow-md transition-transform hover:scale-[1.02]`}>{theme.name}</button>)}</div></section>}{trackToAdd && <div className="fixed inset-0 z-40 flex items-end justify-center overflow-x-hidden bg-black/70 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label="Escolher playlist"><div className="w-full min-w-0 max-w-md overflow-hidden rounded-2xl border border-white/10 bg-[#191919] p-5"><div className="mb-4 flex min-w-0 items-center justify-between gap-3"><div className="min-w-0 flex-1"><h2 className="truncate text-sm font-semibold">Adicionar à playlist</h2><p className="mt-1 max-w-full truncate text-xs text-zinc-500" title={trackToAdd.title}>{trackToAdd.title}</p></div><button onClick={() => setTrackToAdd(null)} aria-label="Fechar" className="ml-2 shrink-0 rounded-lg p-2 text-zinc-400 hover:bg-white/10"><ArrowLeft size={17}/></button></div>{userPlaylists.length ? <div className="max-h-64 space-y-2 overflow-y-auto">{userPlaylists.map(playlist => <button key={playlist.id} disabled={adding} onClick={() => void addTrack(playlist)} className="flex w-full min-w-0 items-center gap-3 rounded-xl bg-white/[.05] p-3 text-left text-xs hover:bg-white/10 disabled:opacity-50"><ListMusic size={17} className="shrink-0 text-orange-400"/><span className="min-w-0 flex-1 truncate">{playlist.name}</span><span className="ml-auto shrink-0 text-zinc-500">{adding ? "Salvando…" : "Adicionar"}</span></button>)}</div> : <div className="rounded-xl bg-white/[.04] p-4 text-xs text-zinc-400">Crie uma playlist na Biblioteca para adicionar esta música.<button onClick={() => { setTrackToAdd(null); navigate("/library") }} className="mt-3 block font-semibold text-orange-400">Abrir Biblioteca</button></div>}{error && <p role="alert" className="mt-3 break-words text-xs text-red-300">{error}</p>}</div></div>}</MusicLayout>
}

function RadioPage() {
    const navigate = useNavigate()
    const [query, setQuery] = useState("")
    const [stations, setStations] = useState<RadioStation[]>([])
    const [brazilStations, setBrazilStations] = useState<RadioStation[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [openingUuid, setOpeningUuid] = useState<string | null>(null)
    const [playMessage, setPlayMessage] = useState("")

    useEffect(() => {
        let active = true
        getBrazilRadioStations(30).then(items => { if (active) setBrazilStations(items) })
            .catch(() => { if (active) setBrazilStations([]) })
        return () => { active = false }
    }, [])

    useEffect(() => {
        let active = true
        const timer = window.setTimeout(async () => {
            setLoading(true); setError("")
            try {
                const found = query.trim()
                    ? await searchRadioStations(query)
                    : await getTopRadioStations(40)
                if (active) setStations(found)
            } catch (cause) {
                if (active) setError(cause instanceof Error ? cause.message : "Não foi possível carregar as rádios.")
            } finally { if (active) setLoading(false) }
        }, query.trim() ? 2000 : 0)
        return () => { active = false; window.clearTimeout(timer) }
    }, [query])

    async function openStation(station: RadioStation) {
        if (!station.stationuuid || openingUuid) return
        setOpeningUuid(station.stationuuid)
        await startRadioPlayback(station, navigate, setPlayMessage)
        setOpeningUuid(null)
    }

    return <MusicLayout><div className="mb-6"><p className="mb-1 text-[10px] font-semibold uppercase tracking-[.18em] text-orange-400">Ao vivo</p><h1 className="text-2xl font-bold tracking-tight">Rádio</h1><p className="mt-1 text-xs text-zinc-500">Explore estações do mundo todo.</p></div><label className="flex h-11 items-center gap-3 rounded-xl bg-[#202022] px-3 text-zinc-500"><Search size={15}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar por nome da rádio..." className="w-full bg-transparent text-xs text-white outline-none placeholder:text-zinc-600"/><Radio size={16}/></label>{playMessage && <p role="alert" className="mt-4 rounded-xl bg-orange-950/30 p-3 text-xs text-orange-300">{playMessage}</p>}{error && <p role="alert" className="mt-4 rounded-xl bg-red-950/50 p-3 text-xs text-red-300">{error}</p>}{brazilStations.length > 0 && <div className="mt-7"><Section title="Rádios do Brasil"><HorizontalCarousel label="Rádios do Brasil">{brazilStations.map(station => <button key={station.stationuuid} type="button" onClick={() => void openStation(station)} disabled={Boolean(openingUuid)} className="w-36 shrink-0 snap-start rounded-2xl border border-white/[.05] bg-white/[.035] p-3 text-left transition hover:bg-white/[.07] disabled:opacity-50 sm:w-40"><span className="mb-3 flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-orange-950/40 text-orange-300">{station.favicon ? <img src={station.favicon} alt="" className="h-full w-full object-cover" onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = "/favicon.svg" }}/> : <Radio size={32}/>}</span><span className="block truncate text-xs font-semibold">{station.name || "Rádio sem nome"}</span><span className="mt-1 block truncate text-[10px] text-zinc-500">{station.tags || station.country || "Brasil"}</span></button>)}</HorizontalCarousel></Section></div>}<section className="mt-6"><div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold">{query.trim() ? "Resultados" : "Estações populares"}</h2><span className="text-[10px] text-zinc-500">{stations.length} estações</span></div>{loading ? <p className="py-10 text-center text-xs text-zinc-500">Carregando estações…</p> : !stations.length && !error ? <p className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-xs text-zinc-500">Nenhuma estação encontrada.</p> : <div className="space-y-2">{stations.map(station => <article key={station.stationuuid} className="flex min-w-0 items-center gap-3 rounded-2xl border border-white/[.05] bg-white/[.035] p-3"><div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-orange-950/40 text-orange-300">{station.favicon ? <img src={station.favicon} alt="" loading="lazy" className="h-full w-full object-cover" onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = "/favicon.svg" }}/> : <Radio size={21}/>}</div><div className="min-w-0 flex-1"><h3 className="truncate text-xs font-semibold text-zinc-100">{station.name || "Rádio sem nome"}</h3><p className="mt-1 truncate text-[10px] text-zinc-500">{[station.country, station.language].filter(Boolean).join(" · ") || "Localização não informada"}</p>{station.tags && <p className="mt-1 truncate text-[9px] text-zinc-600">{station.tags}</p>}</div><button type="button" onClick={() => void openStation(station)} disabled={Boolean(openingUuid)} aria-label={`Tocar ${station.name}`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-600 text-white transition hover:bg-orange-500 disabled:opacity-50">{openingUuid === station.stationuuid ? <span className="text-[9px]">…</span> : <Play size={17} fill="currentColor" className="translate-x-px"/>}</button></article>)}</div>}</section></MusicLayout>
}

function RadioPlayerPage() {
    const navigate = useNavigate()
    const [station] = useState<RadioStation | null>(() => {
        try { const value = sessionStorage.getItem(currentRadioStationKey); return value ? JSON.parse(value) as RadioStation : null } catch { return null }
    })
    const [streamUrl] = useState(() => sessionStorage.getItem(currentRadioStreamKey) ?? "")
    const [playing, setPlaying] = useState(false)
    const [volume, setVolume] = useState(0.8)
    const [status, setStatus] = useState("")

    useEffect(() => {
        if (!station || !streamUrl) { navigate("/radio", { replace: true }); return }
        const audio = sharedAudio()
        if (!audio) { setStatus("Player de áudio indisponível."); return }
        if (audio.src !== streamUrl) { audio.src = streamUrl; audio.load() }
        audio.volume = volume
        const onPlay = () => { setPlaying(true); setStatus("Ao vivo") }
        const onPause = () => { setPlaying(false); setStatus("Transmissão pausada") }
        const onWaiting = () => setStatus("")
        const onError = () => { setPlaying(false); setStatus("Não foi possível carregar esta transmissão.") }
        audio.addEventListener("play", onPlay); audio.addEventListener("pause", onPause)
        audio.addEventListener("waiting", onWaiting); audio.addEventListener("error", onError)
        void audio.play().catch(() => setStatus("Toque em reproduzir para iniciar a transmissão."))
        return () => {
            audio.removeEventListener("play", onPlay); audio.removeEventListener("pause", onPause)
            audio.removeEventListener("waiting", onWaiting); audio.removeEventListener("error", onError)
        }
    }, [navigate, station, streamUrl])

    async function togglePlayback() {
        const audio = sharedAudio()
        if (!audio) return
        if (audio.paused) {
            try { await audio.play() } catch { setStatus("Não foi possível iniciar a transmissão.") }
        } else audio.pause()
    }
    return <MusicLayout><div className="relative mx-auto flex h-full max-w-xl flex-col justify-between overflow-hidden rounded-[2rem] px-1 py-2 sm:px-5 lg:max-w-5xl lg:flex-row lg:items-center lg:justify-center lg:gap-16"><div className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-orange-500/10 blur-[100px]"/><div className="relative flex shrink-0 items-center justify-between lg:absolute lg:inset-x-5 lg:top-5"><button onClick={() => navigate("/radio")} aria-label="Voltar às estações" className="rounded-full border border-white/10 bg-white/[.04] p-2.5 text-zinc-300 transition hover:bg-white/10"><ArrowLeft size={18}/></button><div className="text-center"><p className="text-[9px] font-semibold uppercase tracking-[.22em] text-orange-400">Rádio ao vivo</p><p className="mt-1 text-[10px] text-zinc-500">OpenMusic</p></div><span className="w-10"/></div><div className="relative mx-auto flex w-full min-h-0 flex-1 flex-col items-center justify-center gap-6 py-5 lg:flex-row lg:gap-16"><div className="flex aspect-square w-[min(100%,36dvh)] items-center justify-center overflow-hidden rounded-[1.75rem] border border-white/10 bg-gradient-to-br from-orange-950 to-rose-950 text-orange-200 shadow-[0_24px_80px_rgba(0,0,0,.55)] lg:w-[min(42vw,60dvh)]">{station?.favicon ? <img src={station.favicon} alt={`Logo de ${station.name}`} className="h-full w-full object-cover" onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = "/favicon.svg" }}/> : <Radio size={100} strokeWidth={1.2}/>}</div><div className="w-full max-w-md"><div className="mb-7 text-center lg:text-left"><p className="mb-2 inline-flex items-center gap-2 rounded-full bg-red-500/10 px-3 py-1 text-[9px] font-bold uppercase tracking-widest text-red-400"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500"/> Ao vivo</p><h1 className="truncate text-2xl font-bold tracking-tight sm:text-3xl">{station?.name ?? "Rádio"}</h1><p className="mt-2 truncate text-sm text-zinc-400">{[station?.country, station?.language].filter(Boolean).join(" · ") || "Transmissão de rádio"}</p>{station?.tags && <p className="mt-2 line-clamp-2 text-xs text-zinc-500">{station.tags}</p>}</div><div className="flex items-center justify-center gap-5"><button onClick={() => void togglePlayback()} aria-label={playing ? "Pausar rádio" : "Reproduzir rádio"} className="flex h-16 w-16 items-center justify-center rounded-full bg-orange-500 text-white shadow-[0_8px_30px_rgba(249,115,22,.35)] transition hover:scale-105 hover:bg-orange-400 active:scale-95">{playing ? <Pause size={25} fill="currentColor"/> : <Play size={25} fill="currentColor" className="translate-x-0.5"/>}</button></div><div className="mt-7 flex items-center gap-3"><span className="text-[10px] text-zinc-500">Volume</span><input aria-label="Volume da rádio" type="range" min={0} max={1} step={0.01} value={volume} onChange={event => { const value = Number(event.target.value); setVolume(value); const audio = sharedAudio(); if (audio) audio.volume = value }} className="h-1.5 flex-1 cursor-pointer accent-orange-500"/><span className="w-8 text-right text-[10px] tabular-nums text-zinc-500">{Math.round(volume * 100)}%</span></div>{status && <p role="status" className="mt-5 text-center text-[10px] text-zinc-500">{status}</p>}</div></div></div></MusicLayout>
}

function LibraryPage() {
    const navigate = useNavigate()
    const [playlists, setPlaylists] = useState<UserPlaylist[]>(loadPlaylists)
    const [creating, setCreating] = useState(false)
    const [name, setName] = useState("")
    const [error, setError] = useState("")
    useEffect(() => {
        let active = true
        getPlaylists().then(async remote => {
            if (!active) return
            const existing = loadPlaylists()
            const loaded = await Promise.all(remote.map(async item => {
                const id = String(item.id)
                const cached = existing.find(value => value.id === id)?.tracks ?? []
                const tracks = await getPlaylistMusics(item.id)
                return { id, name: item.name, tracks: mergePlaylistTracks(tracks.map(fromApiMusic), cached) }
            }))
            setPlaylists(loaded); savePlaylists(loaded)
        }).catch(cause => { if (active) setError(cause instanceof Error ? cause.message : "Não foi possível carregar suas playlists.") })
        return () => { active = false }
    }, [])
    async function createPlaylist(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const trimmedName = name.trim()
        if (!trimmedName) return
        if (playlists.some(item => item.name.toLocaleLowerCase() === trimmedName.toLocaleLowerCase())) { setError("Já existe uma playlist com esse nome."); return }
        try {
            const user = await getCurrentUser()
            const created = await createApiPlaylist(trimmedName, user.name)
            const playlist = { id: String(created.id), name: created.name, tracks: [] }
            const updated = [...playlists, playlist]
            savePlaylists(updated); setPlaylists(updated); setName(""); setCreating(false); setError("")
        } catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível criar a playlist.") }
    }
    return <MusicLayout><div className="mb-5 flex items-end justify-between"><div><h1 className="text-lg font-bold">Biblioteca</h1><p className="mt-1 text-xs text-zinc-500">Suas playlists salvas.</p></div><button onClick={() => setCreating(value => !value)} className="flex items-center gap-2 rounded-xl bg-orange-600 px-3 py-2.5 text-xs font-semibold text-white"><Plus size={15}/> Nova playlist</button></div>{creating && <form onSubmit={createPlaylist} className="mb-5 rounded-2xl border border-white/10 bg-[#1c1c1e] p-4"><label className="mb-3 block text-xs text-zinc-400">Nome da playlist<input required autoFocus maxLength={60} value={name} onChange={event => setName(event.target.value)} placeholder="Ex.: Para viajar" className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-[#202022] px-3 text-sm text-white outline-none focus:border-orange-500"/></label>{error && <p role="alert" className="mb-3 text-xs text-red-300">{error}</p>}<div className="flex gap-2"><button type="submit" className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-semibold text-white">Criar</button><button type="button" onClick={() => { setCreating(false); setError("") }} className="rounded-xl bg-white/10 px-4 py-2 text-xs">Cancelar</button></div></form>}<h2 className="mb-3 text-sm font-semibold">Playlists <span className="text-xs font-normal text-zinc-500">{playlists.length}</span></h2><div className="space-y-2">{playlists.map(playlist => <button key={playlist.id} onClick={() => navigate(`/playlist/${playlist.id}`)} className="flex w-full items-center gap-3 rounded-xl bg-[#1c1c1e] p-2.5 text-left"><div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-950/60 text-orange-300"><ListMusic size={20}/></div><span className="min-w-0 flex-1"><span className="block text-xs font-medium">{playlist.name}</span><span className="mt-1 block text-[10px] text-zinc-500">{playlist.tracks.length} {playlist.tracks.length === 1 ? "música" : "músicas"}</span></span><ChevronRight size={16} className="text-zinc-500"/></button>)}</div></MusicLayout>
}

function PlaylistPage() {
    const navigate = useNavigate()
    const { id = "0" } = useParams()
    const [playlists, setPlaylists] = useState<UserPlaylist[]>(loadPlaylists)
    const [favorites, setFavorites] = useState<MusicResult[]>(loadFavorites)
    const [playError, setPlayError] = useState("")
    const [removingTrack, setRemovingTrack] = useState<string | null>(null)
    const isFavorites = id === "0" || id === "favorites"
    const playlist = playlists.find(item => item.id === id)
    const playlistTracks = isFavorites ? favorites : playlist?.tracks ?? []
    useEffect(() => {
        if (isFavorites || !/^\d+$/.test(id)) return
        let active = true
        getPlaylistMusics(Number(id)).then(musics => {
            if (!active) return
            const remoteTracks = musics.map(fromApiMusic)
            const updated = loadPlaylists().map(item => item.id === id
                ? { ...item, tracks: mergePlaylistTracks(remoteTracks, item.tracks) } : item)
            savePlaylists(updated); setPlaylists(updated)
        }).catch(cause => {
            if (active) setPlayError(cause instanceof Error ? cause.message : "Não foi possível carregar as músicas da playlist.")
        })
        return () => { active = false }
    }, [id, isFavorites])
    async function removeTrack(track: MusicResult) {
        if (isFavorites) {
            const updated = favorites.filter(item => !sameTrack(item, track))
            localStorage.setItem(favoritesKey, JSON.stringify(updated)); setFavorites(updated)
            return
        }
        if (!track.apiMusicId || !/^\d+$/.test(id)) {
            setPlayError("Não foi possível identificar esta música no servidor.")
            return
        }
        const trackKey = `${track.sourceApplication}:${track.id}`
        setRemovingTrack(trackKey); setPlayError("")
        try {
            await removeMusicFromPlaylist(Number(id), track.apiMusicId)
        } catch (cause) {
            setPlayError(cause instanceof Error ? cause.message : "Não foi possível remover a música da playlist.")
            setRemovingTrack(null)
            return
        }
        const updated = playlists.map(item => item.id === id ? { ...item, tracks: item.tracks.filter(value => !sameTrack(value, track)) } : item)
        savePlaylists(updated); setPlaylists(updated)
        setRemovingTrack(null)
    }
    return <MusicLayout><div className="mb-4"><button onClick={() => navigate(-1)} aria-label="Voltar" className="p-1"><ArrowLeft size={18}/></button></div><div className="mx-auto mb-5 flex aspect-square w-44 items-center justify-center rounded-3xl border border-white/10 bg-gradient-to-br from-orange-950 to-rose-950 text-orange-200 shadow-xl sm:w-52">{isFavorites ? <Heart size={58} strokeWidth={1.4}/> : <ListMusic size={58} strokeWidth={1.4}/>}</div><div className="flex items-end justify-between"><div><h1 className="text-xl font-bold">{isFavorites ? "Favoritos" : playlist?.name ?? "Playlist"}</h1><p className="mt-1 text-xs text-zinc-500">{playlistTracks.length} {playlistTracks.length === 1 ? "música" : "músicas"}</p></div></div>{playError && <p role="alert" className="mt-4 rounded-xl bg-red-950/50 p-3 text-xs text-red-300">{playError}</p>}{playlistTracks.length ? <div className="mt-6 space-y-2">{playlistTracks.map((track, index) => { const trackKey = `${track.sourceApplication}:${track.id}`; return <div key={trackKey} className="flex items-center gap-2"><div className="min-w-0 flex-1"><ApiTrackCard compact track={track} onPlay={item => void startPlayback(item, navigate, setPlayError, playlistTracks, index)}/></div><button onClick={() => void removeTrack(track)} disabled={removingTrack === trackKey} aria-label={`Remover ${track.title} ${isFavorites ? "dos favoritos" : "da playlist"}`} title="Remover da playlist" className="shrink-0 rounded-xl p-2 text-zinc-400 transition hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50">{isFavorites ? <Heart size={17} fill="currentColor"/> : <Trash2 size={17}/>}</button></div>})}</div> : <div className="mt-8 rounded-2xl border border-dashed border-white/15 bg-white/[.025] px-5 py-10 text-center"><ListMusic size={24} className="mx-auto mb-3 text-orange-400"/><p className="text-sm font-semibold">Esta playlist está vazia</p><p className="mt-1 text-xs text-zinc-500">Busque uma música e use + para adicionar aqui.</p><button onClick={() => navigate("/search")} className="mt-5 rounded-xl bg-orange-600 px-4 py-2.5 text-xs font-semibold text-white">Buscar músicas</button></div>}</MusicLayout>
}

function PlayerPage() {
    const navigate = useNavigate()
    const [audioUrl, setAudioUrl] = useState("")
    const [audioStatus, setAudioStatus] = useState("")
    const [playing, setPlaying] = useState(false)
    const [currentTime, setCurrentTime] = useState(0)
    const [duration, setDuration] = useState(0)
    const [playlistDialog, setPlaylistDialog] = useState(false)
    const [playlists, setPlaylists] = useState<UserPlaylist[]>(loadPlaylists)
    const [loadingPlaylists, setLoadingPlaylists] = useState(false)
    const [addingToPlaylist, setAddingToPlaylist] = useState(false)
    const [playlistMessage, setPlaylistMessage] = useState("")
    const [current, setCurrent] = useState<MusicResult | null>(() => {
        try { const stored = sessionStorage.getItem("openmusic:current-track"); return stored ? JSON.parse(stored) as MusicResult : null } catch { return null }
    })
    const [isFavorite, setIsFavorite] = useState(() => {
        try { const stored = sessionStorage.getItem(currentTrackKey); const track = stored ? JSON.parse(stored) as MusicResult : null; return track ? loadFavorites().some(item => sameTrack(item, track)) : false } catch { return false }
    })
    useEffect(() => {
        const syncTrack = () => { try {
            const stored = sessionStorage.getItem("openmusic:current-track")
            const playback = sessionStorage.getItem("openmusic:playback")
            if (stored) {
                const track = JSON.parse(stored) as MusicResult
                setCurrent(track)
                setIsFavorite(loadFavorites().some(item => sameTrack(item, track)))
            }
            if (playback) {
                const result: unknown = JSON.parse(playback)
                if (result && typeof result === "object" && typeof (result as Record<string, unknown>).url === "string") {
                    const details = result as Record<string, unknown>
                    const url = details.url as string
                    setAudioUrl(url)
                    setAudioStatus("")
                }
            }
        } catch { setCurrent(null); setAudioUrl(""); setAudioStatus("Não foi possível ler os dados da faixa.") } }
        syncTrack()
        window.addEventListener("openmusic:trackchange", syncTrack)
        return () => window.removeEventListener("openmusic:trackchange", syncTrack)
    }, [])
    useEffect(() => {
        const audio = sharedAudio()
        if (!audioUrl || !audio) return
        if (audio.src !== audioUrl) audio.src = audioUrl
        void audio.play().catch(() => {
            setAudioStatus("O navegador bloqueou o início automático. Use o botão de reprodução.")
        })
    }, [audioUrl])
    useEffect(() => {
        const audio = sharedAudio()
        if (!audio) return
        const onPlay = () => { setPlaying(true); setAudioStatus("Reproduzindo") }
        const onPause = () => setPlaying(false)
        const onTime = () => setCurrentTime(audio.currentTime)
        const onDuration = () => setDuration(audio.duration)
        const onWaiting = () => setAudioStatus("")
        const onError = () => setAudioStatus("Não foi possível carregar este áudio.")
        const onEnded = () => {
            const queue = readPlaybackQueue()
            const nextIndex = (queue?.index ?? -1) + 1
            if (queue && nextIndex < queue.tracks.length) {
                void startPlayback(queue.tracks[nextIndex], navigate, setAudioStatus, queue.tracks, nextIndex)
            } else setAudioStatus("Fim da fila")
        }
        audio.addEventListener("play", onPlay); audio.addEventListener("pause", onPause)
        audio.addEventListener("timeupdate", onTime); audio.addEventListener("durationchange", onDuration)
        audio.addEventListener("waiting", onWaiting); audio.addEventListener("error", onError); audio.addEventListener("ended", onEnded)
        setPlaying(!audio.paused); setCurrentTime(audio.currentTime); setDuration(audio.duration || 0)
        return () => { audio.removeEventListener("play", onPlay); audio.removeEventListener("pause", onPause); audio.removeEventListener("timeupdate", onTime); audio.removeEventListener("durationchange", onDuration); audio.removeEventListener("waiting", onWaiting); audio.removeEventListener("error", onError); audio.removeEventListener("ended", onEnded) }
    }, [navigate])
    async function togglePlayback() {
        const audio = sharedAudio()
        if (!audio) return
        if (audio.paused) {
            try { await audio.play() } catch { setAudioStatus("Não foi possível iniciar a reprodução.") }
        } else audio.pause()
    }
    function playQueueOffset(offset: -1 | 1) {
        const queue = readPlaybackQueue()
        const index = (queue?.index ?? 0) + offset
        if (!queue || index < 0 || index >= queue.tracks.length) return
        void startPlayback(queue.tracks[index], navigate, setAudioStatus, queue.tracks, index)
    }
    function toggleFavorite() {
        if (!current) return
        if (!hasSession()) { navigate("/login", { state: { returnTo: "/player" } }); return }
        const favorites = loadFavorites()
        const alreadySaved = favorites.some(item => sameTrack(item, current))
        const updated = alreadySaved ? favorites.filter(item => !sameTrack(item, current)) : [current, ...favorites]
        localStorage.setItem(favoritesKey, JSON.stringify(updated))
        setIsFavorite(!alreadySaved)
    }
    async function openPlaylistDialog() {
        if (!current) return
        if (!hasSession()) { navigate("/login", { state: { returnTo: "/player" } }); return }
        setPlaylistDialog(true); setPlaylistMessage(""); setLoadingPlaylists(true)
        try {
            const remote = await getPlaylists()
            const cached = loadPlaylists()
            const loaded = remote.map(item => ({
                id: String(item.id),
                name: item.name,
                tracks: cached.find(value => value.id === String(item.id))?.tracks ?? [],
            }))
            setPlaylists(loaded); savePlaylists(loaded)
        } catch (cause) {
            setPlaylistMessage(cause instanceof Error ? cause.message : "Não foi possível carregar suas playlists.")
        } finally { setLoadingPlaylists(false) }
    }
    async function addCurrentToPlaylist(playlist: UserPlaylist) {
        if (!current || addingToPlaylist) return
        if (!hasSession()) { navigate("/login", { state: { returnTo: "/player" } }); return }
        setAddingToPlaylist(true); setPlaylistMessage("")
        try {
            await addMusicToPlaylist(Number(playlist.id), current)
            const updated = playlists.map(item => item.id === playlist.id && !item.tracks.some(track => sameTrack(track, current))
                ? { ...item, tracks: [...item.tracks, current] } : item)
            setPlaylists(updated); savePlaylists(updated)
            setPlaylistMessage(`Adicionada a “${playlist.name}”.`)
            setPlaylistDialog(false)
        } catch (cause) {
            setPlaylistMessage(cause instanceof Error ? cause.message : "Não foi possível adicionar a música.")
        } finally { setAddingToPlaylist(false) }
    }
    function formatTime(seconds: number) {
        if (!Number.isFinite(seconds)) return "0:00"
        if (seconds >= 3600) {
            const hours = Math.floor(seconds / 3600)
            const minutes = Math.floor((seconds % 3600) / 60)
            const remainingSeconds = Math.floor(seconds % 60)
            return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${remainingSeconds.toString().padStart(2, "0")}`
        }
        return `${Math.floor(seconds / 60)}:${Math.floor(seconds % 60).toString().padStart(2, "0")}`
    }
    function retryAudio() {
        const audio = sharedAudio()
        if (!audio) return
        setAudioStatus("")
        audio.load()
        void audio.play().catch(() => setAudioStatus("Áudio carregado. Toque em reproduzir para iniciar."))
    }
    const title = current?.title ?? "Selecione uma música"
    const artist = current?.artist ?? ""
    const cover = current?.cover ?? ""
    const progress = duration ? Math.min((currentTime / duration) * 100, 100) : 0
    return <MusicLayout>
        <div className="relative mx-auto flex h-full max-w-xl flex-col justify-between overflow-hidden rounded-[2rem] px-1 py-2 sm:px-5 lg:max-w-5xl lg:flex-row lg:items-center lg:justify-center lg:gap-16">
            <div className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-orange-500/10 blur-[100px]"/>
            <div className="relative flex shrink-0 items-center justify-between lg:absolute lg:inset-x-5 lg:top-5">
                <button onClick={() => navigate(-1)} aria-label="Voltar" className="rounded-full border border-white/10 bg-white/[.04] p-2.5 text-zinc-300 transition hover:bg-white/10"><ArrowLeft size={18}/></button>
                <div className="text-center"><p className="text-[9px] font-semibold uppercase tracking-[.22em] text-orange-400">Tocando agora</p><p className="mt-1 text-[10px] text-zinc-500">OpenMusic</p></div>
                <span aria-hidden="true" className="w-9" />
            </div>

            <div className="relative mx-auto flex w-full min-h-0 flex-1 flex-col items-center justify-center gap-6 py-5 lg:flex-row lg:gap-16">
                <div className="flex w-[min(100%,36dvh)] items-center justify-center overflow-hidden rounded-[1.75rem] border border-white/10 bg-white/[.04] shadow-[0_24px_80px_rgba(0,0,0,.55)] lg:w-[min(42vw,60dvh)]">
                    {cover ? <img src={cover} alt={`Capa de ${title}`} className="aspect-square w-full object-cover"/> : <ListMusic className="aspect-square w-full p-16 text-zinc-600" strokeWidth={1}/>}
                </div>
                <div className="w-full max-w-md">
                    <div className="mb-6 flex items-center justify-between gap-4">
                        <div className="min-w-0"><h1 className="truncate text-xl font-bold tracking-tight text-white sm:text-2xl">{title}</h1><p className="mt-1 truncate text-sm text-zinc-400">{artist}</p></div>
                        <div className="flex shrink-0 items-center gap-2">
                            <button onClick={() => void openPlaylistDialog()} disabled={!current} aria-label="Adicionar à playlist" title="Adicionar à playlist" className="rounded-full border border-white/10 bg-white/[.04] p-3 text-zinc-400 transition hover:border-orange-500/30 hover:text-orange-400 disabled:opacity-40"><ListMusic size={19}/></button>
                            <button onClick={toggleFavorite} disabled={!current} aria-label={isFavorite ? "Remover dos Favoritos" : "Adicionar aos Favoritos"} title={isFavorite ? "Remover dos Favoritos" : "Adicionar aos Favoritos"} aria-pressed={isFavorite} className={`rounded-full border border-white/10 bg-white/[.04] p-3 transition hover:border-orange-500/30 hover:text-orange-400 disabled:opacity-40 ${isFavorite ? "text-orange-500" : "text-zinc-400"}`}><Heart size={19} fill={isFavorite ? "currentColor" : "none"}/></button>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <input aria-label="Progresso da música" type="range" min={0} max={duration || 0} step={0.1} value={Math.min(currentTime, duration || 0)}
                            onChange={event => { const time = Number(event.target.value); setCurrentTime(time); const audio = sharedAudio(); if (audio) audio.currentTime = time }}
                            disabled={!duration} style={{ background: `linear-gradient(to right, #f97316 ${progress}%, rgba(255,255,255,.14) ${progress}%)` }}
                            className="h-1.5 w-full cursor-pointer appearance-none rounded-full accent-orange-500 disabled:cursor-default disabled:opacity-50"/>
                        <div className="flex justify-between text-[10px] font-medium tabular-nums text-zinc-500"><span>{formatTime(currentTime)}</span><span>{duration ? formatTime(duration) : "--:--"}</span></div>
                    </div>

                    <div className="mt-5 flex items-center justify-between px-3 sm:px-8">
                        <button onClick={() => playQueueOffset(-1)} aria-label="Anterior" disabled={!readPlaybackQueue() || (readPlaybackQueue()?.index ?? 0) <= 0} className="text-zinc-400 transition hover:text-white disabled:text-zinc-600"><SkipBack size={20} fill="currentColor"/></button>
                        <button onClick={() => void togglePlayback()} disabled={!audioUrl} aria-label={playing ? "Pausar" : "Tocar"}
                            className="flex h-16 w-16 items-center justify-center rounded-full bg-orange-500 text-white shadow-[0_8px_30px_rgba(249,115,22,.35)] transition hover:scale-105 hover:bg-orange-400 active:scale-95 disabled:opacity-50">
                            {playing ? <Pause size={25} fill="currentColor"/> : <Play size={25} fill="currentColor" className="translate-x-0.5"/>}
                        </button>
                        <button onClick={() => playQueueOffset(1)} aria-label="Próxima" disabled={!readPlaybackQueue() || (readPlaybackQueue()?.index ?? 0) >= (readPlaybackQueue()?.tracks.length ?? 0) - 1} className="text-zinc-400 transition hover:text-white disabled:text-zinc-600"><SkipForward size={20} fill="currentColor"/></button>
                    </div>

                    <div className="mt-4 flex min-h-4 items-center justify-between text-[10px] text-zinc-500"><span role="status">{playlistMessage || audioStatus}</span>{audioUrl && <button type="button" onClick={retryAudio} className="text-orange-400 transition hover:text-orange-300">Recarregar áudio</button>}</div>
                </div>
            </div>
        </div>
        {playlistDialog && <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label="Escolher playlist"><div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#191919] p-5"><div className="mb-4 flex items-center justify-between"><div><h2 className="text-sm font-semibold">Adicionar à playlist</h2><p className="mt-1 truncate text-xs text-zinc-500">{current?.title}</p></div><button onClick={() => setPlaylistDialog(false)} aria-label="Fechar" className="rounded-lg p-2 text-zinc-400 hover:bg-white/10"><ArrowLeft size={17}/></button></div>{loadingPlaylists ? <p className="py-5 text-center text-xs text-zinc-500">Carregando playlists…</p> : playlists.length ? <div className="max-h-64 space-y-2 overflow-y-auto">{playlists.map(playlist => <button key={playlist.id} disabled={addingToPlaylist} onClick={() => void addCurrentToPlaylist(playlist)} className="flex w-full items-center gap-3 rounded-xl bg-white/[.05] p-3 text-left text-xs hover:bg-white/10 disabled:opacity-50"><ListMusic size={17} className="text-orange-400"/>{playlist.name}<span className="ml-auto text-zinc-500">{addingToPlaylist ? "Salvando…" : "Adicionar"}</span></button>)}</div> : <div className="rounded-xl bg-white/[.04] p-4 text-xs text-zinc-400">Você ainda não tem playlists.<button onClick={() => { setPlaylistDialog(false); navigate("/library") }} className="mt-3 block font-semibold text-orange-400">Criar playlist</button></div>}{playlistMessage && <p role="alert" className="mt-3 text-xs text-red-300">{playlistMessage}</p>}</div></div>}
    </MusicLayout>
}

function ProfilePage() {
    const navigate = useNavigate()
    const [user, setUser] = useState<AuthUser | null>(null)
    const [error, setError] = useState("")
    useEffect(() => {
        let active = true
        getCurrentUser().then(value => { if (active) setUser(value) })
            .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : "Não foi possível carregar sua conta.") })
        return () => { active = false }
    }, [])
    return <MusicLayout><h1 className="mb-5 text-lg font-bold">Perfil</h1>{error && <p role="alert" className="mb-4 rounded-xl bg-red-950/50 p-3 text-xs text-red-300">{error}</p>}<button onClick={() => navigate("/account")} className="mb-5 flex w-full items-center gap-3 rounded-xl bg-[#1c1c1e] p-3 text-left"><div className="flex h-11 w-11 items-center justify-center rounded-full bg-orange-700 text-xs font-bold">{user?.name.slice(0, 2).toUpperCase() || "…"}</div><div className="min-w-0 flex-1"><p className="truncate text-sm">{user?.name || "Carregando conta…"}</p><p className="truncate text-xs text-zinc-500">{user?.email ?? ""}</p></div><ChevronRight size={16}/></button><button onClick={() => navigate("/settings")} className="flex w-full items-center gap-3 rounded-xl bg-[#1c1c1e] p-3 text-sm"><Settings size={17}/> Configurações <ChevronRight size={16} className="ml-auto"/></button><div className="mt-3 flex w-full items-center gap-3 rounded-xl bg-[#1c1c1e] p-3 text-sm text-zinc-300"><CircleHelp size={17}/> Ajuda</div></MusicLayout>
}

function App() {
    const [theme, setTheme] = useState<"dark" | "light">(() => {
        try { return localStorage.getItem("openmusic:theme") === "light" ? "light" : "dark" }
        catch { return "dark" }
    })
    const protect = (page: ReactNode) => <RequireAuth>{page}</RequireAuth>
    useEffect(() => {
        try { localStorage.setItem("openmusic:theme", theme) } catch { /* Storage can be unavailable in private browser modes. */ }
        document.documentElement.dataset.theme = theme
    }, [theme])
    return <div data-theme={theme} className="min-h-[100dvh] bg-[#101010] text-zinc-100"><audio id="openmusic-audio" preload="metadata" className="hidden" aria-hidden="true"/><Routes><Route path="/" element={<Navigate to="/home" replace/>}/><Route path="/login" element={<AuthPage mode="login"/>}/><Route path="/register" element={<AuthPage mode="register"/>}/><Route path="/home" element={<HomePage/>}/><Route path="/search" element={<SearchPage/>}/><Route path="/radio" element={<RadioPage/>}/><Route path="/radio/player" element={<RadioPlayerPage/>}/><Route path="/player" element={<PlayerPage/>}/><Route path="/library" element={protect(<LibraryPage/>)}/><Route path="/playlist/:id" element={protect(<PlaylistPage/>)}/><Route path="/profile" element={protect(<ProfilePage/>)}/><Route path="/account" element={protect(<AccountDetails/>)}/><Route path="/settings" element={<SettingsPage theme={theme} onThemeChange={() => setTheme(value => value === "dark" ? "light" : "dark")}/>}/><Route path="/manage" element={protect(<ManagePage/>)}/><Route path="*" element={<Navigate to="/home" replace/>}/></Routes></div>
}

export default App
