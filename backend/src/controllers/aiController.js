const { GoogleGenerativeAI } = require("@google/generative-ai");
require('dotenv').config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-pro" });

const generateAIPriscription = async (req, res) => {
    try {
        const { caseDescription } = req.body;

        if (!caseDescription) {
            return res.status(400).json({ message: 'Case description is required' });
        }

        console.log(`[AI-LOG] Generating Prescription for Case: "${caseDescription.substring(0, 30)}..."`);

        const prompt = `
        Case Description: "${caseDescription}"
        Generate a JSON prescription with fields: diagnosis, medicines (array of name, dosage, frequency, duration, instructions), notes, suggestedBill (integer).
        Output JSON ONLY.
        `;

        const safeModel = genAI.getGenerativeModel({
            model: "gemini-2.0-flash-exp",
            safetySettings: [
                { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
                { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
                { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
                { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" }
            ]
        });

        const result = await safeModel.generateContent(prompt);
        const response = await result.response;

        // Check if blocked
        if (response.promptFeedback && response.promptFeedback.blockReason) {
            throw new Error(`AI Blocked: ${response.promptFeedback.blockReason}`);
        }

        const text = response.text();
        console.log("[AI-LOG] Raw Response:", text); // Debugging

        // Robust JSON extraction
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            throw new Error("Failed to extract JSON from response");
        }

        const jsonStr = jsonMatch[0];
        const prescriptionData = JSON.parse(jsonStr);

        res.json(prescriptionData);

    } catch (error) {
        console.error("AI Prescription Error:", error);
        if (error.message.includes('429') || error.message.includes('quota')) {
            return res.status(429).json({ message: "AI Busy (Daily Limit Reached)." });
        }
        res.status(500).json({ message: 'Failed to generate prescription' });
    }
};

module.exports = {
    generateAIPriscription
};
