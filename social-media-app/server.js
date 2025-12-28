const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const path = require('path');
const db = require('./database');

const app = express();
const PORT = 3000;
const JWT_SECRET = 'your-secret-key-change-in-production';

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

// Authentication middleware
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Access token required' });
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Invalid or expired token' });
        }
        req.user = user;
        next();
    });
};

// ==================== AUTH ROUTES ====================

// Register
app.post('/api/auth/register', async (req, res) => {
    const { username, email, password, full_name } = req.body;

    if (!username || !email || !password) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    try {
        const hashedPassword = await bcrypt.hash(password, 10);

        db.run(
            'INSERT INTO users (username, email, password, full_name) VALUES (?, ?, ?, ?)',
            [username, email, hashedPassword, full_name || username],
            function (err) {
                if (err) {
                    if (err.message.includes('UNIQUE')) {
                        return res.status(400).json({ error: 'Username or email already exists' });
                    }
                    return res.status(500).json({ error: 'Registration failed' });
                }

                const token = jwt.sign({ id: this.lastID, username }, JWT_SECRET, { expiresIn: '7d' });
                res.status(201).json({
                    message: 'User registered successfully',
                    token,
                    user: { id: this.lastID, username, email, full_name: full_name || username }
                });
            }
        );
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// Login
app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body;

    db.get('SELECT * FROM users WHERE username = ?', [username], async (err, user) => {
        if (err || !user) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
        res.json({
            token,
            user: {
                id: user.id,
                username: user.username,
                email: user.email,
                full_name: user.full_name,
                bio: user.bio,
                profile_picture: user.profile_picture
            }
        });
    });
});

// ==================== USER ROUTES ====================

// Get current user profile
app.get('/api/users/me', authenticateToken, (req, res) => {
    db.get('SELECT id, username, email, full_name, bio, profile_picture, created_at FROM users WHERE id = ?',
        [req.user.id],
        (err, user) => {
            if (err || !user) {
                return res.status(404).json({ error: 'User not found' });
            }
            res.json(user);
        }
    );
});

// Get user by ID
app.get('/api/users/:id', authenticateToken, (req, res) => {
    const userId = req.params.id;

    db.get(
        `SELECT u.id, u.username, u.full_name, u.bio, u.profile_picture, u.created_at,
     (SELECT COUNT(*) FROM followers WHERE following_id = u.id) as followers_count,
     (SELECT COUNT(*) FROM followers WHERE follower_id = u.id) as following_count,
     (SELECT COUNT(*) FROM posts WHERE user_id = u.id) as posts_count,
     (SELECT COUNT(*) FROM followers WHERE follower_id = ? AND following_id = u.id) as is_following
     FROM users u WHERE u.id = ?`,
        [req.user.id, userId],
        (err, user) => {
            if (err || !user) {
                return res.status(404).json({ error: 'User not found' });
            }
            res.json(user);
        }
    );
});

// Update user profile
app.put('/api/users/me', authenticateToken, (req, res) => {
    const { full_name, bio } = req.body;

    db.run(
        'UPDATE users SET full_name = ?, bio = ? WHERE id = ?',
        [full_name, bio, req.user.id],
        (err) => {
            if (err) {
                return res.status(500).json({ error: 'Update failed' });
            }
            res.json({ message: 'Profile updated successfully' });
        }
    );
});

// Search users
app.get('/api/users/search/:query', authenticateToken, (req, res) => {
    const query = `%${req.params.query}%`;

    db.all(
        'SELECT id, username, full_name, profile_picture FROM users WHERE username LIKE ? OR full_name LIKE ? LIMIT 10',
        [query, query],
        (err, users) => {
            if (err) {
                return res.status(500).json({ error: 'Search failed' });
            }
            res.json(users);
        }
    );
});

// ==================== POST ROUTES ====================

// Create post
app.post('/api/posts', authenticateToken, (req, res) => {
    const { content, image_url } = req.body;

    if (!content) {
        return res.status(400).json({ error: 'Content is required' });
    }

    db.run(
        'INSERT INTO posts (user_id, content, image_url) VALUES (?, ?, ?)',
        [req.user.id, content, image_url || null],
        function (err) {
            if (err) {
                return res.status(500).json({ error: 'Failed to create post' });
            }
            res.status(201).json({
                message: 'Post created successfully',
                postId: this.lastID
            });
        }
    );
});

// Get feed (posts from followed users + own posts)
app.get('/api/posts/feed', authenticateToken, (req, res) => {
    const limit = parseInt(req.query.limit) || 20;
    const offset = parseInt(req.query.offset) || 0;

    db.all(
        `SELECT p.*, u.username, u.full_name, u.profile_picture,
     (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as likes_count,
     (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comments_count,
     (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) as is_liked
     FROM posts p
     JOIN users u ON p.user_id = u.id
     WHERE p.user_id IN (
       SELECT following_id FROM followers WHERE follower_id = ?
       UNION
       SELECT ?
     )
     ORDER BY p.created_at DESC
     LIMIT ? OFFSET ?`,
        [req.user.id, req.user.id, req.user.id, limit, offset],
        (err, posts) => {
            if (err) {
                return res.status(500).json({ error: 'Failed to fetch feed' });
            }
            res.json(posts);
        }
    );
});

// Get posts by user
app.get('/api/posts/user/:userId', authenticateToken, (req, res) => {
    const userId = req.params.userId;

    db.all(
        `SELECT p.*, u.username, u.full_name, u.profile_picture,
     (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as likes_count,
     (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comments_count,
     (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) as is_liked
     FROM posts p
     JOIN users u ON p.user_id = u.id
     WHERE p.user_id = ?
     ORDER BY p.created_at DESC`,
        [req.user.id, userId],
        (err, posts) => {
            if (err) {
                return res.status(500).json({ error: 'Failed to fetch posts' });
            }
            res.json(posts);
        }
    );
});

// Delete post
app.delete('/api/posts/:id', authenticateToken, (req, res) => {
    const postId = req.params.id;

    db.run(
        'DELETE FROM posts WHERE id = ? AND user_id = ?',
        [postId, req.user.id],
        function (err) {
            if (err) {
                return res.status(500).json({ error: 'Failed to delete post' });
            }
            if (this.changes === 0) {
                return res.status(404).json({ error: 'Post not found or unauthorized' });
            }
            res.json({ message: 'Post deleted successfully' });
        }
    );
});

// ==================== COMMENT ROUTES ====================

// Add comment
app.post('/api/posts/:postId/comments', authenticateToken, (req, res) => {
    const { postId } = req.params;
    const { content } = req.body;

    if (!content) {
        return res.status(400).json({ error: 'Content is required' });
    }

    db.run(
        'INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)',
        [postId, req.user.id, content],
        function (err) {
            if (err) {
                return res.status(500).json({ error: 'Failed to add comment' });
            }
            res.status(201).json({
                message: 'Comment added successfully',
                commentId: this.lastID
            });
        }
    );
});

// Get comments for a post
app.get('/api/posts/:postId/comments', authenticateToken, (req, res) => {
    const { postId } = req.params;

    db.all(
        `SELECT c.*, u.username, u.full_name, u.profile_picture
     FROM comments c
     JOIN users u ON c.user_id = u.id
     WHERE c.post_id = ?
     ORDER BY c.created_at ASC`,
        [postId],
        (err, comments) => {
            if (err) {
                return res.status(500).json({ error: 'Failed to fetch comments' });
            }
            res.json(comments);
        }
    );
});

// Delete comment
app.delete('/api/comments/:id', authenticateToken, (req, res) => {
    const commentId = req.params.id;

    db.run(
        'DELETE FROM comments WHERE id = ? AND user_id = ?',
        [commentId, req.user.id],
        function (err) {
            if (err) {
                return res.status(500).json({ error: 'Failed to delete comment' });
            }
            if (this.changes === 0) {
                return res.status(404).json({ error: 'Comment not found or unauthorized' });
            }
            res.json({ message: 'Comment deleted successfully' });
        }
    );
});

// ==================== LIKE ROUTES ====================

// Toggle like
app.post('/api/posts/:postId/like', authenticateToken, (req, res) => {
    const { postId } = req.params;

    // Check if already liked
    db.get(
        'SELECT * FROM likes WHERE post_id = ? AND user_id = ?',
        [postId, req.user.id],
        (err, like) => {
            if (err) {
                return res.status(500).json({ error: 'Failed to process like' });
            }

            if (like) {
                // Unlike
                db.run(
                    'DELETE FROM likes WHERE post_id = ? AND user_id = ?',
                    [postId, req.user.id],
                    (err) => {
                        if (err) {
                            return res.status(500).json({ error: 'Failed to unlike' });
                        }
                        res.json({ message: 'Post unliked', liked: false });
                    }
                );
            } else {
                // Like
                db.run(
                    'INSERT INTO likes (post_id, user_id) VALUES (?, ?)',
                    [postId, req.user.id],
                    (err) => {
                        if (err) {
                            return res.status(500).json({ error: 'Failed to like' });
                        }
                        res.json({ message: 'Post liked', liked: true });
                    }
                );
            }
        }
    );
});

// ==================== FOLLOW ROUTES ====================

// Toggle follow
app.post('/api/users/:userId/follow', authenticateToken, (req, res) => {
    const { userId } = req.params;

    if (parseInt(userId) === req.user.id) {
        return res.status(400).json({ error: 'Cannot follow yourself' });
    }

    // Check if already following
    db.get(
        'SELECT * FROM followers WHERE follower_id = ? AND following_id = ?',
        [req.user.id, userId],
        (err, follow) => {
            if (err) {
                return res.status(500).json({ error: 'Failed to process follow' });
            }

            if (follow) {
                // Unfollow
                db.run(
                    'DELETE FROM followers WHERE follower_id = ? AND following_id = ?',
                    [req.user.id, userId],
                    (err) => {
                        if (err) {
                            return res.status(500).json({ error: 'Failed to unfollow' });
                        }
                        res.json({ message: 'Unfollowed successfully', following: false });
                    }
                );
            } else {
                // Follow
                db.run(
                    'INSERT INTO followers (follower_id, following_id) VALUES (?, ?)',
                    [req.user.id, userId],
                    (err) => {
                        if (err) {
                            return res.status(500).json({ error: 'Failed to follow' });
                        }
                        res.json({ message: 'Followed successfully', following: true });
                    }
                );
            }
        }
    );
});

// Get followers
app.get('/api/users/:userId/followers', authenticateToken, (req, res) => {
    const { userId } = req.params;

    db.all(
        `SELECT u.id, u.username, u.full_name, u.profile_picture,
     (SELECT COUNT(*) FROM followers WHERE follower_id = ? AND following_id = u.id) as is_following
     FROM users u
     JOIN followers f ON u.id = f.follower_id
     WHERE f.following_id = ?`,
        [req.user.id, userId],
        (err, followers) => {
            if (err) {
                return res.status(500).json({ error: 'Failed to fetch followers' });
            }
            res.json(followers);
        }
    );
});

// Get following
app.get('/api/users/:userId/following', authenticateToken, (req, res) => {
    const { userId } = req.params;

    db.all(
        `SELECT u.id, u.username, u.full_name, u.profile_picture,
     (SELECT COUNT(*) FROM followers WHERE follower_id = ? AND following_id = u.id) as is_following
     FROM users u
     JOIN followers f ON u.id = f.following_id
     WHERE f.follower_id = ?`,
        [req.user.id, userId],
        (err, following) => {
            if (err) {
                return res.status(500).json({ error: 'Failed to fetch following' });
            }
            res.json(following);
        }
    );
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 Social Media API running on http://localhost:${PORT}`);
});
