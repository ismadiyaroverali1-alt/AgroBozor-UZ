let token = localStorage.getItem("agro_token") || "";
let currentUser = JSON.parse(localStorage.getItem("agro_user") || "null");
const $ = s => document.querySelector(s);
const money = n => new Intl.NumberFormat("uz-UZ").format(Math.round(Number(n)||0)) + " so'm";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(t){const el=$("#toast");el.textContent=t;el.classList.remove("hidden");setTimeout(()=>el.classList.add("hidden"),2800)}
async function api(url, options={}) {
  const headers={"Content-Type":"application/json",...(options.headers||{})};
  if(token) headers.Authorization="Bearer "+token;
  const r=await fetch(url,{...options,headers});
  const data=await r.json().catch(()=>({}));
  if(!r.ok) throw new Error(data.error||"So'rov bajarilmadi");
  return data;
}
function showPage(name){
  document.querySelectorAll("main section[id^=page-]").forEach(x=>x.classList.add("hidden"));
  $("#page-"+name).classList.remove("hidden");
  document.querySelectorAll(".nav button").forEach(b=>b.classList.toggle("active",b.dataset.page===name));
  const labels={home:"Bosh sahifa",market:"Mahsulotlar",orders:"Buyurtmalar",logistics:"Logistika",bids:"Narx takliflari",groups:"Guruh xaridi",ai:"AgroAI markazi",export:"AgroExport",warehouses:"Omborlar",chat:"Hamjamiyat"};
  $("#crumb").textContent=labels[name]||"AgroBozor";
  if(name==="market")loadListings(); if(name==="orders")loadOrders(); if(name==="home")loadCommunitySummary(); if(name==="bids")loadBids(); if(name==="groups")loadGroups(); if(name==="export")loadBuyers(); if(name==="warehouses")loadWarehouses(); if(name==="chat")loadChat(); if(name==="profile")loadProfilePage();

}
document.querySelectorAll(".nav button").forEach(b=>b.addEventListener("click",()=>showPage(b.dataset.page)));

function updateUser(){
  const uBox = $(".user");
  if(currentUser){
    const roleName = currentUser.role === "buyer" ? "Ulgurji Xaridor" : "Tasdiqlangan Fermer";
    const avHtml = currentUser.avatar ? `<img src="${currentUser.avatar}" alt="Avatar">` : esc(currentUser.name[0].toUpperCase());
    uBox.innerHTML = `
      <div class="user-wrap">
        <div class="user-trigger" onclick="toggleUserMenu(event)">
          <div class="avatar" id="avatar">${avHtml}</div>
          <span style="font-size:13px"><b>${esc(currentUser.name)}</b></span>
          <span class="pill">${roleName}</span>
          <svg viewBox="0 0 24 24" style="width:14px;height:14px;color:#94a3b8"><polyline points="6 9 12 15 18 9"/></svg>
        </div>
        <div id="userDropdown" class="dropdown hidden" style="width:275px">
                 <div class="drop-head" onclick="toggleAccAccordion(event)" style="display:flex;align-items:center;gap:10px;padding:12px;cursor:pointer;user-select:none;">
            <div class="avatar" style="width:38px;height:38px;font-size:14px;flex-shrink:0">${avHtml}</div>
            <div style="min-width:0;flex:1">
              <b style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(currentUser.name)}</b>
              <small style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(currentUser.company || currentUser.email)}</small>
              <span style="display:inline-block;margin-top:4px;font-size:10px;color:#34d399;background:rgba(16,185,129,0.12);padding:2px 6px;border-radius:4px;font-weight:700">${roleName}</span>
            </div>
            <svg id="accArrowIcon" viewBox="0 0 24 24" style="width:18px;height:18px;color:#94a3b8;flex-shrink:0;transition:transform 0.25s ease;"><polyline points="6 9 12 15 18 9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </div>
          <div id="accAccordionBody" style="display:none;background:rgba(15,23,42,0.55);border-top:1px solid #1e293b;border-bottom:1px solid #1e293b;padding:6px;">
            ${renderSavedAccounts()}
            <button onclick="closeUserMenu();openAuthModal()" style="color:#10b981;font-weight:600;margin-top:2px;">➕ Yangi akkaunt qo'shish</button>
          </div>


          <div style="padding:4px 12px 2px;font-size:9.5px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:1px">Boshqaruv</div>
                 <button onclick="closeUserMenu();showPage('profile')"><svg viewBox="0 0 24 24"><rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/></svg> Shaxsiy kabinet</button>
          <button onclick="closeUserMenu();openListingModal()"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg> Yangi mahsulot joylash</button>
          <button onclick="closeUserMenu();openMyListingsModal()"><svg viewBox="0 0 24 24"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg> Mening e'lonlarim</button>
          <button onclick="closeUserMenu();openMyOrdersModal()"><svg viewBox="0 0 24 24"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect width="8" height="4" x="8" y="2" rx="1"/><path d="m9 14 2 2 4-4"/></svg> Kelib tushgan buyurtmalar</button>

          <div style="height:1px;background:#1e293b;margin:5px 0"></div>
          <div style="padding:4px 12px 2px;font-size:9.5px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:1px">Sozlamalar va Hisob</div>
          <button onclick="closeUserMenu();openSettingsModal('profile')"><svg viewBox="0 0 24 24"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg> Profil ma'lumotlari</button>
          <button onclick="closeUserMenu();openSettingsModal('security')"><svg viewBox="0 0 24 24"><rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg> Maxfiylik va parol</button>
          <button onclick="closeUserMenu();openNotificationsModal()"><svg viewBox="0 0 24 24"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg> Bildirishnomalar <span style="margin-left:auto;font-size:10px;background:rgba(16,185,129,0.16);color:#34d399;padding:1px 6px;border-radius:4px">Faol</span></button>
          <button onclick="closeUserMenu();showPage('ai')"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg> AgroAI yordam markazi</button>
       
          <div style="height:1px;background:#1e293b;margin:5px 0"></div>
          <button class="danger" onclick="closeUserMenu();logout()"><svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg> Hisobdan chiqish</button>
        </div>
      </div>`;

  } else {
    uBox.innerHTML = `<div class="avatar" id="avatar">A</div><span id="userLabel">Mehmon rejimi</span><button class="btn small" id="authBtn" onclick="openAuthModal()">Kirish</button>`;
  }
}
function toggleUserMenu(e){ e.stopPropagation(); $("#userDropdown")?.classList.toggle("hidden"); }
function closeUserMenu(){ $("#userDropdown")?.classList.add("hidden"); }
document.addEventListener("click", () => closeUserMenu());
function logout(){token="";currentUser=null;localStorage.removeItem("agro_token");localStorage.removeItem("agro_user");updateUser();showPage("home");toast("Hisobdan chiqildi");}
function modal(html){$("#modalRoot").innerHTML=`<div class="modal-bg" id="modalBg"><div class="modal" style="width:min(540px,100%);max-height:92vh;overflow-y:auto">${html}</div></div>`;$("#modalBg").addEventListener("click",e=>{if(e.target.id==="modalBg")closeModal()})}
function closeModal(){$("#modalRoot").innerHTML=""}

