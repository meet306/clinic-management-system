import { createContext, useContext, useState, useEffect } from 'react';
import keycloak from '../keycloak';
import api from '../api/axios';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [isInitialized, setIsInitialized] = useState(false);
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(null);

    useEffect(() => {
        const initKeycloak = async () => {
            try {
                const authenticated = await keycloak.init({
                    onLoad: 'login-required',
                    pkceMethod: 'S256',
                    checkLoginIframe: false
                });

                setIsAuthenticated(authenticated);
                if (authenticated) {
                    setToken(keycloak.token);

                    // 1. Initial roles from Keycloak
                    const currentRoles = [...(keycloak.realmAccess?.roles || [])];

                    // 2. Fetch database-derived role (Staff, Clinic, Patient)
                    // We import 'api' here inside to avoid circular deps if any but let's check top-level imports
                    try {
                        const { data } = await api.get('/auth/me');
                        if (data.role && !currentRoles.includes(data.role)) {
                            currentRoles.push(data.role);
                        }
                        // Also merge clinical/patient profile data if needed
                        setUser({
                            name: keycloak.tokenParsed?.name,
                            email: keycloak.tokenParsed?.email,
                            username: keycloak.tokenParsed?.preferred_username,
                            sub: keycloak.tokenParsed?.sub,
                            roles: currentRoles,
                            dbProfile: data.profile,
                            dbType: data.type
                        });
                    } catch (err) {
                        console.error("DB Profile fetch failed", err);
                        // Fallback to Keycloak roles
                        setUser({
                            name: keycloak.tokenParsed?.name,
                            email: keycloak.tokenParsed?.email,
                            username: keycloak.tokenParsed?.preferred_username,
                            sub: keycloak.tokenParsed?.sub,
                            roles: currentRoles
                        });
                    }
                }
            } catch (error) {
                console.error("Keycloak initialization failed", error);
            } finally {
                setIsInitialized(true);
            }
        };

        if (!keycloak.didInitialize) {
            initKeycloak();
        }
    }, []);

    const login = () => keycloak.login();
    const logout = () => keycloak.logout();

    if (!isInitialized) {
        return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>Loading...</div>;
    }

    return (
        <AuthContext.Provider value={{ isAuthenticated, user, token, login, logout, roles: user?.roles || [] }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
};
