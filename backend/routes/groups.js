const express = require('express');
const router = express.Router();
const Group = require('../models/Group');
const User = require('../models/User');
const Task = require('../models/Task');
const crypto = require('crypto');

// Middleware to check if user is authenticated (simplified for now, will add firebase auth soon)
const authMiddleware = async (req, res, next) => {
    // For now, we expect a userId in headers (real auth logic will replace this)
    const userId = req.headers['user-id'];
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    req.user = { id: userId };
    next();
};

// Create a new group
router.post('/', authMiddleware, async (req, res) => {
    try {
        const { name, groupType } = req.body;
        const joinCode = crypto.randomBytes(3).toString('hex').toUpperCase(); // Short 6-char code

        const group = new Group({
            name,
            groupType: groupType || 'family',
            joinCode,
            admin: req.user.id,
            members: [{ user: req.user.id, role: 'admin' }]
        });

        await group.save();

        // Update user's groups list
        await User.findByIdAndUpdate(req.user.id, { $push: { groups: group._id } });

        res.status(201).json(group);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Join a group by code
router.post('/join', authMiddleware, async (req, res) => {
    try {
        const { joinCode } = req.body;
        const group = await Group.findOne({ joinCode: joinCode.toUpperCase() });

        if (!group) return res.status(404).json({ message: "Group not found" });

        // Check if already a member
        const isMember = group.members.some(m => m.user.toString() === req.user.id);
        if (isMember) return res.status(400).json({ message: "Already a member" });

        group.members.push({ user: req.user.id, role: 'member' });
        await group.save();

        // Update user's groups list
        await User.findByIdAndUpdate(req.user.id, { $push: { groups: group._id } });

        res.json(group);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Get user groups
router.get('/', authMiddleware, async (req, res) => {
    try {
        const groups = await Group.find({ 'members.user': req.user.id }).populate('members.user', 'name avatar');
        res.json(groups);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Create a role (Admin only)
router.post('/:id/roles', authMiddleware, async (req, res) => {
    try {
        const { name, permissions } = req.body;
        const group = await Group.findById(req.params.id);

        if (!group) return res.status(404).json({ message: "Group not found" });
        if (group.admin.toString() !== req.user.id) return res.status(403).json({ message: "Forbidden: Admins only" });

        group.customRoles.push({ name, permissions });
        await group.save();

        res.status(201).json(group);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Assign role to member (Admin only)
router.patch('/:id/members/:userId/role', authMiddleware, async (req, res) => {
    try {
        const { role } = req.body;
        const group = await Group.findById(req.params.id);

        if (!group) return res.status(404).json({ message: "Group not found" });
        if (group.admin.toString() !== req.user.id) return res.status(403).json({ message: "Forbidden: Admins only" });

        const memberIndex = group.members.findIndex(m => m.user.toString() === req.params.userId);
        if (memberIndex === -1) return res.status(404).json({ message: "Member not found" });

        group.members[memberIndex].role = role;
        await group.save();

        res.json(group);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

module.exports = router;
