import { useMemo, useState } from "react"
import { ArrowLeft, Pencil, Plus, Trash2 } from "lucide-react"
import { useNavigate } from "react-router-dom"

type EntityKind = "users" | "musics" | "playlists" | "links"
type Entity = Record<string, string | number | boolean>

const fields: Record<EntityKind, { key: string; label: string; type?: string }[]> = {
    users: [{ key: "name", label: "Nome" }, { key: "email", label: "E-mail", type: "email" }, { key: "isEnable", label: "Ativo", type: "checkbox" }],
    musics: [{ key: "name", label: "Nome" }, { key: "idMusic", label: "ID externo" }, { key: "genere", label: "Gênero" }, { key: "thumbnail", label: "URL da capa" }, { key: "posTime", label: "Duração (s)", type: "number" }],
    playlists: [{ key: "name", label: "Nome" }, { key: "isPrivate", label: "Privada", type: "checkbox" }, { key: "genere", label: "Gênero" }, { key: "thumbnail", label: "URL da capa" }, { key: "nameUserCreate", label: "Criada por" }],
    links: [{ key: "FK_playlist", label: "ID da playlist", type: "number" }, { key: "FK_music", label: "ID da música", type: "number" }],
}
const labels: Record<EntityKind, string> = { users: "Usuários", musics: "Músicas", playlists: "Playlists", links: "Músicas nas playlists" }
const keyFor = (kind: EntityKind) => `openmusic:crud:${kind}`
function read(kind: EntityKind): Entity[] {
    try { const parsed: unknown = JSON.parse(localStorage.getItem(keyFor(kind)) ?? "[]"); return Array.isArray(parsed) ? parsed as Entity[] : [] } catch { return [] }
}

export default function ManagePage() {
    const navigate = useNavigate()
    const [kind, setKind] = useState<EntityKind>("playlists")
    const [items, setItems] = useState<Entity[]>(() => read("playlists"))
    const [editing, setEditing] = useState<Entity | null>(null)
    const [draft, setDraft] = useState<Record<string, string | number | boolean>>({})
    const [error, setError] = useState("")
    const columns = fields[kind]
    const visible = useMemo(() => items, [items])

    function selectKind(next: EntityKind) { setKind(next); setItems(read(next)); setEditing(null); setDraft({}); setError("") }
    function persist(next: Entity[]) { setItems(next); localStorage.setItem(keyFor(kind), JSON.stringify(next)) }
    function begin(item?: Entity) {
        setEditing(item ?? null)
        setDraft(item ? { ...item } : Object.fromEntries(columns.map(field => [field.key, field.type === "checkbox" ? false : ""])))
        setError("")
    }
    function save(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const id = editing?.id ?? Date.now()
        const nextEntity = { ...draft, id }
        if (kind === "links") {
            const playlistExists = read("playlists").some(row => Number(row.id) === Number(draft.FK_playlist))
            const musicExists = read("musics").some(row => Number(row.id) === Number(draft.FK_music))
            if (!playlistExists || !musicExists) { setError("Informe IDs existentes de playlist e música."); return }
        }
        persist(editing ? items.map(item => item.id === editing.id ? nextEntity : item) : [nextEntity, ...items])
        setEditing(null)
    }
    function remove(id: string | number | boolean | undefined) {
        if (!window.confirm("Excluir este registro?")) return
        persist(items.filter(item => item.id !== id))
    }

    return <main className="mx-auto min-h-[100dvh] max-w-5xl px-5 py-8 text-zinc-100 sm:px-8">
        <div className="mb-8 flex items-center gap-3"><button onClick={() => navigate(-1)} aria-label="Voltar" className="rounded-full p-2 text-zinc-400 hover:bg-white/10"><ArrowLeft size={18}/></button><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-orange-400">OpenMusic</p><h1 className="text-2xl font-bold">Gerenciar dados</h1></div></div>
        <p className="mb-5 max-w-2xl text-sm text-zinc-400">CRUD local para usuários, músicas, playlists e vínculos. Os registros ficam neste navegador e não são enviados ao backend.</p>
        <div className="mb-6 flex flex-wrap gap-2">{(Object.keys(labels) as EntityKind[]).map(tab => <button key={tab} onClick={() => selectKind(tab)} className={`rounded-full px-4 py-2 text-xs ${kind === tab ? "bg-orange-600 text-white" : "bg-[#202022] text-zinc-400"}`}>{labels[tab]}</button>)}</div>
        <div className="mb-4 flex items-center justify-between"><h2 className="font-semibold">{labels[kind]} <span className="text-xs font-normal text-zinc-500">({items.length})</span></h2><button onClick={() => begin()} className="flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-orange-500"><Plus size={15}/> Novo registro</button></div>
        {editing !== null || Object.keys(draft).length > 0 ? <form onSubmit={save} className="mb-6 grid gap-4 rounded-2xl border border-white/10 bg-[#181818] p-4 sm:grid-cols-2">
            <h3 className="sm:col-span-2 text-sm font-semibold">{editing ? "Editar registro" : "Criar registro"}</h3>
            {columns.map(field => <label key={field.key} className="space-y-2 text-xs text-zinc-400"><span>{field.label}</span>{field.type === "checkbox" ? <input type="checkbox" checked={Boolean(draft[field.key])} onChange={event => setDraft(prev => ({ ...prev, [field.key]: event.target.checked }))} className="ml-3 accent-orange-500"/> : <input required={field.key !== "thumbnail"} type={field.type ?? "text"} value={String(draft[field.key] ?? "")} onChange={event => setDraft(prev => ({ ...prev, [field.key]: field.type === "number" ? Number(event.target.value) : event.target.value }))} className="h-10 w-full rounded-xl border border-white/10 bg-[#222] px-3 text-sm text-white outline-none focus:border-orange-500"/>}</label>)}
            {error && <p role="alert" className="text-xs text-red-300 sm:col-span-2">{error}</p>}<div className="flex gap-2 sm:col-span-2"><button className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-semibold">Salvar</button><button type="button" onClick={() => { setDraft({}); setEditing(null) }} className="rounded-xl bg-white/10 px-4 py-2 text-xs">Cancelar</button></div>
        </form> : null}
        <div className="space-y-2">{visible.map(item => <article key={String(item.id)} className="flex items-center gap-3 rounded-xl border border-white/[.06] bg-[#191919] p-3"><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{String(item.name ?? (item.FK_playlist !== undefined ? `Playlist ${item.FK_playlist} · Música ${item.FK_music}` : `Registro ${item.id}`))}</p><p className="mt-1 truncate text-[10px] text-zinc-500">ID {String(item.id)} · {columns.map(field => `${field.label}: ${String(item[field.key] ?? "—")}`).join(" · ")}</p></div><button onClick={() => begin(item)} aria-label="Editar" className="rounded-lg p-2 text-zinc-400 hover:bg-white/10"><Pencil size={15}/></button><button onClick={() => remove(item.id)} aria-label="Excluir" className="rounded-lg p-2 text-red-300 hover:bg-red-950/50"><Trash2 size={15}/></button></article>)}{items.length === 0 && <p className="rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-zinc-500">Nenhum registro cadastrado nesta seção.</p>}</div>
    </main>
}
