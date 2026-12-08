import {defineConfig,type Plugin} from 'vite';
import {readFile} from 'node:fs/promises';
import {sveltekit} from '@sveltejs/kit/vite';
import adapter from '@sveltejs/adapter-vercel';
import tailwind from '@tailwindcss/vite';

function localProfile():Plugin{
 return {name:'local-athlete-import',apply:'serve',configureServer(server){
  server.middlewares.use('/__local-athlete',async(req,res)=>{
   const loopback=['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress??'');
   const host=/^(localhost|127\.0\.0\.1|\[::1\])(:[0-9]+)?$/.test(req.headers.host??'');
   res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json');
   if(!loopback||!host||req.headers['sec-fetch-site']!=='same-origin'){res.statusCode=403;res.end();return}
   try{res.end(await readFile('.private/athlete.json'))}catch{res.statusCode=404;res.end()}
  });
 }};
}
export default defineConfig({envPrefix:['PUBLIC_'],server:{fs:{deny:['.env','.env.*','**/.git/**','**/.private/**','**/.aws/**','**/.codex/**','**/.agents/**']}},plugins:[localProfile(),tailwind(),sveltekit({adapter: adapter({runtime:'nodejs24.x'})})]});
