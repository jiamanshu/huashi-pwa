const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const server=http.createServer((req,res)=>{
 const name=req.url.split('?')[0].slice(1)||'index.html'
 if(!/^[a-z0-9-]+\.(mjs|js|css|png|html|webmanifest)$/.test(name)){res.writeHead(404).end();return}
 fs.readFile(path.join(__dirname,'app',name),(err,data)=>{
 if(err)return res.writeHead(404).end()
 res.writeHead(200,{'Content-Type':({mjs:'text/javascript',js:'text/javascript',html:'text/html',css:'text/css',png:'image/png',webmanifest:'application/manifest+json'})[name.split('.')[1]],'Cache-Control':'no-cache'}).end(data)
 })
})
server.listen(8787,'127.0.0.1',()=>console.log('http://127.0.0.1:8787'))
module.exports=server

