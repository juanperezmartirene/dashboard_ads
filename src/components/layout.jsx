// Estructura común de todas las páginas: encabezado, secciones, controles y barra de filtros.
import { ALCANCES, CATEGORIAS, DEPARTAMENTOS, ESTILO, ETAPAS, FORMATOS, FORMATO_LABEL, PARTIDOS } from '@/data/categorias'
import { hayFiltros } from '@/data/filters'
import { fmtN } from '@/data/estadistica'
import { enlacePagina, irA } from '@/hooks/useUrlState'
import { Glifo } from './graficos'

export function Enlace({ pagina, extra, limpio, ancla, className = 'enlace', children, ...resto }) {
  const href = enlacePagina(pagina, extra, { limpio })
  return (
    <a
      href={href} className={className} {...resto}
      onClick={e => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return
        e.preventDefault()
        irA(href, ancla)
      }}
    >
      {children}
    </a>
  )
}

export function EncabezadoPagina({ titulo, children }) {
  return (
    <div className="contenedor pt-8 pb-5">
      <h1 className="text-2xl md:text-3xl leading-tight">{titulo}</h1>
      {children && <p className="mt-2 max-w-3xl text-suave leading-relaxed">{children}</p>}
    </div>
  )
}

export function Seccion({ id, titulo, children, intro }) {
  return (
    <section id={id} className="contenedor py-7 scroll-mt-24">
      <h2 className="text-xl mb-1">{titulo}</h2>
      {intro && <p className="mb-5 max-w-3xl text-sm text-suave leading-relaxed">{intro}</p>}
      <div className={intro ? '' : 'mt-4'}>{children}</div>
    </section>
  )
}

// Opciones excluyentes (un solo estilo en todo el sitio).
export function Opciones({ etiqueta, opciones, valor, onChange }) {
  return (
    <div role="group" aria-label={etiqueta} className="inline-flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {opciones.map(o => {
        const v = o.value ?? o, activo = v === valor
        return (
          <button
            key={v} type="button" aria-pressed={activo} onClick={() => onChange(v)}
            className={`min-h-[1.75rem] border-b-2 ${activo ? 'border-ucu text-ucu font-semibold' : 'border-transparent text-suave hover:text-ucu'}`}
          >
            {o.label ?? o}
          </button>
        )
      })}
    </div>
  )
}

export function Campo({ etiqueta, children, className = '' }) {
  return (
    <label className={`flex flex-col gap-0.5 text-xs text-suave ${className}`}>
      {etiqueta}
      {children}
    </label>
  )
}

export function Lista({ etiqueta, valor, onChange, opciones, vacio = 'Todos', className }) {
  return (
    <Campo etiqueta={etiqueta} className={className}>
      <select className="campo" value={valor} onChange={e => onChange(e.target.value)}>
        {vacio !== null && <option value="">{vacio}</option>}
        {opciones.map(o => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}
      </select>
    </Campo>
  )
}

/** Barra de filtros única. `con`: qué filtros aplican en la página. `children`: filtros propios de la página. */
export function BarraFiltros({ filtros, set, con = ['etapa', 'alcance', 'formato', 'cat'], n, unidad, children, titulo, activo, limpiarExtra, fija = true }) {
  const claves = ['partido', ...con]
  const limpiar = () => {
    set(Object.fromEntries(claves.map(k => [k, k === 'partido' ? [] : ''])))
    limpiarExtra?.()
  }
  return (
    <div className={`border-y border-linea bg-white z-20 ${fija ? 'md:sticky md:top-0' : ''}`}>
      <form className="contenedor py-3 flex flex-wrap items-end gap-x-4 gap-y-2" onSubmit={e => e.preventDefault()} aria-label={titulo || 'Filtros'}>
        {titulo && <strong className="self-center text-ucu">{titulo}</strong>}
        <fieldset>
          <legend className="text-xs text-suave mb-0.5">Partido</legend>
          <div className="flex flex-wrap">
            {PARTIDOS.map(p => {
              const si = filtros.partido.includes(p)
              return (
                <label key={p} className={`relative flex items-center gap-1.5 min-h-[2.25rem] pl-2 pr-3 -ml-px border text-sm cursor-pointer has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-acento ${si ? 'bg-tenue border-ucu text-ucu font-semibold z-[1]' : 'border-linea'}`}>
                  <input
                    type="checkbox" className="sr-only" checked={si}
                    onChange={() => set({ partido: si ? filtros.partido.filter(x => x !== p) : [...filtros.partido, p] })}
                  />
                  <Glifo forma={ESTILO.partido[p][0]} color={ESTILO.partido[p][1]} size={10} />{p}
                </label>
              )
            })}
          </div>
        </fieldset>
        {con.includes('etapa') && <Lista etiqueta="Etapa" valor={filtros.etapa} onChange={v => set({ etapa: v })} opciones={ETAPAS} vacio="Todas" />}
        {con.includes('alcance') && <Lista etiqueta="Alcance" valor={filtros.alcance} onChange={v => set({ alcance: v, depto: '' })} opciones={ALCANCES} />}
        {con.includes('depto') && <Lista etiqueta="Departamento" valor={filtros.depto} onChange={v => set({ depto: v, alcance: '' })} opciones={DEPARTAMENTOS} />}
        {con.includes('formato') && <Lista etiqueta="Formato" valor={filtros.formato} onChange={v => set({ formato: v })} opciones={FORMATOS.map(f => ({ value: f, label: FORMATO_LABEL[f] }))} />}
        {con.includes('cat') && <Lista etiqueta="Tipo de mensaje" valor={filtros.cat} onChange={v => set({ cat: v })} opciones={CATEGORIAS.map(c => ({ value: c.key, label: c.label }))} />}
        {children}
        <div className="ml-auto flex items-center justify-end gap-3 min-h-[2.25rem] min-w-[15rem] text-sm">
          <span aria-live="polite" className="tabular-nums">{n == null ? '' : <><strong>{fmtN(n)}</strong> {unidad}</>}</span>
          {(hayFiltros(filtros, claves) || activo) && <button type="button" className="enlace" onClick={limpiar}>Limpiar filtros</button>}
        </div>
      </form>
    </div>
  )
}

// Franja de cifras: números en línea, sin cajas.
export function Cifras({ items }) {
  return (
    <dl className="flex flex-wrap gap-x-10 gap-y-4">
      {items.map(i => (
        <div key={i.label} className="max-w-[15rem]">
          <dd className="text-2xl font-semibold text-ucu tabular-nums leading-tight">{i.valor}</dd>
          <dt className="text-sm text-tinta">{i.label}</dt>
          {i.nota && <dd className="text-xs text-suave mt-0.5">{i.nota}</dd>}
        </div>
      ))}
    </dl>
  )
}

export const Cargando = ({ texto = 'Cargando los datos…' }) => (
  <p role="status" data-cargando className="contenedor py-16 text-suave">{texto}</p>
)

export function ErrorDatos({ error, reintentar }) {
  return (
    <div role="alert" className="contenedor py-12">
      <p className="font-semibold">No se pudieron cargar los datos.</p>
      <p className="text-sm text-suave mt-1">
        {error?.message}
      </p>
      {reintentar && <button type="button" className="boton mt-3" onClick={reintentar}>Reintentar</button>}
    </div>
  )
}

export function SinResultados({ onLimpiar, que = 'anuncios' }) {
  return (
    <div className="contenedor py-12">
      <p>No hay {que} con estos filtros.</p>
      {onLimpiar && <button type="button" className="enlace mt-2" onClick={onLimpiar}>Limpiar filtros</button>}
    </div>
  )
}
