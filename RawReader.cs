using System;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
static class RawReader {
    const string dll="libraw.dll";
    [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)]static extern IntPtr LoadLibraryEx(string filename,IntPtr reserved,uint flags);
    [DllImport(dll)]static extern IntPtr libraw_init(uint flags);
    [DllImport(dll)]static extern int libraw_open_buffer(IntPtr raw, IntPtr buffer, UIntPtr size);
    [DllImport(dll)]static extern int libraw_unpack(IntPtr raw);
    [DllImport(dll)]static extern void libraw_close(IntPtr raw);
    [DllImport(dll)]static extern void libraw_set_output_bps(IntPtr raw,int bps);
    [DllImport(dll)]static extern void libraw_set_output_color(IntPtr raw,int space);
    [DllImport(dll)]static extern void libraw_set_gamma(IntPtr raw,int n,float val);
    [DllImport(dll)]static extern void libraw_set_user_mul(IntPtr raw,int n,float val);
    [DllImport(dll)]static extern float libraw_get_cam_mul(IntPtr raw,int n);
    [DllImport(dll)]static extern void libraw_set_no_auto_bright(IntPtr raw,int value);
    [DllImport(dll)]static extern int libraw_get_raw_width(IntPtr raw);
    [DllImport(dll)]static extern int libraw_get_raw_height(IntPtr raw);
    [DllImport(dll)]static extern int libraw_dcraw_process(IntPtr raw);
    [DllImport(dll)]static extern IntPtr libraw_dcraw_make_mem_image(IntPtr raw,out int code);
    [DllImport(dll)]static extern void libraw_dcraw_clear_mem(IntPtr data);
    static IntPtr module;
    static void Ensure(){
        if(module!=IntPtr.Zero)return;
        string folder=Path.Combine(Start.Local,"Raw-0.22.3");Directory.CreateDirectory(folder);
        string file=Path.Combine(folder,dll);
        byte[] lib=Start.Resource("raw");
        if(!File.Exists(file)||!File.ReadAllBytes(file).SequenceEqual(lib))File.WriteAllBytes(file,lib);
        module=LoadLibraryEx(file,IntPtr.Zero,0x00000100|0x00000800);
        if(module==IntPtr.Zero)throw new Exception("LibRaw "+Marshal.GetLastWin32Error());
    }
    public static float[] Decode(byte[] bytes,out int w,out int h){
        Ensure();
        IntPtr raw=libraw_init(0),image=IntPtr.Zero;
        if(raw==IntPtr.Zero)throw new Exception("LibRaw");
        var ptr=GCHandle.Alloc(bytes,GCHandleType.Pinned);
        try{
            if(libraw_open_buffer(raw,ptr.AddrOfPinnedObject(),(UIntPtr)bytes.Length)!=0)throw new Exception("RAW не распознан");
            if((long)libraw_get_raw_width(raw)*libraw_get_raw_height(raw)>55000000)throw new Exception("Лимит RAW");
            libraw_set_output_bps(raw,16);libraw_set_output_color(raw,1);
            libraw_set_gamma(raw,0,1);libraw_set_gamma(raw,1,1);
            libraw_set_no_auto_bright(raw,1);
            if(libraw_get_cam_mul(raw,0)>0&&libraw_get_cam_mul(raw,1)>0&&libraw_get_cam_mul(raw,2)>0)
                for(int i=0;i<4;i++)libraw_set_user_mul(raw,i,libraw_get_cam_mul(raw,i));
            if(libraw_unpack(raw)!=0||libraw_dcraw_process(raw)!=0)throw new Exception("Ошибка демозаики");
            int err;image=libraw_dcraw_make_mem_image(raw,out err);
            if(image==IntPtr.Zero||err!=0)throw new Exception("Нет данных RAW");
            h=(ushort)Marshal.ReadInt16(image,4);w=(ushort)Marshal.ReadInt16(image,6);
            int channels=Marshal.ReadInt16(image,8);
            if(Marshal.ReadInt16(image,10)!=16||w*h>48000000||w>16384||h>16384||channels<3||channels>4||Marshal.ReadInt32(image,12)!=w*h*channels*2)throw new Exception("Формат RAW не поддерживается");
            var data=new float[w*h*4];var row=new short[w*channels];
            for(int y=0;y<h;y++){
                Marshal.Copy(IntPtr.Add(image,16+y*w*channels*2),row,0,row.Length);
                for(int x=0;x<w;x++){
                    int i=(y*w+x)*4;
                    for(int k=0;k<3;k++)data[i+k]=(ushort)row[x*channels+k]/65535f;
                    data[i+3]=1;
                }
            }
            return data;
        }finally{
            if(image!=IntPtr.Zero)libraw_dcraw_clear_mem(image);
            libraw_close(raw);ptr.Free();
        }
    }
}
