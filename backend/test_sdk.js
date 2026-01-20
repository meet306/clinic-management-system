const { GoogleGenerativeAI } = require("@google/generative-ai");
require('dotenv').config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-pro" });

async function testSDK() {
    console.log("--- Testing Gemini SDK directly ---");
    try {
        const prompt = "Diagnose: fever, cough. JSON output.";
        console.log(`Sending prompt: "${prompt}"`);

        const result = await model.generateContent(prompt);
        const response = await result.response;
        console.log("Response received!");
        console.log(response.text());

    } catch (error) {
        console.error("SDK Test Failed:", error);
        console.error("Cause:", error.cause);
    }
    console.log("--- End SDK Test ---");
}

testSDK();
