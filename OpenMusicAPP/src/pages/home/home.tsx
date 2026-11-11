import MusicCarousel from "@/features/components/carousel/carousel"

function Home() {

    return (
        <>
            <div className="flex flex-col gap-5">
                <MusicCarousel />
                <MusicCarousel />
            </div>
        </>
    )
}


export default Home


