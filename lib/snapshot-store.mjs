// Immutable, conditional-create snapshots: no ETag-dependent overwrite.
// The same sequence maps to the same name, so parallel writers cannot both win.
export function snapshotStore(io, prefix) {
  const limit = Number.MAX_SAFE_INTEGER;
  const key = seq => prefix + String(limit-seq).padStart(16,"0") + ".json";
  async function latest(){
    const files = await io.list(prefix);
    const first = files.filter(p=>/^\d{16}\.json$/.test(p.slice(prefix.length))).sort()[0];
    if (!first) return null;
    const history = await io.read(first);
    if(!Array.isArray(history)||history.length===0||key(history.length)!==first)
      throw new Error("Invalid saved register; refusing to overwrite.");
    return history;
  }
  async function append(history,event){
    if(!Array.isArray(history)||!event?.stamp)throw new Error("Invalid journal event");
    const next=[...history,event];
    const path=key(next.length);
    try {await io.create(path,next);}
    catch(error){
      // A create might have committed before a timeout. Never duplicate it.
      const existing=await io.read(path).catch(()=>null);
      if(existing && JSON.stringify(existing)===JSON.stringify(next))return true;
      if(existing) return false;
      throw error;
    }
    return true;
  }
  // Retention is deliberately separate from the save response.
  async function prune(){
    try {
      const files=(await io.list(prefix)).filter(p=>/^\d{16}\.json$/.test(p.slice(prefix.length))).sort();
      if(files.length>4){
        const latest=await io.read(files[0]);
        if(Array.isArray(latest)&&key(latest.length)===files[0])await io.remove(files.slice(4));
      }
    }catch{}
  }
  return {latest,append,prune,key};
}
