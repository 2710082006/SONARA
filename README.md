# 🎧 SONARA — AI-Powered Music DJ Engine

**Discover music. Create your vibe. Experience music together.**

SONARA is an AI-powered music discovery and listening platform designed to deliver personalized music experiences. It combines intelligent recommendations, AI DJ assistance, collaborative playlists, and real-time social listening experiences in one platform.

## ✨ Features

- **AI DJ Studio:** Generate personalized music recommendations based on moods and preferences.
- **Discover Music:** Explore music and discover tracks through intelligent recommendations.
- **Smart Recommendations:** Personalized music discovery using recommendation logic.
- **Real-Time Listening Lounges:** Join lounges and interact with other listeners.
- **Collaborative Queue:** Add tracks, vote, and reorder the listening queue.
- **Playlists:** Create, manage, and share playlists.
- **Favorites & Recently Played:** Keep track of your music preferences and listening history.
- **Analytics Dashboard:** Explore listening statistics and music activity.
- **Authentication:** Secure user authentication and protected routes.
- **Admin Track Management:** Manage music tracks through administrative functionality.
- **AI Music Assistant:** Get music-related assistance powered by Google Gemini.

## 🛠️ Tech Stack

### Frontend
- React 19
- Vite
- React Router
- Framer Motion
- Recharts
- Axios
- Socket.IO Client
- Lucide React

### Backend
- Node.js
- Express 5
- MongoDB
- Mongoose
- Socket.IO
- JWT Authentication
- bcryptjs
- Multer
- Cloudinary
- Google Gemini API

### Testing
- Vitest
- Supertest
- Coverage V8

## 📁 Project Structure

```text
SONARA/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── socket/
│   │   └── server.js
│   └── package.json
│
├── public/
├── src/
│   ├── assets/
│   ├── components/
│   ├── context/
│   ├── layouts/
│   ├── pages/
│   ├── services/
│   ├── styles/
│   └── utils/
│
├── package.json
└── README.md
```

## 🚀 Getting Started

### Prerequisites

- Node.js
- npm
- MongoDB database
- Google Gemini API key
- Cloudinary account

### 1. Clone the repository

```bash
git clone https://github.com/2710082006/SONARA.git
cd SONARA
```

### 2. Install frontend dependencies

```bash
npm install
```

### 3. Install backend dependencies

```bash
cd backend
npm install
```

### 4. Configure environment variables

Create the required `.env` files in the frontend and backend directories.

Configure your database connection, authentication secrets, Gemini API credentials, Cloudinary credentials, and frontend/backend URLs according to your project configuration.

**Important:** Never commit `.env` files or expose API keys and authentication secrets.

### 5. Start the backend

From the `backend` directory:

```bash
npm run dev
```

### 6. Start the frontend

Open another terminal:

```bash
cd SONARA
npm run dev
```

Open the local URL displayed by Vite in your browser.

## 🧪 Testing

Run backend tests:

```bash
cd backend
npm test
```

Run backend tests with coverage:

```bash
npx vitest run --coverage
```

## 🏗️ Production Build

From the project root:

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

## 🔐 Security

- Environment variables are excluded from Git.
- Authentication middleware protects restricted endpoints.
- Role-based authorization controls administrative access.
- Helmet and CORS are used for backend security configuration.
- Password hashing uses bcryptjs.

## 🌱 Future Enhancements

- More advanced AI-powered music personalization.
- Enhanced listening insights and analytics.
- Improved collaborative listening experiences.
- Further recommendation engine improvements.

## 👩‍💻 Author

**Sanjana Singh**

GitHub: [@2710082006](https://github.com/2710082006)

## 📄 License

This project is currently distributed without a specified open-source license. Contact the author for usage and distribution permissions.
