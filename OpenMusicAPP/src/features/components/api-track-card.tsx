import { useState } from "react"
import { ListMusic, MoreHorizontal, Play } from "lucide-react"
import type { MusicResult } from "@/lib/openMusicApi"
import { enqueueTrack } from "@/features/music/playback"

interface ApiTrackCardProps {
    track: MusicResult
    onPlay: (track: MusicResult) => void
    compact?: boolean
}

/** Faixa clicável em cartão de capa ou linha compacta, com ação rápida de fila. */
export function ApiTrackCard({ track, onPlay, compact = false }: ApiTrackCardProps) {
    const [menuOpen, setMenuOpen] = useState(false)

    return (
        <div className={`group relative ${compact ? "flex min-h-16 w-full items-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-1)] p-2.5 transition hover:bg-[var(--app-surface-2)]" : "w-40 shrink-0 snap-start rounded-xl p-2 transition hover:-translate-y-0.5 hover:bg-[var(--app-surface-1)] sm:w-44 lg:w-48"}`}>
            <button type="button" onClick={() => onPlay(track)} aria-label={`Tocar ${track.title}${track.artist ? `, ${track.artist}` : ""}`}
                className={`min-w-0 text-left focus-visible:outline ${compact ? "flex min-h-11 flex-1 items-center gap-3" : "block w-full"}`}>
                <span className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-[var(--app-surface-2)] ${compact ? "h-12 w-12 rounded-lg" : "mb-3 aspect-square w-full rounded-lg"}`}>
                    {track.cover ? <img src={track.cover} alt="" loading="lazy" width={220} height={220} className="h-full w-full object-cover" /> : <ListMusic className={compact ? "h-5 w-5 text-[var(--app-text-muted)]" : "h-10 w-10 text-[var(--app-text-muted)]"} />}
                    {!compact && <span className="absolute bottom-2 right-2 grid h-11 w-11 translate-y-1 place-items-center rounded-full bg-[var(--app-accent)] text-[var(--app-accent-contrast)] opacity-0 shadow-[var(--app-player-shadow)] transition duration-200 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100"><Play size={18} fill="currentColor" className="translate-x-px" /></span>}
                </span>
                <span className="block min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-[var(--app-text)]">{track.title}</span>
                    {track.artist && <span className="mt-1 block truncate text-xs text-[var(--app-text-muted)]">{track.artist}</span>}
                </span>
            </button>

            <button type="button" aria-label={`Mais opções para ${track.title}`} aria-expanded={menuOpen} onClick={() => setMenuOpen(value => !value)}
                className={`z-10 grid h-11 w-11 shrink-0 place-items-center rounded-full text-[var(--app-text-muted)] transition hover:bg-[var(--app-surface-2)] hover:text-[var(--app-text)] ${compact ? "ml-1" : "absolute right-2 top-2 bg-[var(--app-surface-1)]/90 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"}`}>
                <MoreHorizontal size={19} />
            </button>

            {menuOpen && <div className="absolute right-2 top-14 z-30 w-48 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-1)] p-1.5 shadow-[var(--app-shadow)]">
                <button type="button" onClick={() => { enqueueTrack(track); setMenuOpen(false) }} className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-xs font-medium text-[var(--app-text)] hover:bg-[var(--app-surface-2)]"><ListMusic size={16} className="text-[var(--app-accent-text)]" />Adicionar à fila</button>
            </div>}
        </div>
    )
}
