export function formatarRotuloCurso(curso) {
  if (!curso) return ''
  const sigla = curso.sigla || curso.acronimo || ''
  const campus = curso.campus || curso.campusNome || ''
  const base = [curso.nome, sigla].filter(Boolean).join(' · ')
  if (base && campus) return `${base} — ${campus}`
  return base || campus || (curso.id != null ? `Curso ${curso.id}` : '')
}
