// Gráficos de todo el sitio: HTML y SVG propios. Reglas: posición sobre un eje común que empieza en 0, incertidumbre
// visible, color nunca solo (cada serie tiene forma), texto en tinta neutra, fuente y N debajo, y los mismos datos en
// tabla y en CSV.
import { useEffect, useId, useRef, useState } from 'react'
import { Download, Table2 } from 'lucide-react'
import { descargarCsv } from '@/data/proyecto'
import { fmtN, fmtCompacto, fmtFecha } from '@/data/estadistica'
import { ELECCIONES } from '@/data/categorias'

export function Glifo({ forma = 'circulo', color = '#374151', size = 12, hueco = false, titulo }) {
  const s = size, h = s / 2
  const x = { fill: hueco ? '#fff' : color, stroke: hueco ? color : '#fff', strokeWidth: hueco ? 1.6 : 1 }
  const pts = {
    triangulo: `${h},1 ${s - 1},${s - 1.5} 1,${s - 1.5}`,
    'triangulo-abajo': `1,1.5 ${s - 1},1.5 ${h},${s - 1}`,
    rombo: `${h},.5 ${s - 0.5},${h} ${h},${s - 0.5} .5,${h}`,
    estrella: Array.from({ length: 10 }, (_, i) => {
      const r = i % 2 ? h * 0.45 : h - 0.3, a = (Math.PI / 5) * i - Math.PI / 2
      return `${h + r * Math.cos(a)},${h + r * Math.sin(a)}`
    }).join(' '),
  }[forma]
  return (
    <svg width={s} height={s} viewBox={`0 0 ${s} ${s}`} className="inline-block shrink-0" aria-hidden={!titulo || undefined} role={titulo ? 'img' : undefined}>
      {titulo && <title>{titulo}</title>}
      {pts ? <polygon points={pts} {...x} /> : forma === 'cuadrado' ? <rect x="1.5" y="1.5" width={s - 3} height={s - 3} {...x} /> : <circle cx={h} cy={h} r={h - 1} {...x} />}
    </svg>
  )
}

/** Figura: título, control opcional, gráfico, nota, fuente con N, y los datos en tabla o CSV. */
export function Figura({ titulo, nota, control, children, fuente, n, unidad = 'anuncios', datos }) {
  const [tabla, setTabla] = useState(false)
  const idTabla = useId()
  return (
    <figure className="border-t-2 border-ucu pt-3 min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 mb-3">
        <figcaption className="font-semibold text-ucu">{titulo}</figcaption>
        {control}
      </div>
      {tabla && datos ? <TablaDatos id={idTabla} {...datos} /> : children}
      <div className="mt-3 text-xs text-suave leading-relaxed">
        {nota && <p className="max-w-3xl">{nota}</p>}
        <p className="max-w-3xl">Fuente: {fuente}{n != null && <>. N = {fmtN(n)} {unidad}</>}.</p>
        {datos && (
          <p className="mt-1 flex gap-4">
            <button type="button" className="enlace inline-flex items-center gap-1 min-h-[1.5rem]" aria-expanded={tabla} aria-controls={idTabla} onClick={() => setTabla(t => !t)}>
              <Table2 className="size-3.5" aria-hidden />{tabla ? 'Ver el gráfico' : 'Ver como tabla'}
            </button>
            <button type="button" className="enlace inline-flex items-center gap-1 min-h-[1.5rem]" onClick={() => descargarCsv(datos.nombre, datos.columnas, datos.filas())}>
              <Download className="size-3.5" aria-hidden />Descargar CSV
            </button>
          </p>
        )}
      </div>
    </figure>
  )
}

