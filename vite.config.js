import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'path'

function resolve(dir) {
  return path.resolve(__dirname, dir)
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  return {
    base: '/',
    plugins: [vue()],
    resolve: {
      alias: {
        '@': resolve('src')
      }
    },
    server: {
      host: '0.0.0.0',
      port: 8110,
      proxy: {
        [env.VITE_APP_BASE_API || '/dev-api']: {
          target: env.VITE_APP_GATEWAY_URL || 'http://localhost:8080',
          changeOrigin: true,
          rewrite: proxyPath => proxyPath.replace(new RegExp('^' + (env.VITE_APP_BASE_API || '/dev-api')), '')
        }
      }
    },
    build: {
      outDir: 'dist',
      assetsDir: 'static',
      sourcemap: false,
      rollupOptions: {
        output: {
          entryFileNames: 'static/js/[name].[hash].js',
          chunkFileNames: 'static/js/[name].[hash].js',
          assetFileNames: 'static/[ext]/[name].[hash].[ext]'
        }
      }
    }
  }
})
