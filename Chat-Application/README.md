# Real-Time Chat Application

A full-stack real-time chat application built with Node.js, Express, Socket.IO, MongoDB, React, and Tailwind CSS.

## Features

### Authentication & Profile
- ✅ User registration and login with JWT authentication
- ✅ Mandatory profile setup (First Name, Last Name, Profile Picture)
- ✅ Profile editing functionality
- ✅ Public and private route protection

### Real-Time Messaging
- ✅ Real-time message sending and receiving using Socket.IO
- ✅ Private one-to-one chats
- ✅ Group chats with multiple users
- ✅ Chat history stored in MongoDB
- ✅ Message encryption toggle (encrypts messages in database)

### User Experience
- ✅ Online/Offline status indicators (green dot for online)
- ✅ Typing indicators
- ✅ Browser notifications for new messages
- ✅ Search functionality for chats and contacts
- ✅ Responsive design for mobile and desktop

### File Sharing
- ✅ Send images with preview
- ✅ Click to enlarge images
- ✅ Download images and documents
- ✅ Support for multiple file types (images, PDFs, documents, etc.)

### Additional Features
- ✅ Emoji picker for messages
- ✅ Delete chat/contact functionality
- ✅ Logout functionality
- ✅ Beautiful UI with animations
- ✅ Clean and modern design with Tailwind CSS

## Tech Stack

### Backend
- Node.js
- Express.js
- Socket.IO
- MongoDB with Mongoose
- JWT for authentication
- Multer for file uploads
- Crypto for message encryption

### Frontend
- React
- React Router
- Socket.IO Client
- Axios
- Tailwind CSS
- Emoji Picker React

## Installation

### Prerequisites
- Node.js (v14 or higher)
- MongoDB (local or MongoDB Atlas)
- npm or yarn

### Setup Steps

1. **Clone or navigate to the project directory**
   ```bash
   cd Chat-Application
   ```

2. **Install root dependencies**
   ```bash
   npm install
   ```

3. **Install server dependencies**
   ```bash
   cd server
   npm install
   ```

4. **Install client dependencies**
   ```bash
   cd ../client
   npm install
   ```

5. **Set up environment variables**

   Create a `.env` file in the `server` directory:
   ```env
   PORT=5000
   MONGODB_URI=mongodb://localhost:27017/chat-application
   JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
   ENCRYPTION_KEY=your-32-character-secret-key-here!!
   NODE_ENV=development
   CLIENT_URL=http://localhost:3000
   ```

6. **Start MongoDB**
   Make sure MongoDB is running on your system. If using MongoDB Atlas, update the `MONGODB_URI` in the `.env` file.

7. **Run the application**

   From the root directory, run:
   ```bash
   npm run dev
   ```

   This will start both the server (port 5000) and client (port 3000) concurrently.

   Or run them separately:
   
   **Terminal 1 (Server):**
   ```bash
   cd server
   npm run dev
   ```

   **Terminal 2 (Client):**
   ```bash
   cd client
   npm start
   ```

## Usage

1. **Sign Up**: Create a new account with email and password
2. **Complete Profile**: Add your first name, last name, and profile picture (mandatory)
3. **Start Chatting**: 
   - Search for contacts in the "Contacts" tab
   - Click on a contact to start a private chat
   - Create a group chat using the "+" button
4. **Send Messages**: 
   - Type your message and press Enter
   - Use the emoji picker (😊) to add emojis
   - Attach files using the paperclip icon (📎)
   - Toggle encryption to encrypt messages in the database
5. **Manage Chats**: 
   - Delete chats using the delete button
   - Edit your profile by clicking on your profile picture
   - Logout using the logout button

## Project Structure

```
Chat-Application/
├── server/
│   ├── models/          # MongoDB models (User, Chat, Message)
│   ├── routes/          # API routes (auth, users, chats, messages, upload)
│   ├── middleware/      # Authentication middleware
│   ├── utils/           # Utility functions (encryption)
│   ├── uploads/         # Uploaded files (created automatically)
│   └── index.js         # Server entry point
├── client/
│   ├── public/          # Public assets
│   └── src/
│       ├── components/  # React components
│       ├── context/     # React contexts (Auth, Socket)
│       ├── pages/       # Page components
│       └── App.js       # Main app component
├── package.json         # Root package.json
└── README.md           # This file
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user

### Users
- `PUT /api/users/profile` - Update user profile
- `GET /api/users/search?q=searchTerm` - Search users
- `GET /api/users/:id` - Get user by ID

### Chats
- `POST /api/chats/private` - Create/get private chat
- `POST /api/chats/group` - Create group chat
- `GET /api/chats` - Get all user chats
- `GET /api/chats/:id` - Get single chat
- `DELETE /api/chats/:id` - Delete chat

### Messages
- `POST /api/messages` - Send message
- `GET /api/messages/chat/:chatId` - Get chat messages
- `DELETE /api/messages/:id` - Delete message

### Upload
- `POST /api/upload` - Upload file

## Socket.IO Events

### Client to Server
- `user-online` - User comes online
- `join-chat` - Join a chat room
- `leave-chat` - Leave a chat room
- `send-message` - Send a message
- `typing-start` - User starts typing
- `typing-stop` - User stops typing

### Server to Client
- `user-status-change` - User online/offline status changed
- `receive-message` - New message received
- `typing` - Someone is typing
- `typing-stopped` - Typing stopped

## Security Features

- JWT-based authentication
- Password hashing with bcrypt
- Message encryption option (AES-256-CBC)
- Protected API routes
- Secure file uploads

## Responsive Design

The application is fully responsive and works on:
- Desktop (1024px+)
- Tablet (768px - 1023px)
- Mobile (< 768px)

## Browser Notifications

The app requests browser notification permission on first load. Notifications will show when you receive new messages in chats you're not currently viewing.

## Notes

- Make sure MongoDB is running before starting the server
- The encryption feature encrypts messages in the database when enabled
- Uploaded files are stored in `server/uploads/` directory
- Maximum file size: 10MB
- Supported file types: images, PDF, DOC, DOCX, TXT, ZIP, RAR

## Troubleshooting

1. **MongoDB connection error**: Ensure MongoDB is running and the connection string is correct
2. **Port already in use**: Change the PORT in `.env` file
3. **CORS errors**: Check CLIENT_URL in server `.env` matches your React app URL
4. **File upload fails**: Ensure `server/uploads/` directory exists and has write permissions

## License

This project is open source and available for personal and commercial use.

## Contributing

Feel free to submit issues and enhancement requests!

