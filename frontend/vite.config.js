import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({ plugins: [react()], server: { port: Number(process.env.TASKFLOW_WEB_PORT || 5173), strictPort: true, proxy: { '/api': `http://127.0.0.1:${process.env.TASKFLOW_API_PORT || 4000}`, '/socket.io': {target:`http://127.0.0.1:${process.env.TASKFLOW_API_PORT || 4000}`,ws:true} } } });
