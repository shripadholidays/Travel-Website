/** A booking problem the traveller or admin can act on: status is the HTTP code to answer with. */
class BookingError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

module.exports = { BookingError };
