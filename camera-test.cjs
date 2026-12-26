// Synthetic RGGB data for decoder tests. No camera photo required.
const fs=require('fs'),w=320,h=256,size=w*h*2,b=Buffer.alloc(4096+size);
const s=(p,v)=>b.writeUInt16LE(v,p),l=(p,v)=>b.writeUInt32LE(v>>>0,p);
b.write("II");s(2,42);l(4,8);
let n=0,data=1024;
function add(tag,type,values){
 let p=10+12*n++,length=values.length;
 s(p,tag);s(p+2,type);l(p+4,type===5||type===10?length/2:length);
 let stride=type===1||type===2?1:type===3?2:4,pos=p+8;
 if(stride*length>4){l(pos,data);pos=data;data+=stride*length;data+=data%2}
 for(let v of values){if(stride===1)b[pos]=v;else if(stride===2)s(pos,v);else l(pos,v);pos+=stride}
}
const str=x=>Buffer.from(x+'\0');
add(254,4,[0]);add(256,4,[w]);add(257,4,[h]);add(258,3,[16]);add(259,3,[1]);add(262,3,[32803]);
add(271,2,str('Luma'));add(272,2,str('Camera Test'));add(273,4,[4096]);add(274,3,[1]);add(277,3,[1]);add(278,4,[h]);add(279,4,[size]);add(284,3,[1]);
add(33421,3,[2,2]);add(33422,1,[0,1,1,2]);add(50706,1,[1,4,0,0]);add(50707,1,[1,1,0,0]);add(50708,2,str('Luma Camera Test'));add(50710,1,[0,1,2]);add(50711,3,[1]);add(50714,3,[0]);add(50717,4,[65535]);add(50719,4,[0,0]);add(50720,4,[w,h]);add(50721,10,[1,1,0,1,0,1,0,1,1,1,0,1,0,1,0,1,1,1]);add(50728,5,[1,1,1,1,1,1]);add(50778,3,[21]);s(8,n);
for(let y=0;y<h;y++)for(let x=0;x<w;x++)s(4096+(y*w+x)*2,5000+Math.floor(49000*(x%2===y%2?(x%2?1-x/w:x/w):y/h)));
fs.writeFileSync('test-camera.dng',b);
