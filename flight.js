'use strict';
const canvas=document.getElementById('flight');
const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,depth:true,powerPreference:'high-performance'});
if(!gl) throw new Error('WebGL 2 is required for the landscape.');
const TWO_PI=2*Math.PI;
const frequencies=[.0207,.00911,.0381,.0417,.01963,.0837,.00951,.0264,.0521,.01077,.0355,.081];
const offsets=[.6,3.35,1.7,.48,4.04,.45,1.2,2.25,.4,2.3,.96,5.1];
const scales=[.00625,.021,.054,.053,.192,.008,.45,.075,.00075];
let randomSeed=978131;
function random(){
  randomSeed=(Math.imul(randomSeed,1664525)+1013904223)>>>0;
  return randomSeed/4294967296;
}
function shader(type,source){
  const s=gl.createShader(type);
  gl.shaderSource(s,globals+source);
  gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));
  return s;
}
function pipeline(vertex,fragment){
  const program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));
  gl.bindAttribLocation(program,0,'a');
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const uniforms={};
  for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){
    const info=gl.getActiveUniform(program,i);
    const key=info.name.replace('[0]','');
    const loc=gl.getUniformLocation(program,info.name);
    if(info.type===gl.SAMPLER_2D)gl.uniform1i(loc,['noiseMap','horizon','glider','foliage','paint'].indexOf(key));
    else uniforms[key]=loc;
  }
  return (data,mesh,instances=1)=>{
    gl.useProgram(program);
    for(const key in uniforms){
      const value=data[key];
      if(typeof value==='number')gl.uniform1f(uniforms[key],value);
      else gl.uniform2fv(uniforms[key],value);
    }
    gl.bindVertexArray(mesh.vao);
    if(instances===1)gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_INT,0);
    else gl.drawElementsInstanced(gl.TRIANGLES,mesh.count,gl.UNSIGNED_INT,0,instances);
  };
}
function grid(w,h){
  const points=new Float32Array((w+1)*(h+1)*2);
  const tris=new Uint32Array(w*h*6);
  let q=0;
  for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
    const k=j*(w+1)+i;
    points[2*k]=i/w;points[2*k+1]=j/h;
    if(i<w&&j<h){
      tris[q++]=k; tris[q++]=k+1; tris[q++]=k+w+1;
      tris[q++]=k+w+1; tris[q++]=k+1; tris[q++]=k+w+2;
    }
  }
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,tris,gl.STATIC_DRAW);
  return {vao,count:tris.length};
}
function texture(unit,source,repeat=true){
  gl.activeTexture(gl.TEXTURE0+unit);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  if(source instanceof Uint8Array)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,source);
  else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
  for(const edge of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,edge,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
}
function loadImage(src){
  return new Promise((resolve,reject)=>{
    const image=new Image();
    image.onload=()=>resolve(image);
    image.onerror=()=>reject(new Error('Cannot load '+src));
    image.src=src;
  });
}
function paintedTexture(){
  const paper=document.createElement('canvas');
  paper.width=paper.height=768;
  const g=paper.getContext('2d');
  g.fillStyle='#808080';g.fillRect(0,0,768,768);
  for(const [count,size,opacity] of [[800,77,.35],[4500,33,.43],[8300,12,.47],[11000,5,.45]]){
    g.globalAlpha=opacity;
    for(let k=0;k<count;k++){
      const x=random()*768,y=random()*768,r=size*(.2+random());
      const angle=(random()-.5)*1.12;
      const wide=(.095+random()*.42)*r;
      g.fillStyle='rgb('+[0,1,2].map(()=>Math.floor(random()*255)).join(',')+')';
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        let px=x+i*768,py=y+j*768;
        if(px<-r||px>768+r||py<-r||py>768+r)continue;
        g.save();g.translate(px,py);g.rotate(angle);
        g.beginPath();g.moveTo(0,-r);g.lineTo(wide*.46,-.4*r);g.lineTo(.52*wide,.2*r);
        g.lineTo(-.15*wide,r);g.lineTo(-.24*wide,r*.27);g.lineTo(-.5*wide,r*.05);
        g.closePath();g.fill();g.restore();
      }
    }
  }
  return paper;
}
const sky=pipeline(quadVertex,skyFragment);
const hills=pipeline(hillVertex,hillFragment);
const boy=pipeline(bodyVertex,bodyFragment);
const meadow=pipeline(meadowVertex,meadowFragment);
const flat=grid(1,1), terrainMesh=grid(334,290),suit=grid(88,68);
const noise=new Uint8Array(256*256*4);
for(let i=0;i<noise.length;i++) noise[i]=Math.floor(random()*256);
texture(0,noise);
texture(4,paintedTexture());
texture(3,buildAtlas(random),false);
function resize(){
  const scale=Math.min(window.devicePixelRatio||1,2160/innerHeight,3840/innerWidth);
  canvas.width=Math.round(innerWidth*scale);
  canvas.height=Math.round(innerHeight*scale);
  gl.viewport(0,0,canvas.width,canvas.height);
}
function viewAt(t){
  const travel=t*15.85+5.0*Math.sin(t*.273)+2.7*Math.sin(t*.57);
  const phases=frequencies.map((frequency,i)=>travel*frequency+offsets[i]);
  const wave=(i,z=0)=>Math.sin(phases[i]+frequencies[i]*z);
  const trail=z=>5.8*wave(0,z)+10.5*wave(1,z)+2.1*wave(2,z);
  const crest=z=>1.7*wave(3,z)+3.1*wave(4,z)+.44*wave(5,z);
  const sway=Math.sin(t*.463+1.2)*.39+Math.sin(t*.81)*.18;
  const glide=Math.pow(.5+.5*Math.sin(.243*t-1.4+.41*Math.sin(.11*t)),2.5);
  const heading=Math.atan((trail(31)-trail(-4))/35)*.58+.115+.037*Math.sin(t*.291)+.229*glide;
  const bank=.293+.092*Math.sin(.313*t+.76)+.054*Math.sin(.621*t+.33)+.027*wave(0)-.105*glide;
  const cameraPitch=.279+.018*Math.sin(t*.65)-.48*(crest(17)-crest(-5))/22+.132*glide;
  const height=3.35+.28*Math.sin(t*.89)+.42*Math.sin(t*.306+.34)+8.8*glide;
  const data={
    aspect:canvas.width/canvas.height,travel:travel%4096,clockTime:t%628.318530717959,
    phase:new Float32Array(phases.flatMap(a=>[Math.sin(a),Math.cos(a)])),
    cells:new Float32Array([.56,1.48,3.35].flatMap(length=>{
      const row=travel/length;
      return [Math.floor(row)%8388608,row%1];
    })),
    scroll:new Float32Array(scales.flatMap((s,i)=>[0,(travel*s)%(i<3?256:(i===3?50:i===4?100:1))])),
    bank,cameraPitch,heading,cameraX:trail(0)+.82+sway+glide*8.,cameraHeight:crest(0)+height,clearance:height,
    rollBody:.069*Math.sin(t*.87)+.036*Math.sin(t*1.447+.4),
    lift:.022*Math.sin(1.79*t+.53)+.015*Math.sin(.743*t)-.0017*Math.sin(4.7*t),
    drift:.044*Math.sin(.487*t)+.027*Math.sin(t*.947+.45),
    beat:Math.sin(t*2.12+.36),wing:Math.sin(t*1.237+.4),head:Math.sin(t*6.731),
    stride:Math.sin(t*1.504+.936),breeze:Math.sin(t*9.56),cloudDrift:Math.sin(t*.038)
  };
  return data;
}
function render(t){
  const data=viewAt(t);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
  sky(data,flat);
  gl.enable(gl.DEPTH_TEST);
  hills(data,terrainMesh);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  meadow(data,flat,8970);
  gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  boy(data,suit);
}
let elapsed=0, previous=0, paused=false;
function livelyWallpaperPlaybackChanged(data){
  const playback=typeof data==='string'?JSON.parse(data):data;
  paused=playback?.State===true;
  previous=0;
}
function update(now){
  requestAnimationFrame(update);
  if(paused||document.hidden){previous=0;return;}
  if(previous&&now-previous<11.8)return;
  if(previous)elapsed+=Math.min((now-previous)*.001,.08);
  previous=now;
  render(elapsed);
}
window.addEventListener('resize',resize);
canvas.addEventListener('webglcontextlost',event=>event.preventDefault());
canvas.addEventListener('webglcontextrestored',()=>location.reload());
Promise.all([loadImage(textures.horizon),loadImage(textures.glider)]).then(([mountains,character])=>{
  texture(1,mountains,false);texture(2,character,false);
  resize();
  const sample=new URLSearchParams(location.search).get('frame');
  if(sample===null)requestAnimationFrame(update);
  else render(Number(sample));
  document.body.dataset.loaded='true';
});
