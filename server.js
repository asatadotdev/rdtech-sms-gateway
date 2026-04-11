require('dotenv').config();
const express = require('express');
const cors = require('cors');
const app = express();

app.use(cors());
app.use(express.json());

// 1. HEALTH CHECK
app.get('/', (req, res) => {
    res.send('NexusGlobal SMS Bridge is Online 🚀');
});

// 2. SEND ENDPOINT (TxtPanel -> NexusGlobal -> SMSMobileAPI)
app.post('/api/send', async (req, res) => {
    const { to, message, secret } = req.body;
    
    // Security Check
    if (secret !== process.env.GATEWAY_SECRET) {
        console.log("! Unauthorized attempt: Secret mismatch");
        return res.status(403).json({ error: 'Unauthorized' });
    }
    
    if (!to || !message) {
        return res.status(400).json({ error: 'Missing recipient or message' });
    }

    try {
        console.log(`+ Relaying SMS to SMSMobileAPI for: ${to}`);

        // Using the updated API subdomain for V4
        const response = await fetch("https://api.smsmobileapi.com/api/v4/sms/send", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${process.env.SMS_MOBILE_API_KEY}`,
                "Content-Type": "application/json",
                "Accept": "application/json"
            },
            body: JSON.stringify({
                mobile: to,
                message: message,
                device: process.env.SMS_MOBILE_DEVICE_ID,
                sim: 1,
                priority: 1
            })
        });

        // We get the raw text first to prevent crashing on HTML error pages
        const rawResponse = await response.text();
        
        try {
            const result = JSON.parse(rawResponse);
            
            if (response.ok) {
                console.log(`✅ Successfully sent to ${to}. Gateway ID: ${result.data?.id || 'N/A'}`);
                return res.json({ success: true, gateway_id: result.data?.id });
            } else {
                console.log(`❌ Gateway rejected the request. Status: ${response.status}`, result);
                return res.status(response.status).json({ success: false, gateway_error: result });
            }
        } catch (parseError) {
            // This catches the "Unexpected token <" error and logs the actual HTML snippet
            console.log(`❌ Gateway returned HTML/Text instead of JSON. Status: ${response.status}`);
            console.log(`Response Snippet: ${rawResponse.substring(0, 150)}`);
            
            return res.status(500).json({ 
                error: "Gateway returned invalid format (HTML)", 
                status: response.status,
                snippet: rawResponse.substring(0, 100)
            });
        }

    } catch (error) {
        console.error("! Network Error connecting to SMSMobileAPI:", error.message);
        res.status(500).json({ error: "Connection to SMS Gateway failed" });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});