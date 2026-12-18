import { useEffect, useState } from 'react';
import { api } from '../api';
import { getSocket } from '../socket';
import { useAuth } from '../context/AuthContext';
import { timeAgo } from '../utils/time';
import { upsert } from '../hooks/useBoardRealtime';

function Comment({ comment, canEdit, canDelete, onSave, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(comment.body);

  const save = async () => {
    if (!draft.trim()) return;
    if (draft.trim() !== comment.body) await onSave(comment._id, draft.trim());
    setEditing(false);
  };

  return (
    <li className="comment">
      <span className="avatar sm">{comment.author.name[0].toUpperCase()}</span>
      <div className="comment-main">
        <div className="comment-head small">
          <strong>{comment.author.name}</strong>
          <span className="muted" title={new Date(comment.createdAt).toLocaleString()}>{timeAgo(comment.createdAt)}</span>
          {comment.editedAt && <span className="muted">(edited)</span>}
        </div>
        {editing ? (
          <div className="comment-edit">
            <textarea aria-label="Edit comment" rows={2} value={draft} maxLength={1000} autoFocus
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save();
                if (e.key === 'Escape') { e.stopPropagation(); setEditing(false); setDraft(comment.body); }
              }} />
            <div className="comment-actions">
              <button type="button" className="btn primary sm" onClick={save}>Save</button>
              <button type="button" className="btn ghost sm" onClick={() => { setEditing(false); setDraft(comment.body); }}>Cancel</button>
            </div>
          </div>
        ) : (
          <p className="comment-body">{comment.body}</p>
        )}
        {!editing && (canEdit || canDelete) && (
          <div className="comment-actions small">
            {canEdit && <button type="button" className="link-btn" onClick={() => setEditing(true)}>Edit</button>}
            {canDelete && <button type="button" className="link-btn danger" onClick={() => onDelete(comment._id)}>Delete</button>}
          </div>
        )}
      </div>
    </li>
  );
}

/**
 * Comment thread for one task. Loads comments, posts new ones, and listens
 * for comments that teammates add, edit or delete while it is open.
 */
export default function Comments({ boardId, taskId, isBoardOwner, onCountChange = () => {} }) {
  const { user } = useAuth();
  const [comments, setComments] = useState(null);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api.listComments(boardId, taskId)
      .then((d) => active && setComments(d.comments))
      .catch((e) => active && setError(e.message));

    const socket = getSocket();
    const forThisTask = (fn) => (p) => p.boardId === boardId && p.taskId === taskId && fn(p);
    const handlers = {
      'comment:created': forThisTask(({ comment }) => setComments((cs) => upsert(cs || [], comment))),
      'comment:updated': forThisTask(({ comment }) => setComments((cs) => upsert(cs || [], comment))),
      'comment:deleted': forThisTask(({ commentId }) => setComments((cs) => (cs || []).filter((c) => c._id !== commentId))),
    };
    Object.entries(handlers).forEach(([e, fn]) => socket.on(e, fn));
    return () => {
      active = false;
      Object.entries(handlers).forEach(([e, fn]) => socket.off(e, fn));
    };
  }, [boardId, taskId]);

  const run = async (fn) => {
    setError('');
    try { await fn(); } catch (err) { setError(err.details?.[0]?.message || err.message); }
  };

  const add = (e) => {
    e?.preventDefault();
    if (!body.trim() || busy) return;
    setBusy(true);
    run(async () => {
      const { comment } = await api.addComment(boardId, taskId, body.trim());
      setComments((cs) => upsert(cs || [], comment));
      setBody('');
      onCountChange(1);
    }).finally(() => setBusy(false));
  };

  const save = (id, text) => run(async () => {
    const { comment } = await api.updateComment(boardId, taskId, id, text);
    setComments((cs) => upsert(cs, comment));
  });

  const remove = (id) => {
    if (!confirm('Delete this comment?')) return;
    run(async () => {
      await api.deleteComment(boardId, taskId, id);
      setComments((cs) => cs.filter((c) => c._id !== id));
      onCountChange(-1);
    });
  };

  return (
    <section className="comments" aria-label="Comments">
      <h3>Comments {comments?.length ? <span className="count">{comments.length}</span> : null}</h3>
      {comments === null && !error && <p className="muted small">Loading comments…</p>}
      {comments?.length === 0 && <p className="muted small">No comments yet. Start the discussion.</p>}
      {comments?.length > 0 && (
        <ul className="comment-list">
          {comments.map((c) => (
            <Comment key={c._id} comment={c}
              canEdit={c.author._id === user.id}
              canDelete={c.author._id === user.id || isBoardOwner}
              onSave={save} onDelete={remove} />
          ))}
        </ul>
      )}
      {error && <div className="error">{error}</div>}
      <div className="comment-form">
        <textarea aria-label="Write a comment" placeholder="Write a comment… (Ctrl+Enter to send)" rows={2}
          value={body} maxLength={1000} onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && add(e)} />
        <button type="button" className="btn primary" onClick={add} disabled={busy || !body.trim()}>
          {busy ? 'Sending…' : 'Comment'}
        </button>
      </div>
    </section>
  );
}
