const checkRole = (roles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ message: 'Unauthorized' });
        }

        // Extract roles from Realm Access or Resource Access
        // Keycloak typically puts realm roles in realm_access.roles
        // and client roles in resource_access[client_id].roles

        // For this implementation, we will check realm roles first, as they are simpler for a centralized design
        const userRoles = req.user.realm_access?.roles || [];

        // Mock Role injection for test users
        if (req.user.email?.startsWith('clinic_fake_')) {
            userRoles.push('clinic');
        }

        const hasRole = roles.some(role => userRoles.includes(role));

        if (!hasRole) {
            return res.status(403).json({ message: 'Access denied. Insufficient permissions.' });
        }

        next();
    };
};

module.exports = checkRole;