function openSettingsModal(tab="profile"){
  if(!currentUser) return openAuthModal();
  const regions = ["Toshkent viloyati","Toshkent shahri","Samarqand viloyati","Farg'ona viloyati","Andijon viloyati","Namangan viloyati","Buxoro viloyati","Navoiy viloyati","Qashqadaryo viloyati","Surxondaryo viloyati","Jizzax viloyati","Sirdaryo viloyati","Xorazm viloyati","Qoraqalpog'iston"].map(r=>`<option value="${r}" ${currentUser.region===r?'selected':''}>${r}</option>`).join("");
  const avPreview = currentUser.avatar ? `<img id="avPreviewImg" src="${currentUser.avatar}" style="width:64px;height:64px;border-radius:10px;object-fit:cover;border:1px solid #334155">` : `<div id="avPreviewFallback" style="width:64px;height:64px;border-radius:10px;background:rgba(16,185,129,0.15);color:#34d399;display:grid;place-items:center;font-weight:800;font-size:22px;border:1px solid rgba(16,185,129,0.35)">${esc(currentUser.name[0].toUpperCase())}</div>`;
  modal(`
    <h2>Hisob sozlamalari</h2>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px">
      <button type="button" id="setTabProfile" class="${tab==='profile'?'btn':'btn ghost'}">Profil ma'lumotlari</button>
      <button type="button" id="setTabSecurity" class="${tab==='security'?'btn':'btn ghost'}">Maxfiylik va parol</button>
    </div>

    <form id="editProfileForm" class="${tab==='profile'?'':'hidden'}">
      <div style="display:flex;align-items:center;gap:14px;margin-bottom:16px;padding:12px;background:#090d16;border:1px solid #1e293b;border-radius:8px">
        ${avPreview}
        <div>
          <label class="btn secondary small" style="cursor:pointer;display:inline-flex">
            Rasm yuklash
            <input type="file" id="avatarFileInput" accept="image/*" style="display:none">
          </label>
          <div class="muted" style="margin-top:6px;font-size:11.5px">JPG yoki PNG formatda (profil rasmi)</div>
        </div>
      </div>
      <input type="hidden" name="avatar" id="avatarDataInput" value="${esc(currentUser.avatar || '')}">
      <div class="form-grid">
        <div class="field"><label>Ism va familiya *</label><input name="name" required value="${esc(currentUser.name)}"></div>
        <div class="field"><label>Telefon raqam *</label><input name="phone" required value="${esc(currentUser.phone || '')}"></div>
      </div>
      <div class="form-grid">
        <div class="field"><label>Xo'jalik / Kompaniya</label><input name="company" value="${esc(currentUser.company || '')}"></div>
        <div class="field"><label>Hudud</label><select name="region">${regions}</select></div>
      </div>
      <div class="field"><label>Asosiy yo'nalish</label><input name="specialty" value="${esc(currentUser.specialty || '')}"></div>
      <div class="modal-actions">
        <button type="button" class="btn ghost" onclick="closeModal()">Bekor qilish</button>
            <button type="button" class="btn" id="saveProfBtn" onclick="saveProfileNow()">O'zgarishlarni saqlash</button>

      </div>
    </form>

    <form id="editSecurityForm" class="${tab==='security'?'':'hidden'}">
      <div class="notice" style="margin-top:0;margin-bottom:14px">Email manzilingiz (<b>${esc(currentUser.email)}</b>) himoyalangan. Xavfsizlik uchun parolni muntazam yangilab turing.</div>
      <div class="field"><label>Joriy parol *</label><input name="currentPassword" type="password" required placeholder="••••••••"></div>
      <div class="field"><label>Yangi parol (kamida 8 ta belgi) *</label><input name="newPassword" type="password" minlength="8" required placeholder="••••••••"></div>
      <div class="modal-actions">
        <button type="button" class="btn ghost" onclick="closeModal()">Bekor qilish</button>
        <button class="btn">Parolni yangilash</button>
      </div>
    </form>
  `);

  $("#setTabProfile").onclick = () => {
    $("#editProfileForm").classList.remove("hidden"); $("#editSecurityForm").classList.add("hidden");
    $("#setTabProfile").className = "btn"; $("#setTabSecurity").className = "btn ghost";
  };
  $("#setTabSecurity").onclick = () => {
    $("#editSecurityForm").classList.remove("hidden"); $("#editProfileForm").classList.add("hidden");
    $("#setTabSecurity").className = "btn"; $("#setTabProfile").className = "btn ghost";
  };

  $("#avatarFileInput").onchange = e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 160; canvas.height = 160;
        const ctx = canvas.getContext("2d");
        const size = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - size)/2, (img.height - size)/2, size, size, 0, 0, 160, 160);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        $("#avatarDataInput").value = dataUrl;
        const prev = $("#avPreviewImg") || $("#avPreviewFallback");
        if (prev) prev.outerHTML = `<img id="avPreviewImg" src="${dataUrl}" style="width:64px;height:64px;border-radius:10px;object-fit:cover;border:1px solid #334155">`;
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };




  $("#editSecurityForm").onsubmit = async e => {
    e.preventDefault();
    try {
      await api("/api/auth/password", { method: "PATCH", body: JSON.stringify(Object.fromEntries(new FormData(e.target))) });
      closeModal();
      toast("Parolingiz muvaffaqiyatli yangilandi!");
    } catch (err) { toast(err.message); }
  };
}


function openAuthModal(defaultMode="login"){
  const regions = ["Toshkent viloyati","Toshkent shahri","Samarqand viloyati","Farg'ona viloyati","Andijon viloyati","Namangan viloyati","Buxoro viloyati","Navoiy viloyati","Qashqadaryo viloyati","Surxondaryo viloyati","Jizzax viloyati","Sirdaryo viloyati","Xorazm viloyati","Qoraqalpog'iston"].map(r=>`<option value="${r}">${r}</option>`).join("");
  modal(`
    <h2>AgroBozor B2B Hisobiga Kirish</h2>
        <button type="button" onclick="loginWithGoogle()" style="width:100%;display:flex;align-items:center;justify-content:center;gap:10px;padding:11px 16px;border-radius:10px;border:1px solid #334155;background:#ffffff;color:#0f172a;font-weight:700;font-size:14px;cursor:pointer;margin-bottom:14px">
      <svg width="18" height="18" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
      Google orqali davom etish
    </button>
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;color:#64748b;font-size:12px">
      <div style="flex:1;height:1px;background:#1e293b"></div><span>yoki email orqali</span><div style="flex:1;height:1px;background:#1e293b"></div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px">
      <button type="button" id="tabLogin" class="btn">Tizimga kirish</button>
      <button type="button" id="tabRegister" class="btn ghost">Ro'yxatdan o'tish</button>
    </div>
    <form id="authForm">
      <input type="hidden" id="authMode" value="${defaultMode}">
      <div id="registerFields" class="${defaultMode==='register'?'':'hidden'}">
        <div class="form-grid">
          <div class="field"><label>Ism va familiya *</label><input name="name" id="regName" placeholder="Akmal Karimov"></div>
          <div class="field"><label>Telefon raqam *</label><input name="phone" id="regPhone" type="tel" placeholder="+998 90 123 45 67"></div>
        </div>
        <div class="form-grid">
          <div class="field"><label>Xo'jalik / Kompaniya nomi</label><input name="company" placeholder="Masalan: Bog'iston F/X yoki AgroTrade MCHJ"></div>
          <div class="field"><label>Maqomingiz *</label><select name="role"><option value="farmer">Fermer / Sotuvchi</option><option value="buyer">Ulgurji xaridor / Eksportyor</option></select></div>
        </div>
        <div class="form-grid">
          <div class="field"><label>Hudud *</label><select name="region">${regions}</select></div>
          <div class="field"><label>Asosiy yo'nalish</label><select name="specialty"><option>Meva-sabzavot yetishtirish</option><option>Bog'dorchilik va uzumchilik</option><option>Issiqxona xo'jaligi</option><option>Poliz va don ekinlari</option><option>Ulgurji xarid va savdo</option><option>Eksport va logistika</option></select></div>
        </div>
      </div>
      <div class="field"><label>Email manzil *</label><input name="email" type="email" required placeholder="kompaniya@agro.uz"></div>
      <div class="field">
        <label>Parol (kamida 8 ta belgi) *</label>
        <div style="display:flex;gap:6px">
          <input name="password" id="authPassInput" type="password" minlength="8" required placeholder="••••••••" style="flex:1">
          <button type="button" class="btn ghost small" id="togglePassBtn" style="white-space:nowrap">Ko'rsatish</button>
        </div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn ghost" onclick="closeModal()">Bekor qilish</button>
        <button class="btn" id="authSubmitBtn">Kirish</button>
      </div>
    </form>
  `);
  $("#togglePassBtn").onclick = () => {
    const inp = $("#authPassInput");
    const isPass = inp.type === "password";
    inp.type = isPass ? "text" : "password";
    $("#togglePassBtn").textContent = isPass ? "Yashirish" : "Ko'rsatish";
  };
  const setMode = (m) => {
    $("#authMode").value = m;
    const isReg = m === "register";
    $("#registerFields").classList.toggle("hidden", !isReg);
    $("#regName").required = isReg;
    $("#regPhone").required = isReg;
    $("#tabLogin").className = isReg ? "btn ghost" : "btn";
    $("#tabRegister").className = isReg ? "btn" : "btn ghost";
    $("#authSubmitBtn").textContent = isReg ? "B2B Ro'yxatdan o'tish" : "Tizimga kirish";
  };
  setMode(defaultMode);
  $("#tabLogin").onclick = () => setMode("login");
  $("#tabRegister").onclick = () => setMode("register");
  $("#authForm").onsubmit = async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const mode = $("#authMode").value;
    try {
      const d = await api("/api/auth/" + (mode === "register" ? "register" : "login"), { method: "POST", body: JSON.stringify(f) });
      token = d.token; currentUser = d.user;
   
      
    localStorage.setItem("agro_token", token);
localStorage.setItem("agro_user", JSON.stringify(currentUser));
saveAccountToList(token, currentUser);

  
      updateUser(); closeModal();
      toast("Xush kelibsiz, " + currentUser.name + "!");
    } catch (err) { toast(err.message); }
  };
}
function previewListingImg(inp) {
  const box = $("#listingImgPreview");
  const file = inp.files?.[0];
  if (!file || !box) return;
  const r = new FileReader();
  r.onload = e => { box.innerHTML = `<img src="${e.target.result}" style="width:96px;height:72px;object-fit:cover;border-radius:8px;border:1px solid #10b981">`; };
  r.readAsDataURL(file);
}

