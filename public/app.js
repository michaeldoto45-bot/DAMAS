let inaPakiaSasa = false;

const videoObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    const vid = entry.target;
    if (entry.isIntersecting) {
      vid.play().catch(() => { vid.muted = true; vid.play(); });
    } else {
      vid.pause();
      vid.currentTime = 0;
    }
  });
}, { threshold: 0.65 });

async function sasishaApp() {
  const btn = document.getElementById('refresh-btn');
  btn.innerText = '⏳';
  await Promise.all([checkAuth(), loadVideos()]);
  btn.innerText = '✅';
  setTimeout(() => btn.innerText = '🔄', 600);
}

function funguaFomu(aina) {
  if (inaPakiaSasa) {
    alert("Subiri chapisho la sasa limalize kupakia kwanza!");
    return;
  }
  const input = document.getElementById("file-input");
  document.getElementById("caption-input").value = "";
  input.value = "";
  if (aina === "video/*,image/*") {
    input.setAttribute("accept", "video/mp4,video/3gpp,video/webm,video/quicktime,video/*,image/jpeg,image/png,image/webp,image/gif,image/*");
    document.getElementById("file-label").innerText = "🎬🖼️ Chagua Video au Picha";
    document.getElementById("modal-title").innerText = "Pakia kwenye DAMAS";
  } else {
    input.setAttribute("accept", aina === "image/*" ? "image/jpeg,image/png,image/webp,image/gif,image/*" : "video/mp4,video/3gpp,video/webm,video/quicktime,video/*");
    document.getElementById("file-label").innerText = aina === "image/*" ? "🖼️ Gusa Hapa Kuchagua Picha" : "🎬 Gusa Hapa Kuchagua Video";
    document.getElementById("modal-title").innerText = aina === "image/*" ? "Pakia Picha kwenye DAMAS" : "Pakia Video kwenye DAMAS";
  }
  document.getElementById("modal").style.display = "flex";
}

function fungaFomu() {
  document.getElementById('modal').style.display = 'none';
}

async function checkAuth() {
  try {
    const savedUser = localStorage.getItem('damas_user') || '';
    const res = await fetch('/api/me?username=' + encodeURIComponent(savedUser));
    const user = await res.json();
    if (user.loggedIn) {
      localStorage.setItem('damas_user', user.username);
      document.getElementById('followers-count').innerText = user.followersCount || 0;
    }
  } catch (e) {}
}

document.getElementById('upload-form').addEventListener('submit', async function(e) {
  e.preventDefault();
  const file = document.getElementById('file-input').files[0];
  const caption = document.getElementById('caption-input').value;
  if (!file) return;

  fungaFomu();
  inaPakiaSasa = true;

  const banner = document.getElementById('bg-upload-banner');
  const statusText = document.getElementById('bg-status-text');
  const pctText = document.getElementById('bg-pct-text');
  const progBar = document.getElementById('bg-prog-bar');

  banner.style.display = 'block';
  banner.style.borderColor = '#00f2ea';
  statusText.style.color = '#00f2ea';
  statusText.innerText = '⏳ Inaandaa kupakia...';
  pctText.innerText = '0%';
  progBar.style.width = '0%';

  try {
    const signRes = await fetch('/api/sign-upload');
    const signData = await signRes.json();

    const fd = new FormData();
    fd.append('file', file);
    fd.append('api_key', signData.apiKey);
    fd.append('timestamp', signData.timestamp);
    fd.append('signature', signData.signature);
    fd.append('folder', 'damas_media');

    const host = ['https://', 'api.', 'cloudinary.com', '/v1_1/'].join('');
    const xhr = new XMLHttpRequest();
    xhr.open('POST', host + signData.cloudName + '/auto/upload', true);

    xhr.upload.onprogress = function(ev) {
      if (ev.lengthComputable) {
        const pct = Math.round((ev.loaded / ev.total) * 100);
        progBar.style.width = pct + '%';
        pctText.innerText = pct + '%';
        statusText.innerText = pct < 100 ? '🚀 Inapakia kwenye DAMAS...' : '⚙️ Inahifadhi...';
      }
    };

    xhr.onload = async function() {
      const resData = JSON.parse(xhr.responseText);
      if (xhr.status >= 200 && xhr.status < 300 && resData.secure_url) {
        await fetch('/api/save-media', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: resData.secure_url, caption, author: localStorage.getItem('damas_user') || '' })
        });
        statusText.innerText = '✅ Imepakiwa kikamilifu!';
        pctText.innerText = '100%';
        inaPakiaSasa = false;
        loadVideos();
        setTimeout(() => { banner.style.display = 'none'; }, 2500);
      } else {
        banner.style.borderColor = '#fe2c55';
        statusText.style.color = '#fe2c55';
        statusText.innerText = '❌ Imeshindwa: ' + (resData.error ? resData.error.message : 'Hitilafu');
        inaPakiaSasa = false;
        setTimeout(() => { banner.style.display = 'none'; }, 4000);
      }
    };

    xhr.onerror = function() {
      banner.style.borderColor = '#fe2c55';
      statusText.style.color = '#fe2c55';
      statusText.innerText = '❌ Tatizo la mtandao';
      inaPakiaSasa = false;
      setTimeout(() => { banner.style.display = 'none'; }, 4000);
    };

    xhr.send(fd);
  } catch (err) {
    banner.style.borderColor = '#fe2c55';
    statusText.style.color = '#fe2c55';
    statusText.innerText = '❌ Hitilafu: ' + err.message;
    inaPakiaSasa = false;
    setTimeout(() => { banner.style.display = 'none'; }, 4000);
  }
});

