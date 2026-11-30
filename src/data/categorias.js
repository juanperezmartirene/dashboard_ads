// Nombres, colores y formas de todo el sitio (fuente única).
// Tipos de mensaje: tipología de Stromer-Galley, guía de codificación v14. Paleta Okabe–Ito; el par Imagen / Llamado a la
// acción queda en 7,6 de separación con daltonismo deuteranópico, por eso cada tipo lleva además una forma y el color
// nunca va solo. `bit` = posición en la máscara que genera scripts/generar_datos_proyecto.py.

export const CATEGORIAS = [
  { key: 'advocacy', bit: 0, label: 'Promoción', corto: 'Prom.', color: '#0072B2', glifo: 'circulo',
    definicion: 'Presenta de forma favorable al propio candidato, lista o partido: propuestas, logros o cualidades. Incluye el pedido de voto.' },
  { key: 'issue', bit: 1, label: 'Tema', corto: 'Tema', color: '#E69F00', glifo: 'cuadrado',
    definicion: 'Habla de un asunto público concreto: un problema, una política, una propuesta o un resultado de gestión.' },
  { key: 'image', bit: 2, label: 'Imagen', corto: 'Imag.', color: '#009E73', glifo: 'triangulo',
    definicion: 'Destaca rasgos personales o políticos de alguien: trayectoria, valores, estilo, cercanía.' },
  { key: 'cta', bit: 3, label: 'Llamado a la acción', corto: 'Llam.', color: '#CC79A7', glifo: 'rombo',
    definicion: 'Pide hacer algo concreto por la campaña, más allá de votar: sumarse, ir a un acto, escribir, compartir.' },
  { key: 'attack', bit: 4, label: 'Ataque', corto: 'Ataq.', color: '#D55E00', glifo: 'triangulo-abajo',
    definicion: 'Critica a un adversario identificable: su gestión, sus propuestas o su persona.' },
  { key: 'ceremonial', bit: 5, label: 'Ceremonial', corto: 'Cer.', color: '#56B4E9', glifo: 'estrella',
    definicion: 'Agradece, celebra, conmemora o acompaña: fechas, actos, recorridas, localidades.' },
]
export const CAT_POR_KEY = Object.fromEntries(CATEGORIAS.map(c => [c.key, c]))
export const CLAVES_CAT = CATEGORIAS.map(c => c.key)

export const tieneCategoria = (fila, key) => {
  const c = CAT_POR_KEY[key]
  return !!c && fila.mask > 0 && (fila.mask & (1 << c.bit)) !== 0
}
export const categoriasDe = (fila) => CATEGORIAS.filter(c => tieneCategoria(fila, c.key))

export const ETAPAS = ['Internas', 'Nacionales', 'Balotaje']
export const PARTIDOS = ['Frente Amplio', 'Partido Nacional', 'Partido Colorado', 'Otros']
export const ALCANCES = ['Nacional', 'Montevideo', 'Interior']
// Formato según la Biblioteca de Anuncios (desde la v24, con la descarga de 2026: antes era video / imagen / texto).
export const FORMATOS = ['video', 'imagen', 'carrusel', 'dinamico', 'otro']
export const FORMATO_LABEL = { video: 'Video', imagen: 'Una imagen', carrusel: 'Varias imágenes o carrusel', dinamico: 'Dinámico sin video', otro: 'Otro o sin dato' }
export const DEPARTAMENTOS = ['Artigas', 'Canelones', 'Cerro Largo', 'Colonia', 'Durazno', 'Flores', 'Florida', 'Lavalleja', 'Maldonado',
  'Montevideo', 'Paysandú', 'Río Negro', 'Rivera', 'Rocha', 'Salto', 'San José', 'Soriano', 'Tacuarembó', 'Treinta y Tres']

// Estilo de cada grupo: [forma, color]
export const ESTILO = {
  partido: { 'Frente Amplio': ['circulo', '#C79A00'], 'Partido Nacional': ['cuadrado', '#1D8FD1'], 'Partido Colorado': ['triangulo', '#D33A3A'], Otros: ['rombo', '#6B7280'] },
  etapa: { Internas: ['circulo', '#7FA3CC'], Nacionales: ['cuadrado', '#3D6FA8'], Balotaje: ['triangulo', '#173363'] },
  alcance: { Nacional: ['circulo', '#173363'], Montevideo: ['cuadrado', '#0096D1'], Interior: ['triangulo', '#6B7280'] },
  formato: { video: ['circulo', '#173363'], imagen: ['cuadrado', '#0096D1'], carrusel: ['triangulo', '#C79A00'], dinamico: ['rombo', '#3D6FA8'], otro: ['triangulo-abajo', '#6B7280'] },
}
export const alcanceDe = (depto) => (!depto || depto === 'Nacional' ? 'Nacional' : depto === 'Montevideo' ? 'Montevideo' : 'Interior')
export const ELECCIONES = [{ fecha: '2024-06-30', label: 'Internas' }, { fecha: '2024-10-27', label: 'Nacionales' }, { fecha: '2024-11-24', label: 'Balotaje' }]
