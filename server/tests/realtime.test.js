const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { io: connect } = require('socket.io-client');
const { app, request, registerUser } = require('./helpers');
const { initRealtime, closeRealtime } = require('../src/realtime');

let server;
let url;
const sockets = [];

before(async () => {
  server = http.createServer(app);
  initRealtime(server);
  await new Promise((resolve) => server.listen(0, resolve));
  url = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  sockets.forEach((s) => s.close());
  closeRealtime();
  await new Promise((resolve) => server.close(resolve));
});

function open(token) {
  const socket = connect(url, { auth: { token }, transports: ['websocket'], reconnection: false });
  sockets.push(socket);
  return new Promise((resolve, reject) => {
    socket.on('connect', () => resolve(socket));
    socket.on('connect_error', reject);
  });
}

const join = (socket, boardId) => socket.emitWithAck('board:join', boardId);

function next(socket, event, ms = 3000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), ms);
    socket.once(event, (data) => { clearTimeout(timer); resolve(data); });
  });
}

async function sharedBoard() {
  const alice = await registerUser();
  const bob = await registerUser();
  const { body } = await request(app).post('/api/boards').set(alice.auth).send({ title: 'Live' });
  await request(app).post(`/api/boards/${body.board._id}/members`).set(alice.auth).send({ email: bob.user.email });
  return { alice, bob, board: body.board };
}

describe('Realtime (Socket.IO)', () => {
  it('rejects connections without a valid token', async () => {
    await assert.rejects(open('not-a-token'), /Unauthorized/);
  });

  it('does not let non-members join a board room', async () => {
    const { board } = await sharedBoard();
    const stranger = await registerUser();
    const socket = await open(stranger.token);
    assert.deepEqual(await join(socket, board._id), { error: 'Board not found' });
  });

  it('pushes task changes to other members but not to the sender', async () => {
    const { alice, bob, board } = await sharedBoard();
    const aliceSocket = await open(alice.token);
    const bobSocket = await open(bob.token);
    await join(aliceSocket, board._id);
    await join(bobSocket, board._id);

    let aliceGotEcho = false;
    aliceSocket.on('task:created', () => { aliceGotEcho = true; });

    const received = next(bobSocket, 'task:created');
    await request(app).post(`/api/boards/${board._id}/tasks`)
      .set({ ...alice.auth, 'X-Socket-Id': aliceSocket.id })
      .send({ title: 'Realtime task', column: board.columns[0]._id });

    const { task, boardId } = await received;
    assert.equal(task.title, 'Realtime task');
    assert.equal(boardId, board._id);
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(aliceGotEcho, false);
  });

  it('sends the new column order when a task moves', async () => {
    const { alice, bob, board } = await sharedBoard();
    const [todo, doing] = board.columns;
    const base = `/api/boards/${board._id}/tasks`;
    const t1 = (await request(app).post(base).set(alice.auth).send({ title: 'A', column: todo._id })).body.task;
    await request(app).post(base).set(alice.auth).send({ title: 'B', column: doing._id });

    const bobSocket = await open(bob.token);
    await join(bobSocket, board._id);
    const moved = next(bobSocket, 'task:moved');
    await request(app).patch(`${base}/${t1._id}/move`).set(alice.auth).send({ column: doing._id, order: 0 });

    const { order } = await moved;
    assert.deepEqual(order.map((o) => [String(o._id), o.order]), [[t1._id, 0], [order[1]._id, 1]]);
    assert.ok(order.every((o) => o.column === doing._id));
  });

  it('broadcasts presence and kicks removed members', async () => {
    const { alice, bob, board } = await sharedBoard();
    const aliceSocket = await open(alice.token);
    await join(aliceSocket, board._id);

    const bobSocket = await open(bob.token);
    const presence = next(aliceSocket, 'presence');
    await join(bobSocket, board._id);
    const { users } = await presence;
    assert.deepEqual(users.map((u) => u.name).sort(), [alice.user.name, bob.user.name].sort());

    const kicked = next(bobSocket, 'board:removed');
    await request(app).delete(`/api/boards/${board._id}/members/${bob.user.id}`).set(alice.auth);
    assert.equal((await kicked).boardId, board._id);
  });

  it('pushes new, edited and deleted comments', async () => {
    const { alice, bob, board } = await sharedBoard();
    const task = (await request(app).post(`/api/boards/${board._id}/tasks`).set(alice.auth)
      .send({ title: 'Discuss', column: board.columns[0]._id })).body.task;
    const url = `/api/boards/${board._id}/tasks/${task._id}/comments`;
    const bobSocket = await open(bob.token);
    await join(bobSocket, board._id);

    let event = next(bobSocket, 'comment:created');
    const { comment } = (await request(app).post(url).set(alice.auth).send({ body: 'Hi Bob' })).body;
    const created = await event;
    assert.equal(created.taskId, task._id);
    assert.equal(created.comment.body, 'Hi Bob');

    event = next(bobSocket, 'comment:updated');
    await request(app).patch(`${url}/${comment._id}`).set(alice.auth).send({ body: 'Hi Bob!' });
    assert.equal((await event).comment.body, 'Hi Bob!');

    event = next(bobSocket, 'comment:deleted');
    await request(app).delete(`${url}/${comment._id}`).set(alice.auth);
    assert.equal((await event).commentId, comment._id);
  });
});
