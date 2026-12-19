(() => {
 const cfg=window.ACK_CONFIG||{}, ready=cfg.SUPABASE_URL?.startsWith("https://")&&cfg.SUPABASE_ANON_KEY&&!cfg.SUPABASE_ANON_KEY.includes("YOUR_");
 const db=ready?window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY):null;
 const $=id=>document.getElementById(id); $("year").textContent=new Date().getFullYear();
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
   const el=document.createElement("article");el.className="project";el.innerHTML=`${media}<div class="project-body"><h3>${esc(p.title)}</h3><p>${esc(p.location||"")}</p><p>${esc(p.description||"")}</p></div>`;target.appendChild(el);
  });
  document.querySelectorAll(".project img").forEach(img=>img.onclick=()=>{ $("lightImage").src=img.dataset.full;$("downloadLink").href=img.dataset.full;$("lightbox").classList.remove("hidden");});
 }
 $("lightClose").onclick=()=>$("lightbox").classList.add("hidden"); $("lightbox").onclick=e=>{if(e.target.id==="lightbox")$("lightbox").classList.add("hidden")};
 $("loginForm").onsubmit=async e=>{e.preventDefault();if(!db)return say("ആദ്യം config.js-ൽ Supabase ക്രമീകരിക്കുക.");
  const {error}=await db.auth.signInWithPassword({email:$("email").value,password:$("password").value});
  if(error)return say(error.message);const {data}=await db.from("admin_users").select("user_id").eq("user_id",(await db.auth.getUser()).data.user.id).maybeSingle();
  if(!data){await db.auth.signOut();return say("ഈ അക്കൗണ്ടിന് അഡ്മിൻ അനുമതിയില്ല.");}
  $("loginForm").classList.add("hidden");$("adminPanel").classList.remove("hidden");say("അഡ്മിനായി ലോഗിൻ ചെയ്തു.");
 };
 // Supabase password recovery: open the new-password form when the recovery link returns here.
 const openPasswordReset=()=>{
  $("adminModal").classList.remove("hidden");
  $("loginForm").classList.add("hidden");
  $("forgotPassword").classList.add("hidden");
  $("adminPanel").classList.add("hidden");
  $("resetPasswordForm").classList.remove("hidden");
  say("പുതിയ പാസ്‌വേഡ് നൽകുക.");
 };
 if(db){
  // Supabase redirects recovery links back to this page with recovery tokens.
  // The auth event is the primary signal; the URL check also opens the form
  // immediately when the recovery hash is present.
  db.auth.onAuthStateChange((event)=>{
   if(event==="PASSWORD_RECOVERY") openPasswordReset();
  });
  const recoveryParams=new URLSearchParams(window.location.hash.replace(/^#/ , ""));
  if(recoveryParams.get("type")==="recovery") openPasswordReset();
 }
 $("forgotPassword").onclick=async()=>{
  if(!db)return say("Supabase ബന്ധിപ്പിച്ചിട്ടില്ല.");
  const email=$("email").value.trim();
  if(!email)return say("ആദ്യം ഇമെയിൽ വിലാസം നൽകുക.");
  const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+window.location.pathname});
  if(error)return say("റീസെറ്റ് ഇമെയിൽ അയക്കാനായില്ല: "+error.message);
  say("പാസ്‌വേഡ് മാറ്റാനുള്ള ലിങ്ക് ഇമെയിലിലേക്ക് അയച്ചു.");
 };
 $("resetPasswordForm").onsubmit=async e=>{
  e.preventDefault();
  const password=$("newPassword").value, confirm=$("confirmPassword").value;
  if(password.length<8)return say("കുറഞ്ഞത് 8 അക്ഷരമുള്ള പാസ്‌വേഡ് നൽകുക.");
  if(password!==confirm)return say("രണ്ട് പാസ്‌വേഡുകളും ഒരുപോലെ ആയിരിക്കണം.");
  const {error}=await db.auth.updateUser({password});
  if(error)return say("പാസ്‌വേഡ് മാറ്റാനായില്ല: "+error.message);
  await db.auth.signOut();
  $("resetPasswordForm").classList.add("hidden");
  $("loginForm").classList.remove("hidden");
  $("forgotPassword").classList.remove("hidden");
  $("newPassword").value="";$("confirmPassword").value="";
  say("പാസ്‌വേഡ് വിജയകരമായി മാറ്റി. പുതിയ പാസ്‌വേഡ് ഉപയോഗിച്ച് ലോഗിൻ ചെയ്യാം.");
  history.replaceState(null,"",window.location.pathname+window.location.search);
 };
 $("logout").onclick=async()=>{await db?.auth.signOut();$("loginForm").classList.remove("hidden");$("forgotPassword").classList.remove("hidden");$("resetPasswordForm").classList.add("hidden");$("adminPanel").classList.add("hidden");say("ലോഗ് ഔട്ട് ചെയ്തു.");};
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