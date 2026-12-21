// Material-specific renderer adapted from the approved 8-second Collective foil previews.
const PI=Math.PI,TAU=2*PI,clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n)),smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const palette=[[.00,[116,224,224]],[.16,[115,155,252]],[.33,[187,133,248]],[.49,[249,150,213]],[.64,[251,215,164]],[.80,[111,224,184]],[1,[116,224,224]]];
const table=new Float32Array(3072);for(let i=0;i<1024;i++){let t=i/1024,j=0;while(j<palette.length-2&&t>palette[j+1][0])j++;let [a,c]=palette[j],[b,d]=palette[j+1],mix=smooth(a,b,t);for(let k=0;k<3;k++)table[i*3+k]=c[k]*(1-mix)+d[k]*mix;}

export function createCollectiveFoilPainter(art,aw,ah,D){
 const queen=art==='queen',demon=art==='demon',N=aw*ah;
 if(!['drone','queen','demon'].includes(art)||D.length!==N*4)throw new Error('Invalid Collective artwork');
 const O=new Uint8ClampedArray(D.length);
 // Local surface slopes derived from actual printed contours at three scales, not a flat gradient.
 let lum=new Float32Array(N),field=new Float32Array(N),nx=new Float32Array(N),ny=new Float32Array(N),mat=new Float32Array(N),rough=new Float32Array(N),redMetal=new Float32Array(N),sigilMask=new Float32Array(N),sigilPhase=new Float32Array(N),sigilSide=new Float32Array(N);
 for(let i=0;i<N;i++){let j=4*i;lum[i]=(.2126*D[j]+.7152*D[j+1]+.0722*D[j+2])/255}
 const at=(x,y)=>lum[Math.min(ah-1,Math.max(0,y))*aw+Math.min(aw-1,Math.max(0,x))];
 const avg=(x,y)=> (at(x,y)*2+at(x-2,y)+at(x+2,y)+at(x,y-2)+at(x,y+2))/6;
 // The rear sigil uses the exact existing red pixels near its triangular
 // strokes, independent of the mask's eyes and the turquoise armor.
 const edges=[
  [80,230,350,230,0],[80,230,156,391,.15],[350,230,276,391,.3],
  [80,274,351,274,.43],[80,274,216,456,.10],[351,274,216,456,.50],
  [94,239,156,380,.21],[337,239,276,380,.37],
  [94,282,216,441,.23],[337,282,216,441,.62]
 ];
 const active=[];
 for(let i=0;i<N;i++){
  let px=i%aw,py=(i/aw)|0,u=px/aw,v=py/ah,j=4*i,r=D[j]/255,b=D[j+2]/255,gr=D[j+1]/255,max=Math.max(r,b,gr),min=Math.min(r,b,gr),L=lum[i];
  // Exclude black exterior, old line and baked text before any reflection.
  if(v<.056||v>.854||u<.06||u>.94||(u<.27&&v<.17))continue;
  let m=smooth(.015,.15,max)*smooth(.007,.055,L);
  if(m<.004)continue;
  let dx=avg(px+3,py)-avg(px-3,py),dy=avg(px,py+3)-avg(px,py-3);
  if(demon){
   // Preserve the crimson energy and apply a distinct metallic response to the
   // sculpted turquoise shell. Each angular face uses a different normal.
   const teal=smooth(.025,.17,Math.max(gr,b)-r)*smooth(.018,.18,Math.max(gr,b));
   redMetal[i]=m*smooth(.025,.19,r-Math.max(gr,b))*smooth(.07,.32,r);
   const eyeArea=px>132&&px<300&&py>284&&py<335;
   if(!eyeArea&&redMetal[i]>.006&&py>222&&py<465){
    let best=Infinity,along=0,orient=0;
    for(const [ax,ay,bx,by,offset] of edges){
     const ex=bx-ax,ey=by-ay,t=clamp(((px-ax)*ex+(py-ay)*ey)/(ex*ex+ey*ey));
     const d=Math.hypot(px-(ax+t*ex),py-(ay+t*ey));
     if(d<best){best=d;along=offset+t*.54;orient=ex/Math.hypot(ex,ey)}
    }
    // Only where the source actually contains crimson ink. The line's own
    // brightness limits the new specular, leaving its soft red halo intact.
    if(best<14){
     sigilMask[i]=redMetal[i]*(1-smooth(7,14,best));
     sigilPhase[i]=along+.08*(u-.5);sigilSide[i]=Math.sign(orient);
    }
   }
   const sx=u-.5,side=sx>=0?1:-1,vertical=v-.45;
   const facet=Math.cos(Math.abs(sx)*28+vertical*12);
   nx[i]=clamp(sx*2.4+side*.24*facet+dx*4.6,-.95,.95);
   ny[i]=clamp(vertical*2.0+.17*Math.sin(vertical*25-Math.abs(sx)*12)+dy*4.0,-.95,.95);
   field[i]=.71*u+.37*v+.22*nx[i]+.14*ny[i]+.07*facet;
   mat[i]=m*teal*(.65+.33*smooth(.09,.64,Math.max(gr,b)));
   rough[i]=.12+.15*(1-smooth(.08,.60,L));
   if(mat[i]+redMetal[i]<.005)continue;
  }else if(queen){
   const head=1-smooth(.43,.57,v),frill=smooth(.54,.77,u)*head;
   let hx=(u-.48)*2.1,hy=(v-.27)*2.5;
   let bodyx=(u-.53)*2.3,bodyy=(v-.69)*1.6;
   nx[i]=clamp((hx*head+bodyx*(1-head))*.83+dx*2.7,-.95,.95);
   ny[i]=clamp((hy*head+bodyy*(1-head))*.45+dy*2.9,-.95,.95);
   field[i]=.66*u+.33*v+.20*nx[i]+.10*ny[i]+frill*.11*Math.sin(39*v+9*u)+(1-head)*.09*Math.sin(17*u-8*v);
   mat[i]=m*(.43+.48*smooth(.13,.70,L));
   rough[i]=.19+.15*(1-smooth(.08,.55,L))+.10*frill;
  }else{
   const bell=1-smooth(.32,.47,v),cx=(u-.68)*3.6,cy=(v-.285)*5.6;
   nx[i]=clamp(cx*.60*bell+dx*4.3+(1-bell)*.25*Math.sin(v*18+u*22),-.95,.95);
   ny[i]=clamp(cy*.55*bell+dy*3.9+(1-bell)*.21*Math.cos(v*16-u*19),-.95,.95);
   field[i]=.69*u-.25*v+.22*nx[i]+.12*ny[i]+(1-bell)*.13*Math.cos(v*21-u*26);
   mat[i]=m*(.59+.38*smooth(.06,.58,max));
   rough[i]=.12+.17*(1-smooth(.08,.60,max));
  }
  active.push(i);
 }
 O.set(D);

 return (x,y)=>{x=clamp(x,-1,1);y=clamp(y,-1,1);
   for(let k=0;k<active.length;k++){
    let i=active[k],j=i*4,L=lum[i],ref=nx[i]*x+ny[i]*y;
    let phase=field[i]-.275*x+.21*y+.11*ref;
    let slot=((phase*1120+3072)|0)&1023,P=slot*3;
    // Diffraction follows individual ridges and curves. The same angle drives both
    // pearlescence and soft specular lobes, preserving deep shadows and texture.
    let surface=nx[i]*(.78+.16*y)+ny[i]*(.47-.15*x)-(.47*x+.31*y);
    let widening=rough[i],wide=1/(1+(surface/widening)**2),hot=1/(1+(surface/(widening*.32))**2);
    let mix=mat[i]*(demon?(.22+.40*wide):(.39+.61*wide)),value=queen?(.47+.66*L):(.36+1.02*Math.max(D[j],D[j+1],D[j+2])/255);
    // Stronger narrow, travelling specular peak plus a soft, colored return.
    // Roughness and normals still vary with each actual curved surface.
    let gloss=mat[i]*(demon?(.25*wide+.52*hot):queen?(.17*wide+.39*hot):(.22*wide+.46*hot));
    let returnLight=mat[i]*.07/(1+((surface-.18)/(widening*.60))**2);
    // A traveling metallic ruby highlight follows each edge independently.
    // The narrower warm peak appears to run along the existing etched shapes.
    let rubyWide=0,rubyHot=0;
    if(demon&&sigilMask[i]>.001){
     let phase=sigilPhase[i]-(.46*x+.30*y*sigilSide[i]);
     let d=phase-Math.round(phase/.67)*.67;
     rubyWide=1/(1+(d/.092)**2);
     rubyHot=1/(1+(d/.026)**2);
    }
    for(let q=0;q<3;q++){
     let orig=D[j+q],colored=table[P+q]*value;
     let target=orig+(colored-orig)*mix+(255-orig)*gloss+(table[P+q]-orig)*returnLight;
     if(demon&&redMetal[i]>.001){
      // The red eyes and sigil are luminous, not holographic rainbow metal.
      // Keep their hue and let a restrained ruby flash follow the tilt.
      const pulse=.18*wide+.19*hot;
      target=target+(q===0?(255-orig)*pulse:orig*pulse*.48)*redMetal[i];
     }
     if(demon&&sigilMask[i]>.001){
      const color=q===0?255:q===1?211:91;
      const core=q===0?(.41*rubyWide+.56*rubyHot):(.40*rubyWide+.53*rubyHot);
      target+=(color-target)*sigilMask[i]*core;
     }
     O[j+q]=target;
    }
   }

 return O;
 };
}

