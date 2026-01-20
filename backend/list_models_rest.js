require('dotenv').config();

const API_KEY = process.env.GEMINI_API_KEY;

async function listModelsManual() {
    console.log("--- LISTING MODELS MANUALLY (Native Fetch) ---");
    const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${API_KEY}`;

    try {
        const res = await fetch(url);
        const data = await res.json();

        if (data.error) {
            console.error("API Error:", data.error.message);
            return;
        }

        if (data.models) {
            console.log("Available Models:");
            data.models.forEach(m => {
                if (m.supportedGenerationMethods && m.supportedGenerationMethods.includes("generateContent")) {
                    console.log(` - ${m.name.replace('models/', '')}`);
                }
            });
        } else {
            console.log("No models returned.");
            console.log(JSON.stringify(data, null, 2));
        }
    } catch (err) {
        console.error("Fetch failed:", err.message);
    }
}

listModelsManual();
