const express = require('express');
const isLoggedIn = require('../middlewares/auth-guard');
const ResponseHandler = require('../utils/response-handler');
const logger = require('../utils/logger');
const { restore } = require('../middlewares/undoable');

const router = express.Router();

// POST /undo/:token — puts back what a recent delete removed (only for the person who deleted it)
router.post('/:token', isLoggedIn, async (req, res) => {
    try {
        const label = await restore(req.params.token, req.user._id);
        if (!label) return ResponseHandler.fail(res, 410, 'Too late to undo: the 2 minutes are up.');
        return ResponseHandler.success(res, { restored: true }, 'Restored');
    } catch (err) {
        logger.error('Undo failed', { error: err.message });
        return ResponseHandler.error(res, 500, 'Could not undo that delete');
    }
});

module.exports = router;
