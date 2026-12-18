const router = require('express').Router();
const ctrl = require('../controllers/boardController');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const s = require('../utils/validators');
const a = require('../utils/asyncHandler');

router.use(auth);

router.route('/')
  .get(a(ctrl.list))
  .post(validate(s.boardCreate), a(ctrl.create));

router.route('/:id')
  .get(a(ctrl.get))
  .patch(validate(s.boardUpdate), a(ctrl.update))
  .delete(a(ctrl.remove));

router.post('/:id/columns', validate(s.column), a(ctrl.addColumn));
router.patch('/:id/columns/:columnId', validate(s.column), a(ctrl.renameColumn));
router.delete('/:id/columns/:columnId', a(ctrl.removeColumn));

router.post('/:id/members', validate(s.addMember), a(ctrl.addMember));
router.delete('/:id/members/:userId', a(ctrl.removeMember));

router.use('/:boardId/tasks', require('./tasks'));

module.exports = router;
