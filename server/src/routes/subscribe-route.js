const express = require('express');
const { subscribeNewsletter } = require('../controllers/NewsletterController');

const { formLimiter } = require('../middlewares/rate-limit');

const router = express.Router();

router.post('/', formLimiter, subscribeNewsletter);

module.exports = router;
