import { ErroApi } from './cliente.js'

export async function enviarNotificacaoProjeto() {
  throw new ErroApi('O envio de notifica��es ainda n�o possui uma integra��o configurada.', {
    status: 501,
  })
}
