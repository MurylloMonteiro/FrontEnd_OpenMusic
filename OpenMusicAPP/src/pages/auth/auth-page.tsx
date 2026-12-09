import { useState, type FormEvent } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { login, register, requestPasswordRecovery, resetPassword } from "@/lib/auth"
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
    const [recoveryStep, setRecoveryStep] = useState<"request" | "code" | "password" | null>(null)
    const [recoveryCode, setRecoveryCode] = useState("")
    const [newPassword, setNewPassword] = useState("")
    const [confirmPassword, setConfirmPassword] = useState("")
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState("")
    const [notice, setNotice] = useState("")

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        if (busy) return
        setBusy(true)
        setError("")
        setNotice("")

        try {
            if (recoveryStep === "request") {
                await requestPasswordRecovery(email.trim())
                setRecoveryStep("code")
                setNotice("Se o e-mail estiver cadastrado, você receberá um código de recuperação.")
            } else if (recoveryStep === "code") {
                setRecoveryStep("password")
                setNotice("")
            } else if (recoveryStep === "password") {
                if (newPassword !== confirmPassword) {
                    throw new Error("As senhas não são iguais.")
                }
                await resetPassword(email.trim(), recoveryCode.trim(), newPassword)
                setRecoveryStep(null)
                setPassword("")
                setRecoveryCode("")
                setNewPassword("")
                setConfirmPassword("")
                setNotice("Senha atualizada. Entre com sua nova senha.")
            } else if (isRegister) {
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
            <h1 className="text-2xl font-bold">
                {recoveryStep ? (recoveryStep === "request" ? "Recuperar senha" : recoveryStep === "code" ? "Código de recuperação" : "Criar nova senha") : isRegister ? "Crie sua conta" : "Bem-vindo de volta"}
            </h1>
            <p className="mt-2 text-sm text-zinc-500">
                {recoveryStep
                    ? recoveryStep === "request" ? "Informe seu e-mail para receber um código de recuperação." : recoveryStep === "code" ? "Digite o código enviado ao seu e-mail." : "Escolha uma senha e repita para confirmar."
                    : isRegister ? "Salve suas playlists e descubra novas músicas." : "Entre para continuar ouvindo."}
            </p>

            {state?.registered && !isRegister && (
                <p role="status" className="mt-4 rounded-xl bg-emerald-950/40 p-3 text-xs text-emerald-300">
                    Conta criada. Entre com seu e-mail e senha para obter seu token de acesso.
                </p>
            )}

            {notice && <p role="status" className="mt-4 rounded-xl bg-emerald-950/40 p-3 text-xs text-emerald-300">{notice}</p>}

            <form onSubmit={event => void submit(event)} className="mt-6 space-y-4">
                {!recoveryStep && isRegister && (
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
                        readOnly={recoveryStep === "code" || recoveryStep === "password"}
                        onChange={event => setEmail(event.target.value)}
                        className="h-11 w-full rounded-xl border border-white/[.06] bg-[#202022] px-4 text-sm text-white outline-none focus:border-orange-600"
                    />
                </label>

                {!recoveryStep && <label className="block space-y-2 text-xs text-zinc-400">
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
                </label>}

                {recoveryStep === "code" && (
                    <label className="block space-y-2 text-xs text-zinc-400">
                        <span>Código de recuperação</span>
                        <input required inputMode="numeric" autoComplete="one-time-code" value={recoveryCode} onChange={event => setRecoveryCode(event.target.value)} className="h-11 w-full rounded-xl border border-white/[.06] bg-[#202022] px-4 text-sm text-white outline-none focus:border-orange-600" />
                    </label>
                )}

                {recoveryStep === "password" && (
                    <>
                        <label className="block space-y-2 text-xs text-zinc-400">
                            <span>Nova senha</span>
                            <input required type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={event => setNewPassword(event.target.value)} className="h-11 w-full rounded-xl border border-white/[.06] bg-[#202022] px-4 text-sm text-white outline-none focus:border-orange-600" />
                            <span className="block text-[10px] text-zinc-500">Use pelo menos 8 caracteres.</span>
                        </label>
                        <label className="block space-y-2 text-xs text-zinc-400">
                            <span>Confirme a nova senha</span>
                            <input required type="password" autoComplete="new-password" minLength={8} value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} className="h-11 w-full rounded-xl border border-white/[.06] bg-[#202022] px-4 text-sm text-white outline-none focus:border-orange-600" />
                        </label>
                    </>
                )}

                {error && (
                    <p role="alert" className="rounded-xl bg-red-950/50 p-3 text-xs text-red-300">
                        {error}
                    </p>
                )}

                <Button type="submit" disabled={busy}>
                    {busy ? "Aguarde…" : recoveryStep === "request" ? "Enviar código" : recoveryStep === "code" ? "Continuar" : recoveryStep === "password" ? "Salvar nova senha" : isRegister ? "Criar conta" : "Entrar"}
                </Button>
            </form>

            {!recoveryStep && !isRegister && (
                <p className="mt-4 text-center text-xs">
                    <button type="button" onClick={() => { setError(""); setNotice(""); setRecoveryStep("request") }} className="font-semibold text-orange-500">
                        Esqueci minha senha
                    </button>
                </p>
            )}

            {recoveryStep && (
                <p className="mt-5 text-center text-xs text-zinc-500">
                    <button type="button" onClick={() => { setError(""); setNotice(""); setRecoveryStep(null) }} className="font-semibold text-orange-500">
                        Voltar para entrar
                    </button>
                </p>
            )}

            {!recoveryStep && <p className="mt-5 text-center text-xs text-zinc-500">
                {isRegister ? "Já tem uma conta?" : "Ainda não tem uma conta?"}{" "}
                <button
                    type="button"
                    onClick={() => navigate(isRegister ? "/login" : "/register")}
                    className="font-semibold text-orange-500"
                >
                    {isRegister ? "Entrar" : "Criar conta"}
                </button>
            </p>}
        </AuthFrame>
    )
}

export default AuthPage
