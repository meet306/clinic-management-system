
async function testConnectivity() {
    console.log("--- Connectivity Test (Native Fetch) ---");

    // 1. DNS Resolution
    const dns = require('dns');
    try {
        console.log("Resolving generativelanguage.googleapis.com...");
        const addresses = await dns.promises.resolve('generativelanguage.googleapis.com');
        console.log("DNS OK:", addresses);
    } catch (err) {
        console.error("DNS Failed:", err.message);
    }

    // 2. HTTPS Request (Native Fetch)
    try {
        console.log("\nFetching Google API status...");
        // This request doesn't auth, so we expect a 404 or similar, but NOT a connection error.
        const res = await fetch('https://generativelanguage.googleapis.com');
        console.log("Fetch Status:", res.status);
        console.log("Fetch Text:", (await res.text()).substring(0, 100)); // Show beginning of response
        console.log("Fetch OK - Server Reached");
    } catch (err) {
        console.error("Fetch Failed:", err.message);
        if (err.cause) console.error("Cause:", err.cause);
    }

    console.log("\n--- End Test ---");
}

testConnectivity();
