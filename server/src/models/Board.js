const mongoose = require('mongoose');

const columnSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 50 },
});

const boardSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    columns: {
      type: [columnSchema],
      default: () => [{ title: 'To Do' }, { title: 'In Progress' }, { title: 'Done' }],
    },
  },
  { timestamps: true }
);

boardSchema.methods.hasAccess = function hasAccess(userId) {
  const id = String(userId);
  return String(this.owner) === id || this.members.some((m) => String(m._id || m) === id);
};

module.exports = mongoose.model('Board', boardSchema);