function openListingModal() {
  const regions = ["Toshkent viloyati","Toshkent shahri","Samarqand viloyati","Farg'ona viloyati","Andijon viloyati","Namangan viloyati","Buxoro viloyati","Xorazm viloyati","Qashqadaryo viloyati","Surxondaryo viloyati","Sirdaryo viloyati","Jizzax viloyati","Navoiy viloyati","Qoraqalpog'iston"].map(r => `<option ${currentUser?.region===r?"selected":""}>${r}</option>`).join("");
  modal(`<h2>Yangi mahsulot e'loni joylash</h2>
    <form id="listingForm">
      <div class="form-grid">
        <div class="field"><label>Mahsulot nomi</label><input name="product" required placeholder="Masalan: Olma (Golden)"></div>
        <div class="field"><label>Kategoriya</label><select name="category"><option>Meva</option><option>Sabzavot</option><option>Poliz</option><option>Don va dukkakli</option><option>Quruq meva</option></select></div>
        <div class="field"><label>Sifat navi</label><select name="grade"><option>Eksportbop</option><option selected>1-nav</option><option>2-nav</option></select></div>
        <div class="field"><label>Hudud</label><select name="region">${regions}</select></div>
        <div class="field"><label>Umumiy miqdor (kg)</label><input name="quantity" type="number" min="1" required placeholder="5000"></div>
        <div class="field"><label>Minimal buyurtma (kg)</label><input name="min_order" type="number" min="1" value="100" required></div>
        <div class="field"><label>Narx (so'm/kg)</label><input name="price" type="number" min="1" required placeholder="8500"></div>
        <div class="field"><label>Aloqa telefoni</label><input name="phone" required value="${esc(currentUser?.phone || "+998")}" placeholder="+998 90 123 45 67"></div>
                <div class="field"><label>Yetkazib berish</label><select name="delivery"><option>Kelishilgan holda</option><option>O'zimiz yetkazib beramiz</option><option>Xaridor olib ketadi</option></select></div>
        <div class="field"><label>Qadoqlash turi</label><select name="packaging"><option>Yashik (yog'och/plastik)</option><option>Qop (25-50 kg)</option><option>Eksport karobka</option><option>Qopsiz (sochilgan)</option></select></div>
        <div class="field" style="grid-column:1/-1;display:flex;align-items:center;gap:8px;margin-top:4px;"><input type="checkbox" id="hasCertCheck" name="has_cert" value="1" style="width:18px;height:18px;accent-color:#10b981;"><label for="hasCertCheck" style="margin:0;cursor:pointer;color:#34d399;font-weight:600;">✅ Fitokarantin / Eksport sertifikati mavjud</label></div>

      </div>
  <div class="field"><label>Mahsulot rasmi (ixtiyoriy)</label><input type="file" id="listingImgInput" accept="image/*" onchange="previewListingImg(this)"><div id="listingImgPreview" style="margin-top:8px"></div></div>


      <div class="field"><label>Qo'shimcha izoh (qadoqlash, yetkazib berish)</label><textarea name="description" rows="2" placeholder="Sovutkichli ombordan, yashiklarda tayyor..."></textarea></div>
      <div class="modal-actions">
        <button type="button" class="btn ghost" onclick="closeModal()">Bekor qilish</button>
        <button class="btn" id="submitListingBtn">E'lonni joylash</button>
      </div>
    </form>`);
  $("#listingForm").onsubmit = async e => {
    e.preventDefault();
    const btn = $("#submitListingBtn");
    btn.textContent = "Yuklanmoqda...";
    try {
      const fd = Object.fromEntries(new FormData(e.target));
            fd.has_cert = $("#hasCertCheck")?.checked ? 1 : 0;

      const file = $("#listingImgInput")?.files?.[0];
      if (file) {
        fd.image = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = ev => {
            const img = new Image();
            img.onload = () => {
              const canvas = document.createElement("canvas");
                      const scale = Math.min(800 / img.width, 1);

              canvas.width = img.width * scale;
              canvas.height = img.height * scale;
              canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
              resolve(canvas.toDataURL("image/jpeg", 0.72));
            };
            img.src = ev.target.result;
          };
          reader.readAsDataURL(file);
        });
      }
      await api("/api/listings", { method: "POST", body: JSON.stringify(fd) });
      closeModal(); toast("Mahsulot e'loni muvaffaqiyatli joylandi!");
      loadListings(); loadDashboard(); loadCommunitySummary();
    } catch (err) {
      btn.textContent = "E'lonni joylash";
      toast(err.message);
    }
  };
}


async function loadListings() {
  try {
    let d = await api("/api/listings?q=" + encodeURIComponent($("#marketSearch")?.value || ""));
    const sort = $("#marketSort")?.value;
    if (sort === "low") d.sort((a, b) => a.price - b.price);
    if (sort === "high") d.sort((a, b) => b.price - a.price);
    if ($("#marketTable")) $("#marketTable").innerHTML = tableListings(d);
    if ($("#homeListings")) $("#homeListings").innerHTML = tableListings(d.slice(0, 6));
  } catch (e) {}
}
function showPhoneModal(btn) {
  const farmer = btn?.dataset?.farmer || "Fermer xo'jaligi";
  const phone = btn?.dataset?.phone || "";
  const product = btn?.dataset?.product || "";
  const clean = phone.replace(/[^\d+]/g, "");

  if (btn) {
    btn.textContent = phone;
    btn.style.borderColor = "#10b981";
    btn.style.color = "#34d399";
  }
  if (navigator.clipboard && phone) navigator.clipboard.writeText(phone).catch(() => {});
  modal(`<div style="text-align:center;padding:8px 0">
    <div style="width:48px;height:48px;border-radius:50%;background:rgba(16,185,129,.15);color:#10b981;display:flex;align-items:center;justify-content:center;margin:0 auto 12px">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
    </div>
    <h3 style="margin:0 0 4px">${esc(farmer)}</h3>
    <div class="muted" style="font-size:13px;margin-bottom:14px">${esc(product)}</div>
    <div style="font-size:22px;font-weight:800;color:#34d399;background:#0b0f19;border:1px solid #1e293b;padding:12px;border-radius:10px;letter-spacing:.5px;margin-bottom:14px">${esc(phone)}</div>
    <div style="display:flex;gap:8px;justify-content:center">
      <button type="button" class="btn secondary" onclick="navigator.clipboard?.writeText('${esc(phone)}');this.textContent='Nusxalandi!'">Nusxalash</button>
      <a href="tel:${clean}" class="btn" style="text-decoration:none">Qo'ng'iroq qilish</a>
    </div>
  </div>`);
}

