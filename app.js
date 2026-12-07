const KLIPY_API_KEY = 'HqnDcOKYDfneIbMamRBhQn7tXMLQPK4TTXqP5eOXHO0f42b1FtN5B0tkJSNI2UfZ';
document.title = "QCHAT-READY";
console.log("app.js loaded");

let currentUser = null, currentRoom = null, realtimeChannel = null, newRoomType = 'public';

window.addEventListener('load', async () => {
  if (!window.supabase) { document.title = "CDN BLOCKED"; return; }
  const SUPABASE_URL = 'https://givlmckilrdyjaqpaznv.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_NyWby1KTVw4ENcoX3v_NTQ_M_8uFmgB';
const KLIPY_API_KEY = 'HqnDcOKYDfneIbMamRBhQn7tXMLQPK4TTXqP5eOXHO0f42b1FtN5B0tkJSNI2UfZ';
  const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  window.supabaseClient = supabase;
  console.log("supabase ready");

  const { data: { session } } = await supabase.auth.getSession();
  if (session && session.user) { currentUser = session.user; enterApp(); return; }

  const invite = new URLSearchParams(location.search).get('invite');
  if (invite) {
    const { data: room } = await supabase.from('rooms').select('*').eq('invite_code', invite).single();
    if (room && currentUser) {
      await supabase.from('room_members').insert({ room_id: room.id, user_id: currentUser.id }).catch(()=>{});
      openRoom(room);
    }
  }
});

function showErr(m){ const e=document.getElementById('error'); e.textContent=m; e.style.display='block'; }
function toast(m){ const t=document.getElementById('toast'); t.textContent=m; t.classList.add('show'); setTimeout(()=>t.classList.remove('show'),2000); }

window.handleAuth = async function() {
  console.log("button clicked");
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const btn = document.querySelector('#auth-screen .btn');
  document.getElementById('error').style.display = 'none';
  if (!email || !password) return showErr('Enter email and password.');
  btn.textContent = 'Checking...'; btn.disabled = true;

  const supabase = window.supabaseClient;
  try {
    let { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error && (error.message.includes('Invalid login') || error.message.includes('credentials'))) {
      console.log("no account, signing up");
      const { data: su, error: suErr } = await supabase.auth.signUp({ email, password });
      if (suErr) throw suErr;
      if (!su.session) throw new Error('Account created but no session — "Confirm email" is still ON in Supabase. Toggle it OFF and tap Save changes.');
      data = su;
    }
    if (error) throw error;
    if (!data || !data.user) throw new Error('Login failed.');
    currentUser = data.user;
    enterApp();
  } catch (e) {
    showErr(e.message);
  } finally {
    btn.textContent = 'Enter QChat'; btn.disabled = false;
  }
};

function enterApp(){
  document.getElementById('auth-screen').style.display='none';
  document.getElementById('app-screen').style.display='flex';
  loadRooms();
}

async function loadRooms(){
  const list=document.getElementById('room-list'); list.innerHTML='<p class="mono">Loading...</p>';
  const { data, error } = await window.supabaseClient.from('rooms').select('*').order('created_at');
  if (error) return list.innerHTML='<p class="mono" style="color:#FCA5A5">Error: '+error.message+'</p>';
  list.innerHTML='';
  if (!data.length) { list.innerHTML='<p class="mono" style="padding:8px 0">No channels. Hit + New.</p>'; return; }
  data.forEach(room=>{
    const el=document.createElement('div'); el.className='room-item btn-ghost';
    el.innerHTML='<span class="mono">'+(room.type==='private'?'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>':'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="9" x2="20" y2="9"></line><line x1="4" y1="15" x2="20" y2="15"></line><line x1="10" y1="3" x2="8" y2="21"></line><line x1="16" y1="3" x2="14" y2="21"></line></svg>')+'</span> '+room.name;
    el.onclick=()=>openRoom(room); list.appendChild(el);
  });
}

