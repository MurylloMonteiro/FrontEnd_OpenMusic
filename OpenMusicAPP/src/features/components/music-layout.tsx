import type { ReactNode } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { Home, Library, Radio, Search, Settings, UserRound } from "lucide-react"
import { AppNav } from "@/features/components/app-nav"
import { MiniPlayer } from "@/features/components/mini-player"

export function MusicLayout({ children }: { children: ReactNode }) {
    const navigate = useNavigate()
    const { pathname } = useLocation()
    const isPlayer = pathname === "/player" || pathname === "/radio/player"
    const showMiniPlayer = pathname !== "/player" && pathname !== "/radio/player"
    return <>{!isPlayer && <header className="sticky top-0 z-20 border-b border-white/[.04] bg-[#101010]/85 backdrop-blur-xl"><div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-12"><button onClick={() => navigate("/home")} className="flex items-center gap-2.5 text-left"><img src="/favicon.svg" alt="" className="h-8 w-8 rounded-xl shadow-lg shadow-orange-950/40"/><span className="text-sm font-bold tracking-wide">OPEN<span className="text-orange-400">MUSIC</span></span></button><nav aria-label="Navegação principal" className="hidden items-center gap-2 lg:flex">{[{path:"/home",label:"Home",icon:Home},{path:"/search",label:"Buscar",icon:Search},{path:"/radio",label:"Rádio",icon:Radio},{path:"/library",label:"Biblioteca",icon:Library},{path:"/account",label:"Perfil",icon:UserRound}].map(({path,label,icon:Icon}) => { const active = pathname === path || (path === "/radio" && pathname.startsWith("/radio/")) || (path === "/library" && pathname.startsWith("/playlist")); return <button key={path} onClick={() => navigate(path)} aria-current={active ? "page" : undefined} className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium transition-colors ${active ? "bg-white/[.06] text-orange-400" : "text-zinc-400 hover:bg-white/[.04] hover:text-white"}`}><Icon size={16}/>{label}</button> })}</nav><button aria-label="Configurações" onClick={() => navigate("/settings")} className="rounded-full border border-white/[.06] bg-white/[.04] p-2.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"><Settings size={16}/></button></div></header>}<main className={`mx-auto max-w-5xl px-5 sm:px-8 lg:max-w-7xl lg:px-12 ${isPlayer ? "h-[calc(100dvh-4rem)] overflow-hidden py-2" : "pb-36 pt-5 sm:pt-8 lg:pb-16 lg:pt-10"}`}>{children}</main>{showMiniPlayer && <MiniPlayer navigate={navigate}/>}<AppNav/></>
}
