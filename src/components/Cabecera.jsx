import { useEffect, useState } from 'react'
import { Enlace } from './layout'

export const SITIO = 'Publicidad política en Meta, Uruguay 2024'
export const SECCIONES = [
  ['home', 'Anuncios'], ['clasificacion', 'Clasificación'], ['publicaciones', 'Publicaciones'],
  ['comparacion', 'Comparación'], ['informe', 'Informe'], ['metodologia', 'Metodología'],
]

export default function Cabecera({ pagina }) {
  const [abierto, setAbierto] = useState(false)
  useEffect(() => setAbierto(false), [pagina])
  return (
    <header className="bg-ucu text-white">
      <div className="contenedor lg:flex items-center justify-between">
        <div className="flex items-center justify-between min-h-[3.25rem]">
          <Enlace pagina="home" className="font-semibold text-white no-underline hover:text-white hover:underline focus-visible:outline-white">{SITIO}</Enlace>
          <button type="button" className="lg:hidden border border-white/60 rounded px-3 min-h-[2.25rem] text-sm focus-visible:outline-white" aria-expanded={abierto} aria-controls="menu" onClick={() => setAbierto(a => !a)}>{abierto ? 'Cerrar' : 'Menú'}</button>
        </div>
        <nav id="menu" aria-label="Secciones" className={`${abierto ? 'block pb-3' : 'hidden'} lg:block lg:pb-0`}>
          <ul className="lg:flex">
            {SECCIONES.map(([id, t]) => (
              <li key={id}>
                <Enlace pagina={id} aria-current={pagina === id ? 'page' : undefined}
                  className={`block py-2 lg:py-3.5 lg:px-3 no-underline text-white hover:text-white hover:underline focus-visible:outline-white border-l-4 pl-3 lg:border-l-0 lg:border-b-4 lg:pl-3 ${pagina === id ? 'border-white font-semibold' : 'border-transparent'}`}>{t}</Enlace>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  )
}
