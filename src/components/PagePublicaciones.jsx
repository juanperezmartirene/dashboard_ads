// Publicaciones: el vínculo entre cada anuncio y la publicación que impulsó. Solo datos; la lectura está en Informe.
// Nunca comentarios ni datos de quien comenta.
import { useEffect, useMemo, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { CATEGORIAS, CAT_POR_KEY, ESTILO, ETAPAS, PARTIDOS, categoriasDe } from '@/data/categorias'
import { aplicarFiltros, FILTROS_VACIOS } from '@/data/filters'
import { cargarClasificacion, cargarPublicaciones, cargarRegistro, cargarTextosPublicaciones, reconocerEnlace, urlPublicacion, useDatos } from '@/data/proyecto'
import { fmtCompacto, fmtFecha, fmtN, fmtPct, mediana, wilson } from '@/data/estadistica'
import { useFiltros, useParam } from '@/hooks/useUrlState'
import { BarraFiltros, Campo, Cargando, Cifras, EncabezadoPagina, Enlace, ErrorDatos, Lista, Opciones, Seccion, SinResultados } from './layout'
import { Figura, Glifo, GraficoFilas, ticksPct } from './graficos'
import { BotonFicha, CONTADORES, MEDIO, RED } from './Ficha'

const FUENTE = 'Biblioteca de Anuncios de Meta y publicaciones públicas de Facebook e Instagram (captura propia); vínculo inferido por texto'
const CON = ['etapa', 'alcance', 'cat']
const cargarTodo = () => Promise.all([cargarPublicaciones(), cargarClasificacion(), cargarTextosPublicaciones()])
export const DIMS = {
  partido: { label: 'Partido', grupos: PARTIDOS, de: x => [x.partido], estilo: g => ESTILO.partido[g] },
  etapa: { label: 'Etapa', grupos: ETAPAS, de: x => [x.etapa], estilo: g => ESTILO.etapa[g] },
  mensaje: { label: 'Tipo de mensaje', grupos: CATEGORIAS.map(c => c.key), de: x => categoriasDe(x).map(c => c.key), estilo: g => [CAT_POR_KEY[g].glifo, CAT_POR_KEY[g].color], nombre: g => CAT_POR_KEY[g].label },
}
const nom = (dim, g) => DIMS[dim].nombre?.(g) ?? g
const opcionesDim = Object.entries(DIMS).map(([value, d]) => ({ value, label: d.label }))
const log = (v) => Math.log10(1 + Math.max(0, v))

export function vinculado(a, red, soloSeguro) {
  const fb = soloSeguro ? a.fbSeguro : a.fb, ig = soloSeguro ? a.igSeguro : a.ig
  return red === 'fb' ? fb : red === 'ig' ? ig : fb || ig
}

export function FiguraCobertura({ anuncios, base, red, seguro, dim, control }) {
  const filas = DIMS[dim].grupos.map(g => {
    const n = base.filter(r => DIMS[dim].de(r).includes(g)).length
    const k = anuncios.filter(a => vinculado(a, red, seguro) && DIMS[dim].de(a).includes(g)).length
    return { g, n, k, p: k / n, ic: wilson(k, n) }
  }).filter(f => f.n).sort((a, b) => b.p - a.p)
  const max = Math.min(1, Math.ceil(Math.max(0.2, ...filas.map(f => f.ic[1])) * 10) / 10)
  return (
    <Figura titulo={`Porcentaje de anuncios vinculados a su publicación, por ${DIMS[dim].label.toLowerCase()}`} control={control} fuente={FUENTE} n={base.length} nota="Rayas: intervalos de confianza al 95 %. Un anuncio con varios tipos de mensaje cuenta en cada uno."
      datos={{ nombre: `cobertura_${dim}`, columnas: [DIMS[dim].label, 'Anuncios vinculados', 'Anuncios', '%', 'IC 95 % inf.', 'IC 95 % sup.'], filas: () => filas.map(f => [nom(dim, f.g), f.k, f.n, +(f.p * 100).toFixed(2), +(f.ic[0] * 100).toFixed(2), +(f.ic[1] * 100).toFixed(2)]) }}>
      <GraficoFilas etiqueta="Anuncios vinculados por grupo" max={max} ticks={ticksPct(max)} eje="% de los anuncios del grupo"
        filas={filas.map(f => { const [forma, color] = DIMS[dim].estilo(f.g); return { key: f.g, label: nom(dim, f.g), glifo: forma, color, valor: fmtPct(f.p), aria: `${nom(dim, f.g)}: ${fmtPct(f.p, 1)}`, marcas: [{ valor: f.p, ic: f.ic, forma, color }], detalle: <p><strong>{nom(dim, f.g)}</strong>: {fmtN(f.k)} de {fmtN(f.n)} anuncios ({fmtPct(f.p, 1)}).</p> } })} />
    </Figura>
  )
}

export function FiguraInteraccion({ posts, red, metrica, dim, control }) {
  const etiqueta = CONTADORES[red].find(c => c[0] === metrica)[1]
  const dela = posts.filter(p => p.red === red)
  const filas = DIMS[dim].grupos.map(g => ({ g, ...mediana(dela.filter(p => DIMS[dim].de(p).includes(g)).map(p => p[metrica]).filter(v => v != null)) })).filter(f => f.n >= 5).sort((a, b) => b.mediana - a.mediana)
  const todos = mediana(dela.map(p => p[metrica]).filter(v => v != null))
  const max = Math.max(1, Math.ceil(log(Math.max(10, ...filas.map(f => f.q3)))))
  return (
    <Figura titulo={`${etiqueta[0].toUpperCase()}${etiqueta.slice(1)} por publicación en ${RED[red]}, por ${DIMS[dim].label.toLowerCase()}`} control={control} fuente={FUENTE} n={todos.n} unidad="publicaciones con el contador visible"
      nota={`Punto: mediana. Raya: la mitad central de las publicaciones (cuartiles 1 a 3). Cada marca del eje multiplica por diez. El contador es visible en ${fmtN(todos.n)} de ${fmtN(dela.length)} publicaciones; los grupos con menos de 5 no se muestran. Suma interacción orgánica y paga.`}
      datos={{ nombre: `${red}_${metrica}_${dim}`, columnas: [DIMS[dim].label, 'Publicaciones', 'Cuartil 1', 'Mediana', 'Cuartil 3'], filas: () => filas.map(f => [nom(dim, f.g), f.n, f.q1, f.mediana, f.q3]) }}>
      {!filas.length ? <p className="text-sm text-suave">No hay suficientes publicaciones con ese contador.</p> : (
        <GraficoFilas etiqueta={etiqueta} max={max} ticks={Array.from({ length: max + 1 }, (_, i) => i)} formato={t => (t === 0 ? '0' : fmtCompacto(10 ** t))} eje={`${etiqueta} por publicación`}
          filas={filas.map(f => { const [forma, color] = DIMS[dim].estilo(f.g); return { key: f.g, label: nom(dim, f.g), glifo: forma, color, valor: fmtN(Math.round(f.mediana)), aria: `${nom(dim, f.g)}: mediana ${fmtN(Math.round(f.mediana))}`, marcas: [{ valor: log(f.mediana), ic: [log(f.q1), log(f.q3)], forma, color }], detalle: <p><strong>{nom(dim, f.g)}</strong>: mediana {fmtN(Math.round(f.mediana))}; la mitad central, de {fmtN(Math.round(f.q1))} a {fmtN(Math.round(f.q3))}. {fmtN(f.n)} publicaciones.</p> } })} />
      )}
    </Figura>
  )
}

const POR_PAGINA = 20
function ListaPublicaciones({ posts, pubs, textos }) {
  const [q, setQ] = useState('')
  const [orden, setOrden] = useState('inter')
  const [pagina, setPagina] = useState(0)
  const [registro, setRegistro] = useState(null)
  useEffect(() => setPagina(0), [posts, q, orden])
  // El registro hace falta para reconocer el enlace de un anuncio: se baja recién al pegar algo con un ID.
  useEffect(() => { if (/\d{8,}/.test(q) && !registro) cargarRegistro().then(setRegistro, () => {}) }, [q, registro])
  const enlace = q ? reconocerEnlace(q, registro, pubs) : null
  const lista = useMemo(() => {
    const t = q.trim().toLowerCase()
    const l = !t || enlace ? posts : posts.filter(p => p.cuenta?.toLowerCase().includes(t) || textos[p.i]?.toLowerCase().includes(t))
    const por = { inter: (a, b) => (b.c1 || 0) - (a.c1 || 0), anuncios: (a, b) => b.nAnuncios - a.nAnuncios, nuevas: (a, b) => b.fecha.localeCompare(a.fecha), viejas: (a, b) => a.fecha.localeCompare(b.fecha) }[orden]
    return [...l].sort(por)
  }, [posts, q, orden, textos, enlace])
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA))
  return (
    <div>
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2 mb-3">
        <Campo etiqueta="Buscar por cuenta o texto; también podés pegar el enlace de una publicación o el ID de un anuncio" className="flex-1 basis-80"><input type="search" className="campo w-full" value={q} onChange={e => setQ(e.target.value)} /></Campo>
        <Lista etiqueta="Orden" valor={orden} onChange={setOrden} vacio={null} opciones={[{ value: 'inter', label: 'Más reacciones o me gusta' }, { value: 'anuncios', label: 'Más anuncios' }, { value: 'nuevas', label: 'Más recientes' }, { value: 'viejas', label: 'Más antiguas' }]} />
      </div>
      {enlace && <p className="mb-3"><BotonFicha ver={enlace} className="boton">Abrir la ficha de ese {enlace.startsWith('a:') ? 'anuncio' : 'posteo'}</BotonFicha></p>}
      <ul className="border-t-2 border-ucu">
        {lista.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA).map(p => (
          <li key={p.clave} className="border-b border-linea py-3 grid md:grid-cols-[12rem_minmax(0,1fr)_14rem] gap-x-6 gap-y-1">
            <div className="text-sm min-w-0"><p className="font-semibold [overflow-wrap:anywhere]">{p.cuenta || 'Cuenta sin nombre'}</p><p className="text-suave">{RED[p.red]} · {fmtFecha(p.fecha)} · {MEDIO[p.medio]}</p><p className="text-suave flex items-center gap-1.5"><Glifo forma={ESTILO.partido[p.partido][0]} color={ESTILO.partido[p.partido][1]} size={9} />{p.partido}</p></div>
            <div className="text-sm min-w-0"><p className="leading-relaxed [overflow-wrap:anywhere]">{textos[p.i] || 'Sin texto'}</p><p className="mt-1 flex flex-wrap gap-x-3 text-suave">{categoriasDe(p).map(c => <span key={c.key} className="inline-flex items-center gap-1"><Glifo forma={c.glifo} color={c.color} size={9} />{c.label}</span>)}</p></div>
            <div className="text-sm min-w-0">
              <p className="tabular-nums flex flex-wrap gap-x-3">{CONTADORES[p.red].map(([k, l]) => p[k] != null && <span key={k} className="whitespace-nowrap"><strong>{fmtN(p[k])}</strong> {l}</span>)}</p>
              <p className="mt-1"><BotonFicha ver={`p:${p.clave}`}>Ver {p.nAnuncios === 1 ? 'el anuncio' : `los ${fmtN(p.nAnuncios)} anuncios`} que la {p.nAnuncios === 1 ? 'impulsó' : 'impulsaron'}</BotonFicha></p>
              <p><a className="enlace inline-flex items-center gap-1" href={urlPublicacion(p)} target="_blank" rel="noopener noreferrer">Abrir en {RED[p.red]}<ExternalLink className="size-3.5" aria-hidden /><span className="sr-only"> (otra pestaña)</span></a> <span className="text-suave">· vínculo {p.vinculo}</span></p>
            </div>
          </li>
        ))}
      </ul>
      {!lista.length && <p className="py-6">No hay publicaciones con esa búsqueda.</p>}
      <div className="flex flex-wrap items-center gap-4 mt-3 text-sm">
        <span className="tabular-nums">{lista.length ? `${fmtN(pagina * POR_PAGINA + 1)} a ${fmtN(Math.min((pagina + 1) * POR_PAGINA, lista.length))} de ${fmtN(lista.length)}` : '0'} publicaciones</span>
        <button type="button" className="boton" disabled={!pagina} onClick={() => setPagina(x => x - 1)}>Anterior</button>
        <button type="button" className="boton" disabled={pagina >= paginas - 1} onClick={() => setPagina(x => x + 1)}>Siguiente</button>
      </div>
    </div>
  )
}

