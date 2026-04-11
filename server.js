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

        // Prepare data as URL-encoded form to match successful terminal test
        const params = new URLSearchParams();
        params.append('recipients', to);
        params.append('message', message);
        params.append('sIdentifiant', process.env.SMS_MOBILE_DEVICE_ID);
        params.append('apikey', process.env.SMS_MOBILE_API_KEY);

        const response = await fetch("https://api.smsmobileapi.com/sendsms/", {
            method: "POST",
            headers: {
                "Content-Type": "application/x-www-form-urlencoded"
            },
            body: params
        });

        const rawResponse = await response.text();
        
        try {
            const result = JSON.parse(rawResponse);
            
            // Checking for the 'error: 0' status returned by SMSMobileAPI on success
            if (result.result && result.result.error === 0) {
                console.log(`✅ Successfully sent to ${to}. ID: ${result.result.id}`);
                return res.json({ 
                    success: true, 
                    gateway_id: result.result.id,
                    note: result.result.note 
                });
            } else {
                console.log(`❌ Gateway rejected the request:`, result);
                return res.status(400).json({ 
                    success: false, 
                    gateway_error: result 
                });
            }
        } catch (parseError) {
            console.log(`❌ Gateway returned non-JSON response. Status: ${response.status}`);
            console.log(`Response Snippet: ${rawResponse.substring(0, 150)}`);
            
            return res.status(500).json({ 
                error: "Gateway returned invalid format", 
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