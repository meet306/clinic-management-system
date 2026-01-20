const { GoogleGenerativeAI } = require("@google/generative-ai");
require('dotenv').config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function listModels() {
    try {
        const model = genAI.getGenerativeModel({ model: "gemini-pro" }); // Dummy init to get access? No, usually listModels is on the client.
        // Actually, the SDK might not expose listModels directly on the main class in all versions. 
        // But let's try the standard pattern or just iterate common ones.

        // Changing approach: detailed error message in `generateContent` often gives hints, 
        // but without listModels, we are guessing.
        // The google-generative-ai node SDK doesn't always have a simple listModels().
        // Let's try to test 3 critical models: 'gemini-pro', 'gemini-1.5-flash', 'gemini-1.0-pro'.

        const modelsToTest = ["gemini-1.5-flash-001", "gemini-pro", "gemini-1.0-pro"];

        console.log("Testing Models availability...");

        for (const modelName of modelsToTest) {
            console.log(`\nTesting: ${modelName}`);
            try {
                const m = genAI.getGenerativeModel({ model: modelName });
                const result = await m.generateContent("Hello");
                console.log(`✅ SUCCESS: ${modelName} is working!`);
                console.log("Response:", result.response.text());
                return; // Exit after finding first working one
            } catch (err) {
                console.log(`❌ FAILED: ${modelName}`);
                console.log(`Error: ${err.message.split('\n')[0]}`); // First line only
            }
        }

    } catch (error) {
        console.error("Script Error:", error);
    }
}

listModels();
