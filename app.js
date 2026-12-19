(() => {
 const cfg=window.ACK_CONFIG||{}, ready=cfg.SUPABASE_URL?.startsWith("https://")&&cfg.SUPABASE_ANON_KEY&&!cfg.SUPABASE_ANON_KEY.includes("YOUR_");
 const db=ready?window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY):null;
 const $=id=>document.getElementById(id); let isAdmin=false; $("year").textContent=new Date().getFullYear();
 const modal=$("adminModal"), status=$("status"); $("adminOpen").onclick=()=>modal.classList.remove("hidden"); $("closeAdmin").onclick=()=>modal.classList.add("hidden");
 const say=t=>status.textContent=t;
 const esc=s=>String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 async function load(){
  if(!db){$("projectGrid").innerHTML='<p class="muted">വെബ്സൈറ്റ് ഡാറ്റാബേസ് ബന്ധിപ്പിച്ചിട്ടില്ല. README-യിലെ ഘട്ടങ്ങൾ പൂർത്തിയാക്കുക.</p>';return}
  const {data,error}=await db.from("projects").select("*").order("created_at",{ascending:false});
  if(error){$("projectGrid").textContent="പ്രോജക്ടുകൾ ലഭ്യമാക്കാനായില്ല: "+error.message;return}
  $("projectGrid").innerHTML="";$("planGrid").innerHTML="";
  (data||[]).forEach(p=>{
   const target=p.category==="plan"?$("planGrid"):$("projectGrid");
   const media=(p.media_urls||[]).map(url=>url.toLowerCase().includes(".pdf")?`<p><a href="${esc(url)}" target="_blank" rel="noopener">PDF പ്ലാൻ തുറക്കുക / ഡൗൺലോഡ് ചെയ്യുക</a></p>`:`<img src="${esc(url)}" alt="${esc(p.title)}" loading="lazy" data-full="${esc(url)}">`).join("");
   const el=document.createElement("article");el.className="project";el.innerHTML=`${media}<div class="project-body"><h3>${esc(p.title)}</h3><p>${esc(p.location||"")}</p><p>${esc(p.description||"")}</p>${isAdmin?`<button class="secondary delete-project" data-project-id="${esc(p.id)}">പ്രോജക്ട് നീക്കം ചെയ്യുക</button>`:""}</div>`;target.appendChild(el);
  });
  document.querySelectorAll(".project img").forEach(img=>img.onclick=()=>{ $("lightImage").src=img.dataset.full;$("downloadLink").href=img.dataset.full;$("lightbox").classList.remove("hidden");});
  document.querySelectorAll(".delete-project").forEach(btn=>btn.onclick=()=>deleteProject(btn.dataset.projectId));
 }
 $("lightClose").onclick=()=>$("lightbox").classList.add("hidden"); $("lightbox").onclick=e=>{if(e.target.id==="lightbox")$("lightbox").classList.add("hidden")};
 $("loginForm").onsubmit=async e=>{e.preventDefault();if(!db)return say("ആദ്യം config.js-ൽ Supabase ക്രമീകരിക്കുക.");
  const {error}=await db.auth.signInWithPassword({email:$("email").value,password:$("password").value});
  if(error)return say(error.message);const {data}=await db.from("admin_users").select("user_id").eq("user_id",(await db.auth.getUser()).data.user.id).maybeSingle();
  if(!data){await db.auth.signOut();return say("ഈ അക്കൗണ്ടിന് അഡ്മിൻ അനുമതിയില്ല.");}
  isAdmin=true;$("loginForm").classList.add("hidden");$("adminPanel").classList.remove("hidden");say("അഡ്മിനായി ലോഗിൻ ചെയ്തു.");await load();
 };
 $("logout").onclick=async()=>{await db?.auth.signOut();isAdmin=false;$("loginForm").classList.remove("hidden");$("adminPanel").classList.add("hidden");say("ലോഗ് ഔട്ട് ചെയ്തു.");await load();};

 async function deleteProject(projectId){
  if(!isAdmin||!db)return;
  if(!confirm("ഈ പ്രോജക്ടും അതിലെ ഫയലുകളും നീക്കം ചെയ്യണോ?"))return;
  const {data:project,error:readError}=await db.from("projects").select("id,media_urls").eq("id",projectId).maybeSingle();
  if(readError||!project)return say("പ്രോജക്ട് കണ്ടെത്താനായില്ല: "+(readError?.message||""));
  const prefix="/storage/v1/object/public/project-files/";
  const paths=(project.media_urls||[]).map(url=>{try{const u=new URL(url);const i=u.pathname.indexOf(prefix);return i>=0?decodeURIComponent(u.pathname.slice(i+prefix.length)):null;}catch{return null;}}).filter(Boolean);
  if(paths.length){const {error:storageError}=await db.storage.from("project-files").remove(paths);if(storageError)return say("ഫയലുകൾ നീക്കം ചെയ്യാനായില്ല: "+storageError.message);}
  const {error}=await db.from("projects").delete().eq("id",projectId);
  if(error)return say("പ്രോജക്ട് നീക്കം ചെയ്യാനായില്ല: "+error.message);
  say("പ്രോജക്ടും ബന്ധപ്പെട്ട ഫയലുകളും നീക്കം ചെയ്തു.");await load();
 }
 $("projectForm").onsubmit=async e=>{e.preventDefault();if(!db)return;
  const user=(await db.auth.getUser()).data.user;if(!user)return say("ആദ്യം ലോഗിൻ ചെയ്യുക.");
  const files=[...$("media").files],urls=[];
  try{for(const f of files){const safe=f.name.replace(/[^a-zA-Z0-9._-]/g,"_"),path=`${user.id}/${Date.now()}-${crypto.randomUUID()}-${safe}`;
   const {error}=await db.storage.from("project-files").upload(path,f,{upsert:false});if(error)throw error;
   const {data}=db.storage.from("project-files").getPublicUrl(path);urls.push(data.publicUrl);}
   const {error}=await db.from("projects").insert({title:$("title").value,location:$("location").value,description:$("description").value,category:$("category").value,media_urls:urls,created_by:user.id});
   if(error)throw error;$("projectForm").reset();say("പ്രോജക്ട് വിജയകരമായി ചേർത്തു.");await load();
  }catch(err){say("ചേർക്കാനായില്ല: "+err.message)}
 };
 load();
})();