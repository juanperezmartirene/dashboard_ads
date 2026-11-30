// Agregados que se calculan en el navegador a partir de las filas filtradas.
import { CATEGORIAS, PARTIDOS, DEPARTAMENTOS } from './categorias.js'

const suma = (filas, campo) => filas.reduce((s, r) => s + (r[campo] || 0), 0)
export const METRICAS = [
  { value: 'anuncios', label: 'Anuncios' }, { value: 'gasto', label: 'Gasto' }, { value: 'imp', label: 'Impresiones' },
]
export const valorDe = (filas, metrica) => (metrica === 'anuncios' ? filas.length : suma(filas, metrica))

export function totales(filas) {
  const gasto = suma(filas, 'gasto'), imp = suma(filas, 'imp')
  return { anuncios: filas.length, gasto, imp, cuentas: new Set(filas.map(r => r.pageId)).size, impPorDolar: gasto > 0 ? imp / gasto : null }
}

export const porGrupo = (filas, campo, grupos, metrica) =>
  grupos.map(g => ({ g, valor: valorDe(filas.filter(r => r[campo] === g), metrica) }))

export const porDepartamento = (filas, metrica) => porGrupo(filas, 'depto', DEPARTAMENTOS, metrica)

function lunes(fecha) {
  const d = new Date(`${fecha}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

// Serie semanal completa (incluye las semanas sin anuncios, en 0) por partido y total.
export function porSemana(filas, metrica) {
  const m = new Map()
  for (let d = new Date('2023-09-25T12:00:00Z'); d <= new Date('2024-11-18T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 7))
    m.set(d.toISOString().slice(0, 10), { Total: 0, ...Object.fromEntries(PARTIDOS.map(p => [p, 0])) })
  filas.forEach(r => {
    const f = m.get(lunes(r.inicio))
    if (!f) return
    const v = metrica === 'anuncios' ? 1 : r[metrica] || 0
    f.Total += v
    f[r.partido] += v
  })
  return { semanas: [...m.keys()], filas: [...m.values()] }
}

export function cuentasPrincipales(filas, metrica, n = 10) {
  const m = new Map()
  filas.forEach(r => {
    const c = m.get(r.pageId) || { pageId: r.pageId, cuenta: r.cuenta, partidos: new Map(), valor: 0 }
    c.valor += metrica === 'anuncios' ? 1 : r[metrica] || 0
    c.partidos.set(r.partido, (c.partidos.get(r.partido) || 0) + 1)
    m.set(r.pageId, c)
  })
  return [...m.values()].sort((a, b) => b.valor - a.valor).slice(0, n)
    .map(c => ({ ...c, partido: [...c.partidos].sort((a, b) => b[1] - a[1])[0][0] }))
}

// Edad y género: promedio de los porcentajes de cada anuncio, ponderado por impresiones o gasto.
export function piramide(filas, demo, peso) {
  const acum = new Array(14).fill(0)
  let total = 0, n = 0
  filas.forEach(r => {
    const d = demo.valores[r.i]
    const w = r[peso] || 0
    if (!d || !w) return
    n++
    total += w
    for (let k = 0; k < 14; k++) acum[k] += d[k] * w
  })
  if (!total) return null
  return { n, filas: demo.edades.map((edad, j) => ({ edad, mujeres: acum[j * 2] / total / 1e4, hombres: acum[j * 2 + 1] / total / 1e4 })) }
}

// Cuántas filas tienen cada tipo de mensaje.
export function contarMensajes(filas) {
  const k = CATEGORIAS.map(c => filas.reduce((s, r) => s + (r.mask > 0 ? (r.mask >> c.bit) & 1 : 0), 0))
  return { n: filas.length, k }
}
