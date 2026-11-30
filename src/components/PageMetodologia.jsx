// Metodología, para público general. Las cifras de control salen de public/data/proyecto/meta.json.
import { Fragment, useState } from 'react'
import { CATEGORIAS } from '@/data/categorias'
import { cargarMeta, useDatos } from '@/data/proyecto'
import { fmtFecha, fmtN, fmtPct, fmtUsd } from '@/data/estadistica'
import { Cargando, EncabezadoPagina, ErrorDatos, Seccion } from './layout'
import { Figura, Glifo, GraficoFilas } from './graficos'
import { CITA } from './Pie'

const P = ({ children }) => <p className="max-w-[42rem] leading-relaxed mb-3">{children}</p>
// α de Krippendorff de la tercera ronda, con IC 95 % (informe de adjudicación de la Ronda 3, 968 anuncios)
const ALFA = [['issue', 0.77, 0.72, 0.81], ['cta', 0.76, 0.69, 0.82], ['attack', 0.72, 0.64, 0.78], ['ceremonial', 0.71, 0.65, 0.77], ['advocacy', 0.66, 0.60, 0.72], ['image', 0.50, 0.44, 0.55]]
const dos = v => v.toLocaleString('es-UY', { minimumFractionDigits: 2 })

function Proceso({ m }) {
  const pasos = [
    ['Descarga', `${fmtN(m.registro.anuncios)} anuncios de la Biblioteca de Anuncios de Meta`],
    ['Texto', 'lo escrito, lo que aparece en la imagen y lo que se dice en el video'],
    ['Codificación a mano', `${fmtN(1394)} anuncios leídos y etiquetados por personas`],
    ['Modelo', 'aprende de esa muestra y se prueba una vez con anuncios que no vio'],
    ['Clasificación', `${fmtN(m.clasificacion.n)} anuncios en seis tipos de mensaje`],
  ]
  return (
    <figure className="border-t-2 border-ucu pt-4" aria-label="Pasos del proceso">
      <ol className="grid md:grid-cols-5 gap-y-5">
        {pasos.map(([t, x], i) => (
          <li key={t} className="relative pl-8 md:pl-0 md:pr-5">
            <span aria-hidden className="absolute left-[0.7rem] top-6 bottom-[-1.25rem] w-px bg-linea md:left-7 md:right-0 md:top-[0.8rem] md:bottom-auto md:h-px md:w-auto" style={i === 4 ? { display: 'none' } : undefined} />
            <span aria-hidden className="absolute left-0 top-0 md:static flex items-center justify-center w-6 h-6 border border-ucu bg-white text-ucu text-sm relative z-[1]">{i + 1}</span>
            <p className="font-semibold text-ucu md:mt-2">{t}</p>
            <p className="text-sm text-suave">{x}</p>
          </li>
        ))}
      </ol>
      <p className="mt-5 pt-3 border-t border-linea text-sm"><span className="font-semibold text-ucu">En paralelo, las publicaciones.</span> <span className="text-suave">Captura de las páginas públicas de los anunciantes y vínculo de {fmtN(m.publicaciones.anuncios_corpus_vinculados)} anuncios clasificados con la publicación que impulsaron.</span></p>
    </figure>
  )
}

