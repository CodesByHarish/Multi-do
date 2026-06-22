const mongoose = require('mongoose');

// 1. Define the structural blueprint for a User
const UserSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    password: {
        type: String,
        required: false // Optional for Google users
    },
    googleId: {
        type: String,
        unique: true,
        sparse: true // Allows multiple users with no googleId
    },
    avatar: {
        type: String
    },
    dob: {
        type: String // YYYY-MM-DD
    },
    groups: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Group'
    }],
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// 2. Turn that blueprint into a working model and export it
module.exports = mongoose.model('User', UserSchema);