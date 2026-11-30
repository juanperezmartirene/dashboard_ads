// Clasificación: los seis tipos de mensaje en el corpus analítico de la tesis v24 (N = 20.029). Solo datos: la lectura
// de los resultados está en Informe. Todo se calcula en el navegador.
import { useMemo, useState } from 'react'
import { CATEGORIAS, CAT_POR_KEY, ALCANCES, ESTILO, ETAPAS, FORMATOS, FORMATO_LABEL, PARTIDOS } from '@/data/categorias'
import { aplicarFiltros, FILTROS_VACIOS } from '@/data/filters'
import { cargarClasificacion, cargarCorreccion, cargarEjemplos, useDatos } from '@/data/proyecto'
import { contarMensajes } from '@/data/agregados'
import { fmtFecha, fmtN, fmtPct, fmtUsd, prevalenciaCorregida, wilson } from '@/data/estadistica'
import { useFiltros, useParam } from '@/hooks/useUrlState'
import { BarraFiltros, Cargando, EncabezadoPagina, Enlace, ErrorDatos, Opciones, Seccion, SinResultados } from './layout'
import { Figura, Glifo, GraficoFilas, GraficoLineas, Leyenda, ticksPct } from './graficos'
import { BotonFicha } from './Ficha'

export const FUENTE_CLASIF = 'Biblioteca de Anuncios de Meta; clasificación automática propia (modelo final, noviembre de 2026)'
const CON = ['etapa', 'alcance', 'formato']
const CORREGIDAS = ['advocacy', 'image']
const MIN_MES = 30
export const DIMENSIONES = {
  etapa: { label: 'Etapa', valores: ETAPAS }, partido: { label: 'Partido', valores: PARTIDOS },
  alcance: { label: 'Alcance', valores: ALCANCES }, formato: { label: 'Formato', valores: FORMATOS, nombre: FORMATO_LABEL },
}
const nom = (dim, v) => DIMENSIONES[dim].nombre?.[v] ?? v
export const cargarTodo = () => Promise.all([cargarClasificacion(), cargarCorreccion(), cargarEjemplos()])
const p2 = (x) => +(x * 100).toFixed(2)

// La corrección por el error del modelo usa las tasas medidas en la prueba, que es casi toda de videos (193 de 209). En las
// piezas sin video el error es otro (aplicadas a todo el corpus, darían Imagen = 0 %), así que se corrige solo sobre los
// videos de lo que se está mirando, y solo si hay al menos MIN_VIDEOS.
const MIN_VIDEOS = 100
export function prevalencia(filas, correccion) {
  const { n, k } = contarMensajes(filas)
  const videos = filas.filter(f => f.formato === 'video')
  const kv = videos.length >= MIN_VIDEOS ? contarMensajes(videos).k : null
  return CATEGORIAS.map((c, i) => {
    const q = k[i] / n
    const qv = kv ? kv[i] / videos.length : null
    const corr = kv && CORREGIDAS.includes(c.key) ? { ...prevalenciaCorregida(qv, correccion.categorias[c.key]), qv, nv: videos.length } : null
    return { c, k: k[i], n, q, ic: wilson(k[i], n), corr, mejor: q }
  })
}

