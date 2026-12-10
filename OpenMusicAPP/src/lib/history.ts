const ACTIVE_HISTORY_USER_KEY = "openmusic:history-user"

/** Define a conta à qual os históricos locais pertencem. */
export function setHistoryUser(email: string): void {
    const normalizedEmail = email.trim().toLocaleLowerCase()
    if (!normalizedEmail) return

    localStorage.setItem(ACTIVE_HISTORY_USER_KEY, normalizedEmail)
    window.dispatchEvent(new Event("openmusic:recent-tracks-change"))
    window.dispatchEvent(new Event("openmusic:recent-radios-change"))
    window.dispatchEvent(new Event("openmusic:recent-searches-change"))
}

/** Desvincula os históricos da sessão encerrada, sem apagar os dados da conta. */
export function clearHistoryUser(): void {
    localStorage.removeItem(ACTIVE_HISTORY_USER_KEY)
    window.dispatchEvent(new Event("openmusic:recent-tracks-change"))
    window.dispatchEvent(new Event("openmusic:recent-radios-change"))
    window.dispatchEvent(new Event("openmusic:recent-searches-change"))
}

/** Lê o identificador de armazenamento da conta ativa, ou null quando não há login. */
function getHistoryPrefix(): string | null {
    const email = localStorage.getItem(ACTIVE_HISTORY_USER_KEY)
    return email ? `openmusic:history:${encodeURIComponent(email)}:` : "openmusic:history:guest:"
}

/** Lê um item de histórico isolado por conta. */
export function getHistoryItem(key: string): string | null {
    const prefix = getHistoryPrefix()
    return prefix ? localStorage.getItem(`${prefix}${key}`) : null
}

/** Salva um item de histórico para a conta ativa. */
export function setHistoryItem(key: string, value: string): void {
    const prefix = getHistoryPrefix()
    if (prefix) localStorage.setItem(`${prefix}${key}`, value)
}
