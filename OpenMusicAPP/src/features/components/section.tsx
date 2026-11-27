import type { ReactNode } from "react"

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: string }) {
    return <section className="space-y-3"><div className="flex items-center justify-between"><h2 className="text-sm font-semibold">{title}</h2>{action && <button className="text-[10px] text-zinc-500">{action}</button>}</div>{children}</section>
}
