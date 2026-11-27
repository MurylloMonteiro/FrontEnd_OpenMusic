import { useNavigate } from "react-router-dom"
import { ArrowLeft } from "lucide-react"
import { AuthFrame } from "@/features/components/auth-frame"

export function SettingsPage({ theme, onThemeChange }: { theme: "dark" | "light"; onThemeChange: () => void }) {
    const navigate = useNavigate()
    return <AuthFrame><div className="mb-6 flex items-center gap-3"><button onClick={() => navigate(-1)} aria-label="Voltar" className="rounded-full p-2 text-zinc-400 hover:bg-white/10"><ArrowLeft size={18}/></button><h1 className="text-xl font-bold">Configurações</h1></div><p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-orange-500">Preferências do aplicativo</p><button onClick={onThemeChange} aria-pressed={theme === "dark"} className="flex min-h-11 w-full items-center justify-between rounded-xl bg-[#202022] px-4 text-xs text-zinc-300"><span>Tema</span><span className="text-zinc-500">{theme === "dark" ? "Escuro" : "Claro"} · Toque para alterar</span></button><p className="mt-5 text-xs leading-relaxed text-zinc-500">Personalize a aparência do OpenMusic. As opções de conta ficam no Perfil.</p></AuthFrame>
}

export default SettingsPage
