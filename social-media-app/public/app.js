// API Configuration
const API_URL = 'http://localhost:3000/api';
let currentUser = null;
let authToken = null;
let currentPostId = null;
let currentProfileUserId = null;

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
    setupEventListeners();
});

// Check authentication
function checkAuth() {
    authToken = localStorage.getItem('authToken');
    const userData = localStorage.getItem('userData');

    if (authToken && userData) {
        currentUser = JSON.parse(userData);
        showApp();
        loadFeed();
        loadSuggestions();
    } else {
        showAuthModal();
    }
}

// Setup event listeners
function setupEventListeners() {
    // Auth tabs
    document.querySelectorAll('.auth-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            const tabName = tab.dataset.tab;
            switchAuthTab(tabName);
        });
    });

    // Auth forms
    document.getElementById('loginForm').addEventListener('submit', handleLogin);
    document.getElementById('registerForm').addEventListener('submit', handleRegister);

    // Navigation
    document.getElementById('homeBtn').addEventListener('click', showFeed);
    document.getElementById('profileBtn').addEventListener('click', () => showProfile(currentUser.id));
    document.getElementById('logoutBtn').addEventListener('click', handleLogout);

    // Create post
    document.getElementById('createPostInput').addEventListener('click', () => {
        document.getElementById('createPostModal').classList.add('active');
    });
    document.getElementById('closeCreatePost').addEventListener('click', () => {
        document.getElementById('createPostModal').classList.remove('active');
    });
    document.getElementById('createPostForm').addEventListener('submit', handleCreatePost);

    // Edit profile
    document.getElementById('editProfileBtn').addEventListener('click', () => {
        document.getElementById('editProfileModal').classList.add('active');
        loadEditProfileForm();
    });
    document.getElementById('closeEditProfile').addEventListener('click', () => {
        document.getElementById('editProfileModal').classList.remove('active');
    });
    document.getElementById('editProfileForm').addEventListener('submit', handleEditProfile);

    // Comments
    document.getElementById('closeComments').addEventListener('click', () => {
        document.getElementById('commentsModal').classList.remove('active');
    });
    document.getElementById('addCommentForm').addEventListener('submit', handleAddComment);

    // Search
    let searchTimeout;
    document.getElementById('searchInput').addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        const query = e.target.value.trim();

        if (query.length > 0) {
            searchTimeout = setTimeout(() => searchUsers(query), 300);
        } else {
            document.getElementById('searchResults').classList.remove('active');
        }
    });

    // Follow button
    document.getElementById('followUserBtn').addEventListener('click', handleFollowToggle);

    // Close modals on outside click
    window.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal')) {
            e.target.classList.remove('active');
        }
    });
}

// Auth functions
function switchAuthTab(tabName) {
    document.querySelectorAll('.auth-tab').forEach(tab => {
        tab.classList.remove('active');
    });
    document.querySelectorAll('.auth-form').forEach(form => {
        form.classList.remove('active');
    });

    document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');
    document.getElementById(`${tabName}Form`).classList.add('active');
}

async function handleLogin(e) {
    e.preventDefault();

    const username = document.getElementById('loginUsername').value;
    const password = document.getElementById('loginPassword').value;

    try {
        const response = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (response.ok) {
            authToken = data.token;
            currentUser = data.user;
            localStorage.setItem('authToken', authToken);
            localStorage.setItem('userData', JSON.stringify(currentUser));

            showApp();
            loadFeed();
            loadSuggestions();
            showNotification('Welcome back!', 'success');
        } else {
            showNotification(data.error || 'Login failed', 'error');
        }
    } catch (error) {
        showNotification('Network error. Please try again.', 'error');
    }
}