window.openModal = function(){ document.getElementById('new-room-name').value=''; setType('public'); document.getElementById('modal').classList.add('open'); };
window.closeModal = function(){ document.getElementById('modal').classList.remove('open'); };
window.setType = function(t){ newRoomType=t; document.getElementById('btn-public').classList.toggle('active',t==='public'); document.getElementById('btn-private').classList.toggle('active',t==='private'); };

window.createRoom = async function(){
  const name=document.getElementById('new-room-name').value.trim(); if(!name) return toast('Name required');
  const invite_code = newRoomType==='private' ? Math.random().toString(36).substring(2,10) : null;
  const { data, error } = await window.supabaseClient.from('rooms').insert({ name, type:newRoomType, invite_code, created_by:currentUser.id }).select().single();
  if (error) { closeModal(); return showErr('Room error: '+error.message); }
  if (newRoomType==='private') await window.supabaseClient.from('room_members').insert({ room_id:data.id, user_id:currentUser.id });
  closeModal(); loadRooms(); openRoom(data);
  if (newRoomType==='private') toast('Private room ready');
};

function openRoom(room){
  currentRoom=room;
  document.getElementById('room-name').textContent=room.name;
  document.getElementById('room-type').textContent=room.type==='private'?'Private':'Public';
  const linkEl=document.getElementById('invite-link'), copyBtn=document.getElementById('copy-btn');
  if (room.type==='private' && room.invite_code) {
    linkEl.style.display='none';  copyBtn.style.display='block';
  } else { linkEl.style.display='none'; copyBtn.style.display='none'; }
  if (window.innerWidth<=768) document.getElementById('sidebar').classList.add('hidden');
  loadMessages(); subscribeToMessages();
}

window.copyInvite = function(){ if(!currentRoom||!currentRoom.invite_code) return; navigator.clipboard.writeText(location.origin+'/app.html?invite='+currentRoom.invite_code); toast('Invite copied'); };
window.generateAppInvite = function(){ navigator.clipboard.writeText(location.origin); toast('QChat link copied'); };

async function loadMessages(){
  const c=document.getElementById('messages'); c.innerHTML='<p class="mono">Loading...</p>';
  const { data, error } = await window.supabaseClient.from('messages').select('*, profiles(username)').eq('room_id',currentRoom.id).order('created_at');
  if (error) return c.innerHTML='<p class="mono" style="color:#FCA5A5">Error: '+error.message+'</p>';
  c.innerHTML='';
  if (!data.length) { c.innerHTML='<p class="mono" style="text-align:center;margin-top:40px">No messages. Say hi!</p>'; return; }
  data.forEach(appendMsg);
}

function appendMsg(m){
  const c=document.getElementById('messages'); const el=document.createElement('div');
  el.innerHTML='<div><span class="msg-who">'+((m.profiles&&m.profiles.username)||'user')+'</span> <span class="mono">'+new Date(m.created_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+'</span></div><p class="msg-text">'+m.content+'</p>';
  c.appendChild(el); c.scrollTop=c.scrollHeight;
}

function subscribeToMessages(){
  if (realtimeChannel) window.supabaseClient.removeChannel(realtimeChannel);
  realtimeChannel = window.supabaseClient.channel('room-'+currentRoom.id)
    .on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:'room_id=eq.'+currentRoom.id}, async p=>{
      const { data: prof } = await window.supabaseClient.from('profiles').select('username').eq('id',p.new.user_id).single();
      appendMsg({...p.new, profiles:{username: prof?prof.username:'user'}});
    }).subscribe();
}

window.sendMessage = async function(){
  const i=document.getElementById('msg-input'); if(!i.value.trim()||!currentRoom) return;
  const { error } = await window.supabaseClient.from('messages').insert({ room_id:currentRoom.id, user_id:currentUser.id, content:i.value.trim() });
  if (error) toast('Send failed'); i.value='';
};

window.signOut = async function(){ await window.supabaseClient.auth.signOut(); location.reload(); };
window.handleEnter = function(e){ if(e.key==='Enter') sendMessage(); };

