import type { ReactNode } from "react"

interface SectionProps {
    title: string
    children: ReactNode
    action?: string
    onAction?: () => void
}

/** Seção reutilizável com título e ação opcional no cabeçalho. */
export function Section({ title, children, action, onAction }: SectionProps) {
    return (
        <section className="space-y-4">
            <div className="flex min-h-11 min-w-0 items-center justify-between gap-2 sm:gap-3">
                <h2 className="min-w-0 flex-1 truncate text-base font-semibold tracking-tight">{title}</h2>
                {action && (
                    <button type="button" onClick={onAction} className="flex min-h-11 shrink-0 items-center rounded-lg px-2 text-xs font-medium text-[var(--app-text-muted)] transition hover:text-[var(--app-accent-text)]">
                        {action}
                    </button>
                )}
            </div>
            {children}
        </section>
    )
}
