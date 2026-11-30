/** @type {import('tailwindcss').Config} */
// Sistema visual del sitio (2026-11-24): una familia (Asap, alojada acá), azul UCU para estructura y títulos, un solo
// acento. Los colores de partidos y de tipos de mensaje son datos y viven en src/data/categorias.js.
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['"Asap Variable"', 'Asap', 'system-ui', 'sans-serif'] },
      colors: {
        ucu: '#173363',      // estructura, títulos, estado activo
        acento: '#0074A6',   // enlaces y foco (5,4:1 sobre blanco)
        tinta: '#1F2937',    // texto
        suave: '#4B5563',    // texto secundario (7,5:1)
        linea: '#D5DAE1',
        tenue: '#F1F4F8',
      },
      borderRadius: { DEFAULT: '2px' },
    },
  },
  plugins: [],
}
