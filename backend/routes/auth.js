const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Import the User Model blueprint we created earlier
const User = require('../models/User');

// ==========================================
// 1. ROUTE: REGISTER A NEW USER
// POST Endpoint: http://localhost:5000/api/auth/register
// ==========================================
router.post('/register', async (req, res) => {
    try {
        const { name, email, password } = req.body;

        // Check if the user already exists in our database
        let userExists = await User.findOne({ email });
        if (userExists) {
            return res.status(400).json({ message: "User with this email already exists." });
        }

        // Generate a 'salt' (random cryptographic noise) to make the hash ultra-secure
        const salt = await bcrypt.genSalt(10);
        // Combine the password and the salt to create a secure hash
        const hashedPassword = await bcrypt.hash(password, salt);

        // Create a new User document instance
        const newUser = new User({
            name,
            email,
            password: hashedPassword // Save the scrambled password, NOT the plain one!
        });

        // Save the new user to MongoDB
        await newUser.save();

        res.status(201).json({ message: "User registered successfully! 🎉" });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error during registration." });
    }
});

// ==========================================
// 2. ROUTE: USER LOGIN
// POST Endpoint: http://localhost:5000/api/auth/login
// ==========================================
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        // Look for the user matching the provided email
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(400).json({ message: "Invalid email or password." });
        }

        // Compare the plain text login password with the hashed password stored in our database
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ message: "Invalid email or password." });
        }

        // Create a JSON Web Token (JWT) wristband containing the user's unique ID
        // This token expires in 7 days
        const token = jwt.sign(
            { userId: user._id }, 
            process.env.JWT_SECRET || 'fallback_secret_key', 
            { expiresIn: '7d' }
        );

        // Send the token back to the frontend browser
        res.json({
            token,
            user: { id: user._id, name: user.name, email: user.email }
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error during login." });
    }
});

// ==========================================
// 3. ROUTE: SYNC GOOGLE USER
// POST Endpoint: http://localhost:5000/api/auth/sync
// ==========================================
router.post('/sync', async (req, res) => {
    try {
        const { googleId, email, name, avatar, dob } = req.body;

        let user = await User.findOne({ 
            $or: [{ googleId }, { email }] 
        });

        if (!user) {
            user = new User({
                googleId,
                email,
                name,
                avatar,
                dob
            });
            await user.save();
        } else {
            // Update profile info if changed
            user.googleId = googleId;
            user.avatar = avatar;
            if (dob) user.dob = dob;
            await user.save();
        }

        res.json({
            id: user._id,
            name: user.name,
            email: user.email,
            avatar: user.avatar,
            dob: user.dob
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error during sync." });
    }
});

// Export the router so server.js can read it
module.exports = router;