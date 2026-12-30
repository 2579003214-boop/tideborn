import {
  DataTexture,Data3DTexture,RepeatWrapping,LinearFilter,RGBAFormat,UnsignedByteType,RedFormat,
  LinearMipmapLinearFilter,NearestFilter,RGFormat
} from 'three';
import {prng} from './motion.js';
import rank from '../assets/rank.bin';

export function ditherTexture(){
  const texture=new DataTexture(rank,128,128,RedFormat,UnsignedByteType);
  texture.minFilter=texture.magFilter=NearestFilter;
  texture.wrapS=texture.wrapT=RepeatWrapping;
  texture.needsUpdate=true;
  return texture;
}

export function randomTexture(seed=35031){
  const random=prng(seed);
  const data=new Uint8Array(256*256*4);
  for(let i=0;i<data.length;i++)data[i]=Math.floor(random()*256);
  for(let i=0;i<data.length;i+=4){
    const k=i>>2, x=k%256,y=k>>8;
    data[i+1]=data[4*((x+37)%256+(y+103)%256*256)];
  }
  const tex=new DataTexture(data,256,256,RGBAFormat,UnsignedByteType);
  tex.minFilter=LinearFilter;tex.magFilter=LinearFilter;
  tex.wrapS=tex.wrapT=RepeatWrapping;
  tex.generateMipmaps=false;
  tex.needsUpdate=true;
  return tex;
}
export function volumeTexture(data,size,format=RedFormat,mips=true) {
  const tex=new Data3DTexture(data,size,size,size);
  tex.format=format;tex.type=UnsignedByteType;
  tex.wrapS=tex.wrapT=tex.wrapR=RepeatWrapping;
  tex.minFilter=mips?LinearMipmapLinearFilter:LinearFilter;
  tex.magFilter=LinearFilter;
  tex.unpackAlignment=1;
  tex.generateMipmaps=mips;
  tex.needsUpdate=true;
  return tex;
}
export function emptyVolume(){
  return volumeTexture(new Uint8Array([0,63,82,25,14,72,29,61]),2);
}

export function scalarVolume(data,width,height,depth,paired=false){
  if(data.byteLength!==width*height*depth||paired&&width%2)
    throw Error('三维数据尺寸不匹配');
  const field=new Data3DTexture(data,paired?width/2:width,height,depth);
  field.format=paired?RGFormat:RedFormat;
  field.minFilter=field.magFilter=LinearFilter;
  field.unpackAlignment=1;
  field.needsUpdate=true;
  return field;
}
