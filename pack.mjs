// node pack.mjs <folder that holds node_modules/esbuild>  ->  orbazelet-street.html (one file, opens with a double click)
import fs from 'fs';import{createRequire}from'module';const es=createRequire(process.argv[2]+'/x.js')('esbuild');
const r=await es.build({entryPoints:['street/street.js'],bundle:true,minify:true,format:'iife',target:'es2022',write:false,charset:'utf8',alias:{'three/addons':'./node_modules/three/examples/jsm'},legalComments:'inline'});
const js=r.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'),h=fs.readFileSync('street/index.html','utf8'),a=h.indexOf('<!--APP-->'),b=h.indexOf('<!--/APP-->');
fs.writeFileSync('orbazelet-street.html',h.slice(0,a)+'<script>'+js+'</script>'+h.slice(b+11));console.log('packed',(fs.statSync('orbazelet-street.html').size/1024|0)+' KB');