function TablaDatos({ id, columnas, filas }) {
  const f = filas()
  return (
    <div id={id} className="overflow-auto max-h-96 border-y border-linea" tabIndex={0} role="region" aria-label="Datos del gráfico">
      <table className="w-full text-sm">
        <thead><tr>{columnas.map((c, i) => <th key={c} scope="col" className={`sticky top-0 bg-tenue px-2 py-1.5 font-semibold ${i ? 'text-right' : 'text-left'}`}>{c}</th>)}</tr></thead>
        <tbody>
          {f.map((r, i) => (
            <tr key={i} className="border-t border-linea">
              {r.map((v, j) => (j
                ? <td key={j} className="px-2 py-1 text-right">{typeof v === 'number' ? v.toLocaleString('es-UY') : v}</td>
                : <th key={j} scope="row" className="px-2 py-1 text-left font-normal">{v}</th>))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Leyenda({ items }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 mb-2 text-sm">
      {items.map(i => <li key={i.label} className="flex items-center gap-1.5"><Glifo {...i} size={11} titulo={undefined} />{i.label}</li>)}
    </ul>
  )
}

export function ticksPct(max) {
  const paso = max > 0.6 ? 0.25 : max > 0.3 ? 0.1 : max > 0.12 ? 0.05 : 0.02
  return Array.from({ length: Math.floor(max / paso + 1e-9) + 1 }, (_, i) => +(i * paso).toFixed(4))
}

function Eje({ ticks, max, formato }) {
  return (
    <div className="relative h-5" aria-hidden>
      {ticks.map((t, i) => (
        <span key={t} className="absolute text-xs text-suave whitespace-nowrap tabular-nums" style={{ left: `${(t / max) * 100}%`, transform: i === 0 ? 'none' : t / max > 0.96 ? 'translateX(-100%)' : 'translateX(-50%)' }}>{formato(t)}</span>
      ))}
    </div>
  )
}

const pct0 = (t) => `${Math.round(t * 100)} %`

/**
 * Filas con marcas (punto + intervalo opcional) o barra, sobre un eje común. En pantallas angostas la etiqueta va arriba.
 *   filas: [{ key, label, glifo, color, valor, detalle, barra?, marcas?: [{ key, valor, ic, forma, color, hueco, label }] }]
 * El detalle se ve al pasar el mouse, al enfocar con teclado o al tocar.
 */
export function GraficoFilas({ filas, max = 1, ticks, formato = pct0, onSeleccionar, seleccionada, etiqueta, eje }) {
  const [activa, setActiva] = useState(null)
  const tk = ticks || ticksPct(max)
  const x = (v) => `${Math.max(0, Math.min(100, (v / max) * 100))}%`
  const cols = 'grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[9.5rem_minmax(0,1fr)_5rem] items-center gap-x-3'
  return (
    <div role="group" aria-label={etiqueta}>
      {filas.map(f => {
        const sel = seleccionada === f.key, marcas = f.marcas || []
        return (
          <div key={f.key} className="relative">
            <button
              type="button" aria-pressed={onSeleccionar ? sel : undefined} aria-label={f.aria}
              className={`${cols} w-full text-left py-1 ${sel ? 'bg-tenue' : 'hover:bg-tenue'} ${onSeleccionar ? '' : 'cursor-default'}`}
              onMouseEnter={() => setActiva(f.key)} onMouseLeave={() => setActiva(null)}
              onFocus={() => setActiva(f.key)} onBlur={() => setActiva(null)}
              onKeyDown={e => e.key === 'Escape' && setActiva(null)}
              onClick={() => { setActiva(f.key); onSeleccionar?.(sel ? '' : f.key) }}
            >
              <span className={`order-1 flex items-center gap-1.5 text-sm leading-tight ${sel ? 'font-semibold' : ''}`}>
                {f.glifo && <Glifo forma={f.glifo} color={f.color} size={11} />}{f.label}
              </span>
              <span className="order-2 sm:order-3 text-sm text-right tabular-nums">{f.valor}</span>
              <span className="order-3 sm:order-2 col-span-2 sm:col-span-1 relative block h-6 min-w-0">
                {tk.map(t => <span key={t} className={`absolute inset-y-0 w-px ${t ? 'bg-[#E9EDF2]' : 'bg-gray-400'}`} style={{ left: x(t) }} />)}
                {f.barra != null && <span className="absolute left-0 top-1 bottom-1" style={{ width: x(f.barra), backgroundColor: f.color }} />}
                {marcas.map((m, i) => {
                  const dy = marcas.length > 1 ? (i - (marcas.length - 1) / 2) * Math.min(6, 18 / marcas.length) : 0
                  return (
                    <span key={m.key ?? i}>
                      {m.ic && <span className="absolute h-0.5" style={{ left: x(m.ic[0]), width: `calc(${x(m.ic[1])} - ${x(m.ic[0])})`, top: `calc(50% + ${dy - 1}px)`, backgroundColor: m.color }} />}
                      <span className="absolute -translate-x-1/2 -translate-y-1/2 leading-none" style={{ left: x(m.valor), top: `calc(50% + ${dy}px)` }}><Glifo forma={m.forma} color={m.color} hueco={m.hueco} size={12} /></span>
                    </span>
                  )
                })}
              </span>
            </button>
            {activa === f.key && f.detalle && (
              <div role="status" className="absolute z-10 right-0 top-full w-full sm:w-80 bg-white border border-ucu p-3 text-sm pointer-events-none">{f.detalle}</div>
            )}
          </div>
        )
      })}
      <div className={cols}>
        <span className="hidden sm:block" />
        <div className="col-span-2 sm:col-span-1"><Eje ticks={tk} max={max} formato={formato} />{eje && <p className="text-xs text-suave text-right">{eje}</p>}</div>
      </div>
    </div>
  )
}

export function useAncho() {
  const ref = useRef(null)
  const [ancho, setAncho] = useState(0)
  useEffect(() => {
    if (!ref.current) return undefined
    const ro = new ResizeObserver(([e]) => setAncho(Math.floor(e.contentRect.width)))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, ancho]
}

export function escalaLinda(max) {
  if (!(max > 0)) return [0, 1]
  const base = 10 ** Math.floor(Math.log10(max / 4))
  const paso = [1, 2, 2.5, 5, 10].map(m => m * base).find(p => max / p <= 4.5)
  return Array.from({ length: Math.ceil(max / paso) + 1 }, (_, i) => i * paso)
}

/** Líneas en el tiempo. x: fechas ISO; series: [{ key, label, color, guion?, valores: [n|null] }]. Una guía lee todas las series. */
export function GraficoLineas({ x, series, alto = 260, formato = fmtCompacto, etiqueta, fechaLarga = fmtFecha, max, compacto = false }) {
  const [ref, ancho] = useAncho()
  const [i, setI] = useState(null)
  const m = { t: compacto ? 6 : 20, r: 10, b: 22, l: compacto ? 34 : 50 }
  const w = Math.max(20, ancho - m.l - m.r), h = alto - m.t - m.b
  const ticks = escalaLinda(max ?? Math.max(...series.flatMap(s => s.valores.filter(v => v != null)), 0))
  const top = ticks[ticks.length - 1]
  const px = (k) => m.l + (x.length > 1 ? (k / (x.length - 1)) * w : w / 2)
  const py = (v) => m.t + h - (v / top) * h
  const camino = (vs) => {
    let abierto = false
    return vs.map((v, k) => {
      if (v == null) { abierto = false; return '' }
      const c = `${abierto ? 'L' : 'M'}${px(k).toFixed(1)},${py(v).toFixed(1)}`
      abierto = true
      return c
    }).join('')
  }
  const mover = (clienteX, el) => {
    const k = Math.round(((clienteX - el.getBoundingClientRect().left - m.l) / w) * (x.length - 1))
    setI(Math.max(0, Math.min(x.length - 1, k)))
  }
  const tecla = (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); setI(v => Math.min(x.length - 1, (v ?? -1) + 1)) }
    if (e.key === 'ArrowLeft') { e.preventDefault(); setI(v => Math.max(0, (v ?? x.length) - 1)) }
    if (e.key === 'Escape') setI(null)
  }
  const pos = (f) => { const k = x.findIndex(d => d > f); return px(k === -1 ? x.length - 1 : Math.max(0, k - 1)) }
  const marcasX = ancho < 480 ? [0, x.length - 1] : [0, 1 / 3, 2 / 3, 1].map(p => Math.round(p * (x.length - 1)))
  return (
    <div ref={ref} className="relative">
      {ancho > 0 && (
        <svg width={ancho} height={alto} role="img" aria-label={`${etiqueta}. Con las flechas del teclado se recorren las fechas.`} tabIndex={0} className="block touch-pan-y"
          onPointerMove={e => mover(e.clientX, e.currentTarget)} onPointerDown={e => mover(e.clientX, e.currentTarget)} onPointerLeave={() => setI(null)} onBlur={() => setI(null)} onKeyDown={tecla}>
          {ticks.map(t => (
            <g key={t}>
              <line x1={m.l} x2={m.l + w} y1={py(t)} y2={py(t)} stroke={t ? '#E9EDF2' : '#9CA3AF'} />
              <text x={m.l - 6} y={py(t) + 4} textAnchor="end" fontSize="12" fill="#4B5563">{formato(t)}</text>
            </g>
          ))}
          {ELECCIONES.map(e => (
            <g key={e.fecha}>
              <line x1={pos(e.fecha)} x2={pos(e.fecha)} y1={m.t - 4} y2={m.t + h} stroke="#173363" strokeDasharray="2 3" />
              {!compacto && (ancho >= 480 || e.label !== 'Balotaje') && <text x={pos(e.fecha) + (e.label === 'Balotaje' ? 0 : -4)} y={m.t - 8} textAnchor="end" fontSize="12" fill="#173363">{e.label}</text>}
            </g>
          ))}
          {series.map(s => <path key={s.key} d={camino(s.valores)} fill="none" stroke={s.color} strokeWidth={s.ancho || 2} strokeDasharray={s.guion} strokeLinejoin="round" />)}
          {marcasX.map(k => <text key={k} x={px(k)} y={alto - 5} textAnchor={k === 0 ? 'start' : k === x.length - 1 ? 'end' : 'middle'} fontSize="12" fill="#4B5563">{fechaLarga(x[k], true)}</text>)}
          {i != null && (
            <g>
              <line x1={px(i)} x2={px(i)} y1={m.t} y2={m.t + h} stroke="#4B5563" />
              {series.map(s => s.valores[i] != null && <circle key={s.key} cx={px(i)} cy={py(s.valores[i])} r="3.5" fill={s.color} stroke="#fff" />)}
            </g>
          )}
        </svg>
      )}
      {i != null && (
        <div role="status" className="absolute z-10 top-0 bg-white border border-ucu px-2.5 py-1.5 text-sm pointer-events-none" style={px(i) > ancho / 2 ? { right: ancho - px(i) + 8 } : { left: px(i) + 8 }}>
          <p className="font-semibold whitespace-nowrap">{fechaLarga(x[i])}</p>
          {series.map(s => (
            <p key={s.key} className="flex items-center gap-2 whitespace-nowrap">
              <span className="w-3 h-0.5" style={{ backgroundColor: s.color }} aria-hidden />{s.label}
              <span className="ml-auto pl-3 tabular-nums">{s.lectura ? s.lectura(i) : s.valores[i] == null ? 'sin dato' : fmtN(Math.round(s.valores[i]))}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  )
}

export function LeyendaLineas({ series }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 mb-1 text-sm">
      {series.map(s => (
        <li key={s.key} className="flex items-center gap-2">
          <svg width="24" height="6" aria-hidden><line x1="0" x2="24" y1="3" y2="3" stroke={s.color} strokeWidth={s.ancho || 2} strokeDasharray={s.guion} /></svg>{s.label}
        </li>
      ))}
    </ul>
  )
}

/** Pirámide de edad y género (porcentajes). */
export function Piramide({ filas }) {
  const max = Math.max(...filas.flatMap(f => [f.mujeres, f.hombres]), 0.01)
  return (
    <div className="max-w-xl text-sm">
      <div className="grid grid-cols-[3.5rem_1fr_1fr] gap-x-2 mb-1 text-suave"><span /><span className="text-right">Mujeres</span><span>Hombres</span></div>
      {filas.map(f => (
        <div key={f.edad} className="grid grid-cols-[3.5rem_1fr_1fr] gap-x-2 items-center h-7">
          <span>{f.edad}</span>
          {['mujeres', 'hombres'].map(g => (
            <span key={g} className={`flex items-center gap-1.5 ${g === 'mujeres' ? 'flex-row-reverse' : ''}`}>
              <span className="h-5" style={{ width: `${(f[g] / max) * 70}%`, backgroundColor: g === 'mujeres' ? '#173363' : '#7FA3CC' }} />
              <span className="tabular-nums">{(f[g] * 100).toLocaleString('es-UY', { maximumFractionDigits: 1 })} %</span>
            </span>
          ))}
        </div>
      ))}
    </div>
  )
}

// ── Mapa por departamento ──
const TONOS = ['#E3EAF3', '#BFD0E4', '#8FAED0', '#5D87B7', '#335F95', '#173363']
export function Mapa({ datos, formato, etiqueta }) {
  const [geo, setGeo] = useState(null)
  const [sobre, setSobre] = useState(null)
  useEffect(() => {
    let vivo = true
    fetch('/data/departamentos.geojson').then(r => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))).then(g => vivo && setGeo(g), () => vivo && setGeo('error'))
    return () => { vivo = false }
  }, [])
  if (geo === 'error') return <p className="text-sm text-suave">No se pudo cargar el mapa. Los datos están en la tabla.</p>
  if (!geo) return <p className="text-sm text-suave" role="status">Cargando el mapa…</p>
  const puntos = []
  const recorrer = (c) => (typeof c[0] === 'number' ? puntos.push(c) : c.forEach(recorrer))
  geo.features.forEach(f => recorrer(f.geometry.coordinates))
  const xs = puntos.map(p => p[0]), ys = puntos.map(p => p[1])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180), W = 320, esc = (W - 8) / ((x1 - x0) * k), H = (y1 - y0) * esc + 8
  const anillo = (r) => `${r.map(([a, b], i) => `${i ? 'L' : 'M'}${((a - x0) * k * esc + 4).toFixed(1)},${((y1 - b) * esc + 4).toFixed(1)}`).join('')}Z`
  const camino = (g) => (g.type === 'Polygon' ? g.coordinates : g.coordinates.flat()).map(anillo).join('')
  const valor = Object.fromEntries(datos.map(d => [d.g, d.valor]))
  const max = Math.max(...datos.map(d => d.valor), 1)
  const tono = (v) => (v ? TONOS[Math.min(TONOS.length - 1, Math.floor((v / max) * TONOS.length))] : '#F4F5F7')
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H.toFixed(0)}`} className="block w-full max-w-sm" role="img" aria-label={etiqueta}>
        {geo.features.map(f => (
          <path key={f.properties.name} d={camino(f.geometry)} fill={tono(valor[f.properties.name])} stroke={sobre === f.properties.name ? '#C05600' : '#fff'} strokeWidth={sobre === f.properties.name ? 2 : 0.8}
            onMouseEnter={() => setSobre(f.properties.name)} onMouseLeave={() => setSobre(null)} onClick={() => setSobre(f.properties.name)} />
        ))}
      </svg>
      <p className="h-6 text-sm">{sobre && <><strong>{sobre}:</strong> {formato(valor[sobre] || 0)}</>}</p>
      <div className="flex items-center gap-1 text-xs text-suave" aria-hidden>0 {TONOS.map(t => <span key={t} className="w-5 h-3" style={{ backgroundColor: t }} />)} {formato(max)}</div>
    </div>
  )
}
