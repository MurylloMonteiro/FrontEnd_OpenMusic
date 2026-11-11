import { useEffect, useRef, useState } from "react"
import { Camera, ListMusic, Pencil, Play } from "lucide-react"
import { Input } from "@/components/ui/input"
// Ajuste os caminhos conforme a sua estrutura de pastas.
import type { Music } from "@/features/components/carousel/carousel"
import type { Playlist } from "@/pages/playlists/playlists"

/* ------------------------------ Tipos e dados ----------------------------- */

export interface UserProfile {
    name: string
    username: string
    bio: string
    avatar?: string
    followers: number
    following: number
}

interface TopArtist {
    name: string
    cover: string
}

const MAX_NAME = 40
const MAX_BIO = 160
const MAX_AVATAR_MB = 2

const DEMO_PROFILE: UserProfile = {
    name: "Maria Silva",
    username: "mariasilva",
    bio: "Forró no domingo, rock no trânsito e MPB para tudo o resto.",
    followers: 1280,
    following: 94,
}

const DEMO_ARTISTS: TopArtist[] = Array.from({ length: 6 }, (_, i) => ({
    name: `Artista ${i + 1}`,
    cover: `https://picsum.photos/seed/music-${i + 1}/300/300`,
}))

const DEMO_RECENT: Music[] = Array.from({ length: 5 }, (_, i) => ({
    id: i + 1,
    title: `Música ${i + 1}`,
    artist: `Artista ${(i % 6) + 1}`,
    cover: `https://picsum.photos/seed/music-${i + 1}/300/300`,
}))

const DEMO_PLAYLISTS: Playlist[] = Array.from({ length: 4 }, (_, p) => ({
    id: p + 1,
    name: ["Fim de tarde", "Treino pesado", "Forró de domingo", "Foco total"][p],
    owner: "Maria Silva",
    tracks: Array.from({ length: 6 + p * 3 }, (_, i) => {
        const seed = p * 20 + i + 1
        return {
            id: seed,
            title: `Música ${seed}`,
            artist: `Artista ${(seed % 6) + 1}`,
            cover: `https://picsum.photos/seed/music-${seed}/300/300`,
            duration: 150 + ((seed * 37) % 130),
        }
    }),
}))

/* -------------------------------- Utilitários ----------------------------- */

// "Maria Silva" -> "MS"
function initials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean)
    if (parts.length === 0) return "?"
    const first = parts[0][0]
    const last = parts.length > 1 ? parts[parts.length - 1][0] : ""
    return (first + last).toUpperCase()
}

const numberFormat = new Intl.NumberFormat("pt-BR")

/* -------------------------------- Componente ------------------------------ */

interface ProfilePageProps {
    profile?: UserProfile
    topArtists?: TopArtist[]
    recent?: Music[]
    playlists?: Playlist[]
    onSave?: (profile: UserProfile) => void
    onPlay?: (music: Music) => void
    onOpenPlaylist?: (playlist: Playlist) => void
}

