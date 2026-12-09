import { useLocation, useNavigate } from "react-router-dom"
import { isNavItemActive, NAV_ITEMS } from "@/features/components/navigation"

/** Barra de navegação fixa na base da tela para dispositivos móveis e tablets. */
export function AppNav() {
    const navigate = useNavigate()
    const { pathname } = useLocation()

    return (
        <nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--app-border)] bg-[var(--app-bg)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
            <div className="mx-auto flex h-[4.25rem] max-w-4xl items-center justify-around px-2">
                {NAV_ITEMS.map(({ path, label, icon: Icon }) => {
                    const active = isNavItemActive(pathname, path)
                    return (
                        <button
                            key={path}
                            onClick={() => navigate(path)}
                            aria-current={active ? "page" : undefined}
                            className={`flex min-h-11 min-w-[3.5rem] flex-col items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-[11px] transition-colors ${
                                active ? "bg-[var(--app-surface-2)] text-[var(--app-accent-text)]" : "text-[var(--app-text-muted)] hover:text-[var(--app-text)]"
                            }`}
                        >
                            <Icon size={19} strokeWidth={active ? 2.4 : 1.8} />
                            {label}
                        </button>
                    )
                })}
            </div>
        </nav>
    )
}