export default function PagePublicaciones() {
  const [filtros, set] = useFiltros()
  const [red, setRed] = useParam('red', '', ['fb', 'ig'])
  const [vinc, setVinc] = useParam('vinculo', '', ['seguro'])
  const [dimC, setDimC] = useState('partido')
  const [dimI, setDimI] = useState('partido')
  const [redI, setRedI] = useState('fb')
  const [metrica, setMetrica] = useState('c1')
  const { datos, error, reintentar } = useDatos(cargarTodo)
  const r = useMemo(() => {
    if (!datos) return null
    const op = { ignorar: ['depto', 'formato'] }
    const base = aplicarFiltros(datos[1].filas, filtros, op), anuncios = aplicarFiltros(datos[0].anuncios, filtros, op)
    const posts = aplicarFiltros(datos[0].publicaciones.filter(p => p.nCorpus > 0), filtros, op).filter(p => (!red || p.red === red) && (!vinc || p.vinculo === vinc))
    return { base, anuncios, posts, n: anuncios.filter(a => vinculado(a, red, !!vinc)).length }
  }, [datos, filtros, red, vinc])
  const redV = red || redI
  const med = (x) => mediana(r.posts.filter(p => p.red === x).map(p => p.c1).filter(v => v != null))
  return (
    <>
      <EncabezadoPagina titulo="Publicaciones: qué impulsó cada anuncio">
        Muchos anuncios difunden una publicación que la cuenta ya había hecho. Acá se ve cuál y cuánta interacción tuvo. El vínculo se infiere por el texto (misma cuenta, mismo texto, fecha compatible) y los contadores
        suman interacción orgánica y paga. <Enlace pagina="metodologia" ancla="publicaciones">Cómo se hizo</Enlace>.
      </EncabezadoPagina>
      <BarraFiltros filtros={filtros} set={set} con={CON} n={r?.posts.length} unidad="publicaciones" activo={!!red || !!vinc} limpiarExtra={() => { setRed(''); setVinc('') }}>
        <Lista etiqueta="Red" valor={red} onChange={setRed} vacio="Ambas" opciones={[{ value: 'fb', label: 'Facebook' }, { value: 'ig', label: 'Instagram' }]} />
        <Lista etiqueta="Vínculo" valor={vinc} onChange={setVinc} vacio="Seguro y probable" opciones={[{ value: 'seguro', label: 'Solo seguro' }]} />
      </BarraFiltros>
      {error ? <ErrorDatos error={error} reintentar={reintentar} /> : !r ? <Cargando /> : !r.base.length || !r.posts.length ? <SinResultados que="publicaciones" onLimpiar={() => { set(FILTROS_VACIOS); setRed(''); setVinc('') }} /> : (
        <>
          <div className="contenedor pt-7 pb-2">
            <Cifras items={[
              { valor: `${fmtN(r.n)} de ${fmtN(r.base.length)}`, label: 'anuncios vinculados a su publicación', nota: fmtPct(r.n / r.base.length) },
              { valor: fmtN(r.posts.length), label: 'publicaciones impulsadas', nota: `${fmtN(r.posts.filter(p => p.red === 'fb').length)} en Facebook, ${fmtN(r.posts.filter(p => p.red === 'ig').length)} en Instagram` },
              ...(red !== 'ig' ? [{ valor: fmtN(Math.round(med('fb').mediana)), label: 'reacciones por publicación en Facebook', nota: 'mediana' }] : []),
              ...(red !== 'fb' ? [{ valor: fmtN(Math.round(med('ig').mediana)), label: 'me gusta por publicación en Instagram', nota: 'mediana' }] : []),
            ]} />
            <p className="mt-4 text-xs text-suave">Publicaciones del {fmtFecha(datos[0].periodo[0])} al {fmtFecha(datos[0].periodo[1])}. Contadores capturados hasta el {fmtFecha(datos[0].capturaHasta)}; vínculo calculado el {fmtFecha(datos[0].vinculoCalculado)}. La captura sigue en curso.</p>
          </div>
          <Seccion id="lista" titulo="Las publicaciones y sus anuncios"><ListaPublicaciones posts={r.posts} pubs={datos[0]} textos={datos[2]} /></Seccion>
          <Seccion id="interaccion" titulo="Interacción">
            <FiguraInteraccion posts={r.posts} red={redV} metrica={metrica} dim={dimI} control={
              <div className="flex flex-wrap gap-x-6 gap-y-1">
                {!red && <Opciones etiqueta="Red" valor={redI} onChange={setRedI} opciones={[{ value: 'fb', label: 'Facebook' }, { value: 'ig', label: 'Instagram' }]} />}
                <Opciones etiqueta="Contador" valor={metrica} onChange={setMetrica} opciones={CONTADORES[redV].map(([value, l]) => ({ value, label: l[0].toUpperCase() + l.slice(1) }))} />
                <Opciones etiqueta="Agrupar por" valor={dimI} onChange={setDimI} opciones={opcionesDim} />
              </div>} />
          </Seccion>
          <Seccion id="cobertura" titulo="Cobertura del vínculo">
            <FiguraCobertura anuncios={r.anuncios} base={r.base} red={red} seguro={!!vinc} dim={dimC} control={<Opciones etiqueta="Agrupar por" valor={dimC} onChange={setDimC} opciones={opcionesDim} />} />
          </Seccion>
        </>
      )}
    </>
  )
}
