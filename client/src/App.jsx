import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import AuthPage from './pages/AuthPage.jsx';
import CodeReview from './pages/CodeReview.jsx';
import Repositories from './pages/Repositories.jsx';
import Dashboard from './pages/Dashboard.jsx';

// signedIn = true guards private pages; false keeps logged-in users off login/register.
function Guard({ signedIn }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="p-6">Loading…</p>;
  if (Boolean(user) === signedIn) return <Outlet />;
  return <Navigate to={signedIn ? '/login' : '/dashboard'} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Guard signedIn={false} />}>
            <Route path="/login" element={<AuthPage key="login" mode="login" />} />
            <Route path="/register" element={<AuthPage key="register" mode="register" />} />
          </Route>
          <Route element={<Guard signedIn />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/review" element={<CodeReview />} />
            <Route path="/repositories" element={<Repositories />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
