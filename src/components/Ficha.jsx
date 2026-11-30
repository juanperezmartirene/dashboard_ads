// Ficha única: el anuncio y la publicación que impulsó, lado a lado. Se abre desde cualquier sección con ?ver=
//   a:<id de anuncio>   |   p:<fb|ig>:<id de publicación>
import { useEffect, useMemo, useRef, useState } from 'react'
import { ExternalLink, X } from 'lucide-react'
import { abrirFicha, cerrarFicha, escribirUrl, useFicha } from '@/hooks/useUrlState'
import { cargarDetalle, cargarPublicaciones, cargarRegistro, cargarTextosPublicaciones, urlAnuncio, urlPublicacion, useDatos } from '@/data/proyecto'
import { categoriasDe, FORMATO_LABEL } from '@/data/categorias'
import { fmtFecha, fmtN, fmtUsd, rango } from '@/data/estadistica'
import { Glifo, Piramide } from './graficos'

export const RED = { fb: 'Facebook', ig: 'Instagram' }
export const CONTADORES = {
  fb: [['c1', 'reacciones'], ['c2', 'comentarios'], ['c3', 'compartidos']],
  ig: [['c1', 'me gusta'], ['c2', 'comentarios'], ['c3', 'reproducciones']],
}
export const MEDIO = { foto: 'foto', video: 'video', enlace: 'enlace', texto: 'texto', carrusel: 'carrusel', otro: 'otro formato' }
const cargarTodo = () => Promise.all([cargarRegistro(), cargarPublicaciones()])

const Externo = ({ href, children }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="enlace inline-flex items-center gap-1">
    {children}<ExternalLink className="size-3.5" aria-hidden /><span className="sr-only">(se abre en otra pestaña)</span>
  </a>
)

export const Mensajes = ({ fila }) => {
  const cs = categoriasDe(fila)
  if (!cs.length) return <span className="text-suave">{fila.mask < 0 ? 'Sin clasificar' : 'Ninguno'}</span>
  return <span className="flex flex-wrap gap-x-3 gap-y-0.5">{cs.map(c => <span key={c.key} className="inline-flex items-center gap-1"><Glifo forma={c.glifo} color={c.color} size={10} />{c.label}</span>)}</span>
}

const Dato = ({ t, children }) => <div className="grid grid-cols-[7.5rem_1fr] gap-2 py-1 border-t border-linea text-sm"><dt className="text-suave">{t}</dt><dd className="min-w-0 [overflow-wrap:anywhere]">{children}</dd></div>

// Los videos e imágenes no se publican en el sitio: solo se ven en desarrollo, desde la copia local del corpus.
function Medio({ id, formato }) {
  if (!import.meta.env.DEV || formato === 'otro') return null
  return formato === 'video'
    ? <video controls preload="none" poster={`/media/videos/elecciones_2024/${id}_portada.jpg`} src={`/media/videos/elecciones_2024/${id}_video.mp4`} className="w-full max-h-72 bg-black mb-3" />
    : <img src={`/media/images/elecciones_2024/${id}_imagen.jpg`} alt="Imagen del anuncio" className="max-h-72 mb-3" onError={e => { e.currentTarget.hidden = true }} />
}