export function FiguraPrevalencia({ filas, correccion, sel, onSel }) {
  const p = useMemo(() => prevalencia(filas, correccion).sort((a, b) => b.mejor - a.mejor), [filas, correccion])
  return (
    <Figura titulo="Porcentaje de anuncios con cada tipo de mensaje" fuente={FUENTE_CLASIF} n={filas.length}
      nota="Un anuncio puede tener varios tipos, por eso no suman 100. Las rayas son intervalos de confianza al 95 %. La forma llena es lo que marcó el modelo en todos los anuncios. En Promoción e Imagen, que el modelo marca de más, la hueca es la estimación corregida por su error, solo en los anuncios con video: el error se midió casi solo con videos y en las otras piezas es distinto."
      datos={{ nombre: 'tipos_de_mensaje', columnas: ['Tipo de mensaje', 'Anuncios que marcó el modelo', '% que marcó el modelo', 'IC 95 % inf.', 'IC 95 % sup.', 'Anuncios con video', '% que marcó el modelo en los videos', '% corregido en los videos', 'Corregido inf.', 'Corregido sup.'], filas: () => p.map(x => [x.c.label, x.k, p2(x.q), p2(x.ic[0]), p2(x.ic[1]), ...(x.corr ? [x.corr.nv, p2(x.corr.qv), p2(x.corr.valor), p2(x.corr.ic[0]), p2(x.corr.ic[1])] : ['', '', '', '', ''])]) }}>
      <Leyenda items={[{ label: 'Lo que marcó el modelo, todos los anuncios', color: '#374151' }, { label: 'Corregida, solo anuncios con video (Promoción e Imagen)', color: '#374151', hueco: true }]} />
      <GraficoFilas etiqueta="Porcentaje por tipo de mensaje" eje="% de los anuncios" seleccionada={sel} onSeleccionar={onSel}
        filas={p.map(({ c, k, n, q, ic, corr, mejor }) => ({
          key: c.key, label: c.label, glifo: c.glifo, color: c.color, valor: fmtPct(mejor, 1), aria: `${c.label}: ${fmtPct(mejor, 1)}`,
          marcas: corr ? [{ key: 'm', valor: q, ic, forma: c.glifo, color: c.color }, { key: 'c', valor: corr.valor, ic: corr.ic, forma: c.glifo, color: c.color, hueco: true }] : [{ key: 'm', valor: q, ic, forma: c.glifo, color: c.color }],
          detalle: corr
            ? <p><strong>{c.label}</strong>: el modelo la marcó en {fmtN(k)} de {fmtN(n)} anuncios ({fmtPct(q, 1)}). En los {fmtN(corr.nv)} anuncios con video la marcó en {fmtPct(corr.qv, 1)}; corregida por su error, {fmtPct(corr.valor, 1)} (entre {fmtPct(corr.ic[0])} y {fmtPct(corr.ic[1])}).</p>
            : <p><strong>{c.label}</strong>: {fmtN(k)} de {fmtN(n)} anuncios, {fmtPct(q, 1)} (entre {fmtPct(ic[0], 1)} y {fmtPct(ic[1], 1)}).</p>,
        }))} />
    </Figura>
  )
}

