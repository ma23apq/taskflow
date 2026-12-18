import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import useSlowHint, { WAKING_UP } from '../hooks/useSlowHint';

export default function AuthPage({ mode }) {
  const isLogin = mode === 'login';
  const { login, register } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const slow = useSlowHint(busy);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (isLogin) await login({ email: form.email, password: form.password });
      else await register(form);
    } catch (err) {
      setError(err.details?.[0]?.message || err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <form className="card auth-card" onSubmit={onSubmit}>
        <h1>{isLogin ? 'Welcome back' : 'Create your account'}</h1>
        <p className="muted">{isLogin ? 'Log in to your boards.' : 'Start organizing work in minutes.'}</p>
        {!isLogin && (
          <label>Name<input name="name" value={form.name} onChange={onChange} required minLength={2} /></label>
        )}
        <label>Email<input name="email" type="email" value={form.email} onChange={onChange} required /></label>
        <label>
          Password
          <input name="password" type="password" value={form.password} onChange={onChange} required minLength={isLogin ? 1 : 8} />
        </label>
        {error && <div className="error">{error}</div>}
        {slow && <div className="notice" role="status">{WAKING_UP}</div>}
        <button className="btn primary" disabled={busy}>{busy ? 'Please wait…' : isLogin ? 'Log in' : 'Sign up'}</button>
        <p className="muted small">
          {isLogin ? <>No account? <Link to="/register">Sign up</Link></> : <>Have an account? <Link to="/login">Log in</Link></>}
        </p>
      </form>
    </div>
  );
}