function tableListings(d) {
  if (!d.length) return `<div class="empty">Hozircha e'lon topilmadi.</div>`;
  return `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(275px,1fr));gap:18px">${d.map(x => {
    const cleanTel = (x.phone || "").replace(/[^\d]/g, "");
      const callBtn = x.phone ? `<button type="button" class="btn secondary small" style="padding:9px 12px" data-farmer="${esc(x.farmer)}" data-phone="${esc(x.phone)}" data-product="${esc(x.product)}" onclick="showPhoneModal(this)">Qo'ng'iroq</button>` : "";

      const fallbackBox = `<div style="width:100%;height:210px;background:linear-gradient(145deg,#0f172a 0%,#064e3b 100%);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#34d399;gap:8px"><svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg><span style="font-size:12px;color:#cbd5e1">${esc(x.category || "Qishloq xo'jaligi")}</span></div>`;
    const topMedia = x.image
      ? `<img src="${x.image}" alt="" onerror="this.outerHTML=decodeURIComponent('${encodeURIComponent(fallbackBox)}')" onclick="modal('<div style=text-align:center><img src=\\'${x.image}\\' style=\\'max-width:100%;max-height:78vh;border-radius:12px\\'><h3 style=\\'margin-top:12px\\'>${esc(x.product)} — ${Number(x.price).toLocaleString()} so\\'m/${esc(x.unit || "kg")}</h3></div>')" title="Kattalashtirish" style="width:100%;height:210px;object-fit:cover;display:block;cursor:pointer">`
      : fallbackBox;
 
    return `<div style="background:#111827;border:1px solid #1e293b;border-radius:14px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 4px 16px rgba(0,0,0,.25)">
      <div style="position:relative;background:#0b0f19">
        ${topMedia}
        <span style="position:absolute;top:10px;left:10px;background:rgba(11,15,25,.85);border:1px solid #10b981;color:#34d399;font-size:11px;font-weight:600;padding:3px 9px;border-radius:999px">${esc(x.grade || "1-nav")}</span>
        <span style="position:absolute;top:10px;right:10px;background:rgba(11,15,25,.85);color:#cbd5e1;font-size:11px;padding:3px 9px;border-radius:999px">${Number(x.quantity).toLocaleString()} ${esc(x.unit || "kg")}</span>
      </div>
      <div style="padding:14px 16px;display:flex;flex-direction:column;gap:8px;flex:1">
        <div style="font-size:16px;font-weight:600;color:#f8fafc;line-height:1.3">${esc(x.product)}</div>
        <div style="font-size:19px;font-weight:800;color:#10b981">${Number(x.price).toLocaleString()} <span style="font-size:13px;font-weight:500;color:#94a3b8">so'm / ${esc(x.unit || "kg")}</span></div>
        <div class="muted" style="font-size:12px;line-height:1.4">${esc(x.description || "Ulgurji savdo uchun tayyor mahsulot")}</div>
                <div style="display:flex;flex-wrap:wrap;gap:5px;margin:2px 0;">
          ${x.has_cert ? '<span style="font-size:10.5px;background:rgba(16,185,129,0.14);color:#34d399;border:1px solid rgba(16,185,129,0.3);padding:2px 7px;border-radius:6px;font-weight:600;">✅ Sertifikatli</span>' : ''}
          ${x.delivery ? `<span style="font-size:10.5px;background:rgba(59,130,246,0.12);color:#93c5fd;padding:2px 7px;border-radius:6px;">🚚 ${esc(x.delivery)}</span>` : ''}
          ${x.packaging ? `<span style="font-size:10.5px;background:rgba(148,163,184,0.12);color:#cbd5e1;padding:2px 7px;border-radius:6px;">📦 ${esc(x.packaging)}</span>` : ''}
        </div>

        <div style="margin-top:auto;padding-top:10px;border-top:1px solid #1e293b;font-size:12px;color:#94a3b8;display:flex;justify-content:space-between;align-items:center">
          <span>${esc(x.region)}</span>
          <span>Min: ${Number(x.min_order || 100)} ${esc(x.unit || "kg")}</span>
        </div>
        <div style="font-size:12px;color:#cbd5e1">${esc(x.farmer)}${x.phone ? " · " + esc(x.phone) : ""}</div>
        <div style="display:flex;gap:8px;padding-top:6px">
          <button class="btn small" style="flex:1;padding:9px" onclick="orderItem(${x.id},'${esc(x.product).replace(/'/g,"\\'")}',${x.price},${x.quantity})">Buyurtma berish</button>
          ${callBtn}
        </div>
      </div>
    </div>`;
  }).join("")}</div>`;
}


async function loadCommunitySummary(){
  try{
    const d=await api("/api/listings");
    const grouped={};
    d.forEach(x=>{
      const r=x.region||"Hudud ko'rsatilmagan";
      if(!grouped[r]) grouped[r]={count:0,qty:0};
      grouped[r].count++;
      grouped[r].qty+=Number(x.quantity)||0;
    });
    $("#regionSummary").innerHTML=Object.keys(grouped).length
      ? `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px;margin-top:8px">${Object.entries(grouped).map(([r,v])=>`
        <div onclick="showPage('market');if($('#regionFilter')){$('#regionFilter').value='${esc(r).replace(/'/g,"\\'")}';loadListings();}" style="background:#0b0f19;border:1px solid #1e293b;border-radius:10px;padding:12px 14px;cursor:pointer;display:flex;justify-content:space-between;align-items:center;transition:border-color .2s" onmouseover="this.style.borderColor='#10b981'" onmouseout="this.style.borderColor='#1e293b'">
          <div>
            <div style="font-size:13px;font-weight:600;color:#f8fafc">${esc(r)}</div>
            <div class="muted" style="font-size:11px;margin-top:2px">${v.qty.toLocaleString()} kg hajm</div>
          </div>
          <span style="background:rgba(16,185,129,.12);color:#34d399;border:1px solid rgba(16,185,129,.3);font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px">${v.count} ta</span>
        </div>`).join("")}</div>`
      : `<div class="empty">Hozircha hududlar bo'yicha ma'lumot yo'q.</div>`;

    const farmers={};
    d.forEach(x=>{
      if(!x.farmer) return;
      if(!farmers[x.farmer]) farmers[x.farmer]={region:x.region,count:0,items:[]};
      farmers[x.farmer].count++;
      if(!farmers[x.farmer].items.includes(x.product)) farmers[x.farmer].items.push(x.product);
    });
    $("#farmersCards").style.display="flex";
    $("#farmersCards").style.flexDirection="column";
    $("#farmersCards").style.gap="10px";
    $("#farmersCards").innerHTML=Object.entries(farmers).slice(0,5).map(([name,v])=>{
      const ini=esc(name).slice(0,2).toUpperCase();
      return `<div style="background:#0b0f19;border:1px solid #1e293b;border-radius:10px;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:12px">
        <div style="display:flex;align-items:center;gap:12px;min-width:0">
          <div style="width:40px;height:40px;border-radius:10px;background:rgba(16,185,129,.15);border:1px solid rgba(16,185,129,.35);color:#34d399;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center;flex-shrink:0">${ini}</div>
          <div style="min-width:0">
            <div style="font-size:14px;font-weight:600;color:#f8fafc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(name)}</div>
            <div class="muted" style="font-size:12px;margin-top:2px">${esc(v.region)} · ${esc(v.items.slice(0,2).join(", "))}</div>
          </div>
        </div>
        <button type="button" class="btn secondary small" style="flex-shrink:0" onclick="showPage('market')">${v.count} ta e'lon →</button>
      </div>`;
    }).join("")||`<div class="empty">Hozircha faol xo'jaliklar yo'q.</div>`;
  }catch(e){}
}

