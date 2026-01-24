const { redisClient } = require('../config/redis');

/**
 * Get data from cache or set it if it doesn't exist
 * @param {string} key - Cache key
 * @param {function} cb - Callback to fetch data if cache miss
 * @param {number} ttl - Time to live in seconds (default 1 hour)
 */
const getOrSetCache = async (key, cb, ttl = 3600) => {
    try {
        if (!redisClient.isOpen) {
            return await cb();
        }

        const cachedData = await redisClient.get(key);
        if (cachedData) {
            console.log(`🚀 Cache Hit: ${key}`);
            return JSON.parse(cachedData);
        }

        console.log(`🐢 Cache Miss: ${key}`);
        const freshData = await cb();
        await redisClient.setEx(key, ttl, JSON.stringify(freshData));
        return freshData;
    } catch (error) {
        console.error('Redis Cache Error:', error);
        return await cb(); // Fallback to DB on Redis error
    }
};

const invalidateCache = async (key) => {
    try {
        if (redisClient.isOpen) {
            await redisClient.del(key);
            console.log(`🗑️ Cache Invalidated: ${key}`);
        }
    } catch (error) {
        console.error('Redis Invalidation Error:', error);
    }
};

module.exports = { getOrSetCache, invalidateCache };
