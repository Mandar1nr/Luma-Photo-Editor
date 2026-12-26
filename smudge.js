// The brush stores premultiplied pigment for each bristle, then picks up a little
// of the wet paint it crosses. A stroke is committed only after a nonzero move.
function beginSmudge(q){
    let n=clamp(round(prefs.diam),3,600),r=(n-1)*.5;
    let work=canvas(),g=work.getContext('2d',{willReadFrequently:true});g.drawImage(q.src,0,0);
    let x=clamp(Math.round(q.start.x-r),1-n,d.w-1),y=clamp(Math.round(q.start.y-r),1-n,d.h-1);
    let a=g.getImageData(x,y,n,n).data,m=d.sel?ctx(d.sel).getImageData(x,y,n,n).data:null;
    let paint=new Float32Array(a.length),weights=new Float32Array(n*n),hard=1-prefs.softEdge/100;
    for(let i=0;i<weights.length;i++){
        let t=clamp((1-Math.hypot(i%n-r,Math.floor(i/n)-r)/(r+.5))/Math.max(.02,1-hard));
        weights[i]=t*t*(3-2*t);
        let j=i*4,alpha=a[j+3]/255*(m?m[j+3]/255:1);
        paint[j+3]=alpha;for(let c=0;c<3;c++)paint[j+c]=a[j+c]*alpha
    }
    Object.assign(q,{work,paint,weights,n,r,brushX:x,brushY:y,changed:false})
}
function smudgeStep(q,p,pressure){
    let {work,paint,weights,n,r}=q,x=round(p.x-r),y=round(p.y-r);
    let length=Math.hypot(x-q.brushX,y-q.brushY);if(!length)return;
    q.brushX=x;q.brushY=y;
    if(x>=d.w||y>=d.h||x+n<=0||y+n<=0)return;
    let g=ctx(work),im=g.getImageData(x,y,n,n),a=im.data;
    let limit=d.sel?ctx(d.sel).getImageData(x,y,n,n).data:null;
    let strength=prefs.smear/100*pressure,travel=length/n;
    let pickup=1-Math.exp(-travel*(.25+5*(1-strength))),lay=1-Math.exp(-travel*(7*strength**1.45));
    for(let i=0,j=0;i<weights.length;i++,j+=4){
        if(!weights[i]||x+i%n<0||x+i%n>=d.w||y+Math.floor(i/n)<0||y+Math.floor(i/n)>=d.h)continue;
        let w=weights[i]*(limit?limit[j+3]/255:1);if(!w)continue;
        let sa=paint[j+3],da=a[j+3]/255,mix=lay*w,na=da+(sa-da)*mix;
        if(prefs.alphaLock&&!editingMask&&!da)continue;
        let feed=pickup*w;
        for(let c=0;c<3;c++){
            let old=a[j+c]*da,pigment=paint[j+c];
            if(na>.0001)a[j+c]=(old+(pigment-old)*mix)/na;
            paint[j+c]=pigment+(old-pigment)*feed
        }
        if(!prefs.alphaLock||editingMask)a[j+3]=na*255;
        paint[j+3]=sa+(da-sa)*feed
    }
    g.putImageData(im,x,y);q.changed=true;preview=work
}
function smudgeMove(q,p,e){
    let dx=p.x-q.last.x,dy=p.y-q.last.y,dist=Math.hypot(dx,dy);
    if(!dist)return;
    let n=Math.max(1,Math.ceil(dist/Math.max(1,q.n*.075)));
    let pr=e.pointerType==='pen'?clamp(e.pressure,.06,1):1;
    for(let i=1;i<=n;i++)smudgeStep(q,{x:q.last.x+dx*i/n,y:q.last.y+dy*i/n},pr);
    q.last=p;refresh()
}
