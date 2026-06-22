const mongoose = require('mongoose');

const GroupSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    groupType: {
        type: String,
        enum: ['family', 'structured'],
        default: 'family'
    },
    joinCode: {
        type: String,
        unique: true,
        required: true
    },
    admin: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    members: [{
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        role: {
            type: String,
            default: 'member' // 'admin', 'member', or custom role name
        }
    }],
    customRoles: [{
        name: {
            type: String,
            required: true
        },
        permissions: {
            type: [String],
            default: ['add_task'] // add_task, delete_task, manage_members, manage_roles
        }
    }],
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('Group', GroupSchema);
