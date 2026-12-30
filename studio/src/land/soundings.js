import {DataTexture,LinearFilter,RedFormat,UnsignedByteType} from 'three';
import {V,V4,clamp} from '../core/motion.js';

// Estimate the distance from each patch of water to intertidal rock.
// The two 1-D lower envelopes compute a Euclidean metric. This is kept
// separate from lighting so the advancing foam is driven by wave phase.
export function distancePass(src,width,height){
  const out=new Float32Array(src.length),sites=new Int32Array(width);
  const breaks=new Float64Array(width+1);
  for(let line=0;line<height;line++){
    const offset=width*line;
    let k=0;
    sites[0]=0;breaks[0]=-Infinity;breaks[1]=Infinity;
    for(let j=1;j<width;j++){
      let split;
      while(true){
        const i=sites[k];
        split=(src[offset+j]-src[offset+i]+(j-i)*(j+i))/(2*(j-i));
        if(split>breaks[k])break;
        k--;
      }
      sites[++k]=j;
      breaks[k]=split;
      breaks[k+1]=Infinity;
    }
    k=0;
    for(let j=0;j<width;j++){
      while(breaks[k+1]<j)k++;
      const b=sites[k];
      out[j*height+line]=(j-b)*(j-b)+src[offset+b];
    }
  }
  return out;
}
export function soundings(objects,width=576,height=512,x0=-119,z0=-192,step=.443){
  const shore=new Float32Array(width*height).fill(1.e6);
  const p=V();
  for(const o of objects){
    o.updateWorldMatrix(true,false);
    const a=o.geometry.attributes.position;
    for(let j=0;j<a.count;j++){
      p.fromBufferAttribute(a,j).applyMatrix4(o.matrixWorld);
      if(p.y<-.63||p.y>.72)continue;
      const x=(p.x-x0)/step-.5,z=(p.z-z0)/step-.5;
      const u=Math.round(x),v=Math.round(z);
      if(u<0||u>=width||v<0||v>=height)continue;
      const k=v*width+u;
      shore[k]=Math.min(shore[k],(u-x)**2+(v-z)**2);
    }
  }
  const dist=distancePass(distancePass(shore,width,height),height,width);
  const data=new Uint8Array(dist.length);
  for(let i=0;i<data.length;i++)data[i]=Math.round(255*clamp(Math.sqrt(dist[i])*step/12.));
  const t=new DataTexture(data,width,height,RedFormat,UnsignedByteType);
  t.minFilter=t.magFilter=LinearFilter;
  t.generateMipmaps=false;
  t.needsUpdate=true;
  return {texture:t,domain:V4(x0,z0,1/(step*width),1/(step*height))};
}
