class MockKeycloak {
    constructor(config) {
        this.config = config;
        this.authenticated = false;
        this.token = "mock-token";
        this.tokenParsed = {
            preferred_username: "demo_admin",
            sub: "mock-user-id"
        };
        this.realmAccess = {
            roles: ['admin', 'clinic', 'patient'] // Default to superuser for demo
        };
    }

    init({ onLoad }) {
        console.warn("⚠️ RUNNING IN MOCK AUTH MODE");
        return new Promise((resolve) => {
            // Simulate checking for existing session
            const hasSession = localStorage.getItem('mock_auth_session');
            if (hasSession) {
                this.authenticated = true;
                this.restoreSession();
            } else if (onLoad === 'login-required') {
                // In real Keycloak, this redirects. In mock, we can just resolve false 
                // or auto-login if we like. Let's resolve false so they see Home page.
                this.authenticated = false;
            }
            setTimeout(() => resolve(this.authenticated), 500);
        });
    }

    login() {
        this.authenticated = true;
        this.restoreSession(); // Set default roles
        localStorage.setItem('mock_auth_session', 'true');
        window.location.reload();
    }

    logout() {
        this.authenticated = false;
        this.realmAccess = { roles: [] };
        localStorage.removeItem('mock_auth_session');
        localStorage.removeItem('mock_role');
        window.location.reload();
    }

    updateToken() {
        return Promise.resolve(true);
    }

    hasRealmRole(role) {
        return this.realmAccess.roles.includes(role);
    }

    // Helper for demo to switch roles
    setRole(role) {
        localStorage.setItem('mock_role', role);
        this.restoreSession();
        window.location.reload();
    }

    restoreSession() {
        const role = localStorage.getItem('mock_role') || 'admin';
        this.realmAccess = { roles: [role] };
        this.tokenParsed.preferred_username = `demo_${role}`;
    }
}

export default MockKeycloak;
