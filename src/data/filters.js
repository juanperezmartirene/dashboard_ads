/**
 * Filtros de todo el sitio (única implementación).
 * Las filas (anuncios del registro, anuncios clasificados y publicaciones) usan los mismos nombres de campo:
 *   partido, etapa, alcance, depto, formato, mask.
 */
import { tieneCategoria } from './categorias.js'

export const FILTROS_VACIOS = { partido: [], etapa: '', alcance: '', depto: '', formato: '', cat: '' }

export function aplicarFiltros(filas, f, { ignorar = [] } = {}) {
  const usa = (k) => !ignorar.includes(k) && (Array.isArray(f[k]) ? f[k].length > 0 : !!f[k])
  const usaPartido = usa('partido'), usaEtapa = usa('etapa'), usaAlcance = usa('alcance')
  const usaDepto = usa('depto'), usaFormato = usa('formato'), usaCat = usa('cat')
  return filas.filter(r =>
    (!usaPartido || f.partido.includes(r.partido)) &&
    (!usaEtapa || r.etapa === f.etapa) &&
    (!usaAlcance || r.alcance === f.alcance) &&
    (!usaDepto || r.depto === f.depto) &&
    (!usaFormato || r.formato === f.formato) &&
    (!usaCat || tieneCategoria(r, f.cat)))
}

export const hayFiltros = (f, claves = Object.keys(FILTROS_VACIOS)) =>
  claves.some(k => (Array.isArray(f[k]) ? f[k].length > 0 : !!f[k]))
