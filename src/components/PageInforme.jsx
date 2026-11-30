// Informe: la lectura de los datos, separada de la exploración. Las cifras se calculan con los mismos archivos que usan
// las otras secciones (sin filtros); cada apartado enlaza a los datos que lo sostienen.
import { useMemo } from 'react'
import { CATEGORIAS, CAT_POR_KEY } from '@/data/categorias'
import { cargarPublicaciones, useDatos } from '@/data/proyecto'
import { contarMensajes } from '@/data/agregados'
import { fmtFecha, fmtN, fmtPct, mediana } from '@/data/estadistica'
import { cargarTodo, FiguraGasto, FiguraMezcla, FiguraPrevalencia, prevalencia } from './PageClasificacion'
import { FiguraCobertura, FiguraInteraccion, vinculado } from './PagePublicaciones'
import { Cargando, EncabezadoPagina, Enlace, ErrorDatos } from './layout'

const cargar = () => Promise.all([cargarTodo(), cargarPublicaciones()])
const APARTADOS = [['frecuencia', 'Con qué frecuencia aparece cada mensaje'], ['etapas', 'De una etapa a otra'], ['partidos', 'Entre partidos'], ['territorio', 'En el territorio'], ['combinaciones', 'Qué mensajes van juntos'], ['dinero', 'A dónde va el gasto'], ['publicaciones', 'Las publicaciones impulsadas'], ['limites', 'Lo que no se puede concluir']]
const P = ({ children }) => <p className="max-w-[42rem] leading-relaxed mb-4">{children}</p>

function Apartado({ id, children, enlace }) {
  return (
    <section id={id} className="pt-8 scroll-mt-4">
      <h2 className="text-xl mb-3">{APARTADOS.find(a => a[0] === id)[1]}</h2>
      {children}
      {enlace && <p className="text-sm mt-3">{enlace}</p>}
    </section>
  )
}

