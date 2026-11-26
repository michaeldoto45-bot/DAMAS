const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));

if (!fs.existsSync('./uploads')) fs.mkdirSync('./uploads');
if (!fs.existsSync('./videos.json')) fs.writeFileSync('./videos.json', '[]');

const storage = multer.diskStorage({
    destination: './uploads/',
    filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage });

app.get('/api/videos', (req, res) => {
    const data = JSON.parse(fs.readFileSync('./videos.json'));
    res.json(data.reverse());
});

app.post('/api/upload', upload.single('video'), (req, res) => {
    if (!req.file) return res.redirect('/');
    const data = JSON.parse(fs.readFileSync('./videos.json'));
    data.push({
        id: Date.now(),
        filename: req.file.filename,
        caption: req.body.caption || 'Video mpya kwenye #DAMAS',
        likes: 0
    });
    fs.writeFileSync('./videos.json', JSON.stringify(data, null, 2));
    res.redirect('/');
});

app.post('/api/like/:id', (req, res) => {
    const data = JSON.parse(fs.readFileSync('./videos.json'));
    const video = data.find(v => v.id == req.params.id);
    if (video) {
        video.likes += 1;
        fs.writeFileSync('./videos.json', JSON.stringify(data, null, 2));
        res.json({ likes: video.likes });
    }
});

app.listen(PORT, () => console.log(`App ya DAMAS iko hewani! Fungua: http://localhost:${PORT}`));
