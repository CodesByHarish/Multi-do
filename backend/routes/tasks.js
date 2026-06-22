const express = require('express');
const router = express.Router();
const Task = require('../models/Task');
const Group = require('../models/Group');

// Get private tasks for a user
router.get('/private/:userId', async (req, res) => {
    try {
        const tasks = await Task.find({ 
            createdBy: req.params.userId,
            groupId: null 
        }).sort({ createdAt: -1 });
        res.json(tasks);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Get tasks for a specific group
router.get('/:groupId', async (req, res) => {
    try {
        const tasks = await Task.find({ groupId: req.params.groupId }).sort({ createdAt: -1 });
        res.json(tasks);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Create a new task (Group or Private)
router.post('/', async (req, res) => {
    try {
        const { title, groupId, createdBy, assignedTo } = req.body;
        
        // Basic permission check if it's a group task (to be improved with roles)
        if (groupId) {
            const group = await Group.findById(groupId);
            if (!group) return res.status(404).json({ message: "Group not found" });
            
            // Check if user is a member
            const isMember = group.members.some(m => m.user.toString() === createdBy);
            if (!isMember) return res.status(403).json({ message: "Not a group member" });
        }

        const task = new Task({
            title,
            groupId,
            createdBy,
            assignedTo: assignedTo || "Anyone"
        });

        const newTask = await task.save();
        res.status(201).json(newTask);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// Update task completion / submit for approval
router.put('/:id', async (req, res) => {
    try {
        const userId = req.headers['user-id'];
        const task = await Task.findById(req.params.id);
        if (!task) return res.status(404).json({ message: "Task not found" });

        let update = { ...req.body };

        // If it's a structured group, handle approval flow
        if (task.groupId) {
            const group = await Group.findById(task.groupId);
            if (group && group.groupType === 'structured') {
                const isAdmin = group.admin.toString() === userId;
                
                if (!isAdmin && req.body.isCompleted) {
                    // Member marking as done -> sets to pending
                    update.isCompleted = false;
                    update.approvalStatus = 'pending';
                } else if (isAdmin && req.body.isCompleted !== undefined) {
                    // Admin marking as done -> sets to approved directly
                    update.approvalStatus = req.body.isCompleted ? 'approved' : 'none';
                }
            }
        }

        const updatedTask = await Task.findByIdAndUpdate(req.params.id, update, { new: true });
        res.json(updatedTask);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// Admin Approve Task
router.patch('/:id/approve', async (req, res) => {
    try {
        const userId = req.headers['user-id'];
        const task = await Task.findById(req.params.id);
        if (!task) return res.status(404).json({ message: "Task not found" });

        const group = await Group.findById(task.groupId);
        if (group.admin.toString() !== userId) {
            return res.status(403).json({ message: "Only admins can approve tasks" });
        }

        task.isCompleted = true;
        task.approvalStatus = 'approved';
        await task.save();

        res.json(task);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Delete task
router.delete('/:id', async (req, res) => {
    try {
        await Task.findByIdAndDelete(req.params.id);
        res.json({ message: 'Task deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

module.exports = router;