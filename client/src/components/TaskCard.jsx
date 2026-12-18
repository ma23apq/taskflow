export default function TaskCard({ task, onOpen, onDragStart }) {
  const overdue = task.dueDate && new Date(task.dueDate) < new Date(new Date().toDateString());
  return (
    <div
      className="task-card"
      draggable
      onDragStart={(e) => onDragStart(e, task)}
      onClick={() => onOpen(task)}
      onKeyDown={(e) => e.key === 'Enter' && onOpen(task)}
      tabIndex={0}
      role="button"
    >
      <div className="task-top">
        <span className={`pill ${task.priority}`}>{task.priority}</span>
        {task.labels?.map((l) => <span key={l} className="label">{l}</span>)}
      </div>
      <div className="task-title">{task.title}</div>
      <div className="task-meta small">
        {task.dueDate && (
          <span className={overdue ? 'overdue' : 'muted'}>📅 {new Date(task.dueDate).toLocaleDateString()}</span>
        )}
        {task.commentCount > 0 && (
          <span className="muted" title={`${task.commentCount} comment${task.commentCount === 1 ? '' : 's'}`}>
            💬 {task.commentCount}
          </span>
        )}
        {task.assignee && <span className="avatar sm" title={task.assignee.name}>{task.assignee.name[0].toUpperCase()}</span>}
      </div>
    </div>
  );
}
