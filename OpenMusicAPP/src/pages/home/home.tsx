import MusicCarousel from "@/features/components/carousel/carousel"

function Home() {

    return (
        <>
            <div className="flex flex-col gap-5">
                <h1>Boa noite</h1>
                <MusicCarousel />
                <MusicCarousel />
            </div>
        </>
    )
}


export default Home


