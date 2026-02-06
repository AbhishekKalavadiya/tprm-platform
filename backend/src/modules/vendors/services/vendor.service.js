/**
 * =============================================================================
 * Vendor Service (Vendors Module)
 * =============================================================================
 */

const VendorModelFactory = require('../models/Vendor');

class VendorService {
    constructor(db) {
        this.db = db;
        this.Vendor = VendorModelFactory(db);

        // Ensure User model is registered for population
        const UserModelFactory = require('../../access_control/models/User');
        UserModelFactory(db);
    }

    async create(data, userId) {
        const vendor = await this.Vendor.create(data);

        // TODO: Emit Event 'vendor.created' -> Risk Engine listens and calculates initial risk
        // eventBus.emit('vendor.created', { vendorId: vendor._id, tenantId: ... });

        return vendor;
    }

    async update(id, data, userId) {
        const vendor = await this.Vendor.findById(id);
        if (!vendor) return null;

        // Apply updates
        Object.assign(vendor, data);

        // Update activity
        vendor.lastActivityDate = new Date();

        await vendor.save();

        // TODO: Emit Event 'vendor.updated' -> Risk Engine checks if recalculation needed
        return vendor;
    }

    async getById(id) {
        return this.Vendor.findById(id)
            .populate('internalOwner businessOwnerId assessorId', 'name email')
            .populate('statusHistory.changedBy', 'name');
    }

    async getAll(filters = {}, options = {}) {
        const query = {};

        // Handle status filter - if querying for Offboarded, include inactive vendors
        if (filters.status) {
            query.status = filters.status;
            if (filters.status === 'Offboarded') {
                // Explicitly include inactive vendors for Offboarded status
                query.isActive = false;
            } else {
                // For other statuses, only show active vendors
                query.isActive = true;
            }
        } else {
            // Default to active vendors only
            query.isActive = true;
        }

        if (filters.riskTier) query.riskTier = filters.riskTier;
        if (filters.industry) query.industry = filters.industry;

        if (filters.search) {
            query.$or = [
                { name: { $regex: filters.search, $options: 'i' } },
                { contactName: { $regex: filters.search, $options: 'i' } },
                { contactEmail: { $regex: filters.search, $options: 'i' } }
            ];
        }

        // RBAC / Ownership filters should be applied by Controller before calling this, 
        // or passed in 'filters'

        const page = options.page || 1;
        const limit = options.limit || 10;
        const skip = (page - 1) * limit;
        const sort = options.sort || { createdAt: -1 };

        const vendors = await this.Vendor.find(query)
            .populate('internalOwner businessOwnerId assessorId', 'name email')
            .sort(sort)
            .skip(skip)
            .limit(limit);

        const total = await this.Vendor.countDocuments(query);

        return {
            vendors,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit)
            }
        };
    }

    async delete(id, userId) {
        const vendor = await this.Vendor.findById(id);
        if (!vendor) return false;

        // Soft Delete
        vendor.isActive = false;
        vendor.status = 'Offboarded';
        vendor.offboardedAt = new Date();
        vendor.offboardedBy = userId;

        await vendor.save();
        return true;
    }
}

module.exports = VendorService;
