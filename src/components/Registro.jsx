// Registro de anuncios: búsqueda, orden y publicación vinculada en la misma fila.
import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Download } from 'lucide-react'
import { abrirFicha, useParam } from '@/hooks/useUrlState'
import { cargarBusqueda, cargarPublicaciones, descargarCsv, reconocerEnlace, urlAnuncio, urlPublicacion, useDatos } from '@/data/proyecto'
import { categoriasDe, ESTILO } from '@/data/categorias'
import { fmtFecha, fmtN, fmtUsd, rango } from '@/data/estadistica'
import { Campo, Lista } from './layout'
import { Glifo } from './graficos'
import { BotonFicha, Mensajes, RED } from './Ficha'

const POR_PAGINA = 25
const norm = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const COLUMNAS = [
  { k: 'cuenta', t: 'Cuenta' }, { k: 'etapa', t: 'Etapa', clase: 'hidden lg:table-cell' }, { k: 'inicio', t: 'Inicio', clase: 'hidden sm:table-cell' },
  { k: 'gasto', t: 'Gasto (US$)', num: true }, { k: 'imp', t: 'Impresiones', num: true, clase: 'hidden md:table-cell' },
  { k: 'mask', t: 'Tipos de mensaje', clase: 'hidden lg:table-cell', fijo: true }, { k: 'inter', t: 'Publicación', num: true },
]

