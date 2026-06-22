import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { io } from 'socket.io-client';
import { auth, googleProvider } from './firebase';
import { signInWithPopup, onAuthStateChanged, signOut } from 'firebase/auth';
import './index.css';

const API_URL = 'http://localhost:5000/api';
const socket = io('http://localhost:5000');

function App() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('personal');
  const [tasks, setTasks] = useState([]);
  const [groups, setGroups] = useState([]);
  const [newTitle, setNewTitle] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [showBirthdayToast, setShowBirthdayToast] = useState(false);
  const [modalMode, setModalMode] = useState('create');
  const [groupName, setGroupName] = useState('');
  const [groupType, setGroupType] = useState('family');
  const [joinCode, setJoinCode] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [dob, setDob] = useState('');
  const [isSyncing, setIsSyncing] = useState(true);
  const [isSigningUp, setIsSigningUp] = useState(false);
  const [settings, setSettings] = useState({
    confirmDone: true,
    confirmDelete: true,
    addTaskTop: true
  });

  const settingsRef = useRef(null);
  const profileRef = useRef(null);
  const modalInnerRef = useRef(null);

  // Sync Auth State
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const syncResponse = await axios.post(`${API_URL}/auth/sync`, {
            googleId: firebaseUser.uid,
            email: firebaseUser.email,
            name: firebaseUser.displayName,
            avatar: firebaseUser.photoURL
          });
          
          const userData = syncResponse.data;
          setUser(userData);
          fetchGroups(userData.id);
          fetchTasks(activeTab, userData.id);

          // Birthday Check
          if (userData.dob) {
            const today = new Date().toISOString().slice(5, 10); // MM-DD
            if (userData.dob.slice(5, 10) === today) {
              setShowBirthdayToast(true);
              setTimeout(() => setShowBirthdayToast(false), 5000);
            }
          }

          if ("Notification" in window) {
            Notification.requestPermission();
          }
        } catch (err) {
          console.error("User sync failed:", err);
        } finally {
          setIsSyncing(false);
        }
      } else {
        setUser(null);
        setIsSyncing(false);
      }
    });

    socket.on('refresh_tasks', () => {
      if (user) fetchTasks(activeTab, user.id);
    });

    return () => {
      unsubscribe();
      socket.off('refresh_tasks');
    };
  }, [activeTab]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (settingsRef.current && !settingsRef.current.contains(event.target)) {
        setIsSettingsOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSyncDob = async (e) => {
    e.preventDefault();
    try {
      const firebaseUser = auth.currentUser;
      const syncResponse = await axios.post(`${API_URL}/auth/sync`, {
        googleId: firebaseUser.uid,
        email: firebaseUser.email,
        name: firebaseUser.displayName,
        avatar: firebaseUser.photoURL,
        dob
      });
      setUser(syncResponse.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchTasks = async (space, userId) => {
    try {
      const endpoint = space === 'personal' ? `${API_URL}/tasks/private/${userId}` : `${API_URL}/tasks/${space}`;
      const response = await axios.get(endpoint, { headers: { 'user-id': userId } });
      setTasks(response.data);
      if (space !== 'personal') {
        socket.emit('join_group', space);
      }
    } catch (err) {
      console.error("Error fetching tasks:", err);
    }
  };

  const fetchGroups = async (userId) => {
    try {
      const response = await axios.get(`${API_URL}/groups`, { headers: { 'user-id': userId } });
      setGroups(response.data);
    } catch (err) {
      console.error("Error fetching groups:", err);
    }
  };

  const handleGoogleLogin = async (flow = 'login') => {
    try {
      await signInWithPopup(auth, googleProvider);
      setIsSigningUp(flow === 'signup');
    } catch (err) {
      console.error("Login failed:", err);
      alert(`Login failed: ${err.message}`);
    }
  };

  const handleLogout = () => {
    signOut(auth);
    setIsSigningUp(false);
  };

  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    try {
      const payload = {
        title: newTitle,
        groupId: activeTab === 'personal' ? null : activeTab,
        createdBy: user.id
      };
      const response = await axios.post(`${API_URL}/tasks`, payload, { headers: { 'user-id': user.id } });
      setTasks([...tasks, response.data]);
      setNewTitle('');
      if (activeTab !== 'personal') {
        socket.emit('task_change', activeTab);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleComplete = async (id, currentStatus) => {
    if (settings.confirmDone && !currentStatus) {
      if (!window.confirm("Complete this task?")) return;
    }
    if (settings.confirmDone && currentStatus) {
      if (!window.confirm("Mark as incomplete?")) return;
    }
    try {
      const response = await axios.put(`${API_URL}/tasks/${id}`, { isCompleted: !currentStatus }, { headers: { 'user-id': user.id } });
      setTasks(tasks.map(t => t._id === id ? response.data : t));
      if (activeTab !== 'personal' && activeTab !== 'my-day' && activeTab !== 'important') {
        socket.emit('task_change', activeTab);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleStar = async (id, currentStarred) => {
    try {
      const response = await axios.put(`${API_URL}/tasks/${id}`, { isStarred: !currentStarred }, { headers: { 'user-id': user.id } });
      setTasks(tasks.map(t => t._id === id ? response.data : t));
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteTask = async (taskId) => {
    if (settings.confirmDelete) {
      if (!window.confirm("Delete this task forever?")) return;
    }
    try {
      await axios.delete(`${API_URL}/tasks/${taskId}`, { headers: { 'user-id': user.id } });
      setTasks(tasks.filter(t => t._id !== taskId));
      if (activeTab !== 'personal') {
        socket.emit('task_change', activeTab);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateTaskMeta = async (taskId, field, value) => {
    try {
      const response = await axios.put(`${API_URL}/tasks/${taskId}`, { [field]: value }, { headers: { 'user-id': user.id } });
      setTasks(tasks.map(t => t._id === taskId ? response.data : t));
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateGroup = async () => {
    try {
      const response = await axios.post(`${API_URL}/groups`, { 
        name: groupName,
        groupType 
      }, { headers: { 'user-id': user.id } });
      setGroups([...groups, response.data]);
      setIsModalOpen(false);
      setGroupName('');
      setGroupType('family');
    } catch (err) {
      alert("Failed to create group");
    }
  };

  const handleApproveTask = async (taskId) => {
    try {
      const response = await axios.patch(`${API_URL}/tasks/${taskId}/approve`, {}, { headers: { 'user-id': user.id } });
      setTasks(tasks.map(t => t._id === taskId ? response.data : t));
      socket.emit('task_change', activeTab);
    } catch (err) {
      console.error(err);
    }
  };

  const handleJoinGroup = async () => {
    try {
      const response = await axios.post(`${API_URL}/groups/join`, { joinCode }, { headers: { 'user-id': user.id } });
      setGroups([...groups, response.data]);
      setIsModalOpen(false);
      setJoinCode('');
    } catch (err) {
      alert("Invalid join code");
    }
  };

  if (isSyncing) return <div className="auth-page">Loading...</div>;

  if (!user) {
    return (
      <div className="auth-page" style={{ background: '#ffffff' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '32px' }}>
          <div className="hero-branding">
            <img src="/assets/logo.png" alt="Multi Do" className="hero-logo" />
            <p className="hero-subtitle">Synchronized collaboration, simplified.</p>
          </div>
          
          <div className="auth-card" style={{ width: '100%', maxWidth: '400px', background: '#ffffff', border: '1px solid var(--gray-100)' }}>
            <div className="auth-options">
              <button 
                className="btn btn-primary" 
                onClick={() => handleGoogleLogin('signup')}
                style={{ width: '100%', padding: '16px', gap: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24">
                  <path fill="#ffffff" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#ffffff" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#ffffff" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
                  <path fill="#ffffff" d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                SIGN UP WITH GOOGLE
              </button>
              
              <div className="auth-divider">
                <span>OR</span>
              </div>
              
              <button 
                className="btn btn-outline" 
                onClick={() => handleGoogleLogin('login')}
                style={{ width: '100%', padding: '16px' }}
              >
                LOGIN DIRECTLY
              </button>
            </div>
            <p style={{ fontSize: '11px', color: 'var(--gray-400)', marginTop: '24px', textAlign: 'center' }}>
              By continuing, you agree to Multi Do's Terms of Service.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Initial Sync Flow (If DOB is missing and we came from Sign Up flow)
  if (isSigningUp && !user.dob && user.id) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <h2 style={{ marginBottom: '12px' }}>One last thing...</h2>
          <p className="auth-subtitle">When is your birthday? (Optional)</p>
          <form onSubmit={handleSyncDob}>
            <input 
              type="date" 
              className="input-field" 
              style={{ marginTop: '8px', marginBottom: '24px', padding: '16px' }}
              value={dob}
              onChange={(e) => setDob(e.target.value)}
            />
            <div style={{ display: 'flex', gap: '12px' }}>
              <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Save & Continue</button>
              <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={() => setIsSigningUp(false)}>Skip</button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="app-layout">
      {showBirthdayToast && (
        <div className="birthday-toast">
          Happy Birthday, {user.name}! 🎂
        </div>
      )}

      <aside className="sidebar">
        <div className="sidebar-logo">
          <img src="/assets/logo.png" alt="Multi Do" style={{ width: '100%', maxWidth: '180px' }} />
        </div>

        <div className="sidebar-search">
          <input 
            className="input-field search-large" 
            placeholder="Search tasks or groups..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <nav className="sidebar-section">
          <p className="section-label">Personal</p>
          <div 
            className={`nav-item ${activeTab === 'personal' ? 'active' : ''}`}
            onClick={() => setActiveTab('personal')}
          >
            <span>📋 My Checklist</span>
            <span className="count">{tasks.filter(t => !t.groupId).length}</span>
          </div>
        </nav>

        <nav className="sidebar-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <p className="section-label">Groups</p>
            <span className="icon-btn" style={{ fontSize: '18px' }} onClick={() => { setModalMode('create'); setIsModalOpen(true); }}>+</span>
          </div>
          {groups.map(group => (
            <div 
              key={group._id}
              className={`nav-item ${activeTab === group._id ? 'active' : ''}`}
              onClick={() => setActiveTab(group._id)}
            >
              <span>{group.name}</span>
              <span className="count">{tasks.filter(t => t.groupId === group._id).length}</span>
            </div>
          ))}
          <div 
            className="nav-item join-group-dashed" 
            onClick={() => { setModalMode('join'); setIsModalOpen(true); }}
          >
            <span># Join Group</span>
          </div>
        </nav>

        <div style={{ marginTop: 'auto' }}>
          <button className="btn btn-outline" onClick={handleLogout} style={{ width: '100%' }}>Logout</button>
        </div>
      </aside>

      <main className="main-content">
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
          <div>
            <h2>{activeTab === 'personal' ? 'My Checklist' : groups.find(g => g._id === activeTab)?.name}</h2>
            {activeTab !== 'personal' && (
              <p className="subtitle">Invite Code: <strong>{groups.find(g => g._id === activeTab)?.joinCode}</strong></p>
            )}
          </div>

          <div className="header-actions">
            <button className="icon-btn" onClick={(e) => { e.stopPropagation(); setIsSettingsOpen(!isSettingsOpen); }} title="Settings">
              <img src="/assets/settings.png" alt="Settings" style={{ width: '24px', height: '24px' }} />
            </button>
            <div className="profile-wrapper" style={{ position: 'relative' }} ref={profileRef}>
              <div className="profile-avatar" onClick={(e) => { e.stopPropagation(); setIsProfileOpen(!isProfileOpen); }}>
                {user.avatar ? (
                  <img src={user.avatar} alt="Profile" />
                ) : (
                  <span>{user.name ? user.name[0].toUpperCase() : '?'}</span>
                )}
              </div>
              
              {isProfileOpen && (
                <div className="profile-dropdown">
                  <div style={{ textAlign: 'center', marginBottom: '16px' }}>
                    <p style={{ fontWeight: '800' }}>{user.name}</p>
                    <p style={{ fontSize: '12px', color: 'var(--gray-500)' }}>{user.email}</p>
                  </div>
                  <div style={{ borderTop: '1px solid var(--gray-100)', paddingVertical: '12px', paddingTop: '12px' }}>
                    <p style={{ fontSize: '11px', color: 'var(--gray-400)', textTransform: 'uppercase' }}>Date of Birth</p>
                    <p style={{ fontSize: '13px' }}>{user.dob || 'Not set'}</p>
                  </div>
                  <button className="btn btn-outline" onClick={handleLogout} style={{ width: '100%', marginTop: '16px', fontSize: '12px' }}>Sign Out</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <form onSubmit={handleAddTask} className="add-task-container">
          <span style={{ fontSize: '20px', color: 'var(--gray-400)' }}>+</span>
          <input 
            className="add-task-input" 
            placeholder="Add a new task..." 
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
          />
          <button 
            type="submit" 
            className={`add-task-btn ${newTitle.trim() ? 'active' : ''}`}
          >
            ADD TASK
          </button>
        </form>

        <div className="task-list">
          {tasks
            .filter(t => t.title.toLowerCase().includes(searchQuery.toLowerCase()))
            .filter(t => {
              if (activeTab === 'important') return t.isStarred;
              if (activeTab === 'my-day') return t.inMyDay;
              return true;
            })
            .sort((a, b) => {
              if (settings.addTaskTop) return new Date(b.createdAt) - new Date(a.createdAt);
              return new Date(a.createdAt) - new Date(b.createdAt);
            })
            .map((task) => (
              <div key={task._id} className="task-item-container">
                <div className="task-item">
                  <div 
                    className={`checkbox ${task.isCompleted ? 'checked' : task.approvalStatus === 'pending' ? 'pending' : ''}`}
                    onClick={() => handleToggleComplete(task._id, task.isCompleted)}
                  />
                  <div style={{ flex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span className={`task-title ${task.isCompleted ? 'completed' : ''}`}>
                        {task.title}
                      </span>
                      <div className="task-meta-pills">
                        {task.dueDate && <span className="meta-pill">📅 {new Date(task.dueDate).toLocaleDateString()}</span>}
                        {task.reminderAt && <span className="meta-pill">🔔 {new Date(task.reminderAt).toLocaleString()}</span>}
                        {task.repeat !== 'none' && <span className="meta-pill">🔁 {task.repeat}</span>}
                      </div>
                    </div>
                    
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      {task.approvalStatus === 'pending' && groups.find(g => g._id === activeTab)?.admin === user.id && (
                        <button className="btn btn-primary" style={{ padding: '6px 12px', fontSize: '10px' }} onClick={() => handleApproveTask(task._id)}>
                          APPROVE
                        </button>
                      )}
                      
                      {!task.isCompleted ? (
                        <div className="task-actions">
                          <input 
                            type="date" 
                            className="date-input" 
                            style={{ width: '32px', padding: '0', border: 'none', background: 'transparent' }} 
                            onChange={(e) => handleUpdateTaskMeta(task._id, 'dueDate', e.target.value)}
                            title="Set Due Date"
                          />
                          <button className="icon-button" onClick={() => {
                            const time = prompt("Reminder (YYYY-MM-DD HH:MM):");
                            if (time) handleUpdateTaskMeta(task._id, 'reminderAt', time);
                          }}>🔔</button>
                          <button className="icon-button" onClick={() => {
                            const r = prompt("Repeat: daily, weekly, monthly, none");
                            if (r) handleUpdateTaskMeta(task._id, 'repeat', r);
                          }}>🔁</button>
                        </div>
                      ) : (
                        <button className="trash-btn" onClick={() => handleDeleteTask(task._id)}>
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            <line x1="10" y1="11" x2="10" y2="17"></line>
                            <line x1="14" y1="11" x2="14" y2="17"></line>
                          </svg>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          }
        </div>
      </main>

      {isModalOpen && (
        <div className="auth-page" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 100, background: 'rgba(255,255,255,0.9)' }} onClick={() => setIsModalOpen(false)}>
          <div className="auth-card" style={{ boxShadow: '0 0 40px rgba(0,0,0,0.1)' }} ref={modalInnerRef} onClick={(e) => e.stopPropagation()}>
            <h2>{modalMode === 'create' ? 'Create Group' : 'Join Group'}</h2>
            {modalMode === 'create' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <input 
                  className="input-field" 
                  placeholder="Group Name" 
                  value={groupName} 
                  onChange={(e) => setGroupName(e.target.value)} 
                />
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button 
                    className={`btn ${groupType === 'family' ? 'btn-primary' : 'btn-outline'}`} 
                    style={{ flex: 1 }}
                    onClick={() => setGroupType('family')}
                  >
                    Family
                  </button>
                  <button 
                    className={`btn ${groupType === 'structured' ? 'btn-primary' : 'btn-outline'}`} 
                    style={{ flex: 1 }}
                    onClick={() => setGroupType('structured')}
                  >
                    Structured
                  </button>
                </div>
                <p style={{ fontSize: '12px', color: 'var(--gray-500)', textAlign: 'center' }}>
                  {groupType === 'family' ? "Everyone can add and finish tasks." : "Only admins can add and approve tasks."}
                </p>
              </div>
            ) : (
              <input 
                className="input-field" 
                placeholder="Join Code (6 digits)" 
                value={joinCode} 
                onChange={(e) => setJoinCode(e.target.value)} 
              />
            )}
            <div style={{ display: 'flex', gap: '12px' }}>
              <button 
                className="btn btn-primary" 
                style={{ flex: 1 }} 
                onClick={modalMode === 'create' ? handleCreateGroup : handleJoinGroup}
              >
                Confirm
              </button>
              <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setIsModalOpen(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {isSettingsOpen && (
        <div className="settings-panel animate-slide-in" ref={settingsRef}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <h3>Settings</h3>
            <span style={{ cursor: 'pointer' }} onClick={() => setIsSettingsOpen(false)}>✕</span>
          </div>
          
          <div className="setting-group">
            <p className="setting-label">General</p>
            <div className="setting-item">
              <span>Confirm before completing</span>
              <div 
                className={`toggle ${settings.confirmDone ? 'on' : ''}`}
                onClick={() => setSettings({...settings, confirmDone: !settings.confirmDone})}
              >
                <div className="toggle-handle" />
              </div>
            </div>
            <div className="setting-item">
              <span>Add new tasks on top</span>
              <div 
                className={`toggle ${settings.addTaskTop ? 'on' : ''}`}
                onClick={() => setSettings({...settings, addTaskTop: !settings.addTaskTop})}
              >
                <div className="toggle-handle" />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;