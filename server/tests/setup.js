// Shared DB lifecycle for every test file (node:test).
const { before, after, afterEach } = require('node:test');
const mongoose = require('mongoose');

let mongo;

before(async () => {
  // Use an external MongoDB when MONGO_TEST_URI is set (e.g. a CI service container),
  // otherwise spin up an in-memory instance.
  let uri = process.env.MONGO_TEST_URI;
  if (!uri) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    mongo = await MongoMemoryServer.create();
    uri = mongo.getUri();
  }
  await mongoose.connect(uri, { dbName: `taskflow-test-${process.pid}` });
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
});

afterEach(async () => {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});