// ===== FILE ATTACHMENTS (v102) =====
window.attachFile = async function(inp){
  const f = inp.files[0]; inp.value=''; if(!f) return;
  if (f.size > 5*1024*1024) return toast('Max 5MB');
  toast('Uploading…');
  const ext = f.name.split('.').pop().toLowerCase();
  const path = currentRoom.id + '/' + Date.now() + '.' + ext;
  const { error } = await window.supabaseClient.storage.from('qchat-files').upload(path, f);
  if (error) return toast('Upload failed');
  const { data } = window.supabaseClient.storage.from('qchat-files').getPublicUrl(path);
  await window.supabaseClient.from('messages').insert({ room_id:currentRoom.id, user_id:currentUser.id, content:'', file_url:data.publicUrl });
};

function appendMsg(m){
  const c=document.getElementById('messages'); const el=document.createElement('div');
  const time = new Date(m.created_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
  let body = '';
  if (m.file_url) {
    const ext = m.file_url.split('.').pop().toLowerCase();
    body = ['jpg','jpeg','png','gif','webp'].includes(ext)
      ? '<img src="'+m.file_url+'" style="max-width:220px;border-radius:8px;margin-top:6px;display:block">'
      : '<a href="'+m.file_url+'" target="_blank" style="color:#4ADE80;font-family:JetBrains Mono,monospace;font-size:12px">📎 '+m.file_url.split('/').pop()+'</a>';
  }
  el.innerHTML = '<div><span class="msg-who">'+((m.profiles&&m.profiles.username)||'user')+'</span> <span class="mono">'+time+'</span></div>'+(m.content?'<p class="msg-text">'+m.content+'</p>':'')+body;
  c.appendChild(el); c.scrollTop=c.scrollHeight;
}

// ===== GIF INTEGRATION =====


// ===== KLIPY GIF INTEGRATION (DEBUG MODE) =====
window.openGifModal = function(){ 
  document.getElementById('gif-modal').classList.add('open'); 
  document.getElementById('gif-search').value=''; 
  document.getElementById('gif-grid').innerHTML='<p class="mono" style="grid-column:span 2;text-align:center;padding:20px">Type to search...</p>'; 
  setTimeout(()=>document.getElementById('gif-search').focus(), 100); 
};
window.closeGifModal = function(){ document.getElementById('gif-modal').classList.remove('open'); };





window.searchGifs = async function(q){
  if(!q || q.length < 2) return;
  const grid = document.getElementById('gif-grid');
  grid.innerHTML = '<p class="mono" style="grid-column:span 2;text-align:center">Searching...</p>';
  
  try {
    const url = `https://api.klipy.com/api/v1/${KLIPY_API_KEY}/gifs/search?page=1&per_page=12&q=${encodeURIComponent(q)}&locale=en`;
    const res = await fetch(url);
    const data = await res.json();
    
    grid.innerHTML = '';
    // The array is inside data.data
    const items = (data.data && data.data.data) || [];
    
    if(!items.length) { 
      grid.innerHTML = '<p class="mono" style="grid-column:span 2;text-align:center">No GIFs found</p>'; 
      return; 
    }
    
    items.forEach(item => {
      // CORRECT MAPPING: KLIPY uses 'file', not 'media'
      const thumb = item.file && item.file.preview && item.file.preview.gif ? item.file.preview.gif.url : (item.file && item.file.hd ? item.file.hd.gif.url : '');
      const fullUrl = item.file && item.file.hd ? item.file.hd.gif.url : (thumb || '');
      
      if(!thumb) return;
      
      const img = document.createElement('img');
      img.src = thumb;
      img.style.cssText = 'width:100%;border-radius:8px;cursor:pointer;object-fit:cover;aspect-ratio:1/1;transition:transform 0.1s;background:#f0f0f0';
      img.onmouseover = ()=>img.style.transform='scale(1.05)';
      img.onmouseout = ()=>img.style.transform='scale(1)';
      img.onclick = () => sendGif(fullUrl);
      grid.appendChild(img);
    });
  } catch(e) { 
    grid.innerHTML = '<p class="mono" style="color:red;grid-column:span 2;text-align:center">ERROR: '+e.message+'</p>'; 
  }
};

// ===== PROFILES + RESET (v112) =====
let myProfile = null;

function enterApp(){
  document.getElementById('auth-screen').style.display='none';
  document.getElementById('app-screen').style.display='flex';
  ensureProfile();
  loadRooms();
}

async function ensureProfile(){
  const { data } = await window.supabaseClient.from('profiles').select('*').eq('id', currentUser.id).single();
  myProfile = data;
  if(!myProfile){
    const uname = (currentUser.email||'user').split('@')[0];
    const { data: created } = await window.supabaseClient.from('profiles').upsert({ id: currentUser.id, username: uname }).select().single();
    myProfile = created;
  }
  renderSidebarProfile();
}

function renderSidebarProfile(){
  const av = document.getElementById('side-avatar');
  const un = document.getElementById('side-username');
  if(!av||!un) return;
  un.textContent = (myProfile && myProfile.username) || 'Profile';
  if(myProfile && myProfile.avatar_url){ av.innerHTML='<img src="'+myProfile.avatar_url+'" style="width:100%;height:100%;object-fit:cover">'; }
  else { av.innerHTML='<span style="display:flex;align-items:center;justify-content:center;width:100%;height:100%;font-weight:700;color:#2563EB;font-size:11px">'+((myProfile&&myProfile.username)||'?').charAt(0).toUpperCase()+'</span>'; }
}

window.pickAvatar = function(){ document.getElementById('avatar-input').click(); };
window.openProfileModal = function(){
  if(!myProfile) return;
  document.getElementById('profile-username').value = myProfile.username||'';
  const prev=document.getElementById('avatar-preview'), ini=document.getElementById('avatar-initials');
  if(myProfile.avatar_url){ prev.src=myProfile.avatar_url; prev.style.display='block'; ini.style.display='none'; }
  else { prev.style.display='none'; ini.style.display='block'; ini.textContent=(myProfile.username||'?').charAt(0).toUpperCase(); }
  document.getElementById('profile-modal').classList.add('open');
};
window.closeProfileModal = function(){ document.getElementById('profile-modal').classList.remove('open'); };

window.uploadAvatar = async function(inp){
  const f=inp.files[0]; inp.value=''; if(!f) return;
  if(f.size>2*1024*1024) return toast('Max 2MB');
  toast('Uploading…');
  const ext=f.name.split('.').pop().toLowerCase();
  const path='avatars/'+currentUser.id+'.'+ext;
  const { error } = await window.supabaseClient.storage.from('qchat-files').upload(path, f, { upsert:true });
  if(error) return toast('Upload failed');
  const { data } = window.supabaseClient.storage.from('qchat-files').getPublicUrl(path);
  myProfile.avatar_url = data.publicUrl;
  const prev=document.getElementById('avatar-preview'), ini=document.getElementById('avatar-initials');
  prev.src=data.publicUrl; prev.style.display='block'; ini.style.display='none';
  renderSidebarProfile();
};

window.saveProfile = async function(){
  const uname=document.getElementById('profile-username').value.trim();
  if(!uname) return toast('Username required');
  const { error } = await window.supabaseClient.from('profiles').update({ username:uname, avatar_url:myProfile.avatar_url }).eq('id', currentUser.id);
  if(error) return toast('Save failed');
  myProfile.username=uname; renderSidebarProfile(); closeProfileModal(); toast('Profile saved');
};

window.forgotPassword = async function(){
  const email=document.getElementById('email').value.trim();
  if(!email) return showErr('Type your email above first, then tap Forgot password.');
  const { error } = await window.supabaseClient.auth.resetPasswordForEmail(email, { redirectTo: location.origin+'/app.html' });
  if(error) return showErr(error.message);
  toast('Reset link sent to your email');
};

window.showResetModal = function(){ document.getElementById('auth-screen').style.display='none'; document.getElementById('reset-modal').classList.add('open'); };
window.hideResetModal = function(){ document.getElementById('reset-modal').classList.remove('open'); };
window.submitReset = async function(){
  const pw=document.getElementById('new-password').value;
  if(pw.length<6) return toast('Min 6 characters');
  const { error } = await window.supabaseClient.auth.updateUser({ password: pw });
  if(error) return toast(error.message);
  hideResetModal(); toast('Password updated'); currentUser=window.supabaseClient.auth.getSession().then(r=>r.data.user); enterApp();
};

(function attachRecovery(){
  if(!window.supabaseClient){ setTimeout(attachRecovery,200); return; }
  window.supabaseClient.auth.onAuthStateChange(function(ev){ if(ev==='PASSWORD_RECOVERY'){ showResetModal(); } });
})();

// Avatar-aware message renderer (overrides earlier appendMsg)
function appendMsg(m){
  const c=document.getElementById('messages'); const el=document.createElement('div');
  const time=new Date(m.created_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
  const name=(m.profiles&&m.profiles.username)||'user';
  const av=(m.profiles&&m.profiles.avatar_url)
    ? '<img src="'+m.profiles.avatar_url+'" style="width:22px;height:22px;border-radius:50%;object-fit:cover;margin-right:6px;vertical-align:middle">'
    : '<span style="display:inline-block;width:22px;height:22px;border-radius:50%;background:#EFF6FF;color:#2563EB;font-weight:700;font-size:11px;text-align:center;line-height:22px;margin-right:6px;vertical-align:middle">'+name.charAt(0).toUpperCase()+'</span>';
  let body='';
  if(m.file_url){ const ext=m.file_url.split('.').pop().toLowerCase();
    body=['jpg','jpeg','png','gif','webp'].includes(ext)
      ? '<img src="'+m.file_url+'" style="max-width:220px;border-radius:8px;margin-top:6px;display:block">'
      : '<a href="'+m.file_url+'" target="_blank" style="color:#2563EB;font-family:JetBrains Mono,monospace;font-size:12px">📎 '+m.file_url.split('/').pop()+'</a>'; }
  el.innerHTML='<div style="display:flex;align-items:center">'+av+'<span class="msg-who">'+name+'</span> <span class="mono" style="margin-left:8px">'+time+'</span></div>'+(m.content?'<p class="msg-text" style="margin-left:28px">'+m.content+'</p>':'')+'<div style="margin-left:28px">'+body+'</div>';
  c.appendChild(el); c.scrollTop=c.scrollHeight;
}

// Include avatar in message join + realtime
async function loadMessages(){
  const c=document.getElementById('messages'); c.innerHTML='<p class="mono">Loading...</p>';
  const { data, error } = await window.supabaseClient.from('messages').select('*, profiles(username, avatar_url)').eq('room_id',currentRoom.id).order('created_at');
  if(error) return c.innerHTML='<p class="mono" style="color:#FCA5A5">Error: '+error.message+'</p>';
  c.innerHTML=''; if(!data.length){ c.innerHTML='<p class="mono" style="text-align:center;margin-top:40px">No messages. Say hi!</p>'; return; }
  data.forEach(appendMsg);
}
function subscribeToMessages(){
  if(realtimeChannel) window.supabaseClient.removeChannel(realtimeChannel);
  realtimeChannel=window.supabaseClient.channel('room-'+currentRoom.id)
    .on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:'room_id=eq.'+currentRoom.id}, async p=>{
      const { data: prof } = await window.supabaseClient.from('profiles').select('username, avatar_url').eq('id',p.new.user_id).single();
      appendMsg({...p.new, profiles: prof||null});
    }).subscribe();
}

async function sendGif(url){
  if(!url) return toast('No URL');
  if(!currentRoom) return toast('Select a room first');
  
  try {
    const { error } = await window.supabaseClient.from('messages').insert({ 
      room_id: currentRoom.id, 
      user_id: currentUser.id, 
      content: '', 
      file_url: url 
    });
    
    if(error) {
      toast('GIF failed: ' + error.message);
      console.error("GIF Insert Error:", error);
    } else {
      closeGifModal();
      toast('GIF sent!');
    }
  } catch(e) {
    toast('Exception: ' + e.message);
  }
}
