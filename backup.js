// Backup / restore helpers: local JSON file and optional manual Firebase.
import*as DB from'./db.js';
const DATA=DB.STORES.filter(s=>s!=='files'); // attachments are Blobs, so they stay on the device and are not in JSON backups
export async function exportAll(){const o={app:'mymoney',version:1,date:new Date().toISOString()};for(const s of DATA)o[s]=await DB.all(s);return o}
export function download(o){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(o)],{type:'application/json'}));
 a.download=`mymoney-backup-${o.date.slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1e3)}
export async function readFile(f){const o=JSON.parse(await f.text());if(o.app!=='mymoney')throw Error('This file is not a My Money backup.');return o}
export const summary=o=>DATA.filter(s=>s!=='settings'&&s!=='files').map(s=>`${(o[s]||[]).length} ${s}`).join(', ');
export async function restore(o){for(const s of DATA){await DB.clear(s);for(const v of o[s]||[])await DB.put(s,v)}}
// Firebase is loaded on demand from Google's CDN, so the app itself never needs it.
const CDN='https://www.gstatic.com/firebasejs/10.12.2/';
/** Accepts strict JSON or the JS object Firebase shows (unquoted keys, 'const x =' prefix, trailing commas). */
export function parseConfig(t){const m=String(t).match(/\{[\s\S]*\}/);if(!m)throw Error('No config found');
 return JSON.parse(m[0].replace(/([{,]\s*)([A-Za-z_]\w*)\s*:/g,'$1"$2":').replace(/'/g,'"').replace(/,\s*\}/g,'}'))}
async function fb(cfg){const[{initializeApp},{getAuth,signInAnonymously},F]=await Promise.all([import(CDN+'firebase-app.js'),import(CDN+'firebase-auth.js'),import(CDN+'firebase-firestore.js')]);
 const app=initializeApp(parseConfig(cfg)),auth=getAuth(app);if(!auth.currentUser)await signInAnonymously(auth);
 return{F,ref:F.doc(F.getFirestore(app),'users',auth.currentUser.uid,'backup','latest')}}
export async function upload(cfg){const{F,ref}=await fb(cfg);await F.setDoc(ref,{json:JSON.stringify(await exportAll())})}
export async function download_fb(cfg){const{F,ref}=await fb(cfg),s=await F.getDoc(ref);if(!s.exists())throw Error('No backup found in Firebase yet.');return JSON.parse(s.data().json)}
