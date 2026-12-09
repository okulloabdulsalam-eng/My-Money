// Backup / restore helpers: local JSON file and optional manual Firebase.
import*as DB from'./db.js';
const DATA=DB.STORES.filter(s=>s!=='files');
const toB64=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)});
/** Attachments are Blobs, so they travel as base64 text in o.files = [{id,name,data}]. */
export async function exportAll(withFiles=true){const o={app:'mymoney',version:2,date:new Date().toISOString()};for(const s of DATA)o[s]=await DB.all(s);
 o.files=withFiles?await Promise.all((await DB.all('files')).map(async f=>({id:f.id,name:f.name,data:await toB64(f.blob)}))):[];return o}
export function download(o){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(o)],{type:'application/json'}));
 a.download=`mymoney-backup-${o.date.slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1e3)}
export async function readFile(f){const o=JSON.parse(await f.text());if(o.app!=='mymoney')throw Error('This file is not a My Money backup.');return o}
export const summary=o=>DATA.filter(s=>s!=='settings').map(s=>`${(o[s]||[]).length} ${s}`).join(', ')+`, ${(o.files||[]).length} attachments`;
export async function restore(o){for(const s of DATA){await DB.clear(s);for(const v of o[s]||[])await DB.put(s,v)}
 await DB.clear('files');for(const f of o.files||[])await DB.put('files',{id:f.id,name:f.name,blob:await(await fetch(f.data)).blob()})}
// Firebase is loaded on demand from Google's CDN, so the app itself never needs it.
const CDN='https://www.gstatic.com/firebasejs/10.12.2/';
/** Accepts strict JSON or the JS object Firebase shows (unquoted keys, 'const x =' prefix, trailing commas). */
export function parseConfig(t){const m=String(t).match(/\{[\s\S]*\}/);if(!m)throw Error('No config found');
 return JSON.parse(m[0].replace(/([{,]\s*)([A-Za-z_]\w*)\s*:/g,'$1"$2":').replace(/'/g,'"').replace(/,\s*\}/g,'}'))}
async function init(cfg){const[{initializeApp,getApps,getApp},A,F]=await Promise.all([import(CDN+'firebase-app.js'),import(CDN+'firebase-auth.js'),import(CDN+'firebase-firestore.js')]);
 const app=getApps().length?getApp():initializeApp(parseConfig(cfg)),auth=A.getAuth(app);await auth.authStateReady();return{A,F,app,auth}}
/** Sign in (or create the account). Firebase keeps you signed in on this device; the password is never stored by this app. */
export async function signIn(cfg,email,pw,create){const{A,auth}=await init(cfg);
 const c=create?await A.createUserWithEmailAndPassword(auth,email,pw):await A.signInWithEmailAndPassword(auth,email,pw);return c.user.email}
export async function signOut(cfg){const{A,auth}=await init(cfg);await A.signOut(auth)}
/** Backup lives at users/<uid>/backup/latest: the same account on any device reaches the same document. */
async function fb(cfg){const{F,auth,app}=await init(cfg);if(!auth.currentUser)throw Error('Please sign in first.');
 return{F,ref:F.doc(F.getFirestore(app),'users',auth.currentUser.uid,'backup','latest')}}
/** Main data goes in one doc; each attachment gets its own doc (Firestore limit ~1 MB each). Returns how many were too big. */
export async function upload(cfg){const{F,ref}=await fb(cfg),o=await exportAll(true),files=o.files;o.files=[];await F.setDoc(ref,{json:JSON.stringify(o)});
 const col=F.collection(ref.firestore,'users',ref.parent.parent.id,'files');let skipped=0;
 for(const f of files){if(f.data.length>900000){skipped++;continue}await F.setDoc(F.doc(col,f.id),f)}
 for(const d of(await F.getDocs(col)).docs)if(!files.some(f=>f.id===d.id&&f.data.length<=900000))await F.deleteDoc(d.ref);return skipped}
export async function download_fb(cfg){const{F,ref}=await fb(cfg),s=await F.getDoc(ref);if(!s.exists())throw Error('No backup found in Firebase yet.');const o=JSON.parse(s.data().json);
 o.files=(await F.getDocs(F.collection(ref.firestore,'users',ref.parent.parent.id,'files'))).docs.map(d=>d.data());return o}
export async function resetPassword(cfg,email){const{A,auth}=await init(cfg);await A.sendPasswordResetEmail(auth,email)}
const MSG={'auth/invalid-credential':'Wrong email or password.','auth/wrong-password':'Wrong email or password.','auth/user-not-found':'No account with that email. Use Create account.','auth/email-already-in-use':'That email already has an account. Use Sign in.','auth/weak-password':'Password must be at least 6 characters.','auth/invalid-email':'That email address looks wrong.','auth/operation-not-allowed':'Turn on Email/Password sign-in in the Firebase console (Authentication).','auth/network-request-failed':'No connection. Try again when online.','permission-denied':'Firebase refused access. Check your Firestore rules.'};
export const friendly=e=>MSG[e.code]||e.message||'Something went wrong.';
