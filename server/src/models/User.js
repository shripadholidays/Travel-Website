const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { defineTable } = require('../db/table');
const { ROLE_NAMES } = require('../config/permissions');

// Google OAuth and email/password accounts. Password and token fields are hidden:
// they only load with { secrets: true }.
const User = defineTable({
    table: 'users',
    fields: {
        googleId: { type: 'text', unique: true },
        displayName: { type: 'text', required: true, label: 'Name' },
        email: { type: 'text', required: true, unique: true, lowercase: true, trim: true, label: 'Email' },
        password: { type: 'text', hidden: true },
        authProvider: { type: 'text', enum: ['google', 'local'], default: 'google' },
        profilePicture: 'text',
        role: { type: 'text', enum: ROLE_NAMES, default: 'user' },
        // A suspended account cannot sign in or use the API (bookings and history are kept)
        isSuspended: { type: 'bool', default: false },
        isEmailVerified: { type: 'bool', default: false },
        // Sign-ins carry this number; raising it signs the account out everywhere
        sessionVersion: { type: 'int', default: 0 },
        emailVerificationToken: { type: 'text', hidden: true },
        emailVerificationTokenExpiry: { type: 'date', hidden: true },
        resetPasswordToken: { type: 'text', hidden: true },
        resetPasswordExpiry: { type: 'date', hidden: true },
    },
});

User.hashPassword = (plain) => bcrypt.hash(String(plain), 10);

/** The fingerprint of an emailed link's token: the database never holds the working link. */
User.hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

// Compared against when there is no account or no password, so the answer takes as long either way
const NO_PASSWORD = bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), 10);

/** Compares a plaintext password with the stored hash (the user must be loaded with secrets). */
User.comparePassword = async (user, candidate) => {
    const match = await bcrypt.compare(String(candidate), user?.password || NO_PASSWORD);
    return match && !!user?.password;
};

User.findByEmail = (email, opts) => User.findOne('email = ?', [String(email || '').toLowerCase().trim()], opts);

module.exports = User;
