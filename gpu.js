function gpuFilter(source){
    let c=canvas(source.width,source.height);
    let gl=c.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true,premultipliedAlpha:false,powerPreference:'high-performance'});
    if(!gl)throw Error('WebGL 2 недоступен. Используйте меню «Изображение → Свет и цвет».');
    const ext=gl.getExtension('WEBGL_debug_renderer_info'),device=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'WebGL 2';
    let cap=gl.getParameter(gl.MAX_TEXTURE_SIZE);
    if(c.width>cap||c.height>cap)throw Error('Слой больше предела видеокарты');
    let program=gl.createProgram();
    function attach(type,code){
        let sh=gl.createShader(type);gl.shaderSource(sh,code);gl.compileShader(sh);
        if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
        gl.attachShader(program,sh);gl.deleteShader(sh)
    }
    attach(gl.VERTEX_SHADER,`#version 300 es
    out vec2 uv;
    void main(){
        vec2 p=vec2(gl_VertexID==1?3.0:-1.0,gl_VertexID==2?3.0:-1.0);
        uv=vec2(p.x,-p.y)*0.5+0.5;
        gl_Position=vec4(p,0.0,1.0);
    }`);
    attach(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    uniform sampler2D source;
    uniform vec4 tune;
    uniform float detail;
    in vec2 uv;out vec4 outColor;
    void main(){
        vec4 base=texture(source,uv);
        vec2 dx=vec2(1.0/float(textureSize(source,0).x),0.0);
        vec2 dy=vec2(0.0,1.0/float(textureSize(source,0).y));
        vec3 avg=(texture(source,uv+dx).rgb+texture(source,uv-dx).rgb+texture(source,uv+dy).rgb+texture(source,uv-dy).rgb)*0.25;
        vec3 rgb=max(vec3(0.0),base.rgb+(base.rgb-avg)*detail);
        rgb=pow(rgb,vec3(2.2))*exp2(tune.x)*vec3(1.0+tune.w,1.0,1.0-tune.w);
        rgb=pow(max(rgb,vec3(0.0)),vec3(1.0/2.2));
        rgb=(rgb-0.5)*tune.y+0.5;
        float l=dot(rgb,vec3(0.2126,0.7152,0.0722));
        outColor=vec4(mix(vec3(l),rgb,tune.z),base.a);
    }`);
    gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);let tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    for(let key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
    gl.viewport(0,0,c.width,c.height);
    let u=gl.getUniformLocation(program,'tune'),detail=gl.getUniformLocation(program,'detail');
    return {device,render(a,b,s,t,k){
        gl.uniform4f(u,a,1+b/100,1+s/100,t/200);gl.uniform1f(detail,k/50);gl.drawArrays(gl.TRIANGLES,0,3);
        if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('Ошибка WebGL. Проверьте доступность видеопамяти.');
        return c
    },release(){gl.deleteTexture(tex);gl.deleteProgram(program);gl.getExtension('WEBGL_lose_context')?.loseContext()}}
}
function gpuDialog(){
    if(!editable()||L().adjust||!canAdd())return;
    let gpu=gpuFilter(renderedLayer(L())),draw=()=>gpu.render(...[0,1,2,3,4].map(n=>+$('gl'+n).value));
    let html='<div id="glCompare" class="check"></div>'+sl('Экспозиция','gl0',0,-3,3,' EV',.05)+sl('Контраст','gl1',0,-100,100)+sl('Насыщенность','gl2',0,-100,150)+sl('Температура','gl3',0,-100,100)+sl('Резкость','gl4',0,0,100)+'<small>'+esc(gpu.device)+'</small>';
    dialog('Цвет и резкость • WebGL 2',html,()=>{
        let c=copy(draw()),l=layer('Цвет и резкость',c);if(d.sel)l.mask=copy(d.sel);add(l,'Цвет и резкость');gpu.release()
    },'На новый слой',()=>{
        let out=draw();out.className='preview';$('glCompare').append(out);all('#modal input').forEach(el=>el.oninput=draw)
    },gpu.release)
}
