const { GoogleGenerativeAI } = require("@google/generative-ai");
require('dotenv').config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const candidates = [
    "gemini-1.5-flash",
    "gemini-1.5-flash-latest",
    "gemini-1.0-pro",
    "gemini-pro",
    "gemini-1.5-pro",
    "gemini-1.5-pro-latest"
];

async function testSDK() {
    console.log("--- Testing Gemini Model Availability ---");

    for (const modelName of candidates) {
        process.stdout.write(`Testing: ${modelName.padEnd(25)} ... `);
        try {
            const model = genAI.getGenerativeModel({ model: modelName });
            const result = await model.generateContent("Hi");
            const response = await result.response;
            console.log(`✅ SUCCESS! (Response: ${response.text().trim()})`);

            // We found a working one, let's stop? 
            // Better to see all that work.
        } catch (error) {
            console.log(`❌ FAILED`);
            // Only show one line of error
            const msg = error.message.split('\n')[0];
            console.log(`   └─ Error: ${msg}`);
        }
    }
    console.log("--- End Test ---");
}

testSDK();
