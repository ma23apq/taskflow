import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import Column from '../components/Column';
import TaskModal from '../components/TaskModal';
import useBoardRealtime, { upsert } from '../hooks/useBoardRealtime';

export default function BoardPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [board, setBoard] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [error, setError] = useState('');
  const [modalTask, setModalTask] = useState(null);
  const [filters, setFilters] = useState({ q: '', priority: '', mine: false });
  const [memberEmail, setMemberEmail] = useState('');
  const [showMembers, setShowMembers] = useState(false);
  const dragged = useRef(null);

  const load = useCallback(() => {
    api.getBoard(id)
      .then(({ board, tasks }) => { setBoard(board); setTasks(tasks); })
      .catch((e) => setError(e.message));
  }, [id]);

  useEffect(load, [load]);

  const flash = (err) => { setError(err.message); setTimeout(() => setError(''), 4000); };

  const { online, connected } = useBoardRealtime(id, {
    setBoard,
    setTasks,
    reload: load,
    onRemoved: (message) => { alert(message); navigate('/'); },
  });

  const members = useMemo(() => (board ? [board.owner, ...board.members] : []), [board]);
  const isOwner = board && board.owner._id === user.id;

  const visibleTasks = useMemo(() => {
    const q = filters.q.toLowerCase();
    return tasks.filter((t) =>
      (!q || t.title.toLowerCase().includes(q) || t.description?.toLowerCase().includes(q) ||
        t.labels?.some((l) => l.toLowerCase().includes(q))) &&
      (!filters.priority || t.priority === filters.priority) &&
      (!filters.mine || t.assignee?._id === user.id)
    );
  }, [tasks, filters, user.id]);

  const tasksFor = (colId) => visibleTasks.filter((t) => t.column === colId).sort((a, b) => a.order - b.order);

  // ---- drag & drop (optimistic) ----
  const onDragStart = (e, task) => {
    dragged.current = task;
    e.dataTransfer.effectAllowed = 'move';
  };

  const onDrop = async (columnId, index) => {
    const task = dragged.current;
    dragged.current = null;
    if (!task) return;

    const prev = tasks;
    const target = tasks.filter((t) => t.column === columnId && t._id !== task._id).sort((a, b) => a.order - b.order);
    target.splice(index, 0, { ...task, column: columnId });
    const reordered = new Map(target.map((t, i) => [t._id, { ...t, order: i }]));
    setTasks(tasks.map((t) => reordered.get(t._id) || t));

    try {
      await api.moveTask(id, task._id, { column: columnId, order: index });
    } catch (err) {
      setTasks(prev);
      flash(err);
    }
  };

  // ---- tasks ----
  const saveTask = async (data) => {
    if (modalTask._id) {
      const { task } = await api.updateTask(id, modalTask._id, data);
      setTasks((ts) => upsert(ts, task));
    } else {
      const { task } = await api.createTask(id, { ...data, column: modalTask.column });
      setTasks((ts) => upsert(ts, task));
    }
    setModalTask(null);
  };

  const deleteTask = async () => {
    if (!confirm('Delete this task?')) return;
    await api.deleteTask(id, modalTask._id).catch(flash);
    setTasks((ts) => ts.filter((t) => t._id !== modalTask._id));
    setModalTask(null);
  };

  // ---- columns ----
  const addColumn = async () => {
    const title = prompt('Column title');
    if (!title?.trim()) return;
    try {
      const { column } = await api.addColumn(id, title.trim());
      setBoard((b) => ({ ...b, columns: [...b.columns, column] }));
    } catch (err) { flash(err); }
  };

  const renameColumn = async (colId, title) => {
    try {
      await api.renameColumn(id, colId, title);
      setBoard((b) => ({ ...b, columns: b.columns.map((c) => (c._id === colId ? { ...c, title } : c)) }));
    } catch (err) { flash(err); }
  };

  const deleteColumn = async (colId) => {
    if (!confirm('Delete this column?')) return;
    try {
      await api.deleteColumn(id, colId);
      setBoard((b) => ({ ...b, columns: b.columns.filter((c) => c._id !== colId) }));
    } catch (err) { flash(err); }
  };

  // ---- board & members ----
  const deleteBoard = async () => {
    if (!confirm(`Delete "${board.title}" and all its tasks?`)) return;
    try { await api.deleteBoard(id); navigate('/'); } catch (err) { flash(err); }
  };

  const addMember = async (e) => {
    e.preventDefault();
    try {
      const { board: updated } = await api.addMember(id, memberEmail);
      setBoard(updated);
      setMemberEmail('');
    } catch (err) { flash(err); }
  };

  const removeMember = async (userId) => {
    try {
      const { board: updated } = await api.removeMember(id, userId);
      setBoard(updated);
      load();
    } catch (err) { flash(err); }
  };

  if (!board) return <div className="center">{error ? <div className="error">{error}</div> : <span className="muted">Loading…</span>}</div>;

  return (
    <div className="board-page">
      <div className="board-bar">
        <div>
          <h1>{board.title}</h1>
          {board.description && <p className="muted small">{board.description}</p>}
        </div>
        <div className="toolbar">
          <div className="presence" title={connected ? 'Live: changes appear instantly' : 'Reconnecting…'}>
            <span className={`live-dot ${connected ? 'on' : ''}`} />
            {online.map((u) => (
              <span key={u.id} className="avatar sm" title={`${u.name}${u.id === user.id ? ' (you)' : ''} is viewing`}>
                {u.name[0].toUpperCase()}
              </span>
            ))}
          </div>
          <input placeholder="Search tasks…" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
          <select value={filters.priority} onChange={(e) => setFilters({ ...filters, priority: e.target.value })}>
            <option value="">All priorities</option><option value="high">High</option>
            <option value="medium">Medium</option><option value="low">Low</option>
          </select>
          <label className="check"><input type="checkbox" checked={filters.mine}
            onChange={(e) => setFilters({ ...filters, mine: e.target.checked })} /> My tasks</label>
          <button className="btn ghost" onClick={() => setShowMembers(!showMembers)}>👥 {members.length}</button>
          {isOwner && <button className="btn danger ghost" onClick={deleteBoard}>Delete board</button>}
        </div>
      </div>

      {showMembers && (
        <div className="card members">
          <ul>
            {members.map((m) => (
              <li key={m._id}>
                <span className="avatar sm">{m.name[0].toUpperCase()}</span> {m.name} <span className="muted small">{m.email}</span>
                {m._id === board.owner._id ? <span className="pill low">owner</span>
                  : isOwner && <button className="icon-btn" onClick={() => removeMember(m._id)}>✕</button>}
              </li>
            ))}
          </ul>
          {isOwner && (
            <form onSubmit={addMember} className="row">
              <input type="email" placeholder="Invite by email (must have an account)" value={memberEmail}
                onChange={(e) => setMemberEmail(e.target.value)} required />
              <button className="btn primary">Invite</button>
            </form>
          )}
        </div>
      )}

      {error && <div className="error toast">{error}</div>}

      <div className="columns">
        {board.columns.map((col) => (
          <Column key={col._id} column={col} tasks={tasksFor(col._id)}
            onDrop={onDrop} onDragStart={onDragStart}
            onOpenTask={setModalTask} onAddTask={(column) => setModalTask({ column })}
            onRename={renameColumn} onDelete={deleteColumn} />
        ))}
        <button className="add-column" onClick={addColumn}>+ Add column</button>
      </div>

      {modalTask && (
        <TaskModal task={modalTask} members={members} onSave={saveTask}
          boardId={id} isBoardOwner={isOwner}
          onCommentCount={(taskId, delta) => setTasks((ts) => ts.map((t) =>
            (t._id === taskId ? { ...t, commentCount: Math.max(0, (t.commentCount || 0) + delta) } : t)))}
          onDelete={deleteTask} onClose={() => setModalTask(null)} />
      )}
    </div>
  );
}
