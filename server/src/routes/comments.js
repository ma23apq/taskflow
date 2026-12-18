const router = require('express').Router({ mergeParams: true });
const ctrl = require('../controllers/commentController');
const validate = require('../middleware/validate');
const s = require('../utils/validators');
const a = require('../utils/asyncHandler');

router.route('/')
  .get(a(ctrl.list))
  .post(validate(s.comment), a(ctrl.create));

router.route('/:commentId')
  .patch(validate(s.comment), a(ctrl.update))
  .delete(a(ctrl.remove));

module.exports = router;
