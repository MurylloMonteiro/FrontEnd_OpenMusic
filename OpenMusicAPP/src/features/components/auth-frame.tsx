import type { ReactNode } from "react"
import { Headphones } from "lucide-react"

interface AuthFrameProps {
    children: ReactNode
    withFooter?: boolean
}

/** Moldura centralizada usada nas páginas de autenticação, conta e configurações. */
export function AuthFrame({ children, withFooter = false }: AuthFrameProps) {
    return (
        <main className={`flex min-h-[100dvh] items-center justify-center px-4 ${withFooter ? "pb-28 pt-8" : "py-8 sm:py-12"}`}>
            <div className="w-full max-w-sm rounded-3xl border border-white/[.06] bg-[#141414] p-6 shadow-[var(--app-shadow)] sm:p-8">
                <div className="mb-8 flex items-center gap-2 text-[11px] font-bold tracking-[.18em] text-orange-500">
                    <Headphones size={15} /> OPENMUSIC
                </div>
                {children}
            </div>
        </main>
    )
}
