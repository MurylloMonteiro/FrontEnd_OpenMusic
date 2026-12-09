import { Check, Moon, Sun } from "lucide-react"
import { MusicLayout } from "@/features/components/music-layout"

interface SettingsPageProps {
    theme: "dark" | "light"
    onThemeChange: (theme: "dark" | "light") => void
}

/** Preferências de aparência do aplicativo. */
export function SettingsPage({ theme, onThemeChange }: SettingsPageProps) {
    return (
        <MusicLayout>
            <div className="mx-auto max-w-3xl">
                <header className="mb-8">
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-[.22em] text-[var(--app-accent-text)]">Preferências</p>
                    <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Aparência</h1>
                    <p className="mt-2 text-sm text-[var(--app-text-muted)]">Escolha como o OpenMusic aparece no seu dispositivo.</p>
                </header>

                <section aria-labelledby="theme-title" className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-1)] p-5 sm:p-6">
                    <div className="mb-5">
                        <h2 id="theme-title" className="text-sm font-semibold">Tema do aplicativo</h2>
                        <p className="mt-1 text-xs text-[var(--app-text-muted)]">Sua escolha fica salva neste dispositivo.</p>
                    </div>
                    <div role="radiogroup" aria-label="Tema do aplicativo" className="grid gap-3 sm:grid-cols-2">
                        {([
                            { value: "dark", label: "Escuro", detail: "Preto e laranja", Icon: Moon },
                            { value: "light", label: "Claro", detail: "Tons quentes e suaves", Icon: Sun },
                        ] as const).map(({ value, label, detail, Icon }) => {
                            const active = theme === value
                            return (
                                <button key={value} type="button" role="radio" aria-checked={active} onClick={() => onThemeChange(value)}
                                    className={`flex min-h-20 items-center gap-4 rounded-xl border p-4 text-left transition ${active ? "border-[var(--app-accent)] bg-[var(--app-accent)]/5" : "border-[var(--app-border)] bg-[var(--app-bg)] hover:bg-[var(--app-surface-2)]"}`}>
                                    <span className={`grid h-11 w-11 place-items-center rounded-xl ${active ? "bg-[var(--app-accent)] text-[var(--app-accent-contrast)]" : "bg-[var(--app-surface-2)] text-[var(--app-text-muted)]"}`}><Icon size={19} /></span>
                                    <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{label}</span><span className="mt-1 block text-xs text-[var(--app-text-muted)]">{detail}</span></span>
                                    {active && <Check size={17} className="text-[var(--app-accent-text)]" />}
                                </button>
                            )
                        })}
                    </div>
                </section>
            </div>
        </MusicLayout>
    )
}

export default SettingsPage
