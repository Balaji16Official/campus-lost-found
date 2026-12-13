import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged, updateProfile } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, addDoc, doc, setDoc, getDoc, updateDoc, deleteDoc, onSnapshot, query, where, orderBy, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const $=id=>document.getElementById(id);
const configReady=firebaseConfig.apiKey!=="PASTE_YOUR_API_KEY_HERE" && firebaseConfig.projectId!=="PASTE_YOUR_PROJECT_ID";
let auth,db,currentUser=null,currentProfile=null,reports=[],activeFilter="all",reportType="lost",authMode="login",stopReports=null;
const emojiFor=c=>({Electronics:"🎧",Accessories:"🔑","Books & Notes":"📚","Cards & ID":"🪪",Clothing:"🧥",Other:"📦"}[c]||"📦");
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const dateText=v=>{if(!v)return "Date not specified";const d=typeof v==="string"?new Date(v+"T00:00:00"):v.toDate();return d.toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"});};
function toast(t){$("toast").textContent=t;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2800);}
function show(id){$(id).classList.remove("hidden");document.body.style.overflow="hidden";}
function close(id){$(id).classList.add("hidden");document.body.style.overflow="";}
function authModeSet(m){authMode=m;$("authTitle").textContent=m==="login"?"Welcome to CampusFind":"Create your student account";$("nameLabel").classList.toggle("hidden",m==="login");$("authName").required=m==="register";$("authSubmit").textContent=m==="login"?"Log in ↗":"Create account ↗";document.querySelectorAll("[data-auth-mode]").forEach(b=>b.classList.toggle("active",b.dataset.authMode===m));}
function reportTypeSet(t){reportType=t;$("reportTitle").textContent=t==="lost"?"Report a lost item":"Report a found item";document.querySelectorAll("[data-report-type]").forEach(b=>b.classList.toggle("active",b.dataset.reportType===t));}
function openAuth(m="login"){authModeSet(m);show("authModal");}
function openReport(t="lost"){if(!currentUser){openAuth();toast("Please sign in before submitting a report.");return;}reportTypeSet(t);$("itemDate").value=new Date().toISOString().slice(0,10);show("reportModal");}
function render(){
 const active=reports.filter(r=>r.status==="active"),q=$("searchInput").value.trim().toLowerCase(),cat=$("categoryFilter").value;
 const list=active.filter(r=>(activeFilter==="all"||r.type===activeFilter)&&(cat==="all"||r.category===cat)&&[r.name,r.location,r.description,r.category].join(" ").toLowerCase().includes(q));
 $("totalCount").textContent=active.length;$("lostCount").textContent=active.filter(r=>r.type==="lost").length;$("foundCount").textContent=active.filter(r=>r.type==="found").length;
 $("itemsGrid").innerHTML=list.map(r=>{
  const owner=currentUser&&r.ownerUid===currentUser.uid,admin=currentProfile?.role==="admin";
  const mail=/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(r.contact||"");
  const contact=mail?`<a class="item-contact" href="mailto:${encodeURIComponent(r.contact)}?subject=${encodeURIComponent("CampusFind: "+r.name)}">Contact reporter →</a>`:`<div class="item-contact">Contact: ${esc(r.contact)}</div>`;
  return `<article class="item-card"><div class="item-top"><span class="status ${r.type}">${r.type==="lost"?"LOST ITEM":"FOUND ITEM"}</span><span class="item-emoji">${emojiFor(r.category)}</span></div><h3>${esc(r.name)}</h3><p class="item-desc">${esc(r.description||"No additional description provided.")}</p><div class="item-meta"><span>📍 ${esc(r.location)}</span><span>◷ ${dateText(r.itemDate)}</span><span>▦ ${esc(r.category)}</span></div>${contact}<div class="card-actions">${owner?`<button class="small-action" data-return="${r.id}">✓ Mark as returned</button>`:""}${admin?`<button class="small-action danger" data-delete="${r.id}">Remove listing</button>`:""}</div></article>`;
 }).join("");
 $("emptyState").classList.toggle("hidden",!currentUser||list.length>0);
}
function reportTime(r){const v=r.createdAt;if(v?.toMillis)return v.toMillis();if(v instanceof Date)return v.getTime();return v?Date.parse(v):0;}
function listenReports(){
 if(stopReports)stopReports();
 if(!currentUser){reports=[];render();return;}
 const ref=collection(db,"reports");
 const q=currentProfile?.role==="admin"?query(ref):query(ref,where("status","==","active"));
 stopReports=onSnapshot(q,s=>{reports=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>reportTime(b)-reportTime(a));$("loadingState").classList.add("hidden");render();},e=>{console.error("Unable to load reports:",e);$("loadingState").classList.add("hidden");toast(e.code==="permission-denied"?"Can't read reports. Check the published Firestore rules and sign-in status.":`Unable to load reports${e.code?` (${e.code})`:""}. Check the browser console for details.`);});
}
function friendly(e){const m={"auth/email-already-in-use":"This email already has an account. Try logging in.","auth/invalid-email":"Enter a valid email address.","auth/weak-password":"Use a password with at least 6 characters.","auth/invalid-credential":"Email or password is incorrect.","permission-denied":"Permission denied. Check your Firestore security rules."};return m[e.code]||e.message||"Something went wrong.";}
function withTimeout(promise,ms){
 let timer;
 const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{const error=new Error("Report save timed out. Check your connection and Firestore rules. The report may still finish saving; check the listings before trying again.");error.code="report/timeout";reject(error);},ms);});
 return Promise.race([promise,timeout]).finally(()=>clearTimeout(timer));
}
$("authForm").addEventListener("submit",async e=>{
 e.preventDefault();if(!configReady){toast("Add your Firebase config in firebase-config.js first.");return;}
 const btn=$("authSubmit");btn.disabled=true;
 try{const email=$("authEmail").value.trim(),password=$("authPassword").value;
  if(authMode==="register"){const name=$("authName").value.trim(),cred=await createUserWithEmailAndPassword(auth,email,password);await updateProfile(cred.user,{displayName:name});await setDoc(doc(db,"users",cred.user.uid),{displayName:name,email,role:"student",createdAt:serverTimestamp()});toast("Account created. Welcome to CampusFind!");}
  else{const cred=await signInWithEmailAndPassword(auth,email,password);currentUser=cred.user;currentProfile={displayName:cred.user.displayName||cred.user.email?.split("@")[0]||"Student",role:"student"};$("authNav").textContent=currentProfile.displayName;$("authNav").title="Log out";$("authNav").setAttribute("aria-label",`${currentProfile.displayName}. Log out`);$("signedOutNotice").classList.add("hidden");listenReports();toast("Signed in successfully.");}
  close("authModal");$("authForm").reset();
 }catch(err){toast(friendly(err));}finally{btn.disabled=false;}
});
$("reportForm").addEventListener("submit",async e=>{
 e.preventDefault();if(!currentUser){toast("Please sign in before submitting a report.");close("reportModal");openAuth();return;}const btn=$("reportSubmit"),originalText=btn.textContent;btn.disabled=true;btn.textContent="Submitting…";
 try{const report={type:reportType,name:$("itemName").value.trim(),category:$("itemCategory").value,location:$("itemLocation").value.trim(),itemDate:$("itemDate").value,description:$("itemDescription").value.trim(),contact:$("itemContact").value.trim(),ownerUid:currentUser.uid,ownerName:currentProfile?.displayName||currentUser.displayName||"Student",status:"active",createdAt:serverTimestamp()};const saved=await withTimeout(addDoc(collection(db,"reports"),report),20000);reports=[{...report,id:saved.id,createdAt:new Date()},...reports.filter(r=>r.id!==saved.id)];render();close("reportModal");$("reportForm").reset();toast("Your report is now shared with campus users.");}
 catch(err){console.error(err);toast(err.code==="report/timeout"?err.message:friendly(err));}finally{btn.disabled=false;btn.textContent=originalText;}
});
$("itemsGrid").addEventListener("click",async e=>{
 const ret=e.target.closest("[data-return]"),del=e.target.closest("[data-delete]");
 try{
  if(ret){const r=reports.find(x=>x.id===ret.dataset.return);if(!r||r.ownerUid!==currentUser?.uid)return;if(confirm("Confirm this item has been returned to its owner?")){await updateDoc(doc(db,"reports",r.id),{status:"returned",returnedAt:serverTimestamp()});toast("Marked as returned and removed from active listings.");}}
  if(del&&currentProfile?.role==="admin"){if(confirm("Admin action: permanently remove this listing?")){await deleteDoc(doc(db,"reports",del.dataset.delete));toast("Listing removed.");}}
 }catch(err){console.error(err);toast(friendly(err));}
});
$("authNav").addEventListener("click",async()=>{if(currentUser){if(confirm("Log out of CampusFind?")){await signOut(auth);toast("Logged out.");}}else openAuth();});
$("reportLostNav").addEventListener("click",()=>openReport("lost"));$("reportLostHero").addEventListener("click",()=>openReport("lost"));$("reportFoundHero").addEventListener("click",()=>openReport("found"));$("reportFoundCta").addEventListener("click",()=>openReport("found"));$("emptyReportBtn").addEventListener("click",()=>openReport("lost"));$("signInInline").addEventListener("click",()=>openAuth());
document.querySelectorAll("[data-auth-mode]").forEach(b=>b.addEventListener("click",()=>authModeSet(b.dataset.authMode)));document.querySelectorAll("[data-report-type]").forEach(b=>b.addEventListener("click",()=>reportTypeSet(b.dataset.reportType)));document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>close(b.dataset.close)));document.querySelectorAll(".modal-backdrop").forEach(m=>m.addEventListener("click",e=>{if(e.target===m)close(m.id);}));document.addEventListener("keydown",e=>{if(e.key==="Escape")document.querySelectorAll(".modal-backdrop").forEach(m=>close(m.id));});
$("searchInput").addEventListener("input",render);$("categoryFilter").addEventListener("change",render);document.querySelectorAll(".filter-tab").forEach(b=>b.addEventListener("click",()=>{activeFilter=b.dataset.filter;document.querySelectorAll(".filter-tab").forEach(x=>x.classList.toggle("selected",x===b));render();}));
$("resetFilters").addEventListener("click",()=>{$("searchInput").value="";$("categoryFilter").value="all";activeFilter="all";document.querySelectorAll(".filter-tab").forEach(x=>x.classList.toggle("selected",x.dataset.filter==="all"));render();});$("menuToggle").addEventListener("click",()=>$("mainNav").classList.toggle("open"));
if(!configReady){$("loadingState").classList.add("hidden");$("signedOutNotice").classList.remove("hidden");$("signedOutNotice").innerHTML='Firebase is not configured yet. Follow <b>SETUP_GUIDE.txt</b> and edit firebase-config.js.';$("authNav").textContent="Setup required";}
else{const app=initializeApp(firebaseConfig);auth=getAuth(app);db=getFirestore(app);onAuthStateChanged(auth,async user=>{
 currentUser=user;
 if(!user){currentProfile=null;reports=[];$("authNav").textContent="Login";$("authNav").removeAttribute("title");$("authNav").setAttribute("aria-label","Login");$("signedOutNotice").classList.remove("hidden");$("loadingState").classList.add("hidden");if(stopReports)stopReports();render();return;}
 const username=user.displayName||user.email?.split("@")[0]||"Student";$("authNav").textContent=username;$("authNav").title="Log out";$("authNav").setAttribute("aria-label",`${username}. Log out`);$("signedOutNotice").classList.add("hidden");
 try{const snap=await getDoc(doc(db,"users",user.uid));currentProfile=snap.exists()?snap.data():{displayName:username,role:"student"};const profileName=currentProfile.displayName||username;$("authNav").textContent=profileName;$("authNav").setAttribute("aria-label",`${profileName}. Log out`);listenReports();}
 catch(err){console.error(err);toast("Could not load your student profile.");}
});}
