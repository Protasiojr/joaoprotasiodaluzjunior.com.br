// Build the portable preview or the production site from the same source.
const fs=require("node:fs"), path=require("node:path");
const esbuild=require("esbuild");
const read=name=>fs.readFileSync(name,"utf8");
const types={woff2:"font/woff2",ico:"image/x-icon",svg:"image/svg+xml",png:"image/png",webp:"image/webp"};
function embed(file){
  const type=types[path.extname(file).slice(1)];
  if(!type)throw Error(file);
  return "data:"+type+";base64,"+fs.readFileSync(file).toString("base64");
}
const code=esbuild.buildSync({entryPoints:["src/zoom/journey.js"],bundle:true,
  loader:{".glb":"binary"},minify:true,target:"es2020",write:false}).outputFiles[0].text;
const css=read("styles.css").replace(/url\("(assets\/[^"]+)"\)/g,(_,file)=>'url("'+embed(file)+'")');
// The visible section changes mid-flight, before its document anchor arrives.
const ui=read("script.js").replace("updateActiveNav(y);","")
  .replace('behavior: reducedMotion() ? "auto" : "smooth"','behavior: "instant"');
const scripts=[ui,code].map(s=>"<script>"+s.replace(/<\/script/gi,"<\\/script")+"</script>").join("\n");
const html=read("index.html")
  .replace(/<title>.*?<\/title>/,"<title>Zoom Infinito · João Protásio</title>")
  .replace(/<link rel="(?:manifest|preload)"[^>]*>/g,"")
  .replace(/<script src="[^"]+"[^>]*><\/script>/g,"")
  .replace(/<link rel="stylesheet"[^>]*>/,()=>"<style>"+css+"\n"+read("src/zoom/zoom.css")+"</style>")
  .replace(/(src|href)="(assets\/[^"]+)"/g,(_,key,file)=>key+'="'+embed(file)+'"')
  .replace('location.protocol === "file:" || ','')
  .replace("</body>",()=>scripts+"\n</body>");
if(process.argv.includes("--site")){
  const output="dist";
  fs.mkdirSync(output,{recursive:true});
  const production=html
    .replace("<title>Zoom Infinito · João Protásio</title>","<title>João Protásio | Sites e Sistemas Sob Medida em Brasília</title>")
    .replace("</head>",'<link rel="manifest" href="/site.webmanifest"></head>');
  fs.writeFileSync(path.join(output,"index.html"),production);
  for(const file of ["robots.txt","sitemap.xml","site.webmanifest","assets/img","assets/fonts/licenses","assets/licenses"]){
    const target=path.join(output,file);
    fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.cpSync(file,target,{recursive:true});
  }
}else{
  fs.writeFileSync("Zoom Infinito.html",html);
}
