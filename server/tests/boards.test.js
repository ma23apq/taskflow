const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, registerUser } = require('./helpers');

async function createBoard(auth, title = 'My board') {
  const res = await request(app).post('/api/boards').set(auth).send({ title });
  return res.body.board;
}

describe('Boards API', () => {
  it('creates a board with default columns', async () => {
    const { auth } = await registerUser();
    const res = await request(app).post('/api/boards').set(auth).send({ title: 'Launch' });
    assert.equal(res.status, 201);
    assert.deepEqual(res.body.board.columns.map((c) => c.title), ['To Do', 'In Progress', 'Done']);
  });

  it('lists only boards the user can access', async () => {
    const alice = await registerUser();
    const bob = await registerUser();
    await createBoard(alice.auth, 'Alice board');
    await createBoard(bob.auth, 'Bob board');
    const res = await request(app).get('/api/boards').set(alice.auth);
    assert.deepEqual(res.body.boards.map((b) => b.title), ['Alice board']);
  });

  it('hides boards from non-members', async () => {
    const alice = await registerUser();
    const bob = await registerUser();
    const board = await createBoard(alice.auth);
    const res = await request(app).get(`/api/boards/${board._id}`).set(bob.auth);
    assert.equal(res.status, 404);
  });

  it('lets the owner add members who can then view the board', async () => {
    const alice = await registerUser();
    const bob = await registerUser();
    const board = await createBoard(alice.auth);
    const add = await request(app).post(`/api/boards/${board._id}/members`).set(alice.auth).send({ email: bob.user.email });
    assert.equal(add.status, 201);
    const view = await request(app).get(`/api/boards/${board._id}`).set(bob.auth);
    assert.equal(view.status, 200);
    const del = await request(app).delete(`/api/boards/${board._id}`).set(bob.auth);
    assert.equal(del.status, 403);
  });

  it('adds, renames and removes columns', async () => {
    const { auth } = await registerUser();
    const board = await createBoard(auth);
    const add = await request(app).post(`/api/boards/${board._id}/columns`).set(auth).send({ title: 'Review' });
    assert.equal(add.status, 201);
    const colId = add.body.column._id;
    const rename = await request(app).patch(`/api/boards/${board._id}/columns/${colId}`).set(auth).send({ title: 'QA' });
    assert.equal(rename.body.column.title, 'QA');
    const del = await request(app).delete(`/api/boards/${board._id}/columns/${colId}`).set(auth);
    assert.equal(del.status, 204);
  });

  it('returns 400 for malformed ids', async () => {
    const { auth } = await registerUser();
    const res = await request(app).get('/api/boards/not-an-id').set(auth);
    assert.equal(res.status, 400);
  });
});
