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
        <section className="space-y-3">
            <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">{title}</h2>
                {action && (
                    <button type="button" onClick={onAction} className="text-[10px] text-zinc-500">
                        {action}
                    </button>
                )}
            </div>
            {children}
        </section>
    )
}
