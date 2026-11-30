// Enlaces a Meta y reconocimiento de lo que alguien pega en un buscador.
export const urlPublicacion = (p) => (p.red === 'fb' ? `https://www.facebook.com/${p.id}` : `https://www.instagram.com/p/${p.id}/`)
export const urlAnuncio = (id) => `https://www.facebook.com/ads/library/?id=${id}`

// ID de anuncio, enlace de la Biblioteca o enlace de una publicación -> 'a:<id>' | 'p:<red>:<id>' | null
export function reconocerEnlace(texto, registro, pubs) {
  const t = texto.trim()
  const id = t.match(/ads\/library\/?\?.*?\bid=(\d{8,})/)?.[1] || (/^\d{8,}$/.test(t) ? t : null)
  if (id && registro?.porId.has(id)) return `a:${id}`
  const ig = t.match(/instagram\.com\/(?:[^/]+\/)?(?:p|reel|tv)\/([\w-]+)/)?.[1]
  if (ig && pubs?.porClave.has(`ig:${ig}`)) return `p:ig:${ig}`
  const fb = t.match(/facebook\.com\/(?:.*?[/=])?(\d{8,})\/?(?:[?#&].*)?$/)?.[1] || id
  if (fb && pubs?.porClave.has(`fb:${fb}`)) return `p:fb:${fb}`
  return null
}
