import { Component, lazy, Suspense, useEffect } from 'react'
import Cabecera, { SECCIONES, SITIO } from './components/Cabecera'
import Pie from './components/Pie'
import { Cargando, EncabezadoPagina, Enlace } from './components/layout'
import { useFicha, usePagina } from './hooks/useUrlState'

// Cada sección se baja recién cuando se visita.
const PAGINAS = {
  home: lazy(() => import('./components/PageInicio')),
  clasificacion: lazy(() => import('./components/PageClasificacion')),
  publicaciones: lazy(() => import('./components/PagePublicaciones')),
  comparacion: lazy(() => import('./components/PageComparacion')),
  informe: lazy(() => import('./components/PageInforme')),
  metodologia: lazy(() => import('./components/PageMetodologia')),
}
const Ficha = lazy(() => import('./components/Ficha'))

class Frontera extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div role="alert" className="contenedor py-12">
        <p className="font-semibold">Esta sección tuvo un problema y no se puede mostrar.</p>
        <button type="button" className="boton mt-3" onClick={() => window.location.reload()}>Recargar la página</button>
      </div>
    )
  }
}

export default function App() {
  const pagina = usePagina()
  const ficha = useFicha()
  const Pagina = PAGINAS[pagina]
  useEffect(() => {
    const s = SECCIONES.find(x => x[0] === pagina)
    document.title = pagina === 'home' ? SITIO : `${s ? s[1] : 'Página no encontrada'} | ${SITIO}`
  }, [pagina])
  return (
    <>
      <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:px-3 focus:py-2">Saltar al contenido</a>
      <Cabecera pagina={pagina} />
      <main id="contenido" tabIndex={-1} className="outline-none min-h-screen">
        <Frontera key={pagina}>
          <Suspense fallback={<Cargando texto="Cargando la sección…" />}>
            {Pagina ? <Pagina /> : <EncabezadoPagina titulo="Esa página no existe">Puede que el enlace esté mal escrito. <Enlace pagina="home" limpio>Ir a los anuncios</Enlace>.</EncabezadoPagina>}
          </Suspense>
        </Frontera>
      </main>
      <Pie />
      {ficha && <Frontera key={ficha}><Suspense fallback={null}><Ficha /></Suspense></Frontera>}
    </>
  )
}
