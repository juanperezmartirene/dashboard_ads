// Inicio: cuántos anuncios, cuánto gasto y cuántas impresiones; quién, cuándo, dónde y a quién. Al final, el registro.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFiltros, useParam, escribirUrl } from '@/hooks/useUrlState'
import { aplicarFiltros, FILTROS_VACIOS } from '@/data/filters'
import { cargarDemografia, cargarRegistro, useDatos } from '@/data/proyecto'
import { cuentasPrincipales, METRICAS, piramide, porDepartamento, porGrupo, porSemana, totales } from '@/data/agregados'
import { ESTILO, ETAPAS, PARTIDOS } from '@/data/categorias'
import { escalaLinda, Figura, GraficoFilas, GraficoLineas, LeyendaLineas, Mapa, Piramide } from './graficos'
import { BarraFiltros, Cargando, Cifras, EncabezadoPagina, ErrorDatos, Opciones, Seccion, SinResultados } from './layout'
import { fmtCompacto, fmtFecha, fmtMetrica, fmtMetricaCorta, fmtN, fmtPct, fmtUsd } from '@/data/estadistica'
import Registro from './Registro'

export const FUENTE_BIBLIOTECA = 'Biblioteca de Anuncios de Meta, octubre de 2023 a noviembre de 2024'
export const CON_INICIO = ['etapa', 'alcance', 'depto', 'formato', 'cat']
const NOTA = { anuncios: null, gasto: 'Gasto estimado: punto medio del rango que informa Meta, en dólares.', imp: 'Impresiones estimadas: punto medio del rango que informa Meta; si el rango no tiene tope, el mínimo.' }
const SERIES = [
  { key: 'Total', label: 'Total', color: '#1F2937', ancho: 2.5 },
  { key: 'Partido Nacional', label: 'Partido Nacional', color: ESTILO.partido['Partido Nacional'][1] },
  { key: 'Frente Amplio', label: 'Frente Amplio', color: ESTILO.partido['Frente Amplio'][1], guion: '7 3' },
  { key: 'Partido Colorado', label: 'Partido Colorado', color: ESTILO.partido['Partido Colorado'][1], guion: '2 2' },
  { key: 'Otros', label: 'Otros', color: ESTILO.partido.Otros[1], guion: '9 3 2 3' },
]

export function BarrasGrupo({ datos, estilo, metrica, total }) {
  const orden = [...datos].sort((a, b) => b.valor - a.valor)
  const ticks = escalaLinda(Math.max(...datos.map(d => d.valor)))
  return (
    <GraficoFilas
      etiqueta="Valor por grupo" max={ticks[ticks.length - 1]} ticks={ticks} formato={v => fmtMetricaCorta(metrica, v)}
      filas={orden.map(d => ({
        key: d.g, label: d.g, glifo: estilo?.[d.g]?.[0], color: estilo?.[d.g]?.[1] || '#3D6FA8', barra: d.valor, valor: fmtMetricaCorta(metrica, d.valor),
        aria: `${d.g}: ${fmtMetrica(metrica, d.valor)}`,
        detalle: <p><strong>{d.g}</strong>: {fmtMetrica(metrica, d.valor)}{total > 0 && <> ({fmtPct(d.valor / total, 1)} del total)</>}</p>,
      }))}
    />
  )
}

