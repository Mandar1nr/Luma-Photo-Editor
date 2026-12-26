using System;
using System.Text;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Net;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using Windows.AI.MachineLearning;

partial class Studio {
    readonly object runLock=new object();
    LearningModelSession cutNet,fillNet;
    LearningModel cutModel,fillModel;
    string cutKind="CPU";
    static string ModelFile(string resource) {
        string dir=Path.Combine(Start.Local,"Models-3");Directory.CreateDirectory(dir);
        string path=Path.Combine(dir,resource+".onnx");
        using(var data=typeof(Studio).Assembly.GetManifestResourceStream(resource)){
            if(File.Exists(path)&&new FileInfo(path).Length==data.Length)return path;
            string tmp=path+"."+Guid.NewGuid().ToString("N");
            using(var f=File.Create(tmp))data.CopyTo(f);
            try{if(File.Exists(path))File.Replace(tmp,path,null);else File.Move(tmp,path);}
            finally{if(File.Exists(tmp))File.Delete(tmp);}
        }
        return path;
    }
    static byte Byte(float x){return (byte)(x<0?0:x>255?255:x+.5f);}
    byte[] Infer(bool fill,byte[] rgba,bool cpu){
        int size=fill?512:320,n=size*size;
        if(rgba.Length!=n*4)throw new Exception("Неверный размер входа");
        float[] image=new float[n*3],mask=new float[n];
        float[] mean={.485f,.456f,.406f},dev={.229f,.224f,.225f};
        float peak=1;
        if(!fill)for(int i=0;i<n;i++)for(int j=0;j<3;j++)peak=Math.Max(peak,rgba[i*4+j]);
        for(int i=0;i<n;i++){
            mask[i]=rgba[i*4+3]<128?1f:0f;
            for(int j=0;j<3;j++){
                float q=rgba[i*4+j];
                image[j*n+i]=fill?q/255f*(1-mask[i]):(q/peak-mean[j])/dev[j];
            }
        }
        if(fill&&fillNet==null){
            fillModel=LearningModel.LoadFromFilePath(ModelFile("lama"));
            fillNet=new LearningModelSession(fillModel,new LearningModelDevice(LearningModelDeviceKind.Cpu));
        }
        if(!fill&&(cutNet==null||(cpu&&cutKind!="CPU"))){
            if(cutModel==null)cutModel=LearningModel.LoadFromFilePath(ModelFile("u2netp"));
            if(cutNet!=null)cutNet.Dispose();
            cutNet=new LearningModelSession(cutModel,new LearningModelDevice(cpu?LearningModelDeviceKind.Cpu:LearningModelDeviceKind.DirectXHighPerformance));
            cutKind=cpu?"CPU":"DirectX";
        }
        var session=fill?fillNet:cutNet;
        var model=fill?fillModel:cutModel;
        var binding=new LearningModelBinding(session);
        using(var rgb=TensorFloat.CreateFromArray(new long[]{1,3,size,size},image))
        using(var m=TensorFloat.CreateFromArray(new long[]{1,1,size,size},mask)){
            if(fill){binding.Bind("image",rgb);binding.Bind("mask",m);}
            else binding.Bind(model.InputFeatures[0].Name,rgb);
            var result=session.Evaluate(binding,"luma");
            float[] r=((TensorFloat)result.Outputs[model.OutputFeatures[0].Name]).GetAsVectorView().ToArray();
            if(fill){
                if(r.Length!=3*n||r.Any(x=>float.IsNaN(x)))throw new Exception("LaMa не вернула изображение");
                for(int i=0;i<n;i++){for(int j=0;j<3;j++)rgba[4*i+j]=Byte(r[j*n+i]);rgba[i*4+3]=255;}
                return rgba;
            }
            float lo=r.Min(),hi=r.Max();
            if(hi<.025f||hi-lo<.002f||float.IsNaN(hi))throw new InvalidDataException("Не удалось отделить объект. Попробуйте фотографию с более чётким объектом.");
            byte[] alpha=new byte[n];for(int i=0;i<n;i++)alpha[i]=Byte((r[i]-lo)*255f/(hi-lo));return alpha;
        }
    }
    byte[] Generate(byte[] input) {
        var json=new JavaScriptSerializer{MaxJsonLength=32000000};
        var dto=json.Deserialize<Dictionary<string,object>>(Encoding.UTF8.GetString(input));
        var request=(HttpWebRequest)WebRequest.Create("http://127.0.0.1:7860/sdapi/v1/txt2img");
        request.Proxy=null;request.AllowAutoRedirect=false;request.Method="POST";request.Timeout=180000;
        request.ContentType="application/json";request.ReadWriteTimeout=180000;
        Func<string,int,int,int> number=(k,min,max)=>Math.Min(max,Math.Max(min,Convert.ToInt32(dto[k])));
        byte[] body=Encoding.UTF8.GetBytes(json.Serialize(new{prompt=(string)dto["prompt"],negative_prompt=(string)dto["negative"],width=number("w",256,1024),height=number("h",256,1024),steps=number("steps",4,45),batch_size=1,save_images=false,do_not_save_samples=true,do_not_save_grid=true}));
        try{
            using(var stream=request.GetRequestStream())stream.Write(body,0,body.Length);
            using(var response=request.GetResponse())using(var sr=new StreamReader(response.GetResponseStream())){
                var result=json.Deserialize<Dictionary<string,string[]>>("{\"images\":"+json.Serialize(json.Deserialize<Dictionary<string,object>>(sr.ReadToEnd())["images"])+"}");
                return Convert.FromBase64String(result["images"][0].Split(',').Last());
            }
        }catch(WebException ex){
            throw new Exception(ex.Status==WebExceptionStatus.ConnectFailure?"Нет локального сервера Stable Diffusion WebUI на 127.0.0.1:7860. Нужна модель и включённый API.":"Ошибка локальной генерации. Проверьте модель и API. "+ex.Status);
        }
    }
    byte[] ReadAnimation(byte[] data){
        using(var input=new MemoryStream(data))
        using(var image=System.Drawing.Image.FromStream(input))
        using(var output=new MemoryStream())
        using(var writer=new BinaryWriter(output)){
            var axis=System.Drawing.Imaging.FrameDimension.Time;
            int count=image.GetFrameCount(axis);
            if(image.Width>12288||image.Height>12288||count<1||count>120||(long)image.Width*image.Height*count>80000000)throw new Exception("Лимит GIF — 120 кадров и 80 Мп суммарно.");
            byte[] time=null;try{time=image.GetPropertyItem(0x5100).Value;}catch{}
            writer.Write(count);
            for(int i=0;i<count;i++){
                image.SelectActiveFrame(axis,i);
                using(var frame=new System.Drawing.Bitmap(image.Width,image.Height,System.Drawing.Imaging.PixelFormat.Format32bppArgb))
                using(var g=System.Drawing.Graphics.FromImage(frame))
                using(var stream=new MemoryStream()){
                    g.DrawImageUnscaled(image,0,0);frame.Save(stream,System.Drawing.Imaging.ImageFormat.Png);
                    int delay=time!=null&&time.Length>=4*i+4?BitConverter.ToInt32(time,i*4)*10:100;
                    writer.Write(Math.Max(20,Math.Min(delay,10000)));
                    writer.Write((int)stream.Length);writer.Write(stream.GetBuffer(),0,(int)stream.Length);
                    if(output.Length>180000000)throw new Exception("Слишком большой объём кадров GIF");
                }
            }
            return output.ToArray();
        }
    }
    ColorEngine lab=new ColorEngine();
    async void Job(string[] p){
        string id=p[1],kind=p[2],detail="";
        try{
            var payload=TakeBytes();
            byte[] answer=await Task.Run(()=>{
                lock(runLock){
                    byte[] data=payload;
                    if(kind.StartsWith("disk"))return StorageTask(p,data,ref detail);
                    if(kind=="segment"){
                        byte[] a;
                        try{a=Infer(false,data,false);}
                        catch(InvalidDataException){throw;}
                        catch{a=Infer(false,data,true);}
                        detail=cutKind+" · U²-Net";return a;
                    }
                    if(kind=="fill"){detail="LaMa · CPU";return Infer(true,data,true);}
                    if(kind=="generate")return Generate(data);
                    if(kind=="readGif")return ReadAnimation(data);
#if TEST
                    if(kind=="rawTest"){lab.Load(File.ReadAllBytes("test-camera.dng"),true);detail=lab.info;return lab.Preview();}
#endif
                    if(kind=="labOpen"){lab.Load(data,p.Length>3&&p[3]=="raw");detail=lab.info;return lab.Preview();}
                    if(kind=="labProcess"){return lab.Process(p[3],p.Skip(4).Select(t=>float.Parse(t,System.Globalization.CultureInfo.InvariantCulture)).ToArray());}
                    if(kind=="labClear"){lab=new ColorEngine();return new byte[0];}
                    throw new Exception("Неизвестная операция");
                }
            });
            if(IsDisposed||Disposing)return;
            if(kind=="labProcess"&&p[3]!="png"){
                string target=null;
#if TEST
                target=Path.GetFullPath("test-"+p[3]+".tiff");
#else
                using(var dlg=new SaveFileDialog{Title="Экспорт TIFF",Filter="TIFF|*.tiff",DefaultExt="tiff",FileName="Luma-"+p[3],OverwritePrompt=true})if(dlg.ShowDialog(this)==DialogResult.OK)target=dlg.FileName;
#endif
                if(target!=null){
                    string tmp=target+"."+Guid.NewGuid().ToString("N")+".tmp";
                    try{File.WriteAllBytes(tmp,answer);if(File.Exists(target))File.Replace(tmp,target,null);else File.Move(tmp,target);}
                    finally{if(File.Exists(tmp))File.Delete(tmp);}
                    detail=Path.GetFileName(target);
                }
                answer=new byte[0];
            }
            for(int i=0;i<answer.Length;i+=393216)Post("piece\t"+id+"\t"+Convert.ToBase64String(answer,i,Math.Min(393216,answer.Length-i)));
            Post("finish\t"+id+"\t"+detail);
        }catch(Exception ex){if(!IsDisposed&&!Disposing)Post("jobError\t"+id+"\t"+ex.Message.Split('\n')[0]);}
    }
    void PickAdvanced(string mode){
        bool plugin=mode=="plugin";
        using(var dlg=new OpenFileDialog{Title=plugin?"Подключить фильтр":"Проявка и цвет",Filter=plugin?"Плагины Luma|*.lumafx;*.json":"Фотографии и RAW|*.dng;*.nef;*.cr2;*.cr3;*.arw;*.orf;*.rw2;*.raf;*.tif;*.tiff;*.png;*.jpg;*.jpeg;*.bmp;*.heic;*.srw;*.pef"}){
            if(dlg.ShowDialog(this)!=DialogResult.OK)return;
            string path=dlg.FileName;
            if(new FileInfo(path).Length>(plugin?65536:251658240))throw new Exception("Файл слишком большой");
            if(plugin){Post("plugin\t"+Convert.ToBase64String(File.ReadAllBytes(path)));return;}
            Post("colorStart\t"+Path.GetFileName(path));
            using(var f=File.OpenRead(path)){
                byte[] buffer=new byte[384*1024];int n;
                while((n=f.Read(buffer,0,buffer.Length))!=0)Post("colorData\t"+Convert.ToBase64String(buffer,0,n));
            }
            Post("colorEnd");
        }
    }
}
