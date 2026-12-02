import type { ReactNode } from "react"

interface ButtonProps {
    children: ReactNode
    onClick?: () => void
    secondary?: boolean
    disabled?: boolean
    type?: "button" | "submit"
}

/** Botão padrão de largura total para formulários e ações principais. */
export function Button({ children, onClick, secondary = false, disabled = false, type = "button" }: ButtonProps) {
    return (
        <button
            type={type}
            onClick={onClick}
            disabled={disabled}
            className={`flex min-h-11 w-full items-center justify-center rounded-xl px-4 text-sm font-semibold transition active:scale-[.98] disabled:opacity-50 ${
                secondary ? "bg-white/[.07] text-white hover:bg-white/10" : "bg-orange-600 text-white hover:bg-orange-500"
            }`}
        >
            {children}
        </button>
    )
}