export default function PageInforme() {
  const { datos, error, reintentar } = useDatos(cargar)
  const r = useMemo(() => {
    if (!datos) return null
    const [[clasif, corr], pubs] = datos
    const filas = clasif.filas
    const pct = (campo, v) => { const { n, k } = contarMensajes(v == null ? filas : filas.filter(x => x[campo] === v)); return Object.fromEntries(CATEGORIAS.map((c, i) => [c.key, k[i] / n])) }
    const juntos = (a, b) => { const x = filas.filter(f => (f.mask >> CAT_POR_KEY[a].bit) & 1); return x.filter(f => (f.mask >> CAT_POR_KEY[b].bit) & 1).length / x.length }
    const total = filas.reduce((s, f) => s + f.gasto, 0)
    const gasto = Object.fromEntries(CATEGORIAS.map(c => [c.key, filas.filter(f => (f.mask >> c.bit) & 1).reduce((s, f) => s + f.gasto, 0) / total]))
    const prev = Object.fromEntries(prevalencia(filas, corr).map(x => [x.c.key, x]))
    const posts = pubs.publicaciones.filter(p => p.nCorpus > 0)
    const med = (red, partido) => mediana(posts.filter(p => p.red === red && (!partido || p.partido === partido)).map(p => p.c1).filter(v => v != null))
    return { filas, corr, pct, juntos, gasto, prev, posts, pubs, med, sinVideo: filas.filter(f => f.formato !== 'video').length / filas.length, media: filas.reduce((s, f) => { let c = 0; for (let i = 0; i < 6; i++) c += (f.mask >> i) & 1; return s + c }, 0) / filas.length,
      etapaN: e => filas.filter(f => f.etapa === e).length, vinc: pubs.anuncios.filter(a => vinculado(a, '', false)).length }
  }, [datos])

  return (
    <>
      <EncabezadoPagina titulo="Informe: cómo leemos los datos">
        Nuestra interpretación, separada de los datos. Las cifras se calculan con los mismos archivos que usan las otras secciones, sin filtros. Son descriptivas: muestran diferencias, no sus causas.
      </EncabezadoPagina>
      {error ? <ErrorDatos error={error} reintentar={reintentar} /> : !r ? <Cargando /> : (
        <div className="contenedor pb-10 border-t border-linea lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-x-12">
          <nav aria-label="Apartados del informe" className="pt-8 text-sm">
            <ol className="space-y-2 lg:sticky lg:top-6">{APARTADOS.map(([id, t]) => <li key={id}><a href={`#${id}`} className="enlace">{t}</a></li>)}</ol>
          </nav>
          <article className="min-w-0">
            <Apartado id="frecuencia" enlace={<Enlace pagina="clasificacion" limpio ancla="cuanto">Explorar estos datos</Enlace>}>
              <P>
                La campaña en Meta fue, sobre todo, promoción de los propios candidatos y listas: el modelo la marca en {fmtPct(r.prev.advocacy.q)} de los anuncios. Como tiende a marcarla de más,
                en los anuncios con video, donde pudimos medir su error, la estimación corregida es {fmtPct(r.prev.advocacy.corr.valor)} (entre {fmtPct(r.prev.advocacy.corr.ic[0])} y {fmtPct(r.prev.advocacy.corr.ic[1])}). Le siguen los mensajes sobre temas públicos, con {fmtPct(r.prev.issue.q)}.
              </P>
              <P>
                Las otras cuatro categorías quedan bastante más abajo. Imagen ({fmtPct(r.prev.image.q)}; en los videos, corregida, {fmtPct(r.prev.image.corr.valor)}), Ceremonial ({fmtPct(r.prev.ceremonial.q)})
                y Llamado a la acción ({fmtPct(r.prev.cta.q)}) están cerca entre sí. Ataque es la menos frecuente: {fmtPct(r.prev.attack.q)}.
              </P>
              <P>
                El formato pesa. Los anuncios sin video son {fmtPct(r.sinVideo)} del total y tienen más llamados a la acción y más mensajes ceremoniales que los videos, y menos de imagen y de temas.
                Parte de esa diferencia puede venir de lo que lee el modelo: de un video, la transcripción de lo que se dice; de una imagen, solo el texto escrito.
              </P>
              <FiguraPrevalencia filas={r.filas} correccion={r.corr} />
            </Apartado>

            <Apartado id="etapas" enlace={<Enlace pagina="clasificacion" limpio ancla="comparar">Explorar estos datos</Enlace>}>
              <P>
                Las internas, la elección nacional y el balotaje tienen reglas y objetivos distintos. Aun así, en lo que marca el modelo, Promoción y Tema ocupan los dos primeros lugares en las tres etapas, y lo que cambia es el orden de las otras cuatro.
              </P>
              <P>
                En el balotaje el Ataque pasa de {fmtPct(r.pct('etapa', 'Internas').attack)} en las internas a {fmtPct(r.pct('etapa', 'Balotaje').attack)}; el Tema, de {fmtPct(r.pct('etapa', 'Internas').issue)} a {fmtPct(r.pct('etapa', 'Balotaje').issue)};
                el Ceremonial, de {fmtPct(r.pct('etapa', 'Nacionales').ceremonial)} en la elección nacional a {fmtPct(r.pct('etapa', 'Balotaje').ceremonial)};
                y el Llamado a la acción cae de {fmtPct(r.pct('etapa', 'Internas').cta)} a {fmtPct(r.pct('etapa', 'Balotaje').cta)}. Lo leemos como una adaptación acotada: ajustes tácticos sobre una jerarquía que se mantiene.
              </P>
              <P>
                El balotaje tiene solo {fmtN(r.etapaN('Balotaje'))} anuncios clasificados, contra {fmtN(r.etapaN('Internas'))} de las internas. La suba del Ataque, además, depende en parte de qué anuncios entran en el corpus, así que conviene tomarla con cautela.
              </P>
              <FiguraMezcla filas={r.filas} dim="etapa" nota="Porcentaje que marcó el modelo, sin corregir; rayas: intervalos de confianza al 95 %. Los niveles de Promoción e Imagen están sobreestimados." />
            </Apartado>

            <Apartado id="partidos" enlace={<Enlace pagina="clasificacion" limpio extra={{ comparar: 'partido' }} ancla="comparar">Explorar estos datos</Enlace>}>
              <P>
                El Frente Amplio, entonces en la oposición, ataca más ({fmtPct(r.pct('partido', 'Frente Amplio').attack)}) que el Partido Nacional ({fmtPct(r.pct('partido', 'Partido Nacional').attack)}) y el Partido Colorado ({fmtPct(r.pct('partido', 'Partido Colorado').attack)}).
                Los dos partidos tradicionales usan más la Imagen ({fmtPct(r.pct('partido', 'Partido Colorado').image)} y {fmtPct(r.pct('partido', 'Partido Nacional').image)}, contra {fmtPct(r.pct('partido', 'Frente Amplio').image)}),
                y los partidos menores son los que más hablan de temas ({fmtPct(r.pct('partido', 'Otros').issue)}).
              </P>
              <FiguraMezcla filas={r.filas} dim="partido" nota="Porcentaje que marcó el modelo, sin corregir; rayas: intervalos de confianza al 95 %." />
            </Apartado>

            <Apartado id="territorio" enlace={<Enlace pagina="clasificacion" limpio extra={{ comparar: 'alcance' }} ancla="comparar">Explorar estos datos</Enlace>}>
              <P>
                Los anuncios del interior son más ceremoniales ({fmtPct(r.pct('alcance', 'Interior').ceremonial)}, contra {fmtPct(r.pct('alcance', 'Montevideo').ceremonial)} en Montevideo) y hablan menos de temas
                ({fmtPct(r.pct('alcance', 'Interior').issue)}, contra {fmtPct(r.pct('alcance', 'Nacional').issue)} en los de alcance nacional). También atacan menos: {fmtPct(r.pct('alcance', 'Interior').attack)}, contra {fmtPct(r.pct('alcance', 'Nacional').attack)} y {fmtPct(r.pct('alcance', 'Montevideo').attack)}.
              </P>
              <FiguraMezcla filas={r.filas} dim="alcance" nota="Porcentaje que marcó el modelo, sin corregir; rayas: intervalos de confianza al 95 %." />
            </Apartado>

            <Apartado id="combinaciones" enlace={<Enlace pagina="clasificacion" limpio ancla="juntos">Explorar estos datos</Enlace>}>
              <P>
                Un anuncio tiene en promedio {r.media.toLocaleString('es-UY', { maximumFractionDigits: 1 })} tipos de mensaje. De los anuncios con Ataque, {fmtPct(r.juntos('attack', 'issue'))} tiene también un Tema:
                cuando se critica, casi siempre es a propósito de un asunto público. La combinación de Ataque y Ceremonial, en cambio, es muy rara ({fmtPct(r.juntos('attack', 'ceremonial'))}).
              </P>
            </Apartado>

            <Apartado id="dinero" enlace={<Enlace pagina="clasificacion" limpio ancla="gasto">Explorar estos datos</Enlace>}>
              <P>
                El gasto sigue de cerca a la cantidad de anuncios, con dos matices. Imagen recibe una parte mayor del dinero ({fmtPct(r.gasto.image)}) que de los anuncios ({fmtPct(r.pct().image)}). Ceremonial y Llamado a la acción, al revés:
                {' '}{fmtPct(r.gasto.ceremonial)} y {fmtPct(r.gasto.cta)} del gasto, para {fmtPct(r.pct().ceremonial)} y {fmtPct(r.pct().cta)} de los anuncios.
              </P>
              <FiguraGasto filas={r.filas} />
            </Apartado>

            <Apartado id="publicaciones" enlace={<Enlace pagina="publicaciones" limpio>Explorar estos datos</Enlace>}>
              <P>
                Pudimos vincular {fmtN(r.vinc)} de los {fmtN(r.filas.length)} anuncios clasificados ({fmtPct(r.vinc / r.filas.length)}) con la publicación que impulsaron. La cobertura no es pareja entre grupos, así que las diferencias de interacción
                describen a las publicaciones encontradas, no a todas.
              </P>
              <FiguraCobertura anuncios={r.pubs.anuncios} base={r.filas} red="" seguro={false} dim="partido" />
              <div className="h-8" />
              <P>
                La interacción está muy concentrada. La publicación mediana de Facebook tiene {fmtN(Math.round(r.med('fb').mediana))} reacciones; {fmtN(r.posts.filter(p => p.red === 'fb' && p.c1 > 1000).length)} de {fmtN(r.posts.filter(p => p.red === 'fb').length)} superan las mil. La del Frente Amplio tiene {fmtN(Math.round(r.med('fb', 'Frente Amplio').mediana))}; la del Partido Nacional, {fmtN(Math.round(r.med('fb', 'Partido Nacional').mediana))};
                la del Partido Colorado, {fmtN(Math.round(r.med('fb', 'Partido Colorado').mediana))}. Parte de esa interacción la trajo el propio anuncio: no mide popularidad espontánea.
              </P>
              <FiguraInteraccion posts={r.posts} red="fb" metrica="c1" dim="partido" />
            </Apartado>

            <Apartado id="limites" enlace={<Enlace pagina="metodologia" limpio ancla="limites">Ver la metodología completa</Enlace>}>
              <ul className="list-disc pl-5 max-w-[42rem] space-y-2 leading-relaxed">
                <li>No se puede decir qué mensaje fue más eficaz: no medimos votos ni opiniones.</li>
                <li>No se puede separar la interacción orgánica de la paga.</li>
                <li>No se puede leer el nivel exacto de Promoción ni de Imagen: los intervalos corregidos son anchos y la corrección solo vale para los videos.</li>
                <li>El error del modelo se midió casi solo con videos: en imágenes y carruseles, que son {fmtPct(r.sinVideo)} de los anuncios, no sabemos cuánto se equivoca.</li>
                <li>No se puede generalizar a toda la campaña: estos son anuncios pagos en Meta, no actos, medios ni otras redes.</li>
                <li>La captura de publicaciones sigue en curso; las cifras de vínculo son del {fmtFecha(r.pubs.vinculoCalculado)}.</li>
              </ul>
            </Apartado>
          </article>
        </div>
      )}
    </>
  )
}
