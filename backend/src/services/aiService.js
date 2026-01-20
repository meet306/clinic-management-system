const { GoogleGenerativeAI } = require("@google/generative-ai");
require('dotenv').config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({
    model: "gemini-2.0-flash-exp",
    safetySettings: [
        { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" }
    ]
});

// Simple in-memory cache
const insightCache = new Map();
const patientInsightCache = new Map();
const CACHE_TTL = 60 * 60 * 1000; // 1 hour

const generateClinicInsight = async (clinicId, stats) => {
    // Generate a simple hash of the stats to detect changes
    const statsHash = JSON.stringify(stats);
    const cached = insightCache.get(clinicId);
    const now = Date.now();

    // Serve cache ONLY if valid AND stats haven't changed
    if (cached && cached.statsHash === statsHash && (now - cached.timestamp < CACHE_TTL)) {
        console.log(`[AI-LOG] Serving Clinic Insight from Cache: ${clinicId}`);
        return cached.text;
    }

    try {
        console.log(`[AI-LOG] Calling Gemini for Clinic Insight: ${clinicId}`);
        const prompt = `
        You are a smart clinic assistant. Analyze these daily statistics for a medical clinic and provide ONE short, actionable business or operational insight (max 2 sentences).
        
        Statistics:
        ${JSON.stringify(stats)}
        
        Focus on patient satisfaction, revenue opportunities, or efficiency.
        `;

        const result = await model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();

        insightCache.set(clinicId, {
            text,
            timestamp: now,
            statsHash
        });

        return text;
    } catch (error) {
        console.error("AI Insight Error:", error);
        if (error.message.includes('429') || error.message.includes('quota')) {
            return "AI Busy (Daily Limit Reached). Check back tomorrow!";
        }
        return "Unable to generate insight at this time.";
    }
};

const generatePatientHealthInsight = async (patientId, medicalHistory) => {
    // Hash history to valid cache
    const historyHash = JSON.stringify(medicalHistory);
    const cached = patientInsightCache.get(patientId);
    const now = Date.now();

    if (cached && cached.historyHash === historyHash && (now - cached.timestamp < CACHE_TTL)) {
        console.log(`[AI-LOG] Serving Patient Insight from Cache: ${patientId}`);
        return cached.text;
    }

    try {
        console.log(`[AI-LOG] Calling Gemini for Patient Health Insight: ${patientId}`);
        const prompt = `
        You are a helpful medical assistant. Based on the following patient medical history, provide a supportive, 1-paragraph summary of their health status and 2 simple general wellness tips.
        
        Medical History:
        ${JSON.stringify(medicalHistory)}
        
        Tone: Empathetic, professional, and clear.
        Disclaimer: Start with "Based on your records..." and end with "Always consult your doctor for medical advice."
        `;

        const result = await model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();

        patientInsightCache.set(patientId, {
            text,
            timestamp: now,
            historyHash
        });

        return text;

    } catch (error) {
        console.error("Patient AI Insight Error:", error);
        if (error.message.includes('429') || error.message.includes('quota')) {
            return "AI Health Assistant is currently busy. Please try again later.";
        }
        return "Health insight temporarily unavailable.";
    }
};

const chatWithPatientAI = async (patientId, question, historyContext) => {
    try {
        const prompt = `
        You are a compassionate medical AI assistant for a patient portal.
        
        Context (Patient Medical History):
        ${historyContext}

        Patient Question: "${question}"
 
        Provide a short, clear, and safe answer (under 50 words).
        If the question is serious, advise consulting a doctor.
        Tone: Friendly and professional.
        `;


        console.log(`[AI-LOG] Calling Gemini for Patient Chat: ${patientId} | Question: "${question.substring(0, 30)}..."`);
        const result = await model.generateContent(prompt);
        const response = await result.response;
        console.log("Gemini AI response received successfully");
        return response.text();
    } catch (error) {
        console.error("AI Chat Error:", error);
        if (error.message.includes('429') || error.message.includes('quota')) {
            throw new Error("AI Busy (Daily limit reached). Please try again soon.");
        }
        throw new Error("I'm having trouble connecting right now. Please try again.");
    }
};

module.exports = {
    generateClinicInsight,
    generatePatientHealthInsight,
    chatWithPatientAI
};
