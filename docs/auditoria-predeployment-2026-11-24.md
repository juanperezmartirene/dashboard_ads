# Auditoría previa al despliegue — 24 de noviembre de 2026

Escrito para quien mantiene el sitio. Sitio estático (Vite + React en Vercel): **sin servidor propio, sin base de datos, sin cuentas, sin formularios que envíen datos y sin cookies.** Se toma como referencia ASVS 5.0 nivel 1 y OWASP Top 10:2025. Lo que no corresponde figura como «no aplica» con su motivo.

Estados: ✅ verificado · ⚠️ pendiente (requiere a una persona) · ➖ no aplica.

## 1. Bloqueante: credenciales de Meta expuestas ⚠️

El repositorio de GitHub de este sitio es **público** y contiene tokens de acceso de Meta:

| Dónde | Qué | Estado |
|---|---|---|
| Historial, `public/data/realData.json` (commits del 28-mar al 24-abr de 2026) | 2 tokens distintos: uno con 79.860 apariciones en los diffs y otro con 4 | ⚠️ siguen en el historial |
| Versión publicada en la rama, `scripts_viejos/ads_download_v2.py`, línea 14 | 1 token en un comentario | tapado en la copia local; ⚠️ sigue en GitHub |
| `public/data/BD_v2.csv` (local, fuera de git) | 13.310 enlaces con token | no se publica: el build lo borra |

No se usó ni se probó ningún token; tampoco se sabe si siguen activos.

Orden recomendado por GitHub ([guía](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)):

1. **Revocar los tokens en Meta** (y cambiar el que use el proyecto, si es uno de ellos). Con esto el daño queda contenido.
2. Evaluar pasar el repositorio a privado mientras se limpia.
3. Reescribir el historial con `git filter-repo --sensitive-data-removal` y forzar el push. Es irreversible para los clones existentes: requiere decisión explícita. Lo publicado en forks o copias no se puede retirar.
4. Activar *secret scanning* y *push protection* en GitHub.

También están en el repositorio público, y conviene decidir si deben estar: `documentos/capítulo_libro_elecciones_v23.pdf`, `.claude/settings.local.json`, `.mcp.json` (sin credenciales), `realData.json`, `adDetails.json`, `scripts_viejos/` y capturas de pantalla.

## 2. Error de datos encontrado y corregido: el gasto

Hasta hoy el sitio dividía dos veces por el tipo de cambio el gasto de los 7.778 anuncios pagados en pesos.

| | Publicado | Correcto |
|---|---:|---:|
| Total | US$ 1.092.579 | **US$ 1.501.086** |
| Frente Amplio | 244.613 | **447.243** |
| Partido Nacional | 548.396 | **664.297** |
| Partido Colorado | 217.460 | **280.147** |
| Otros | 82.111 | **109.398** |

`verify-data` no lo detectaba porque repetía el cálculo. Ahora el gasto sale de `anuncios_texto_v4_1.csv`, se controla contra la descarga original (0 diferencias en 13.310) y hay una prueba para ese caso.

## 3. Seguridad

### OWASP Top 10:2025

| Categoría | Estado | Detalle |
|---|---|---|
| A01 Control de acceso | ➖ | No hay recursos privados ni cuentas |
| A02 Configuración | ✅ | Cabeceras en `vercel.json`; sin mapas de código; al build solo llega `data/proyecto` y el mapa (lista blanca en `vite.config.js`). ⚠️ verificar en el dominio real |
| A03 Cadena de suministro | ✅ | De 20 a 8 paquetes directos (2 en producción más React DOM); `npm audit`: 0 (antes 25, 1 crítica, todas de desarrollo); lockfile; instalación limpia con `npm ci --ignore-scripts` probada |
| A04 Criptografía | ✅ / ⚠️ | HTTPS lo da Vercel; HSTS declarado |
| A05 Inyección | ✅ | Sin `innerHTML`, `eval` ni HTML externo; parámetros de la URL validados contra listas cerradas; CSP sin `unsafe-inline`; los CSV neutralizan fórmulas |
| A06 Diseño inseguro | ✅ | Sin comentarios ni datos de quien comenta; una prueba falla si aparece un campo no previsto |
| A07 Autenticación | ➖ | No hay |
| A08 Integridad | ✅ | Todo se sirve desde el propio sitio: sin CDN ni fuentes de terceros |
| A09 Registro y alertas | ⚠️ | Sin monitoreo de disponibilidad ni de errores |
| A10 Condiciones excepcionales | ✅ | Estados de carga, vacío, error con reintento y frontera de errores; probado cortando la red |