export default function Registro({ filas, registro }) {
  const [q, setQ] = useState('')
  const [enTexto, setEnTexto] = useState(false)
  const [conPub, setConPub] = useParam('pub', '', ['si', 'no'])
  const [pageId, setPageId] = useParam('cuenta', '')
  const [ia, setIa] = useParam('ia', '', ['si', 'no'])
  const [orden, setOrden] = useState({ k: 'gasto', desc: true })
  const [pagina, setPagina] = useState(0)
  const [textos, setTextos] = useState(null)
  const { datos: pubs } = useDatos(cargarPublicaciones)
  useEffect(() => setPagina(0), [filas, q, enTexto, conPub, pageId, ia, orden])
  useEffect(() => {
    if (!enTexto || textos) return undefined
    let vivo = true
    cargarBusqueda().then(t => vivo && setTextos(t), () => vivo && setTextos('error'))
    return () => { vivo = false }
  }, [enTexto, textos])

  const pub = (f, r) => (pubs && f[r] != null ? pubs.publicaciones[f[r]] : null)
  const inter = (f) => Math.max(pub(f, 'fb')?.c1 ?? -1, pub(f, 'ig')?.c1 ?? -1)
  const enlace = q ? reconocerEnlace(q, registro, pubs) : null
  const nombreCuenta = pageId ? registro.filas.find(f => f.pageId === pageId)?.cuenta : null

  const lista = useMemo(() => {
    const t = norm(q.trim())
    const usarTexto = enTexto && Array.isArray(textos)
    let l = filas.filter(f =>
      (!pageId || f.pageId === pageId) &&
      (!conPub || (conPub === 'si') === (f.fb != null || f.ig != null)) &&
      (!ia || (ia === 'si') === f.ia) &&
      (!t || f.id.includes(t) || norm(f.cuenta).includes(t) || norm(f.candidato).includes(t) || norm(f.lista).includes(t) || (usarTexto && textos[f.i].includes(t))))
    const val = orden.k === 'inter' ? inter : (f) => f[orden.k]
    l = l.map(f => [f, val(f)]).sort(([, a], [, b]) => (typeof a === 'string' ? a.localeCompare(b, 'es') : a - b) * (orden.desc ? -1 : 1)).map(([f]) => f)
    return l
  }, [filas, q, enTexto, textos, conPub, pageId, ia, orden, pubs])

  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA))
  const vis = lista.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA)
  const bajar = () => descargarCsv('anuncios',
    ['id', 'cuenta', 'partido', 'etapa', 'departamento', 'formato', 'inicio', 'fin', 'gasto_min_usd', 'gasto_max_usd', 'impresiones_min', 'impresiones_max', 'tipos_de_mensaje', 'declaracion_ia', 'enlace_anuncio', 'publicacion_facebook', 'publicacion_instagram'],
    lista.map(f => [`${f.id} `, f.cuenta, f.partido, f.etapa, f.depto, f.formato, f.inicio, f.fin, f.gastoMin, f.gastoMax, f.impMin, f.impMax ?? '', f.mask < 0 ? 'sin clasificar' : categoriasDe(f).map(c => c.label).join(' | '), f.ia ? 'si' : 'no',
      urlAnuncio(f.id), pub(f, 'fb') ? urlPublicacion(pub(f, 'fb')) : '', pub(f, 'ig') ? urlPublicacion(pub(f, 'ig')) : '']))

  return (
    <div>
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2 mb-3">
        <Campo etiqueta="Buscar por cuenta, candidato, lista o ID; también podés pegar el enlace de un anuncio o de una publicación" className="flex-1 basis-80">
          <input type="search" className="campo w-full" value={q} onChange={e => setQ(e.target.value)} />
        </Campo>
        <label className="flex items-center gap-2 text-sm min-h-[2.25rem]">
          <input type="checkbox" className="size-4 accent-ucu" checked={enTexto} onChange={e => setEnTexto(e.target.checked)} />Buscar también en el texto (baja 2,4 MB)
        </label>
        <Lista etiqueta="Publicación vinculada" valor={conPub} onChange={setConPub} opciones={[{ value: 'si', label: 'Con publicación' }, { value: 'no', label: 'Sin publicación' }]} />
        <Lista etiqueta="Declaración de IA" valor={ia} onChange={setIa} opciones={[{ value: 'si', label: 'Con declaración' }, { value: 'no', label: 'Sin declaración' }]} />
      </div>
      {enTexto && !textos && <p role="status" className="text-sm text-suave mb-2">Bajando los textos…</p>}
      {textos === 'error' && <p role="alert" className="text-sm mb-2">No se pudieron bajar los textos; la búsqueda usa solo cuenta, candidato, lista e ID.</p>}
      {enlace && <p className="mb-2"><BotonFicha ver={enlace} className="boton">Abrir la ficha de ese {enlace.startsWith('a:') ? 'anuncio' : 'posteo'}</BotonFicha></p>}
      {pageId && <p className="mb-2 text-sm">Cuenta: <strong>{nombreCuenta || pageId}</strong> <button type="button" className="enlace" onClick={() => setPageId('')}>Ver todas las cuentas</button></p>}
      <div className="overflow-x-auto border-t-2 border-ucu">
        <table className="w-full text-sm">
          <caption className="sr-only">Anuncios que cumplen los filtros</caption>
          <thead>
            <tr>
              {COLUMNAS.map(c => (
                <th key={c.k} scope="col" aria-sort={orden.k === c.k ? (orden.desc ? 'descending' : 'ascending') : undefined} className={`px-2 py-2 font-semibold text-ucu ${c.num ? 'text-right' : 'text-left'} ${c.clase || ''}`}>
                  {c.fijo ? c.t : (
                    <button type="button" className="inline-flex items-center gap-1 min-h-[1.5rem] hover:underline" onClick={() => setOrden(o => ({ k: c.k, desc: o.k === c.k ? !o.desc : !!c.num }))}>
                      {c.t}{orden.k === c.k && (orden.desc ? <ArrowDown className="size-3.5" aria-hidden /> : <ArrowUp className="size-3.5" aria-hidden />)}
                    </button>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {vis.map(f => (
              <tr key={f.id} className="border-t border-linea hover:bg-tenue cursor-pointer align-top" onClick={e => { if (!e.target.closest('button,a')) abrirFicha(`a:${f.id}`) }}>
                <td className="px-2 py-2 min-w-[9rem]">
                  <BotonFicha ver={`a:${f.id}`} className="text-left font-medium text-tinta underline decoration-linea underline-offset-2 hover:decoration-ucu">{f.cuenta}<span className="sr-only">, abrir ficha</span></BotonFicha>
                  <span className="flex items-center gap-1.5 text-suave"><Glifo forma={ESTILO.partido[f.partido][0]} color={ESTILO.partido[f.partido][1]} size={9} />{f.partido}<span className="sm:hidden"> · {fmtFecha(f.inicio)}</span></span>
                </td>
                <td className="px-2 py-2 hidden lg:table-cell">{f.etapa}<span className="block text-suave">{f.depto}</span></td>
                <td className="px-2 py-2 whitespace-nowrap hidden sm:table-cell">{fmtFecha(f.inicio)}</td>
                <td className="px-2 py-2 text-right">{rango(f.gastoMin, f.gastoMax, v => fmtUsd(v).replace('US$ ', ''))}</td>
                <td className="px-2 py-2 text-right hidden md:table-cell">{rango(f.impMin, f.impMax)}</td>
                <td className="px-2 py-2 hidden lg:table-cell"><Mensajes fila={f} /></td>
                <td className="px-2 py-2 text-right">
                  {f.fb == null && f.ig == null ? <span className="text-suave">no vinculada</span> : ['fb', 'ig'].map(r => {
                    const p = pub(f, r)
                    return p && <span key={r} className="block whitespace-nowrap"><BotonFicha ver={`p:${p.clave}`} className="enlace">{RED[r]}</BotonFicha> {p.c1 == null ? '—' : `${fmtN(p.c1)} ${r === 'fb' ? 'reacc.' : 'me gusta'}`}</span>
                  })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!vis.length && <p className="py-8">No hay anuncios con esa búsqueda.</p>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3 text-sm">
        <span aria-live="polite" className="tabular-nums">{lista.length ? `${fmtN(pagina * POR_PAGINA + 1)} a ${fmtN(Math.min((pagina + 1) * POR_PAGINA, lista.length))} de ${fmtN(lista.length)}` : '0 anuncios'}</span>
        <button type="button" className="boton" disabled={pagina === 0} onClick={() => setPagina(p => p - 1)}>Anterior</button>
        <button type="button" className="boton" disabled={pagina >= paginas - 1} onClick={() => setPagina(p => p + 1)}>Siguiente</button>
        <button type="button" className="boton ml-auto" onClick={bajar} disabled={!lista.length}><Download className="size-4" aria-hidden />Descargar esta lista (CSV)</button>
      </div>
      <p className="mt-2 text-xs text-suave max-w-3xl">Gasto e impresiones: rangos que informa Meta, el gasto convertido a dólares. Publicación: reacciones en Facebook o me gusta en Instagram de la publicación que el anuncio impulsó, cuando pudimos vincularla. Declaración de IA: el anunciante indicó a Meta que el anuncio tiene contenido creado o alterado digitalmente; lo declara el anunciante, no es una detección automática.</p>
    </div>
  )
}
