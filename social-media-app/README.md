# SocialHub - Mini Social Media Platform

A modern, feature-rich social media application built with Express.js, SQLite, and vanilla JavaScript.

## Features

### User Management
- ✅ User registration and authentication
- ✅ JWT-based secure authentication
- ✅ User profiles with bio and avatar
- ✅ Profile editing

### Social Features
- ✅ Create, view, and delete posts
- ✅ Like/unlike posts
- ✅ Comment on posts
- ✅ Follow/unfollow users
- ✅ Personalized feed based on followed users
- ✅ User search functionality
- ✅ User suggestions

### UI/UX
- ✅ Modern dark theme with gradients
- ✅ Responsive design
- ✅ Smooth animations and transitions
- ✅ Real-time updates
- ✅ Toast notifications

## Tech Stack

### Backend
- **Express.js** - Web framework
- **SQLite3** - Database
- **bcrypt** - Password hashing
- **jsonwebtoken** - Authentication
- **cors** - Cross-origin resource sharing

### Frontend
- **HTML5** - Structure
- **CSS3** - Styling with modern features
- **JavaScript (ES6+)** - Application logic
- **Google Fonts (Inter)** - Typography

## Installation

1. **Clone or navigate to the project directory:**
   ```bash
   cd social-media-app
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the server:**
   ```bash
   npm start
   ```

   For development with auto-reload:
   ```bash
   npm run dev
   ```

4. **Open your browser:**
   Navigate to `http://localhost:3000`

## Database Schema

### Users Table
- `id` - Primary key
- `username` - Unique username
- `email` - Unique email
- `password` - Hashed password
- `full_name` - Display name
- `bio` - User biography
- `profile_picture` - Avatar URL
- `created_at` - Timestamp

### Posts Table
- `id` - Primary key
- `user_id` - Foreign key to users
- `content` - Post text
- `image_url` - Optional image
- `created_at` - Timestamp

### Comments Table
- `id` - Primary key
- `post_id` - Foreign key to posts
- `user_id` - Foreign key to users
- `content` - Comment text
- `created_at` - Timestamp

### Likes Table
- `id` - Primary key
- `post_id` - Foreign key to posts
- `user_id` - Foreign key to users
- `created_at` - Timestamp
- Unique constraint on (post_id, user_id)

### Followers Table
- `id` - Primary key
- `follower_id` - Foreign key to users (who follows)
- `following_id` - Foreign key to users (who is followed)
- `created_at` - Timestamp
- Unique constraint on (follower_id, following_id)

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user

### Users
- `GET /api/users/me` - Get current user profile
- `GET /api/users/:id` - Get user by ID
- `PUT /api/users/me` - Update profile
- `GET /api/users/search/:query` - Search users
- `POST /api/users/:userId/follow` - Toggle follow
- `GET /api/users/:userId/followers` - Get followers
- `GET /api/users/:userId/following` - Get following

### Posts
- `POST /api/posts` - Create post
- `GET /api/posts/feed` - Get personalized feed
- `GET /api/posts/user/:userId` - Get user's posts
- `DELETE /api/posts/:id` - Delete post

### Comments
- `POST /api/posts/:postId/comments` - Add comment
- `GET /api/posts/:postId/comments` - Get comments
- `DELETE /api/comments/:id` - Delete comment

### Likes
- `POST /api/posts/:postId/like` - Toggle like

## Usage

1. **Register an account** or **login** with existing credentials
2. **Create posts** by clicking on "What's on your mind?"
3. **Like and comment** on posts in your feed
4. **Search for users** using the search bar
5. **Follow users** to see their posts in your feed
6. **Edit your profile** by clicking on your profile and then "Edit Profile"

## Security Features

- Password hashing with bcrypt
- JWT token-based authentication
- Protected API routes
- SQL injection prevention with parameterized queries
- XSS protection with HTML escaping

## Future Enhancements

- Image upload functionality
- Real-time notifications
- Direct messaging
- Hashtags and mentions
- Post sharing
- Stories feature
- Dark/light theme toggle
- Email verification
- Password reset

## License

MIT License - Feel free to use this project for learning and development.

## Author

Created as a demonstration of full-stack web development skills.
