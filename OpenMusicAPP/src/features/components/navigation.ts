import { Download, Home, Library, Radio, Search, UserRound } from "lucide-react"

/** Itens compartilhados entre a barra inferior móvel e o cabeçalho desktop. */
export const NAV_ITEMS = [
    { path: "/home", label: "Home", icon: Home },
    { path: "/search", label: "Buscar", icon: Search },
    { path: "/radio", label: "Rádio", icon: Radio },
    { path: "/download", label: "Baixar", icon: Download },
    { path: "/library", label: "Biblioteca", icon: Library },
    { path: "/account", label: "Perfil", icon: UserRound },
] as const

/** Determina se o item de navegação deve ser destacado como ativo para a rota atual. */
export function isNavItemActive(pathname: string, itemPath: string): boolean {
    if (pathname === itemPath) return true
    if (itemPath === "/radio" && pathname.startsWith("/radio/")) return true
    if (itemPath === "/library" && pathname.startsWith("/playlist")) return true
    return false
}
