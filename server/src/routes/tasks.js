const router = require('express').Router({ mergeParams: true });
const ctrl = require('../controllers/taskController');
const validate = require('../middleware/validate');
const s = require('../utils/validators');
const a = require('../utils/asyncHandler');

router.route('/')
  .get(validate(s.taskQuery, 'query'), a(ctrl.list))
  .post(validate(s.taskCreate), a(ctrl.create));

router.route('/:taskId')
  .patch(validate(s.taskUpdate), a(ctrl.update))
  .delete(a(ctrl.remove));

router.patch('/:taskId/move', validate(s.taskMove), a(ctrl.move));

router.use('/:taskId/comments', require('./comments'));

module.exports = router;