$("#logisticsForm").onsubmit=e=>{
  e.preventDefault();
  const f=Object.fromEntries(new FormData(e.target));
  const distance=Number(f.distance), tons=Number(f.tons), rate=Number(f.transport);
  const total=Math.round(distance*rate*tons);
  $("#logisticsResult").innerHTML=`<div class="result"><b>Taxminiy logistika xarajati</b><h2 style="color:var(--green)">${money(total)}</h2><div class="muted">${distance} km · ${tons} tonna · ${rate} so'm / tonna-km</div></div>`;
};
function orderItem(id,product,price,max){modal(`<h2>${esc(product)} — buyurtma</h2><form id="orderForm"><div class="field"><label>Ism / kompaniya</label><input name="buyer_name" required value="${esc(currentUser?.name||"")}"></div><div class="field"><label>Aloqa</label><input name="buyer_contact" placeholder="Telefon yoki email"></div><div class="field"><label>Miqdor (kg), mavjud: ${max}</label><input name="quantity" type="number" min="1" max="${max}" required></div><div class="muted">Birlik narxi: ${money(price)}</div><div class="modal-actions"><button type="button" class="btn ghost" onclick="closeModal()">Bekor qilish</button><button class="btn">Buyurtma yuborish</button></div><input type="hidden" name="listing_id" value="${id}"></form>`);$("#orderForm").onsubmit=async e=>{e.preventDefault();try{const d=await api("/api/orders",{method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});closeModal();toast("Buyurtma qabul qilindi. Jami: "+money(d.total));loadListings();loadDashboard()}catch(err){toast(err.message)}}}
function bidItem(id){showPage("bids");document.querySelector('[name=listing_id]').value=id}
async function loadOrders(){try{const d=await api("/api/orders");$("#ordersTable").innerHTML=d.length?`<div class="table-wrap"><table class="table"><thead><tr><th>ID</th><th>XARIDOR</th><th>MIQDOR</th><th>JAMI</th><th>HOLAT</th></tr></thead><tbody>${d.map(x=>`<tr><td>#${x.id}</td><td>${esc(x.buyer_name)}</td><td>${x.quantity} kg</td><td class="price">${money(x.total)}</td><td><span class="pill">${esc(x.status)}</span></td></tr>`).join("")}</tbody></table></div>`:'<div class="empty">Buyurtmalar hozircha yo‘q.</div>'}catch(e){$("#ordersTable").innerHTML=`<div class="empty">${esc(e.message)}. Buyurtmalarni ko'rish uchun tizimga kiring.</div>`}}
$("#bidForm").onsubmit=async e=>{e.preventDefault();try{await api("/api/bids",{method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});e.target.reset();toast("Narx taklifi yuborildi");loadBids()}catch(err){toast(err.message)}};
async function loadBids(){try{const d=await api("/api/bids");$("#bidsList").innerHTML=d.length?d.map(x=>`<div class="msg"><b>${esc(x.bidder)}</b> · ${esc(x.product||"Mahsulot")}<br>${money(x.offered_price)} / kg <span class="muted">#${x.listing_id}</span></div>`).join(""):'Hali taklif yo‘q.'}catch(e){$("#bidsList").textContent=e.message}}
function openGroupModal(){modal(`<h2>Guruh xaridini ochish</h2><form id="groupForm"><div class="field"><label>Guruh nomi</label><input name="title" required></div><div class="field"><label>Mahsulot</label><input name="product" required></div><div class="field"><label>Maqsadli miqdor (kg)</label><input name="target_quantity" type="number" min="1" required></div><div class="field"><label>Hudud</label><input name="region"></div><div class="modal-actions"><button type="button" class="btn ghost" onclick="closeModal()">Bekor qilish</button><button class="btn">Yaratish</button></div></form>`);$("#groupForm").onsubmit=async e=>{e.preventDefault();try{await api("/api/group-buys",{method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});closeModal();loadGroups();toast("Guruh yaratildi")}catch(err){toast(err.message)}}}
async function loadGroups(){try{const d=await api("/api/group-buys");$("#groupsGrid").innerHTML=d.map(x=>`<div class="card"><div class="flag">👥</div><h3>${esc(x.title)}</h3><p>${esc(x.product)} · ${esc(x.region)}</p><div class="meta"><b>${x.current_quantity}</b> / ${x.target_quantity} kg</div><div style="height:8px;background:#edf3ed;border-radius:8px;overflow:hidden"><div style="height:100%;width:${Math.min(100,x.current_quantity/x.target_quantity*100)}%;background:#3b9b62"></div></div><p class="muted">Tashkilotchi: ${esc(x.organizer)}</p><button class="btn small" onclick="joinGroup(${x.id})">Miqdor qo'shish</button></div>`).join("")||'<div class="empty">Guruhlar yo‘q.</div>'}catch(e){toast(e.message)}}
async function joinGroup(id){const v=prompt("Qancha kg qo'shasiz?");if(!v)return;try{await api(`/api/group-buys/${id}/join`,{method:"POST",body:JSON.stringify({quantity:v})});loadGroups();toast("Miqdor qo'shildi")}catch(e){toast(e.message)}}

async function loadBuyers(){try{
  const apiData = await api("/api/export/buyers").catch(() => []);
  const list = Array.isArray(apiData) ? apiData : [];
  const grid = $("#buyersGrid");
  if (!grid) return;
  if (!list.length) {
    grid.innerHTML = `<div class="empty">Hozircha faol eksport so'rovlari yo'q.</div>`;
    return;
  }
  grid.innerHTML = list.map(x => {
    const company = x.buyer_company || x.company || "Xorijiy xaridor";
    const vol = x.quantity ? `${Number(x.quantity).toLocaleString("uz-UZ")} kg` : (x.volume || "Kelishiladi");
    const price = x.target_price ? `${Number(x.target_price).toLocaleString("uz-UZ")} so'm/kg` : "Bozor narxida";
    const reqs = x.message || x.terms || "Fitosanitar sertifikat va eksport qadoqlash talab etiladi.";
    const contact = x.contact || "";
    return `<div class="card" style="display:flex;flex-direction:column;gap:10px;border:1px solid rgba(16,185,129,.22)">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
        <span style="background:rgba(16,185,129,.14);color:#34d399;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700">${esc(x.country || "Eksport")}</span>
        <span style="background:rgba(59,130,246,.14);color:#60a5fa;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:600">${esc(x.status || "Faol so'rov")}</span>
      </div>
      <h3 style="margin:2px 0 0;font-size:16px">${esc(company)}</h3>
      <p style="margin:0;color:#e2e8f0;font-size:14px"><b>Talab:</b> ${esc(x.product)}</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;background:rgba(15,23,42,.6);padding:9px 11px;border-radius:10px;font-size:13px">
        <div><span class="muted" style="font-size:11px;display:block">Kerakli hajm</span><b style="color:#f8fafc">${esc(vol)}</b></div>
        <div><span class="muted" style="font-size:11px;display:block">Taklif narxi</span><b style="color:#34d399">${esc(price)}</b></div>
      </div>
      <p class="muted" style="margin:0;font-size:12.5px;line-height:1.45">${esc(reqs)}</p>
      ${contact ? `<p style="margin:0;font-size:12px;color:#94a3b8;border-top:1px solid rgba(148,163,184,.12);padding-top:8px"><b>Aloqa:</b> ${esc(contact)}</p>` : ""}
      <button class="btn small" style="margin-top:auto;width:100%" data-company="${esc(company)}" data-country="${esc(x.country || "")}" data-product="${esc(x.product || "")}" onclick="fillBuyer(this.dataset.company,this.dataset.country,this.dataset.product)">Eksport taklifi yuborish</button>
    </div>`;
  }).join("");
}catch(e){}}
function fillBuyer(company,country,product){const f=$("#exportForm");if(f){if(f.elements.buyer_company)f.elements.buyer_company.value=company;if(f.elements.country)f.elements.country.value=country;if(f.elements.product&&product)f.elements.product.value=product;f.scrollIntoView({behavior:"smooth",block:"center"});toast(`${company} uchun eksport formasi to'ldirildi`);}}
if ($("#exportForm")) { $("#exportForm").onsubmit = async e => { e.preventDefault(); try { await api("/api/export/inquiries", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(e.target))) }); toast("Eksport taklifingiz yuborildi!"); e.target.reset(); loadBuyers(); } catch (err) { toast(err.message || "Xatolik yuz berdi"); } }; }

