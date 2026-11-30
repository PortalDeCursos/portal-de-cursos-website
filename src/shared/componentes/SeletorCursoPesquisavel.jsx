import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Search, X } from 'lucide-react'
import './seletor-curso-pesquisavel.css'

function normalizar(texto = '') {
  return String(texto)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
}

export default function SeletorCursoPesquisavel({
  id,
  ariaDescribedBy,
  ariaInvalid,
  value = '',
  disabled = false,
  required = false,
  placeholder = 'Selecione um curso',
  opcaoTodos,
  valorTodos = 'todos',
  cursos = [],
  dominio = 'disciplinas',
  aoAlterar,
  aoSair,
}) {
  const [aberto, mudarAberto] = useState(false)
  const [busca, mudarBusca] = useState('')
  const [indiceAtivo, mudarIndiceAtivo] = useState(0)
  const containerRef = useRef(null)
  const triggerRef = useRef(null)
  const inputBuscaRef = useRef(null)

  const opcoes = useMemo(() => {
    return cursos
      .map((itemCurso) => {
        const valor = String(
          ['disciplinas', 'projetos'].includes(dominio)
            ? itemCurso.id
            : itemCurso.identificador || itemCurso.id,
        )
        const sigla = itemCurso.sigla || itemCurso.acronimo || ''
        const nome = itemCurso.nome || sigla || `Curso ${valor}`
        const campus = itemCurso.campus || itemCurso.campusNome || ''
        const turno = itemCurso.turno || ''
        return {
          valor,
          sigla: sigla || nome,
          nome,
          campus,
          turno,
          textoBusca: normalizar(`${sigla} ${nome} ${campus} ${turno}`),
        }
      })
      .sort((a, b) => {
        const cmpNome = a.nome.localeCompare(b.nome, 'pt-BR')
        if (cmpNome !== 0) return cmpNome
        return a.campus.localeCompare(b.campus, 'pt-BR')
      })
  }, [cursos, dominio])

  const filtradas = useMemo(() => {
    const termo = normalizar(busca.trim())
    if (!termo) return opcoes
    return opcoes.filter((item) => item.textoBusca.includes(termo))
  }, [opcoes, busca])

  const atual = useMemo(
    () => opcoes.find((item) => item.valor === String(value)) || null,
    [opcoes, value],
  )

  useEffect(() => {
    if (!aberto) return undefined
    const frame = requestAnimationFrame(() => inputBuscaRef.current?.focus())

    function aoClicarFora(evento) {
      if (containerRef.current && !containerRef.current.contains(evento.target)) {
        mudarAberto(false)
        aoSair?.()
      }
    }

    function aoPressionarTecla(evento) {
      if (evento.key === 'Escape') {
        mudarAberto(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('mousedown', aoClicarFora)
    document.addEventListener('keydown', aoPressionarTecla)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('mousedown', aoClicarFora)
      document.removeEventListener('keydown', aoPressionarTecla)
    }
  }, [aberto, aoSair])

  function selecionar(novoValor) {
    aoAlterar(novoValor)
    mudarAberto(false)
    mudarBusca('')
    mudarIndiceAtivo(0)
    triggerRef.current?.focus()
  }

  function aoTeclarNaBusca(evento) {
    if (!filtradas.length) return
    if (evento.key === 'ArrowDown') {
      evento.preventDefault()
      mudarIndiceAtivo((atualIdx) => (atualIdx + 1) % filtradas.length)
    } else if (evento.key === 'ArrowUp') {
      evento.preventDefault()
      mudarIndiceAtivo((atualIdx) => (atualIdx - 1 + filtradas.length) % filtradas.length)
    } else if (evento.key === 'Enter') {
      evento.preventDefault()
      const alvo = filtradas[Math.min(indiceAtivo, filtradas.length - 1)]
      if (alvo) selecionar(alvo.valor)
    }
  }

  return (
    <div className="seletor-curso-pesq" ref={containerRef}>
      {required && (
        <input
          className="seletor-curso-pesq__validacao"
          tabIndex={-1}
          aria-hidden="true"
          required
          value={value}
          onChange={() => {}}
          onInvalid={(evento) => {
            evento.preventDefault()
            if (!disabled) mudarAberto(true)
          }}
        />
      )}

      <button
        id={id}
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        aria-haspopup="listbox"
        aria-expanded={aberto}
        className={`seletor-curso-pesq__trigger ${aberto ? 'seletor-curso-pesq__trigger--aberto' : ''}`}
        onClick={() => !disabled && mudarAberto((estado) => !estado)}
      >
        <span className="seletor-curso-pesq__trigger-texto">
          {atual ? (
            <>
              <span className="seletor-curso-pesq__sigla">{atual.sigla}</span>
              <strong>{atual.nome}</strong>
              {atual.campus && <small>— {atual.campus}</small>}
            </>
          ) : opcaoTodos && String(value) === String(valorTodos) ? (
            <span>{opcaoTodos}</span>
          ) : (
            <span className="seletor-curso-pesq__placeholder">{placeholder}</span>
          )}
        </span>
        <span className="seletor-curso-pesq__trigger-meta">
          <ChevronDown size={16} aria-hidden="true" />
        </span>
      </button>

      {aberto && !disabled && (
        <div
          className="seletor-curso-pesq__popover"
          role="dialog"
          aria-label="Pesquisar curso"
        >
          <div className="seletor-curso-pesq__busca">
            <Search size={15} aria-hidden="true" />
            <input
              ref={inputBuscaRef}
              type="search"
              placeholder="Buscar por nome, sigla ou campus…"
              value={busca}
              onChange={(e) => {
                mudarBusca(e.target.value)
                mudarIndiceAtivo(0)
              }}
              onKeyDown={aoTeclarNaBusca}
              aria-label="Filtrar cursos"
            />
            {busca && (
              <button
                type="button"
                className="seletor-curso-pesq__limpar"
                onClick={() => mudarBusca('')}
                aria-label="Limpar busca"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="seletor-curso-pesq__lista" role="listbox" aria-label="Cursos disponíveis">
            {opcaoTodos && !busca.trim() && (
              <button
                type="button"
                role="option"
                aria-selected={String(value) === String(valorTodos)}
                className="seletor-curso-pesq__opcao"
                onClick={() => selecionar(valorTodos)}
              >
                <span className="seletor-curso-pesq__opcao-info">
                  <strong>{opcaoTodos}</strong>
                </span>
                {String(value) === String(valorTodos) && (
                  <span className="seletor-curso-pesq__check">
                    <Check size={15} aria-hidden="true" />
                  </span>
                )}
              </button>
            )}

            {filtradas.map((item, idx) => {
              const selecionado = item.valor === String(value)
              const ativo = idx === Math.min(indiceAtivo, filtradas.length - 1)
              return (
                <button
                  key={item.valor}
                  type="button"
                  role="option"
                  aria-selected={selecionado}
                  className={`seletor-curso-pesq__opcao ${ativo ? 'seletor-curso-pesq__opcao--ativa' : ''}`}
                  onMouseEnter={() => mudarIndiceAtivo(idx)}
                  onClick={() => selecionar(item.valor)}
                >
                  <span className="seletor-curso-pesq__opcao-info">
                    <span className="seletor-curso-pesq__opcao-linha">
                      <span className="seletor-curso-pesq__sigla">{item.sigla}</span>
                      <strong>{item.nome}</strong>
                    </span>
                    {(item.campus || item.turno) && (
                      <small>{[item.campus, item.turno].filter(Boolean).join(' · ')}</small>
                    )}
                  </span>
                  {selecionado && (
                    <span className="seletor-curso-pesq__check">
                      <Check size={15} aria-hidden="true" />
                    </span>
                  )}
                </button>
              )
            })}

            {filtradas.length === 0 && (
              <p className="seletor-curso-pesq__vazio">
                Nenhum curso encontrado para “{busca}”.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
