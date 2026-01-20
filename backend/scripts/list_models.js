require('dotenv').config({ path: '.env' });
const { GoogleGenerativeAI } = require("@google/generative-ai");

async function listModels() {
    if (!process.env.GEMINI_API_KEY) {
        console.error("No API KEY found in .env");
        return;
    }

    // Debug: Print first few chars of key to verify it loaded
    console.log("API Key Loaded:", process.env.GEMINI_API_KEY.substring(0, 5) + "...");

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

    try {
        // Just try to get a model directly to see if it works, listing might not be exposed on all keys
        // But the error explicitly said "Call ListModels"
        // The SDK doesn't expose listModels directly on the main class in some versions.
        // Let's try to infer from a working call or check reference.
        // Wait, standard way is:
        // No, standard SDK v0.1+ has `makeRequest` internal but not easy high level list.
        // Actually, for Node SDK, it might be different. 
        // Let's try a direct REST call using fetch to be 100% sure what the API sees.

        const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${process.env.GEMINI_API_KEY}`;
        const response = await fetch(url);
        const data = await response.json();

        if (data.models) {
            const fs = require('fs');
            const list = data.models.map(m => m.name).join('\n');
            fs.writeFileSync('model_list.txt', list);
            console.log("Models written to model_list.txt");
        } else {
            console.log("Error listing models:", JSON.stringify(data, null, 2));
        }

    } catch (error) {
        console.error("Error:", error);
    }
}

listModels();
