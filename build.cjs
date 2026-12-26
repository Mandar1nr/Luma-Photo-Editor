const fs=require('fs'),read=s=>fs.readFileSync(s,'utf8');
const dev=process.argv.includes('test');
let html=read('app.html').replace('</style>',()=>read('studio.css')+read('v3.css')+read('gallery.css')+read('v4.css')+'</style>'),files=['core','paint','edits','filters','files','ui','layers','instruments','panels','move','intelligence','lab','vectors','exchange','timeline','gpu','smudge','gallery','v3','storage','formats','batch','brush4','quickselect','livefx','v4','studio',...(dev?['v4tests','gallerytests','v3tests','tests']:[])],scripts=files.map(f=>read(f+'.js')).join('\n;\n');
new Function(scripts);
let icons={};
for(let file of fs.readdirSync('node_modules/lucide-static/icons')){
    let n=file.replace('.svg','');
    if(scripts.includes("'"+n+"'")||html.includes('data-i="'+n+'"'))icons[n]=read('node_modules/lucide-static/icons/'+file).replace(/^.*?<svg/s,'<svg').replace(/\s+/g,' ')
}
let licenses=['ai/NOTICE.txt','ai/LibRaw-0.22.3/COPYRIGHT','ai/LibRaw-0.22.3/LICENSE.CDDL','ai/LICENSE-U2Net','ai/LICENSE-rembg','node_modules/gifenc/LICENSE.md','LICENSE.txt','NOTICE.txt',...['lucide-static','ag-psd','fflate','pako','base64-js'].map(n=>'node_modules/'+n+'/LICENSE')].map(n=>n+'\n'+read(n)).join('\n\n');
let libs=['ag-psd/dist/bundle.js','fflate/umd/index.js'].map(n=>read('node_modules/'+n)).join('\n;\n');
libs+='\n;const gifenc=(function(exports){'+read('node_modules/gifenc/dist/gifenc.js')+'\n;return exports})({});\n';
let source=libs+'\n;const testing='+dev+';\n'+'\n;const stockFX='+read('gallery.json')+';\n'+'\n;\nconst licenses='+JSON.stringify(licenses)+',icons='+JSON.stringify(icons)+';\n'+scripts;
html=html.replace('<!--scripts-->',()=>'<script>'+source.replace(/<\/script/gi,'<\\/script')+'\n</script>');
fs.writeFileSync('full.html',html);console.log('App:',Buffer.byteLength(html),'bytes, icons:',Object.keys(icons).length)