function openWarehouseModal(){modal(`<h2>Yangi sovutkichli ombor qo'shish</h2><form id="whForm"><div class="field"><label>Ombor nomi</label><input name="name" placeholder="Masalan: Yangiyer Agro-Logistika" required></div><div class="field"><label>Hudud / Viloyat</label><input name="region" placeholder="Sirdaryo viloyati" required></div><div class="field"><label>Umumiy sig'imi (tonna)</label><input name="capacity" placeholder="500 tonna" required></div><div class="field"><label>Harorat rejimi va xizmatlar</label><input name="services" placeholder="-2°C ... +4°C, saralash va qadoqlash" required></div><div class="field"><label>Aloqa telefoni</label><input name="contact" placeholder="+998 90 123 45 67" required></div><button class="btn" style="width:100%">Saqlash</button></form>`);$("#whForm").onsubmit=async e=>{e.preventDefault();try{await api("/api/warehouses",{method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});closeModal();loadWarehouses();toast("Ombor muvaffaqiyatli qo'shildi");}catch(err){toast(err.message||"Xatolik");}};}
async function loadWarehouses(){try{
  const d = await api("/api/warehouses").catch(() => []);
  const grid = $("#warehousesGrid");
  if (!grid) return;
  if (!Array.isArray(d) || !d.length) {
    grid.innerHTML = `<div class="empty">Hozircha omborlar mavjud emas.</div>`;
    return;
  }
  grid.innerHTML = d.map(w => {
    const phone = (w.contact || "").replace(/[^+\d]/g, "");
    return `<div class="card" style="display:flex;flex-direction:column;gap:10px;border:1px solid rgba(16,185,129,.22)">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <span style="background:rgba(16,185,129,.14);color:#34d399;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700">${esc(w.region)}</span>
        <span style="background:rgba(14,165,233,.14);color:#38bdf8;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:600">Sovutkichli kompleks</span>
      </div>
      <h3 style="margin:2px 0 0;font-size:16px">${esc(w.name)}</h3>
      <div style="background:rgba(15,23,42,.6);padding:9px 11px;border-radius:10px;font-size:13px">
        <span class="muted" style="font-size:11px;display:block">Umumiy sig'im</span>
        <b style="color:#f8fafc;font-size:15px">${esc(w.capacity || "Kelishiladi")}</b>
      </div>
      <p class="muted" style="margin:0;font-size:13px;line-height:1.45"><b>Xizmatlar:</b> ${esc(w.services || "Sovutish va saqlash")}</p>
      <p style="margin:0;font-size:13px;color:#cbd5e1"><b>Aloqa:</b> ${esc(w.contact || "Ko'rsatilmagan")}</p>
      <div style="display:flex;gap:8px;margin-top:auto">
        ${phone ? `<a href="tel:${esc(phone)}" class="btn secondary small" style="flex:1;text-align:center;text-decoration:none">Qo'ng'iroq qilish</a>` : ""}
        <button class="btn small" style="flex:1" onclick="bookWarehouse('${esc(w.name)}','${esc(w.region)}')">Joy band qilish</button>
      </div>
    </div>`;
  }).join("");
}catch(e){}}
function bookWarehouse(name,region){modal(`<h2>Ombordan joy band qilish</h2><p class="muted" style="margin-top:-6px">${esc(name)} (${esc(region)})</p><form id="bookWhForm"><div class="field"><label>Mahsulot turi</label><input name="product" placeholder="Masalan: Olma (Golden) yoki Pomidor" required></div><div class="field"><label>Hajmi (tonna)</label><input type="number" name="tons" placeholder="15" required></div><div class="field"><label>Saqlash muddati (oy)</label><input type="number" name="months" placeholder="3" required></div><div class="field"><label>Telefon raqamingiz</label><input name="phone" value="${esc(currentUser?.phone||"")}" placeholder="+998 90 123 45 67" required></div><button class="btn" style="width:100%">So'rov yuborish</button></form>`);$("#bookWhForm").onsubmit=e=>{e.preventDefault();closeModal();toast(`${name} omboriga joy band qilish so'rovingiz yuborildi! Operator tez orada bog'lanadi.`);};}