export function FiguraMezcla({ filas, dim, control, sel, onSel, nota }) {
  const D = DIMENSIONES[dim]
  const grupos = useMemo(() => D.valores.map(v => ({ v, ...contarMensajes(filas.filter(r => r[dim] === v)) })).filter(g => g.n), [filas, dim, D])
  const max = Math.min(1, Math.ceil(Math.max(0.3, ...grupos.flatMap(g => g.k.map(k => wilson(k, g.n)[1]))) * 10) / 10)
  const total = (i) => grupos.reduce((s, g) => s + g.k[i], 0)
  const orden = CATEGORIAS.map((c, i) => ({ c, i })).sort((a, b) => total(b.i) - total(a.i))
  return (
    <Figura titulo={`Tipos de mensaje por ${D.label.toLowerCase()}`} fuente={FUENTE_CLASIF} n={grupos.reduce((s, g) => s + g.n, 0)} control={control}
      nota={nota || `Porcentaje que marcó el modelo, sin corregir; rayas: intervalos de confianza al 95 %. En este gráfico no se aplica el filtro de ${D.label.toLowerCase()}.`}
      datos={{ nombre: `tipos_de_mensaje_por_${dim}`, columnas: [D.label, 'Tipo de mensaje', 'Anuncios con el tipo', 'Anuncios del grupo', '%', 'IC 95 % inf.', 'IC 95 % sup.', 'Puesto en el grupo'], filas: () => grupos.flatMap(g => CATEGORIAS.map((c, i) => { const [a, b] = wilson(g.k[i], g.n); return [nom(dim, g.v), c.label, g.k[i], g.n, p2(g.k[i] / g.n), p2(a), p2(b), 1 + g.k.filter(x => x > g.k[i]).length] })) }}>
      <Leyenda items={grupos.map(g => ({ label: `${nom(dim, g.v)} (${fmtN(g.n)})`, forma: ESTILO[dim][g.v][0], color: ESTILO[dim][g.v][1] }))} />
      <GraficoFilas etiqueta={`Tipos de mensaje por ${D.label.toLowerCase()}`} max={max} ticks={ticksPct(max)} eje="% de los anuncios de cada grupo" seleccionada={sel} onSeleccionar={onSel}
        filas={orden.map(({ c, i }) => {
          const vs = grupos.map(g => ({ g, p: g.k[i] / g.n, ic: wilson(g.k[i], g.n), puesto: 1 + g.k.filter(x => x > g.k[i]).length }))
          return {
            key: c.key, label: c.label, glifo: c.glifo, color: c.color, valor: '', aria: `${c.label}: ${vs.map(v => `${nom(dim, v.g.v)} ${fmtPct(v.p, 1)}`).join(', ')}`,
            marcas: vs.map(v => ({ key: v.g.v, valor: v.p, ic: v.ic, forma: ESTILO[dim][v.g.v][0], color: ESTILO[dim][v.g.v][1] })),
            detalle: (
              <table className="w-full">
                <caption className="text-left font-semibold">{c.label}</caption>
                <thead className="text-suave text-xs"><tr><th scope="col" className="text-left font-normal">Grupo</th><th scope="col" className="text-right font-normal">%</th><th scope="col" className="text-right font-normal">IC 95 %</th><th scope="col" className="text-right font-normal">Puesto</th></tr></thead>
                <tbody>{vs.map(v => <tr key={v.g.v}><th scope="row" className="text-left font-normal">{nom(dim, v.g.v)}</th><td className="text-right">{fmtPct(v.p, 1)}</td><td className="text-right">{Math.round(v.ic[0] * 100)}–{Math.round(v.ic[1] * 100)}</td><td className="text-right">{v.puesto}.º</td></tr>)}</tbody>
              </table>
            ),
          }
        })} />
    </Figura>
  )
}

