const crypto = require('crypto');
const axios = require('axios');
const { OAuth2Client } = require('google-auth-library');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ResponseHandler = require('../utils/response-handler');
const logger = require('../utils/logger');
const config = require('../config');
const { passwordProblem } = require('../utils/password-policy');
const { maskEmail } = require('../utils/redact');
const { clientIp } = require('../utils/client-ip');
const { sendPasswordResetEmail, sendVerificationEmail } = require('../services/email-service');

const { jwtSecret, tokenMaxAgeDays, staffTokenMaxAgeDays, cookieName, sidCookieName, cookieSameSite } = config.auth;
const isProd = config.app.nodeEnv === 'production';
const siteOrigin = () => (isProd ? config.cors.productionOrigin : config.cors.localOrigin);
const cookieOptions = (maxAge) => ({ httpOnly: true, secure: isProd, sameSite: cookieSameSite, maxAge });

// provider 'local' is a password sign-in, the only kind that can open the admin area
function setAuthCookie(res, user, provider = 'local') {
    const days = provider === 'local' && isStaff(user) ? staffTokenMaxAgeDays : tokenMaxAgeDays;
    const token = jwt.sign(
        { sub: user._id.toString(), email: user.email, provider, sv: user.sessionVersion || 0 },
        jwtSecret,
        { expiresIn: `${days}d`, algorithm: 'HS256' }
    );
    res.cookie(cookieName, token, cookieOptions(days * 24 * 60 * 60 * 1000));
}

const { permissionsFor, ROLES, isStaff } = require('../config/permissions');

function publicUser(user) {
    return {
        _id: user._id,
        displayName: user.displayName,
        email: user.email,
        profilePicture: user.profilePicture,
        role: user.role,
        roleLabel: ROLES[user.role]?.label ?? user.role,
        permissions: permissionsFor(user.role),
        authProvider: user.authProvider,
        ...(user.password !== undefined ? { hasPassword: !!user.password } : {}),
        isEmailVerified: !!user.isEmailVerified || user.authProvider === 'google',
        createdAt: user.createdAt,
    };
}

const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

// POST /auth/register
exports.register = async (req, res) => {
    try {
        const { displayName, email, password } = req.body || {};
        if (!displayName || !email || !password) {
            return ResponseHandler.fail(res, 400, 'Name, email and password are required.');
        }
        if (typeof displayName !== 'string' || !displayName.trim() || displayName.trim().length > 80) {
            return ResponseHandler.fail(res, 400, 'Please enter a name of up to 80 characters.');
        }
        if (typeof email !== 'string' || email.length > 254 || !EMAIL.test(email.trim())) {
            return ResponseHandler.fail(res, 400, 'Please enter a valid email address.');
        }
        const problem = passwordProblem(password, { email, name: displayName });
        if (problem) return ResponseHandler.fail(res, 400, problem);

        const existing = await User.findByEmail(email);
        if (existing) {
            return ResponseHandler.fail(res, 409, 'An account with this email already exists.');
        }

        const verificationToken = crypto.randomBytes(32).toString('hex');
        const verificationExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 h

        const user = await User.insert({
            displayName: displayName.trim(),
            email: email.toLowerCase().trim(),
            password: await User.hashPassword(password),
            authProvider: 'local',
            emailVerificationToken: User.hashToken(verificationToken),
            emailVerificationTokenExpiry: verificationExpiry,
        });

        const verifyUrl = `${siteOrigin()}/verify-email/${verificationToken}`;
        sendVerificationEmail(user.email, verifyUrl).catch(() => {}); // fire-and-forget

        setAuthCookie(res, user);
        return ResponseHandler.success(res, { user: publicUser(user) }, 'Account created! Please check your email to verify your account.');
    } catch (err) {
        logger.error('Registration failed', { error: err.message });
        return ResponseHandler.error(res, 500, 'Failed to create account.');
    }
};

