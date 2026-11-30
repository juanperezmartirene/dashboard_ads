import { cargarMeta, useDatos } from '@/data/proyecto'
import { fmtFecha } from '@/data/estadistica'
import { Enlace } from './layout'

// PENDIENTE de confirmación del autor: autoría, institución y título definitivos.
export const CITA = 'Pérez Martirené, J. (2026). Publicidad política en Meta, Uruguay 2024 [sitio web]. https://dashboardads.vercel.app/'

export default function Pie() {
  const { datos } = useDatos(cargarMeta)
  return (
    <footer className="border-t-4 border-ucu mt-8">
      <div className="contenedor py-6 text-sm text-suave grid gap-4 md:grid-cols-2">
        <p>Datos de la Biblioteca de Anuncios de Meta y de publicaciones públicas de Facebook e Instagram.{datos && <> Actualizados el {fmtFecha(datos.generado)}.</>} <Enlace pagina="metodologia" limpio>Metodología</Enlace></p>
        <p><span className="font-semibold text-tinta">Cómo citar:</span> <span className="break-words">{CITA}</span></p>
      </div>
    </footer>
  )
}
