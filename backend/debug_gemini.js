const { GoogleGenerativeAI } = require("@google/generative-ai");
require('dotenv').config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// List of models to try
const models = [
    "gemini-2.0-flash",
    "gemini-2.0-flash-exp",
    "gemini-2.5-flash",
    "gemini-1.5-flash",
    "gemini-flash-latest"
];

async function findWorkingModel() {
    console.log("--- Starting Gemini Model Connectivity Test ---");
    console.log("Using API Key starting with:", process.env.GEMINI_API_KEY ? process.env.GEMINI_API_KEY.substring(0, 8) + "..." : "MISSING");

    for (const modelName of models) {
        try {
            process.stdout.write(`Testing ${modelName}... `);
            const model = genAI.getGenerativeModel({ model: modelName });
            const result = await model.generateContent("Respond with 'OK'");
            const response = await result.response;
            console.log(`✅ SUCCESS! Response: ${response.text().trim()}`);
            console.log(`\nFound working model: ${modelName}`);
            return modelName;
        } catch (err) {
            console.log(`❌ FAILED. Error: ${err.message.split('\n')[0]}`);
        }
    }

    console.log("\n--- Troubleshooting Tips ---");
    console.log("1. Ensure your API Key is valid and 'Generative Language API' is enabled in Google Cloud/AI Studio.");
    console.log("2. Some models might not be available in your region yet.");
    return null;
}

findWorkingModel().then(workingModel => {
    if (workingModel) {
        console.log(`\nACTION REQUIRED: Update aiController.js to use "${workingModel}"`);
    }
    process.exit(0);
});