// Monta su contenido (y baja sus datos) recién cuando está por verse.
function AlVer({ children, espera }) {
  const ref = useRef(null)
  const [visto, setVisto] = useState(false)
  useEffect(() => {
    const io = new IntersectionObserver(es => es.some(e => e.isIntersecting) && setVisto(true), { rootMargin: '300px' })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [])
  return <div ref={ref} className="min-w-0 min-h-[12rem]">{visto ? children : espera}</div>
}

function Demografia({ filas, metrica }) {
  const { datos, error, reintentar } = useDatos(cargarDemografia)
  const peso = metrica === 'gasto' ? 'gasto' : 'imp'
  const p = useMemo(() => datos && piramide(filas, datos, peso), [datos, filas, peso])
  if (error) return <ErrorDatos error={error} reintentar={reintentar} />
  if (!datos) return <p role="status" className="text-sm text-suave">Cargando edad y género…</p>
  if (!p) return <p className="text-sm text-suave">Meta no informa edad y género de estos anuncios.</p>
  return (
    <Figura titulo="Edad y género de quienes los vieron" fuente={FUENTE_BIBLIOTECA} n={p.n}
      nota={`Porcentaje por edad y género que Meta informa en cada anuncio, ponderado por ${peso === 'gasto' ? 'gasto' : 'impresiones'}. El género desconocido se reparte por mitades. No todos los anuncios tienen el dato.`}
      datos={{ nombre: 'edad_y_genero', columnas: ['Edad', 'Mujeres (%)', 'Hombres (%)'], filas: () => p.filas.map(f => [f.edad, +(f.mujeres * 100).toFixed(2), +(f.hombres * 100).toFixed(2)]) }}>
      <Piramide filas={p.filas} />
    </Figura>
  )
}

export default function PageInicio() {
  const [filtros, set] = useFiltros()
  const [metrica, setMetrica] = useParam('medida', 'anuncios', METRICAS.map(m => m.value))
  const { datos, error, reintentar } = useDatos(cargarRegistro)
  const filas = useMemo(() => (datos ? aplicarFiltros(datos.filas, filtros) : []), [datos, filtros])
  const t = useMemo(() => totales(filas), [filas])
  const semana = useMemo(() => porSemana(filas, metrica), [filas, metrica])
  const total = metrica === 'anuncios' ? t.anuncios : t[metrica]
  const nombreMedida = { anuncios: 'Anuncios', gasto: 'Gasto estimado', imp: 'Impresiones estimadas' }[metrica]
  const limpiar = () => set(FILTROS_VACIOS)

  return (
    <>
      <EncabezadoPagina titulo="Publicidad política en Facebook e Instagram, Uruguay 2024">
        Los {fmtN(datos?.filas.length ?? 13310)} anuncios de cuentas de partidos, listas y candidatos que Meta registró en el ciclo electoral: cuántos fueron, cuánto costaron,
        a quién llegaron y qué decían. Los filtros se mantienen al cambiar de sección.
      </EncabezadoPagina>
      <BarraFiltros filtros={filtros} set={set} con={CON_INICIO} n={datos ? filas.length : null} unidad="anuncios" />
      {error ? <ErrorDatos error={error} reintentar={reintentar} /> : !datos ? <Cargando /> : !filas.length ? <SinResultados onLimpiar={limpiar} /> : (
        <>
          <div className="contenedor pt-7 pb-2">
            <Cifras items={[
              { valor: fmtN(t.anuncios), label: 'anuncios', nota: `${fmtN(t.cuentas)} cuentas` },
              { valor: fmtUsd(t.gasto), label: 'de gasto estimado' },
              { valor: fmtCompacto(t.imp), label: 'impresiones estimadas' },
              { valor: t.impPorDolar ? fmtN(Math.round(t.impPorDolar)) : '—', label: 'impresiones por dólar' },
            ]} />
            <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm"><span className="text-suave">Medir en</span><Opciones etiqueta="Medida de los gráficos" opciones={METRICAS} valor={metrica} onChange={setMetrica} /></div>
          </div>
          <Seccion id="cuando" titulo="Cuándo">
            <Figura titulo={`${nombreMedida} por semana`} fuente={FUENTE_BIBLIOTECA} n={t.anuncios} nota={[NOTA[metrica], 'Semana en que el anuncio empezó a circular. Las líneas punteadas marcan las internas, las nacionales y el balotaje.'].filter(Boolean).join(' ')}
              datos={{ nombre: `${metrica}_por_semana`, columnas: ['Semana del', ...SERIES.map(s => s.label)], filas: () => semana.semanas.map((s, i) => [s, ...SERIES.map(x => +semana.filas[i][x.key].toFixed(2))]) }}>
              <LeyendaLineas series={SERIES} />
              <GraficoLineas etiqueta={`${nombreMedida} por semana y partido`} x={semana.semanas} formato={v => fmtMetricaCorta(metrica, v)}
                series={SERIES.map(s => ({ ...s, valores: semana.filas.map(f => f[s.key]), lectura: i => fmtMetrica(metrica, semana.filas[i][s.key]) }))}
                fechaLarga={(f, corta) => (corta ? fmtFecha(f, true) : `Semana del ${fmtFecha(f)}`)} />
            </Figura>
          </Seccion>
          <Seccion id="quien" titulo="Quién">
            <div className="grid md:grid-cols-2 gap-x-10 gap-y-8">
              {[['partido', 'por partido', PARTIDOS], ['etapa', 'por etapa', ETAPAS]].map(([campo, t2, grupos]) => {
                const d = porGrupo(filas, campo, grupos, metrica)
                return (
                  <Figura key={campo} titulo={`${nombreMedida} ${t2}`} fuente={FUENTE_BIBLIOTECA} n={t.anuncios} nota={NOTA[metrica]}
                    datos={{ nombre: `${metrica}_${campo}`, columnas: [campo === 'partido' ? 'Partido' : 'Etapa', nombreMedida], filas: () => d.map(x => [x.g, +x.valor.toFixed(2)]) }}>
                    <BarrasGrupo datos={d} estilo={ESTILO[campo]} metrica={metrica} total={total} />
                  </Figura>
                )
              })}
            </div>
            <div className="mt-8">
              <Cuentas filas={filas} metrica={metrica} nombre={nombreMedida} />
            </div>
          </Seccion>
          <Seccion id="donde" titulo="Dónde y a quién">
            <div className="grid md:grid-cols-2 gap-x-10 gap-y-8">
              <Departamentos filas={filas} metrica={metrica} nombre={nombreMedida} />
              <AlVer><Demografia filas={filas} metrica={metrica} /></AlVer>
            </div>
          </Seccion>
          <Seccion id="datos" titulo="Registro de anuncios" intro="Cada fila es un anuncio. Al abrirla se ve el anuncio junto a la publicación que impulsó.">
            <Registro filas={filas} registro={datos} />
          </Seccion>
        </>
      )}
    </>
  )
}

function Departamentos({ filas, metrica, nombre }) {
  const d = useMemo(() => porDepartamento(filas, metrica), [filas, metrica])
  const n = filas.filter(f => f.depto !== 'Nacional').length
  return (
    <Figura titulo={`${nombre} por departamento`} fuente={FUENTE_BIBLIOTECA} n={n} nota="Departamento al que pertenece la cuenta o la candidatura. Los anuncios de alcance nacional no están en el mapa."
      datos={{ nombre: `${metrica}_departamento`, columnas: ['Departamento', nombre], filas: () => [...d].sort((a, b) => b.valor - a.valor).map(x => [x.g, +x.valor.toFixed(2)]) }}>
      {n ? <Mapa datos={d} formato={v => fmtMetrica(metrica, v)} etiqueta={`Mapa: ${nombre.toLowerCase()} por departamento`} /> : <p className="text-sm text-suave">No hay anuncios de alcance departamental con estos filtros.</p>}
    </Figura>
  )
}

function Cuentas({ filas, metrica, nombre }) {
  const c = useMemo(() => cuentasPrincipales(filas, metrica, 10), [filas, metrica])
  const ticks = escalaLinda(c[0]?.valor || 0)
  return (
    <Figura titulo={`Las diez cuentas con más ${{ anuncios: 'anuncios', gasto: 'gasto', imp: 'impresiones' }[metrica]}`} fuente={FUENTE_BIBLIOTECA} n={filas.length} nota={[NOTA[metrica], 'Elegí una cuenta para ver sus anuncios en el registro.'].filter(Boolean).join(' ')}
      datos={{ nombre: `cuentas_${metrica}`, columnas: ['Cuenta', 'Partido', nombre], filas: () => c.map(x => [x.cuenta, x.partido, +x.valor.toFixed(2)]) }}>
      <GraficoFilas etiqueta="Cuentas principales" max={ticks[ticks.length - 1]} ticks={ticks} formato={v => fmtMetricaCorta(metrica, v)}
        onSeleccionar={id => { escribirUrl({ cuenta: id }); document.getElementById('datos')?.scrollIntoView() }}
        filas={c.map(x => ({ key: x.pageId, label: x.cuenta, glifo: ESTILO.partido[x.partido][0], color: ESTILO.partido[x.partido][1], barra: x.valor, valor: fmtMetricaCorta(metrica, x.valor), aria: `${x.cuenta}, ${x.partido}: ${fmtMetrica(metrica, x.valor)}. Ver sus anuncios`, detalle: <p><strong>{x.cuenta}</strong> ({x.partido}): {fmtMetrica(metrica, x.valor)}</p> }))} />
    </Figura>
  )
}
