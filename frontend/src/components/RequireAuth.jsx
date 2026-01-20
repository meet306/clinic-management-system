
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import keycloak from '../keycloak';
// Since I didn't install @react-keycloak/web, I'll use raw keycloak-js and a manual Context or just prop drilling/state.
// Better: Generic implementation using state.

import { useState, useEffect } from 'react';

const RequireAuth = ({ roles }) => {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [isInitialized, setIsInitialized] = useState(false);
    const location = useLocation();

    useEffect(() => {
        if (!keycloak.authenticated) {
            // If not authenticated, we might want to redirect to login or show loading
            // Usually index.js handles init. But here we check status.
        }
    }, []);

    // Actually, standard Keycloak React integration involves wrapping App in a provider.
    // I will create a simpler version where we assume App initializes Keycloak.

    if (!keycloak.authenticated) {
        return <Navigate to="/" state={{ from: location }} replace />;
    }

    // Extract all possible roles (Realm + Client specific)
    const realmRoles = keycloak.realmAccess?.roles || [];
    const clientRoles = keycloak.resourceAccess?.['frontend-app']?.roles || [];
    const userRoles = [...new Set([...realmRoles, ...clientRoles])];

    console.log("DEBUG: Auth Check - Found Roles:", userRoles);
    console.log("DEBUG: Auth Check - Waiting for Role:", roles);

    const hasRole = roles.some(role => {
        // Case-insensitive check to be safe
        return userRoles.some(uRole => uRole.toLowerCase() === role.toLowerCase());
    });

    if (roles.length > 0 && !hasRole) {
        console.warn("DEBUG: Access Denied. Redirecting to /unauthorized");
        return <Navigate to="/unauthorized" state={{ from: location, requiredRoles: roles, userRoles: userRoles }} replace />;
    }

    return <Outlet />;
};

export default RequireAuth;
