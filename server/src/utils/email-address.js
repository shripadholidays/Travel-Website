// One plain address. No spaces, commas, semicolons, quotes or brackets: mail programs read those
// as several recipients, so one form could write to many people at once.
const ONE_ADDRESS = /^[^\s@,;:<>()[\]"\\]+@[^\s@,;:<>()[\]"\\]+\.[^\s@,;:<>()[\]"\\]+$/;

const isEmail = (value) => typeof value === 'string' && value.trim().length <= 254 && ONE_ADDRESS.test(value.trim());
const EMAIL_MESSAGE = 'Please enter a valid email address';

module.exports = { isEmail, EMAIL_MESSAGE };