function Evolucion({ filas, meses, sel, onSel }) {
  const [todas, setTodas] = useState('paneles')
  const porMes = useMemo(() => meses.map(m => contarMensajes(filas.filter(r => r.mes === m))), [filas, meses])
  const x = meses.map(m => `${m}-15`)
  const serie = (i) => porMes.map(m => (m.n >= MIN_MES ? m.k[i] / m.n : null))
  const lectura = (i) => (j) => (porMes[j].n ? `${fmtPct(porMes[j].k[i] / porMes[j].n)} de ${fmtN(porMes[j].n)}` : 'sin anuncios')
  const ver = sel ? CATEGORIAS.filter(c => c.key === sel) : CATEGORIAS
  return (
    <Figura titulo="Tipos de mensaje por mes" fuente={FUENTE_CLASIF} n={filas.length}
      control={<Opciones etiqueta="Escala de los paneles" valor={todas} onChange={setTodas} opciones={[{ value: 'paneles', label: 'Escala propia' }, { value: 'comun', label: 'Escala común' }]} />}
      nota={`Porcentaje de los anuncios que empezaron a circular ese mes. Los meses con menos de ${MIN_MES} anuncios no se dibujan. Las líneas punteadas marcan las elecciones.`}
      datos={{ nombre: 'tipos_de_mensaje_por_mes', columnas: ['Mes', 'Anuncios', ...CATEGORIAS.map(c => `${c.label} (%)`)], filas: () => meses.map((m, j) => [m, porMes[j].n, ...CATEGORIAS.map((_, i) => (porMes[j].n ? p2(porMes[j].k[i] / porMes[j].n) : ''))]) }}>
      <div className={`grid gap-x-8 gap-y-5 ${sel ? '' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
        {ver.map(c => {
          const i = CATEGORIAS.indexOf(c)
          return (
            <div key={c.key} className="min-w-0">
              <button type="button" aria-pressed={sel === c.key} onClick={() => onSel(sel === c.key ? '' : c.key)} className="flex items-center gap-1.5 text-sm font-semibold min-h-[1.75rem] hover:underline"><Glifo forma={c.glifo} color={c.color} size={11} />{c.label}</button>
              <GraficoLineas compacto={!sel} alto={sel ? 260 : 130} etiqueta={`${c.label}, porcentaje por mes`} x={x} max={todas === 'comun' ? 1 : undefined} formato={v => `${Math.round(v * 100)} %`}
                fechaLarga={f => fmtFecha(f, true)} series={[{ key: c.key, label: c.label, color: c.color, valores: serie(i), lectura: lectura(i) }]} />
            </div>
          )
        })}
      </div>
    </Figura>
  )
}

const TONO = (v) => `rgb(${[239, 244, 250].map((a, i) => Math.round(a + ([15, 38, 80][i] - a) * v)).join(',')})`
function Combinaciones({ filas, sel, onSel }) {
  const [celda, setCelda] = useState(null)
  const { n, k } = contarMensajes(filas)
  const m = useMemo(() => {
    const t = CATEGORIAS.map(() => new Array(6).fill(0))
    filas.forEach(r => CATEGORIAS.forEach((a, i) => { if ((r.mask >> a.bit) & 1) CATEGORIAS.forEach((b, j) => { if ((r.mask >> b.bit) & 1) t[i][j]++ }) }))
    return t
  }, [filas])
  const cant = useMemo(() => {
    const d = new Array(7).fill(0)
    filas.forEach(r => { let s = 0; for (let i = 0; i < 6; i++) s += (r.mask >> i) & 1; d[s]++ })
    return d
  }, [filas])
  return (
    <div className="grid lg:grid-cols-5 gap-x-10 gap-y-8">
      <div className="lg:col-span-3 min-w-0">
        <Figura titulo="Tipos de mensaje que aparecen juntos" fuente={FUENTE_CLASIF} n={n} nota="De los anuncios con el tipo de la fila, qué porcentaje tiene también el de la columna. Las filas no suman 100."
          datos={{ nombre: 'tipos_de_mensaje_juntos', columnas: ['Si tiene', 'También tiene', 'Anuncios con ambos', 'Anuncios con el primero', '%'], filas: () => CATEGORIAS.flatMap((a, i) => CATEGORIAS.map((b, j) => [a.label, b.label, m[i][j], k[i], k[i] ? p2(m[i][j] / k[i]) : '']).filter((_, j) => j !== i)) }}>
          <table className="w-full text-sm border-separate table-fixed" style={{ borderSpacing: 2 }}>
            <thead><tr><th scope="col" className="w-[3.6rem] sm:w-40"><span className="sr-only">Si tiene</span></th>{CATEGORIAS.map(c => <th key={c.key} scope="col" className="font-normal pb-1 text-xs sm:text-sm"><span className="flex flex-col items-center gap-0.5"><Glifo forma={c.glifo} color={c.color} size={10} /><abbr title={c.label} className="no-underline">{c.corto}</abbr></span></th>)}</tr></thead>
            <tbody>
              {CATEGORIAS.map((a, i) => (
                <tr key={a.key} className={sel === a.key ? 'font-semibold' : ''}>
                  <th scope="row" className="text-left font-normal"><button type="button" aria-pressed={sel === a.key} aria-label={a.label} onClick={() => onSel(sel === a.key ? '' : a.key)} className="inline-flex items-center gap-1 min-h-[2rem] hover:underline text-left text-xs sm:text-sm"><Glifo forma={a.glifo} color={a.color} size={10} /><span className="sm:hidden">{a.corto}</span><span className="hidden sm:inline">{a.label}</span></button></th>
                  {CATEGORIAS.map((b, j) => {
                    if (i === j) return <td key={b.key} className="bg-tenue" />
                    const v = k[i] ? m[i][j] / k[i] : 0
                    return <td key={b.key} tabIndex={0} aria-label={`De los anuncios con ${a.label}, ${fmtPct(v)} también tiene ${b.label}`} onMouseEnter={() => setCelda([i, j])} onFocus={() => setCelda([i, j])} onClick={() => setCelda([i, j])} className="h-9 text-center tabular-nums" style={{ backgroundColor: TONO(v), color: v > 0.61 ? '#fff' : '#000' }}>{Math.round(v * 100)}</td>
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-sm min-h-[2.6rem]" aria-live="polite">{celda && k[celda[0]] > 0 && <>De los {fmtN(k[celda[0]])} anuncios con {CATEGORIAS[celda[0]].label}, {fmtN(m[celda[0]][celda[1]])} ({fmtPct(m[celda[0]][celda[1]] / k[celda[0]])}) también tienen {CATEGORIAS[celda[1]].label}.</>}</p>
        </Figura>
      </div>
      <div className="lg:col-span-2 min-w-0">
        <Figura titulo="Cuántos tipos de mensaje tiene cada anuncio" fuente={FUENTE_CLASIF} n={n} datos={{ nombre: 'cantidad_de_tipos', columnas: ['Tipos de mensaje', 'Anuncios', '%'], filas: () => cant.map((v, i) => [i, v, p2(v / n)]) }}>
          <GraficoFilas etiqueta="Cantidad de tipos por anuncio" max={Math.max(0.5, Math.ceil(Math.max(...cant) / n * 4) / 4)} ticks={[0, 0.25, 0.5, 0.75, 1].filter(t => t <= Math.max(0.5, Math.ceil(Math.max(...cant) / n * 4) / 4))}
            filas={cant.map((v, i) => ({ i, v })).filter(x => x.v > 0).map(({ i, v }) => ({ key: i, label: i === 0 ? 'Ninguno' : i === 1 ? '1 tipo' : `${i} tipos`, color: '#3D6FA8', barra: v / n, valor: fmtPct(v / n, 1), aria: `${i}: ${fmtPct(v / n, 1)}`, detalle: <p>{fmtN(v)} de {fmtN(n)} anuncios</p> }))} />
        </Figura>
      </div>
    </div>
  )
}

export function FiguraGasto({ filas, sel, onSel }) {
  const total = filas.reduce((s, r) => s + r.gasto, 0)
  const d = CATEGORIAS.map(c => {
    const con = filas.filter(r => (r.mask >> c.bit) & 1)
    const g = con.reduce((s, r) => s + r.gasto, 0)
    return { c, g, pg: g / total, pa: con.length / filas.length, n: con.length }
  }).sort((a, b) => b.pg - a.pg)
  return (
    <Figura titulo="Porcentaje del gasto que va a anuncios con cada tipo de mensaje" fuente={FUENTE_CLASIF} n={filas.length} nota="Gasto estimado: punto medio del rango que informa Meta, en dólares. Un anuncio con varios tipos cuenta en cada uno, por eso no suman 100. Usa los tipos que marcó el modelo, sin corregir."
      datos={{ nombre: 'gasto_por_tipo_de_mensaje', columnas: ['Tipo de mensaje', 'Gasto (US$)', '% del gasto', 'Anuncios', '% de los anuncios'], filas: () => d.map(x => [x.c.label, Math.round(x.g), p2(x.pg), x.n, p2(x.pa)]) }}>
      <Leyenda items={[{ label: '% del gasto', color: '#374151' }, { label: '% de los anuncios', color: '#6B7280', hueco: true }]} />
      <GraficoFilas etiqueta="Gasto por tipo de mensaje" eje="% del total" seleccionada={sel} onSeleccionar={onSel}
        filas={d.map(x => ({ key: x.c.key, label: x.c.label, glifo: x.c.glifo, color: x.c.color, valor: fmtPct(x.pg), aria: `${x.c.label}: ${fmtPct(x.pg)} del gasto, ${fmtPct(x.pa)} de los anuncios`, marcas: [{ key: 'a', valor: x.pa, forma: x.c.glifo, color: '#6B7280', hueco: true }, { key: 'g', valor: x.pg, forma: x.c.glifo, color: x.c.color }], detalle: <p><strong>{x.c.label}</strong>: {fmtPct(x.pg, 1)} del gasto ({fmtUsd(x.g)} de {fmtUsd(total)}) y {fmtPct(x.pa, 1)} de los anuncios ({fmtN(x.n)}).</p> }))} />
    </Figura>
  )
}

export default function PageClasificacion() {
  const [filtros, set] = useFiltros()
  const [dim, setDim] = useParam('comparar', 'etapa', Object.keys(DIMENSIONES))
  const { datos, error, reintentar } = useDatos(cargarTodo)
  const sel = filtros.cat
  const onSel = (k) => set({ cat: k })
  const base = useMemo(() => (datos ? aplicarFiltros(datos[0].filas, filtros, { ignorar: ['cat', 'depto'] }) : []), [datos, filtros])
  const sinDim = useMemo(() => (datos ? aplicarFiltros(datos[0].filas, filtros, { ignorar: ['cat', 'depto', dim] }) : []), [datos, filtros, dim])
  return (
    <>
      <EncabezadoPagina titulo="Clasificación: qué dicen los anuncios">
        Cada anuncio se clasificó en seis tipos de mensaje, que pueden combinarse. Clasificación automática del modelo final (noviembre de 2026) sobre {fmtN(datos?.[0].n ?? 11871)} anuncios:
        los del registro sin la muestra codificada a mano, los que no tienen texto y los excluidos. <Enlace pagina="metodologia" ancla="codificacion">Cómo se hizo</Enlace>.
      </EncabezadoPagina>
      <BarraFiltros filtros={filtros} set={set} con={[...CON, 'cat']} n={datos ? base.length : null} unidad="anuncios clasificados" />
      {error ? <ErrorDatos error={error} reintentar={reintentar} /> : !datos ? <Cargando /> : (
        <>
          <Seccion id="tipos" titulo="Los seis tipos de mensaje">
            <dl className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-10">
              {CATEGORIAS.map(c => {
                const e = datos[2][c.key]
                return (
                  <div key={c.key} className={`border-t py-3 ${sel === c.key ? 'border-t-2 border-ucu bg-tenue' : 'border-linea'}`}>
                    <dt><button type="button" aria-pressed={sel === c.key} onClick={() => onSel(sel === c.key ? '' : c.key)} className="flex items-center gap-2 font-semibold text-ucu min-h-[1.75rem] hover:underline"><Glifo forma={c.glifo} color={c.color} size={13} />{c.label}</button></dt>
                    <dd className="text-sm leading-relaxed">{c.definicion}
                      <span className="block mt-1.5 text-suave">Ejemplo: «{e.texto}» <BotonFicha ver={`a:${e.id}`} className="enlace">{e.cuenta}</BotonFicha></span>
                    </dd>
                  </div>
                )
              })}
            </dl>
            {sel && <p className="mt-2 text-sm">Resaltado en los gráficos: <strong>{CAT_POR_KEY[sel].label}</strong>. <Enlace pagina="home" ancla="datos">Ver esos anuncios en el registro</Enlace> o <Enlace pagina="publicaciones">sus publicaciones</Enlace>.</p>}
          </Seccion>
          {!base.length ? <SinResultados onLimpiar={() => set(FILTROS_VACIOS)} /> : (
            <>
              <Seccion id="cuanto" titulo="Cuánto aparece cada uno"><FiguraPrevalencia filas={base} correccion={datos[1]} sel={sel} onSel={onSel} /></Seccion>
              <Seccion id="comparar" titulo="Por etapa, partido, alcance y formato">
                <FiguraMezcla filas={sinDim} dim={dim} sel={sel} onSel={onSel} control={<Opciones etiqueta="Comparar por" valor={dim} onChange={setDim} opciones={Object.entries(DIMENSIONES).map(([value, d]) => ({ value, label: d.label }))} />} />
              </Seccion>
              <Seccion id="tiempo" titulo="Mes a mes"><Evolucion filas={base} meses={datos[0].meses} sel={sel} onSel={onSel} /></Seccion>
              <Seccion id="juntos" titulo="Combinaciones"><Combinaciones filas={base} sel={sel} onSel={onSel} /></Seccion>
              <Seccion id="gasto" titulo="Gasto"><FiguraGasto filas={base} sel={sel} onSel={onSel} /></Seccion>
            </>
          )}
        </>
      )}
    </>
  )
}
