import { useEffect, useState } from 'react';
import Comments from './Comments';

const toDateInput = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

export default function TaskModal({ task, members, boardId, isBoardOwner, onSave, onDelete, onClose, onCommentCount }) {
  const isNew = !task._id;
  const [form, setForm] = useState({
    title: task.title || '',
    description: task.description || '',
    priority: task.priority || 'medium',
    dueDate: toDateInput(task.dueDate),
    assignee: task.assignee?._id || '',
    labels: (task.labels || []).join(', '),
  });
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    try {
      await onSave({
        title: form.title,
        description: form.description,
        priority: form.priority,
        dueDate: form.dueDate || null,
        assignee: form.assignee || null,
        labels: form.labels.split(',').map((l) => l.trim()).filter(Boolean),
      });
    } catch (err) {
      setError(err.details?.[0]?.message || err.message);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="card modal" role="dialog" aria-label={isNew ? 'New task' : 'Edit task'} onMouseDown={(e) => e.stopPropagation()}>
      <form className="modal-form" onSubmit={submit}>
        <h2>{isNew ? 'New task' : 'Edit task'}</h2>
        <label>Title<input autoFocus value={form.title} onChange={set('title')} required maxLength={120} /></label>
        <label>Description<textarea rows={4} value={form.description} onChange={set('description')} maxLength={2000} /></label>
        <div className="row">
          <label>Priority
            <select value={form.priority} onChange={set('priority')}>
              <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
            </select>
          </label>
          <label>Due date<input type="date" value={form.dueDate} onChange={set('dueDate')} /></label>
        </div>
        <div className="row">
          <label>Assignee
            <select value={form.assignee} onChange={set('assignee')}>
              <option value="">Unassigned</option>
              {members.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
            </select>
          </label>
          <label>Labels<input placeholder="frontend, bug" value={form.labels} onChange={set('labels')} /></label>
        </div>
        {error && <div className="error">{error}</div>}
        <div className="modal-actions">
          {!isNew && <button type="button" className="btn danger" onClick={onDelete}>Delete</button>}
          <span className="spacer" />
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn primary">{isNew ? 'Create' : 'Save'}</button>
        </div>
      </form>
      {!isNew && boardId && (
        <Comments boardId={boardId} taskId={task._id} isBoardOwner={isBoardOwner}
          onCountChange={(delta) => onCommentCount?.(task._id, delta)} />
      )}
      </div>
    </div>
  );
}
