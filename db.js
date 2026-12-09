// Tiny IndexedDB wrapper: one object store per kind of record, keyed by "id".
export const STORES=['debts','investments','accounts','txns','budgets','goals','settings','files'];
let _db;
const open=()=>_db||(_db=new Promise((res,rej)=>{const r=indexedDB.open('mymoney',1);
 r.onupgradeneeded=()=>STORES.forEach(s=>r.result.createObjectStore(s,{keyPath:'id'}));
 r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
const run=async(s,mode,fn)=>{const db=await open();return new Promise((res,rej)=>{const t=db.transaction(s,mode),q=fn(t.objectStore(s));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error)})};
export const all=s=>run(s,'readonly',o=>o.getAll());
export const get=(s,id)=>run(s,'readonly',o=>o.get(id));
export const put=(s,v)=>run(s,'readwrite',o=>o.put(v));
export const del=(s,id)=>run(s,'readwrite',o=>o.delete(id));
export const clear=s=>run(s,'readwrite',o=>o.clear());
