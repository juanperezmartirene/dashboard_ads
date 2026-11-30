// Pruebas de los cálculos y de los datos publicados. `npm.cmd test` (node --test, sin dependencias).
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { wilson, mediana, prevalenciaCorregida } from '../src/data/estadistica.js'
import { aplicarFiltros, FILTROS_VACIOS } from '../src/data/filters.js'
import { contarMensajes, porSemana, totales, cuentasPrincipales } from '../src/data/agregados.js'
import { alcanceDe, CATEGORIAS, tieneCategoria } from '../src/data/categorias.js'
import { reconocerEnlace } from '../src/data/enlaces.js'

const dir = path.resolve(import.meta.dirname, '../public/data/proyecto')
const leer = (n) => JSON.parse(fs.readFileSync(path.join(dir, `${n}.json`), 'utf8'))
const cerca = (a, b, tol = 1e-3) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`)

test('intervalo de Wilson (valores de referencia)', () => {
  const [a, b] = wilson(81, 263)
  cerca(a, 0.2553); cerca(b, 0.3662)
  assert.ok(wilson(0, 10)[0] === 0 && Number.isNaN(wilson(0, 0)[0]))
})
test('mediana y cuartiles', () => assert.deepEqual(mediana([4, 1, 3, 2, 5]), { mediana: 3, q1: 2, q3: 4, n: 5 }))
test('prevalencia corregida reproduce el informe del modelo final (n = 10.644)', () => {
  const c = leer('correccion').categorias
  const a = prevalenciaCorregida(0.868, c.advocacy), i = prevalenciaCorregida(0.407, c.image)
  cerca(a.valor, 0.711, 0.004); cerca(a.ic[0], 0.570, 0.006); cerca(a.ic[1], 0.791, 0.006)
  cerca(i.valor, 0.209, 0.004); cerca(i.ic[0], 0.084, 0.006); cerca(i.ic[1], 0.316, 0.006)
})
test('filtros', () => {
  const f = [{ partido: 'Otros', etapa: 'Internas', alcance: 'Interior', depto: 'Salto', formato: 'video', mask: 16 }, { partido: 'Frente Amplio', etapa: 'Balotaje', alcance: 'Nacional', depto: 'Nacional', formato: 'texto', mask: -1 }]
  assert.equal(aplicarFiltros(f, FILTROS_VACIOS).length, 2)
  assert.equal(aplicarFiltros(f, { ...FILTROS_VACIOS, partido: ['Otros'] }).length, 1)
  assert.equal(aplicarFiltros(f, { ...FILTROS_VACIOS, cat: 'attack' }).length, 1)
  assert.equal(aplicarFiltros(f, { ...FILTROS_VACIOS, etapa: 'Internas' }, { ignorar: ['etapa'] }).length, 2)
  assert.equal(tieneCategoria(f[1], 'attack'), false, 'sin clasificar (-1) no tiene ningún tipo')
  assert.equal(alcanceDe('Nacional'), 'Nacional'); assert.equal(alcanceDe('Salto'), 'Interior')
})
test('reconocer enlaces pegados', () => {
  const reg = { porId: new Map([['412145221590771', 1]]) }, pubs = { porClave: new Map([['fb:971028174681731', 1], ['ig:C6_a-b', 1]]) }
  assert.equal(reconocerEnlace(' 412145221590771 ', reg, pubs), 'a:412145221590771')
  assert.equal(reconocerEnlace('https://www.facebook.com/ads/library/?active_status=all&id=412145221590771', reg, pubs), 'a:412145221590771')
  assert.equal(reconocerEnlace('https://www.facebook.com/pagina/posts/971028174681731', reg, pubs), 'p:fb:971028174681731')
  assert.equal(reconocerEnlace('https://www.instagram.com/reel/C6_a-b/?x=1', reg, pubs), 'p:ig:C6_a-b')
  assert.equal(reconocerEnlace('hola', reg, pubs), null)
})
test('registro: 21.468 anuncios (13.310 de 2024 + 8.158 de 2026), columnas parejas, ids únicos y como texto', () => {
  const r = leer('registro')
  assert.equal(r.n, 21468)
  Object.entries(r).filter(([k]) => !['n', 'dic'].includes(k)).forEach(([k, v]) => assert.equal(v.length, r.n, k))
  assert.equal(new Set(r.id).size, r.n)
  assert.ok(r.id.every(i => typeof i === 'string' && /^\d+$/.test(i)))
})
test('gasto: suma igual al control, dentro del rango, y los pesos no se convierten dos veces', () => {
  const r = leer('registro'), m = leer('meta').registro
  cerca(r.gasto.reduce((a, b) => a + b, 0), m.gasto_usd, 20)
  assert.equal(m.gasto_distinto_del_crudo, 0)
  assert.ok(r.gasto.every((g, i) => g >= r.glow[i] - 0.01 && g <= r.gupp[i] + 0.01))
  // Un anuncio de 0 a 99 pesos (tipo de cambio 39,4) vale 1,26 dólares, no 0,04 (error publicado hasta el 2026-11-24)
  cerca(r.gasto[r.id.indexOf('1232472487792220')], 1.2563, 0.001)
})
test('formatos, etapas y clasificación coinciden con las fuentes', () => {
  const r = leer('registro'), m = leer('meta').registro
  assert.deepEqual(m.tipos, { video: 12878, imagen: 4830, carrusel: 2448, dinamico: 1166, otro: 146 })
  assert.deepEqual(m.etapas, { Internas: 11480, Nacionales: 9306, Balotaje: 682 })
  const cl = leer('clasificacion')
  assert.equal(cl.n, 20029)
  assert.equal(r.mask.filter(x => x >= 0).length, 20029)
  const { k } = contarMensajes(cl.cat.map(mask => ({ mask })))
  assert.equal(k[CATEGORIAS.findIndex(c => c.key === 'attack')], 2023)
})
test('publicaciones: período, vínculo, sin comentarios ni datos de personas', () => {
  const p = leer('publicaciones'), [desde, hasta] = p.periodo
  assert.deepEqual(p.periodo, ['2023-10-01', '2024-11-24'])
  const claves = new Set(p.publicaciones.flatMap(x => Object.keys(x)))
  const permitidas = ['p', 'id', 'cuenta', 'f', 'm', 'n', 'v', 'nc', 'na', 'partido', 'etapa', 'alcance', 'cat', 'gasto']
  assert.deepEqual([...claves].filter(k => !permitidas.includes(k)), [])
  assert.ok(p.publicaciones.every(x => x.f >= desde && x.f <= hasta && ['seguro', 'probable'].includes(x.v)))
  assert.equal(leer('publicaciones_textos').length, p.publicaciones.length)
  const r = leer('registro')
  for (const red of ['fb', 'ig']) r[red].forEach(ix => { if (ix != null) assert.equal(p.publicaciones[ix].p, red) })
})
test('ningún archivo publicado contiene credenciales', () => {
  const recorrer = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? recorrer(path.join(d, e.name)) : path.join(d, e.name)))
  for (const f of recorrer(dir)) assert.ok(!/EAA[A-Za-z0-9]{60,}|access_token=/.test(fs.readFileSync(f, 'utf8')), f)
})
test('agregados', () => {
  const f = [{ pageId: '1', cuenta: 'x', partido: 'Otros', gasto: 2, imp: 10, inicio: '2024-06-30' }, { pageId: '1', cuenta: 'x', partido: 'Otros', gasto: 3, imp: 40, inicio: '2024-10-21' }]
  assert.deepEqual(totales(f), { anuncios: 2, gasto: 5, imp: 50, cuentas: 1, impPorDolar: 10 })
  const s = porSemana(f, 'gasto')
  assert.equal(s.filas[s.semanas.indexOf('2024-06-24')].Total, 2); assert.equal(s.filas[s.semanas.indexOf('2024-10-21')].Otros, 3)
  assert.equal(cuentasPrincipales(f, 'anuncios')[0].valor, 2)
})
