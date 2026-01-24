import { useState, useEffect } from 'react';
import { useAuth } from './auth/AuthContext';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import keycloak from './keycloak';
import RequireAuth from './components/RequireAuth';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import AdminDashboard from './pages/AdminDashboard';
import ClinicDashboard from './pages/ClinicDashboard';
import PatientDashboard from './pages/PatientDashboard';
import ClinicProfile from './pages/ClinicProfile';
import { Toaster } from 'react-hot-toast';
import { SocketProvider } from './context/SocketContext';
import VideoCall from './pages/VideoCall';
import Chat from './pages/Chat';
import NotificationManager from './components/NotificationManager';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();
  if (loading) return <div>Loading...</div>;
  if (!user) return <Navigate to="/" />; // Redirect to home if no user, or let Keycloak handle it
  if (allowedRoles && !allowedRoles.includes(user.role)) return <Navigate to="/" />;
  return children;
};

function App() {
  const { isAuthenticated, user } = useAuth();

  return (
    <BrowserRouter>
      <SocketProvider>
        <NotificationManager />
        <Toaster position="top-right" reverseOrder={false} />
        <Navbar />
        <Routes>
          <Route path="/" element={<Home />} />

          {/* Protected Routes */}
          <Route element={<RequireAuth roles={['admin']} />}>
            <Route path="/admin" element={<AdminDashboard />} />
          </Route>

          <Route element={<RequireAuth roles={['clinic', 'doctor', 'nurse', 'receptionist', 'lab-manager']} />}>
            <Route path="/clinic" element={<ClinicDashboard />} />
            {/* Added /lab-manager route for clinic */}
            <Route path="/lab-manager" element={<ClinicDashboard />} />
          </Route>

          <Route element={<RequireAuth roles={['patient']} />}>
            <Route path="/patient" element={<PatientDashboard />} />
            <Route path="/patient/clinic/:id" element={<ClinicProfile />} />
          </Route>

          {/* Chat Route - Accessible by both Clinic and Patient */}
          <Route element={<RequireAuth roles={['clinic', 'patient']} />}>
            <Route path="/chat" element={<Chat />} />
          </Route>

          {/* Video Call Routes */}
          <Route path="/video-call/:id" element={
            isAuthenticated ? <VideoCall /> : <Navigate to="/" />
          } />

          {/* Catch all */}
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </SocketProvider>
    </BrowserRouter>
  );
}

export default App;