function ProfilePage({
    profile: initialProfile = DEMO_PROFILE,
    topArtists = DEMO_ARTISTS,
    recent = DEMO_RECENT,
    playlists = DEMO_PLAYLISTS,
    onSave,
    onPlay,
    onOpenPlaylist,
}: ProfilePageProps) {
    const [profile, setProfile] = useState<UserProfile>(initialProfile)
    const [editing, setEditing] = useState<boolean>(false)
    const [draft, setDraft] = useState<UserProfile>(initialProfile)
    const [avatarError, setAvatarError] = useState<string>("")
    const fileRef = useRef<HTMLInputElement>(null)
    const objectUrl = useRef<string | null>(null)

    // Libera a URL temporária da foto ao desmontar
    useEffect(() => {
        return () => {
            if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
        }
    }, [])

    const nameValid = draft.name.trim().length > 0

    /* ------------------------------- Ações ---------------------------------- */

    function startEdit() {
        setDraft(profile)
        setAvatarError("")
        setEditing(true)
    }

    function cancelEdit() {
        // Descarta uma foto escolhida que não foi salva
        if (objectUrl.current && draft.avatar === objectUrl.current) {
            URL.revokeObjectURL(objectUrl.current)
            objectUrl.current = null
        }
        setEditing(false)
    }

    function handleSave(e: React.FormEvent) {
        e.preventDefault()
        if (!nameValid) return

        const next: UserProfile = {
            ...draft,
            name: draft.name.trim(),
            bio: draft.bio.trim(),
        }
        setProfile(next)
        setEditing(false)
        onSave?.(next)
    }

    function handleAvatar(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0]
        e.target.value = ""
        if (!file) return

        if (!file.type.startsWith("image/")) {
            setAvatarError("Escolha um arquivo de imagem.")
            return
        }
        if (file.size > MAX_AVATAR_MB * 1024 * 1024) {
            setAvatarError(`A imagem deve ter até ${MAX_AVATAR_MB} MB.`)
            return
        }

        setAvatarError("")
        if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
        const url = URL.createObjectURL(file)
        objectUrl.current = url
        setDraft((d) => ({ ...d, avatar: url }))
    }

    /* ---------------------------------- Render --------------------------------- */

    const shown = editing ? draft : profile

    return (
        <section className="mx-auto w-full max-w-5xl space-y-10 px-4 py-6 pb-24 sm:px-6">
            {/* Cabeçalho */}
            <header className="flex flex-col items-center gap-5 rounded-2xl bg-gradient-to-b from-white/10 to-transparent p-5 text-center sm:flex-row sm:items-end sm:gap-6 sm:text-left">
                <div className="relative shrink-0">
                    <div className="flex h-36 w-36 items-center justify-center overflow-hidden rounded-full bg-primary text-4xl font-bold text-primary-foreground shadow-xl sm:h-44 sm:w-44 sm:text-5xl">
                        {shown.avatar ? (
                            <img
                                src={shown.avatar}
                                alt={`Foto de ${shown.name}`}
                                draggable={false}
                                className="h-full w-full object-cover"
                            />
                        ) : (
                            <span aria-hidden>{initials(shown.name)}</span>
                        )}
                    </div>

                    {editing && (
                        <>
                            <button
                                type="button"
                                onClick={() => fileRef.current?.click()}
                                aria-label="Trocar foto de perfil"
                                className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-full bg-black/60 text-xs font-medium text-white transition-colors hover:bg-black/70"
                            >
                                <Camera className="h-6 w-6" />
                                Trocar foto
                            </button>
                            <input
                                ref={fileRef}
                                type="file"
                                accept="image/*"
                                onChange={handleAvatar}
                                className="hidden"
                            />
                        </>
                    )}
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                    {!editing ? (
                        <>
                            <p className="text-sm font-medium text-white/70">Perfil</p>
                            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">
                                {profile.name}
                            </h1>
                            <p className="text-sm text-white/70">@{profile.username}</p>
                            {profile.bio && (
                                <p className="max-w-prose text-sm text-white/80">
                                    {profile.bio}
                                </p>
                            )}
                            <p className="text-sm text-white/70">
                                <span className="font-semibold text-white">
                                    {playlists.length}
                                </span>{" "}
                                {playlists.length === 1 ? "playlist" : "playlists"}
                                {" · "}
                                <span className="font-semibold text-white">
                                    {numberFormat.format(profile.followers)}
                                </span>{" "}
                                {profile.followers === 1 ? "seguidor" : "seguidores"}
                                {" · "}
                                seguindo{" "}
                                <span className="font-semibold text-white">
                                    {numberFormat.format(profile.following)}
                                </span>
                            </p>
                            <button
                                type="button"
                                onClick={startEdit}
                                className="mt-1 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-white/20"
                            >
                                <Pencil className="h-4 w-4" />
                                Editar perfil
                            </button>
                        </>
                    ) : (
                        <form
                            onSubmit={handleSave}
                            onKeyDown={(e) => {
                                if (e.key === "Escape") cancelEdit()
                            }}
                            className="space-y-3 text-left"
                        >
                            <div className="space-y-1">
                                <label
                                    htmlFor="profile-name"
                                    className="text-xs font-medium text-white/70"
                                >
                                    Nome
                                </label>
                                <Input
                                    id="profile-name"
                                    value={draft.name}
                                    maxLength={MAX_NAME}
                                    onChange={(e) =>
                                        setDraft((d) => ({ ...d, name: e.target.value }))
                                    }
                                    aria-invalid={!nameValid}
                                    className="h-10 rounded-lg bg-muted/50 px-3 text-sm"
                                />
                                {!nameValid && (
                                    <p className="text-xs text-red-400">
                                        Informe um nome para o seu perfil.
                                    </p>
                                )}
                            </div>

                            <div className="space-y-1">
                                <label
                                    htmlFor="profile-bio"
                                    className="text-xs font-medium text-white/70"
                                >
                                    Bio
                                </label>
                                <textarea
                                    id="profile-bio"
                                    value={draft.bio}
                                    maxLength={MAX_BIO}
                                    rows={3}
                                    onChange={(e) =>
                                        setDraft((d) => ({ ...d, bio: e.target.value }))
                                    }
                                    className="w-full resize-none rounded-lg border border-input bg-muted/50 px-3 py-2 text-sm text-white outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                />
                                <p className="text-right text-xs text-white/50">
                                    {draft.bio.length}/{MAX_BIO}
                                </p>
                            </div>

                            {avatarError && (
                                <p role="alert" className="text-xs text-red-400">
                                    {avatarError}
                                </p>
                            )}

                            <div className="flex gap-2">
                                <button
                                    type="submit"
                                    disabled={!nameValid}
                                    className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity disabled:opacity-50"
                                >
                                    Salvar alterações
                                </button>
                                <button
                                    type="button"
                                    onClick={cancelEdit}
                                    className="rounded-full bg-white/10 px-4 py-2 text-sm font-medium text-white/80 transition-colors hover:bg-white/20 hover:text-white"
                                >
                                    Cancelar
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </header>

            {/* Artistas mais ouvidos */}
            {topArtists.length > 0 && (
                <div className="space-y-3">
                    <h2 className="text-xl font-semibold tracking-tight text-white">
                        Artistas mais ouvidos
                    </h2>
                    <ul className="grid grid-cols-3 gap-4 sm:grid-cols-4 md:grid-cols-6">
                        {topArtists.map((artist) => (
                            <li key={artist.name} className="space-y-2 text-center">
                                <div className="aspect-square overflow-hidden rounded-full bg-muted">
                                    <img
                                        src={artist.cover}
                                        alt=""
                                        loading="lazy"
                                        draggable={false}
                                        className="h-full w-full object-cover"
                                    />
                                </div>
                                <p className="truncate text-sm font-medium text-white">
                                    {artist.name}
                                </p>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {/* Tocadas recentemente */}
            {recent.length > 0 && (
                <div className="space-y-3">
                    <h2 className="text-xl font-semibold tracking-tight text-white">
                        Tocadas recentemente
                    </h2>
                    <ul>
                        {recent.map((music) => (
                            <li
                                key={music.id}
                                className="group flex items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-white/10 focus-within:bg-white/10"
                            >
                                <img
                                    src={music.cover}
                                    alt=""
                                    loading="lazy"
                                    draggable={false}
                                    className="h-10 w-10 shrink-0 rounded object-cover"
                                />
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-medium text-white">
                                        {music.title}
                                    </p>
                                    <p className="truncate text-xs text-white/70">
                                        {music.artist}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    aria-label={`Tocar ${music.title}`}
                                    onClick={() => onPlay?.(music)}
                                    className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground transition-opacity focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100"
                                >
                                    <Play className="h-4 w-4 fill-current" />
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {/* Playlists */}
            <div className="space-y-3">
                <h2 className="text-xl font-semibold tracking-tight text-white">
                    Playlists
                </h2>

                {playlists.length === 0 ? (
                    <div className="flex flex-col items-center gap-3 py-12 text-center text-white/60">
                        <ListMusic className="h-10 w-10" />
                        <p className="text-sm">Nenhuma playlist por aqui ainda.</p>
                    </div>
                ) : (
                    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
                        {playlists.map((playlist) => {
                            const collage = playlist.tracks.slice(0, 4)
                            const count = playlist.tracks.length

                            return (
                                <li key={playlist.id}>
                                    <button
                                        type="button"
                                        onClick={() => onOpenPlaylist?.(playlist)}
                                        className="group block w-full space-y-2 text-left"
                                    >
                                        <div className="grid aspect-square grid-cols-2 overflow-hidden rounded-lg bg-muted">
                                            {collage.length > 0 ? (
                                                collage.map((t) => (
                                                    <img
                                                        key={t.id}
                                                        src={t.cover}
                                                        alt=""
                                                        loading="lazy"
                                                        draggable={false}
                                                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                    />
                                                ))
                                            ) : (
                                                <div className="col-span-2 flex items-center justify-center text-white/40">
                                                    <ListMusic className="h-10 w-10" />
                                                </div>
                                            )}
                                        </div>
                                        <div>
                                            <p className="truncate text-sm font-medium text-white">
                                                {playlist.name}
                                            </p>
                                            <p className="truncate text-xs text-white/70">
                                                {count} {count === 1 ? "música" : "músicas"}
                                            </p>
                                        </div>
                                    </button>
                                </li>
                            )
                        })}
                    </ul>
                )}
            </div>
        </section>
    )
}

export default ProfilePage