function Anuncio({ fila }) {
  const [det, setDet] = useState(undefined)
  useEffect(() => {
    let vivo = true
    setDet(undefined)
    cargarDetalle(fila.id).then(d => vivo && setDet(d), () => vivo && setDet(null))
    return () => { vivo = false }
  }, [fila.id])
  const edades = ['13-17', '18-24', '25-34', '35-44', '45-54', '55-64', '65+']
  const piramide = det?.d && edades.map((edad, j) => ({ edad, mujeres: det.d[j * 2] / 1e4, hombres: det.d[j * 2 + 1] / 1e4 })).filter(f => f.mujeres + f.hombres > 0)
  const deptos = det?.r && Object.entries(det.r).sort((a, b) => b[1] - a[1]).slice(0, 5)
  const partes = det ? [['Texto del anuncio', det.c], ['Texto en la imagen o la portada (reconocido automáticamente)', det.o], ['Audio del video (transcripción automática)', det.t]].filter(p => p[1]) : []
  return (
    <section aria-label="El anuncio" className="min-w-0">
      <h3 className="text-lg mb-2">El anuncio</h3>
      <Medio id={fila.id} formato={fila.formato} />
      <dl>
        <Dato t="Cuenta">{fila.cuenta}</Dato>
        <Dato t="Partido">{fila.partido}{fila.candidato && <> · {fila.candidato}</>}{fila.lista && <> · {fila.lista}</>}</Dato>
        <Dato t="Etapa y alcance">{fila.etapa} · {fila.depto}</Dato>
        <Dato t="Circuló">{fmtFecha(fila.inicio)}{fila.fin && fila.fin !== fila.inicio && <> a {fmtFecha(fila.fin)}</>}{fila.red > 0 && <> en {[fila.red & 1 && 'Facebook', fila.red & 2 && 'Instagram'].filter(Boolean).join(' e ')}</>}</Dato>
        <Dato t="Gasto">{rango(fila.gastoMin, fila.gastoMax, fmtUsd)}</Dato>
        <Dato t="Impresiones">{rango(fila.impMin, fila.impMax)}</Dato>
        <Dato t="Formato">{FORMATO_LABEL[fila.formato]}</Dato>
        <Dato t="Tipos de mensaje"><Mensajes fila={fila} /></Dato>
        {det?.b && <Dato t="Pagado por">{det.b}</Dato>}
        <Dato t="ID">{fila.id}</Dato>
      </dl>
      <p className="mt-2 text-sm"><Externo href={urlAnuncio(fila.id)}>Ver en la Biblioteca de Anuncios</Externo></p>
      {det === undefined && <p role="status" className="mt-4 text-sm text-suave">Cargando el texto…</p>}
      {det === null && <p className="mt-4 text-sm text-suave">No se pudo cargar el texto de este anuncio.</p>}
      {partes.map(([t, x]) => (
        <div key={t} className="mt-4">
          <h4 className="text-sm font-semibold">{t}</h4>
          <p className="text-sm leading-relaxed whitespace-pre-line max-h-60 overflow-auto" tabIndex={x.length > 700 ? 0 : undefined}>{x}</p>
        </div>
      ))}
      {det && !partes.length && <p className="mt-4 text-sm text-suave">Este anuncio no tiene texto disponible.</p>}
      {piramide?.length > 0 && <div className="mt-5"><h4 className="text-sm font-semibold mb-1">A quién llegó (% de las impresiones)</h4><Piramide filas={piramide} /></div>}
      {deptos?.length > 0 && <p className="mt-4 text-sm"><span className="font-semibold">Dónde:</span> {deptos.map(([d, v]) => `${d} ${(v / 100).toLocaleString('es-UY', { maximumFractionDigits: 1 })} %`).join(' · ')}</p>}
    </section>
  )
}

