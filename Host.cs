using System;
using System.IO;
using System.Linq;
using System.Drawing;
using System.Text;
using System.Reflection;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using System.Collections.Generic;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
[assembly: AssemblyTitle("Luma • Фоторедактор")]
[assembly: AssemblyVersion("4.0.1.0")]
class Start {
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr p);
    public static byte[] Resource(string key){
        using(var f=Assembly.GetExecutingAssembly().GetManifestResourceStream(key))
        using(var ms=new MemoryStream()){ f.CopyTo(ms); return ms.ToArray(); }
    }
    public static readonly string Local=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"LumaPhoto","1");
    [STAThread] static void Main(string[] args){
        try {
            try {SetProcessDpiAwarenessContext(new IntPtr(-4));} catch {}
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            AppDomain.CurrentDomain.AssemblyResolve+=(s,e)=>{
                string key=new AssemblyName(e.Name).Name;
                if(key=="Microsoft.Web.WebView2.WinForms" || key=="Microsoft.Web.WebView2.Core")
                    return Assembly.Load(Resource(key));
                return null;
            };
            Directory.CreateDirectory(Local);
            string dll=Path.Combine(Local,"WebView2Loader.dll");
            byte[] a=Resource("loader");
            if(!File.Exists(dll)||!System.Linq.Enumerable.SequenceEqual(File.ReadAllBytes(dll),a))
                File.WriteAllBytes(dll,a);
            Launch(args);
        } catch(Exception e){ Error(e); }
    }
    [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
    static void Launch(string[] args){ Application.Run(new Studio(args)); }
    public static void Error(Exception e){
#if TEST
        File.AppendAllText("test.log",e.ToString()+"\n");
#else
        MessageBox.Show("Не удалось запустить Luma. Проверьте установку Microsoft Edge WebView2 Runtime.\n"+e.Message,"Luma");
#endif
    }
}
partial class Studio:Form {
    WebView2 view;
    bool dirty=false;
    string[] args;
    Dictionary<string,string> projects=new Dictionary<string,string>();
    byte[] incoming=Array.Empty<byte>();
    int received;
    byte[] TakeBytes(){var bytes=incoming;incoming=Array.Empty<byte>();if(received!=bytes.Length)throw new Exception("Передача файла прервана");received=0;return bytes;}
    string label="Luma";
    void Post(string s){ view.CoreWebView2.PostWebMessageAsString(s); }
    [DllImport("user32.dll")] static extern uint GetClipboardSequenceNumber();
    uint copiedSequence;
#if TEST
    protected override bool ShowWithoutActivation {get{return true;}}
#endif
    public Studio(string[] args){
        this.args=args;
        CoreWebView2Environment.SetLoaderDllFolderPath(Start.Local);
        Text="Luma  —  Фоторедактор";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        MinimumSize=new Size(845,575);
        BackColor=Color.FromArgb(25,26,31);
        StartPosition=FormStartPosition.CenterScreen;
        Size=new Size(1440,910);
#if !TEST
        WindowState=FormWindowState.Maximized;
#else
        ClientSize=new Size(1400,850);
        StartPosition=FormStartPosition.Manual;Location=new Point(-5000,-5000);ShowInTaskbar=false;
#endif
        view=new WebView2{Dock=DockStyle.Fill,DefaultBackgroundColor=BackColor};
        Controls.Add(view);
        try{StartRecovery();}catch{}
        Shown+=Init;
        FormClosing+=(s,e)=>{
            if(dirty && MessageBox.Show(this,"Есть несохранённые изменения. Выйти без сохранения?\nЧтобы вернуться к проектам, нажмите «Нет».","Luma",MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)e.Cancel=true;
        };
    }
    async void Init(object sender,EventArgs e){
        try{
            var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Start.Local,"Browser"));
            await view.EnsureCoreWebView2Async(env);
            view.AllowExternalDrop=true;
            var web=view.CoreWebView2;
            web.Settings.AreDevToolsEnabled=false;
            web.Settings.AreDefaultContextMenusEnabled=false;
            web.Settings.AreBrowserAcceleratorKeysEnabled=false;
            web.Settings.IsStatusBarEnabled=false;
            web.Settings.IsZoomControlEnabled=false;
            web.Settings.IsPinchZoomEnabled=false;
            bool initial=true;
            web.NavigationStarting+=(s,n)=>{if(!initial)n.Cancel=true;initial=false;};
            web.NewWindowRequested+=(s,n)=>n.Handled=true;
            web.WebMessageReceived+=(s,m)=>{
                var msg=m.TryGetWebMessageAsString();
                BeginInvoke(new Action(()=>Receive(msg)));
            };
            web.NavigateToString(Encoding.UTF8.GetString(Start.Resource("app")));
            view.Focus();
        }catch(Exception ex){Start.Error(ex);Close();}
    }
    void SendFile(string path,bool layer){
        string ext=Path.GetExtension(path).ToLowerInvariant();
        if(ext=="" || !"|.luma|.png|.jpg|.jpeg|.webp|.bmp|.gif|.avif|.psd|.jfif|.tif|.tiff|.ico|.ppm|.pgm|.tga|".Contains("|"+ext+"|"))throw new Exception("Этот тип файла не поддерживается.");
        if(new FileInfo(path).Length>240*1024*1024)throw new Exception("Файл больше 240 МБ.");
        string key="";
        if(ext==".luma" && !layer){key=Guid.NewGuid().ToString("N");projects[key]=path;}
        Post("start\t"+(layer?"1":"0")+"\t"+key+"\t"+Path.GetFileName(path));
        using(var f=File.OpenRead(path)){
            byte[] buffer=new byte[384*1024]; int n;
            while((n=f.Read(buffer,0,buffer.Length))!=0) Post("data\t"+Convert.ToBase64String(buffer,0,n));
        }
        Post("end");
    }
    void Save(string[] p){
        string ext=p[1],key=p[2],name=p[3],path=null;
        if(!"|png|jpg|webp|psd|luma|tiff|bmp|gif|svg|ico|tga|ppm|pgm|".Contains("|"+ext+"|")||ext.Length<3||ext.Contains("|"))return;
        foreach(char ch in Path.GetInvalidFileNameChars())name=name.Replace(ch,'_');
        if(ext=="luma" && key!="" && projects.ContainsKey(key))path=projects[key];
        #if TEST
        else{path=Path.GetFullPath("test-output."+ext);}
#else
        else using(var d=new SaveFileDialog{Title=ext=="luma"?"Сохранить проект":"Экспорт",Filter=ext.ToUpperInvariant()+" (*."+ext+")|*."+ext,FileName=name,DefaultExt=ext,AddExtension=true,OverwritePrompt=true}){
            if(d.ShowDialog(this)!=DialogResult.OK){Post("cancel");return;}
            path=d.FileName;
            if(!path.EndsWith("."+ext,StringComparison.OrdinalIgnoreCase))throw new Exception("Укажите расширение ."+ext);
        }
        #endif
        byte[] bytes=TakeBytes();
        if(ext=="tiff"||ext=="bmp"){
            using(var data=new MemoryStream(bytes))
            using(var image=new Bitmap(data))
            using(var target=new MemoryStream()){
                image.Save(target,ext=="tiff"?System.Drawing.Imaging.ImageFormat.Tiff:System.Drawing.Imaging.ImageFormat.Bmp);
                bytes=target.ToArray();
            }
        }
        if(bytes.Length==0)throw new Exception("Нет данных для записи.");
        string tmp=Path.Combine(Path.GetDirectoryName(path),".luma-"+Guid.NewGuid().ToString("N")+".tmp");
        try{
            File.WriteAllBytes(tmp,bytes);
            if(File.Exists(path))File.Replace(tmp,path,null);else File.Move(tmp,path);
        }finally{if(File.Exists(tmp))File.Delete(tmp);}
        if(ext=="luma"){if(key=="")key=Guid.NewGuid().ToString("N");projects[key]=path;}
        Post("saved\t"+key+"\t"+Path.GetFileName(path));
    }
    void Receive(string msg){
        try{
            if(msg.StartsWith("chunk\t")){byte[] part=Convert.FromBase64String(msg.Substring(6));Buffer.BlockCopy(part,0,incoming,received,part.Length);received+=part.Length;return;}
            string[] p=msg.Split('\t');
            switch(p[0]){
                case "job": Job(p);break;
                case "pickAdvanced":PickAdvanced(p[1]);break;
                case "pickBatch": PickBatch();break;
                case "settings4":
                    if(new[]{"15","30","60","180"}.Contains(p[1])&&(p[2]=="1"||p[2]=="0"))File.WriteAllText(Path.Combine(Start.Local,"settings4.txt"),p[1]+"\t"+p[2]);
                    break;
                case "ready":
#if !TEST
                    try{string opt=File.ReadAllText(Path.Combine(Start.Local,"settings4.txt"));Post("settings4\t"+opt);}catch{}
                    if(Array.IndexOf(args,"--quick")>=0)Post("launch4");
#endif
                    if(Array.IndexOf(args,"--smudge")>=0)Post("smudgeTool");
                    foreach(string a in args)if(File.Exists(a))SendFile(Path.GetFullPath(a),false);
                    break;
                case "title": dirty=p[1]=="1"; label=p[2];Text=(dirty?"●  ":"")+label+"  —  Luma 4.0.1";break;
                case "open":
                    using(var d=new OpenFileDialog{Title=p[1]=="1"?"Добавить как слой":"Открыть",Filter="Изображения и проекты|*.luma;*.psd;*.png;*.jpg;*.jpeg;*.jfif;*.webp;*.avif;*.bmp;*.gif;*.tif;*.tiff;*.ico;*.tga;*.ppm;*.pgm|Проекты Luma|*.luma|Изображения Photoshop|*.psd",Multiselect=true}){
                        if(d.ShowDialog(this)==DialogResult.OK)foreach(string path in d.FileNames)SendFile(path,p[1]=="1");
                    }break;
                case "decodeTiff":
                    try{
                        using(var data=new MemoryStream(TakeBytes()))
                        using(var image=new Bitmap(data))
                        using(var target=new MemoryStream()){
                            if(image.Width>12288||image.Height>12288||(long)image.Width*image.Height>32000000)throw new Exception();
                            image.Save(target,System.Drawing.Imaging.ImageFormat.Png);
                            Post("tiff\t"+Convert.ToBase64String(target.ToArray()));
                        }
                    }catch{Post("tiff");}finally{incoming=Array.Empty<byte>();received=0;}
                    break;
                case "reset": received=0;incoming=Array.Empty<byte>();int size=int.Parse(p[1]);if(size<0||size>251658240)throw new Exception("Превышен лимит данных");incoming=new byte[size];break;
                case "save": try{ Save(p); }finally{incoming=Array.Empty<byte>();received=0;}break;
                case "copy":
                    using(var ms=new MemoryStream(TakeBytes()))
                    using(var im=new Bitmap(ms)){Clipboard.SetImage(im);copiedSequence=GetClipboardSequenceNumber();}
                    incoming=Array.Empty<byte>();received=0;break;
                case "paste":
                    if(copiedSequence!=0 && copiedSequence==GetClipboardSequenceNumber())Post("paste");
                    else if(Clipboard.ContainsImage()){
                        using(var im=Clipboard.GetImage())
                        using(var ms=new MemoryStream()){im.Save(ms,System.Drawing.Imaging.ImageFormat.Png); Post("paste\t"+Convert.ToBase64String(ms.ToArray()));}
                    }else Post("paste");break;
                case "license": MessageBox.Show(this,"Лицензии компонентов доступны в разделе «Справка».","Luma");break;
                case "quit":Close();break;
#if TEST
                case "log": File.AppendAllText("test.log",msg+"\n");break;
                case "shot": CaptureTest(p[1]);break;
                case "readTest":SendFile(Path.GetFullPath("test-output.luma"),false);break;
                case "threeTest": SendFile(Path.GetFullPath("fixtures/sample-v31.luma"),false);break;
                case "previousTest": SendFile(Path.GetFullPath("fixtures/sample-v2.luma"),false);break;
                case "oldTest": SendFile(Path.GetFullPath("fixtures/sample-v1.luma"),false);break;
                case "readTiff": SendFile(Path.GetFullPath("test-output.tiff"),false);break;
                case "small":ClientSize=new Size(1000,660);break;
                case "done": dirty=false;Close();break;
#endif
            }
        }catch(Exception e){Post("error\t"+e.Message);}
        if(!IsDisposed)view.Focus();
    }
#if TEST
    async void CaptureTest(string id){
        using(var f=File.Create("screen"+id+".png"))await view.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
        Post("shot");
    }
#endif
}
