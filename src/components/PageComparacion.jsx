// Comparación: dos conjuntos de anuncios (A y B) sobre los mismos ejes.
import { useMemo } from 'react'
import { aplicarFiltros, FILTROS_VACIOS, hayFiltros } from '@/data/filters'
import { cargarRegistro, useDatos } from '@/data/proyecto'
import { contarMensajes, METRICAS, porDepartamento, porGrupo, porSemana, totales } from '@/data/agregados'
import { CATEGORIAS, CAT_POR_KEY, FORMATO_LABEL, PARTIDOS } from '@/data/categorias'
import { fmtCompacto, fmtFecha, fmtMetrica, fmtMetricaCorta, fmtN, fmtPct, fmtUsd, wilson } from '@/data/estadistica'
import { useFiltros, useParam } from '@/hooks/useUrlState'
import { BarraFiltros, Cargando, EncabezadoPagina, ErrorDatos, Opciones, Seccion } from './layout'
import { Figura, GraficoFilas, GraficoLineas, Leyenda, LeyendaLineas, ticksPct } from './graficos'
import { CON_INICIO, FUENTE_BIBLIOTECA } from './PageInicio'
import { FUENTE_CLASIF } from './PageClasificacion'

const A = { forma: 'circulo', color: '#173363' }, B = { forma: 'rombo', color: '#C05600' }
const describir = (f) => [...f.partido, f.etapa, f.alcance, f.depto, f.formato && FORMATO_LABEL[f.formato], f.cat && CAT_POR_KEY[f.cat].label].filter(Boolean).join(', ') || 'todos los anuncios'

function Pares({ datos, max, formato = fmtPct, etiqueta, eje }) {
  const m = max || Math.min(1, Math.ceil(Math.max(0.1, ...datos.flatMap(d => [d.a, d.b, d.icA?.[1] || 0, d.icB?.[1] || 0])) * 10) / 10)
  return (
    <GraficoFilas etiqueta={etiqueta} max={m} ticks={ticksPct(m)} eje={eje}
      filas={datos.map(d => ({
        key: d.g, label: d.label || d.g, valor: `${formato(d.a)} | ${formato(d.b)}`, aria: `${d.label || d.g}: A ${formato(d.a)}, B ${formato(d.b)}`,
        marcas: [{ key: 'a', valor: d.a || 0, ic: d.icA, ...A }, { key: 'b', valor: d.b || 0, ic: d.icB, ...B }],
        detalle: <p><strong>{d.label || d.g}</strong>. A: {d.leeA || formato(d.a)}. B: {d.leeB || formato(d.b)}.</p>,
      }))} />
  )
}

