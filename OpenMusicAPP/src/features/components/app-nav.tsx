import { useLocation, useNavigate } from "react-router-dom"
import { Home, Library, Radio, Search, UserRound } from "lucide-react"

export function AppNav() {
    const navigate = useNavigate()
    const { pathname } = useLocation()
    const tabs = [{ path: "/home", label: "Home", icon: Home }, { path: "/search", label: "Buscar", icon: Search }, { path: "/radio", label: "Rádio", icon: Radio }, { path: "/library", label: "Biblioteca", icon: Library }, { path: "/account", label: "Perfil", icon: UserRound }]
    return <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[.07] bg-[#101010]/90 pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_32px_rgba(0,0,0,.24)] backdrop-blur-xl lg:hidden"><div className="mx-auto flex h-16 max-w-4xl items-center justify-around px-4">{tabs.map(({ path, label, icon: Icon }) => { const active = pathname === path || (path === "/radio" && pathname.startsWith("/radio/")) || (path === "/library" && pathname.startsWith("/playlist")); return <button key={path} onClick={() => navigate(path)} aria-current={active ? "page" : undefined} className={`flex min-w-14 flex-col items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] transition-colors ${active ? "text-orange-400" : "text-zinc-500 hover:text-zinc-200"}`}><Icon size={19} strokeWidth={active ? 2.4 : 1.8}/>{label}</button> })}</div></nav>
}
