import { useEffect, useState } from "react"
import { Navigate, Route, Routes } from "react-router-dom"
import RequireAuth from "@/features/components/require-auth"
import AuthPage from "@/pages/auth/auth-page"
import AccountDetails from "@/pages/account/account-details"
import SettingsPage from "@/pages/settings/settings-page"
import HomePage from "@/pages/home/home-page"
import SearchPage from "@/pages/search/search-page"
import RadioPage from "@/pages/radio/radio-page"
import RadioPlayerPage from "@/pages/radio/radio-player-page"
import LibraryPage from "@/pages/library/library-page"
import PlaylistPage from "@/pages/playlists/playlist-page"
import PlayerPage from "@/pages/player/player-page"
import ProfilePage from "@/pages/profile/profile-page"
import ManagePage from "@/pages/manage/manage"

function App() {
    const [theme, setTheme] = useState<"dark" | "light">(() => {
        try { return localStorage.getItem("openmusic:theme") === "light" ? "light" : "dark" }
        catch { return "dark" }
    })
    useEffect(() => {
        try { localStorage.setItem("openmusic:theme", theme) }
        catch { /* Storage can be unavailable in private browser modes. */ }
        document.documentElement.dataset.theme = theme
    }, [theme])

    return <div data-theme={theme} className="min-h-[100dvh] bg-[#101010] text-zinc-100">
        <audio id="openmusic-audio" preload="metadata" className="hidden" aria-hidden="true" />
        <Routes>
            <Route path="/" element={<Navigate to="/home" replace />} />
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
            <Route path="/home" element={<HomePage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/radio" element={<RadioPage />} />
            <Route path="/radio/player" element={<RadioPlayerPage />} />
            <Route path="/player" element={<PlayerPage />} />
            <Route path="/library" element={<RequireAuth><LibraryPage /></RequireAuth>} />
            <Route path="/playlist/:id" element={<RequireAuth><PlaylistPage /></RequireAuth>} />
            <Route path="/profile" element={<RequireAuth><ProfilePage /></RequireAuth>} />
            <Route path="/account" element={<RequireAuth><AccountDetails /></RequireAuth>} />
            <Route path="/settings" element={<SettingsPage theme={theme} onThemeChange={() => setTheme(value => value === "dark" ? "light" : "dark")} />} />
            <Route path="/manage" element={<RequireAuth><ManagePage /></RequireAuth>} />
            <Route path="*" element={<Navigate to="/home" replace />} />
        </Routes>
    </div>
}

export default App
