const { GoogleGenerativeAI } = require("@google/generative-ai");
require('dotenv').config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function testControllerLogic() {
    console.log("--- Simulating Controller Logic ---");
    try {
        const safeModel = genAI.getGenerativeModel({
            model: "gemini-pro",
            safetySettings: [
                { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
                { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
                { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
                { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" }
            ]
        });

        const prompt = `
        Case Description: "patient has some feaver..."
        Generate a JSON prescription.
        Output JSON ONLY.
        `;

        console.log("Sending request...");
        const result = await safeModel.generateContent(prompt);
        const response = await result.response;

        console.log("Prompt Feedback:", response.promptFeedback);
        console.log("Candidates:", JSON.stringify(response.candidates, null, 2));

        if (response.promptFeedback?.blockReason) {
            console.error(`Blocked: ${response.promptFeedback.blockReason}`);
            return;
        }

        const text = response.text();
        console.log("Text:", text);

    } catch (error) {
        console.error("Test Failed:", error);
    }
}

testControllerLogic();
