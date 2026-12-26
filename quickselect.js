function startQuick(q,p){
    let s=Math.min(1,(economy?1100:2200)/Math.max(d.w,d.h)),w=Math.max(1,round(d.w*s)),h=Math.max(1,round(d.h*s));
    let data=rawPixels(copy(board,w,h)),mask=canvas(w,h);
    Object.assign(q,{w,h,s,data,mask,im:ctx(mask).createImageData(w,h),front:new Uint32Array(w*h),selected:0});
    q.sub=q.sub||prefs.pickMode==='minus'&&!q.add;
    q.add=!q.sub&&(q.add||prefs.pickMode==='plus');
    extendQuick(q,p)
}
function extendQuick(q,p){
    let {w,h,s,data:a,front,im}=q,b=im.data,dx=p.x-q.last.x,dy=p.y-q.last.y;
    let radius=Math.max(1,prefs.diam*s*.5),steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)*s/Math.max(1,radius*.32)));
    let distance=prefs.edge*2.05+6,edge=distance*.5+5;
    const diff=(j,k)=>Math.abs(a[j]-a[k])*.7+Math.abs(a[j+1]-a[k+1])+Math.abs(a[j+2]-a[k+2])*.6+Math.abs(a[j+3]-a[k+3]);
    let changed=false;
    for(let t=1;t<=steps;t++){
        let x=Math.floor((q.last.x+dx*t/steps)*w/d.w),y=Math.floor((q.last.y+dy*t/steps)*h/d.h);
        if(x<0||y<0||x>=w||y>=h)continue;
        let seed=4*(y*w+x),head=0,tail=0;
        if(!a[seed+3])continue;
        function addPixel(i,prev,center){
            let j=i*4;
            if(b[j+3]||!a[j+3]||diff(j,seed)>distance||(!center&&diff(j,prev)>edge))return;
            b[j]=q.sub?255:61;b[j+1]=q.sub?87:164;b[j+2]=q.sub?80:255;b[j+3]=255;
            front[tail++]=i
        }
        let stride=Math.max(1,Math.floor(radius/7));
        addPixel(y*w+x,seed,true);
        for(let v=-Math.floor(radius);v<=radius;v+=stride)for(let u=-Math.floor(radius);u<=radius;u+=stride){
            if(u*u+v*v<=radius*radius&&x+u>=0&&x+u<w&&y+v>=0&&y+v<h)addPixel((y+v)*w+x+u,seed,true)
        }
        while(head<tail){
            let i=front[head++],j=i*4;
            if(i%w)addPixel(i-1,j);if(i%w<w-1)addPixel(i+1,j);
            if(i>=w)addPixel(i-w,j);if(i<w*(h-1))addPixel(i+w,j)
        }
        if(tail){changed=true;q.selected+=tail}
    }
    q.last=p;
    if(changed){ctx(q.mask).putImageData(im,0,0);overlay()}
}
function finishQuick(q){
    if(!q.selected||q.sub&&!d.sel){overlay();return}
    let m=q.s===1?q.mask:copy(q.mask,d.w,d.h);
    selectArea(m,q.add,q.sub)
}
