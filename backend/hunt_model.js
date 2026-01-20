const { GoogleGenerativeAI } = require("@google/generative-ai");
require('dotenv').config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const candidates = [
    "gemini-1.5-flash",
    "gemini-1.5-flash-001",
    "gemini-1.5-flash-latest",
    "gemini-1.5-pro",
    "gemini-1.5-pro-001",
    "gemini-pro",
    "gemini-1.0-pro"
];

async function huntForModel() {
    console.log("--- HUNTING FOR WORKING MODEL ---");

    for (const modelName of candidates) {
        process.stdout.write(`Trying: ${modelName.padEnd(25)} ... `);
        try {
            const model = genAI.getGenerativeModel({ model: modelName });
            // Use a very simple prompt to minimize safety blocks
            const result = await model.generateContent("Hello number");
            const response = await result.response;
            console.log(`✅ ALIVE!`);
        } catch (error) {
            console.log(`❌ ${error.status || 'ERR'} (${error.statusText || error.message.split('\n')[0]})`);
        }
    }
    console.log("--- End Hunt ---");
}

huntForModel();
