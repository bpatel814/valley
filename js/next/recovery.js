// Kept only on this device. A damaged row isn't an importable backup.
// Reset removes these originals along with the play that produced them.
export const RECOVERY_KEY='valley-recovery:v1';
let saving=Promise.resolve();

export function setAside(key,raw,version,db) {
  const original=structuredClone(raw);
  const current=()=>db.rowVersion('kv',key)===version && !db.readLocked('kv',key);
  const save=saving.then(async()=>{
    const before=db.rowVersion('kv',RECOVERY_KEY);
    const copies=await db.getStrict('kv',RECOVERY_KEY);
    if (!current() || db.rowVersion('kv',RECOVERY_KEY)!==before ||
        (copies!==undefined && !Array.isArray(copies))) throw Error('Saved play changed during recovery.');
    const rows=[...(copies || []),{key,when:Date.now(),original}];
    // A normal put can fall back to a temporary overlay. Require the
    // transaction to succeed before allowing a persistent replacement.
    await db.atomicWrite({update:true,put:[['kv',RECOVERY_KEY,rows]]});
    if (!current()) throw Error('Saved play changed during recovery.');
  });
  saving=save.catch(()=>{});
  return save;
}
