import http from 'http';import fs from 'fs';import path from 'path';import{fileURLToPath}from'url';
const root=path.dirname(fileURLToPath(import.meta.url));
const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.png':'image/png','.css':'text/css'};
http.createServer((q,s)=>{const p=path.join(root,decodeURIComponent(q.url.split('?')[0]==='/'?'/index.html':q.url.split('?')[0]));
if(!p.startsWith(root)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){s.writeHead(404);return s.end()}
s.writeHead(200,{'content-type':T[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(s)}).listen(4977,'127.0.0.1',()=>console.log('http://localhost:4977'));
