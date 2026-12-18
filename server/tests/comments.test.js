const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, registerUser } = require('./helpers');
const Comment = require('../src/models/Comment');

async function setup() {
  const owner = await registerUser();
  const member = await registerUser();
  const { body } = await request(app).post('/api/boards').set(owner.auth).send({ title: 'Board' });
  const board = body.board;
  await request(app).post(`/api/boards/${board._id}/members`).set(owner.auth).send({ email: member.user.email });
  const task = (await request(app).post(`/api/boards/${board._id}/tasks`).set(owner.auth)
    .send({ title: 'Task', column: board.columns[0]._id })).body.task;
  const url = `/api/boards/${board._id}/tasks/${task._id}/comments`;
  const comment = (who, body) => request(app).post(url).set(who.auth).send({ body });
  return { owner, member, board, task, url, comment };
}

describe('Comments API', () => {
  it('adds comments in order with their author', async () => {
    const { owner, member, url, comment } = await setup();
    const first = await comment(member, '  Looks good  ');
    assert.equal(first.status, 201);
    assert.equal(first.body.comment.body, 'Looks good');
    assert.equal(first.body.comment.author.name, member.user.name);
    await comment(owner, 'Thanks!');

    const list = await request(app).get(url).set(owner.auth);
    assert.deepEqual(list.body.comments.map((c) => c.body), ['Looks good', 'Thanks!']);
  });

  it('rejects empty or overly long comments', async () => {
    const { owner, comment } = await setup();
    assert.equal((await comment(owner, '   ')).status, 400);
    assert.equal((await comment(owner, 'x'.repeat(1001))).status, 400);
  });

  it('hides comments from non-members and checks the task belongs to the board', async () => {
    const { url, board } = await setup();
    const stranger = await registerUser();
    assert.equal((await request(app).get(url).set(stranger.auth)).status, 404);

    const other = await setup();
    const wrongTask = `/api/boards/${board._id}/tasks/${other.task._id}/comments`;
    assert.equal((await request(app).get(wrongTask).set((await setup()).owner.auth)).status, 404);
  });

  it('lets only the author edit, and marks the edit', async () => {
    const { owner, member, url, comment } = await setup();
    const id = (await comment(member, 'Draft')).body.comment._id;

    const denied = await request(app).patch(`${url}/${id}`).set(owner.auth).send({ body: 'Hijacked' });
    assert.equal(denied.status, 403);

    const ok = await request(app).patch(`${url}/${id}`).set(member.auth).send({ body: 'Final' });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.comment.body, 'Final');
    assert.ok(ok.body.comment.editedAt);
  });

  it('lets the author or the board owner delete, but not other members', async () => {
    const { owner, member, url, comment } = await setup();
    const byOwner = (await comment(owner, 'Owner note')).body.comment._id;
    const byMember = (await comment(member, 'Member note')).body.comment._id;

    assert.equal((await request(app).delete(`${url}/${byOwner}`).set(member.auth)).status, 403);
    assert.equal((await request(app).delete(`${url}/${byMember}`).set(owner.auth)).status, 204);
    assert.equal((await request(app).delete(`${url}/${byOwner}`).set(owner.auth)).status, 204);
    assert.equal((await request(app).get(url).set(owner.auth)).body.comments.length, 0);
  });

  it('includes comment counts on tasks', async () => {
    const { owner, board, task, comment } = await setup();
    await comment(owner, 'One');
    await comment(owner, 'Two');
    const view = await request(app).get(`/api/boards/${board._id}`).set(owner.auth);
    assert.equal(view.body.tasks.find((t) => t._id === task._id).commentCount, 2);
    const list = await request(app).get(`/api/boards/${board._id}/tasks`).set(owner.auth);
    assert.equal(list.body.tasks[0].commentCount, 2);
  });

  it('deletes comments with their task or board', async () => {
    const { owner, board, task, comment } = await setup();
    await comment(owner, 'Bye');
    await request(app).delete(`/api/boards/${board._id}/tasks/${task._id}`).set(owner.auth);
    assert.equal(await Comment.countDocuments({ task: task._id }), 0);

    const second = await setup();
    await second.comment(second.owner, 'Bye too');
    await request(app).delete(`/api/boards/${second.board._id}`).set(second.owner.auth);
    assert.equal(await Comment.countDocuments({ board: second.board._id }), 0);
  });
});
