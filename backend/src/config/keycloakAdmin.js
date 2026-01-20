const KcAdminClient = require('@keycloak/keycloak-admin-client').default;

const kcAdminClient = new KcAdminClient({
    baseUrl: 'http://localhost:8080',
    realmName: 'healthcare-system',
});

const initKeycloakAdmin = async () => {
    try {
        await kcAdminClient.auth({
            grantType: 'client_credentials',
            clientId: process.env.KEYCLOAK_CLIENT_ID,
            clientSecret: process.env.KEYCLOAK_CLIENT_SECRET,
        });
        console.log('✅ Keycloak Admin Client Authenticated');
        return kcAdminClient;
    } catch (error) {
        console.error('❌ Keycloak Admin Authentication Failed:', error.response?.data || error.message);
        throw error;
    }
};

module.exports = { kcAdminClient, initKeycloakAdmin };
