import { get, put, list, del, head } from '@vercel/blob';
import { createHash } from 'node:crypto';
import { snapshotStore } from './snapshot-store.mjs';

export const blobRecordsEnabled=()=>Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) && !(process.env.TURSO_DATABASE_URL && process.env.TURSO_AUTH_TOKEN);
export const blobIO={
  async list(prefix:string){
    const result=await list({prefix,limit:12});
    return result.blobs.map(b=>b.pathname);
  },
  async read(pathname:string){
    const result=await get(pathname,{access:'private',useCache:false});
    if(!result) return null;
    if(result.statusCode!==200 || !result.stream)throw Error('Register read failed');
    return await new Response(result.stream).json();
  },
  async create(pathname:string,data:unknown){
    await put(pathname,JSON.stringify(data),{access:'private',addRandomSuffix:false,allowOverwrite:false,contentType:'application/json',cacheControlMaxAge:60});
  },
  async remove(paths:string[]){
    if(paths.length){
      // Never prune a generation that another in-flight function could still
      // be trying to create. One day is well beyond request runtime limits.
      const expired=await Promise.all(paths.map(async path=>{
        try{const b=await head(path);return Date.now()-new Date(b.uploadedAt).getTime()>86400000?b.url:null}catch{return null}
      }));
      const urls=expired.filter((x):x is string=>!!x);
      if(urls.length) await del(urls);
    }
  },
};
export function recordsFor(owner:string) {
  return snapshotStore(blobIO,'lakshya-register-v1/'+createHash('sha256').update(owner).digest('hex')+'/');
}
