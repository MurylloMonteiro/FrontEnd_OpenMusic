import type { ReactNode } from "react"

export function Button({ children, onClick, secondary = false, type = "button" }: { children: ReactNode; onClick?: () => void; secondary?: boolean; type?: "button" | "submit" }) {
    return <button type={type} onClick={onClick} className={`flex min-h-11 w-full items-center justify-center rounded-xl px-4 text-sm font-semibold transition active:scale-[.98] ${secondary ? "bg-white/[.07] text-white hover:bg-white/10" : "bg-orange-600 text-white hover:bg-orange-500"}`}>{children}</button>
}