### Cabeceras (probadas contra el build real, 0 violaciones de CSP)

`Content-Security-Policy` (`default-src 'none'`, todo `'self'`), `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`. No se usa `X-XSS-Protection`: [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html) recomienda no enviarla, aunque el ejemplo de Vercel la incluye.

### Resto de la lista

| Bloque | Estado |
|---|---|
| Secretos en el bundle y en los datos publicados | ✅ 0 (prueba automática) |
| Secretos en el historial | ⚠️ ver sección 1 |
| Sesiones, contraseñas, roles, base de datos, Supabase, buckets, backups, subida de archivos, webhooks, CSRF, SSRF, SQL | ➖ no existen |
| CORS | ✅ ninguno habilitado; recursos `same-origin` |
| Límites de consumo, alertas de costos | ⚠️ configurar en Vercel |
| Previews de Vercel | ⚠️ revisar si son públicos |
| MFA en GitHub y Vercel, protección de la rama `main` | ⚠️ lo confirma el titular |
| Rollback | ✅ Vercel permite volver a un despliegue anterior; ⚠️ no probado |
| CI | ➖ no hay GitHub Actions; `vercel.json` corre las pruebas antes de compilar |
| Scripts de instalación de dependencias | ✅ 1 paquete (transitivo, de desarrollo); el build funciona sin ejecutarlo |
| Responsable de mantenimiento, respuesta a incidentes | ⚠️ por definir |

## 4. Huellas de diseño generado con IA

