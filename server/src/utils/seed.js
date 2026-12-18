// Populates the database with a demo user and board: `npm run seed`
const mongoose = require('mongoose');
const env = require('../config/env');
const User = require('../models/User');
const Board = require('../models/Board');
const Task = require('../models/Task');

async function seed() {
  await mongoose.connect(env.MONGO_URI);
  await Promise.all([User.deleteMany({ email: 'demo@taskflow.dev' })]);

  const user = await User.create({ name: 'Demo User', email: 'demo@taskflow.dev', password: 'password123' });
  const board = await Board.create({ title: 'Product Launch', description: 'Demo board', owner: user._id });
  const [todo, doing, done] = board.columns;

  const tasks = [
    { title: 'Write landing page copy', column: todo._id, priority: 'high', labels: ['marketing'] },
    { title: 'Set up analytics', column: todo._id, priority: 'low' },
    { title: 'Build signup flow', column: doing._id, priority: 'high', labels: ['frontend'] },
    { title: 'Design logo', column: done._id, priority: 'medium', labels: ['design'] },
  ];
  await Task.insertMany(
    tasks.map((t, i) => ({ ...t, board: board._id, createdBy: user._id, assignee: user._id, order: i }))
  );

  console.log('Seeded. Log in with demo@taskflow.dev / password123');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
