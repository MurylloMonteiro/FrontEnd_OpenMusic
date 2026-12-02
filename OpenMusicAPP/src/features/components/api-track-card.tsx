import { ListMusic, Play } from "lucide-react"
import type { MusicResult } from "@/lib/openMusicApi"

interface ApiTrackCardProps {
    track: MusicResult
    onPlay: (track: MusicResult) => void
    compact?: boolean
}

/** Card clicável de faixa musical, disponível no formato de grade/carrossel ou linha compacta. */
export function ApiTrackCard({ track, onPlay, compact = false }: ApiTrackCardProps) {
    const buttonClasses = compact
        ? "flex min-h-[4.5rem] w-full items-center gap-3 rounded-2xl border border-white/[.04] bg-white/[.035] p-2.5 transition hover:bg-white/[.07]"
        : "w-36 shrink-0 snap-start sm:w-40 lg:w-48 xl:w-52"

    const coverClasses = compact
        ? "h-12 w-12 shrink-0 rounded-xl object-cover"
        : "mb-2 aspect-square w-full rounded-2xl object-cover shadow-lg shadow-black/30 transition group-hover:-translate-y-0.5"

    const placeholderClasses = compact ? "h-12 w-12 shrink-0" : "mb-2 aspect-square w-full"

    return (
        <button onClick={() => onPlay(track)} className={`group text-left ${buttonClasses}`}>
            {track.cover ? (
                <img src={track.cover} alt={`Capa de ${track.title}`} loading="lazy" className={coverClasses} />
            ) : (
                <span className={`flex items-center justify-center rounded-xl bg-white/[.04] text-zinc-600 ${placeholderClasses}`}>
                    <ListMusic className={compact ? "h-5 w-5" : "h-10 w-10"} />
                </span>
            )}

            <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-medium text-zinc-100">{track.title}</span>
                {track.artist && <span className="mt-1 block truncate text-[10px] text-zinc-500">{track.artist}</span>}
            </span>

            {compact && <Play size={16} className="shrink-0 text-orange-400" />}
        </button>
    )
}
