import { useState, type FormEvent } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { login, register } from "@/lib/auth"
import { AuthFrame } from "@/features/components/auth-frame"
import { Button } from "@/features/components/button"

interface AuthLocationState {
    email?: string
    registered?: boolean
    returnTo?: string
}

/** Tela compartilhada para login (`/login`) e criação de conta (`/register`). */
export function AuthPage({ mode }: { mode: "login" | "register" }) {
    const navigate = useNavigate()
    const location = useLocation()
    const state = location.state as AuthLocationState | null
    const isRegister = mode === "register"

    const [name, setName] = useState("")
    const [email, setEmail] = useState(state?.email ?? "")
    const [password, setPassword] = useState("")
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState("")

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        if (busy) return
        setBusy(true)
        setError("")

        try {
            if (isRegister) {
                await register(name.trim(), email.trim(), password)
                navigate("/login", { replace: true, state: { email: email.trim(), registered: true } })
            } else {
                await login(email.trim(), password)
                navigate(state?.returnTo || "/home", { replace: true })
            }
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Não foi possível autenticar.")
        } finally {
            setBusy(false)
        }
    }

    return (
        <AuthFrame>
            <h1 className="text-2xl font-bold">{isRegister ? "Crie sua conta" : "Bem-vindo de volta"}</h1>
            <p className="mt-2 text-sm text-zinc-500">
                {isRegister ? "Salve suas playlists e descubra novas músicas." : "Entre para continuar ouvindo."}
            </p>

            {state?.registered && !isRegister && (
                <p role="status" className="mt-4 rounded-xl bg-emerald-950/40 p-3 text-xs text-emerald-300">
                    Conta criada. Entre com seu e-mail e senha para obter seu token de acesso.
                </p>
            )}

            <form onSubmit={event => void submit(event)} className="mt-6 space-y-4">
                {isRegister && (
                    <label className="block space-y-2 text-xs text-zinc-400">
                        <span>Nome</span>
                        <input
                            required
                            autoComplete="name"
                            value={name}
                            onChange={event => setName(event.target.value)}
                            minLength={2}
                            maxLength={100}
                            className="h-11 w-full rounded-xl border border-white/[.06] bg-[#202022] px-4 text-sm text-white outline-none focus:border-orange-600"
                        />
                    </label>
                )}

                <label className="block space-y-2 text-xs text-zinc-400">
                    <span>E-mail</span>
                    <input
                        required
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={event => setEmail(event.target.value)}
                        className="h-11 w-full rounded-xl border border-white/[.06] bg-[#202022] px-4 text-sm text-white outline-none focus:border-orange-600"
                    />
                </label>

                <label className="block space-y-2 text-xs text-zinc-400">
                    <span>Senha</span>
                    <input
                        required
                        type="password"
                        autoComplete={isRegister ? "new-password" : "current-password"}
                        value={password}
                        onChange={event => setPassword(event.target.value)}
                        minLength={8}
                        className="h-11 w-full rounded-xl border border-white/[.06] bg-[#202022] px-4 text-sm text-white outline-none focus:border-orange-600"
                    />
                    <span className="block text-[10px] text-zinc-500">Use pelo menos 8 caracteres.</span>
                </label>

                {error && (
                    <p role="alert" className="rounded-xl bg-red-950/50 p-3 text-xs text-red-300">
                        {error}
                    </p>
                )}

                <Button type="submit" disabled={busy}>
                    {busy ? "Aguarde…" : isRegister ? "Criar conta" : "Entrar"}
                </Button>
            </form>

            <p className="mt-5 text-center text-xs text-zinc-500">
                {isRegister ? "Já tem uma conta?" : "Ainda não tem uma conta?"}{" "}
                <button
                    type="button"
                    onClick={() => navigate(isRegister ? "/login" : "/register")}
                    className="font-semibold text-orange-500"
                >
                    {isRegister ? "Entrar" : "Criar conta"}
                </button>
            </p>
        </AuthFrame>
    )
}

export default AuthPage
