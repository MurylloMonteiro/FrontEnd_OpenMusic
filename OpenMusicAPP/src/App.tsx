import { Routes, Route } from "react-router-dom"
import Footer from "./features/components/footer/footer"
import Home from "./pages/home/home"
import Search from "./pages/search/search"

function App() {
    return (
        <>
            <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/search" element={<Search />} />
            </Routes>

            <Footer />
        </>
    )
}

export default App