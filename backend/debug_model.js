const { GoogleGenerativeAI } = require("@google/generative-ai");
require('dotenv').config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const models = ["gemini-pro", "gemini-1.5-flash", "gemini-1.5-flash-001", "gemini-1.0-pro"];

async function test() {
    console.log("Starting Model Search...");
    for (const m of models) {
        console.log(`\nTesting ${m}...`);
        try {
            const model = genAI.getGenerativeModel({ model: m });
            const result = await model.generateContent("Hi");
            console.log(`✅ SUCCESS with ${m}!`);
            console.log(result.response.text());
        } catch (e) {
            console.log(`❌ FAILED ${m}: ${e.message.split('\n')[0]}`);
        }
    }
}

test();
