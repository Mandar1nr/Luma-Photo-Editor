function customRead(a,ext){
    let p=0,w,h,depth,kind,origin,max=255;
    const bad=()=>{throw Error('Неподдерживаемое или повреждённое изображение '+ext.toUpperCase())};
    if(ext==='tga'){
        if(a.length<18||a[1]||![2,3,10,11].includes(a[2])||a[17]&192)bad();
        kind=a[2];w=a[12]+256*a[13];h=a[14]+256*a[15];depth=a[16]/8;origin=a[17];p=18+a[0];
        if((kind&7)===3?depth!==1:![3,4].includes(depth))bad()
    }else{
        const ws=n=>[9,10,11,12,13,32].includes(n);
        function token(){
            while(p<a.length){
                if(ws(a[p])){p++;continue}
                if(a[p]!==35)break;
                while(p<a.length&&a[p]!==10&&a[p]!==13)p++
            }
            let start=p;while(p<a.length&&!ws(a[p])&&a[p]!==35)if(++p-start>10)bad();
            return String.fromCharCode(...a.subarray(start,p))
        }
        let type=token();if(!['P5','P6'].includes(type))bad();
        depth=type==='P5'?1:3;w=+token();h=+token();max=+token();
        if(!Number.isInteger(max)||max<1||max>65535||!ws(a[p]))bad();
        if(a[p++]===13&&a[p]===10)p++;
        if(p+w*h*depth*(max>255?2:1)>a.length)bad()
    }
    check(w,h);let c=canvas(w,h),g=ctx(c),im=g.createImageData(w,h),b=im.data;
    if(ext!=='tga'){
        const read=()=>round((max>255?256*a[p++]+a[p++]:a[p++])*255/max);
        for(let k=0;k<b.length;k+=4){b[k]=read();b[k+1]=depth===1?b[k]:read();b[k+2]=depth===1?b[k]:read();b[k+3]=255}
    }else{
        for(let i=0;i<w*h;){
            let packet=kind>=10?a[p++]:0,len=1+(packet&127);
            if(i+len>w*h||p+depth*(packet&128?1:len)>a.length)bad();
            for(let n=0;n<len;n++,i++){
                let y=Math.floor(i/w),x=i%w,j=4*((origin&32?y:h-1-y)*w+(origin&16?w-1-x:x));
                b[j]=a[p+(depth===1?0:2)];b[j+1]=a[p+(depth===1?0:1)];b[j+2]=a[p];b[j+3]=depth===4?a[p+3]:255;
                if(!(packet&128)||n===len-1)p+=depth
            }
        }
    }
    g.putImageData(im,0,0);return c
}
async function photoRead(bytes,name,allowReduce=false){
    let ext=name.split('.').pop().toLowerCase();
    if(['tga','ppm','pgm'].includes(ext))return customRead(bytes,ext);
    if(['tiff','tif'].includes(ext))bytes=await readTiff(bytes);
    let im=await createImageBitmap(new Blob([bytes],{type:ext==='ico'?'image/x-icon':''}));
    try{
        let w=im.width,h=im.height,limit=economy?12000000:32000000;
        if(!valid(w,h)||w*h>limit){
            let r=Math.min(12288/w,12288/h,Math.sqrt(limit/(w*h)));
            let nw=Math.max(1,Math.floor(w*r)),nh=Math.max(1,Math.floor(h*r));
            if(allowReduce||confirm('Открыть уменьшенную копию '+nw+' × '+nh+' вместо '+w+' × '+h+'? Оригинал останется без изменений.')){w=nw;h=nh}
        }
        check(w,h);return copy(im,w,h)
    }finally{im.close()}
}
function customWrite(c,ext){
    let w=c.width,h=c.height;
    if(ext==='ico'){
        let icon=canvas(256,256),s=Math.min(256/w,256/h),g=ctx(icon);g.imageSmoothingQuality='high';g.drawImage(c,(256-w*s)/2,(256-h*s)/2,w*s,h*s);
        let bytes=encode(icon),out=new Uint8Array(22+bytes.length),view=new DataView(out.buffer);
        out.set([0,0,1,0,1,0,0,0,0,0,1,0,32,0]);view.setUint32(14,bytes.length,true);view.setUint32(18,22,true);out.set(bytes,22);return out
    }
    let pixels=rawPixels(c);
    if(ext==='tga'){
        let out=new Uint8Array(18+pixels.length);
        out.set([0,0,2,0,0,0,0,0,0,0,0,0,w&255,w>>8,h&255,h>>8,32,40]);
        for(let j=0;j<pixels.length;j+=4){out[j+18]=pixels[j+2];out[j+19]=pixels[j+1];out[j+20]=pixels[j];out[j+21]=pixels[j+3]}
        return out
    }
    let mono=ext==='pgm',head=utf((mono?'P5':'P6')+'\n'+w+' '+h+'\n255\n'),out=new Uint8Array(head.length+w*h*(mono?1:3)),j=head.length;out.set(head);
    for(let i=0;i<pixels.length;i+=4){
        let alpha=pixels[i+3]/255,bg=255-pixels[i+3];
        if(mono)out[j++]=round(bg+alpha*(.299*pixels[i]+.587*pixels[i+1]+.114*pixels[i+2]));
        else for(let k=0;k<3;k++)out[j++]=round(bg+pixels[i+k]*alpha)
    }
    return out
}
const format4={ico:'ICO • 256 × 256',tga:'TGA • RGBA',ppm:'PPM • RGB',pgm:'PGM • серый'};

