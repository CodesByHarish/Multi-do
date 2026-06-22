const mongoose = require('mongoose');

// 1. Define the structural blueprint for a Task
const TaskSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true,
        trim: true
    },
    isCompleted: {
        type: Boolean,
        default: false
    },
    approvalStatus: {
        type: String,
        enum: ['none', 'pending', 'approved'],
        default: 'none'
    },
    dueDate: {
        type: Date
    },
    reminderAt: {
        type: Date
    },
    repeat: {
        type: String,
        enum: ['none', 'daily', 'weekly', 'monthly'],
        default: 'none'
    },
    groupId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Group',
        default: null // null means it's a private task!
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    assignedTo: {
        type: String,
        default: "Anyone"
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// 2. Turn that blueprint into a working model and export it
module.exports = mongoose.model('Task', TaskSchema);