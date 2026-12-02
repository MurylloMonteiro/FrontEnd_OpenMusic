import { useLocation, useNavigate } from "react-router-dom"
import { isNavItemActive, NAV_ITEMS } from "@/features/components/navigation"

/** Barra de navegação fixa na base da tela para dispositivos móveis e tablets. */
export function AppNav() {
    const navigate = useNavigate()
    const { pathname } = useLocation()

    return (
        <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[.07] bg-[#101010]/90 pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_32px_rgba(0,0,0,.24)] backdrop-blur-xl lg:hidden">
            <div className="mx-auto flex h-16 max-w-4xl items-center justify-around px-4">
                {NAV_ITEMS.map(({ path, label, icon: Icon }) => {
                    const active = isNavItemActive(pathname, path)
                    return (
                        <button
                            key={path}
                            onClick={() => navigate(path)}
                            aria-current={active ? "page" : undefined}
                            className={`flex min-w-14 flex-col items-center gap-1.5 rounded-xl px-3 py-2 text-[10px] transition-colors ${
                                active ? "text-orange-400" : "text-zinc-500 hover:text-zinc-200"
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
