const { z } = require('zod');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

const register = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

const login = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

const boardCreate = z.object({
  title: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500).optional(),
});

const boardUpdate = boardCreate.partial();

const column = z.object({ title: z.string().trim().min(1).max(50) });

const addMember = z.object({ email: z.string().trim().toLowerCase().email() });

const taskBase = {
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  dueDate: z.coerce.date().nullable().optional(),
  assignee: objectId.nullable().optional(),
  labels: z.array(z.string().trim().min(1).max(24)).max(10).optional(),
};

const taskCreate = z.object({ ...taskBase, column: objectId });
const taskUpdate = z.object(taskBase).partial();
const taskMove = z.object({ column: objectId, order: z.number().int().min(0) });

const comment = z.object({ body: z.string().trim().min(1, 'Comment cannot be empty').max(1000) });

const taskQuery = z.object({
  q: z.string().trim().max(100).optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  assignee: objectId.optional(),
});

module.exports = {
  register, login, boardCreate, boardUpdate, column, addMember,
  taskCreate, taskUpdate, taskMove, taskQuery, comment,
};
