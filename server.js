require('dotenv').config();
const express = require('express');
const compression = require('compression');
const multer = require('multer');
const fs = require('fs');
const os = require('os');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const FileStore = require('session-file-store')(session);
const cloudinary = require('cloudinary').v2;

const app = express();
const PORT = process.env.PORT || 3000;

app.use(compression());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
  store: new FileStore({ path: './sessions', ttl: 30 * 24 * 60 * 60, retries: 0 }),
  secret: process.env.SESSION_SECRET || 'damas-siri-kuu-2026',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 30 * 24 * 60 * 60 * 1000 }
}));

app.use(express.static('public', { maxAge: '1h', etag: true }));

if (!fs.existsSync('./videos.json')) fs.writeFileSync('./videos.json', '[]');
if (!fs.existsSync('./users.json')) fs.writeFileSync('./users.json', '[]');

// Hifadhi data kwenye RAM kwa kasi ya papo hapo
let usersCache = JSON.parse(fs.readFileSync('./users.json'));
let videosCache = JSON.parse(fs.readFileSync('./videos.json'));

function safeWriteJSON(file, data) {
  const tmp = file + ".tmp";
  fs.writeFile(tmp, JSON.stringify(data, null, 2), (err) => {
    if (!err) fs.rename(tmp, file, () => {});
  });
}
function saveUsers() { safeWriteJSON("./users.json", usersCache); }
function saveVideos() { safeWriteJSON("./videos.json", videosCache); }

cloudinary.config({
  cloud_name: process.env.CLOUD_NAME,
  api_key: process.env.API_KEY,
  api_secret: process.env.API_SECRET
});

const upload = multer({ dest: os.tmpdir(), limits: { fileSize: 500 * 1024 * 1024 } });

// --- KUFUNGUA AKAUNTI ---
app.post('/register', upload.single('avatar'), async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.send("Tafadhali jaza jina na password! <a href='/signup.html'>Rudi</a>");
    }

    if (usersCache.find(u => u.username.toLowerCase() === username.trim().toLowerCase())) {
      if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.send(`<body style="background:#111;color:#fff;font-family:sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;text-align:center;"><h3>Jina hili tayari lipo!</h3><a href="/login.html" style="background:#fe2c55;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;">Ingia Kwenye Akaunti</a><br><a href="/signup.html" style="color:#00f2ea;margin-top:10px;">Au chagua jina jingine</a></body>`);
    }

    let avatarUrl = '';
    if (req.file) {
      const result = await cloudinary.uploader.upload(req.file.path, { folder: 'damas_avatars', resource_type: 'image' });
      avatarUrl = result.secure_url;
      if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = {
      id: Date.now(),
      username: username.trim(),
      password: hashedPassword,
      avatar: avatarUrl,
      followers: [],
      following: [],
      createdAt: new Date().toISOString()
    };

    usersCache.push(newUser);
    saveUsers();

    req.session.loggedOut = false;
    req.session.userId = newUser.id;
    req.session.username = newUser.username;
    req.session.save(() => res.redirect('/profile.html'));
  } catch (err) {
    res.status(500).send("Hitilafu imetokea: " + err.message);
  }
});

// --- KUINGIA (LOGIN) ---
app.post('/login', upload.single('avatar'), async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = usersCache.find(u => u.username.toLowerCase() === (username || '').trim().toLowerCase());

    if (!user || !(await bcrypt.compare(password, user.password))) {
      if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.send("Jina au password sio sahihi! <a href='/login.html'>Jaribu tena</a>");
    }

    if (req.file) {
      const result = await cloudinary.uploader.upload(req.file.path, { folder: 'damas_avatars', resource_type: 'image' });
      user.avatar = result.secure_url;
      saveUsers();
      if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    }

    req.session.loggedOut = false;
    req.session.userId = user.id;
    req.session.username = user.username;
    req.session.save(() => res.redirect('/profile.html'));
  } catch (err) {
    res.status(500).send("Hitilafu imetokea: " + err.message);
  }
});

app.get('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/login.html');
  });
});

// --- API ZA KASI YA PAPO HAPO ---
app.get("/api/users", (req, res) => {
  res.json(usersCache.map(u => ({ id: u.id, username: u.username, avatar: u.avatar || null })));
});

app.get('/api/me', (req, res) => {
  let user = null;
  if (req.session.userId) {
    user = usersCache.find(u => u.id === req.session.userId);
  } else if (req.query.username) {
    user = usersCache.find(u => u.username.toLowerCase() === req.query.username.toLowerCase());
    if (user) {
      req.session.userId = user.id;
      req.session.username = user.username;
    }
  }

  if (!user && usersCache.length > 0 && !req.session.loggedOut) {
    user = usersCache[usersCache.length - 1];
    req.session.userId = user.id;
    req.session.username = user.username;
  }
  if (!user) return res.json({ loggedIn: false });

  const myPosts = videosCache.filter(v => v.author && v.author.toLowerCase() === user.username.toLowerCase());
  const totalLikes = myPosts.reduce((sum, v) => sum + (v.likes || 0), 0);

  res.json({
    loggedIn: true,
    username: user.username,
    avatar: user.avatar || '',
    postsCount: myPosts.length,
    followersCount: (user.followers || []).length,
    followingCount: (user.following || []).length,
    totalLikes
  });
});

app.get('/api/videos', (req, res) => {
  const enriched = [...videosCache].reverse().map(v => {
    const authorObj = usersCache.find(u => u.username.toLowerCase() === (v.author || '').toLowerCase());
    return { ...v, authorAvatar: authorObj ? authorObj.avatar : '' };
  });
  res.json(enriched);
});

app.get("/api/sign-upload", (req, res) => {
  const timestamp = Math.round(new Date().getTime() / 1000);
  const signature = cloudinary.utils.api_sign_request(
    { timestamp, folder: "damas_media" },
    process.env.API_SECRET
  );
  res.json({
    timestamp,
    signature,
    cloudName: process.env.CLOUD_NAME,
    apiKey: process.env.API_KEY
  });
});

app.post("/api/save-media", (req, res) => {
  const { url, caption, author } = req.body;
  if (!url) return res.status(400).json({ error: "Hakuna kiungo cha video" });
  videosCache.push({
    id: Date.now(),
    author: req.session.username || author || "Mgeni",
    filename: url,
    caption: caption || "Chapisho jipya kwenye #DAMAS",
    likes: 0
  });
  saveVideos();
  res.json({ success: true });
});

app.post('/api/like/:id', (req, res) => {
  const video = videosCache.find(v => v.id == req.params.id);
  if (video) {
    video.likes += 1;
    saveVideos();
  }
  res.json({ success: true, likes: video ? video.likes : 0 });
});

app.delete("/api/videos/:id", (req, res) => {
  const index = videosCache.findIndex(v => v.id == req.params.id);
  if (index === -1) return res.status(404).json({ error: "Haikupatikana" });

  const currentUser = (req.session.username || "").trim().toLowerCase();
  const postAuthor = (videosCache[index].author || "").trim().toLowerCase();

  if (!currentUser || currentUser !== postAuthor) {
    return res.status(403).json({ error: "Huna ruhusa ya kufuta posti hii" });
  }

  videosCache.splice(index, 1);
  saveVideos();
  res.json({ success: true });
});


app.use((err, req, res, next) => {
  console.error("TATIZO KWA MTUMIAJI:", err.message);
  res.status(500).json({ error: "Kuna tatizo limetokea kwenye server." });
});

app.listen(PORT, () => {
  console.log(`Seva ya DAMAS (Kasi Kuu) inafanya kazi kwenye port ${PORT}`);
});
