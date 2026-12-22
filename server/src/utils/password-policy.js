const MIN = 8;
// bcrypt only reads the first 72 bytes, so anything longer would be silently cut
const MAX_BYTES = 72;

// The passwords attackers try first, compared without case, digits and symbols at the end ("Password123!" is "password")
const COMMON = new Set(('password passw0rd p@ssword p@ssw0rd qwerty qwertyuiop qwertyui asdfghjk asdfghjkl zxcvbnm letmein welcome iloveyou '
    + 'admin administrator superman batman football baseball basketball princess sunshine monkey dragon master shadow michael jordan '
    + 'whatever trustno computer internet samsung google facebook india bharat krishna ganesh mumbai delhi cricket sachin jaimatadi '
    + 'omnamahshivaya abcd abcde abcdef abcdefg abcdefgh abc abcabc aaaaaaaa test testing guest user login changeme secret default '
    + 'planyourtours travel holiday wandeazy shripad shripadholidays qazwsx qazwsxedc zaq starwars pokemon charlie jennifer').split(' '));

/** Why a password is not good enough, or null when it is fine. */
function passwordProblem(password, { email = '', name = '' } = {}) {
    if (typeof password !== 'string') return 'Please enter a password.';
    if (password.length < MIN) return `Password must be at least ${MIN} characters.`;
    if (Buffer.byteLength(password) > MAX_BYTES) return `Password must be at most ${MAX_BYTES} characters.`;
    const lower = password.toLowerCase();
    const base = lower.replace(/[^a-z]+$/, '');
    if (/^\d+$/.test(password) || /^(.)\1+$/.test(password) || COMMON.has(lower) || COMMON.has(base)) {
        return 'That password is too easy to guess. Try three or four unrelated words.';
    }
    const mail = String(email).toLowerCase().trim();
    if (lower === mail || lower === mail.split('@')[0] || lower === String(name).toLowerCase().trim()) {
        return 'Your password cannot be your name or email.';
    }
    return null;
}

module.exports = { passwordProblem, MIN };
