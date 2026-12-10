const STORAGE_KEY = "campusfind_reports_v1";
const demoItems = [
 {id:"demo1",type:"lost",name:"Black wireless earbuds",category:"Electronics",location:"Computer Science Block",date:"2026-12-08",description:"Small black earbuds in a charging case. May have been left near the lab.",person:"Aarav",contact:"aarav@example.com",emoji:"🎧"},
 {id:"demo2",type:"found",name:"Blue water bottle",category:"Other",location:"Central Library",date:"2026-12-07",description:"Reusable blue bottle found on a study table on the ground floor.",person:"Meera",contact:"meera@example.com",emoji:"🧴"},
 {id:"demo3",type:"lost",name:"Student ID card",category:"Cards & ID",location:"Main Canteen",date:"2026-12-06",description:"Student ID card. Please contact me if you picked it up.",person:"Rohan",contact:"rohan@example.com",emoji:"🪪"},
 {id:"demo4",type:"found",name:"Engineering mathematics notebook",category:"Books & Notes",location:"Block B, Room 204",date:"2026-12-05",description:"A ruled notebook with handwritten maths notes. Found after class.",person:"Diya",contact:"diya@example.com",emoji:"📓"},
 {id:"demo5",type:"lost",name:"Silver keychain with 2 keys",category:"Accessories",location:"Sports Ground",date:"2026-12-04",description:"A small silver keyring with two keys attached.",person:"Kabir",contact:"kabir@example.com",emoji:"🔑"},
 {id:"demo6",type:"found",name:"Grey hoodie",category:"Clothing",location:"Auditorium",date:"2026-12-03",description:"Grey hoodie found on the last row after an event.",person:"Ananya",contact:"ananya@example.com",emoji:"🧥"}
];
let reports = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") || demoItems;
let activeFilter = "all";
let selectedType = "lost";
const $ = id => document.getElementById(id);
const emojiFor = category => ({Electronics:"🎧",Accessories:"🔑","Books & Notes":"📚","Cards & ID":"🪪",Clothing:"🧥",Other:"📦"}[category] || "📦");
const niceDate = value => { if(!value) return ""; const d=new Date(value+"T00:00:00"); return d.toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"}); };
function save(){ localStorage.setItem(STORAGE_KEY,JSON.stringify(reports)); }
function render(){
 const query=$("searchInput").value.trim().toLowerCase(), category=$("categoryFilter").value;
 const filtered=reports.filter(item=>(activeFilter==="all"||item.type===activeFilter)&&(category==="all"||item.category===category)&&[item.name,item.location,item.description,item.category].join(" ").toLowerCase().includes(query));
 $("itemsGrid").innerHTML=filtered.map(item=>`
  <article class="item-card">
   <div class="item-top"><span class="status ${item.type}">${item.type==="lost"?"LOST ITEM":"FOUND ITEM"}</span><span class="item-emoji">${item.emoji||emojiFor(item.category)}</span></div>
   <h3>${escapeHTML(item.name)}</h3><p class="item-desc">${escapeHTML(item.description||"No additional description provided.")}</p>
   <div class="item-meta"><span>📍 ${escapeHTML(item.location)}</span><span>◷ ${niceDate(item.date)}</span><span>▦ ${escapeHTML(item.category)}</span></div>
   <a class="item-contact" href="mailto:${encodeURIComponent(item.contact)}?subject=${encodeURIComponent("CampusFind: "+item.name)}">Contact ${escapeHTML(item.person)}
   <button class="return-btn" data-remove-id="${item.id}">
    ✓ Mark as Returned
</button> →</a>
  </article>`).join("");
 $("emptyState").classList.toggle("hidden",filtered.length!==0);
 $("totalCount").textContent=reports.length;$("lostCount").textContent=reports.filter(x=>x.type==="lost").length;$("foundCount").textContent=reports.filter(x=>x.type==="found").length;
}
function escapeHTML(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function openForm(type="lost"){
 setType(type);$("formModal").classList.remove("hidden");document.body.style.overflow="hidden";
}
function closeForm(){$("formModal").classList.add("hidden");document.body.style.overflow="";}
function setType(type){selectedType=type;$("reportType").value=type;$("modalTitle").textContent=type==="lost"?"Report a lost item":"Report a found item";document.querySelectorAll(".type-option").forEach(b=>b.classList.toggle("active",b.dataset.type===type));}
function toast(message){$("toast").textContent=message;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2800);}
document.querySelectorAll("[data-open-form]").forEach(b=>b.addEventListener("click",()=>openForm(b.dataset.openForm)));
document.querySelectorAll(".type-option").forEach(b=>b.addEventListener("click",()=>setType(b.dataset.type)));
$("closeModal").addEventListener("click",closeForm);
$("formModal").addEventListener("click",e=>{if(e.target===$("formModal"))closeForm();});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeForm();});
$("reportForm").addEventListener("submit",e=>{
 e.preventDefault();
 const item={id:"item"+Date.now(),type:selectedType,name:$("itemName").value.trim(),category:$("itemCategory").value,location:$("itemLocation").value.trim(),date:$("itemDate").value,description:$("itemDescription").value.trim(),person:$("reporterName").value.trim(),contact:$("reporterContact").value.trim(),emoji:emojiFor($("itemCategory").value)};
 reports.unshift(item);save();render();e.target.reset();closeForm();$("browse").scrollIntoView({behavior:"smooth"});toast("Your report has been added to the campus board!");
});
$("searchInput").addEventListener("input",render);$("categoryFilter").addEventListener("change",render);
document.querySelectorAll(".filter-tab").forEach(b=>b.addEventListener("click",()=>{activeFilter=b.dataset.filter;document.querySelectorAll(".filter-tab").forEach(x=>x.classList.toggle("selected",x===b));render();}));
$("showAllBtn").addEventListener("click",()=>{$("searchInput").value="";$("categoryFilter").value="all";activeFilter="all";document.querySelectorAll(".filter-tab").forEach(x=>x.classList.toggle("selected",x.dataset.filter==="all"));render();});
$("menuToggle").addEventListener("click",()=>$("mainNav").classList.toggle("open"));
document.querySelectorAll("#mainNav a").forEach(a=>a.addEventListener("click",()=>$("mainNav").classList.remove("open")));
$("itemDate").value=new Date().toISOString().slice(0,10);
render();
$("itemsGrid").addEventListener("click", function(e) {
    const button = e.target.closest("[data-remove-id]");

    if (!button) return;

    const id = button.dataset.removeId;

    if (confirm("Has this item been returned to its owner?")) {
        reports = reports.filter(item => item.id !== id);

        save();
        render();

        toast("Item successfully removed!");
    }
});