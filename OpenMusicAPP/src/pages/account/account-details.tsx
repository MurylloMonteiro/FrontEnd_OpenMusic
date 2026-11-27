import { useEffect, useState } from "react"
import type { FormEvent } from "react"
import { useNavigate } from "react-router-dom"
import { ArrowLeft, LogOut } from "lucide-react"
import { clearSession, getCurrentUser, updateCurrentUser, type AuthUser } from "@/lib/auth"
import { AuthFrame } from "@/features/components/auth-frame"
import { Button } from "@/features/components/button"
import { AppNav } from "@/features/components/app-nav"

export function AccountDetails() {
    const navigate = useNavigate()
    const [user, setUser] = useState<AuthUser | null>(null)
    const [name, setName] = useState("")
    const [password, setPassword] = useState("")
    const [message, setMessage] = useState("")
    const [error, setError] = useState("")
    useEffect(() => { getCurrentUser().then(value => { setUser(value); setName(value.name) }).catch(cause => setError(cause instanceof Error ? cause.message : "Não foi possível carregar a conta.")) }, [])
    async function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault(); setError(""); setMessage("")
        try { await updateCurrentUser(name.trim(), password); setPassword(""); setMessage("Dados atualizados.") }
        catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível atualizar sua conta.") }
    }
    return <><AuthFrame withFooter><button onClick={() => navigate(-1)} className="mb-5 inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[.04] px-3 text-sm font-medium text-zinc-300 transition hover:bg-white/10"><ArrowLeft size={16}/> Voltar</button><h1 className="text-2xl font-bold">Perfil</h1><div className="my-6 flex items-center gap-3"><div className="flex h-12 w-12 items-center justify-center rounded-full bg-orange-600 font-bold text-white">{user?.name.slice(0, 2).toUpperCase() || "OM"}</div><div><p className="text-sm font-medium">{user?.name ?? "Carregando…"}</p><p className="text-xs text-zinc-500">{user?.email ?? ""}</p></div></div><form onSubmit={event => void save(event)} className="space-y-3"><label className="block space-y-2 text-xs text-zinc-400"><span>Nome completo</span><input required value={name} onChange={event => setName(event.target.value)} className="h-11 w-full rounded-xl border border-white/[.06] bg-[#202022] px-4 text-sm text-white outline-none focus:border-orange-600"/></label><label className="block space-y-2 text-xs text-zinc-400"><span>Nova senha (opcional)</span><input type="password" minLength={8} autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} className="h-11 w-full rounded-xl border border-white/[.06] bg-[#202022] px-4 text-sm text-white outline-none focus:border-orange-600"/></label>{error && <p role="alert" className="text-xs text-red-300">{error}</p>}{message && <p role="status" className="text-xs text-emerald-400">{message}</p>}<Button type="submit">Salvar alterações</Button></form><button onClick={() => { clearSession(); navigate("/home", { replace: true }) }} className="mt-6 flex items-center gap-2 py-2 text-xs text-orange-500"><LogOut size={14}/> Sair da conta</button></AuthFrame><AppNav/></>
}

export default AccountDetails