async function handleRegister(e) {
    e.preventDefault();

    const username = document.getElementById('registerUsername').value;
    const email = document.getElementById('registerEmail').value;
    const full_name = document.getElementById('registerFullName').value;
    const password = document.getElementById('registerPassword').value;

    try {
        const response = await fetch(`${API_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, email, full_name, password })
        });

        const data = await response.json();

        if (response.ok) {
            authToken = data.token;
            currentUser = data.user;
            localStorage.setItem('authToken', authToken);
            localStorage.setItem('userData', JSON.stringify(currentUser));

            showApp();
            loadFeed();
            loadSuggestions();
            showNotification('Account created successfully!', 'success');
        } else {
            showNotification(data.error || 'Registration failed', 'error');
        }
    } catch (error) {
        showNotification('Network error. Please try again.', 'error');
    }
}

function handleLogout() {
    localStorage.removeItem('authToken');
    localStorage.removeItem('userData');
    authToken = null;
    currentUser = null;
    showAuthModal();
    showNotification('Logged out successfully', 'success');
}

// UI functions
function showAuthModal() {
    document.getElementById('authModal').classList.add('active');
    document.getElementById('app').style.display = 'none';
}

function showApp() {
    document.getElementById('authModal').classList.remove('active');
    document.getElementById('app').style.display = 'block';
    updateUserAvatar();
}

function updateUserAvatar() {
    const avatarElements = document.querySelectorAll('#createPostAvatar');
    avatarElements.forEach(el => {
        el.innerHTML = `<span>${currentUser.username.charAt(0).toUpperCase()}</span>`;
    });
}

function showFeed() {
    document.querySelectorAll('.view').forEach(view => view.classList.remove('active'));
    document.getElementById('feedView').classList.add('active');
    loadFeed();
}

function showProfile(userId) {
    currentProfileUserId = userId;
    document.querySelectorAll('.view').forEach(view => view.classList.remove('active'));
    document.getElementById('profileView').classList.add('active');
    loadProfile(userId);
    loadUserPosts(userId);
}

// Feed functions
async function loadFeed() {
    const container = document.getElementById('postsContainer');
    container.innerHTML = '<div class="loading">Loading posts...</div>';

    try {
        const response = await fetch(`${API_URL}/posts/feed`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        const posts = await response.json();

        if (posts.length === 0) {
            container.innerHTML = '<div class="loading">No posts yet. Follow some users or create your first post!</div>';
            return;
        }

        container.innerHTML = posts.map(post => createPostHTML(post)).join('');
        attachPostEventListeners();
    } catch (error) {
        container.innerHTML = '<div class="loading">Failed to load posts</div>';
    }
}

function createPostHTML(post) {
    const timeAgo = getTimeAgo(post.created_at);
    const isLiked = post.is_liked > 0;

    return `
    <div class="card post-card" data-post-id="${post.id}">
      <div class="post-header">
        <div class="user-avatar user-avatar-small" onclick="showProfile(${post.user_id})">
          <span>${post.username.charAt(0).toUpperCase()}</span>
        </div>
        <div class="post-user-info">
          <div class="post-username" onclick="showProfile(${post.user_id})" style="cursor: pointer;">
            ${post.full_name}
          </div>
          <div class="post-time">${timeAgo}</div>
        </div>
        ${post.user_id === currentUser.id ? `
          <button class="post-menu-btn" onclick="deletePost(${post.id})">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
            </svg>
          </button>
        ` : ''}
      </div>
      <div class="post-content">${escapeHTML(post.content)}</div>
      ${post.image_url ? `<img src="${post.image_url}" alt="Post image" class="post-image">` : ''}
      <div class="post-actions">
        <button class="post-action-btn ${isLiked ? 'liked' : ''}" onclick="toggleLike(${post.id})">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="${isLiked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
          </svg>
          <span>${post.likes_count}</span>
        </button>
        <button class="post-action-btn" onclick="showComments(${post.id})">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
          </svg>
          <span>${post.comments_count}</span>
        </button>
      </div>
    </div>
  `;
}

function attachPostEventListeners() {
    // Event listeners are attached via onclick in HTML for simplicity
}

// Post functions
async function handleCreatePost(e) {
    e.preventDefault();

    const content = document.getElementById('postContent').value;
    const image_url = document.getElementById('postImage').value;

    try {
        const response = await fetch(`${API_URL}/posts`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify({ content, image_url })
        });

        if (response.ok) {
            document.getElementById('createPostModal').classList.remove('active');
            document.getElementById('createPostForm').reset();
            loadFeed();
            showNotification('Post created successfully!', 'success');
        } else {
            showNotification('Failed to create post', 'error');
        }
    } catch (error) {
        showNotification('Network error. Please try again.', 'error');
    }
}

async function deletePost(postId) {
    if (!confirm('Are you sure you want to delete this post?')) return;

    try {
        const response = await fetch(`${API_URL}/posts/${postId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (response.ok) {
            loadFeed();
            showNotification('Post deleted successfully', 'success');
        } else {
            showNotification('Failed to delete post', 'error');
        }
    } catch (error) {
        showNotification('Network error. Please try again.', 'error');
    }
}

async function toggleLike(postId) {
    try {
        const response = await fetch(`${API_URL}/posts/${postId}/like`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (response.ok) {
            loadFeed();
        }
    } catch (error) {
        console.error('Failed to toggle like:', error);
    }
}

// Comments functions
async function showComments(postId) {
    currentPostId = postId;
    document.getElementById('commentsModal').classList.add('active');

    const container = document.getElementById('commentsContainer');
    container.innerHTML = '<div class="loading">Loading comments...</div>';

    try {
        const response = await fetch(`${API_URL}/posts/${postId}/comments`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        const comments = await response.json();

        if (comments.length === 0) {
            container.innerHTML = '<div class="loading-small">No comments yet. Be the first to comment!</div>';
            return;
        }

        container.innerHTML = comments.map(comment => `
      <div class="comment-item">
        <div class="comment-header">
          <div class="user-avatar user-avatar-small">
            <span>${comment.username.charAt(0).toUpperCase()}</span>
          </div>
          <div>
            <div class="comment-username">${comment.full_name}</div>
            <div class="comment-time">${getTimeAgo(comment.created_at)}</div>
          </div>
        </div>
        <div class="comment-content">${escapeHTML(comment.content)}</div>
      </div>
    `).join('');
    } catch (error) {
        container.innerHTML = '<div class="loading-small">Failed to load comments</div>';
    }
}

async function handleAddComment(e) {
    e.preventDefault();

    const content = document.getElementById('commentInput').value;

    try {
        const response = await fetch(`${API_URL}/posts/${currentPostId}/comments`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify({ content })
        });

        if (response.ok) {
            document.getElementById('commentInput').value = '';
            showComments(currentPostId);
            loadFeed();
        } else {
            showNotification('Failed to add comment', 'error');
        }
    } catch (error) {
        showNotification('Network error. Please try again.', 'error');
    }
}

// Profile functions
async function loadProfile(userId) {
    try {
        const response = await fetch(`${API_URL}/users/${userId}`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        const user = await response.json();

        document.getElementById('profileAvatar').innerHTML = `<span>${user.username.charAt(0).toUpperCase()}</span>`;
        document.getElementById('profileFullName').textContent = user.full_name;
        document.getElementById('profileUsername').textContent = `@${user.username}`;
        document.getElementById('profileBio').textContent = user.bio || 'No bio yet';
        document.getElementById('postsCount').textContent = user.posts_count;
        document.getElementById('followersCount').textContent = user.followers_count;
        document.getElementById('followingCount').textContent = user.following_count;

        // Show appropriate buttons
        if (userId == currentUser.id) {
            document.getElementById('editProfileBtn').style.display = 'block';
            document.getElementById('followUserBtn').style.display = 'none';
        } else {
            document.getElementById('editProfileBtn').style.display = 'none';
            document.getElementById('followUserBtn').style.display = 'block';
            document.getElementById('followUserBtn').textContent = user.is_following > 0 ? 'Unfollow' : 'Follow';
            document.getElementById('followUserBtn').classList.toggle('btn-secondary', user.is_following > 0);
            document.getElementById('followUserBtn').classList.toggle('btn-primary', user.is_following === 0);
        }
    } catch (error) {
        showNotification('Failed to load profile', 'error');
    }
}

async function loadUserPosts(userId) {
    const container = document.getElementById('userPostsContainer');
    container.innerHTML = '<div class="loading">Loading posts...</div>';

    try {
        const response = await fetch(`${API_URL}/posts/user/${userId}`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        const posts = await response.json();

        if (posts.length === 0) {
            container.innerHTML = '<div class="loading">No posts yet</div>';
            return;
        }

        container.innerHTML = posts.map(post => createPostHTML(post)).join('');
    } catch (error) {
        container.innerHTML = '<div class="loading">Failed to load posts</div>';
    }
}

function loadEditProfileForm() {
    document.getElementById('editFullName').value = currentUser.full_name;
    document.getElementById('editBio').value = currentUser.bio || '';
}

async function handleEditProfile(e) {
    e.preventDefault();

    const full_name = document.getElementById('editFullName').value;
    const bio = document.getElementById('editBio').value;

    try {
        const response = await fetch(`${API_URL}/users/me`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify({ full_name, bio })
        });

        if (response.ok) {
            currentUser.full_name = full_name;
            currentUser.bio = bio;
            localStorage.setItem('userData', JSON.stringify(currentUser));

            document.getElementById('editProfileModal').classList.remove('active');
            loadProfile(currentUser.id);
            showNotification('Profile updated successfully!', 'success');
        } else {
            showNotification('Failed to update profile', 'error');
        }
    } catch (error) {
        showNotification('Network error. Please try again.', 'error');
    }
}

async function handleFollowToggle() {
    try {
        const response = await fetch(`${API_URL}/users/${currentProfileUserId}/follow`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (response.ok) {
            loadProfile(currentProfileUserId);
            showNotification('Success!', 'success');
        } else {
            showNotification('Failed to update follow status', 'error');
        }
    } catch (error) {
        showNotification('Network error. Please try again.', 'error');
    }
}

// Search functions
async function searchUsers(query) {
    try {
        const response = await fetch(`${API_URL}/users/search/${encodeURIComponent(query)}`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        const users = await response.json();
        displaySearchResults(users);
    } catch (error) {
        console.error('Search failed:', error);
    }
}

function displaySearchResults(users) {
    const container = document.getElementById('searchResults');

    if (users.length === 0) {
        container.innerHTML = '<div class="loading-small">No users found</div>';
        container.classList.add('active');
        return;
    }

    container.innerHTML = users.map(user => `
    <div class="search-result-item" onclick="showProfile(${user.id}); document.getElementById('searchResults').classList.remove('active'); document.getElementById('searchInput').value = '';">
      <div class="user-avatar user-avatar-small">
        <span>${user.username.charAt(0).toUpperCase()}</span>
      </div>
      <div>
        <div style="font-weight: 600;">${user.full_name}</div>
        <div style="font-size: 0.875rem; color: var(--text-secondary);">@${user.username}</div>
      </div>
    </div>
  `).join('');

    container.classList.add('active');
}

// Suggestions
async function loadSuggestions() {
    const container = document.getElementById('suggestionsContainer');

    try {
        const response = await fetch(`${API_URL}/users/search/a`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        const users = await response.json();
        const suggestions = users.filter(u => u.id !== currentUser.id).slice(0, 5);

        if (suggestions.length === 0) {
            container.innerHTML = '<div class="loading-small">No suggestions</div>';
            return;
        }

        container.innerHTML = suggestions.map(user => `
      <div class="suggestion-item" onclick="showProfile(${user.id})">
        <div class="user-avatar user-avatar-small">
          <span>${user.username.charAt(0).toUpperCase()}</span>
        </div>
        <div class="suggestion-info">
          <div class="suggestion-name">${user.full_name}</div>
          <div class="suggestion-username">@${user.username}</div>
        </div>
      </div>
    `).join('');
    } catch (error) {
        container.innerHTML = '<div class="loading-small">Failed to load</div>';
    }
}

// Utility functions
function getTimeAgo(timestamp) {
    const now = new Date();
    const past = new Date(timestamp);
    const seconds = Math.floor((now - past) / 1000);

    if (seconds < 60) return 'Just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;

    return past.toLocaleDateString();
}

function escapeHTML(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showNotification(message, type) {
    // Simple console notification (you can enhance this with a toast library)
    console.log(`[${type.toUpperCase()}] ${message}`);

    // Create a simple toast
    const toast = document.createElement('div');
    toast.style.cssText = `
    position: fixed;
    top: 90px;
    right: 20px;
    background: ${type === 'success' ? '#10b981' : '#ef4444'};
    color: white;
    padding: 1rem 1.5rem;
    border-radius: 10px;
    box-shadow: 0 10px 40px rgba(0,0,0,0.3);
    z-index: 10000;
    animation: slideIn 0.3s ease;
  `;
    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => {
        toast.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Add CSS for toast animations
const style = document.createElement('style');
style.textContent = `
  @keyframes slideIn {
    from {
      transform: translateX(400px);
      opacity: 0;
    }
    to {
      transform: translateX(0);
      opacity: 1;
    }
  }
  
  @keyframes slideOut {
    from {
      transform: translateX(0);
      opacity: 1;
    }
    to {
      transform: translateX(400px);
      opacity: 0;
    }
  }
`;
document.head.appendChild(style);