// POST /auth/login
exports.login = async (req, res) => {
    try {
        const { email, password } = req.body || {};
        if (!email || !password) {
            return ResponseHandler.fail(res, 400, 'Email and password are required.');
        }

        const user = await User.findByEmail(email, { secrets: true });
        // Checked even for unknown emails, so the time taken doesn't give away who has an account
        const valid = await User.comparePassword(user, password);
        if (!valid) {
            logger.warn('Failed sign-in', { email: maskEmail(email), staff: isStaff(user), ip: clientIp(req) });
            return ResponseHandler.fail(res, 401, 'Invalid email or password.');
        }
        if (user.isSuspended) {
            return ResponseHandler.fail(res, 403, 'This account has been suspended. Contact support if you think this is a mistake.');
        }

        if (isStaff(user)) logger.info('Staff sign-in', { ip: clientIp(req) });
        setAuthCookie(res, user);
        return ResponseHandler.success(res, { user: publicUser(user) }, 'Logged in successfully!');
    } catch (err) {
        logger.error('Login failed', { error: err.message });
        return ResponseHandler.error(res, 500, 'Failed to log in.');
    }
};

const STATE_COOKIE = 'wandeazy.oauth';

/**
 * Signs in the person Google vouches for. An account made earlier with a password but never confirmed
 * may belong to someone who typed in another person's email, so that password and its sign-ins are dropped.
 */
async function signInWithGoogle(res, { email, email_verified: verified, name, picture, sub: googleId }) {
    if (!email || verified !== true) throw new Error('Google has not confirmed this email address');
    let user = await User.findByEmail(email, { secrets: true });
    if (!user) {
        user = await User.insert({ googleId, displayName: name || email.split('@')[0], email, profilePicture: picture, authProvider: 'google', isEmailVerified: true });
    } else if (user.authProvider !== 'google' && !user.isEmailVerified) {
        user.password = null;
        user.sessionVersion = (user.sessionVersion || 0) + 1;
        user.isEmailVerified = true;
        user.authProvider = 'google';
        user.googleId = googleId;
        user.emailVerificationToken = null;
        user.emailVerificationTokenExpiry = null;
        user.resetPasswordToken = null;
        user.resetPasswordExpiry = null;
        await User.save(user);
        logger.warn('Unconfirmed password account taken over by its Google owner', { userId: user._id });
    }
    setAuthCookie(res, user, 'google');
    return user;
}

// Checks a Google ID token was made by Google, for this site
function readGoogleToken(idToken) {
    // Without an expected audience the library would accept tokens made for any other website
    if (!config.google.clientId) throw new Error('GOOGLE_CLIENT_ID is not set');
    return new OAuth2Client(config.google.clientId)
        .verifyIdToken({ idToken, audience: config.google.clientId })
        .then((ticket) => ticket.getPayload());
}

// GET /auth/login — redirect to Google OAuth
exports.googleLogin = (req, res) => {
    // Google hands `state` back; it must match this browser's cookie, so nobody can finish a sign-in for someone else
    const state = crypto.randomBytes(24).toString('base64url');
    res.cookie(STATE_COOKIE, state, { ...cookieOptions(10 * 60 * 1000), sameSite: 'lax' });
    const redirectUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    redirectUrl.searchParams.set('response_type', 'code');
    redirectUrl.searchParams.set('client_id', config.google.clientId);
    redirectUrl.searchParams.set('redirect_uri', config.google.callbackUrl);
    redirectUrl.searchParams.set('scope', 'openid profile email');
    redirectUrl.searchParams.set('state', state);
    redirectUrl.searchParams.set('prompt', 'select_account');
    res.redirect(redirectUrl.toString());
};

