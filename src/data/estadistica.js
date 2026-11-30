// Estadística y formatos (es-UY) que usa todo el sitio.

// Intervalo de Wilson al 95 % para k/n, en proporción.
export function wilson(k, n, z = 1.96) {
  if (!n) return [NaN, NaN]
  const p = k / n, den = 1 + (z * z) / n
  const centro = (p + (z * z) / (2 * n)) / den
  const media = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / den
  return [Math.max(0, centro - media), Math.min(1, centro + media)]
}

export function cuantil(ordenados, q) {
  if (!ordenados.length) return NaN
  const pos = (ordenados.length - 1) * q, i = Math.floor(pos), f = pos - i
  return i + 1 < ordenados.length ? ordenados[i] * (1 - f) + ordenados[i + 1] * f : ordenados[i]
}

export function mediana(valores) {
  const v = valores.filter(Number.isFinite).sort((a, b) => a - b)
  return { mediana: cuantil(v, 0.5), q1: cuantil(v, 0.25), q3: cuantil(v, 0.75), n: v.length }
}

// Prevalencia corregida por el error del clasificador (Rogan y Gladen, 1978): p = (q + E − 1) / (S + E − 1).
// S y E se midieron en test; el intervalo sale de las réplicas bootstrap del test.
const rg = (q, s, e) => { const den = s + e - 1; return den > 0 ? Math.min(1, Math.max(0, (q + e - 1) / den)) : NaN }
export function prevalenciaCorregida(q, cat) {
  const boot = cat.S.map((s, i) => (s == null || cat.E[i] == null ? NaN : rg(q, s, cat.E[i]))).filter(Number.isFinite).sort((a, b) => a - b)
  return { valor: rg(q, cat.sensibilidad, cat.especificidad), ic: [cuantil(boot, 0.025), cuantil(boot, 0.975)] }
}

const es = (v, o) => Number(v).toLocaleString('es-UY', o)
export const fmtN = (n) => (n == null || !Number.isFinite(Number(n)) ? '—' : es(n))
export const fmtPct = (p, dec = 0) => (p == null || !Number.isFinite(p) ? '—' : `${es(p * 100, { minimumFractionDigits: dec, maximumFractionDigits: dec })} %`)
export const fmtUsd = (v) => (v == null || !Number.isFinite(v) ? '—' : `US$ ${es(v, { maximumFractionDigits: v < 10 ? 2 : 0 })}`)
export function fmtCompacto(v) {
  if (v >= 1e6) return `${es(v / 1e6, { maximumFractionDigits: 1 })} M`
  if (v >= 1e4) return `${es(v / 1e3, { maximumFractionDigits: 0 })} mil`
  return es(v, { maximumFractionDigits: v < 10 ? 1 : 0 })
}
export const fmtMetrica = (metrica, v) => (metrica === 'gasto' ? fmtUsd(v) : fmtN(Math.round(v)))
export const fmtMetricaCorta = (metrica, v) => `${metrica === 'gasto' ? 'US$ ' : ''}${fmtCompacto(v)}`
export const rango = (min, max, f = fmtN) => (max == null ? `${f(min)} o más` : `${f(min)} a ${f(max)}`)

const MESES = ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'set.', 'oct.', 'nov.', 'dic.']
export function fmtMes(ym) { const [y, m] = ym.split('-'); return `${MESES[m - 1]} ${y}` }
export function fmtFecha(iso, corta = false) {
  if (!iso) return '—'
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return corta ? `${MESES[m - 1]} ${y}` : `${d} ${MESES[m - 1]} ${y}`
}
