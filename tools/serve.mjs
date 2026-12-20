// Tiny static server for local play and the screenshot tool: node tools/serve.mjs [port]
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname,join,normalize} from 'node:path'
const root=new URL('..',import.meta.url).pathname
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png'}
export function serve(port=0){
 return new Promise(ok=>{
  const s=createServer(async(req,res)=>{
   const path=normalize(decodeURIComponent(new URL(req.url,'http://x').pathname)).replace(/^(\.\.[/\\])+/,'')
   try{const body=await readFile(join(root,path.endsWith('/')?path+'index.html':path));res.writeHead(200,{'content-type':types[extname(path)]||'application/octet-stream'});res.end(body)}
   catch{res.writeHead(404);res.end('not found')}
  })
  s.listen(port,'127.0.0.1',()=>ok(s))
 })
}
if(import.meta.url===`file://${process.argv[1]}`){const s=await serve(+process.argv[2]||8000);console.log('http://127.0.0.1:'+s.address().port+'/')}
