const express = require('express');
const router = express.Router();

// Import our Task Schema model blueprint
const Task = require('../models/Task');

// ==========================================
// 1. ROUTE: CREATE A NEW TASK (C in CRUD)
// POST Endpoint: http://localhost:5000/api/tasks
// ==========================================
router.post('/', async (req, res) => {
    try {
        const { title, groupId, assignedTo } = req.body;

        // Create an instance of the task model with incoming data
        const newTask = new Task({
            title,
            groupId,    // This links the task to a specific shared space
            assignedTo
        });

        // Save the task to MongoDB
        const savedTask = await newTask.save();
        res.status(201).json(savedTask);

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Error creating task." });
    }
});

// ==========================================
// 2. ROUTE: GET ALL TASKS FOR A SPECIFIC GROUP (R in CRUD)
// GET Endpoint: http://localhost:5000/api/tasks/:groupId
// ==========================================
router.get('/:groupId', async (req, res) => {
    try {
        // req.params.groupId grabs whatever text is put in place of :groupId in the URL
        const groupTasks = await Task.find({ groupId: req.params.groupId });
        
        // Return the array of found tasks to the user
        res.json(groupTasks);

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Error fetching tasks." });
    }
});

// ==========================================
// 3. ROUTE: TOGGLE TASK COMPLETION STATUS (U in CRUD)
// PUT Endpoint: http://localhost:5000/api/tasks/:id
// ==========================================
router.put('/:id', async (req, res) => {
    try {
        const { isCompleted } = req.body;

        // Find the task by its unique database ID and update its checkmark status
        const updatedTask = await Task.findByIdAndUpdate(
            req.params.id, 
            { isCompleted: isCompleted },
            { new: true } // This tells Mongoose to return the newly updated version of the task
        );

        if (!updatedTask) {
            return res.status(404).json({ message: "Task not found." });
        }

        res.json(updatedTask);

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Error updating task." });
    }
});

// ==========================================
// 4. ROUTE: DELETE A TASK (D in CRUD)
// DELETE Endpoint: http://localhost:5000/api/tasks/:id
// ==========================================
router.delete('/:id', async (req, res) => {
    try {
        const deletedTask = await Task.findByIdAndDelete(req.params.id);
        
        if (!deletedTask) {
            return res.status(404).json({ message: "Task not found." });
        }

        res.json({ message: "Task deleted successfully! 🗑️" });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Error deleting task." });
    }
});

module.exports = router;