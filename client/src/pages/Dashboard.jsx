import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

export default function Dashboard() {
  const { user } = useAuth();
  const [boards, setBoards] = useState(null);
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api.listBoards().then((d) => setBoards(d.boards)).catch((e) => setError(e.message));
  }, []);

  const create = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      const { board } = await api.createBoard({ title });
      setBoards([{ ...board, taskCount: 0 }, ...boards]);
      setTitle('');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="container">
      <h1>Hi {user.name.split(' ')[0]} 👋</h1>
      <p className="muted">Your boards</p>
      {error && <div className="error">{error}</div>}

      <div className="board-grid">
        <form className="card board-tile new" onSubmit={create}>
          <input placeholder="New board title…" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
          <button className="btn primary">Create board</button>
        </form>
        {boards === null && <div className="muted">Loading…</div>}
        {boards?.map((b) => (
          <Link key={b._id} to={`/boards/${b._id}`} className="card board-tile">
            <h3>{b.title}</h3>
            {b.description && <p className="muted small">{b.description}</p>}
            <div className="tile-meta small muted">
              <span>{b.taskCount} task{b.taskCount === 1 ? '' : 's'}</span>
              <span>{b.owner._id === user.id ? 'Owner' : `Shared by ${b.owner.name}`}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
