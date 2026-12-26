using System;
using System.IO;
using System.Threading.Tasks;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Collections.ObjectModel;
using System.Linq;

class ColorEngine {
    public string info;
    int w,h;
    float[] source;
    static void Check(int x,int y){
        if(x<1||y<1||x>16384||y>16384||(long)x*y>48000000)throw new Exception("Лимит проявки — 48 Мп, до 16 384 px по стороне");
    }
    public void Load(byte[] bytes,bool useRaw=false){
        source=null;
        if(useRaw){
            try{source=RawReader.Decode(bytes,out w,out h);info=w+" × "+h+" · линейный RGB 16 бит · LibRaw";return;}
            catch(Exception){source=null;}
        }
        try{
            using(var input=new MemoryStream(bytes)){
                BitmapDecoder decoder=BitmapDecoder.Create(input,BitmapCreateOptions.PreservePixelFormat|BitmapCreateOptions.IgnoreColorProfile,BitmapCacheOption.OnDemand);
                var frame=decoder.Frames.OrderByDescending(x=>(long)x.PixelWidth*x.PixelHeight).First();
                w=frame.PixelWidth;h=frame.PixelHeight;Check(w,h);
                BitmapSource rgb=frame;
                if(frame.Format==PixelFormats.Cmyk32){
                    var inputProfile=frame.ColorContexts!=null&&frame.ColorContexts.Count>0?frame.ColorContexts[0]:Profile();
                    rgb=new ColorConvertedBitmap(frame,inputProfile,new ColorContext(PixelFormats.Bgra32),PixelFormats.Bgra32);
                }
                BitmapSource hi=rgb.Format==PixelFormats.Rgba128Float?rgb:new FormatConvertedBitmap(rgb,PixelFormats.Rgba128Float,null,0);
                var raw=new float[4*w*h];hi.CopyPixels(raw,w*16,0);source=raw;
                info=w+" × "+h+" · "+frame.Format+" · "+decoder.CodecInfo.FriendlyName;
            }
        }catch(Exception ex){
            if(ex.Message.StartsWith("Лимит"))throw;
            throw new Exception("Декодер Windows не открыл фото. Для RAW требуется совместимый кодек, например Raw Image Extension. "+ex.Message);
        }
    }
    static ColorContext Profile(){
        string file=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System),"spool","drivers","color","RSWOP.icm");
        if(!File.Exists(file))throw new Exception("Отсутствует профиль печати RSWOP.icm");
        return new ColorContext(new Uri(file));
    }
    static float Limit(double x){return (float)Math.Max(0,Math.Min(1,x));}
    static float Gamma(float v){return v<=.0031308f?v*12.92f:(float)(1.055*Math.Pow(v,1/2.4)-.055);}
    static byte[] Encode(BitmapSource data,bool png,ColorContext profile=null){
        BitmapEncoder encoder=png?(BitmapEncoder)new PngBitmapEncoder():new TiffBitmapEncoder{Compression=TiffCompressOption.Zip};
        var colors=profile==null?null:new ReadOnlyCollection<ColorContext>(new[]{profile});
        encoder.Frames.Add(BitmapFrame.Create(data,null,null,colors));using(var output=new MemoryStream()){encoder.Save(output);return output.ToArray();}
    }
    static float[] Table=Enumerable.Range(0,65536).Select(i=>Gamma(i/65535f)).ToArray();
    static ushort Word(float f){return (ushort)(Table[(int)(Limit(f)*65535+.5f)]*65535+.5f);}
    public byte[] Preview(){return Process("preview",new float[6]);}
    public byte[] Process(string type,float[] v){
        if(source==null||v.Length!=6||v.Any(x=>float.IsNaN(x)||Math.Abs(x)>200))throw new Exception("Откройте фотографию ещё раз");
        double ratio=type=="preview"?Math.Min(1.0,600.0/Math.Max(w,h)):1;
        int W=Math.Max(1,(int)Math.Round(w*ratio)),H=Math.Max(1,(int)Math.Round(h*ratio));
        bool hdr=type=="float32",display=type=="png"||type=="preview";
        float exp=(float)Math.Pow(2,v[0]),warm=v[1]*.005f,shadow=v[2]*.01f,highlight=v[3]*.01f,contrast=v[4]*.01f+1,sat=v[5]*.01f+1;
        byte[] pixels=display?new byte[W*H*4]:null;
        ushort[] rgb=!display&&!hdr?new ushort[W*H*3]:null;
        float[] floats=hdr?new float[W*H*3]:null;
        Parallel.For(0,H,y=>{
            for(int x=0;x<W;x++){
                int j=y*W+x,i=((int)((long)y*h/H)*w+(int)((long)x*w/W))*4;
                float r=source[i]*exp*(1+warm),g=source[i+1]*exp,b=source[i+2]*exp*(1-warm);
                float l=r*.2126f+g*.7152f+b*.0722f;
                float low=1-Limit(l*3),high=Limit(l*1.6-.45);
                float k=(1+shadow*low*low*1.5f+highlight*high)*contrast;
                float baseL=l*k+.18f*(1-contrast);
                r=baseL+sat*k*(r-l);g=baseL+sat*k*(g-l);b=baseL+sat*k*(b-l);
                if(hdr){floats[j*3]=r;floats[j*3+1]=g;floats[j*3+2]=b;}
                else if(display){
                    pixels[j*4]=(byte)(Word(b)>>8);pixels[j*4+1]=(byte)(Word(g)>>8);pixels[j*4+2]=(byte)(Word(r)>>8);
                    pixels[j*4+3]=(byte)(Limit(source[i+3])*255+.5f);
                }else{rgb[j*3]=Word(r);rgb[j*3+1]=Word(g);rgb[j*3+2]=Word(b);}
            }
        });
        if(hdr)return FloatTiff(floats,W,H);
        if(display)return Encode(BitmapSource.Create(W,H,96,96,PixelFormats.Bgra32,null,pixels,W*4),true);
        var image=BitmapSource.Create(W,H,300,300,PixelFormats.Rgb48,null,rgb,W*6);
        if(type=="cmyk"){
            var profile=Profile();var converted=new ColorConvertedBitmap(new FormatConvertedBitmap(image,PixelFormats.Bgr24,null,0),new ColorContext(PixelFormats.Bgr24),profile,PixelFormats.Cmyk32);
            return Encode(converted,false,profile);
        }
        return Encode(image,false,new ColorContext(PixelFormats.Bgra32));
    }
    static byte[] FloatTiff(float[] data,int w,int h){
        int entries=12,offset=8+2+entries*12+4,start=offset+12,bytes=w*h*12;
        var output=new byte[start+bytes];using(var b=new BinaryWriter(new MemoryStream(output))){
            b.Write((ushort)0x4949);b.Write((ushort)42);b.Write(8);b.Write((ushort)entries);
            Action<int,int,int,int> tag=(id,type,count,value)=>{b.Write((ushort)id);b.Write((ushort)type);b.Write(count);b.Write(value);};
            tag(256,4,1,w);tag(257,4,1,h);tag(258,3,3,offset);tag(259,3,1,1);tag(262,3,1,2);tag(273,4,1,start);tag(274,3,1,1);tag(277,3,1,3);tag(278,4,1,h);tag(279,4,1,bytes);tag(284,3,1,1);tag(339,3,3,offset+6);b.Write(0);
            for(int i=0;i<3;i++)b.Write((ushort)32);for(int i=0;i<3;i++)b.Write((ushort)3);
        }
        Buffer.BlockCopy(data,0,output,start,bytes);return output;
    }
}
