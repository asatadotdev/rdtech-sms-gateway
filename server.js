require('dotenv').config();
const express = require('express');
const cors = require('cors');
const app = express();

app.use(cors());
app.use(express.json());

// This holds your messages until the phone asks for them
let messageQueue = [];

// 1. HEALTH CHECK (For your Hostinger Cron Job)
app.get('/', (req, res) => {
    res.send('RDTech SMS Gateway is Online 🚀');
});

// 2. SEND ENDPOINT (Called by txtpanel.com)
app.post('/api/send', (req, res) => {
    const { to, message, secret } = req.body;
    
    // Security Check
    if (secret !== process.env.GATEWAY_SECRET) {
        return res.status(403).json({ error: 'Unauthorized: Secret mismatch' });
    }
    
    if (!to || !message) {
        return res.status(400).json({ error: 'Missing to or message' });
    }

    const newMessage = {
        id: Date.now().toString(),
        to,
        message,
        timestamp: new Date().toISOString()
    };

    messageQueue.push(newMessage);
    console.log(`+ Added to queue for ${to}`);
    res.json({ success: true, queueId: newMessage.id });
});

// 3. POLL ENDPOINT (Called by your Android Phone)
app.get('/api/poll', (req, res) => {
    const secret = req.headers['x-gateway-secret'];
    
    if (secret !== process.env.GATEWAY_SECRET) {
        return res.status(403).json({ error: 'Unauthorized' });
    }

    // Send all pending messages and clear the queue
    const pending = [...messageQueue];
    messageQueue = []; 
    
    if (pending.length > 0) {
        console.log(`- Dispatched ${pending.length} messages to Android device`);
    }
    
    res.json(pending);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});