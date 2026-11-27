import { useEffect, useState } from "react"
import MusicCarousel, { type Music } from "@/features/components/carousel/carousel"
import { searchMusic } from "@/lib/openMusicApi"

function Home() {
    const [items, setItems] = useState<Music[]>([])
    const [error, setError] = useState("")

    useEffect(() => {
        let active = true
        searchMusic("músicas mais tocadas Brasil", 20)
            .then(results => { if (active) setItems(results.map(item => ({ id: item.id, title: item.title, artist: item.artist, cover: item.cover }))) })
            .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : "Não foi possível carregar músicas.") })
        return () => { active = false }
    }, [])

    return (
        <div className="flex flex-col gap-5">
            {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
            <MusicCarousel title="Músicas populares" items={items}/>
        </div>
    )
}


export default Home


