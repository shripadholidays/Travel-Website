const User = require('../models/User');
const Review = require('../models/Review');
const Booking = require('../models/Booking');
const ResponseHandler = require('../utils/response-handler');
const { completePastBookings } = require('../services/booking-service');
const logger = require('../utils/logger');
const { permissionsFor, ROLES, isStaff } = require('../config/permissions');

const REQUIRED_REVIEWS = 5;
const REQUIRED_ACCOUNT_AGE_DAYS = 30;

// GET /users/profile
exports.getProfile = async (req, res) => {
    const user = { ...req.user };
    // Whether the account has a password (settings show "change" or "set" accordingly); never the password itself
    try {
        user.hasPassword = !!(await User.findByEmail(req.user.email, { secrets: true }))?.password;
    } catch {
        user.hasPassword = user.authProvider !== 'google';
    }
    // Google has already verified these addresses (older accounts were saved without the flag)
    if (user.authProvider === 'google') user.isEmailVerified = true;
    // What this person may open in the admin area (the client builds its menus from it)
    user.roleLabel = ROLES[user.role]?.label ?? user.role;
    user.permissions = permissionsFor(user.role);
    ResponseHandler.success(res, { user }, 'Profile data retrieved successfully.');
};

// GET /users/write-eligibility
exports.getWriteEligibility = async (req, res) => {
    try {
        const user = req.user;
        const accountAgeDays = Math.floor((Date.now() - new Date(user.createdAt).getTime()) / (1000 * 60 * 60 * 24));
        const isPrivileged = isStaff(user);

        if (isPrivileged) {
            return ResponseHandler.success(res, {
                eligible: true,
                reviewCount: null,
                completedBookings: null,
                accountAgeDays,
                requirements: { reviews: REQUIRED_REVIEWS, accountAgeDays: REQUIRED_ACCOUNT_AGE_DAYS },
                reason: 'privileged',
            });
        }

        await completePastBookings({ user: user._id });
        const [reviewCount, completedBookings] = await Promise.all([
            Review.count('user_id = ?', [user._id]),
            Booking.count("user_id = ? AND status = 'completed'", [user._id]),
        ]);

        const ageOk = accountAgeDays >= REQUIRED_ACCOUNT_AGE_DAYS;
        const engagementOk = reviewCount >= REQUIRED_REVIEWS || completedBookings >= 1;
        const eligible = ageOk && engagementOk;

        return ResponseHandler.success(res, {
            eligible,
            reviewCount,
            completedBookings,
            accountAgeDays,
            requirements: { reviews: REQUIRED_REVIEWS, accountAgeDays: REQUIRED_ACCOUNT_AGE_DAYS },
        });
    } catch (err) {
        logger.error('Error fetching write eligibility', { error: err.message });
        return ResponseHandler.error(res, 500, 'Failed to fetch eligibility.');
    }
};

// PATCH /users/profile
exports.updateProfile = async (req, res) => {
    try {
        const { displayName, profilePicture } = req.body || {};
        const updates = {};
        if (displayName) {
            if (typeof displayName !== 'string' || !displayName.trim() || displayName.trim().length > 80) {
                return ResponseHandler.fail(res, 400, 'Please enter a name of up to 80 characters.');
            }
            updates.displayName = displayName.trim();
        }
        if (profilePicture) {
            if (typeof profilePicture !== 'string' || profilePicture.length > 1000 || !/^https:\/\/[^\s"'<>]+$/i.test(profilePicture)) {
                return ResponseHandler.fail(res, 400, 'The picture must be a web address starting with https://');
            }
            updates.profilePicture = profilePicture;
        }

        const user = await User.update(req.user._id, updates);

        return ResponseHandler.success(res, { user }, 'Profile updated successfully');
    } catch (err) {
        logger.error('Error updating profile', { error: err.message });
        return ResponseHandler.error(res, 500, 'Failed to update profile');
    }
};
