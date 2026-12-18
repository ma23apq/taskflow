import { useState } from 'react';
import TaskCard from './TaskCard';

export default function Column({ column, tasks, onDrop, onDragStart, onOpenTask, onAddTask, onRename, onDelete }) {
  const [dropIndex, setDropIndex] = useState(null);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(column.title);

  // Work out where in the list the dragged card would land based on cursor position.
  const handleDragOver = (e) => {
    e.preventDefault();
    const cards = [...e.currentTarget.querySelectorAll('.task-card')];
    const idx = cards.findIndex((c) => {
      const r = c.getBoundingClientRect();
      return e.clientY < r.top + r.height / 2;
    });
    setDropIndex(idx === -1 ? cards.length : idx);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    onDrop(column._id, dropIndex ?? tasks.length);
    setDropIndex(null);
  };

  const saveTitle = () => {
    setEditing(false);
    if (title.trim() && title !== column.title) onRename(column._id, title.trim());
    else setTitle(column.title);
  };

  return (
    <section className="column">
      <header className="column-head">
        {editing ? (
          <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} onBlur={saveTitle}
            onKeyDown={(e) => e.key === 'Enter' && saveTitle()} maxLength={50} />
        ) : (
          <h3 onDoubleClick={() => setEditing(true)} title="Double-click to rename">{column.title}</h3>
        )}
        <span className="count">{tasks.length}</span>
        <button className="icon-btn" title="Delete column" onClick={() => onDelete(column._id)}>✕</button>
      </header>
      <div className={`column-body ${dropIndex !== null ? 'drag-over' : ''}`}
        onDragOver={handleDragOver} onDragLeave={() => setDropIndex(null)} onDrop={handleDrop}>
        {tasks.map((t, i) => (
          <div key={t._id}>
            {dropIndex === i && <div className="drop-line" />}
            <TaskCard task={t} onOpen={onOpenTask} onDragStart={onDragStart} />
          </div>
        ))}
        {dropIndex === tasks.length && <div className="drop-line" />}
      </div>
      <button className="btn ghost add-task" onClick={() => onAddTask(column._id)}>+ Add task</button>
    </section>
  );
}
