const rateLimit = require('express-rate-limit');

const aiRateLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 15, // Limit each IP to 15 requests per minute (Gemini Free Tier friendly)
    message: {
        message: "AI Busy (Daily Limit Reached). Please try again in a minute."
    },
    standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
    legacyHeaders: false, // Disable the `X-RateLimit-*` headers
    handler: (req, res, next, options) => {
        console.warn(`⚠️ AI Rate Limit Hit: ${req.ip} -> ${req.originalUrl}`);
        res.status(options.statusCode).send(options.message);
    }
});

module.exports = { aiRateLimiter };
