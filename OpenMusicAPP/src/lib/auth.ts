const API_URL = (import.meta.env.VITE_OPENMUSIC_API_URL ?? "https://api.openmusic.online").replace(/\/$/, "")
const TOKEN_KEY = "openmusic:auth-token"

/** Dados básicos do usuário autenticado retornados pela API OpenMusic. */
export interface AuthUser {
    id: number
    name: string
    email: string
    isEnable?: boolean
}

/**
 * Lê o token JWT salvo em `localStorage`.
 * Caso exista um token legado em `sessionStorage`, migra automaticamente para `localStorage`.
 */
function readStoredToken(): string | null {
    const savedToken = localStorage.getItem(TOKEN_KEY)
    if (savedToken) return savedToken

    // Preserve sessions created before tokens were made persistent.
    const temporaryToken = sessionStorage.getItem(TOKEN_KEY)
    if (!temporaryToken) return null

    localStorage.setItem(TOKEN_KEY, temporaryToken)
    sessionStorage.removeItem(TOKEN_KEY)
    return temporaryToken
}

/** Executa uma requisição de autenticação/conta contra a API OpenMusic. */
async function request(path: string, init: RequestInit = {}, authenticated = false): Promise<unknown> {
    const headers = new Headers(init.headers)
    if (init.body) {
        headers.set("Content-Type", "application/json")
    }

    if (authenticated) {
        const accessToken = readStoredToken()
        if (!accessToken) {
            throw new Error("Sua sessão terminou. Entre novamente.")
        }
        headers.set("Authorization", `Bearer ${accessToken}`)
    }

    let response: Response
    try {
        response = await fetch(`${API_URL}${path}`, { ...init, headers })
    } catch {
        throw new Error("Não foi possível conectar ao serviço. Tente novamente.")
    }

    if (!response.ok) {
        if (path === "/auth" && (response.status === 401 || response.status === 403)) {
            throw new Error("E-mail ou senha incorretos.")
        }
        if (response.status === 401) {
            throw new Error("Sua sessão expirou. Entre novamente.")
        }
        if (response.status === 403) {
            throw new Error("Você não tem permissão para esta ação.")
        }
        throw new Error("Não foi possível concluir a solicitação. Confira os dados e tente novamente.")
    }

    return response.json().catch(() => null)
}

/** Autentica o usuário com e-mail e senha e persiste o JWT retornado. */
export async function login(email: string, password: string): Promise<void> {
    const result = await request("/auth", {
        method: "POST",
        body: JSON.stringify({ email, password }),
    })

    const jwt = result && typeof result === "object" ? (result as Record<string, unknown>).JWT : null
    if (typeof jwt !== "string" || jwt.length < 10) {
        throw new Error("A API não retornou um token de sessão válido.")
    }

    localStorage.setItem(TOKEN_KEY, jwt)
}

/** Cria uma nova conta de usuário na API OpenMusic. */
export async function register(name: string, email: string, password: string): Promise<void> {
    await request("/user", {
        method: "POST",
        body: JSON.stringify({ name, email, password }),
    })
}

/** Consulta os dados do usuário atualmente autenticado. */
export async function getCurrentUser(): Promise<AuthUser> {
    const value = await request("/user", {}, true)
    if (!value || typeof value !== "object" || !("id" in value) || !("email" in value)) {
        throw new Error("Não foi possível validar a sessão.")
    }

    const user = value as Record<string, unknown>
    return {
        id: Number(user.id),
        name: String(user.name ?? ""),
        email: String(user.email),
        isEnable: typeof user.isEnable === "boolean" ? user.isEnable : undefined,
    }
}

/** Atualiza o nome e (opcionalmente) a senha da conta autenticada. */
export async function updateCurrentUser(name: string, password: string): Promise<void> {
    await request(
        "/user",
        {
            method: "PUT",
            body: JSON.stringify({ name, password }),
        },
        true,
    )
}

/** Remove o token de sessão armazenado no navegador. */
export function clearSession(): void {
    localStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem(TOKEN_KEY)
}

/** Indica se há um token de sessão salvo no navegador. */
export function hasSession(): boolean {
    return Boolean(readStoredToken())
}

/** Retorna o token JWT atual, ou `null` se o usuário não estiver autenticado. */
export function getAccessToken(): string | null {
    return readStoredToken()
}
