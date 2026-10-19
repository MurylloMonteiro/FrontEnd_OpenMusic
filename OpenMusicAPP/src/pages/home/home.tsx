import MusicCarousel from "@/features/components/carousel/carousel"
import Hearder from "@/features/components/header/header"

function Home() {

    return (
        <>
            <div>
                <Hearder />
            </div>

            <div className="flex flex-col gap-5">
                <MusicCarousel />
                <MusicCarousel />
            </div>
        </>
    )
}


export default Home


