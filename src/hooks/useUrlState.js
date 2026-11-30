// Todo el estado que vale la pena compartir vive en la URL: la página, los filtros y la ficha abierta.
//   - cambiar de página o abrir una ficha agrega una entrada al historial (el botón «atrás» funciona);
//   - cambiar un filtro reemplaza la entrada actual;
//   - los filtros comunes viajan de una sección a otra.
import { useMemo, useSyncExternalStore } from 'react'
import { CLAVES_CAT, PARTIDOS, ETAPAS, ALCANCES, FORMATOS, DEPARTAMENTOS } from '@/data/categorias'
import { FILTROS_VACIOS } from '@/data/filters'

export const PAGINAS = ['home', 'clasificacion', 'publicaciones', 'comparacion', 'informe', 'metodologia']
const COMUNES = Object.keys(FILTROS_VACIOS)
const VALIDOS = { partido: PARTIDOS, etapa: ETAPAS, alcance: ALCANCES, depto: DEPARTAMENTOS, formato: FORMATOS, cat: CLAVES_CAT }
const EVENTO = 'cambio-url'

const suscribir = (f) => {
  window.addEventListener('popstate', f)
  window.addEventListener(EVENTO, f)
  return () => { window.removeEventListener('popstate', f); window.removeEventListener(EVENTO, f) }
}
const useBusqueda = () => useSyncExternalStore(suscribir, () => window.location.search)

function aplicar(params, cambios) {
  Object.entries(cambios).forEach(([k, v]) => {
    if (v == null || v === '' || (Array.isArray(v) && !v.length)) params.delete(k)
    else params.set(k, Array.isArray(v) ? v.join(',') : String(v))
  })
  return params
}
const armar = (params) => { const q = params.toString(); return `${window.location.pathname}${q ? `?${q}` : ''}` }

export function escribirUrl(cambios, { push = false } = {}) {
  const url = armar(aplicar(new URLSearchParams(window.location.search), cambios))
  if (url === `${window.location.pathname}${window.location.search}`) return
  window.history[push ? 'pushState' : 'replaceState']({ interno: push }, '', url)
  window.dispatchEvent(new Event(EVENTO))
}

// Enlace a una página. Conserva los filtros comunes salvo que `limpio` sea verdadero.
export function enlacePagina(pagina, extra = {}, { limpio = false } = {}) {
  const actual = new URLSearchParams(window.location.search)
  const p = new URLSearchParams()
  if (pagina !== 'home') p.set('pagina', pagina)
  if (!limpio) COMUNES.forEach(k => { if (actual.get(k)) p.set(k, actual.get(k)) })
  return armar(aplicar(p, extra))
}

export function irA(url, ancla) {
  window.history.pushState({ interno: true }, '', url)
  window.dispatchEvent(new Event(EVENTO))
  if (!ancla) return window.scrollTo(0, 0)
  let intentos = 0
  const buscar = () => {
    const el = document.getElementById(ancla)
    if (el && !document.querySelector('[data-cargando]')) el.scrollIntoView({ block: 'start' })
    else if (intentos++ < 60) setTimeout(buscar, 100)
  }
  setTimeout(buscar, 30)
}

export function usePagina() {
  const p = new URLSearchParams(useBusqueda()).get('pagina')
  if (!p) return 'home'
  return PAGINAS.includes(p) ? p : 'no-existe'
}

export function useParam(clave, defecto = '', validos = null) {
  const crudo = new URLSearchParams(useBusqueda()).get(clave)
  const valor = crudo && (!validos || validos.includes(crudo)) ? crudo : defecto
  return [valor, (v) => escribirUrl({ [clave]: v === defecto ? null : v })]
}

// Los filtros comunes. `prefijo` permite un segundo juego (Comparación).
export function useFiltros(prefijo = '') {
  const busqueda = useBusqueda()
  const f = useMemo(() => {
    const p = new URLSearchParams(busqueda)
    const uno = (k) => { const v = p.get(prefijo + k); return v && VALIDOS[k].includes(v) ? v : '' }
    return {
      partido: (p.get(`${prefijo}partido`) || '').split(',').filter(x => PARTIDOS.includes(x)),
      etapa: uno('etapa'), alcance: uno('alcance'), depto: uno('depto'), formato: uno('formato'), cat: uno('cat'),
    }
  }, [busqueda, prefijo])
  const set = (cambios) => escribirUrl(Object.fromEntries(Object.entries(cambios).map(([k, v]) => [prefijo + k, v])))
  return [f, set]
}

// Ficha abierta: `a:<id de anuncio>` o `p:<red>:<id de publicación>`.
export const abrirFicha = (valor) => escribirUrl({ ver: valor }, { push: true })
export function cerrarFicha() {
  if (window.history.state?.interno) window.history.back()
  else escribirUrl({ ver: null })
}
export const useFicha = () => new URLSearchParams(useBusqueda()).get('ver') || ''
