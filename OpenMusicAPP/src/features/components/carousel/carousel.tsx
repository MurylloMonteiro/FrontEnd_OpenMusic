import { Play } from "lucide-react"
import {
    Carousel,
    CarouselContent,
    CarouselItem,
} from "@/components/ui/carousel"

export interface Music {
    id: number
    title: string
    artist: string
    cover: string
}

const musics: Music[] = Array.from({ length: 18 }, (_, i) => ({
    id: i + 1,
    title: `Música ${i + 1}`,
    artist: `Artista ${i + 1}`,
    cover: `https://picsum.photos/seed/music-${i + 1}/300/300`,
}))

interface MusicCarouselProps {
    title?: string
    items?: Music[]
    onPlay?: (music: Music) => void
}

function MusicCarousel({
    title = "Músicas em alta",
    items = musics,
    onPlay,
}: MusicCarouselProps) {
    return (
        <section className="w-full space-y-3 mt-2">
            <h2 className="text-xl text-white ml-2 font-semibold tracking-tight">{title}</h2>

            <Carousel
                opts={{ align: "start", dragFree: true }}
                className="w-full cursor-grab active:cursor-grabbing"
            >
                <CarouselContent className="-ml-3">
                    {items.map((music) => (
                        <CarouselItem
                            key={music.id}
                            className=" m-2 basis-1/2 pl-3 sm:basis-1/3 md:basis-1/4 lg:basis-1/6 xl:basis-1/7 2xl:basis-1/8"
                        >
                            <div className="group cursor-pointer space-y-2">
                                <div className="relative aspect-square overflow-hidden rounded-lg bg-muted">
                                    <img
                                        src={music.cover}
                                        alt={`Capa de ${music.title}`}
                                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                        loading="lazy"
                                        draggable={false}
                                    />

                                    <button
                                        type="button"
                                        aria-label={`Tocar ${music.title}`}
                                        onClick={() => onPlay?.(music)}
                                        className="absolute bottom-2 right-2 flex h-10 w-10 translate-y-2 items-center justify-center rounded-full bg-primary text-primary-foreground opacity-0 shadow-lg transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100"
                                    >
                                        <Play className="h-5 w-5 fill-current" />
                                    </button>
                                </div>

                                <div>
                                    <p className="truncate text-white text-sm font-medium">
                                        {music.title}
                                    </p>
                                    <p className="truncate text-xs text-white/70">
                                        {music.artist}
                                    </p>
                                </div>
                            </div>
                        </CarouselItem>
                    ))}
                </CarouselContent>
            </Carousel>
        </section>
    )
}

export default MusicCarousel