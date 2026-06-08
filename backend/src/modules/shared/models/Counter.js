/**
 * =============================================================================
 * Counter Model (Shared Module)
 * =============================================================================
 *
 * Factory function to register Counter model on a specific Tenant Connection.
 * Used to generate sequential codes like VND-000001 for vendors.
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

// Factory Export
const CounterFactory = (connection) => {
    if (connection.models.Counter) {
        return connection.models.Counter;
    }
    return connection.model('Counter', CounterSchema);
};

CounterFactory.schema = CounterSchema;

module.exports = CounterFactory;
