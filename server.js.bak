require('dotenv').config();
const express = require('express');
const multer = require('multer');
const fs = require('fs');
const os = require('os');
const cloudinary = require('cloudinary').v2;

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Zuia simu kushikilia muonekano wa zamani unapofanya maboresho
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  next();
});

app.use(express.static('public', { etag: false, lastModified: false }));

if (!fs.existsSync('./videos.json')) fs.writeFileSync('./videos.json', '[]');

cloudinary.config({
  cloud_name: process.env.CLOUD_NAME,
  api_key: process.env.API_KEY,
  api_secret: process.env.API_SECRET
});

const upload = multer({ dest: os.tmpdir() });

app.get('/api/videos', (req, res) => {
  const data = JSON.parse(fs.readFileSync('./videos.json'));
  res.json(data.reverse());
});

app.post('/api/upload', upload.single('video'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Hakuna picha au video iliyochaguliwa.' });
    }

    const result = await cloudinary.uploader.upload(req.file.path, {
      folder: 'damas_media',
      resource_type: 'auto'
    });

    if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);

    const data = JSON.parse(fs.readFileSync('./videos.json'));
    data.push({
      id: Date.now(),
      filename: result.secure_url,
      caption: req.body.caption || 'Chapisho jipya kwenye #DAMAS',
      likes: 0
    });
    fs.writeFileSync('./videos.json', JSON.stringify(data, null, 2));

    console.log("IMEPANDA CLOUDINARY:", result.secure_url);
    res.json({ success: true, url: result.secure_url });
  } catch (err) {
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    const ujumbe = err.message || (err.error && err.error.message) || JSON.stringify(err);
    console.error("KOSA LA CLOUDINARY:", ujumbe);
    res.status(500).json({ error: ujumbe });
  }
});

app.post('/api/like/:id', (req, res) => {
  const data = JSON.parse(fs.readFileSync('./videos.json'));
  const video = data.find(v => v.id == req.params.id);
  if (video) {
    video.likes += 1;
    fs.writeFileSync('./videos.json', JSON.stringify(data, null, 2));
  }
  res.json({ success: true });
});

app.listen(PORT, () => {
  console.log(`Seva ya DAMAS inafanya kazi kwenye port ${PORT}`);
});
