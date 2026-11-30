// Datos estáticos que genera scripts/generar_datos_proyecto.py en public/data/proyecto/. Se bajan a demanda, una sola vez.
import { useEffect, useState } from 'react'
import { ETAPAS, PARTIDOS, ALCANCES, FORMATOS, alcanceDe } from './categorias'

const BASE = '/data/proyecto'
const cache = new Map()

function unaVez(clave, hacer) {
  if (!cache.has(clave)) {
    const p = hacer()
    p.catch(() => cache.delete(clave))   // si falla, se puede reintentar
    cache.set(clave, p)
  }
  return cache.get(clave)
}

const bajar = (nombre) => unaVez(nombre, async () => {
  const r = await fetch(`${BASE}/${nombre}.json`).catch(() => { throw new Error('No se pudo conectar con el sitio. Revisá la conexión y probá de nuevo.') })
  if (!r.ok) throw new Error(`El sitio respondió con un error (${r.status}).`)
  return r.json()
})

export const cargarMeta = () => bajar('meta')
export const cargarCorreccion = () => bajar('correccion')
export const cargarEjemplos = () => bajar('ejemplos')
export const cargarTextosPublicaciones = () => bajar('publicaciones_textos')
export const cargarDemografia = () => bajar('demografia')
export const cargarBusqueda = () => bajar('busqueda')

// Los 13.310 anuncios del registro.
export const cargarRegistro = () => unaVez('filas-registro', async () => {
  const d = await bajar('registro')
  const filas = d.id.map((id, i) => {
    const [pageId, cuenta] = d.dic.cuenta[d.cuenta[i]]
    const depto = d.dic.depto[d.depto[i]]
    return {
      i, id, pageId, cuenta, inicio: d.inicio[i], fin: d.fin[i],
      partido: d.dic.partido[d.partido[i]], etapa: d.dic.etapa[d.etapa[i]], depto, alcance: alcanceDe(depto),
      formato: d.dic.tipo[d.tipo[i]], candidato: d.dic.candidato[d.candidato[i]], lista: d.dic.lista[d.lista[i]],
      gastoMin: d.glow[i], gastoMax: d.gupp[i], gasto: d.gasto[i], impMin: d.ilow[i], impMax: d.iupp[i], imp: d.imp[i],
      red: d.red[i], mask: d.mask[i], fb: d.fb[i], ig: d.ig[i], nivel: d.nivel[i],
    }
  })
  return { filas, porId: new Map(filas.map(f => [f.id, f])) }
})

// Texto, demografía y departamentos de un anuncio.
export const cargarDetalle = async (id) =>
  (await bajar(`anuncios/${String(Number(id.slice(-6)) % 100).padStart(2, '0')}`))[id] || null

// Corpus clasificado (N = 11.871), sin ids.
export const cargarClasificacion = () => unaVez('filas-clasificacion', async () => {
  const d = await bajar('clasificacion')
  const filas = d.cat.map((mask, i) => ({
    mask, etapa: d.dic.etapa[d.etapa[i]], partido: d.dic.partido[d.partido[i]], alcance: d.dic.alcance[d.alcance[i]],
    formato: d.dic.tipo[d.tipo[i]], mes: d.dic.mes[d.mes[i]], gasto: d.gasto[i],
  }))
  return { filas, meses: d.dic.mes, n: d.n }
})

// Publicaciones vinculadas. c1..c3: Facebook = reacciones, comentarios, compartidos · Instagram = me gusta, comentarios, reproducciones
export const cargarPublicaciones = () => unaVez('filas-publicaciones', async () => {
  const d = await bajar('publicaciones')
  const publicaciones = d.publicaciones.map((p, i) => ({
    i, red: p.p, id: p.id, clave: `${p.p}:${p.id}`, cuenta: p.cuenta, fecha: p.f, medio: p.m, vinculo: p.v, nCorpus: p.nc, nAnuncios: p.na,
    c1: p.n[0], c2: p.n[1], c3: p.n[2],
    etapa: p.etapa != null ? ETAPAS[p.etapa] : null, partido: p.partido != null ? PARTIDOS[p.partido] : null,
    alcance: p.alcance != null ? ALCANCES[p.alcance] : null, mask: p.cat ?? 0,
  }))
  const anuncios = d.anuncios_corpus.map(([b, e, pa, al, ti, mask]) => ({
    fb: !!(b & 1), ig: !!(b & 2), fbSeguro: !!(b & 4), igSeguro: !!(b & 8),
    etapa: ETAPAS[e], partido: PARTIDOS[pa], alcance: ALCANCES[al], formato: FORMATOS[ti], mask,
  }))
  return { publicaciones, anuncios, porClave: new Map(publicaciones.map(p => [p.clave, p])), periodo: d.periodo,
    vinculoCalculado: d.vinculo_calculado, capturaHasta: d.captura_hasta }
})

export { urlAnuncio, urlPublicacion, reconocerEnlace } from './enlaces.js'

// Carga con estados: { datos, error, reintentar }
export function useDatos(cargar) {
  const [estado, setEstado] = useState({ datos: null, error: null })
  const [intento, setIntento] = useState(0)
  useEffect(() => {
    let vivo = true
    setEstado(e => ({ ...e, error: null }))
    cargar().then(datos => vivo && setEstado({ datos, error: null }), error => vivo && setEstado({ datos: null, error }))
    return () => { vivo = false }
  }, [intento])   // `cargar` es estable: cada página pasa siempre la misma función
  return { ...estado, reintentar: () => setIntento(n => n + 1) }
}

export function descargarCsv(nombre, columnas, filas) {
  const celda = (v) => {
    if (v == null) return ''
    let s = typeof v === 'number' ? String(v).replace('.', ',') : String(v)
    if (/^[=+\-@\t\r]/.test(s) && typeof v !== 'number') s = `'${s}`   // evita que la planilla lo ejecute como fórmula
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  // «;» y coma decimal: abre bien en planillas en español
  const texto = [columnas, ...filas].map(f => f.map(celda).join(';')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['﻿' + texto], { type: 'text/csv;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `${nombre}.csv` })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