function Publicacion({ p, anuncios, actual }) {
  const { datos: textos } = useDatos(cargarTextosPublicaciones)
  const otros = anuncios.filter(a => a.id !== actual)
  return (
    <section aria-label={`La publicación en ${RED[p.red]}`} className="min-w-0 mb-8">
      <h3 className="text-lg mb-2">La publicación en {RED[p.red]}</h3>
      <dl>
        <Dato t="Cuenta">{p.cuenta || '—'}</Dato>
        <Dato t="Publicada">{fmtFecha(p.fecha)} · {MEDIO[p.medio]}</Dato>
        <Dato t="Vínculo">{p.vinculo === 'seguro' ? 'Seguro: es la única publicación de la cuenta con ese texto y fecha cercana' : 'Probable: había más de una candidata, o pasó más tiempo entre la publicación y el anuncio'}</Dato>
        {CONTADORES[p.red].map(([k, l]) => <Dato key={k} t={l[0].toUpperCase() + l.slice(1)}>{p[k] == null ? 'no visible' : fmtN(p[k])}</Dato>)}
      </dl>
      <p className="mt-2 text-sm"><Externo href={urlPublicacion(p)}>Ver la publicación original</Externo></p>
      {textos?.[p.i] && <p className="mt-3 text-sm leading-relaxed">{textos[p.i]}</p>}
      <p className="mt-3 text-xs text-suave">Los contadores suman la interacción orgánica y la que trajo el anuncio. El vínculo se infiere por el texto.</p>
      {otros.length > 0 && (
        <div className="mt-4">
          <h4 className="text-sm font-semibold mb-1">{actual ? (otros.length === 1 ? 'Otro anuncio de esta publicación' : `Otros ${fmtN(otros.length)} anuncios de esta publicación`) : `Anuncios que la impulsaron (${fmtN(otros.length)})`}</h4>
          <div className="max-h-72 overflow-auto border-y border-linea" tabIndex={0} role="region" aria-label="Anuncios de esta publicación">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-suave"><th scope="col" className="font-normal py-1 pr-2">Inicio</th><th scope="col" className="font-normal pr-2">Gasto</th><th scope="col" className="font-normal pr-2">Impresiones</th><th scope="col"><span className="sr-only">Abrir</span></th></tr></thead>
              <tbody>
                {otros.map(a => (
                  <tr key={a.id} className="border-t border-linea">
                    <td className="py-1 pr-2 whitespace-nowrap">{fmtFecha(a.inicio)}</td><td className="pr-2">{rango(a.gastoMin, a.gastoMax, fmtUsd)}</td><td className="pr-2">{rango(a.impMin, a.impMax)}</td>
                    <td className="text-right"><button type="button" className="enlace min-h-[1.75rem]" onClick={() => escribirUrl({ ver: `a:${a.id}` })}>Ver<span className="sr-only"> el anuncio {a.id}</span></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}

function Contenido({ ver, registro, pubs }) {
  const anunciosDe = useMemo(() => {
    const m = new Map()
    registro.filas.forEach(f => ['fb', 'ig'].forEach(r => { if (f[r] != null) { const k = pubs.publicaciones[f[r]].clave; m.set(k, [...(m.get(k) || []), f]) } }))
    return m
  }, [registro, pubs])
  if (ver.startsWith('a:')) {
    const fila = registro.porId.get(ver.slice(2))
    if (!fila) return <p>No hay ningún anuncio con ese identificador en el registro.</p>
    const ps = ['fb', 'ig'].filter(r => fila[r] != null).map(r => pubs.publicaciones[fila[r]])
    return (
      <div className="grid md:grid-cols-2 gap-x-10 gap-y-8">
        <Anuncio fila={fila} />
        <div>
          {ps.map(p => <Publicacion key={p.clave} p={p} anuncios={anunciosDe.get(p.clave) || []} actual={fila.id} />)}
          {!ps.length && (
            <section aria-label="La publicación">
              <h3 className="text-lg mb-2">La publicación</h3>
              <p className="text-sm text-suave leading-relaxed">No encontramos la publicación que impulsó este anuncio. Puede haberse creado directamente como anuncio, la publicación puede haberse borrado o editado, o la captura de esa cuenta todavía no llegó a esa fecha.</p>
            </section>
          )}
        </div>
      </div>
    )
  }
  const p = pubs.porClave.get(ver.slice(2))
  if (!p) return <p>No hay ninguna publicación con ese identificador.</p>
  return <div className="max-w-2xl"><Publicacion p={p} anuncios={anunciosDe.get(p.clave) || []} /></div>
}

export default function Ficha() {
  const ver = useFicha()
  const ref = useRef(null)
  const { datos, error, reintentar } = useDatos(cargarTodo)
  useEffect(() => {
    const d = ref.current
    if (!d) return undefined
    if (!d.open) d.showModal()
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [])
  useEffect(() => { ref.current?.scrollTo(0, 0) }, [ver])
  return (
    <dialog
      ref={ref} aria-labelledby="titulo-ficha" onCancel={e => { e.preventDefault(); cerrarFicha() }}
      onClick={e => { if (e.target === e.currentTarget) cerrarFicha() }}
      className="m-0 ml-auto h-dvh max-h-none w-full max-w-5xl bg-white text-tinta p-0"
    >
      <div className="sticky top-0 bg-white border-b border-linea px-4 md:px-8 py-2 flex items-center justify-between">
        <h2 id="titulo-ficha" className="text-base">{ver.startsWith('a:') ? 'Anuncio y publicación' : 'Publicación y anuncios'}</h2>
        <button type="button" className="boton" onClick={cerrarFicha}><X className="size-4" aria-hidden />Cerrar</button>
      </div>
      <div className="px-4 md:px-8 py-5">
        {error ? <div role="alert"><p>No se pudo cargar la ficha. {error.message}</p><button type="button" className="boton mt-2" onClick={reintentar}>Reintentar</button></div>
          : !datos ? <p role="status" className="text-suave">Cargando…</p>
            : <Contenido ver={ver} registro={datos[0]} pubs={datos[1]} />}
      </div>
    </dialog>
  )
}

export const BotonFicha = ({ ver, children, className = 'enlace text-left' }) => (
  <button type="button" className={className} onClick={() => abrirFicha(ver)}>{children}</button>
)
