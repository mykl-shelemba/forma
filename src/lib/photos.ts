// Progress photos: stored on the device first (IndexedDB photoFiles table), optionally backed up to a
// private Supabase Storage bucket (see supabase/migrations/202612080002_progress_photos.sql).
// Re-encoding strips EXIF metadata such as GPS location. Upload failures never touch local data.
import {cloudClient} from './cloud-client';
import {openJournal,type Journal,type ProgressPhoto} from './repository';

export const BUCKET='progress-photos';
export const FREE_QUOTA=1024**3;
/** Uploads stop well below the free 1 GB so other storage never hits the limit. */
export const UPLOAD_LIMIT=900*1024**2;
export const MAX_BYTES=10*1024*1024;
const MAX_SIDE=4096,THUMB_SIDE=480;

export const photoPath=(userId:string,time:number,ext='webp')=>`${userId}/${time}.${ext}`;
export const isPhotoPath=(path:string)=>/^[0-9a-f-]{36}\/\d+\.(webp|jpg)$/i.test(path);

async function encode(img:ImageBitmap,side:number,qualities:number[],max:number):Promise<Blob|null>{
 const ratio=Math.min(1,side/Math.max(img.width,img.height));
 const canvas=document.createElement('canvas');canvas.width=Math.round(img.width*ratio);canvas.height=Math.round(img.height*ratio);
 canvas.getContext('2d')!.drawImage(img,0,0,canvas.width,canvas.height);
 for(const quality of qualities){
  let blob=await new Promise<Blob|null>(r=>canvas.toBlob(r,'image/webp',quality));
  // Safari cannot encode WebP and silently returns PNG; use JPEG there.
  if(!blob||blob.type!=='image/webp')blob=await new Promise<Blob|null>(r=>canvas.toBlob(r,'image/jpeg',quality));
  if(blob&&blob.size<=max)return blob;
 }
 return null;
}
/** High-quality copy (≤ 4096 px, ≤ 10 MB) plus a small thumbnail for the gallery. */
export async function prepare(file:Blob):Promise<{full:Blob;thumb:Blob}>{
 const img=await createImageBitmap(file);
 try{
  let full:Blob|null=null;
  for(let side=MAX_SIDE;!full&&side>=1024;side=Math.round(side*.75))full=await encode(img,side,[.92,.85,.75],MAX_BYTES);
  const thumb=await encode(img,THUMB_SIDE,[.8,.6],MAX_BYTES);
  if(!full||!thumb)throw new Error('photo-too-large');
  return {full,thumb};
 }finally{img.close()}
}

/** Saves a photo on this device and returns the metadata entry to add to the journal. */
export async function addPhoto(file:Blob,session?:string):Promise<ProgressPhoto>{
 const {full,thumb}=await prepare(file);
 const db=await openJournal();let time=Date.now();
 while(await db.photoFiles.get(time))time++;
 await db.photoFiles.put({time,full,thumb});
 return session?{time,session}:{time};
}
export async function localPhoto(time:number){return (await openJournal()).photoFiles.get(time)}
export async function removeLocalPhoto(time:number){await (await openJournal()).photoFiles.delete(time)}
/** Drops image files whose journal entry was deleted (for example on another device). */
export async function pruneLocalPhotos(photos:ProgressPhoto[]){
 const db=await openJournal(),keep=new Set(photos.map(p=>p.time)),cutoff=Date.now()-3600_000;
 await db.photoFiles.where('time').below(cutoff).filter(f=>!keep.has(f.time)).delete();
}
/** Moves photos from older measurement entries into the photo gallery. */
export async function migrateLegacyPhotos(j:Journal):Promise<Partial<Journal>|null>{
 const legacy=j.measurements.filter(m=>m.photo||m.storagePath);if(!legacy.length)return null;
 const db=await openJournal(),photos=[...(j.photos??[])];
 for(const m of legacy){
  if(m.photo&&!await db.photoFiles.get(m.time)){const blob=await (await fetch(m.photo)).blob();await db.photoFiles.put({time:m.time,full:blob,thumb:(await prepare(blob)).thumb})}
  if(!photos.some(p=>p.time===m.time))photos.push(m.storagePath?{time:m.time,storagePath:m.storagePath}:{time:m.time});
 }
 return {photos:photos.toSorted((a,b)=>a.time-b.time),measurements:j.measurements.map(({photo:_p,storagePath:_s,...m})=>m)};
}

async function session(){
 const client=cloudClient();if(!client)return null;
 const {data}=await client.auth.getSession();
 return data.session?{client,user:data.session.user.id}:null;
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
export async function uploadPhoto(time:number,blob:Blob,used:number):Promise<{path:string;size:number}|null>{
 const s=await session();if(!s)return null;
 if(used+blob.size>UPLOAD_LIMIT)return null;
 const path=photoPath(s.user,time,blob.type==='image/webp'?'webp':'jpg');
 const {error}=await s.client.storage.from(BUCKET).upload(path,blob,{contentType:blob.type,upsert:true,cacheControl:'31536000'});
 if(error)throw error;
 return {path,size:blob.size};
}
/** Downloads a cloud copy and keeps it on this device. */
export async function downloadPhoto(time:number,path:string){
 const s=await session();if(!s)throw new Error('signed-out');
 const {data,error}=await s.client.storage.from(BUCKET).download(path);
 if(error)throw error;
 const full=data.type?data:new Blob([data],{type:path.endsWith('.jpg')?'image/jpeg':'image/webp'});
 await (await openJournal()).photoFiles.put({time,full,thumb:(await prepare(full)).thumb});
}
export async function deletePhoto(path:string){
 const s=await session();if(!s)throw new Error('signed-out');
 const {error}=await s.client.storage.from(BUCKET).remove([path]);
 if(error)throw error;
}
