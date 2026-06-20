import { useState, useEffect } from 'react';
import axios from 'axios';
import { io } from 'socket.io-client'; // Import the client socket connection library
import './index.css';

const API_URL = 'http://localhost:5000/api/tasks';
const TEST_GROUP = 'family-hub-1';

// Establish a continuous live WebSocket pipeline straight to our backend
const socket = io('http://localhost:5000');

function App() {
  const [tasks, setTasks] = useState([]);
  const [newTitle, setNewTitle] = useState('');

  useEffect(() => {
    fetchTasks();

    // 1. Tell the backend to place us in our collective group channel room
    socket.emit('join_group', TEST_GROUP);

    // 2. Keep ears open: If anyone else modifies a task, re-fetch our database layout
    socket.on('refresh_tasks', () => {
      fetchTasks();
    });

    // Cleanup connection listener if the component gets destroyed
    return () => {
      socket.off('refresh_tasks');
    };
  }, []);

  const fetchTasks = async () => {
    try {
      const response = await axios.get(`${API_URL}/${TEST_GROUP}`);
      setTasks(response.data);
    } catch (error) {
      console.error("Error fetching tasks:", error);
    }
  };

  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    try {
      const response = await axios.post(API_URL, {
        title: newTitle,
        groupId: TEST_GROUP,
        assignedTo: 'Anyone'
      });
      
      setTasks([...tasks, response.data]);
      setNewTitle('');
      
      // 3. Shout across the WebSocket connection to let everyone else know a task was added
      socket.emit('task_change', TEST_GROUP);
    } catch (error) {
      console.error("Error adding task:", error);
    }
  };

  const handleToggleComplete = async (id, currentStatus) => {
    try {
      const response = await axios.put(`${API_URL}/${id}`, {
        isCompleted: !currentStatus
      });
      
      setTasks(tasks.map(task => task._id === id ? response.data : task));
      
      // 4. Shout across the WebSocket connection that a task state flipped
      socket.emit('task_change', TEST_GROUP);
    } catch (error) {
      console.error("Error updating task:", error);
    }
  };

  const handleDeleteTask = async (id) => {
    try {
      await axios.delete(`${API_URL}/${id}`);
      setTasks(tasks.filter(task => task._id !== id));
      
      // 5. Shout across the WebSocket connection that a task was destroyed
      socket.emit('task_change', TEST_GROUP);
    } catch (error) {
      console.error("Error deleting task:", error);
    }
  };

  return (
    <div className="app-container">
      <h1>Multi Do</h1>
      
      <form onSubmit={handleAddTask} style={{ display: 'flex', gap: '10px' }}>
        <input 
          type="text" 
          placeholder="Add a collective task..." 
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
        />
        <button type="submit">ADD</button>
      </form>

      <div className="task-list">
        {tasks.length === 0 ? (
          <p style={{ color: '#a3a3a3', textAlign: 'center', marginTop: '20px' }}>No active tasks in this space.</p>
        ) : (
          tasks.map((task) => (
            <div key={task._id} className="task-item">
              <span 
                className={`task-title ${task.isCompleted ? 'completed' : ''}`}
                onClick={() => handleToggleComplete(task._id, task.isCompleted)}
              >
                {task.title}
              </span>
              <button className="delete-btn" onClick={() => handleDeleteTask(task._id)}>
                ✕
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default App;