# Dashboard - Publicidad Politica Digital en Meta · Uruguay 2024

## Instruccion permanente

Despues de cada cambio funcional:

- hacer `git add`, `git commit` y `git push origin main`
- usar mensajes de commit descriptivos en espanol
- no usar `--no-verify`

Nota para agentes: `push` puede requerir permisos o red. Si no se puede ejecutar, dejarlo explicitado.

---

## Que es este proyecto

Sitio de divulgacion sobre los **21.468 anuncios politicos uruguayos** publicados en Meta en el ciclo electoral 2023-2024
(13.310 de la descarga de 2024 + 8.158 de la descarga completa de 2026; la de 2024 uso search_terms="NULL" y casi solo trajo
videos). **Clasificacion** muestra el corpus analitico de la tesis v24 (**N = 20.029**, ensamble mmBERT, nov. 2026). La
correccion de Promocion e Imagen se calcula solo sobre los anuncios con video (la prueba del modelo es 193 videos de 209); el sitio dice que
clasificacion muestra y no compara con cifras del paper. Las secciones de exploracion **no interpretan**: la lectura vive en
**Informe** (pedido de Juan, 2026-11-24). Deploy: `https://dashboardads.vercel.app/`

**Antes de desplegar, leer `docs/auditoria-predeployment-2026-11-24.md`.** Hay tokens de Meta en el historial del repo, que es
publico: revocarlos primero.

## Stack

React 18 + Vite 8, JavaScript, Tailwind 3, `lucide-react` (solo iconos de acciones). Sin librerias de graficos, de
componentes ni de animacion. Dependencias de produccion: react, react-dom, lucide-react.

## Comandos

- `npm.cmd run dev` · `npm.cmd run build` · `npm.cmd test` (11 pruebas; `verify-data` es un alias)
- `npm.cmd run datos`: regenera todo `public/data/proyecto/` desde el proyecto (`scripts/generar_datos_proyecto.py`, usa
  `..\.venv`; si esta roto, el Python de Anaconda, que tiene pandas). Correrlo al cambiar la clasificacion o despues de `pipeline/apps/captura_facebook/vincular_posts_anuncios.py`.
  Abre la base de la captura en solo lectura. Nunca editar los JSON a mano.

Verificacion minima: `npm.cmd test`, `npm.cmd run build` y mirar la pantalla afectada **en el build** (no solo en dev).

## Donde esta cada cosa

| Que | Donde |
|---|---|
| colores, formas y nombres (tipos de mensaje, partidos, etapas) | `src/data/categorias.js` |
| filtros | `src/data/filters.js` |
| pagina, filtros y ficha en la URL | `src/hooks/useUrlState.js` |
| carga de datos | `src/data/proyecto.js` |
| agregados / estadistica y formatos / enlaces pegados | `src/data/agregados.js`, `estadistica.js`, `enlaces.js` |
| graficos | `src/components/graficos.jsx` (`Figura`, `GraficoFilas`, `GraficoLineas`, `Piramide`, `Mapa`) |
| encabezado, secciones, barra de filtros, controles, estados | `src/components/layout.jsx` |
| anuncio y publicacion lado a lado (`?ver=a:<id>` o `?ver=p:<red>:<id>`) | `src/components/Ficha.jsx` |
| tabla de anuncios | `src/components/Registro.jsx` |
| paginas | `src/components/Page*.jsx` |
| cabeceras de seguridad | `vercel.json` |
| que datos llegan al build | `DATOS_PUBLICOS` en `vite.config.js` (lista blanca) |

## Datos

- `registro.json`: 21.468 anuncios en columnas, sin textos. Formatos de la Biblioteca: video, imagen, carrusel, dinamico, otro. `anuncios/NN.json`: texto y demografia, a demanda.
- **El gasto sale de `anuncios_texto_v4_1.csv`, ya en dolares.** Hasta el 2026-11-24 se convertia dos veces (US$ 1.092.579 en
  vez de 1.501.086). No volver a usar `realData.json` como fuente: `realData.json`, `adDetails.json` y `BD_v2.csv` quedaron en
  `public/data/` pero el build los borra.
- Publicaciones: solo 2023-10-01 a 2024-11-24, con fecha y vinculo alto/medio («seguro»/«probable»). **Nunca comentarios ni
  datos de quien comenta.** Los medios no se suben sin preguntar.

## Convenciones

- espanol de Uruguay, frases cortas; numeros con los formatos de `estadistica.js`
- exploracion descriptiva; conclusiones solo en Informe
- todo grafico usa `Figura`: fuente, N, tabla y CSV; intervalos cuando hay muestra; el color nunca va solo
- sin cajas, rotulos en mayuscula, pildoras, sombras, gradientes, desenfoques ni animaciones
- parametros de la URL siempre validados contra listas; sin `innerHTML`; la CSP no admite estilos ni scripts en linea
- sin dependencias nuevas sin necesidad

## Pendiente

1. rutas propias por pagina (hoy `?pagina=`), para buscadores y vistas previas
2. LCP de Informe (3,0 s en celular lento)
3. monitoreo, MFA, proteccion de rama, previews privados (ver auditoria)
4. decidir que hacer con `realData.json`, `adDetails.json`, `documentos/`, `scripts_viejos/` en un repo publico

---

## Antes de cambiar algo importante

Leer tambien:

- `docs/learnings/ARCHITECTURAL_FOUNDATIONS.md`
- `docs/production-fixes-2026-04-24.md`

Es lectura recomendada para cambios estructurales, refactors grandes o decisiones de arquitectura.