async function loadChat(){try{const d=await api("/api/chat");$("#chatList").innerHTML=d.map(x=>`<div class="msg"><b>${esc(x.sender)}</b> <span class="muted">${esc(x.created_at)}</span><br>${esc(x.message)}</div>`).join("")||'<div class="empty">Birinchi xabarni yozing.</div>'}catch(e){toast(e.message)}}
$("#chatForm").onsubmit=async e=>{e.preventDefault();const message=e.target.message.value;try{await api("/api/chat",{method:"POST",body:JSON.stringify({sender:currentUser?.name||"Mehmon",message})});e.target.reset();loadChat()}catch(err){toast(err.message)}};
async function loadDashboard(){try{const d=await api("/api/dashboard");$("#sListings").textContent=d.listings;$("#sFarmers").textContent=d.farmers;$("#sOrders").textContent=d.orders;$("#sExports").textContent=d.exports}catch(e){}}
updateUser();loadDashboard();loadListings();loadCommunitySummary();
let aiHistory = [];
function askQuickAI(text) {
  const inp = $("#aiChatInput");
  if (inp) { inp.value = text; $("#aiChatForm").dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); }
}
$("#aiChatForm")?.addEventListener("submit", async e => {
  e.preventDefault();
  const inp = $("#aiChatInput"), btn = $("#aiChatBtn"), box = $("#aiChatBox");
  const text = inp.value.trim();
  if (!text) return;

  inp.value = "";
  inp.disabled = true;
  btn.disabled = true;

  box.innerHTML += `
    <div style="display:flex;justify-content:flex-end;margin:8px 0">
      <div style="max-width:75%;background:var(--green);color:#fff;padding:11px 15px;border-radius:16px 16px 4px 16px;font-size:13.5px;line-height:1.5;box-shadow:0 1px 2px rgba(0,0,0,0.08)">
        ${esc(text)}
      </div>
    </div>`;

  const loadId = "ai-load-" + Date.now();
  box.innerHTML += `
    <div style="display:flex;justify-content:flex-start;margin:8px 0">
      <div id="${loadId}" style="max-width:82%;background:#1e293b;border:1px solid #334155;color:#f8fafc;padding:12px 16px;border-radius:12px 12px 12px 4px;line-height:1.6;font-size:13.5px">
               <b style="color:#34d399;display:block;margin-bottom:4px">AgroAI:</b><div class="typing-dots"><span></span><span></span><span></span></div>

      </div>
    </div>`;
  box.scrollTop = box.scrollHeight;

  try {
    const r = await api("/api/agroai/chat", { method: "POST", body: JSON.stringify({ message: text, history: aiHistory }) });
    aiHistory.push({ role: "user", text }, { role: "ai", text: r.reply });
    const formatted = esc(r.reply).replace(/\*\*(.*?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>");
    document.getElementById(loadId).innerHTML = `<b style="color:#34d399">AgroAI:</b><br>${formatted}`;

  } catch (err) {
    document.getElementById(loadId).innerHTML = `<b style="color:#dc2626">Xatolik:</b> ${esc(err.message)}`;
  } finally {
    inp.disabled = false;
    btn.disabled = false;
    inp.focus();
    box.scrollTop = box.scrollHeight;
  }
});
async function loadProfilePage() {
  if (!currentUser) {
    $("#profileHeaderCard").innerHTML = `<div class="empty">Shaxsiy kabinetni ko'rish uchun tizimga kiring. <br><br><button class="btn small" onclick="openAuthModal()">Tizimga kirish</button></div>`;
    return;
  }
  const roleName = currentUser.role === "buyer" ? "Ulgurji xaridor / Kompaniya" : "Fermer xo'jaligi / Ishlab chiqaruvchi";
  $("#profileHeaderCard").innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px">
      <div>
        <span class="pill">${roleName}</span>
        <h3 style="margin:8px 0 4px;font-size:19px">${esc(currentUser.name)} ${currentUser.company ? `— <span style="color:#34d399">${esc(currentUser.company)}</span>` : ""}</h3>
        <div class="muted">${esc(currentUser.region || "Hudud ko'rsatilmagan")} · ${esc(currentUser.specialty || "Qishloq xo'jaligi")} · <b style="color:#f8fafc">${esc(currentUser.phone || "")}</b> · ${esc(currentUser.email)}</div>
      </div>
      <button class="btn ghost small" onclick="logout();showPage('home')">Hisobdan chiqish</button>
    </div>`;

  try {
    const allListings = await api("/api/listings");
    const mine = allListings.filter(x => x.user_id === currentUser.id);
    $("#myListingsCount").textContent = mine.length;
    $("#myTotalStock").textContent = new Intl.NumberFormat("uz-UZ").format(mine.reduce((s, x) => s + Number(x.quantity || 0), 0)) + " kg";

    $("#myListingsTable").innerHTML = mine.length ? `
      <div class="table-wrap"><table class="table">
        <thead><tr><th>MAHSULOT</th><th>HUDUD</th><th>QOLDIQ</th><th>NARX</th><th>BOSHQARISH</th></tr></thead>
        <tbody>${mine.map(x => `
          <tr>
            <td><b>${esc(x.product)}</b><div class="muted">${esc(x.category)}</div></td>
            <td>${esc(x.region)}</td>
            <td>${new Intl.NumberFormat("uz-UZ").format(x.quantity)} ${esc(x.unit || "kg")}</td>
            <td class="price">${money(x.price)}</td>
            <td><button class="btn ghost small" style="color:#f87171" onclick="deleteMyListing(${x.id})">O'chirish</button></td>
          </tr>`).join("")}
        </tbody>
      </table></div>` : `<div class="empty">Sizda hali faol e'lonlar yo'q. "+ Yangi e'lon joylash" tugmasini bosing.</div>`;

    const myIds = new Set(mine.map(x => x.id));
    const orders = await api("/api/orders");
    const incoming = orders.filter(o => myIds.has(o.listing_id));
    $("#myOrdersCount").textContent = incoming.length;
    $("#myRevenue").textContent = money(incoming.reduce((s, o) => s + Number(o.total || 0), 0));

    $("#myIncomingOrders").innerHTML = incoming.length ? `
      <div class="table-wrap"><table class="table">
        <thead><tr><th>XARIDOR</th><th>ALOQA</th><th>MIQDOR</th><th>SUMMA</th><th>HOLAT</th><th>AMAL</th></tr></thead>
        <tbody>${incoming.map(o => `
          <tr>
            <td><b>${esc(o.buyer_name)}</b></td>
            <td>${esc(o.buyer_contact || "—")}</td>
            <td>${new Intl.NumberFormat("uz-UZ").format(o.quantity)} kg</td>
            <td class="price">${money(o.total)}</td>
            <td><span class="pill">${esc(o.status)}</span></td>
            <td>
              <select onchange="updateOrderStatus(${o.id}, this.value)" style="padding:5px 8px;font-size:12px">
                <option value="Yangi" ${o.status==="Yangi"?"selected":""}>Yangi</option>
                <option value="Tasdiqlandi" ${o.status==="Tasdiqlandi"?"selected":""}>Tasdiqlandi</option>
                <option value="Yetkazilmoqda" ${o.status==="Yetkazilmoqda"?"selected":""}>Yetkazilmoqda</option>
                <option value="Yakunlandi" ${o.status==="Yakunlandi"?"selected":""}>Yakunlandi</option>
              </select>
            </td>
          </tr>`).join("")}
        </tbody>
      </table></div>` : `<div class="empty">Hozircha mahsulotlaringizga buyurtma tushmagan.</div>`;
  } catch (err) { toast(err.message); }
}

async function deleteMyListing(id) {
  if (!confirm("Ushbu e'lonni o'chirmoqchimisiz?")) return;
  try {
    await api("/api/listings/" + id, { method: "DELETE" });
    toast("E'lon o'chirildi");
    loadProfilePage(); loadListings(); loadDashboard();
  } catch (err) { toast(err.message); }
}

async function updateOrderStatus(id, status) {
  try {
    await api("/api/orders/" + id, { method: "PATCH", body: JSON.stringify({ status }) });
    toast("Buyurtma holati yangilandi: " + status);
    loadProfilePage();
  } catch (err) { toast(err.message); }
}
async function saveProfileNow() {
  const form = $("#editProfileForm");
  if (!form) return;
  const btn = $("#saveProfBtn");
  if (btn) btn.textContent = "Saqlanmoqda...";
  try {
    const payload = Object.fromEntries(new FormData(form));
    payload.avatar = $("#avatarDataInput")?.value || "";
    const d = await api("/api/auth/profile", { method: "PATCH", body: JSON.stringify(payload) });
    token = d.token; currentUser = d.user;
    localStorage.setItem("agro_token", token);
    localStorage.setItem("agro_user", JSON.stringify(currentUser));
    saveAccountToList(token, currentUser);

    updateUser(); closeModal(); loadProfilePage();
    toast("Profil ma'lumotlari va rasm saqlandi!");
  } catch (err) {
    toast("Xatolik: " + err.message);
    if (btn) btn.textContent = "O'zgarishlarni saqlash";
  }
}
function toggleMobileMenu(force) {
  const sidebar = document.querySelector('.sidebar');
  const backdrop = document.getElementById('sideBackdrop');
  if (!sidebar) return;
  const open = typeof force === 'boolean' ? force : !sidebar.classList.contains('open');
  sidebar.classList.toggle('open', open);
  if (backdrop) backdrop.classList.toggle('show', open);
}

document.querySelectorAll('.nav button').forEach(btn => {
  btn.addEventListener('click', () => toggleMobileMenu(false));
});
async function openMyListingsModal() {
  if (!currentUser) return openAuthModal();
  modal(`<h2>Mening mahsulot e'lonlarim</h2><div id="modalMyListingsBody" class="empty">Yuklanmoqda...</div><div class="modal-actions"><button class="btn ghost" onclick="closeModal()">Yopish</button><button class="btn" onclick="closeModal();openListingModal()">+ Yangi e'lon qo'shish</button></div>`);
  try {
    const all = await api("/api/listings");
    const mine = all.filter(x => x.user_id === currentUser.id || x.farmer === currentUser.name || (currentUser.company && x.farmer === currentUser.company));
    const box = $("#modalMyListingsBody");
    if (!mine.length) {
      box.innerHTML = `<div class="empty">Sizda hali faol e'lonlar yo'q.</div>`;
      return;
    }
    box.className = "table-wrap";
    box.innerHTML = `<table class="table"><thead><tr><th>Mahsulot</th><th>Miqdor</th><th>Narx</th><th>Amal</th></tr></thead><tbody>${mine.map(l => `<tr><td><b>${esc(l.product)}</b><div class="muted">${esc(l.region)}</div></td><td>${Number(l.quantity).toLocaleString()} ${esc(l.unit || "kg")}</td><td class="price">${Number(l.price).toLocaleString()} so'm</td><td><button class="btn ghost small" style="color:#f87171" onclick="deleteMyListingFromModal(${l.id})">O'chirish</button></td></tr>`).join("")}</tbody></table>`;
  } catch (e) { $("#modalMyListingsBody").innerHTML = `<div class="empty">Xatolik: ${esc(e.message)}</div>`; }
}

async function deleteMyListingFromModal(id) {
  try {
    await api(`/api/listings/${id}`, { method: "DELETE" });
    toast("E'lon o'chirildi");
    openMyListingsModal();
    if (typeof loadListings === "function") loadListings();
  } catch (e) { toast(e.message); }
}

async function openMyOrdersModal() {
  if (!currentUser) return openAuthModal();
  modal(`<h2>Kelib tushgan buyurtmalar</h2><div id="modalMyOrdersBody" class="empty">Yuklanmoqda...</div><div class="modal-actions"><button class="btn ghost" onclick="closeModal()">Yopish</button></div>`);
  try {
    const [orders, listings] = await Promise.all([api("/api/orders"), api("/api/listings")]);
    const myIds = new Set(listings.filter(x => x.user_id === currentUser.id || x.farmer === currentUser.name || (currentUser.company && x.farmer === currentUser.company)).map(x => x.id));
    const mine = orders.filter(o => myIds.has(o.listing_id));
    const box = $("#modalMyOrdersBody");
    if (!mine.length) {
      box.innerHTML = `<div class="empty">Hozircha mahsulotlaringizga buyurtma tushmagan.</div>`;
      return;
    }
    box.className = "table-wrap";
    box.innerHTML = `<table class="table"><thead><tr><th>Xaridor</th><th>Miqdor</th><th>Jami</th><th>Holat</th></tr></thead><tbody>${mine.map(o => `<tr><td><b>${esc(o.buyer_name)}</b><div class="muted">${esc(o.buyer_contact || "")}</div></td><td>${Number(o.quantity).toLocaleString()} kg</td><td class="price">${Number(o.total).toLocaleString()} so'm</td><td><select style="padding:5px 8px;border-radius:6px;background:#090d16;color:#34d399;border:1px solid #334155" onchange="updateOrderStatusModal(${o.id},this.value)">${["Yangi","Tasdiqlandi","Yetkazilmoqda","Yakunlandi"].map(s => `<option ${o.status===s?"selected":""}>${s}</option>`).join("")}</select></td></tr>`).join("")}</tbody></table>`;
  } catch (e) { $("#modalMyOrdersBody").innerHTML = `<div class="empty">Xatolik: ${esc(e.message)}</div>`; }
}

async function updateOrderStatusModal(id, status) {
  try {
    await api(`/api/orders/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
    toast("Buyurtma holati yangilandi: " + status);
  } catch (e) { toast(e.message); }
}

async function openNotificationsModal() {
  if (!currentUser) return openAuthModal();
  modal(`<h2>Bildirishnomalar markazi</h2><div id="modalNotifBody" class="empty">Yuklanmoqda...</div><div class="modal-actions"><button class="btn ghost" onclick="closeModal()">Yopish</button></div>`);
  try {
    const [orders, listings] = await Promise.all([api("/api/orders"), api("/api/listings")]);
    const myIds = new Set(listings.filter(x => x.user_id === currentUser.id || x.farmer === currentUser.name || (currentUser.company && x.farmer === currentUser.company)).map(x => x.id));
    const myOrders = orders.filter(o => myIds.has(o.listing_id)).slice(0, 5);
    const items = [
      ...myOrders.map(o => `<div class="msg" style="border-left:3px solid #10b981"><b>Yangi buyurtma (#${o.id}):</b> ${esc(o.buyer_name)} — ${Number(o.quantity).toLocaleString()} kg (${Number(o.total).toLocaleString()} so'm). Holat: <span class="pill">${esc(o.status)}</span></div>`),
      `<div class="msg" style="border-left:3px solid #34d399"><b>Tizim xabari:</b> AgroBozor UZ B2B hisobingiz (${esc(currentUser.company || currentUser.name)}) faol holatda.</div>`,
      `<div class="msg" style="border-left:3px solid #3b82f6"><b>Bozor yangiligi:</b> Platformada hozir ${listings.length} ta faol ulgurji mahsulot taklifi mavjud.</div>`
    ];
    const box = $("#modalNotifBody");
    box.className = "";
    box.innerHTML = `<div style="display:grid;gap:8px;max-height:340px;overflow-y:auto">${items.join("")}</div>`;
  } catch (e) { $("#modalNotifBody").innerHTML = `<div class="empty">Bildirishnomalarni yuklab bo'lmadi.</div>`; }
}

const firebaseConfig = {
  apiKey: "AIzaSyAkpdSC-jbeYotS3FNN0P7jjGJFsi478Ac",
  authDomain: "agrobozor-uz" + ".firebaseapp.com",
  projectId: "agrobozor-uz",
  storageBucket: "agrobozor-uz" + ".firebasestorage.app",
  messagingSenderId: "537119517164",
  appId: "1:537119517164:web:b359a3b83a4676872278c9"
};

async function loginWithGoogle() {
  try {
    if (!window.firebase) return toast("Google tizimi yuklanmoqda, qayta urinib ko'ring");
    if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
    const provider = new firebase.auth.GoogleAuthProvider();
    const result = await firebase.auth().signInWithPopup(provider);
    const u = result.user;
    const data = await api("/api/auth/google", {
      method: "POST",
      body: JSON.stringify({
        email: u.email,
        name: u.displayName || u.email.split("@")[0],
        avatar: u.photoURL || ""
      })
    });
    token = data.token;
    currentUser = data.user;
    localStorage.setItem("agro_token", token);
    localStorage.setItem("agro_user", JSON.stringify(currentUser));
    saveAccountToList(token, currentUser);

    closeModal();
    updateUser();
    toast("Google orqali muvaffaqiyatli kirdingiz!");
  } catch (err) {
    toast(err.message || "Google orqali kirishda xatolik yuz berdi");
  }
}

// === MULTI-ACCOUNT SWITCHER ===
function getSavedAccounts() {
  try { return JSON.parse(localStorage.getItem("agro_saved_accounts") || "[]"); }
  catch (e) { return []; }
}

function saveAccountToList(tk, usr) {
  if (!tk || !usr) return;
  let list = getSavedAccounts().filter(a => a.user.email !== usr.email && a.user.id !== usr.id);
  list.unshift({ token: tk, user: usr });
  localStorage.setItem("agro_saved_accounts", JSON.stringify(list));
}

function switchAccount(idx) {
  const acc = getSavedAccounts()[idx];
  if (!acc) return;
  token = acc.token;
  currentUser = acc.user;
  localStorage.setItem("agro_token", token);
  localStorage.setItem("agro_user", JSON.stringify(currentUser));
  closeUserMenu();
  updateUser();
  toast("Akkaunt almashtirildi: " + currentUser.name);
}

function renderSavedAccounts() {
  const list = getSavedAccounts();
  return list.map((acc, i) => {
    const isAct = currentUser && (acc.user.email === currentUser.email);
    return `<button onclick="switchAccount(${i})" style="display:flex;justify-content:space-between;align-items:center;${isAct ? 'background:rgba(16,185,129,0.12);color:#10b981;' : ''}">
      <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${isAct ? '● ' : ''}${esc(acc.user.name || acc.user.email)}</span>
    </button>`;
  }).join("");
}
function toggleAccAccordion(e) {
  if (e) e.stopPropagation();
  const body = document.getElementById("accAccordionBody");
  const arrow = document.getElementById("accArrowIcon");
  if (!body) return;
  const isOpen = body.style.display === "block";
  body.style.display = isOpen ? "none" : "block";
  if (arrow) arrow.style.transform = isOpen ? "rotate(0deg)" : "rotate(180deg)";
}
