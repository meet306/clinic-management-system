import axios from 'axios';
import keycloak from '../keycloak';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
});

api.interceptors.request.use(
    async (config) => {
        // If authenticated, check if token needs refresh
        if (keycloak.authenticated) {
            try {
                // Returns promise that resolves to true if refined, false if not needed
                // "30" means refresh if it expires within 30 seconds
                await keycloak.updateToken(30);
            } catch (error) {
                console.error("Failed to refresh token", error);
                // If refresh fails, session is invalid -> login again
                keycloak.login();
            }
        }

        if (keycloak.token) {
            config.headers.Authorization = `Bearer ${keycloak.token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

export default api;
