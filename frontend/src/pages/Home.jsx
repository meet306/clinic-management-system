import { Link } from 'react-router-dom';
import { Heart, Shield, Activity, Lock } from 'lucide-react';
import keycloak from '../keycloak';

const Home = () => {
    return (
        <div style={containerStyle}>
            <section style={heroStyle}>
                <div style={heroContentStyle}>
                    <h1 style={titleStyle}>The Future of <span style={{ color: '#4f46e5' }}>Connected</span> Healthcare</h1>
                    <p style={subtitleStyle}>A secure, multi-tenant clinical cloud for patients, clinics, and administrators. Manage health data with zero friction.</p>

                    {!keycloak.authenticated ? (
                        <button onClick={() => keycloak.login()} style={ctaButtonStyle}>Access Health Cloud</button>
                    ) : (
                        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
                            <Link to="/clinic" style={secondaryButtonStyle}>Clinic Node</Link>
                            <Link to="/patient" style={ctaButtonStyle}>Patient Portal</Link>
                            <Link to="/admin" style={secondaryButtonStyle}>Network Admin</Link>
                        </div>
                    )}
                </div>
            </section>

            <section style={featureGridStyle}>
                <div style={featureCardStyle}>
                    <Shield size={32} color="#4f46e5" />
                    <h3>Secure Identity</h3>
                    <p>Powered by Keycloak for military-grade SSO and identity management.</p>
                </div>
                <div style={featureCardStyle}>
                    <Activity size={32} color="#10b981" />
                    <h3>Real-time Sync</h3>
                    <p>Clinical encounters and prescriptions synced across nodes instantly.</p>
                </div>
                <div style={featureCardStyle}>
                    <Lock size={32} color="#f59e0b" />
                    <h3>Data Isolation</h3>
                    <p>Strict multi-tenancy ensures clinic data remains private and secure.</p>
                </div>
            </section>
        </div>
    );
};

const containerStyle = {
    minHeight: '100vh',
    background: 'white'
};

const heroStyle = {
    padding: '8rem 2rem',
    textAlign: 'center',
    background: 'linear-gradient(to bottom, #f5f3ff, white)'
};

const heroContentStyle = {
    maxWidth: '800px',
    margin: '0 auto'
};

const titleStyle = {
    fontSize: '4rem',
    fontWeight: '800',
    color: '#1e293b',
    marginBottom: '1.5rem',
    lineHeight: 1.1
};

const subtitleStyle = {
    fontSize: '1.25rem',
    color: '#64748b',
    marginBottom: '3rem',
    lineHeight: 1.6
};

const ctaButtonStyle = {
    background: '#4f46e5',
    color: 'white',
    padding: '1rem 2rem',
    borderRadius: '12px',
    fontSize: '1.1rem',
    fontWeight: '600',
    boxShadow: '0 10px 15px -3px rgba(79, 70, 229, 0.4)'
};

const secondaryButtonStyle = {
    background: 'white',
    color: '#4f46e5',
    padding: '1rem 2rem',
    borderRadius: '12px',
    fontSize: '1.1rem',
    fontWeight: '600',
    border: '1px solid #e2e8f0',
    textDecoration: 'none'
};

const featureGridStyle = {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    gap: '2rem',
    padding: '4rem 2rem',
    maxWidth: '1200px',
    margin: '0 auto'
};

const featureCardStyle = {
    padding: '2rem',
    borderRadius: '20px',
    border: '1px solid #f1f5f9',
    textAlign: 'center',
    background: 'white',
    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)'
};

export default Home;
