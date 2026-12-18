import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import useSlowHint, { WAKING_UP } from './hooks/useSlowHint';
import Navbar from './components/Navbar';
import AuthPage from './pages/AuthPage';
import Dashboard from './pages/Dashboard';
import BoardPage from './pages/BoardPage';

function Protected({ children }) {
  const { user, loading } = useAuth();
  const slow = useSlowHint(loading);
  if (loading) {
    return (
      <div className="center muted">
        <div>Loading…{slow && <p className="notice" role="status">{WAKING_UP}</p>}</div>
      </div>
    );
  }
  return user ? children : <Navigate to="/login" replace />;
}

function GuestOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user ? <Navigate to="/" replace /> : children;
}

export default function App() {
  return (
    <>
      <Navbar />
      <main>
        <Routes>
          <Route path="/login" element={<GuestOnly><AuthPage mode="login" /></GuestOnly>} />
          <Route path="/register" element={<GuestOnly><AuthPage mode="register" /></GuestOnly>} />
          <Route path="/" element={<Protected><Dashboard /></Protected>} />
          <Route path="/boards/:id" element={<Protected><BoardPage /></Protected>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}
