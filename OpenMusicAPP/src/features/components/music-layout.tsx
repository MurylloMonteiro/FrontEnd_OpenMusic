import type { ReactNode } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { Settings } from "lucide-react"
import { AppNav } from "@/features/components/app-nav"
import { MiniPlayer } from "@/features/components/mini-player"
import { isNavItemActive, NAV_ITEMS } from "@/features/components/navigation"

/** Estrutura principal de páginas do app com cabeçalho desktop, conteúdo, mini-player e barra móvel. */
export function MusicLayout({ children }: { children: ReactNode }) {
    const navigate = useNavigate()
    const { pathname } = useLocation()
    const isPlayer = pathname === "/player" || pathname === "/radio/player"

    return (
        <>
            {!isPlayer && (
                <header className="sticky top-0 z-20 border-b border-white/[.04] bg-[#101010]/85 backdrop-blur-xl">
                    <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-12">
                        <button onClick={() => navigate("/home")} className="flex items-center gap-2.5 text-left">
                            <img src="/favicon.svg" alt="" className="h-8 w-8 rounded-xl shadow-lg shadow-orange-950/40" />
                            <span className="text-sm font-bold tracking-wide">
                                OPEN<span className="text-orange-400">MUSIC</span>
                            </span>
                        </button>

                        <nav aria-label="Navegação principal" className="hidden items-center gap-2 lg:flex">
                            {NAV_ITEMS.map(({ path, label, icon: Icon }) => {
                                const active = isNavItemActive(pathname, path)
                                return (
                                    <button
                                        key={path}
                                        onClick={() => navigate(path)}
                                        aria-current={active ? "page" : undefined}
                                        className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium transition-colors ${
                                            active ? "bg-white/[.06] text-orange-400" : "text-zinc-400 hover:bg-white/[.04] hover:text-white"
                                        }`}
                                    >
                                        <Icon size={16} />
                                        {label}
                                    </button>
                                )
                            })}
                        </nav>

                        <button
                            aria-label="Configurações"
                            onClick={() => navigate("/settings")}
                            className="rounded-full border border-white/[.06] bg-white/[.04] p-2.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
                        >
                            <Settings size={16} />
                        </button>
                    </div>
                </header>
            )}

            <main
                className={`mx-auto max-w-5xl px-5 sm:px-8 lg:max-w-7xl lg:px-12 ${
                    isPlayer ? "h-[calc(100dvh-4rem)] overflow-hidden py-2" : "pb-36 pt-5 sm:pt-8 lg:pb-16 lg:pt-10"
                }`}
            >
                {children}
            </main>

            {!isPlayer && <MiniPlayer navigate={navigate} />}
            <AppNav />
        </>
    )
}
