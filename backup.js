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
async function init(cfg){const[{initializeApp,getApps,getApp},A,F]=await Promise.all([import(CDN+'firebase-app.js'),import(CDN+'firebase-auth.js'),import(CDN+'firebase-firestore.js')]);
 const app=getApps().length?getApp():initializeApp(parseConfig(cfg)),auth=A.getAuth(app);await auth.authStateReady();return{A,F,app,auth}}
/** Sign in (or create the account). Firebase keeps you signed in on this device; the password is never stored by this app. */
export async function signIn(cfg,email,pw,create){const{A,auth}=await init(cfg);
 const c=create?await A.createUserWithEmailAndPassword(auth,email,pw):await A.signInWithEmailAndPassword(auth,email,pw);return c.user.email}
export async function signOut(cfg){const{A,auth}=await init(cfg);await A.signOut(auth)}
/** Backup lives at users/<uid>/backup/latest: the same account on any device reaches the same document. */
async function fb(cfg){const{F,auth,app}=await init(cfg);if(!auth.currentUser)throw Error('Please sign in first.');
 return{F,ref:F.doc(F.getFirestore(app),'users',auth.currentUser.uid,'backup','latest')}}
export async function upload(cfg){const{F,ref}=await fb(cfg);await F.setDoc(ref,{json:JSON.stringify(await exportAll())})}
export async function download_fb(cfg){const{F,ref}=await fb(cfg),s=await F.getDoc(ref);if(!s.exists())throw Error('No backup found in Firebase yet.');return JSON.parse(s.data().json)}
const MSG={'auth/invalid-credential':'Wrong email or password.','auth/wrong-password':'Wrong email or password.','auth/user-not-found':'No account with that email. Use Create account.','auth/email-already-in-use':'That email already has an account. Use Sign in.','auth/weak-password':'Password must be at least 6 characters.','auth/invalid-email':'That email address looks wrong.','auth/operation-not-allowed':'Turn on Email/Password sign-in in the Firebase console (Authentication).','auth/network-request-failed':'No connection. Try again when online.','permission-denied':'Firebase refused access. Check your Firestore rules.'};
export const friendly=e=>MSG[e.code]||e.message||'Something went wrong.';
