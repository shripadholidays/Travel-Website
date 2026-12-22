const express = require('express');
const { googleLogin, googleCallback, googleOneTap, loginFailure, logout, register, login, forgotPassword, resetPassword, changePassword, verifyEmail, resendVerification } = require('../controllers/AuthController');

const isLoggedIn = require('../middlewares/auth-guard');

const { formLimiter, inboxLimiter } = require('../middlewares/rate-limit');

const router = express.Router();

// --- Manual email/password auth ---
router.post('/register', formLimiter, register);
router.post('/login', login);

// --- Password reset ---
router.post('/forgot-password', formLimiter, inboxLimiter, forgotPassword);
router.post('/reset-password/:token', resetPassword);
router.post('/change-password', isLoggedIn, changePassword);

// --- Email verification ---
router.get('/verify-email/:token', verifyEmail);
router.post('/resend-verification', isLoggedIn, formLimiter, inboxLimiter, resendVerification);

// --- Google Login ---
router.get('/login', googleLogin);
router.get('/signup', googleLogin);

// --- Google OAuth callback ---
router.get('/callback', googleCallback);

// --- Google One Tap / Sign-In with Google credential ---
router.post('/google', googleOneTap);

// --- Failed login ---
router.get('/login/failure', loginFailure);

// --- Logout ---
router.post('/logout', logout);

module.exports = router;
