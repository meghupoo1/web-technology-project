import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const PrivateRoute = ({ children }) => {
  const { isAuthenticated, user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Allow profile-setup page to render even if profile is not completed
  if (location.pathname === '/profile-setup') {
    return children;
  }

  // For other routes, redirect to profile-setup if profile is not completed
  if (user && !user.profileCompleted) {
    return <Navigate to="/profile-setup" replace />;
  }

  return children;
};

export default PrivateRoute;