Las listas disponibles son, en su mayoría, de blogs con interés comercial ([Sister Company](https://www.sistercompany.ai/blog/signs-your-website-was-designed-by-ai), [Sailop](https://sailop.com/blog/10-dead-giveaways-website-generated-by-ai)); las de más peso son la [guía de OpenAI](https://developers.openai.com/api/docs/guides/frontend-prompt) y la [de Anthropic](https://platform.claude.com/cookbook/coding-prompting-for-frontend-aesthetics). Son indicios, no pruebas.

| Huella | Estaba | Ahora |
|---|---|---|
| Tarjetas en todo, tarjetas dentro de tarjetas | Sí, en todas las páginas | Figuras con una regla arriba; divisores; tablas |
| Rótulo en mayúsculas sobre cada título | Sí (27 usos) | Ninguno |
| Franja de KPI en cajas con un color distinto cada una | Sí | Cifras en línea, sin cajas |
| Píldoras y chips redondeados | Sí | Casillas y listas; un solo radio (2 px) |
| Desenfoque en barras fijas | Sí (5) | Ninguno |
| Íconos decorativos | Sí | Solo en acciones (abrir, descargar, cerrar, ordenar, tabla) |
| Animaciones de entrada, números que cuentan | Sí (51 usos) | Ninguna |
| Hero grande, título repetido | Sí | Título y una oración |
| Tres columnas iguales, bandas grises alternadas | Sí | Composición según el contenido |
| Tipografía: tres familias (Asap, Geist, Courier) | Sí | Asap, alojada en el sitio |
| Cinco estilos distintos de botones y filtros | Sí | Uno por función, en un solo archivo |
| Mismo color para dos cosas; paletas múltiples | Sí (3) | Una por tipo de mensaje y una por partido, con formas |
| Textos que explican cómo usar el gráfico | Sí | Se sacaron |
| Componentes y tema por defecto (shadcn, Geist) | Sí | Retirados |
| Favicon, Open Graph, descripción | No había | Propios |

Lo que queda y es discutible: el azul oscuro dominante. La guía de OpenAI lo lista como paleta gastada, pero es el color institucional que ya tenía el sitio.

## 5. Código

| Control | Estado |
|---|---|
| Botones o enlaces sin función, datos falsos, `TODO`, `console.log`, `dangerouslySetInnerHTML`, `localStorage`, `eval` | ✅ 0 |
| Errores silenciados | ✅ se quitaron los `catch` vacíos, salvo uno en el buscador de Publicaciones: si el registro no baja, solo deja de reconocer IDs pegados |
| Código muerto | ✅ cerca de 12.900 líneas menos |
| Duplicación | ✅ un archivo de filtros, uno de categorías, uno de gráficos |
| Pruebas | ✅ 11 (cálculos, datos publicados, credenciales); `npm.cmd test` |
| Documentación | ✅ `CLAUDE.md`. `AGENTS.md` (sin versionar) quedó desactualizado |
| TypeScript | ➖ el proyecto es JavaScript |

## 6. Rendimiento

Build real, celular simulado (CPU 4× más lenta, 1,6 Mbps, 150 ms). Son mediciones de laboratorio, no de usuarios.

| Página | LCP (bueno ≤ 2,5 s) | CLS (≤ 0,1) | Descarga |
|---|---:|---:|---:|
| Anuncios | 1,4 s | 0 | 613 KB (antes ~4,6 MB) |
| Clasificación | 1,3 s | 0 | 183 KB |
| Publicaciones | 1,3 s | 0 | 473 KB |
| Comparación | 1,4 s | 0 | 440 KB |
| Informe | **3,0 s** (mejorable) | 0 | 318 KB |
| Metodología | 1,3 s | 0 | 110 KB |

Al aplicar un filtro, la interacción más lenta tardó 136 ms (Clasificación) y 184 ms (Anuncios); lo bueno es ≤ 200 ms. El despliegue pasa de 206 a 45 MB.

## 7. Accesibilidad y pantallas

- axe-core 4.10, reglas WCAG 2.2 AA: **0 violaciones** en las 6 páginas, la ficha, la 404 y con selección activa, a 1280 y 390 px. Una herramienta automática no detecta todo: ⚠️ falta una prueba con lector de pantalla y con personas.
- Todos los gráficos tienen alternativa en tabla y CSV; las líneas se recorren con las flechas; la ficha es un `<dialog>` nativo (foco, Escape).
- `prefers-reduced-motion` respetado; objetivos táctiles de 24 px o más; idioma declarado.
- 0 desbordes horizontales a 320, 390, 768, 1280 y 1920 px.
- ⚠️ Solo se probó en Chromium. Faltan Firefox, Safari y Edge, y un teléfono real.
- ➖ Modo oscuro: no hay.

## 8. Publicación

✅ título por página, descripción, canónica, Open Graph, `robots.txt`, `sitemap.xml`, 404 con código correcto. ⚠️ Las páginas son una sola aplicación con parámetros (`?pagina=`): los buscadores y las vistas previas ven el mismo título y la misma descripción en todas. Separarlas en rutas propias es una mejora posible. ⚠️ Dominio definitivo y Search Console.

## 9. Antes de publicar

1. Revocar los tokens (sección 1). **No desplegar antes.**
2. Confirmar autoría, institución y título de la cita (`src/components/Pie.jsx`).
3. Leer y aprobar el Informe: es interpretación redactada a partir de la tesis v18 y firmada por el equipo.
4. Revisar los seis ejemplos y la lista de publicaciones (extractos de textos públicos que pueden nombrar a terceros).
5. Desplegar como preview, comprobar las cabeceras (`curl -I`) y la tarjeta al compartir.
6. Probar en Firefox, Safari, Edge y un teléfono.

Marco general sobre vulnerabilidades en aplicaciones hechas con agentes: [Deng et al., 2026](https://arxiv.org/html/2606.23130v4) (200 aplicaciones auditadas, 91 % con al menos una) y [OWASP, Secure Coding with AI](https://cheatsheetseries.owasp.org/cheatsheets/Secure_Coding_with_AI_Cheat_Sheet.html).
