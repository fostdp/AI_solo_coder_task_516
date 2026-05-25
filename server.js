const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

const DATA_FILE = path.join(__dirname, 'records.json');

function readRecords() {
    try {
        if (fs.existsSync(DATA_FILE)) {
            const data = fs.readFileSync(DATA_FILE, 'utf8');
            return JSON.parse(data);
        }
        return [];
    } catch (error) {
        return [];
    }
}

function writeRecords(records) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(records, null, 2));
}

app.get('/api/records', (req, res) => {
    const records = readRecords();
    res.json(records);
});

app.post('/api/records', (req, res) => {
    const { magnification, score, notes } = req.body;
    
    if (!notes || !notes.trim()) {
        return res.status(400).json({ error: '观察记录不能为空' });
    }
    
    const record = {
        id: Date.now(),
        timestamp: new Date().toLocaleString('zh-CN'),
        magnification: magnification || 100,
        score: score || 0,
        notes: notes
    };
    
    const records = readRecords();
    records.unshift(record);
    writeRecords(records);
    
    res.json({ success: true, record });
});

app.delete('/api/records/:id', (req, res) => {
    const id = parseInt(req.params.id);
    let records = readRecords();
    records = records.filter(r => r.id !== id);
    writeRecords(records);
    
    res.json({ success: true });
});

app.listen(PORT, () => {
    console.log(`显微镜观察服务器运行在 http://localhost:${PORT}`);
});