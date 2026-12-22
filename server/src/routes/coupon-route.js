const express = require('express');
const { validateCoupon } = require('../controllers/CouponController');
const { searchLimiter } = require('../middlewares/rate-limit');

const router = express.Router();

// POST /api/v1/coupons/validate — called during checkout; limited so codes can't be guessed
router.post('/validate', searchLimiter, validateCoupon);

module.exports = router;
