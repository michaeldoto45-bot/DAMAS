let orodhaYangu = [];

const profileViewerObserver = new IntersectionObserver((entries) => {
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

function funguaViewer(index) {
    const modal = document.getElementById('viewer-modal');
    const feed = document.getElementById('viewer-feed');
    feed.innerHTML = '';

    orodhaYangu.forEach((v, idx) => {
        const isImage = v.filename.match(/\.(jpg|jpeg|png|gif|webp|bmp|heic)$/i) || v.filename.includes('/image/upload/');
        const mediaTag = isImage
            ? `<img src="${v.filename}" alt="Picha">`
            : `<video src="${v.filename}" id="v-item-${idx}" preload="auto" loop playsinline onclick="this.paused ? this.play() : this.pause()"></video>`;

        const card = document.createElement('div');
        card.className = 'viewer-card';
        card.id = 'card-' + idx;
        card.innerHTML = `
            ${mediaTag}
            <div class="viewer-info">
                <h4 style="margin:0 0 5px 0;">@${v.author}</h4>
                <p style="margin:0; font-size:14px; color:#eee;">${v.caption}</p>
            </div>
            <div class="viewer-actions">
                <button class="viewer-like" onclick="likeKwenyeProfile(${v.id}, this)">❤️<br><span style="font-size:14px">${v.likes || 0}</span></button>
            </div>
        `;
        feed.appendChild(card);
        if (!isImage) {
            const vidEl = card.querySelector('video');
            if (vidEl) profileViewerObserver.observe(vidEl);
        }
    });

    modal.style.display = 'block';
    const targetCard = document.getElementById('card-' + index);
    if (targetCard) targetCard.scrollIntoView({ behavior: 'instant' });
    const targetVid = document.getElementById('v-item-' + index);
    if (targetVid) targetVid.play().catch(() => {});
}

function fungaViewer() {
    document.querySelectorAll('#viewer-feed video').forEach(v => {
        profileViewerObserver.unobserve(v);
        v.pause();
    });
    document.getElementById('viewer-modal').style.display = 'none';
}

function likeKwenyeProfile(id, btn) {
    const span = btn.querySelector('span');
    span.innerText = parseInt(span.innerText) + 1;
    fetch('/api/like/' + id, { method: 'POST' });
}

function funguaUwanjaMtupu() {
    document.getElementById('uwanja-profile').style.display = 'none';
    document.getElementById('uwanja-mtupu').style.display = 'block';
}
function rudiProfile() {
    document.getElementById('uwanja-mtupu').style.display = 'none';
    document.getElementById('uwanja-profile').style.display = 'block';
}
function tokaAkaunti() {
    localStorage.removeItem('damas_user');
    window.location.href = '/logout';
}
function chujaMediaApp(aina, btn) {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    document.querySelectorAll('#all-app-media .grid-item').forEach(item => {
        const niVideo = item.getAttribute('data-type') === 'video';
        if (aina === 'zote') item.style.display = 'block';
        else if (aina === 'video') item.style.display = niVideo ? 'block' : 'none';
        else if (aina === 'picha') item.style.display = !niVideo ? 'block' : 'none';
    });
}
function funguaFomuProfile() {
    document.getElementById('profile-file-input').value = '';
    document.getElementById('profile-caption-input').value = '';
    document.getElementById('profile-file-label').innerText = '📁 Gusa Hapa Kuchagua Picha au Video';
    document.getElementById('profile-submit-btn').disabled = false;
    document.getElementById('profile-submit-btn').innerText = 'Posti Sasa';
    document.getElementById('upload-progress-box').style.display = 'none';
    document.getElementById('modal').style.display = 'flex';
}
function fungaFomuProfile() { document.getElementById('modal').style.display = 'none'; }

document.getElementById('profile-upload-form').addEventListener('submit', async function(e) {
    e.preventDefault();
    const file = document.getElementById('profile-file-input').files[0];
    if (!file) return;
    const submitBtn = document.getElementById('profile-submit-btn');
    const progBox = document.getElementById('upload-progress-box');
    const progBar = document.getElementById('upload-progress-bar');
    const progText = document.getElementById('upload-progress-text');

    submitBtn.disabled = true;
    progBox.style.display = 'block';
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
            progText.innerText = pct + '%';
        }
    };
    xhr.onload = async function() {
        const resData = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300 && resData.secure_url) {
            await fetch('/api/save-media', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: resData.secure_url, caption: document.getElementById('profile-caption-input').value, author: localStorage.getItem('damas_user') || '' })
            });
            fungaFomuProfile();
            loadProfile();
        } else {
            alert('Imeshindwa kupakia');
            submitBtn.disabled = false;
        }
    };
    xhr.send(fd);
});

