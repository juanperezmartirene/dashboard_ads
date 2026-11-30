import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import fs from 'fs'

// Medios del dashboard (2026-11-23): los videos y portadas del corpus se leen de la copia canónica del proyecto
// (corpus/raw/media, misma estructura videos/elecciones_2024/...). La copia que había en dashboard/documentos/media se borró para no
// tener el corpus dos veces (el disco es exFAT: no admite enlaces). Ahí quedan solo los archivos que no están en el corpus.
const MEDIA_ROOTS = [
  path.resolve(__dirname, './dashboard/documentos/media'),
  path.resolve(__dirname, '../corpus/raw/media'),
]

function serveMediaPlugin() {
  return {
    name: 'serve-media',
    configureServer(server) {
      server.middlewares.use('/media', (req, res, next) => {
        const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '')
        let filePath = null
        for (const mediaRoot of MEDIA_ROOTS) {
          const candidato = path.resolve(mediaRoot, rel)
          // Security: Reject path traversal attempts (paths outside mediaRoot)
          if (!candidato.startsWith(mediaRoot + path.sep)) continue
          if (fs.existsSync(candidato) && fs.statSync(candidato).isFile()) { filePath = candidato; break }
        }
        if (filePath) {
          res.setHeader('Access-Control-Allow-Origin', '*')
          const ext = path.extname(filePath).toLowerCase()
          const mimeTypes = {
            '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
            '.gif': 'image/gif', '.mp4': 'video/mp4', '.webm': 'video/webm',
          }
          if (mimeTypes[ext]) res.setHeader('Content-Type', mimeTypes[ext])
          fs.createReadStream(filePath).pipe(res)
        } else {
          next()
        }
      })
    },
  }
}

// Al sitio solo llega lo que está en esta lista de public/data; el resto son insumos o restos locales
// (p. ej. BD_v2.csv tiene enlaces con credenciales) y se borran de dist.
const DATOS_PUBLICOS = ['proyecto', 'departamentos.geojson']
function soloDatosPublicos() {
  let salida = 'dist'
  return {
    name: 'solo-datos-publicos',
    apply: 'build',
    configResolved(c) { salida = path.resolve(c.root, c.build.outDir) },
    closeBundle() {
      const dir = path.join(salida, 'data')
      if (!fs.existsSync(dir)) return
      fs.readdirSync(dir).filter(f => !DATOS_PUBLICOS.includes(f)).forEach(f => fs.rmSync(path.join(dir, f), { recursive: true, force: true }))
    },
  }
}

export default defineConfig({
  plugins: [
    react(),
    serveMediaPlugin(),
    soloDatosPublicos(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: { sourcemap: false, target: 'es2022' },
})
