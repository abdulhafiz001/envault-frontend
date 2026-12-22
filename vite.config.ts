import path from 'node:path'
import { crx } from '@crxjs/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import manifest from './manifest.config'

/**
 * Fix @crxjs/vite-plugin + Vite 8 (Rolldown) bug where CRXJS wraps content
 * scripts in `(function(){...})()` without a newline after `//# sourceMappingURL=...`,
 * commenting out `})()` and causing `Uncaught SyntaxError: Unexpected end of input`.
 */
function fixCrxContentScriptIife(): Plugin {
  return {
    name: 'fix-crx-content-script-iife',
    enforce: 'post',
    generateBundle(_options, bundle) {
      for (const item of Object.values(bundle)) {
        if (item.type === 'chunk' && item.code) {
          item.code = item.code.replace(
            /(\/\/# sourceMappingURL=[^\r\n]*?)(\}\)\(\);?\s*)$/,
            '\n$2\n$1\n',
          )
        } else if (
          item.type === 'asset' &&
          typeof item.source === 'string' &&
          item.fileName.endsWith('.js')
        ) {
          item.source = item.source.replace(
            /(\/\/# sourceMappingURL=[^\r\n]*?)(\}\)\(\);?\s*)$/,
            '\n$2\n$1\n',
          )
        }
      }
    },
  }
}

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    crx({ manifest }),
    fixCrxContentScriptIife(),
  ],
  envPrefix: ['VITE_'],
  server: {
    port: Number(process.env.PORT) || 3000,
    strictPort: true,
    hmr: { port: Number(process.env.PORT) || 3000 },
  },
  build: {
    sourcemap: 'hidden',
    // Prevent Vite from injecting document-based modulepreload helpers into the SW
    modulePreload: false,
    rollupOptions: {
      output: {
        // Keep background worker chunks free of popup/DOM code
        manualChunks(id) {
          if (id.includes('node_modules/hash-wasm')) return 'hash-wasm'
          if (id.includes('src/shared/lib/clipboard')) return 'clipboard-dom'
          return undefined
        },
      },
    },
  },
})
