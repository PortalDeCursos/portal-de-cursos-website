import { Fragment, useCallback, useEffect, useState } from 'react'
import { Search } from 'lucide-react'
import {
  atualizarCurso,
  cadastrarCurso,
  excluirCurso,
  listarAreasConhecimento,
  listarCampus,
  listarCursos,
} from '@/api/cursos.js'
import {
  atualizarDisciplina,
  cadastrarDisciplina,
  excluirDisciplina,
  listarDisciplinasPorCurso,
} from '@/api/disciplinas.js'
import { listarAlunos } from '@/api/alunos.js'
import {
  atualizarProjeto,
  cadastrarProjeto,
  excluirProjeto,
  listarProjetos,
} from '@/api/projetos.js'
import { listarProfessores } from '../servicos/gerenciarProfessores.js'
import ConfirmacaoGestao from './ConfirmacaoGestao.jsx'
import EditorConteudo from './conteudos/EditorConteudo.jsx'
import FiltroDisciplinas from './conteudos/FiltroDisciplinas.jsx'
import { configuracoes } from './conteudos/configuracoes.js'
import '../estilos/gestao.css'
import '../estilos/geral.css'

export default function GestaoConteudos({
  dominio,
  itens = [],
  cursoId,
  restritoAoCurso = false,
  curso,
  cursos = [],
  disciplinas = [],
  somenteEdicao = false,
  token,
}) {
  const configuracao = configuracoes[dominio]
  const [busca, mudarBusca] = useState('')
  const [cursoFiltro, mudarCursoFiltro] = useState('todos')
  const [tipoFiltro, mudarTipoFiltro] = useState('todos')
  const [editor, mudarEditor] = useState(null)
  const [novaDisciplinaCurso, mudarNovaDisciplinaCurso] = useState(null)
  const [exclusao, mudarExclusao] = useState(null)
  const [mensagem, mudarMensagem] = useState('')
  const [professores, mudarProfessores] = useState([])
  const [alunos, mudarAlunos] = useState([])
  const [registrosApi, mudarRegistrosApi] = useState([])
  const [cursosApi, mudarCursosApi] = useState([])
  const [disciplinasApi, mudarDisciplinasApi] = useState([])
  const [campus, mudarCampus] = useState([])
  const [areas, mudarAreas] = useState([])
  const [carregando, mudarCarregando] = useState(
    ['cursos', 'disciplinas', 'projetos'].includes(dominio),
  )
  const [salvando, mudarSalvando] = useState(false)
  const persistido = ['cursos', 'disciplinas', 'projetos'].includes(dominio)
  const carregarPersistidos = useCallback(
    async (sinal) => {
      mudarCarregando(true)
      if (restritoAoCurso && !cursoId) {
        mudarRegistrosApi([])
        mudarCursosApi([])
        mudarDisciplinasApi([])
        mudarMensagem(
          'Não foi possível identificar seu curso. Entre novamente para carregar seu vínculo.',
        )
        mudarCarregando(false)
        return
      }
      try {
        if (dominio === 'cursos') {
          const [lista, listaCampus, listaAreas] = await Promise.all([
            listarCursos(sinal),
            listarCampus(sinal, token),
            listarAreasConhecimento(sinal, token),
          ])
          mudarRegistrosApi(lista)
          mudarCursosApi(lista)
          mudarCampus(listaCampus)
          mudarAreas(listaAreas)
        } else if (dominio === 'disciplinas') {
          const listaCursos = (await listarCursos(sinal, token)).filter(
            (item) => !cursoId || String(item.id) === String(cursoId),
          )
          const listas = await Promise.all(
            listaCursos.map((item) => listarDisciplinasPorCurso(item.id, token, sinal)),
          )
          const listaDisciplinas = listas.flat().map((item) => {
            const relacionado = listaCursos.find(
              (cursoItem) => String(cursoItem.id) === String(item.cursoId),
            )
            return {
              ...item,
              curso: relacionado?.sigla || relacionado?.nome,
              cursoNome: relacionado?.nome,
            }
          })
          mudarCursosApi(listaCursos)
          mudarDisciplinasApi(listaDisciplinas)
          mudarRegistrosApi(listaDisciplinas)
        } else if (dominio === 'projetos') {
          const [listaProjetos, listaCursos, listaProfs] = await Promise.all([
            listarProjetos(token, sinal),
            listarCursos(sinal, token)
              .then((lista) =>
                lista.filter((item) => !cursoId || String(item.id) === String(cursoId)),
              )
              .catch(() => []),
            listarProfessores(token, sinal).catch(() => []),
          ])
          const listasDisciplinas = await Promise.all(
            listaCursos.map((item) =>
              listarDisciplinasPorCurso(item.id, token, sinal).catch(() => []),
            ),
          )
          const mapaCursos = new Map(listaCursos.map((c) => [String(c.id), c]))
          const mapaProfessores = new Map(
            (Array.isArray(listaProfs) ? listaProfs : []).map((prof) => [
              String(prof.id),
              prof.nome || prof.usuario?.nome || '',
            ]),
          )
          const ROTULOS_TIPO_GESTAO = {
            TCC: 'TCC',
            PROJETO_INTEGRADOR: 'Projeto Integrador',
            PROJETO_PESQUISA: 'Pesquisa',
            PROJETO_EXTENSAO: 'Extensão',
            OUTROS: 'Outros',
          }
          const ROTULOS_STATUS_GESTAO = {
            EM_ANALISE: { rotulo: 'Aguardando orientador', classe: 'aguardando-orientador' },
            APROVADO: { rotulo: 'Aprovado pelo orientador', classe: 'aprovado-pelo-orientador' },
            ANALISE_PUBLICACAO: {
              rotulo: 'Aguardando coordenação',
              classe: 'aguardando-coordenação',
            },
            PUBLICADO: { rotulo: 'Aprovado e publicado', classe: 'aprovado' },
            RECUSADO: { rotulo: 'Recusado pelo orientador', classe: 'recusado-pelo-orientador' },
            RECUSADO_PUBLICACAO: { rotulo: 'Publicação recusada', classe: 'publicação-recusada' },
            REVISAO: { rotulo: 'Precisa de revisão', classe: 'em-análise' },
          }
          const formatarDataCurta = (iso) => {
            if (!iso) return ''
            const data = new Date(String(iso).includes('T') ? iso : `${iso}T12:00:00`)
            return Number.isNaN(data.getTime()) ? String(iso) : data.toLocaleDateString('pt-BR')
          }
          const mapeados = (Array.isArray(listaProjetos) ? listaProjetos : []).map((p) => {
            const infoCurso = mapaCursos.get(String(p.cursoId))
            const tipoBruto = p.tipoProjeto || p.tipo || ''
            const statusBruto = p.statusProjeto || p.status || ''
            const infoStatus = ROTULOS_STATUS_GESTAO[statusBruto]
            const listaProfsProjeto = Array.isArray(p.professores) ? p.professores : []
            const orientadorObj =
              listaProfsProjeto.find((prof) => prof.papel === 'ORIENTADOR') || listaProfsProjeto[0]
            const orientadorNome = orientadorObj
              ? mapaProfessores.get(String(orientadorObj.professorId ?? orientadorObj.id)) ||
                orientadorObj.nome ||
                ''
              : ''
            const autoresNomes = (Array.isArray(p.autores) ? p.autores : [])
              .map((a) => a?.nome || a?.email)
              .filter(Boolean)
              .join(', ')
            const inicioFmt = formatarDataCurta(p.dataInicio)
            const fimFmt = formatarDataCurta(p.dataFim)
            const periodo =
              inicioFmt && fimFmt ? `${inicioFmt} – ${fimFmt}` : inicioFmt || fimFmt || ''
            return {
              ...p,
              identificador: String(p.id),
              cursoId: String(p.cursoId ?? ''),
              disciplinaIds: Array.isArray(p.disciplinaIds)
                ? p.disciplinaIds.map(String)
                : Array.isArray(p.disciplinas)
                  ? p.disciplinas.map((d) => String(d.id ?? d))
                  : [],
              professorIds: listaProfsProjeto
                .map((prof) => String(prof.professorId ?? prof.id ?? ''))
                .filter(Boolean),
              alunoIds: [],
              curso:
                infoCurso?.sigla ||
                infoCurso?.acronimo ||
                infoCurso?.nome ||
                (p.cursoId ? `Curso ${p.cursoId}` : ''),
              cursoCampus: infoCurso?.campus || infoCurso?.campusNome || '',
              orientadorNome,
              autoresNomes,
              periodo,
              totalDocumentos: Array.isArray(p.documentos) ? p.documentos.length : 0,
              tipo: ROTULOS_TIPO_GESTAO[tipoBruto] || tipoBruto,
              status: statusBruto,
              statusRotulo: infoStatus?.rotulo || statusBruto,
              statusClasse: infoStatus?.classe || statusBruto.toLowerCase().replace(/\s+/g, '-'),
            }
          })
          mudarCursosApi(listaCursos)
          mudarDisciplinasApi(listasDisciplinas.flat())
          mudarRegistrosApi(mapeados)
        }
      } catch (falha) {
        if (!sinal?.aborted)
          mudarMensagem(falha.message || 'Não foi possível carregar os dados agora. Tente novamente.')
      } finally {
        if (!sinal?.aborted) mudarCarregando(false)
      }
    },
    [dominio, token, cursoId, restritoAoCurso],
  )
  useEffect(() => {
    if (!persistido) return
    const controller = new AbortController()
    queueMicrotask(() => carregarPersistidos(controller.signal))
    return () => controller.abort()
  }, [carregarPersistidos, persistido])
  const itensAtuais = persistido ? registrosApi : itens
  const cursosDisponiveis = (persistido || dominio === 'projetos' ? cursosApi : cursos).filter(
    (item) => !cursoId || String(item.id) === String(cursoId),
  )
  const disciplinasDisponiveis = persistido || dominio === 'projetos' ? disciplinasApi : disciplinas
  useEffect(() => {
    if (!['cursos', 'disciplinas', 'projetos'].includes(dominio) || !token) return
    const controller = new AbortController()
    listarProfessores(token, controller.signal)
      .then(mudarProfessores)
      .catch(() => mudarProfessores([]))
    if (dominio === 'projetos') {
      listarAlunos(token, {}, controller.signal)
        .then((registros) =>
          mudarAlunos(
            Array.isArray(registros)
              ? registros.map((aluno) => ({
                  ...aluno.usuario,
                  id: aluno.id,
                  alunoId: aluno.id,
                  cursoId: aluno.cursoId ?? aluno.curso?.id,
                }))
              : [],
          ),
        )
        .catch(() => mudarAlunos([]))
    }
    return () => controller.abort()
  }, [dominio, token])
  const doCurso = (item) => {
    if (!cursoId) return !restritoAoCurso
    if (dominio === 'cursos')
      return [item.id, item.identificador].some(
        (referencia) => String(referencia) === String(cursoId),
      )
    if (String(item.identificadorCurso ?? item.cursoId ?? '') === String(cursoId)) return true
    return Boolean(curso && [curso.sigla, curso.nome].includes(item.curso))
  }
  const itensPermitidos = itensAtuais.filter(doCurso)
  const resultados = itensPermitidos.filter(
    (item) =>
      `${item.nome} ${item.codigo || ''} ${item.sigla || item.curso || ''} ${item.campus || item.cursoCampus || ''} ${item.autoresNomes || ''} ${item.orientadorNome || ''}`
        .toLocaleLowerCase('pt-BR')
        .includes(busca.trim().toLocaleLowerCase('pt-BR')) &&
      (dominio !== 'disciplinas' ||
        cursoFiltro === 'todos' ||
        String(item.cursoId ?? '') === cursoFiltro) &&
      (dominio !== 'disciplinas' ||
        tipoFiltro === 'todos' ||
        (tipoFiltro === 'obrigatoria' ? Boolean(item.obrigatoria) : !item.obrigatoria)),
  )
  async function salvar(dados) {
    if (persistido) {
      mudarSalvando(true)
      mudarMensagem('')
      try {
        const enums = {
          grau: {
            Tecnologia: 'TECNOLOGO',
            Bacharelado: 'BACHARELADO',
            Licenciatura: 'LICENCIATURA',
            Subsequente: 'SUBSEQUENTE',
          },
          modalidade: { Presencial: 'PRESENCIAL', 'A distância': 'EAD', Híbrida: 'HIBRIDO' },
          turno: {
            Matutino: 'MATUTINO',
            Vespertino: 'VESPERTINO',
            Noturno: 'NOTURNO',
            'Matutino e vespertino': 'MATUTINO_VESPERTINO',
          },
        }
        if (dominio === 'cursos') {
          const payload = {
            nome: dados.nome,
            acronimo: dados.sigla,
            grau: enums.grau[dados.grau],
            duracao: dados.duracao,
            turno: enums.turno[dados.turno],
            modalidade: enums.modalidade[dados.modalidade],
            cargaHoraria: Number(dados.cargaHoraria),
            qtdDisciplinasObrigatorias: Number(dados.disciplinasObrigatorias),
            qtdDisciplinasOptativas: Number(dados.disciplinasOptativas),
            descricao: dados.descricao,
            campusId: Number(dados.campusId),
            areaId: Number(dados.areaId),
          }
          if (dados.id) await atualizarCurso(token, dados.id, payload)
          else await cadastrarCurso(token, payload)
        } else if (dominio === 'disciplinas') {
          const payload = {
            cursoId: Number(cursoId || dados.cursoId),
            nome: dados.nome,
            codigo: dados.codigo,
            cargaHoraria: Number(dados.cargaHoraria),
            semestre: dados.semestre,
            descricao: dados.descricao,
            obrigatoria: dados.obrigatoria === 'true' || dados.obrigatoria === true,
          }
          if (dados.id) await atualizarDisciplina(token, dados.id, payload)
          else await cadastrarDisciplina(token, payload)
        } else if (dominio === 'projetos') {
          const mapaTipoProjeto = {
            TCC: 'TCC',
            'Projeto integrador': 'PROJETO_INTEGRADOR',
            'Projeto Integrador': 'PROJETO_INTEGRADOR',
            Pesquisa: 'PROJETO_PESQUISA',
            Extensão: 'PROJETO_EXTENSAO',
            PROJETO_INTEGRADOR: 'PROJETO_INTEGRADOR',
            PROJETO_PESQUISA: 'PROJETO_PESQUISA',
            PROJETO_EXTENSAO: 'PROJETO_EXTENSAO',
          }
          const cursoSelecionado = cursosDisponiveis.find(
            (c) => String(c.id) === String(dados.cursoId || cursoId),
          )
          const hojeIso = new Date().toISOString().slice(0, 10)
          const fimPadrao = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
          const professoresPayload = (Array.isArray(dados.professorIds) && dados.professorIds.length > 0
            ? dados.professorIds.map((idProf, idx) => ({
                professorId: Number(idProf),
                papel: idx === 0 ? 'ORIENTADOR' : 'PARTICIPANTE',
              }))
            : Array.isArray(dados.professores) && dados.professores.length > 0
              ? dados.professores
              : [])
          const autoresSelecionados = (Array.isArray(dados.alunoIds) ? dados.alunoIds : [])
            .map((idAluno) => alunos.find((a) => String(a.id) === String(idAluno)))
            .filter(Boolean)
            .map((a) => ({ nome: a.nome || 'Aluno', email: a.email || 'aluno@portal.ifrn.edu.br' }))
          const autoresPayload =
            autoresSelecionados.length > 0
              ? autoresSelecionados
              : Array.isArray(dados.autores) && dados.autores.length > 0
                ? dados.autores.map((a) => ({
                    nome: a.nome || 'Aluno',
                    email: a.email || 'aluno@portal.ifrn.edu.br',
                  }))
                : [{ nome: 'Aluno Participante', email: 'pjpedro152@gmail.com' }]
          const disciplinaIdsPayload =
            Array.isArray(dados.disciplinaIds) && dados.disciplinaIds.length > 0
              ? dados.disciplinaIds.map(Number)
              : disciplinasDisponiveis.length > 0
                ? [Number(disciplinasDisponiveis[0].id)]
                : [1]
          const payload = {
            nome: dados.nome,
            resumo: dados.resumo || dados.descricao || '',
            descricao: dados.descricao || dados.resumo || '',
            tipoProjeto: mapaTipoProjeto[dados.tipo] || dados.tipoProjeto || 'TCC',
            cursoId: Number(cursoId || dados.cursoId || cursoSelecionado?.id),
            campusId: Number(cursoSelecionado?.campusId || 1),
            dataInicio: dados.dataInicio || hojeIso,
            dataFim: dados.dataFim || fimPadrao,
            disciplinaIds: disciplinaIdsPayload,
            professores: professoresPayload,
            autores: autoresPayload,
            documentos: Array.isArray(dados.documentos) ? dados.documentos : [],
          }
          if (dados.id) await atualizarProjeto(dados.id, payload, token)
          else await cadastrarProjeto(payload, token)
        }
        await carregarPersistidos()
        mudarEditor(null)
        mudarMensagem(
          `${configuracao.singular[0].toLocaleUpperCase('pt-BR')}${configuracao.singular.slice(1)} salvo com sucesso.`,
        )
      } catch (falha) {
        mudarMensagem(falha.message || `Não foi possível salvar ${configuracao.singular}.`)
      } finally {
        mudarSalvando(false)
      }
      return
    }
  }
  async function salvarDisciplinaNoCurso(cursoAlvo, dados) {
    mudarSalvando(true)
    mudarMensagem('')
    try {
      await cadastrarDisciplina(token, {
        cursoId: Number(cursoAlvo.id),
        nome: dados.nome,
        codigo: dados.codigo,
        cargaHoraria: Number(dados.cargaHoraria),
        semestre: dados.semestre,
        descricao: dados.descricao,
        obrigatoria: dados.obrigatoria === 'true' || dados.obrigatoria === true,
      })
      await carregarPersistidos()
      mudarNovaDisciplinaCurso(null)
      mudarMensagem(`Matéria cadastrada em ${cursoAlvo.nome} com sucesso.`)
    } catch (falha) {
      mudarMensagem(falha.message || 'Não foi possível cadastrar a matéria neste curso.')
    } finally {
      mudarSalvando(false)
    }
  }
  function renderizarEditor(registro) {
    const itemEditor = registro?.novo
      ? null
      : persistido && dominio === 'cursos'
        ? {
            ...registro,
            sigla: registro.acronimo,
            cargaHoraria: String(registro.cargaHorariaValor),
            disciplinasObrigatorias: String(registro.qtdDisciplinasObrigatorias),
            disciplinasOptativas: String(registro.qtdDisciplinasOptativas),
            campusId: String(registro.campusId),
            areaId: String(registro.areaId),
          }
        : dominio === 'projetos'
          ? {
              ...registro,
              cursoId:
                registro.cursoId ??
                cursosApi.find(
                  (itemCurso) =>
                    String(itemCurso.identificador) === String(registro.identificadorCurso),
                )?.id ??
                '',
            }
          : registro
    return (
      <EditorConteudo
        key={registro?.identificador || registro?.id || 'novo'}
        item={itemEditor}
        configuracao={configuracao}
        curso={curso}
        cursoId={registro?.cursoId || cursoId}
        bloquearCurso={Boolean(cursoId)}
        dominio={dominio}
        professores={professores}
        alunos={alunos}
        cursos={cursosDisponiveis}
        disciplinas={disciplinasDisponiveis}
        campus={campus}
        areas={areas}
        salvando={salvando}
        aoSalvar={salvar}
        aoCancelar={() => mudarEditor(null)}
      />
    )
  }
  async function confirmarExclusao() {
    if (salvando || !exclusao) return
    if (persistido) {
      mudarSalvando(true)
      let excluido = false
      try {
        if (dominio === 'cursos') await excluirCurso(token, exclusao.id)
        else if (dominio === 'disciplinas') await excluirDisciplina(token, exclusao.id)
        else if (dominio === 'projetos') await excluirProjeto(exclusao.id, token)
        await carregarPersistidos()
        mudarMensagem('Registro excluído com sucesso.')
        excluido = true
      } catch (falha) {
        mudarMensagem(falha.message || 'Não foi possível excluir o registro.')
      } finally {
        mudarSalvando(false)
        if (excluido) mudarExclusao(null)
      }
      return
    }
  }
  return (
    <>
      <header className="painel-titulo">
        <div>
          <h1>{configuracao.titulo}</h1>
          <p>{configuracao.descricao}</p>
        </div>
        {!somenteEdicao && (
          <div className="painel-titulo__acoes">
            {persistido && (
              <button
                className="botao-secundario"
                onClick={() => carregarPersistidos()}
                disabled={carregando}
              >
                {carregando ? 'Atualizando…' : 'Atualizar lista'}
              </button>
            )}
            <button
              className="botao-primario"
              onClick={() => {
                mudarEditor((atual) =>
                  atual?.novo
                    ? null
                    : {
                        novo: true,
                        ...(dominio === 'disciplinas' && cursoFiltro !== 'todos'
                          ? { cursoId: cursoFiltro }
                          : {}),
                      },
                )
                mudarNovaDisciplinaCurso(null)
                mudarExclusao(null)
                mudarMensagem('')
              }}
              aria-expanded={Boolean(editor?.novo)}
              aria-controls="gestao-editor-novo"
            >
              {editor?.novo
                ? 'Fechar cadastro'
                : dominio === 'disciplinas'
                  ? 'Nova matéria'
                  : `Novo ${configuracao.singular}`}
            </button>
          </div>
        )}
      </header>
      {mensagem && (
        <p className="gestao-aviso" role="status">
          {mensagem}
        </p>
      )}
      {editor?.novo && (
        <div className="gestao-expansao gestao-expansao--novo" id="gestao-editor-novo">
          {renderizarEditor(editor)}
        </div>
      )}
      {dominio === 'cursos' && resultados.length > 0 && (
        <section className="gestao-cursos-resumo" aria-label="Resumo dos cursos">
          {resultados.slice(0, 4).map((curso) => {
            const totalMaterias = Number(
              curso.componentes ??
                Number(curso.disciplinasObrigatorias || curso.qtdDisciplinasObrigatorias || 0) +
                  Number(curso.disciplinasOptativas || curso.qtdDisciplinasOptativas || 0),
            )

            return (
              <article className="cartao curso-gestao" key={curso.identificador || curso.id}>
                <header className="curso-gestao__topo">
                  <span className="curso-gestao__sigla">
                    {curso.sigla || curso.acronimo || 'CURSO'}
                  </span>
                  {curso.grau && <span className="curso-gestao__grau">{curso.grau}</span>}
                </header>
                <h3 className="curso-gestao__titulo">{curso.nome}</h3>
                {(curso.grau || curso.turno || curso.modalidade || curso.campus) && (
                  <p className="curso-gestao__meta">
                    {[curso.turno, curso.modalidade, curso.campus].filter(Boolean).join(' · ')}
                  </p>
                )}
                <dl className="curso-gestao__metricas">
                  {curso.cargaHoraria && (
                    <div>
                      <dt>Carga horária</dt>
                      <dd>{curso.cargaHoraria}</dd>
                    </div>
                  )}
                  {curso.semestres > 0 && (
                    <div>
                      <dt>Duração</dt>
                      <dd>{curso.semestres} semestres</dd>
                    </div>
                  )}
                  {Number.isFinite(totalMaterias) && totalMaterias > 0 && (
                    <div>
                      <dt>Matérias</dt>
                      <dd>{totalMaterias}</dd>
                    </div>
                  )}
                </dl>
              </article>
            )
          })}
        </section>
      )}
      <section className="painel-secao">
        {dominio === 'disciplinas' ? (
          <FiltroDisciplinas
            busca={busca}
            aoMudarBusca={mudarBusca}
            cursoFiltro={cursoFiltro}
            aoMudarCursoFiltro={mudarCursoFiltro}
            tipoFiltro={tipoFiltro}
            aoMudarTipoFiltro={mudarTipoFiltro}
            cursosDisponiveis={cursosDisponiveis}
            itensPermitidos={itensPermitidos}
            totalFiltrado={resultados.length}
            mostrarFiltroCurso={!restritoAoCurso && !cursoId}
          />
        ) : (
          <div className="filtro-disciplinas" role="search" aria-label={`Filtrar ${configuracao.titulo}`}>
            <div className="filtro-disciplinas__rodape">
              <div
                className="filtro-disciplinas__campo filtro-disciplinas__campo--busca"
                style={{ flex: '1 1 280px', maxWidth: '460px' }}
              >
                <label htmlFor={`busca-${dominio}`}>Buscar {configuracao.singular}</label>
                <div className="filtro-disciplinas__input-wrap">
                  <Search className="filtro-disciplinas__icone" size={16} aria-hidden="true" />
                  <input
                    id={`busca-${dominio}`}
                    type="search"
                    placeholder={
                      dominio === 'projetos'
                        ? 'Título, curso, autor ou orientador'
                        : 'Nome, sigla ou campus'
                    }
                    value={busca}
                    onChange={(e) => mudarBusca(e.target.value)}
                  />
                </div>
              </div>
              <div className="filtro-disciplinas__resumo">
                <span className="filtro-disciplinas__total">
                  {resultados.length === itensPermitidos.length
                    ? `${resultados.length} ${resultados.length === 1 ? configuracao.singular : configuracao.titulo.toLocaleLowerCase('pt-BR')}`
                    : `${resultados.length} de ${itensPermitidos.length} ${configuracao.titulo.toLocaleLowerCase('pt-BR')}`}
                </span>
                {busca.trim() && (
                  <button
                    type="button"
                    className="filtro-disciplinas__limpar"
                    onClick={() => mudarBusca('')}
                  >
                    Limpar busca
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
        <div
          className="tabela-submissoes"
          role="region"
          aria-label={configuracao.titulo}
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                {dominio === 'cursos' ? (
                  <>
                    <th scope="col">Curso</th>
                    <th scope="col">Grau</th>
                    <th scope="col">Turno</th>
                    <th scope="col">Modalidade</th>
                    <th scope="col">Carga horária</th>
                    <th scope="col">Disciplinas</th>
                  </>
                ) : dominio === 'disciplinas' ? (
                  <>
                    <th scope="col">Disciplina</th>
                    <th scope="col">Curso</th>
                    <th scope="col">Semestre</th>
                    <th scope="col">Carga horária</th>
                    <th scope="col">Tipo</th>
                  </>
                ) : (
                  <>
                    <th scope="col">Projeto</th>
                    <th scope="col">Curso</th>
                    <th scope="col">Orientador</th>
                    <th scope="col">Tipo</th>
                    <th scope="col">Período</th>
                    <th scope="col">Situação</th>
                  </>
                )}
                <th scope="col">Ações</th>
              </tr>
            </thead>
            <tbody>
              {resultados.map((item) => {
                const chaveItem = String(item.identificador || item.id)
                const expandidoId = `gestao-expansao-${dominio}-${chaveItem}`
                const editando =
                  editor && !editor.novo && String(editor.identificador || editor.id) === chaveItem
                const adicionandoDisciplina =
                  dominio === 'cursos' &&
                  novaDisciplinaCurso &&
                  String(novaDisciplinaCurso.identificador || novaDisciplinaCurso.id) === chaveItem
                const confirmando =
                  exclusao && String(exclusao.identificador || exclusao.id) === chaveItem
                const tituloExclusao = `titulo-excluir-${dominio}-${chaveItem.replace(/[^a-z0-9_-]/gi, '-')}`
                const colunasTabela = dominio === 'cursos' ? 7 : dominio === 'disciplinas' ? 6 : 7
                return (
                  <Fragment key={chaveItem}>
                    <tr>
                      <th scope="row">
                        {dominio === 'disciplinas' ? (
                          <>
                            <span className="gestao-codigo">{item.codigo || '—'}</span>
                            <span>{item.nome}</span>
                          </>
                        ) : dominio === 'cursos' ? (
                          <>
                            {item.nome}
                            <span>
                              {[item.sigla || item.acronimo, item.campus]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                          </>
                        ) : (
                          <>
                            {item.nome}
                            <span>
                              {[
                                item.autoresNomes,
                                item.totalDocumentos > 0
                                  ? `${item.totalDocumentos} ${item.totalDocumentos === 1 ? 'anexo' : 'anexos'}`
                                  : '',
                              ]
                                .filter(Boolean)
                                .join(' · ') || item.resumo?.slice(0, 80) || '—'}
                            </span>
                          </>
                        )}
                      </th>
                      {dominio === 'cursos' ? (
                        <>
                          <td>{item.grau || '—'}</td>
                          <td>{item.turno || '—'}</td>
                          <td>{item.modalidade || '—'}</td>
                          <td>{item.cargaHoraria || '—'}</td>
                          <td>{item.componentes ?? '—'}</td>
                        </>
                      ) : dominio === 'disciplinas' ? (
                        <>
                          <td>{item.curso || item.cursoNome || '—'}</td>
                          <td>
                            {item.semestreNumero ? `${item.semestreNumero}º` : item.semestre || '—'}
                          </td>
                          <td>{item.cargaHoraria ? `${item.cargaHoraria} h` : '—'}</td>
                          <td>
                            <span
                              className={`gestao-tipo-disciplina ${item.obrigatoria ? 'gestao-tipo-disciplina--obrigatoria' : ''}`}
                            >
                              {item.obrigatoria ? 'Obrigatória' : 'Optativa'}
                            </span>
                          </td>
                        </>
                      ) : (
                        <>
                          <td>
                            {[item.curso, item.cursoCampus].filter(Boolean).join(' · ') || '—'}
                          </td>
                          <td>{item.orientadorNome || '—'}</td>
                          <td>{item.tipo || '—'}</td>
                          <td>{item.periodo || '—'}</td>
                          <td>
                            {item.statusRotulo ? (
                              <span className={`status status--${item.statusClasse}`}>
                                {item.statusRotulo}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                        </>
                      )}
                      <td>
                        <div className="gestao-acoes">
                          {dominio === 'cursos' && !somenteEdicao && (
                            <button
                              type="button"
                              aria-expanded={Boolean(adicionandoDisciplina)}
                              aria-controls={expandidoId}
                              onClick={() => {
                                mudarNovaDisciplinaCurso(adicionandoDisciplina ? null : item)
                                mudarEditor(null)
                                mudarExclusao(null)
                                mudarMensagem('')
                              }}
                            >
                              + Matéria<span className="somente-leitores"> em {item.nome}</span>
                            </button>
                          )}
                          <button
                            aria-expanded={Boolean(editando)}
                            aria-controls={expandidoId}
                            onClick={() => {
                              mudarEditor(editando ? null : item)
                              mudarNovaDisciplinaCurso(null)
                              mudarExclusao(null)
                              mudarMensagem('')
                            }}
                          >
                            Editar<span className="somente-leitores"> {item.nome}</span>
                          </button>
                          {!somenteEdicao && (
                            <button
                              className="gestao-excluir"
                              aria-expanded={Boolean(confirmando)}
                              aria-controls={expandidoId}
                              onClick={() => {
                                mudarExclusao(confirmando ? null : item)
                                mudarEditor(null)
                                mudarNovaDisciplinaCurso(null)
                              }}
                            >
                              Remover<span className="somente-leitores"> {item.nome}</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    {adicionandoDisciplina && (
                      <tr className="gestao-linha-expandida">
                        <td colSpan={colunasTabela} id={expandidoId}>
                          <EditorConteudo
                            key={`nova-disciplina-${chaveItem}`}
                            item={null}
                            configuracao={configuracoes.disciplinas}
                            curso={item}
                            cursoId={item.id}
                            bloquearCurso
                            dominio="disciplinas"
                            professores={professores}
                            alunos={alunos}
                            cursos={cursosDisponiveis}
                            disciplinas={disciplinasDisponiveis}
                            campus={campus}
                            areas={areas}
                            salvando={salvando}
                            aoSalvar={(dados) => salvarDisciplinaNoCurso(item, dados)}
                            aoCancelar={() => mudarNovaDisciplinaCurso(null)}
                          />
                        </td>
                      </tr>
                    )}
                    {editando && (
                      <tr className="gestao-linha-expandida">
                        <td colSpan={colunasTabela} id={expandidoId}>
                          {renderizarEditor(editor)}
                        </td>
                      </tr>
                    )}
                    {confirmando && (
                      <tr className="gestao-linha-expandida">
                        <td colSpan={colunasTabela} id={expandidoId}>
                          <ConfirmacaoGestao rotulo={tituloExclusao}>
                            <h2 id={tituloExclusao}>
                              {persistido ? 'Excluir' : 'Remover'} {exclusao.nome}?
                            </h2>
                            <p>
                              {persistido
                                ? 'Este registro será excluído. Essa ação não pode ser desfeita.'
                                : 'Este item será removido dos rascunhos desta sessão.'}
                            </p>
                            {mensagem && <p role="alert">{mensagem}</p>}
                            <div className="gestao-acoes">
                              <button
                                className="botao-secundario"
                                onClick={() => {
                                  mudarExclusao(null)
                                  mudarMensagem('')
                                }}
                                disabled={salvando}
                              >
                                Manter {configuracao.singular}
                              </button>
                              <button
                                className="gestao-excluir"
                                onClick={confirmarExclusao}
                                disabled={salvando}
                              >
                                {salvando ? 'Excluindo…' : 'Confirmar exclusão'}
                              </button>
                            </div>
                          </ConfirmacaoGestao>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
        {carregando && (
          <p className="gestao-aviso" role="status">
            Carregando registros do serviço…
          </p>
        )}
        {!carregando && !resultados.length && (
          <p className="painel-vazio">
            Nenhum registro encontrado.{' '}
            {busca ? 'Tente outro termo.' : `Cadastre um ${configuracao.singular} para começar.`}
          </p>
        )}
      </section>
    </>
  )
}
