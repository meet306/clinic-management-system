const jwt = require('jsonwebtoken');
const jwksClient = require('jwks-rsa');

const client = jwksClient({
    jwksUri: `${process.env.KEYCLOAK_REALM_URL}/protocol/openid-connect/certs`
});

const getKey = (header, callback) => {
    client.getSigningKey(header.kid, (err, key) => {
        if (err) {
            console.error("Error getting signing key:", err);
            return callback(err, null);
        }
        const signingKey = key.getPublicKey();
        callback(null, signingKey);
    });
};

const verifyToken = (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];

    if (!token) {
        return res.status(401).json({ message: 'Access denied. No token provided.' });
    }

    jwt.verify(token, getKey, { algorithms: ['RS256'] }, (err, decoded) => {
        if (err) {
            console.error("Token verification failed:", err.message);
            return res.status(401).json({ message: 'Invalid token.' });
        }
        req.user = decoded;
        next();
    });
};

module.exports = verifyToken;
