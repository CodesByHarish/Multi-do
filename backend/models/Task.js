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
        default: false // Tasks start out unchecked!
    },
    groupId: {
        type: String,
        required: true, // Every task MUST belong to a specific shared group space
        default: "family-hub-1" // A temporary default ID for our early testing
    },
    assignedTo: {
        type: String,
        default: "Anyone" // Who is responsible for this task
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// 2. Turn that blueprint into a working model and export it
module.exports = mongoose.model('Task', TaskSchema);