import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  return (
    <header className="navbar">
      <Link to="/" className="brand">
        <span className="logo">▦</span> TaskFlow
      </Link>
      {user && (
        <div className="nav-right">
          <span className="avatar" title={user.email}>{user.name[0].toUpperCase()}</span>
          <span className="muted hide-sm">{user.name}</span>
          <button className="btn ghost" onClick={logout}>Log out</button>
        </div>
      )}
    </header>
  );
}
