import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

const RequireAuth = ({ roles }) => {
    const { isAuthenticated, user, roles: userRoles } = useAuth();
    const location = useLocation();

    if (!isAuthenticated) {
        return <Navigate to="/" state={{ from: location }} replace />;
    }

    console.log("DEBUG: Auth Check - Found Roles:", JSON.stringify(userRoles));
    console.log("DEBUG: Auth Check - Waiting for Role:", JSON.stringify(roles));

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
