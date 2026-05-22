import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import svgr from 'vite-plugin-svgr'
import path from 'path'
import fs from 'fs'
import { createRequire } from 'module'

const _require = createRequire(import.meta.url)

const kitSrc = path.resolve(__dirname, '../int-ui-kit-for-web/src/lib')

if (!fs.existsSync(path.join(kitSrc, 'index.js'))) {
  throw new Error(
    `int-ui-kit source not found at ${kitSrc}.\n` +
    `Clone the kit repo as a sibling folder:\n` +
    `  git clone git@github.com:JetBrains/int-ui-kit-for-web.git ../int-ui-kit-for-web`
  )
}

// Public base path for built assets. Set in CI for GitHub Pages, e.g. VITE_DEPLOY_BASE=/int-ui-prototypes/
// Omit (or use /) for root hosting (Netlify, `vite preview` after local build).
// https://vite.dev/config/shared-options.html#base
function viteBase() {
  const raw = process.env.VITE_DEPLOY_BASE
  if (raw == null || String(raw).trim() === '') return '/'
  let b = String(raw).trim()
  if (!b.startsWith('/')) b = `/${b}`
  if (!b.endsWith('/')) b = `${b}/`
  return b
}

/** GitHub Pages has no Netlify-style rewrite; unknown paths 404. Copy index.html → 404.html so deep links load the SPA. */
function githubPagesSpa404() {
  let outDirAbs
  return {
    name: 'github-pages-spa-404',
    apply: 'build',
    configResolved(config) {
      outDirAbs = path.resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      if (!outDirAbs) return
      const indexPath = path.join(outDirAbs, 'index.html')
      const fallbackPath = path.join(outDirAbs, '404.html')
      if (fs.existsSync(indexPath)) {
        fs.copyFileSync(indexPath, fallbackPath)
      }
    },
  }
}

/**
 * Rolldown resolves bare imports relative to the importing file's directory.
 * When the kit source lives in a sibling folder (../int-ui-kit-for-web/src/...),
 * its node_modules aren't reachable via normal resolution — only this repo's
 * node_modules are installed. This plugin intercepts any bare import that
 * originates from the kit source tree and resolves it via this repo's
 * node_modules instead, so we never need to install the kit's dependencies
 * separately.
 */
function resolveKitDepsPlugin() {
  const kitRoot = path.resolve(__dirname, '../int-ui-kit-for-web')
  return {
    name: 'resolve-kit-deps',
    resolveId(id, importer) {
      if (
        importer &&
        importer.startsWith(kitRoot) &&
        !id.startsWith('.') &&
        !path.isAbsolute(id)
      ) {
        try {
          return _require.resolve(id, { paths: [__dirname] })
        } catch {
          return null
        }
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: viteBase(),
  plugins: [
    resolveKitDepsPlugin(),
    // include .js so the kit's JSX-in-.js files are transformed correctly
    react({ include: /\.[jt]sx?$/ }),
    svgr({ include: /\.svg($|\?)/ }),
    githubPagesSpa404(),
  ],
  resolve: {
    alias: [
      // More-specific paths must come before the bare package alias so Vite's
      // prefix matching doesn't swallow them.
      { find: '@jetbrains/int-ui-kit/styles.css', replacement: path.join(kitSrc, 'styles.js') },
      // WHY THIS ALIAS EXISTS — do not remove it or the corresponding import in main.jsx.
      //
      // Rolldown (Vite 8's bundler) silently drops Themes.css when it is pulled
      // in transitively through styles.js (the target of the styles.css alias
      // above). The drop happens because Themes.css contains only :root and
      // .theme-dark / .theme-light CSS custom-property blocks. Rolldown's CSS
      // optimizer treats these as "dead" when they arrive via a JS→CSS import
      // chain (styles.js is a .js file that imports .css files). Every other kit
      // CSS file survives because it contains @font-face rules or class selectors
      // that Rolldown never eliminates.
      //
      // The fix: give Themes.css its own alias so main.jsx can import it directly,
      // bypassing the styles.js chain entirely. Rolldown cannot drop a file that
      // is a direct entry-point import.
      //
      // This is not a workaround to revisit later — it is the correct pattern for
      // the source-alias setup until Rolldown fixes the upstream bug.
      { find: '@jetbrains/int-ui-kit/themes.css', replacement: path.join(kitSrc, '../ui/styles/Themes.css') },
      { find: '@jetbrains/int-ui-kit', replacement: path.join(kitSrc, 'index.js') },
    ],
    dedupe: ['react', 'react-dom'],
  },
})
