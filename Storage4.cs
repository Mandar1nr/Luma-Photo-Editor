using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Collections.Generic;
using System.Windows.Forms;
using System.Web.Script.Serialization;
partial class Studio {
#if TEST
    readonly string recoveryRoot=Path.GetFullPath("TestRecovery");
#else
    readonly string recoveryRoot=Path.Combine(Start.Local,"Recovery");
#endif
    readonly string runName=Guid.NewGuid().ToString("N");
    FileStream lease;
    string batchFolder;
    string sessionDir {get{return Path.Combine(recoveryRoot,runName);}}
    void StartRecovery(){
        Directory.CreateDirectory(sessionDir);
        lease=File.Open(Path.Combine(sessionDir,"active"),FileMode.CreateNew,FileAccess.Write,FileShare.None);
        FormClosed+=(s,e)=>{lease.Dispose();};
    }
    static bool ValidId(string id){Guid n;return Guid.TryParseExact(id,"N",out n);}
    bool ActiveSession(string dir){
        if(dir==sessionDir)return false;
        try{
            string p=Path.Combine(dir,"active");
            if(File.Exists(p))using(File.Open(p,FileMode.Open,FileAccess.Read,FileShare.None)){}
            return false;
        }catch{return true;}
    }
    static string SafeLabel(string name){
        foreach(char ch in Path.GetInvalidFileNameChars())name=name.Replace(ch,'_');
        return name.Substring(0,Math.Min(64,name.Length)).Trim().TrimEnd('.');
    }
    string RecoveryPath(string session,string name){
        if(!ValidId(session)||name.Length<38||!ValidId(name.Substring(0,32))||name[32]!='-'||Path.GetFileName(name)!=name||!name.EndsWith(".luma")||name.Contains(":"))throw new Exception("Неверное имя копии");
        string dir=Path.Combine(recoveryRoot,session);
        if(ActiveSession(dir))throw new Exception("Эта копия открыта в другом окне");
        return Path.Combine(dir,name);
    }
    byte[] RecoveryList(bool startup){
        var items=new List<object>();
        foreach(var dir in Directory.GetDirectories(recoveryRoot)){
            if(!ValidId(Path.GetFileName(dir))||ActiveSession(dir)||(startup&&dir==sessionDir))continue;
            foreach(var f in new DirectoryInfo(dir).GetFiles("*.luma")){
                if(f.Name.Length<38||!ValidId(f.Name.Substring(0,32)))continue;
                items.Add(new {session=Path.GetFileName(dir),file=f.Name,name=Path.GetFileNameWithoutExtension(f.Name).Substring(33),time=f.LastWriteTimeUtc.Ticks/10000-62135596800000L,bytes=f.Length,current=dir==sessionDir});
            }
        }
        return Encoding.UTF8.GetBytes(new JavaScriptSerializer().Serialize(items));
    }
    static void WriteSafe(string path,byte[] bytes,bool replace){
        if(bytes.Length==0||bytes.Length>240*1024*1024)throw new Exception("Файл пуст или больше 240 МБ");
        string tmp=Path.Combine(Path.GetDirectoryName(path),"."+Guid.NewGuid().ToString("N")+".tmp");
        try{
            using(var f=File.Open(tmp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){f.Write(bytes,0,bytes.Length);f.Flush(true);}
            if(replace&&File.Exists(path))File.Replace(tmp,path,null);else File.Move(tmp,path);
        }finally{if(File.Exists(tmp))File.Delete(tmp);}
    }
    byte[] StorageTask(string[] p,byte[] data,ref string detail){
        if(p[2]=="diskBatch"){
            string extension=p[3];
            if(batchFolder==null||!new[]{"png","jpg","webp","tga","ppm","pgm","ico"}.Contains(extension))throw new Exception("Выберите папку и формат");
            string name=SafeLabel(p[4]);
            string path=Path.Combine(batchFolder,"Luma-"+name+"."+extension);
            WriteSafe(path,data,false);detail=Path.GetFileName(path);
        }else{
            if(lease==null)throw new Exception("Папка восстановления недоступна");
            switch(p[2]){
                case "diskList":return RecoveryList(p[3]=="startup");
                case "diskSave":{
                    if(!ValidId(p[3]))throw new Exception("Нет номера документа");
                    string file=p[3]+"-"+SafeLabel(p[4])+".luma";
                    WriteSafe(RecoveryPath(runName,file),data,true);
                    detail=runName+"/"+file;break;
                }
                case "diskLoad":{
                    string path=RecoveryPath(p[3],p[4]);
                    if(new FileInfo(path).Length>240*1024*1024)throw new Exception("Копия слишком большая");
                    return File.ReadAllBytes(path);
                }
                case "diskDelete":File.Delete(RecoveryPath(p[3],p[4]));break;
                default:throw new Exception("Неизвестная операция");
            }
        }
        return new byte[0];
    }
    void PickBatch(){
        batchFolder=null;
        try{
            string root;
#if TEST
            root=Path.GetFullPath("TestBatch");
#else
            using(var dlg=new FolderBrowserDialog{Description="Где создать новую папку с обработанными фотографиями?",ShowNewFolderButton=true}){
                if(dlg.ShowDialog(this)!=DialogResult.OK){Post("batchDir");return;}
                root=dlg.SelectedPath;
            }
#endif
            string dir=Path.Combine(root,"Luma "+DateTime.Now.ToString("yyyy-MM-dd HH-mm-ss")+" "+Guid.NewGuid().ToString("N").Substring(0,5));
            Directory.CreateDirectory(dir);batchFolder=dir;Post("batchDir\t"+dir);
        }catch(Exception e){Post("batchDir\t\t"+e.Message);}
    }
}
