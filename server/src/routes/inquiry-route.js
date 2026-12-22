const express = require('express');
const { createInquiry } = require('../controllers/InquiryController');

const { formLimiter, inboxLimiter } = require('../middlewares/rate-limit');

const router = express.Router();

router.post('/', formLimiter, inboxLimiter, createInquiry);

module.exports = router;
