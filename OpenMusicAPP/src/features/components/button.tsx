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
            className={`flex min-h-11 w-full items-center justify-center rounded-full px-4 text-sm font-semibold transition active:scale-[.98] disabled:opacity-50 ${
                secondary ? "bg-[var(--app-surface-2)] text-[var(--app-text)] hover:brightness-105" : "bg-[var(--app-accent)] text-[var(--app-accent-contrast)] shadow-[var(--app-player-shadow)] hover:bg-[var(--app-accent-hover)]"
            }`}
        >
            {children}
        </button>
    )
}
