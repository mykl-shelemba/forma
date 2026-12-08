// Optional private cloud backup of progress photos (Supabase Storage, free tier).
// Photos always live on the device first; uploads are opt-in, compressed and owner-only (see
// supabase/migrations/202612080002_progress_photos.sql). Failures never touch local data.
import {cloudClient} from './cloud-client';

export const BUCKET='progress-photos';
export const FREE_QUOTA=1024**3;
/** Uploads stop well below the free 1 GB so other storage never hits the limit. */
export const UPLOAD_LIMIT=900*1024**2;
const MAX_SIDE=1280,MAX_BYTES=1024*1024;

export const photoPath=(userId:string,time:number,ext='webp')=>`${userId}/${time}.${ext}`;
export const isPhotoPath=(path:string)=>/^[0-9a-f-]{36}\/\d+\.(webp|jpg)$/i.test(path);

async function session(){
 const client=cloudClient();if(!client)return null;
 const {data}=await client.auth.getSession();
 return data.session?{client,user:data.session.user.id}:null;
}
/** Re-encodes a stored data URL as WebP (JPEG where WebP encoding is unsupported), ≤ 1280 px and ≤ 1 MB. */
export async function compress(dataUrl:string):Promise<Blob>{
 const img=await createImageBitmap(await (await fetch(dataUrl)).blob());
 const ratio=Math.min(1,MAX_SIDE/Math.max(img.width,img.height));
 const canvas=document.createElement('canvas');canvas.width=Math.round(img.width*ratio);canvas.height=Math.round(img.height*ratio);
 canvas.getContext('2d')!.drawImage(img,0,0,canvas.width,canvas.height);img.close();
 for(const quality of [.75,.6,.45]){
  let blob=await new Promise<Blob|null>(r=>canvas.toBlob(r,'image/webp',quality));
  if(!blob||blob.type!=='image/webp')blob=await new Promise<Blob|null>(r=>canvas.toBlob(r,'image/jpeg',quality));
  if(blob&&blob.size<=MAX_BYTES)return blob;
 }
 throw new Error('photo-too-large');
}
/** Total bytes in this account's photo folder. */
export async function usage():Promise<number|null>{
 const s=await session();if(!s)return null;
 let total=0,offset=0;
 for(;;){
  const {data,error}=await s.client.storage.from(BUCKET).list(s.user,{limit:1000,offset});
  if(error)throw error;
  total+=data.reduce((n,f)=>n+Number((f.metadata as {size?:number}|null)?.size??0),0);
  if(data.length<1000)return total;offset+=1000;
 }
}
/** Uploads one photo and returns its storage path, or null when signed out or over the upload limit. */
export async function uploadPhoto(time:number,dataUrl:string,used:number):Promise<{path:string;size:number}|null>{
 const s=await session();if(!s)return null;
 const blob=await compress(dataUrl);
 if(used+blob.size>UPLOAD_LIMIT)return null;
 const path=photoPath(s.user,time,blob.type==='image/webp'?'webp':'jpg');
 const {error}=await s.client.storage.from(BUCKET).upload(path,blob,{contentType:blob.type,upsert:true,cacheControl:'31536000'});
 if(error)throw error;
 return {path,size:blob.size};
}
export async function downloadPhoto(path:string):Promise<string>{
 const s=await session();if(!s)throw new Error('signed-out');
 const {data,error}=await s.client.storage.from(BUCKET).download(path);
 if(error)throw error;
 return await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(r.error);r.readAsDataURL(data)});
}
export async function deletePhoto(path:string){
 const s=await session();if(!s)throw new Error('signed-out');
 const {error}=await s.client.storage.from(BUCKET).remove([path]);
 if(error)throw error;
}