// GET /auth/callback — Google OAuth callback
exports.googleCallback = async (req, res) => {
    const { code, state } = req.query;
    const expected = req.cookies?.[STATE_COOKIE];
    res.clearCookie(STATE_COOKIE, { path: '/', secure: isProd, sameSite: 'lax' });
    if (!code) return ResponseHandler.fail(res, 400, 'Authorization code is required.');
    if (!expected || state !== expected) return ResponseHandler.fail(res, 400, 'This sign-in link has expired. Please start again.');

    try {
        const { data: tokenData } = await axios.post(
            'https://oauth2.googleapis.com/token',
            new URLSearchParams({
                code: String(code),
                client_id:     config.google.clientId,
                client_secret: config.google.clientSecret,
                redirect_uri:  config.google.callbackUrl,
                grant_type:    'authorization_code',
            }).toString(),
            { headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 15_000 }
        );
        await signInWithGoogle(res, await readGoogleToken(tokenData.id_token));
        return res.redirect(`${siteOrigin()}/dashboard`);
    } catch (error) {
        logger.error('Error during Google callback', { error: error.response?.data?.error || error.message });
        return ResponseHandler.error(res, 500, 'Google sign-in failed. Please try again.');
    }
};

// POST /auth/google — Google One Tap (receives ID token directly)
exports.googleOneTap = async (req, res) => {
    const { credential } = req.body || {};
    if (!credential) return ResponseHandler.fail(res, 400, 'Google credential is required.');
    try {
        const user = await signInWithGoogle(res, await readGoogleToken(credential));
        // Google sign-in never carries staff access (see auth-guard)
        return ResponseHandler.success(res, { user: publicUser({ ...user, role: 'user' }) }, 'Logged in successfully!');
    } catch (err) {
        logger.error('Google One Tap verification failed', { error: err.message });
        return ResponseHandler.fail(res, 401, 'Invalid Google credential');
    }
};

exports.loginFailure = (req, res) => {
    ResponseHandler.fail(res, 401, 'Authentication failed!');
};

exports.logout = (req, res) => {
    const sameSite = cookieSameSite;
    res.clearCookie(sidCookieName, { sameSite, secure: isProd, path: '/' });
    res.clearCookie(cookieName,    { sameSite, secure: isProd, path: '/' });
    return ResponseHandler.success(res, null, 'Logged out successfully!');
};

// POST /auth/forgot-password
exports.forgotPassword = async (req, res) => {
    try {
        const { email } = req.body || {};
        if (!email) return ResponseHandler.fail(res, 400, 'Email is required.');

        const user = await User.findByEmail(email, { secrets: true });
        // Always respond the same way — don't reveal whether the account exists.
        // Google accounts get a link too: it lets them add a password to the same account.
        if (!user) {
            return ResponseHandler.success(res, null, 'If an account with that email exists, a reset link has been sent.');
        }

        const token = crypto.randomBytes(32).toString('hex');
        user.resetPasswordToken = User.hashToken(token);
        user.resetPasswordExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
        await User.save(user);

        // Not waited for: a slower answer would reveal that the account exists
        sendPasswordResetEmail(user.email, `${siteOrigin()}/reset-password/${token}`).catch(() => {});

        return ResponseHandler.success(res, null, 'If an account with that email exists, a reset link has been sent.');
    } catch (err) {
        logger.error('Forgot password failed', { error: err.message });
        return ResponseHandler.error(res, 500, 'Failed to process request.');
    }
};