async function loadVideos() {
  let myUser = "";
  try {
    const meRes = await fetch('/api/me');
    const meData = await meRes.json();
    myUser = ((meData.user && meData.user.username) || meData.username || meData.name || localStorage.getItem("damas_user") || "").trim().toLowerCase(); if(myUser) localStorage.setItem("damas_user", myUser);
  } catch (e) {}

  const res = await fetch('/api/videos');
  const videos = await res.json();
  const feed = document.getElementById('feed');
  feed.innerHTML = '';
  videos.forEach(v => {
    const isImage = v.filename.match(/\.(jpg|jpeg|png|gif|webp|bmp|heic)$/i) || v.filename.includes('/image/upload/');
    const mediaTag = isImage
      ? `<img src="${v.filename}" loading="lazy" alt="Picha">`
      : `<video src="${v.filename}" preload="auto" loop playsinline onclick="this.paused ? this.play() : this.pause()"></video>`;

    const herufi = (v.author || 'D').charAt(0).toUpperCase();
    const avatarHtml = v.authorAvatar
      ? `<img src="${v.authorAvatar}" alt="@${v.author}">`
      : `<div class="profile-avatar-fallback">${herufi}</div>`;

    const div = document.createElement('div');
    div.className = 'card';
    div.innerHTML = `
      ${mediaTag}
      <div class="info">
        <h4>@${v.author || "damas_creator"}</h4>
        <p>${v.caption}</p>
      </div>
      <div class="actions">
        <a href="/profile.html" class="profile-action" title="@${v.author || 'D'}">${avatarHtml}</a>
        <button class="like-btn" onclick="likeVideo(${v.id}, this)">❤️<br><span style="font-size:14px">${v.likes}</span></button>
        ${myUser && (v.author || "").trim().toLowerCase() === myUser ? `<button class="like-btn" onclick="futaPosti(${v.id}, this)" style="color:#fe2c55; margin-top:8px;" title="Futa">🗑️<br><span style="font-size:12px">Futa</span></button>` : ""}
      </div>
    `;
    feed.appendChild(div);
    if (!isImage) {
      const vidEl = div.querySelector('video');
      if (vidEl) videoObserver.observe(vidEl);
    }
  });
}

function likeVideo(id, btn) {
  const span = btn.querySelector('span');
  span.innerText = parseInt(span.innerText) + 1;
  fetch('/api/like/' + id, { method: 'POST' });
}

checkAuth();
loadVideos();

async function futaPosti(id, btn) {
  if (!confirm("Una uhakika unataka kufuta posti hii?")) return;
  const res = await fetch("/api/videos/" + id, { method: "DELETE" });
  const data = await res.json();
  if (data.success) {
    const card = btn.closest(".card");
    if (card) card.remove();
  } else {
    alert(data.error || "Imeshindwa kufuta");
  }
}

// Gusa video kusimamisha au kuendelea
document.addEventListener("click", function(e) {
  if (e.target && e.target.tagName === "VIDEO") {
    if (e.target.paused) e.target.play().catch(()=>{});
    else e.target.pause();
  }
});
