import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Play, Radio, Search } from "lucide-react"
import { getBrazilRadioStations, getTopRadioStations, searchRadioStations, type RadioStation } from "@/lib/openMusicApi"
import { startRadioPlayback } from "@/features/music/playback"
import { HorizontalCarousel } from "@/features/components/horizontal-carousel"
import { MusicLayout } from "@/features/components/music-layout"
import { Section } from "@/features/components/section"

/** Página de exploração e busca de estações de rádio ao vivo (populares e brasileiras). */
export function RadioPage() {
    const navigate = useNavigate()
    const [query, setQuery] = useState("")
    const [stations, setStations] = useState<RadioStation[]>([])
    const [brazilStations, setBrazilStations] = useState<RadioStation[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [openingUuid, setOpeningUuid] = useState<string | null>(null)
    const [playMessage, setPlayMessage] = useState("")

    useEffect(() => {
        let active = true
        getBrazilRadioStations(30)
            .then(items => {
                if (active) setBrazilStations(items)
            })
            .catch(() => {
                if (active) setBrazilStations([])
            })

        return () => {
            active = false
        }
    }, [])

    useEffect(() => {
        let active = true
        // Debounce maior (2s) ao digitar para evitar excesso de requisições ao serviço de rádios.
        const delayMs = query.trim() ? 2000 : 0

        const timer = window.setTimeout(async () => {
            setLoading(true)
            setError("")
            try {
                const found = query.trim() ? await searchRadioStations(query) : await getTopRadioStations(40)
                if (active) setStations(found)
            } catch (cause) {
                if (active) setError(cause instanceof Error ? cause.message : "Não foi possível carregar as rádios.")
            } finally {
                if (active) setLoading(false)
            }
        }, delayMs)

        return () => {
            active = false
            window.clearTimeout(timer)
        }
    }, [query])

    async function openStation(station: RadioStation) {
        if (!station.stationuuid || openingUuid) return
        setOpeningUuid(station.stationuuid)
        await startRadioPlayback(station, navigate, setPlayMessage)
        setOpeningUuid(null)
    }

    return (
        <MusicLayout>
            <div className="mb-6">
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-[.18em] text-orange-400">Ao vivo</p>
                <h1 className="text-2xl font-bold tracking-tight">Rádio</h1>
                <p className="mt-1 text-xs text-zinc-500">Explore estações do mundo todo.</p>
            </div>

            <label className="flex h-11 items-center gap-3 rounded-xl bg-[#202022] px-3 text-zinc-500">
                <Search size={15} />
                <input
                    value={query}
                    onChange={event => setQuery(event.target.value)}
                    placeholder="Buscar por nome da rádio..."
                    className="w-full bg-transparent text-xs text-white outline-none placeholder:text-zinc-600"
                />
                <Radio size={16} />
            </label>

            {playMessage && (
                <p role="alert" className="mt-4 rounded-xl bg-orange-950/30 p-3 text-xs text-orange-300">
                    {playMessage}
                </p>
            )}

            {error && (
                <p role="alert" className="mt-4 rounded-xl bg-red-950/50 p-3 text-xs text-red-300">
                    {error}
                </p>
            )}

            {brazilStations.length > 0 && (
                <div className="mt-7">
                    <Section title="Rádios do Brasil">
                        <HorizontalCarousel label="Rádios do Brasil">
                            {brazilStations.map(station => (
                                <button
                                    key={station.stationuuid}
                                    type="button"
                                    onClick={() => void openStation(station)}
                                    disabled={Boolean(openingUuid)}
                                    className="w-36 shrink-0 snap-start rounded-2xl border border-white/[.05] bg-white/[.035] p-3 text-left transition hover:bg-white/[.07] disabled:opacity-50 sm:w-40"
                                >
                                    <span className="mb-3 flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-orange-950/40 text-orange-300">
                                        {station.favicon ? (
                                            <img
                                                src={station.favicon}
                                                alt=""
                                                className="h-full w-full object-cover"
                                                onError={event => {
                                                    event.currentTarget.onerror = null
                                                    event.currentTarget.src = "/favicon.svg"
                                                }}
                                            />
                                        ) : (
                                            <Radio size={32} />
                                        )}
                                    </span>
                                    <span className="block truncate text-xs font-semibold">
                                        {station.name || "Rádio sem nome"}
                                    </span>
                                    <span className="mt-1 block truncate text-[10px] text-zinc-500">
                                        {station.tags || station.country || "Brasil"}
                                    </span>
                                </button>
                            ))}
                        </HorizontalCarousel>
                    </Section>
                </div>
            )}

            <section className="mt-6">
                <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-sm font-semibold">{query.trim() ? "Resultados" : "Estações populares"}</h2>
                    <span className="text-[10px] text-zinc-500">{stations.length} estações</span>
                </div>

                {loading ? (
                    <p className="py-10 text-center text-xs text-zinc-500">Carregando estações…</p>
                ) : !stations.length && !error ? (
                    <p className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-xs text-zinc-500">
                        Nenhuma estação encontrada.
                    </p>
                ) : (
                    <div className="space-y-2">
                        {stations.map(station => (
                            <article
                                key={station.stationuuid}
                                className="flex min-w-0 items-center gap-3 rounded-2xl border border-white/[.05] bg-white/[.035] p-3"
                            >
                                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-orange-950/40 text-orange-300">
                                    {station.favicon ? (
                                        <img
                                            src={station.favicon}
                                            alt=""
                                            loading="lazy"
                                            className="h-full w-full object-cover"
                                            onError={event => {
                                                event.currentTarget.onerror = null
                                                event.currentTarget.src = "/favicon.svg"
                                            }}
                                        />
                                    ) : (
                                        <Radio size={21} />
                                    )}
                                </div>

                                <div className="min-w-0 flex-1">
                                    <h3 className="truncate text-xs font-semibold text-zinc-100">
                                        {station.name || "Rádio sem nome"}
                                    </h3>
                                    <p className="mt-1 truncate text-[10px] text-zinc-500">
                                        {[station.country, station.language].filter(Boolean).join(" · ") || "Localização não informada"}
                                    </p>
                                    {station.tags && <p className="mt-1 truncate text-[9px] text-zinc-600">{station.tags}</p>}
                                </div>

                                <button
                                    type="button"
                                    onClick={() => void openStation(station)}
                                    disabled={Boolean(openingUuid)}
                                    aria-label={`Tocar ${station.name}`}
                                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-600 text-white transition hover:bg-orange-500 disabled:opacity-50"
                                >
                                    {openingUuid === station.stationuuid ? (
                                        <span className="text-[9px]">…</span>
                                    ) : (
                                        <Play size={17} fill="currentColor" className="translate-x-px" />
                                    )}
                                </button>
                            </article>
                        ))}
                    </div>
                )}
            </section>
        </MusicLayout>
    )
}

export default RadioPage
