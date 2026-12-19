(() => {
 const cfg=window.ACK_CONFIG||{}, ready=cfg.SUPABASE_URL?.startsWith("https://")&&cfg.SUPABASE_ANON_KEY&&!cfg.SUPABASE_ANON_KEY.includes("YOUR_");
 const db=ready?window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY):null;
 const $=id=>document.getElementById(id);
 let isAdmin=false;
 let editingProject=null;

 $("year").textContent=new Date().getFullYear();
 const modal=$("adminModal"), status=$("status");
 $("adminOpen").onclick=()=>modal.classList.remove("hidden");
 $("closeAdmin").onclick=()=>modal.classList.add("hidden");
 const say=t=>status.textContent=t;
 const esc=s=>String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

 const projectForm=$("projectForm");
 const submitButton=projectForm?.querySelector('button[type="submit"],button:not([type])');
 const originalSubmitText=submitButton?.textContent||"പ്രോജക്ട് ചേർക്കുക";

 // Edit mode cancel button; added automatically without changing index.html.
 const cancelEditButton=document.createElement("button");
 cancelEditButton.type="button";
 cancelEditButton.className="secondary full";
 cancelEditButton.textContent="എഡിറ്റ് റദ്ദാക്കുക";
 cancelEditButton.hidden=true;
 cancelEditButton.onclick=()=>{
  editingProject=null;
  projectForm.reset();
  if(submitButton)submitButton.textContent=originalSubmitText;
  cancelEditButton.hidden=true;
  say("എഡിറ്റ് റദ്ദാക്കി.");
 };
 if(projectForm)projectForm.appendChild(cancelEditButton);

 function startEditProject(project){
  if(!isAdmin)return;
  editingProject=project;
  $("title").value=project.title||"";
  $("location").value=project.location||"";
  $("description").value=project.description||"";
  $("category").value=project.category||"project";
  $("media").value="";
  if(submitButton)submitButton.textContent="മാറ്റങ്ങൾ സേവ് ചെയ്യുക";
  cancelEditButton.hidden=false;
  say("പ്രോജക്ട് തിരുത്തുക. പുതിയ ഫോട്ടോ/PDF ചേർക്കണമെങ്കിൽ തിരഞ്ഞെടുക്കാം; പഴയ ഫയലുകൾ നിലനിർത്തും.");
  projectForm.scrollIntoView({behavior:"smooth",block:"center"});
 }

 async function load(){
  if(!db){
   $("projectGrid").innerHTML='<p class="muted">വെബ്സൈറ്റ് ഡാറ്റാബേസ് ബന്ധിപ്പിച്ചിട്ടില്ല. README-യിലെ ഘട്ടങ്ങൾ പൂർത്തിയാക്കുക.</p>';
   return;
  }
  const {data,error}=await db.from("projects").select("*").order("created_at",{ascending:false});
  if(error){
   $("projectGrid").textContent="പ്രോജക്ടുകൾ ലഭ്യമാക്കാനായില്ല: "+error.message;
   return;
  }
  $("projectGrid").innerHTML="";
  $("planGrid").innerHTML="";
  (data||[]).forEach(p=>{
   const target=p.category==="plan"?$("planGrid"):$("projectGrid");
   const media=(p.media_urls||[]).map(url=>url.toLowerCase().includes(".pdf")
    ?`<p><a href="${esc(url)}" target="_blank" rel="noopener">PDF പ്ലാൻ തുറക്കുക / ഡൗൺലോഡ് ചെയ്യുക</a></p>`
    :`<img src="${esc(url)}" alt="${esc(p.title)}" loading="lazy" data-full="${esc(url)}">`).join("");
   const editButton=isAdmin
    ?`<button type="button" class="secondary edit-project" data-project-id="${esc(p.id)}">എഡിറ്റ് ചെയ്യുക</button>`
    :"";
   const deleteButton=isAdmin
    ?`<button type="button" class="secondary delete-project" data-project-id="${esc(p.id)}">പ്രോജക്ട് നീക്കം ചെയ്യുക</button>`
    :"";
   const el=document.createElement("article");
   el.className="project";
   el.innerHTML=`${media}<div class="project-body"><h3>${esc(p.title)}</h3><p>${esc(p.location||"")}</p><p>${esc(p.description||"")}</p>${editButton}${deleteButton}</div>`;
   target.appendChild(el);
  });
  document.querySelectorAll(".project img").forEach(img=>img.onclick=()=>{
   $("lightImage").src=img.dataset.full;
   $("downloadLink").href=img.dataset.full;
   $("lightbox").classList.remove("hidden");
  });
  document.querySelectorAll(".edit-project").forEach(btn=>{
   btn.onclick=()=>{
    const project=(data||[]).find(p=>String(p.id)===btn.dataset.projectId);
    if(project)startEditProject(project);
   };
  });
  document.querySelectorAll(".delete-project").forEach(btn=>{
   btn.onclick=()=>deleteProject(btn.dataset.projectId);
  });
 }

 async function deleteProject(projectId){
  if(!isAdmin||!db)return;
  if(!confirm("ഈ പ്രോജക്ടും അതിലെ ഫയലുകളും നീക്കം ചെയ്യണോ?"))return;

  const {data:project,error:readError}=await db.from("projects")
   .select("id,media_urls").eq("id",projectId).maybeSingle();
  if(readError||!project){
   say("പ്രോജക്ട് കണ്ടെത്താനായില്ല: "+(readError?.message||""));
   return;
  }

  const prefix="/storage/v1/object/public/project-files/";
  const paths=(project.media_urls||[]).map(url=>{
   try{
    const u=new URL(url);
    const i=u.pathname.indexOf(prefix);
    return i>=0?decodeURIComponent(u.pathname.slice(i+prefix.length)):null;
   }catch{return null;}
  }).filter(Boolean);

  if(paths.length){
   const {error:storageError}=await db.storage.from("project-files").remove(paths);
   if(storageError){
    say("ഫയലുകൾ നീക്കം ചെയ്യാനായില്ല: "+storageError.message);
    return;
   }
  }

  const {error}=await db.from("projects").delete().eq("id",projectId);
  if(error){
   say("പ്രോജക്ട് നീക്കം ചെയ്യാനായില്ല: "+error.message);
   return;
  }
  say("പ്രോജക്ടും ബന്ധപ്പെട്ട ഫയലുകളും നീക്കം ചെയ്തു.");
  await load();
 }

 $("lightClose").onclick=()=>$("lightbox").classList.add("hidden");
 $("lightbox").onclick=e=>{
  if(e.target.id==="lightbox")$("lightbox").classList.add("hidden");
 };

 $("loginForm").onsubmit=async e=>{
  e.preventDefault();
  if(!db)return say("ആദ്യം config.js-ൽ Supabase ക്രമീകരിക്കുക.");
  const {error}=await db.auth.signInWithPassword({
   email:$("email").value,
   password:$("password").value
  });
  if(error)return say(error.message);

  const {data}=await db.from("admin_users").select("user_id")
   .eq("user_id",(await db.auth.getUser()).data.user.id).maybeSingle();
  if(!data){
   await db.auth.signOut();
   return say("ഈ അക്കൗണ്ടിന് അഡ്മിൻ അനുമതിയില്ല.");
  }

  isAdmin=true;
  $("loginForm").classList.add("hidden");
  $("forgotPassword").classList.add("hidden");
  $("adminPanel").classList.remove("hidden");
  say("അഡ്മിനായി ലോഗിൻ ചെയ്തു.");
  await load();
 };

 const openPasswordReset=()=>{
  $("adminModal").classList.remove("hidden");
  $("loginForm").classList.add("hidden");
  $("forgotPassword").classList.add("hidden");
  $("adminPanel").classList.add("hidden");
  $("resetPasswordForm").classList.remove("hidden");
  say("പുതിയ പാസ്‌വേഡ് നൽകുക.");
 };

 if(db){
  db.auth.onAuthStateChange(event=>{
   if(event==="PASSWORD_RECOVERY")openPasswordReset();
  });
  const recoveryParams=new URLSearchParams(window.location.hash.replace(/^#/,""));
  if(recoveryParams.get("type")==="recovery")openPasswordReset();
 }

 $("forgotPassword").onclick=async()=>{
  if(!db)return say("Supabase ബന്ധിപ്പിച്ചിട്ടില്ല.");
  const email=$("email").value.trim();
  if(!email)return say("ആദ്യം ഇമെയിൽ വിലാസം നൽകുക.");
  const {error}=await db.auth.resetPasswordForEmail(email,{
   redirectTo:window.location.origin+window.location.pathname
  });
  if(error)return say("റീസെറ്റ് ഇമെയിൽ അയക്കാനായില്ല: "+error.message);
  say("പാസ്‌വേഡ് മാറ്റാനുള്ള ലിങ്ക് ഇമെയിലിലേക്ക് അയച്ചു.");
 };

 $("resetPasswordForm").onsubmit=async e=>{
  e.preventDefault();
  const password=$("newPassword").value;
  const confirm=$("confirmPassword").value;
  if(password.length<8)return say("കുറഞ്ഞത് 8 അക്ഷരമുള്ള പാസ്‌വേഡ് നൽകുക.");
  if(password!==confirm)return say("രണ്ട് പാസ്‌വേഡുകളും ഒരുപോലെ ആയിരിക്കണം.");
  const {error}=await db.auth.updateUser({password});
  if(error)return say("പാസ്‌വേഡ് മാറ്റാനായില്ല: "+error.message);
  await db.auth.signOut();
  isAdmin=false;
  $("resetPasswordForm").classList.add("hidden");
  $("loginForm").classList.remove("hidden");
  $("forgotPassword").classList.remove("hidden");
  $("newPassword").value="";
  $("confirmPassword").value="";
  say("പാസ്‌വേഡ് വിജയകരമായി മാറ്റി. പുതിയ പാസ്‌വേഡ് ഉപയോഗിച്ച് ലോഗിൻ ചെയ്യാം.");
  history.replaceState(null,"",window.location.pathname+window.location.search);
 };

 $("logout").onclick=async()=>{
  await db?.auth.signOut();
  isAdmin=false;
  editingProject=null;
  $("loginForm").classList.remove("hidden");
  $("forgotPassword").classList.remove("hidden");
  $("resetPasswordForm").classList.add("hidden");
  $("adminPanel").classList.add("hidden");
  projectForm?.reset();
  if(submitButton)submitButton.textContent=originalSubmitText;
  cancelEditButton.hidden=true;
  say("ലോഗ് ഔട്ട് ചെയ്തു.");
  await load();
 };

 $("projectForm").onsubmit=async e=>{
  e.preventDefault();
  if(!db)return;
  const user=(await db.auth.getUser()).data.user;
  if(!user)return say("ആദ്യം ലോഗിൻ ചെയ്യുക.");
  if(!isAdmin)return say("അഡ്മിൻ അനുമതി ആവശ്യമാണ്.");

  const files=[...$("media").files];
  const urls=editingProject?[...(editingProject.media_urls||[])]:[];
  try{
   for(const f of files){
    const safe=f.name.replace(/[^a-zA-Z0-9._-]/g,"_");
    const path=`${user.id}/${Date.now()}-${crypto.randomUUID()}-${safe}`;
    const {error}=await db.storage.from("project-files").upload(path,f,{upsert:false});
    if(error)throw error;
    const {data}=db.storage.from("project-files").getPublicUrl(path);
    urls.push(data.publicUrl);
   }

   const values={
    title:$("title").value,
    location:$("location").value,
    description:$("description").value,
    category:$("category").value,
    media_urls:urls
   };

   let error;
   if(editingProject){
    ({error}=await db.from("projects").update(values).eq("id",editingProject.id));
   }else{
    ({error}=await db.from("projects").insert({...values,created_by:user.id}));
   }
   if(error)throw error;

   const wasEditing=!!editingProject;
   editingProject=null;
   $("projectForm").reset();
   if(submitButton)submitButton.textContent=originalSubmitText;
   cancelEditButton.hidden=true;
   say(wasEditing?"പ്രോജക്ട് വിജയകരമായി തിരുത്തി.":"പ്രോജക്ട് വിജയകരമായി ചേർത്തു.");
   await load();
  }catch(err){
   say("സേവ് ചെയ്യാനായില്ല: "+err.message);
  }
 };

 load();
})();