async function loadProfile() {
    const savedUser = localStorage.getItem('damas_user') || '';
    const meRes = await fetch('/api/me?username=' + encodeURIComponent(savedUser));
    const me = await meRes.json();
    if (!me.loggedIn) { window.location.href = '/login.html'; return; }

    localStorage.setItem('damas_user', me.username);
    document.getElementById('username').innerText = '@' + me.username;
    document.getElementById('stat-posts').innerText = me.postsCount || 0;
    document.getElementById('stat-following').innerText = me.followingCount || 0;
    document.getElementById('stat-followers').innerText = me.followersCount || 0;
    document.getElementById('stat-likes').innerText = me.totalLikes || 0;
    document.getElementById('avatar-container').innerHTML = me.avatar ? `<img src="${me.avatar}" class="avatar">` : `<div class="avatar">${me.username.charAt(0).toUpperCase()}</div>`;

    const [usersRes, vidRes] = await Promise.all([fetch('/api/users'), fetch('/api/videos')]);
    const allUsers = await usersRes.json();
    const allVideos = await vidRes.json();

    document.getElementById('users-count').innerText = allUsers.length;
    const usersList = document.getElementById('all-users-list');
    usersList.innerHTML = allUsers.map(u => {
        const av = u.avatar ? `<img src="${u.avatar}" class="user-mini-avatar">` : `<div class="user-mini-avatar">${u.username.charAt(0).toUpperCase()}</div>`;
        return `<div class="user-row">${av}<div style="font-weight:bold;">@${u.username}</div></div>`;
    }).join('');

    let pichaZote = 0, videoZote = 0;
    const allMediaGrid = document.getElementById('all-app-media');
    allMediaGrid.innerHTML = '';
    allVideos.forEach(item => {
        const niPicha = item.filename.match(/\.(jpg|jpeg|png|gif|webp|bmp|heic)$/i) || item.filename.includes('/image/upload/');
        if (niPicha) pichaZote++; else videoZote++;
        const div = document.createElement('div');
        div.className = 'grid-item';
        div.setAttribute('data-type', niPicha ? 'picha' : 'video');
        div.innerHTML = niPicha ? `<img src="${item.filename}" loading="lazy"><span class="media-tag">🖼️ @${item.author || 'user'}</span>` : `<video src="${item.filename}" preload="metadata" muted></video><span class="media-tag">🎬 @${item.author || 'user'}</span>`;
        allMediaGrid.appendChild(div);
    });
    document.getElementById('media-summary').innerText = `${pichaZote} Picha • ${videoZote} Video`;
    document.getElementById('count-all').innerText = allVideos.length;
    document.getElementById('count-img').innerText = pichaZote;
    document.getElementById('count-vid').innerText = videoZote;

    orodhaYangu = allVideos.filter(v => v.author && v.author.toLowerCase() === me.username.toLowerCase());
    const grid = document.getElementById('my-posts');
    grid.innerHTML = '';
    if (orodhaYangu.length === 0) {
        grid.innerHTML = '<p style="color:#777; grid-column: span 3; text-align:center;">Bado hujaposti picha au video yoyote.</p>';
        return;
    }
    orodhaYangu.forEach((v, index) => {
        const isImage = v.filename.match(/\.(jpg|jpeg|png|gif|webp|bmp|heic)$/i) || v.filename.includes('/image/upload/');
        const div = document.createElement('div');
        div.className = 'grid-item';
        div.onclick = () => funguaViewer(index);
        div.innerHTML = isImage
            ? `<img src="${v.filename}" alt="Posti"><span class="media-tag">❤️ ${v.likes || 0}</span>`
            : `<video src="${v.filename}" preload="metadata" muted></video><span class="media-tag">▶️ ${v.likes || 0}</span>`;
        grid.appendChild(div);
    });
}
loadProfile();

async function sasishaAppProfile(el) {
  el.innerHTML = "<span>⏳ Inasasisha App...</span><span></span>";
  if ("caches" in window) {
    const keys = await caches.keys();
    await Promise.all(keys.map(k => caches.delete(k)));
  }
  setTimeout(() => { window.location.href = "/?v=" + Date.now(); }, 500);
}
