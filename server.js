const express = require('express');
const multer = require('multer');
const fs = require('fs-extra');
const path = require('path');
const cors = require('cors');
const http = require('http');
const https = require('https');

const app = express();
const upload = multer({ dest: 'uploads/temp/' });

app.use(cors());
app.use(express.static('public'));
app.use(express.json());

// ... (endpoint upload-chunk, files, download, view, delete tetep sama kayak sebelumnya) ...

// 1. Endpoint buat nerima chunk
app.post('/upload-chunk', upload.single('chunk'), async (req, res) => {
    const { filename, chunkIndex, totalChunks } = req.body;
    const chunkPath = req.file.path;
    const finalDir = path.join(__dirname, 'uploads', filename);
    const chunkFile = path.join(finalDir, `${chunkIndex}`);

    await fs.ensureDir(finalDir);
    await fs.move(chunkPath, chunkFile);

    const files = await fs.readdir(finalDir);
    if (files.length === parseInt(totalChunks)) {
        const finalPath = path.join(__dirname, 'uploads', 'completed', filename);
        await fs.ensureDir(path.dirname(finalPath));
        
        const writeStream = fs.createWriteStream(finalPath);
        const sortedChunks = files.sort((a, b) => parseInt(a) - parseInt(b));
        
        for (const chunk of sortedChunks) {
            const chunkData = await fs.readFile(path.join(finalDir, chunk));
            writeStream.write(chunkData);
        }
        
        writeStream.end();
        await fs.remove(finalDir);
        return res.json({ status: 'completed', url: `/download/${filename}` });
    }

    res.json({ status: 'chunk_received', chunkIndex });
});

// Endpoint lainnya (List, Download, View, Delete)
app.get('/files', async (req, res) => {
    const dir = path.join(__dirname, 'uploads', 'completed');
    if (!(await fs.pathExists(dir))) return res.json([]);
    const files = await fs.readdir(dir);
    res.json(files);
});

app.get('/download/:filename', (req, res) => {
    const file = path.join(__dirname, 'uploads', 'completed', req.params.filename);
    res.download(file);
});

app.get('/view/:filename', (req, res) => {
    const file = path.join(__dirname, 'uploads', 'completed', req.params.filename);
    res.sendFile(file);
});

app.delete('/delete/:filename', async (req, res) => {
    try {
        const file = path.join(__dirname, 'uploads', 'completed', req.params.filename);
        if (await fs.pathExists(file)) {
            await fs.remove(file);
            res.json({ status: 'success', message: 'udah di delete' });
        } else {
            res.status(404).json({ status: 'error', message: 'File not found' });
        }
    } catch (err) {
        res.status(500).json({ status: 'error', message: err.message });
    }
});

// --- INITIALIZE FOLDERS ---
fs.ensureDirSync(path.join(__dirname, 'uploads', 'temp'));
fs.ensureDirSync(path.join(__dirname, 'uploads', 'completed'));

// --- SETTING PORT ---
const HTTP_PORT = 80;
const EXTRA_PORT = 443;

// Jalanin di Port 80
app.listen(HTTP_PORT, () => {
    console.log(`🚀 Server lari kencang di http://localhost:${HTTP_PORT}`);
});

// Jalanin juga di Port 443 (Tetep HTTP bray, Cloudflare yang bakal handle SSL-nya)
app.listen(EXTRA_PORT, () => {
    console.log(`🚀 Server juga dengerin port ${EXTRA_PORT} bray!`);
});