// Animate one visible inspector clone at a time, never the entire collection or battlefield.
export function mountCollectiveFoil(front,{motion=()=>true}={}){
 let frame=0,generation=0,canvas=null,image=null,x=null,y=null,last=0,start=0;
 const stop=()=>{generation++;if(frame)cancelAnimationFrame(frame);frame=0;canvas?.remove();canvas=null;image=null;x=y=null;last=0;start=0};
 function setAngle(nx,ny){x=clamp(nx,-1,1);y=clamp(ny,-1,1)}
 function auto(){x=y=null}
 function startFoil(img,art){
  stop();if(!img||!motion())return;const request=generation,source=new Image();source.onload=()=>{
   source.onload=null;
   if(request!==generation||!motion()||!img.isConnected)return;
   canvas=img.ownerDocument.createElement('canvas');canvas.className='collective-live-foil';canvas.width=source.naturalWidth;canvas.height=source.naturalHeight;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx){stop();return}
   try{ctx.drawImage(source,0,0);const base=ctx.getImageData(0,0,canvas.width,canvas.height),paint=createCollectiveFoilPainter(art,canvas.width,canvas.height,base.data),out=ctx.createImageData(canvas.width,canvas.height);
    img.after(canvas);image=img;
    const tick=t=>{if(request!==generation)return;if(!motion()||!image?.isConnected||!front.isConnected){stop();return}if(!start)start=t;if(t-last>=45){last=t;let a=TAU*(t-start)/8000;out.data.set(paint(x??.78*Math.sin(a),y??.48*Math.cos(a)));ctx.putImageData(out,0,0)}frame=requestAnimationFrame(tick)};
    frame=requestAnimationFrame(tick);
   }catch{stop()}
  };
  source.src=img.dataset.collectiveStandard;
 }
 return {start:startFoil,stop,setAngle,auto};
}
