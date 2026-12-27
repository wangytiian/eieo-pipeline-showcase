import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { loadFacts, project } from './src/data/project'

const virtualId = 'virtual:public-pipeline'
export default defineConfig(() => {
  const safe = JSON.stringify(project(loadFacts()))
  return {
    base: './', publicDir: false,
    server: { fs: { strict:true, deny:['.env', '.env.*', '**/.git/**', '**/pipeline-data.json', '**/project.ts', '**/scripts/**'] } },
    build: {
      sourcemap:false,
      rollupOptions: {output:{manualChunks:{
        graph:['@xyflow/react'],motion:['framer-motion'],
      }}},
    },
    plugins: [react(),tailwind(),{
      name:'whitelist-pipeline',
      resolveId(id:string) { if (id===virtualId) return '\0'+virtualId },
      load(id:string) { if (id==='\0'+virtualId) return 'export default '+safe },
    }],
  }
})
