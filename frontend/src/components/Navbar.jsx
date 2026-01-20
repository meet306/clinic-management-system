import { Link } from 'react-router-dom';
import keycloak from '../keycloak';

const Navbar = () => {
    const realmRoles = keycloak.realmAccess?.roles || [];
    const clientRoles = keycloak.resourceAccess?.['frontend-app']?.roles || [];
    const roles = [...new Set([...realmRoles, ...clientRoles])].map(r => r.toLowerCase());

    const isAdmin = roles.includes('admin');
    const isClinic = roles.includes('clinic');
    const isPatient = roles.includes('patient');

    const getDashboardLink = () => {
        return (
            <>
                <Link to="/admin" style={linkStyle}>Admin Panel</Link>
                <Link to="/patient" style={linkStyle}>My Health Portal</Link>
                <Link to="/clinic" style={linkStyle}>Clinic Dashboard</Link>
            </>
        );
    };

    return (
        <nav style={navStyle}>
            <div style={{ display: 'flex', alignItems: 'center' }}>
                <Link to="/" style={{ ...linkStyle, fontWeight: 'bold', fontSize: '1.2rem', color: '#4f46e5' }}>🏥 HealthConnect</Link>
                {keycloak.authenticated && getDashboardLink()}
            </div>
            <div>
                {keycloak.authenticated ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <span style={{ fontSize: '0.9rem', color: '#64748b' }}>{keycloak.tokenParsed?.preferred_username}</span>
                        <button onClick={() => keycloak.logout()} style={logoutButtonStyle}>Logout</button>
                    </div>
                ) : (
                    <button onClick={() => keycloak.login()} style={loginButtonStyle}>Login</button>
                )}
            </div>
        </nav>
    );
};

const navStyle = {
    padding: '0.75rem 2rem',
    background: 'white',
    borderBottom: '1px solid #e2e8f0',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    position: 'sticky',
    top: 0,
    zIndex: 100,
    boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.1)'
};

const linkStyle = {
    marginLeft: '1.5rem',
    color: '#475569',
    fontWeight: '500'
};

const loginButtonStyle = {
    background: '#4f46e5',
    color: 'white',
    padding: '0.5rem 1.25rem',
    borderRadius: '6px'
};

const logoutButtonStyle = {
    background: '#f1f5f9',
    color: '#475569',
    border: '1px solid #e2e8f0',
    padding: '0.5rem 1rem',
    borderRadius: '6px'
};

export default Navbar;
