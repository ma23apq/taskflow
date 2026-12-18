const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, registerUser } = require('./helpers');

async function setup() {
  const owner = await registerUser();
  const { body } = await request(app).post('/api/boards').set(owner.auth).send({ title: 'Board' });
  const board = body.board;
  const [todo, doing] = board.columns;
  const base = `/api/boards/${board._id}/tasks`;
  const create = (data) => request(app).post(base).set(owner.auth).send({ column: todo._id, ...data });
  return { owner, board, todo, doing, base, create };
}

describe('Tasks API', () => {
  it('creates tasks with increasing order', async () => {
    const { create } = await setup();
    const a = await create({ title: 'A' });
    const b = await create({ title: 'B', priority: 'high', labels: ['api'] });
    assert.equal(a.status, 201);
    const { order, priority, labels } = b.body.task;
    assert.deepEqual({ order, priority, labels }, { order: 1, priority: 'high', labels: ['api'] });
  });

  it('rejects a column from another board', async () => {
    const { create } = await setup();
    const res = await create({ title: 'X', column: '507f1f77bcf86cd799439011' });
    assert.equal(res.status, 400);
  });

  it('updates and deletes a task', async () => {
    const { owner, base, create } = await setup();
    const { body } = await create({ title: 'Old' });
    const upd = await request(app).patch(`${base}/${body.task._id}`).set(owner.auth).send({ title: 'New' });
    assert.equal(upd.body.task.title, 'New');
    const del = await request(app).delete(`${base}/${body.task._id}`).set(owner.auth);
    assert.equal(del.status, 204);
  });

  it('moves a task to another column at a given position', async () => {
    const { owner, base, create, doing } = await setup();
    const t1 = (await create({ title: 'T1' })).body.task;
    await create({ title: 'T2', column: doing._id });
    await create({ title: 'T3', column: doing._id });

    const move = await request(app).patch(`${base}/${t1._id}/move`).set(owner.auth).send({ column: doing._id, order: 1 });
    assert.equal(move.status, 200);

    const list = await request(app).get(base).set(owner.auth);
    const inDoing = list.body.tasks.filter((t) => t.column === doing._id).map((t) => t.title);
    assert.deepEqual(inDoing, ['T2', 'T1', 'T3']);
  });

  it('filters by priority and searches by text', async () => {
    const { owner, base, create } = await setup();
    await create({ title: 'Fix login bug', priority: 'high' });
    await create({ title: 'Write docs', priority: 'low' });
    const byPriority = await request(app).get(`${base}?priority=high`).set(owner.auth);
    assert.deepEqual(byPriority.body.tasks.map((t) => t.title), ['Fix login bug']);
    const bySearch = await request(app).get(`${base}?q=docs`).set(owner.auth);
    assert.deepEqual(bySearch.body.tasks.map((t) => t.title), ['Write docs']);
  });

  it('only allows board members as assignees', async () => {
    const { create } = await setup();
    const stranger = await registerUser();
    const res = await create({ title: 'X', assignee: stranger.user.id });
    assert.equal(res.status, 400);
  });
});
