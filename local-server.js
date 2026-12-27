// Local test server: node local-server.js  ->  http://localhost:3000  (host: /host.html)
const http=require('http'),fs=require('fs'),path=require('path');
const handler=require('./api/[action].js');
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript'};
http.createServer((req,res)=>{
  const u=new URL(req.url,'http://x');
  if(u.pathname.startsWith('/api/')){
    let b='';req.on('data',c=>b+=c);req.on('end',()=>{
      req.query={action:u.pathname.slice(5),...Object.fromEntries(u.searchParams)};
      try{req.body=b?JSON.parse(b):{}}catch(e){req.body={}}
      res.status=c=>{res.statusCode=c;return res};res.json=o=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(o))};
      handler(req,res)});return}
  let f=u.pathname==='/'?'/index.html':u.pathname;if(f==='/host')f='/host.html';
  const p=path.join(__dirname,'public',f);
  fs.readFile(p,(e,d)=>{if(e){res.statusCode=404;return res.end('Not found')}res.setHeader('Content-Type',types[path.extname(p)]||'application/octet-stream');res.end(d)})
}).listen(process.env.PORT||3000,()=>console.log('Quiz test server on http://localhost:'+(process.env.PORT||3000)));
