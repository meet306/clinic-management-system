import Keycloak from 'keycloak-js';
import MockKeycloak from './auth/MockKeycloak';

const USE_MOCK = false; // Toggle this to false to use real Keycloak

const keycloakConfig = {
    url: import.meta.env.VITE_KEYCLOAK_URL || 'http://localhost:8080/',
    realm: import.meta.env.VITE_KEYCLOAK_REALM || 'healthcare-system',
    clientId: import.meta.env.VITE_KEYCLOAK_CLIENT || 'frontend-app',
};

// Export either real or mock based on flag
const keycloak = USE_MOCK ? new MockKeycloak(keycloakConfig) : new Keycloak(keycloakConfig);

export default keycloak;
