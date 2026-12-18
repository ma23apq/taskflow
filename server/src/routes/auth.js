const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const ctrl = require('../controllers/authController');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const schemas = require('../utils/validators');
const asyncHandler = require('../utils/asyncHandler');
const env = require('../config/env');

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === 'test' ? 1000 : 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
});

router.post('/register', limiter, validate(schemas.register), asyncHandler(ctrl.register));
router.post('/login', limiter, validate(schemas.login), asyncHandler(ctrl.login));
router.get('/me', auth, ctrl.me);

module.exports = router;
