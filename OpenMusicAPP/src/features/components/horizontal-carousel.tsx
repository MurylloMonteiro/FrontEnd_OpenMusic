import { useRef, type ReactNode } from "react"
import { ArrowLeft, ChevronRight } from "lucide-react"

interface HorizontalCarouselProps {
    children: ReactNode
    label: string
}

/** Carrossel horizontal com rolagem suave por botões laterais e suporte a scroll do mouse. */
export function HorizontalCarousel({ children, label }: HorizontalCarouselProps) {
    const scrollRef = useRef<HTMLDivElement>(null)

    function scrollByDirection(direction: -1 | 1) {
        const container = scrollRef.current
        if (!container) return
        container.scrollBy({
            left: direction * container.clientWidth * 0.8,
            behavior: "smooth",
        })
    }

    return (
        <div className="group/carousel relative">
            <button
                type="button"
                aria-label={`Voltar ${label}`}
                onClick={() => scrollByDirection(-1)}
                className="absolute -left-5 top-1/3 z-10 hidden h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#242424] text-white shadow-xl transition hover:bg-orange-600 lg:flex"
            >
                <ArrowLeft size={17} />
            </button>

            <div
                ref={scrollRef}
                aria-label={label}
                onWheel={event => {
                    if (event.deltaY) {
                        event.currentTarget.scrollLeft += event.deltaY
                    }
                }}
                className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-5 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:-mx-8 sm:px-8 md:mx-0 md:px-0 lg:cursor-grab lg:active:cursor-grabbing"
            >
                {children}
            </div>

            <button
                type="button"
                aria-label={`Avançar ${label}`}
                onClick={() => scrollByDirection(1)}
                className="absolute -right-5 top-1/3 z-10 hidden h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#242424] text-white shadow-xl transition hover:bg-orange-600 lg:flex"
            >
                <ChevronRight size={17} />
            </button>
        </div>
    )
}
