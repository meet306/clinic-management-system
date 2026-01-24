const Staff = require('../models/Staff');
const { ROLE_PERMISSIONS } = require('../config/permissions');

// Keep existing checkRole for backward compatibility or simple role checks
const checkRole = (roles) => {
    return async (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ message: 'Unauthorized' });
        }

        // Extract roles from Realm Access
        const userRoles = req.user.realm_access?.roles || [];

        // Mock Role injection for test users
        if (req.user.email?.startsWith('clinic_fake_')) {
            userRoles.push('clinic');
        }

        // DATABASE ROLE INJECTION
        // If the user matches a record in our Staff collection, grant them that role.
        try {
            const staffMember = await Staff.findOne({ keycloakId: req.user.sub });
            if (staffMember && staffMember.role) {
                userRoles.push(staffMember.role);
                // Also attach to req for controllers to use
                req.staffProfile = staffMember;
            }
        } catch (err) {
            console.error("Role Middleware DB Error:", err);
            // Continue with existing roles if DB fails
        }

        // Attach resolved roles to request object for use in checkPermission
        req.userRoles = userRoles;

        const hasRole = roles.some(role => userRoles.includes(role));

        if (!hasRole) {
            return res.status(403).json({ message: 'Access denied. Insufficient permissions.' });
        }

        next();
    };
};

const checkPermission = (requiredPermission) => {
    return async (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ message: 'Unauthorized' });
        }

        // 1. Resolve Roles (reuse logic or rely on checkRole to have run?)
        // To be safe and independent, we verify roles here too if not already attached
        let userRoles = req.userRoles;

        if (!userRoles) {
            userRoles = req.user.realm_access?.roles || [];
            if (req.user.email?.startsWith('clinic_fake_')) {
                userRoles.push('clinic');
            }
            try {
                const staffMember = await Staff.findOne({ keycloakId: req.user.sub });
                if (staffMember && staffMember.role) {
                    userRoles.push(staffMember.role);
                    req.staffProfile = staffMember;
                }
            } catch (err) {
                console.error("Permission Middleware DB Error:", err);
            }
            req.userRoles = userRoles;
        }

        // 2. Check Permissions
        let hasPermission = false;

        // Iterate through user's roles and check if any role grants the required permission
        for (const role of userRoles) {
            const permissions = ROLE_PERMISSIONS[role];
            if (permissions && permissions.includes(requiredPermission)) {
                hasPermission = true;
                break;
            }
        }

        if (!hasPermission) {
            console.warn(`User ${req.user.email} (Roles: ${userRoles}) tried to access ${requiredPermission} but failed.`);
            return res.status(403).json({ message: `Access denied. Requires permission: ${requiredPermission}` });
        }

        next();
    };
};

module.exports = { checkRole, checkPermission };