export default function PageMetodologia() {
  const { datos: m, error, reintentar } = useDatos(cargarMeta)
  const [copiado, setCopiado] = useState('')
  const copiar = () => (navigator.clipboard ? navigator.clipboard.writeText(CITA) : Promise.reject()).then(() => setCopiado('Copiada'), () => setCopiado('No se pudo copiar; seleccioná el texto'))
  return (
    <>
      <EncabezadoPagina titulo="Metodología">Cómo reunimos los anuncios, cómo los leímos y clasificamos, cómo los vinculamos con sus publicaciones y qué límites tiene cada paso.</EncabezadoPagina>
      {error ? <ErrorDatos error={error} reintentar={reintentar} /> : !m ? <Cargando /> : (
        <Fragment>
          <div className="contenedor pb-4"><Proceso m={m} /></div>
          <Seccion id="descarga" titulo="1. Descarga">
            <P>Meta publica en su Biblioteca de Anuncios los avisos sobre temas sociales, electorales o políticos: quién los pagó, un rango de gasto, un rango de impresiones y a qué público llegaron. Descargamos los {fmtN(m.registro.anuncios)} anuncios de {fmtN(m.registro.cuentas)} cuentas de partidos, listas y candidatos que circularon entre octubre de 2023 y noviembre de 2024: {fmtN(m.registro.etapas.Internas)} de las internas, {fmtN(m.registro.etapas.Nacionales)} de la elección nacional y {fmtN(m.registro.etapas.Balotaje)} del balotaje.</P>
            <P>La descarga se hizo en dos tandas. La primera, en 2024, le pidió a la API los anuncios con el término de búsqueda «NULL», que la API toma como una palabra a buscar y no como «sin filtro»: devolvió casi todos los videos y muy pocas imágenes y carruseles. En noviembre de 2026 descargamos todo de nuevo, página por página y sin término de búsqueda, y sumamos los {fmtN(8158)} anuncios de campaña que faltaban. El sitio muestra las dos tandas juntas.</P>
            <P>El gasto que se muestra es el punto medio del rango que informa Meta. Los anuncios pagados en pesos se convierten a dólares con el tipo de cambio de su período. La suma, {fmtUsd(m.registro.gasto_usd)}, es una estimación. En {fmtN(m.registro.impresiones_sin_tope)} anuncios el rango de impresiones no tiene tope (un millón o más) y se cuenta el mínimo.</P>
          </Seccion>
          <Seccion id="texto" titulo="2. Texto">
            <P>De los {fmtN(m.registro.anuncios)} anuncios, {fmtN(m.registro.tipos.video)} son videos. Para cada anuncio armamos un texto con lo escrito, lo que aparece en la imagen o la portada (reconocimiento automático) y lo que se dice (transcripción automática del audio). Todo el análisis se hace sobre ese texto: el modelo no mira imágenes.</P>
            <P>El texto de las imágenes se leyó con Google Cloud Vision en la primera tanda y con PaddleOCR, un programa abierto que corre en nuestra computadora, en la segunda. En {fmtN(1119)} anuncios leídos con los dos, la clasificación salió casi idéntica. Los {fmtN(287)} videos de la segunda tanda no tienen transcripción.</P>
          </Seccion>
          <Seccion id="codificacion" titulo="3. Codificación a mano">
            <P>Una muestra de {fmtN(1394)} anuncios, estratificada por partido, etapa y departamento, se codificó a mano con una guía escrita. Cada anuncio puede tener varios tipos de mensaje:</P>
            <dl className="max-w-[42rem] mb-4">{CATEGORIAS.map(c => <div key={c.key} className="border-t border-linea py-2 sm:grid sm:grid-cols-[11rem_1fr] gap-x-4"><dt className="flex items-center gap-2 font-semibold"><Glifo forma={c.glifo} color={c.color} size={12} />{c.label}</dt><dd>{c.definicion}</dd></div>)}</dl>
            <P>Dos codificadores trabajaron por separado sobre los {fmtN(976)} anuncios con los que se entrena el modelo, en tres rondas. Entre una y otra se revisaron los desacuerdos y se precisó la guía. La etiqueta final de los casos en que no coincidían la decidió una tercera persona. Los {fmtN(418)} restantes, que sirven para ajustar el modelo y para la prueba final, los codificó una sola persona con la misma guía.</P>
            <P>El acuerdo entre los dos codificadores se mide con el alfa de Krippendorff: 0 equivale al azar y 1, a coincidir siempre. El promedio de las seis categorías pasó de 0,49 a 0,62 y a 0,69 en la tercera ronda. El objetivo era 0,70 por categoría: lo alcanzan cuatro de seis. Imagen queda lejos y se reporta como limitación.</P>
            <Figura titulo="Acuerdo entre codificadores por categoría, tercera ronda" fuente="codificación propia" n={968} unidad="anuncios codificados por las dos personas" nota="Alfa de Krippendorff con intervalo de confianza al 95 %. Objetivo: 0,70."
              datos={{ nombre: 'acuerdo_codificadores', columnas: ['Tipo de mensaje', 'Alfa', 'IC 95 % inf.', 'IC 95 % sup.'], filas: () => ALFA.map(([k, ...v]) => [CATEGORIAS.find(c => c.key === k).label, ...v]) }}>
              <GraficoFilas etiqueta="Alfa de Krippendorff por categoría" max={1} ticks={[0, 0.25, 0.5, 0.7, 1]} formato={v => dos(v).replace(/,?0+$/, '') || '0'} eje="alfa de Krippendorff"
                filas={ALFA.map(([k, a, lo, hi]) => { const c = CATEGORIAS.find(x => x.key === k); return { key: k, label: c.label, glifo: c.glifo, color: c.color, valor: dos(a), aria: `${c.label}: ${dos(a)}`, marcas: [{ valor: a, ic: [lo, hi], forma: c.glifo, color: c.color }], detalle: <p><strong>{c.label}</strong>: {dos(a)} (entre {dos(lo)} y {dos(hi)}).</p> } })} />
            </Figura>
          </Seccion>
          <Seccion id="modelo" titulo="4. Modelo">
            <P>Usamos mmBERT, un modelo de lenguaje multilingüe que puede leer textos largos. Lo entrenamos tres veces, desde puntos de partida distintos, y promediamos sus respuestas.</P>
            <P>La prueba final se hizo una sola vez, con {fmtN(209)} anuncios que el modelo no había visto. Su F1 promedio por categoría, que combina cuántos de los que marca son correctos y cuántos de los correctos encuentra, fue 0,79 (entre 0,74 y 0,83; el máximo es 1). Con Ataque hay solo 13 casos en la prueba, así que su resultado es incierto.</P>
            <P>El modelo marca de más Promoción e Imagen: en la prueba, de los anuncios en que marcó Imagen, solo poco más de la mitad la tenían según la codificación a mano. Los porcentajes que se muestran son los que marcó el modelo, sin corregir. La prueba es casi toda de videos (193 de 209), así que el error en imágenes y carruseles no está medido. Los {fmtN(m.clasificacion.n)} anuncios clasificados excluyen la muestra codificada a mano, los que no tienen texto y los que no correspondían al estudio.</P>
          </Seccion>
          <Seccion id="publicaciones" titulo="5. Publicaciones">
            <P>Recorrimos las páginas públicas de los anunciantes en Facebook y sus perfiles en Instagram, y guardamos la fecha, el texto y los contadores visibles de cada publicación. El sitio no muestra comentarios ni datos de quien comenta.</P>
            <P>Meta no informa qué anuncio salió de qué publicación, así que el vínculo se infiere: misma cuenta, mismo texto y una fecha compatible. Es <strong>seguro</strong> cuando una sola publicación coincide, con un texto de al menos 80 caracteres, y el anuncio empieza entre 3 días antes y 60 después. Es <strong>probable</strong> cuando había varias candidatas resueltas por la fecha, o pasaron hasta 180 días. Los dudosos no se usan.</P>
            <P>Al {fmtFecha(m.publicaciones.vinculo_calculado)}, {fmtN(m.publicaciones.anuncios_corpus_vinculados)} de los {fmtN(m.clasificacion.n)} anuncios clasificados tienen publicación vinculada ({fmtPct(m.publicaciones.anuncios_corpus_vinculados / m.clasificacion.n)}). La captura sigue en curso.</P>
          </Seccion>
          <Seccion id="limites" titulo="Límites">
            <ul className="list-disc pl-5 max-w-[42rem] space-y-2 leading-relaxed">
              <li>El pedido de voto cuenta como Promoción, no como Llamado a la acción. En versiones anteriores del sitio no era así, y por eso ese porcentaje bajó.</li>
              <li>Solo se analiza texto. {fmtN(m.registro.videos_clasificados_sin_transcripcion)} de los {fmtN(m.registro.videos_clasificados)} videos clasificados no tienen transcripción utilizable.</li>
              <li>Imagen es la categoría menos confiable, también para las personas.</li>
              <li>Gasto e impresiones son rangos. Las diferencias chicas entre grupos pueden deberse a eso.</li>
              <li>Los contadores suman interacción orgánica y paga, y son los del día de la captura. Instagram muestra las reproducciones en muy pocas publicaciones.</li>
              <li>Que un anuncio no tenga publicación vinculada no quiere decir que no exista.</li>
            </ul>
          </Seccion>
          <Seccion id="citar" titulo="Cómo citar">
            <p className="max-w-[42rem] mb-2">{CITA}</p>
            <button type="button" className="boton" onClick={copiar}>Copiar la cita</button> <span role="status" className="text-sm ml-2">{copiado}</span>
          </Seccion>
        </Fragment>
      )}
    </>
  )
}
