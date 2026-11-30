const CHAVE_SESSAO = 'portal_sessao'

let sessaoAtual = null

function lerDoArmazenamento() {
  try {
    const bruto = window.localStorage.getItem(CHAVE_SESSAO)
    if (!bruto) return null
    const parsed = JSON.parse(bruto)
    if (!parsed || typeof parsed !== 'object' || !parsed.token) return null
    if (parsed.expiraEm && Date.now() >= parsed.expiraEm) {
      window.localStorage.removeItem(CHAVE_SESSAO)
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export function pegarSessao() {
  if (sessaoAtual) {
    if (sessaoAtual.expiraEm && Date.now() >= sessaoAtual.expiraEm) {
      limparSessao()
      return null
    }
    return sessaoAtual
  }
  sessaoAtual = lerDoArmazenamento()
  return sessaoAtual
}

export function definirSessao(novaSessao) {
  sessaoAtual = novaSessao || null
  try {
    if (sessaoAtual) {
      window.localStorage.setItem(CHAVE_SESSAO, JSON.stringify(sessaoAtual))
    } else {
      window.localStorage.removeItem(CHAVE_SESSAO)
    }
  } catch {
    // Mantém somente em memória se o navegador bloquear localStorage.
  }
  return sessaoAtual
}

export function limparSessao() {
  sessaoAtual = null
  try {
    window.localStorage.removeItem(CHAVE_SESSAO)
  } catch {
    // Ignora falha de armazenamento.
  }
}
