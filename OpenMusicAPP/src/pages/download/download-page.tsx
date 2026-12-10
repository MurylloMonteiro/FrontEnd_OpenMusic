import { Download, ShieldAlert, Smartphone } from "lucide-react"
import { MusicLayout } from "@/features/components/music-layout"

/** Página para baixar a versão Android do OpenMusic. */
export default function DownloadPage() {
    return (
        <MusicLayout>
            <div className="mx-auto max-w-3xl">
                <header className="mb-8">
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-[.22em] text-[var(--app-accent-text)]">OpenMusic para Android</p>
                    <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Leve sua música com você</h1>
                    <p className="mt-2 text-sm text-[var(--app-text-muted)]">Baixe o aplicativo para instalar no seu dispositivo Android.</p>
                </header>

                <section className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-1)] p-5 sm:p-7">
                    <div className="flex items-start gap-4">
                        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[var(--app-accent)]/10 text-[var(--app-accent-text)]"><Smartphone size={22} /></span>
                        <div className="min-w-0 flex-1">
                            <h2 className="text-lg font-semibold">OpenMusic para Android</h2>
                            <p className="mt-1 text-sm text-[var(--app-text-muted)]">APK de teste · Instalação manual</p>
                            <a href="/downloads/openmusic.apk" download className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--app-accent)] px-5 text-sm font-semibold text-[var(--app-accent-contrast)] transition hover:opacity-90">
                                <Download size={17} /> Baixar APK
                            </a>
                        </div>
                    </div>
                    <div className="mt-6 flex gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-bg)] p-4 text-xs leading-relaxed text-[var(--app-text-muted)]">
                        <ShieldAlert size={17} className="mt-0.5 shrink-0 text-[var(--app-accent-text)]" />
                        <p>Esta é uma versão de depuração para teste.</p>
                    </div>
                </section>
            </div>
        </MusicLayout>
    )
}