// POST /auth/change-password — { currentPassword, newPassword } while signed in.
// An account with a password must give it; a Google-only account can add its first one.
exports.changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body || {};
        const problem = passwordProblem(newPassword, { email: req.user.email, name: req.user.displayName });
        if (problem) return ResponseHandler.fail(res, 400, problem);
        const user = await User.findByEmail(req.user.email, { secrets: true });
        if (!user) return ResponseHandler.fail(res, 404, 'Account not found.');
        if (user.password) {
            if (!currentPassword || !(await User.comparePassword(user, currentPassword))) {
                return ResponseHandler.fail(res, 400, 'Your current password is not right.');
            }
            if (await User.comparePassword(user, newPassword)) {
                return ResponseHandler.fail(res, 400, 'Choose a password different from the current one.');
            }
        }
        const hadPassword = !!user.password;
        user.password = await User.hashPassword(newPassword);
        user.resetPasswordToken = null;
        user.resetPasswordExpiry = null;
        user.sessionVersion = (user.sessionVersion || 0) + 1;
        await User.save(user);
        // Every other device is signed out; this one carries on (with the same kind of sign-in it had)
        setAuthCookie(res, user, jwt.decode(req.cookies[cookieName])?.provider === 'local' ? 'local' : 'google');
        logger.info('Password changed', { userId: user._id, ip: clientIp(req) });
        return ResponseHandler.success(res, { hasPassword: true }, hadPassword ? 'Password changed.' : 'Password set. You can now also sign in with your email and password.');
    } catch (err) {
        logger.error('Change password failed', { error: err.message });
        return ResponseHandler.error(res, 500, 'Could not change the password.');
    }
};

// POST /auth/reset-password/:token
exports.resetPassword = async (req, res) => {
    try {
        const { token } = req.params;
        const { password } = req.body || {};
        if (!password) return ResponseHandler.fail(res, 400, 'New password is required.');

        const user = await User.findOne('reset_password_token = ? AND reset_password_expiry > ?', [User.hashToken(token), new Date().toISOString()], { secrets: true });

        if (!user) return ResponseHandler.fail(res, 400, 'Reset link is invalid or has expired.');
        const problem = passwordProblem(password, { email: user.email, name: user.displayName });
        if (problem) return ResponseHandler.fail(res, 400, problem);

        user.password = await User.hashPassword(password);
        user.resetPasswordToken = null;
        user.resetPasswordExpiry = null;
        // Whoever was signed in before is signed out, and opening the emailed link proves the address
        user.sessionVersion = (user.sessionVersion || 0) + 1;
        user.isEmailVerified = true;
        await User.save(user);
        logger.info('Password reset', { userId: user._id, ip: clientIp(req) });

        return ResponseHandler.success(res, null, 'Password reset successfully. You can now sign in.');
    } catch (err) {
        logger.error('Reset password failed', { error: err.message });
        return ResponseHandler.error(res, 500, 'Failed to reset password.');
    }
};

// GET /auth/verify-email/:token
// POST /auth/resend-verification — a fresh link for the signed-in, unverified account
exports.resendVerification = async (req, res) => {
    try {
        const user = await User.findById(req.user._id, { secrets: true });
        if (!user) return ResponseHandler.fail(res, 404, 'Account not found.');
        if (user.isEmailVerified || user.authProvider === 'google') {
            return ResponseHandler.success(res, { alreadyVerified: true }, 'Your email is already verified.');
        }

        const token = crypto.randomBytes(32).toString('hex');
        user.emailVerificationToken = User.hashToken(token);
        user.emailVerificationTokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000);
        await User.save(user);

        await sendVerificationEmail(user.email, `${siteOrigin()}/verify-email/${token}`);

        return ResponseHandler.success(res, { sent: true }, `We've sent a new verification link to ${user.email}.`);
    } catch (err) {
        logger.error('Resend verification failed', { error: err.message });
        return ResponseHandler.error(res, 500, 'Could not send the verification email. Please try again.');
    }
};

exports.verifyEmail = async (req, res) => {
    try {
        const { token } = req.params;

        const user = await User.findOne('email_verification_token = ? AND email_verification_token_expiry > ?', [User.hashToken(token), new Date().toISOString()], { secrets: true });

        if (!user) return ResponseHandler.fail(res, 400, 'Verification link is invalid or has expired.');

        user.isEmailVerified = true;
        user.emailVerificationToken = null;
        user.emailVerificationTokenExpiry = null;
        await User.save(user);

        return ResponseHandler.success(res, { user: publicUser(user) }, 'Email verified successfully!');
    } catch (err) {
        logger.error('Email verification failed', { error: err.message });
        return ResponseHandler.error(res, 500, 'Failed to verify email.');
    }
};
