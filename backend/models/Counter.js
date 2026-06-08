/**
 * =============================================================================
 * Counter Model - Auto-increment Sequence Tracker
 * =============================================================================
 *
 * Used to generate sequential codes like VND-000001 for vendors.
 * Each counter is identified by a unique name (e.g., 'vendorCode').
 */

const mongoose = require('mongoose');

const CounterSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        unique: true
    },
    seq: {
        type: Number,
        default: 0
    }
});

/**
 * Atomically increment and return the next sequence value.
 * @param {string} counterName - The counter identifier (e.g., 'vendorCode')
 * @returns {Promise<number>} The next sequence number
 */
CounterSchema.statics.getNextSequence = async function (counterName) {
    const counter = await this.findOneAndUpdate(
        { name: counterName },
        { $inc: { seq: 1 } },
        { new: true, upsert: true }
    );
    return counter.seq;
};

module.exports = mongoose.model('Counter', CounterSchema);