export default function PageComparacion() {
  const [fa, setA] = useFiltros()
  const [fb, setB] = useFiltros('b_')
  const [metrica, setMetrica] = useParam('medida', 'anuncios', METRICAS.map(m => m.value))
  const { datos, error, reintentar } = useDatos(cargarRegistro)
  const a = useMemo(() => (datos ? aplicarFiltros(datos.filas, fa) : []), [datos, fa])
  const b = useMemo(() => (datos ? aplicarFiltros(datos.filas, fb) : []), [datos, fb])
  const leyenda = [{ label: `A: ${describir(fa)} (${fmtN(a.length)})`, ...A }, { label: `B: ${describir(fb)} (${fmtN(b.length)})`, ...B }]
  const nota = 'A, círculo azul; B, rombo naranja.'
  const parte = (campo, grupos, fn) => {
    const pa = fn(a), pb = fn(b)
    const ta = pa.reduce((s, x) => s + x.valor, 0), tb = pb.reduce((s, x) => s + x.valor, 0)
    return grupos.map((g, i) => ({ g, a: ta ? pa[i].valor / ta : 0, b: tb ? pb[i].valor / tb : 0, leeA: `${fmtMetrica(metrica, pa[i].valor)} (${fmtPct(ta ? pa[i].valor / ta : 0, 1)})`, leeB: `${fmtMetrica(metrica, pb[i].valor)} (${fmtPct(tb ? pb[i].valor / tb : 0, 1)})` }))
  }
  const csv = (nombre, d) => ({ nombre, columnas: ['Grupo', 'A (%)', 'B (%)'], filas: () => d.map(x => [x.label || x.g, +(x.a * 100).toFixed(2), +(x.b * 100).toFixed(2)]) })
  const contenido = () => {
    const ta = totales(a), tb = totales(b)
    const sa = porSemana(a, metrica), sb = porSemana(b, metrica)
    const ca = a.filter(f => f.mask >= 0), cb = b.filter(f => f.mask >= 0)
    const ka = contarMensajes(ca), kb = contarMensajes(cb)
    const mensajes = CATEGORIAS.map((c, i) => ({ g: c.key, label: c.label, a: ka.n ? ka.k[i] / ka.n : 0, b: kb.n ? kb.k[i] / kb.n : 0, icA: ka.n ? wilson(ka.k[i], ka.n) : null, icB: kb.n ? wilson(kb.k[i], kb.n) : null })).sort((x, y) => y.a + y.b - x.a - x.b)
    const partidos = parte('partido', PARTIDOS, x => porGrupo(x, 'partido', PARTIDOS, metrica))
    const deptosFn = x => porDepartamento(x, metrica)
    const deptos = parte('depto', porDepartamento(a, metrica).map(x => x.g), deptosFn).filter(d => d.a || d.b).sort((x, y) => y.a + y.b - x.a - x.b)
    const series = [{ key: 'a', label: 'A', color: A.color, valores: sa.filas.map(f => f.Total), lectura: i => fmtMetrica(metrica, sa.filas[i].Total) }, { key: 'b', label: 'B', color: B.color, guion: '7 3', valores: sb.filas.map(f => f.Total), lectura: i => fmtMetrica(metrica, sb.filas[i].Total) }]
    return (
      <>
        <div className="contenedor pt-7">
          <div className="overflow-x-auto"><table className="w-full max-w-3xl text-sm">
            <caption className="text-left font-semibold text-ucu pb-1">Totales</caption>
            <thead><tr className="border-t-2 border-ucu"><th scope="col" className="text-left py-1.5 font-normal text-suave">Medida</th><th scope="col" className="text-right font-normal">A: {describir(fa)}</th><th scope="col" className="text-right font-normal pl-4">B: {describir(fb)}</th></tr></thead>
            <tbody>
              {[['Anuncios', fmtN(ta.anuncios), fmtN(tb.anuncios)], ['Cuentas', fmtN(ta.cuentas), fmtN(tb.cuentas)], ['Gasto estimado', fmtUsd(ta.gasto), fmtUsd(tb.gasto)], ['Impresiones estimadas', fmtCompacto(ta.imp), fmtCompacto(tb.imp)], ['Impresiones por dólar', ta.impPorDolar ? fmtN(Math.round(ta.impPorDolar)) : '—', tb.impPorDolar ? fmtN(Math.round(tb.impPorDolar)) : '—'],
                ['Con publicación vinculada', fmtPct(a.length ? a.filter(f => f.fb != null || f.ig != null).length / a.length : NaN), fmtPct(b.length ? b.filter(f => f.fb != null || f.ig != null).length / b.length : NaN)]].map(([t, x, y]) => <tr key={t} className="border-t border-linea"><th scope="row" className="text-left font-normal py-1.5">{t}</th><td className="text-right font-semibold">{x}</td><td className="text-right font-semibold pl-4">{y}</td></tr>)}
            </tbody>
          </table></div>
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm"><span className="text-suave">Medir en</span><Opciones etiqueta="Medida de los gráficos" opciones={METRICAS} valor={metrica} onChange={setMetrica} /></div>
        </div>
        <Seccion id="semanas" titulo="Cuándo">
          <Figura titulo={`${METRICAS.find(m => m.value === metrica).label} por semana`} fuente={FUENTE_BIBLIOTECA} n={a.length + b.length} nota="Suma de los dos conjuntos en el N: un anuncio puede estar en ambos. Las líneas punteadas verticales marcan las elecciones." datos={{ nombre: 'comparacion_semanas', columnas: ['Semana del', 'A', 'B'], filas: () => sa.semanas.map((s, i) => [s, +sa.filas[i].Total.toFixed(2), +sb.filas[i].Total.toFixed(2)]) }}>
            <LeyendaLineas series={series} />
            <GraficoLineas etiqueta="A y B por semana" x={sa.semanas} series={series} formato={v => fmtMetricaCorta(metrica, v)} fechaLarga={(f, c) => (c ? fmtFecha(f, true) : `Semana del ${fmtFecha(f)}`)} />
          </Figura>
        </Seccion>
        <Seccion id="mensajes" titulo="Qué dicen">
          <Figura titulo="Porcentaje de anuncios con cada tipo de mensaje" fuente={FUENTE_CLASIF} n={ka.n + kb.n} unidad="anuncios clasificados (A + B)" nota={`${nota} Porcentaje que marcó el modelo, sin corregir; rayas: intervalos de confianza al 95 %. Solo anuncios clasificados (A: ${fmtN(ka.n)}; B: ${fmtN(kb.n)}).`} datos={csv('comparacion_mensajes', mensajes)}>
            <Leyenda items={leyenda} /><Pares datos={mensajes} etiqueta="Tipos de mensaje en A y B" eje="% de los anuncios" />
          </Figura>
        </Seccion>
        <Seccion id="reparto" titulo="Quién y dónde">
          <div className="grid lg:grid-cols-2 gap-x-10 gap-y-8">
            <Figura titulo="Reparto por partido" fuente={FUENTE_BIBLIOTECA} n={a.length + b.length} nota={nota} datos={csv('comparacion_partidos', partidos)}><Leyenda items={leyenda} /><Pares datos={partidos} etiqueta="Reparto por partido" eje="% del conjunto" /></Figura>
            <Figura titulo="Reparto por departamento" fuente={FUENTE_BIBLIOTECA} n={[...a, ...b].filter(f => f.depto !== 'Nacional').length} nota={`${nota} Sin los anuncios de alcance nacional.`} datos={csv('comparacion_departamentos', deptos)}><Leyenda items={leyenda} />{deptos.length ? <Pares datos={deptos} etiqueta="Reparto por departamento" eje="% del conjunto" /> : <p className="text-sm text-suave">Ningún anuncio de alcance departamental.</p>}</Figura>
          </div>
        </Seccion>
      </>
    )
  }
  return (
    <>
      <EncabezadoPagina titulo="Comparación de dos conjuntos de anuncios">Elegí filtros distintos para A y para B. Los gráficos usan los mismos ejes.</EncabezadoPagina>
      <BarraFiltros titulo="A" fija={false} filtros={fa} set={setA} con={CON_INICIO} n={datos ? a.length : null} unidad="anuncios" />
      <div className="-mt-px"><BarraFiltros titulo="B" fija={false} filtros={fb} set={setB} con={CON_INICIO} n={datos ? b.length : null} unidad="anuncios" /></div>
      {error ? <ErrorDatos error={error} reintentar={reintentar} /> : !datos ? <Cargando /> : !hayFiltros(fa) && !hayFiltros(fb) ? (
        <div className="contenedor py-10 text-sm"><p>A y B son iguales: elegí un filtro en alguno de los dos.</p><p className="mt-2">Por ejemplo: <button type="button" className="enlace" onClick={() => { setA({ ...FILTROS_VACIOS, etapa: 'Internas' }); setB({ ...FILTROS_VACIOS, etapa: 'Balotaje' }) }}>Internas y balotaje</button>, o <button type="button" className="enlace" onClick={() => { setA({ ...FILTROS_VACIOS, partido: ['Frente Amplio'] }); setB({ ...FILTROS_VACIOS, partido: ['Partido Nacional'] }) }}>Frente Amplio y Partido Nacional</button>.</p></div>
      ) : contenido()}
    </>
  )
}
