import { useEffect, useState, type ReactNode } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { Headphones, Settings } from "lucide-react"
import { AppNav } from "@/features/components/app-nav"
import { MiniPlayer } from "@/features/components/mini-player"
import { isNavItemActive, NAV_ITEMS } from "@/features/components/navigation"

/** Estrutura principal de páginas do app com cabeçalho desktop, conteúdo, mini-player e barra móvel. */
export function MusicLayout({ children }: { children: ReactNode }) {
    const navigate = useNavigate()
    const { pathname } = useLocation()
    const isPlayer = pathname === "/player" || pathname === "/radio/player"
    const [toast, setToast] = useState("")

    useEffect(() => {
        let timeout = 0
        const showToast = (event: Event) => {
            const message = (event as CustomEvent<string>).detail
            setToast(message)
            window.clearTimeout(timeout)
            timeout = window.setTimeout(() => setToast(""), 2200)
        }
        window.addEventListener("openmusic:toast", showToast)
        return () => {
            window.clearTimeout(timeout)
            window.removeEventListener("openmusic:toast", showToast)
        }
    }, [])

    return (
        <>
            {toast && <div role="status" className="fixed left-1/2 top-[calc(4.5rem+env(safe-area-inset-top))] z-50 -translate-x-1/2 rounded-full border border-[var(--app-border)] bg-[var(--app-surface-1)] px-4 py-2.5 text-xs font-medium text-[var(--app-text)] shadow-[var(--app-shadow)]">{toast}</div>}
            {!isPlayer && (
                <>
                    <header className="sticky top-0 z-20 border-b border-[var(--app-border)] bg-[var(--app-bg)]/95 backdrop-blur lg:hidden">
                        <div className="flex h-14 items-center justify-between px-5">
                            <button onClick={() => navigate("/home")} className="flex min-h-11 items-center gap-2.5 text-left">
                                <img src="/favicon.svg" alt="" className="h-7 w-7 rounded-lg" />
                                <span className="text-sm font-bold tracking-wide">OPEN<span className="text-[var(--app-accent-text)]">MUSIC</span></span>
                            </button>
                            <button aria-label="Abrir configurações" onClick={() => navigate("/settings")} className="grid h-11 w-11 place-items-center rounded-xl text-[var(--app-text-muted)] hover:bg-[var(--app-surface-2)]">
                                <Settings size={18} />
                            </button>
                        </div>
                    </header>

                    <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-[var(--app-border)] bg-[var(--app-bg)] px-4 py-6 lg:flex">
                        <button onClick={() => navigate("/home")} className="mb-10 flex min-h-11 items-center gap-3 px-2 text-left">
                            <img src="/favicon.svg" alt="" className="h-9 w-9 rounded-xl" />
                            <span className="text-sm font-bold tracking-wide">OPEN<span className="text-[var(--app-accent-text)]">MUSIC</span></span>
                        </button>
                        <nav aria-label="Navegação principal" className="flex flex-col gap-1">
                            {NAV_ITEMS.map(({ path, label, icon: Icon }) => {
                                const active = isNavItemActive(pathname, path)
                                return (
                                    <button key={path} onClick={() => navigate(path)} aria-current={active ? "page" : undefined}
                                        className={`relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${active ? "bg-[var(--app-surface-2)] font-semibold text-[var(--app-accent-text)]" : "text-[var(--app-text-muted)] hover:bg-[var(--app-surface-1)] hover:text-[var(--app-text)]"}`}>
                                        {active && <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-[var(--app-accent)]" />}
                                        <Icon size={18} strokeWidth={active ? 2.2 : 1.8} />{label}
                                    </button>
                                )
                            })}
                        </nav>
                        <button aria-label="Abrir configurações" onClick={() => navigate("/settings")} className="mt-auto flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm text-[var(--app-text-muted)] hover:bg-[var(--app-surface-1)] hover:text-[var(--app-text)]">
                            <Settings size={18} /> Configurações
                        </button>
                        <div className="mt-5 flex items-center gap-2 border-t border-[var(--app-border)] px-2 pt-5 text-[10px] font-semibold tracking-[.16em] text-[var(--app-text-muted)]"><Headphones size={14} className="text-[var(--app-accent-text)]" /> OPENMUSIC</div>
                    </aside>
                </>
            )}

            <main
                className={`mx-auto min-w-0 px-4 sm:px-8 lg:px-12 ${
                    isPlayer
                        ? "min-h-[100dvh] w-full overflow-x-hidden overflow-y-auto pb-8 pt-3"
                        : "pb-[calc(10rem+env(safe-area-inset-bottom))] pt-5 sm:pt-8 lg:ml-60 lg:mr-0 lg:w-[calc(100%-15rem)] lg:pb-32 lg:pt-10"
                }`}
            >
                <div className="mx-auto w-full max-w-7xl">{children}</div>
            </main>

            {!isPlayer && <MiniPlayer navigate={navigate} />}
            {!isPlayer && <AppNav />}
        </>
    )
}
