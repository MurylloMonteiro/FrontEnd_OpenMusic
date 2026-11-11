import { useLocation, useNavigate } from "react-router-dom"
import { Home, Search, Library, User } from "lucide-react"
import type { LucideIcon } from "lucide-react"

interface NavItem {
    id: string
    label: string
    icon: LucideIcon
    path: string
}

const items: NavItem[] = [
    { id: "home", label: "Home", icon: Home, path: "/" },
    { id: "search", label: "Buscar", icon: Search, path: "/search" },
    { id: "library", label: "Biblioteca", icon: Library, path: "/playlist" },
    { id: "profile", label: "Perfil", icon: User, path: "/profile" },
]

function Footer() {
    const navigate = useNavigate()
    const { pathname } = useLocation()

    return (
        <footer className="fixed bottom-0 left-0 z-50 w-full border-t border-white/10 bg-neutral-950">
            <nav className="mx-auto flex h-16 max-w-3xl items-center justify-around px-4">
                {items.map(({ id, label, icon: Icon, path }) => {
                    const isActive = pathname === path || (path === "/playlist" && pathname.startsWith("/playlist/"))

                    return (
                        <button
                            key={id}
                            type="button"
                            onClick={() => navigate(path)}
                            aria-current={isActive ? "page" : undefined}
                            className={`flex flex-1 flex-col items-center gap-1 text-xs font-medium transition-colors ${
                                isActive ? "text-orange-500" : "text-white hover:text-orange-300"
                            }`}
                        >
                            <Icon className="h-5 w-5" />
                            <span>{label}</span>
                        </button>
                    )
                })}
            </nav>
        </footer>
    )
}

export default Footer
