const mongoose = require('mongoose');

// 1. Define the structural blueprint for a User
const UserSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true, // A user MUST have a name
        trim: true      // Removes accidental spaces before/after the name
    },
    email: {
        type: String,
        required: true,
        unique: true,   // Keeps two accounts from using the exact same email
        lowercase: true,
        trim: true
    },
    password: {
        type: String,
        required: true  // This will store our secure, scrambled password later
    },
    createdAt: {
        type: Date,
        default: Date.now // Automatically stamps the date/time the user signed up
    }
});

// 2. Turn that blueprint into a working model and export it
module.exports = mongoose.model('User', UserSchema);