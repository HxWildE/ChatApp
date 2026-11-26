<div align="center">

  # 💬 NEXUS — Real-Time Full-Stack Messaging Platform

  <p align="center">
    <b>A modern, high-performance, full-stack real-time messaging application with instant status updates, typing indicators, secure authentication, and cloud media attachments.</b><br/><br/>
    <i>🚀 Actively maintained and upgraded with advanced system design concepts for backend engineering interviews.</i>
  </p>

  <p align="center">
    <a href="#-features">Key Features</a> •
    <a href="#-tech-stack">Tech Stack</a> •
    <a href="#-architecture">Architecture</a> •
    <a href="#-getting-started">Getting Started</a> •
    <a href="#-api-documentation">API Specs</a> •
    <a href="#-socket-events">Socket Events</a>
  </p>

  <!-- Badges -->
  <p align="center">
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 19" />
    <img src="https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-v4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white" alt="Tailwind CSS" />
    <img src="https://img.shields.io/badge/Express-5-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express.js" />
    <img src="https://img.shields.io/badge/MongoDB-Mongoose-47A248?style=for-the-badge&logo=mongodb&logoColor=white" alt="MongoDB" />
    <img src="https://img.shields.io/badge/Socket.io-4.8-010101?style=for-the-badge&logo=socket.io&logoColor=white" alt="Socket.IO" />
    <img src="https://img.shields.io/badge/Google_Gemini-3.5_Flash-4285F4?style=for-the-badge&logo=google&logoColor=white" alt="Google Gemini" />
    <img src="https://img.shields.io/badge/Zod-Schema_Validation-3E67B1?style=for-the-badge&logo=zod&logoColor=white" alt="Zod" />
    <img src="https://img.shields.io/badge/Cloudinary-Media_Uploads-3448C5?style=for-the-badge&logo=cloudinary&logoColor=white" alt="Cloudinary" />
  </p>

</div>

---

## 📸 Overview & UI Preview

NEXUS provides a seamless communication experience built on a responsive dark UI. Users can register accounts, update profile avatars, send real-time text and media messages, and observe online presence alongside typing status updates in real-time.

```
+-----------------------------------------------------------------------------------+
|  NEXUS UI Layout                                                                |
+------------------------------------+----------------------------------------------+
| [Users & Online Status Sidebar]    | [Active Chat Room Header]                   |
| 🟢 Alice (Online - Typing...)     | 💬 Alice (Online)                            |
| ⚪ Bob (Offline)                   |                                              |
|                                    | 📥 Alice: Hey! Are you free for coffee today?|
|                                    |                                              |
|                                    | ✨ [Sure, what time?] [Sounds good!] [Busy]  |
|                                    | [ 📎 Attach Image ] [ Type message... ] [🚀] |
+------------------------------------+----------------------------------------------+
```

---

## ✨ Features

- ⚡ **Redis In-Memory Caching & Avalanche Protection**: Sub-1ms conversation loading powered by **Upstash Redis** Sorted Sets (`ZSET`), negative-rank memory pruning (latest 50 messages in RAM), and 15-18m TTL jitter with seamless fallback to MongoDB.
- 🐰 **RabbitMQ Fast-Fire Asynchronous Pipeline**: Sub-10ms UI write response time via **CloudAMQP RabbitMQ** Topic Exchanges (`chat.exchange`), Publisher Confirms, Dead Letter Queues (`chat.dlq`), and an event-loop co-hosted background consumer with Redis `SETNX` idempotency locks.
- 🤖 **Contextual AI Smart Replies**: Powered by **Google Gemini 3.5 Flash Lite** (`@google/genai`) with sub-400ms inference. Provides 3 intelligent, tone-varied suggestions (affirmative, inquisitive, casual) with an automatic **Multi-Model Fallback Cascade** (`gemini-3.5-flash-lite` ➔ `gemini-3.5-flash` ➔ `gemini-3.8-flash`) and strict JSON schema decoding.
- ⚙️ **AI Suggestions Settings Toggle**: Integrated toggle switch in the menu dropdown backed by persistent `localStorage` (`nexus_ai_smart_replies_enabled`), ensuring 0 API calls and 0 tokens consumed when unneeded.
- ⚡ **Real-Time Messaging**: Built on **Socket.IO** for instant, bi-directional message delivery with zero page refreshes.
- 🟢 **Resilient Typing Indicators**: WhatsApp-grade typing status with a 3-second receiver-side auto-expiry timer, input `onBlur` & chat-switch cleanups, and background tab throttling protection.
- ✓✓ **Delivery & Read Acknowledgment Ticks**: Multi-state message lifecycle (`✓` sent, `✓✓` gray delivered, `✓✓` sky-blue seen) powered by real-time Socket.IO bidirectional ACK loops.
- 📜 **Cursor-Based Pagination**: Highly optimized, O(1) performance message history loading, immune to real-time data shifting.
- 🎨 **Premium "Big Tech" UI**: A hyper-polished, responsive dark mode aesthetic featuring sleek minimalist chat bubbles, edge-to-edge sidebar lists, and fluid transitions.
- 🔤 **Dynamic Font Switcher**: Built-in settings module to toggle instantly between premium UI fonts (Inter, Roboto, Poppins, System) via a global Theme Context.
- 🔐 **Hybrid Stateful Session Auth & Multi-Device Control**: Enterprise-grade hybrid JWT + database session model featuring automated MongoDB TTL cleanup (`expiresAt: 1`), zero-dependency User-Agent device fingerprinting (OS, Browser, Device Type), throttled `lastActive` activity tracking, active multi-device management (`GET /sessions`, `DELETE /sessions/:id`), global logout (`POST /logout-all`), and real-time Socket.IO socket termination upon session revocation.
- 🛡️ **Strict Schema Validation**: End-to-end payload validation powered by **Zod** across authentication and messaging endpoints.
- 🖼️ **Cloud Media Attachments, Canvas Compression & Upload Guardrails**: Profile pictures and media attachments handled seamlessly with **Cloudinary** (including dynamic HEIC auto-transcoding, client-side HTML5 canvas compression, a **strict 3.5MB payload ceiling**, and dedicated **10 uploads/min rate limiting** to prevent Render OOM heap spikes and Cloudinary quota exhaustion).


---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend UI** | **React 19 + Vite** | High performance component-driven single page application |
| **Styling** | **Tailwind CSS v4** | Modern utility-first styling and theme design |
| **State & Router** | **React Router DOM v7** | Single-page client routing and screen management |
| **Notifications** | **React Hot Toast** | Interactive UX feedback and alert toasts |
| **Frontend Cloud** | **Vercel** | Global Edge CDN hosting for reactive React 19 client |
| **Backend Cloud** | **Render** | Persistent Node.js/Express Web Service with WebSocket engine |
| **Media & CDN** | **Cloudinary** | Dynamic cloud transformations and secure media delivery |
| **Backend API** | **Node.js + Express 5** | RESTful backend microservices architecture |
| **Real-Time Engine** | **Socket.IO** | Bi-directional event-driven websocket protocol |
| **Database** | **MongoDB + Mongoose** | NoSQL Document database for persistence |
| **Validation** | **Zod** | Type-safe runtime schema validation |
| **AI & LLM Engine** | **Google Gemini 3.5 Flash Lite (`@google/genai`)** | Contextual real-time smart replies with multi-model fallback cascade |
| **Media Cloud** | **Cloudinary** | Image processing and cloud CDN storage |
| **In-Memory Cache** | **Upstash Redis (`ioredis`)** | Sub-1ms Sorted Set message caching & TTL jitter |
| **Message Broker** | **CloudAMQP RabbitMQ (`amqplib`)** | Fast-Fire async messaging pipeline, Topic Exchanges & DLQ |
| **Security** | **JWT + Bcrypt.js** | Stateless authentication and token verification |

---

## 📐 Architecture

```mermaid
sequenceDiagram
    autonumber
    actor Client as React 19 Client
    participant Express as Express.js API
    participant Gemini as Google Gemini API
    participant Socket as Socket.IO Server
    participant DB as MongoDB Database
    participant Cloud as Cloudinary Storage

    %% Authentication Flow
    Client->>Express: POST /api/auth/signup (User Data)
    Express->>Express: Validate Payload (Zod) & Hash Password
    Express->>DB: Save User Document
    Express-->>Client: Return JWT Token & User Profile

    %% Media Upload Flow
    Client->>Express: PUT /api/auth/update-profile (Image Base64)
    Express->>Cloud: Upload Image
    Cloud-->>Express: Return Secure Image URL
    Express->>DB: Update Profile Picture URL
    Express-->>Client: Updated User Profile

    %% Contextual AI Smart Replies Flow
    Client->>Express: GET /api/ai/smart-replies/:friendId (JWT Session)
    Express->>DB: Query Last 5 Messages Context
    Express->>Gemini: generateContent(systemInstruction, chatTranscript)
    Gemini-->>Express: Strict JSON Array ["Reply 1", "Reply 2", "Reply 3"]
    Express-->>Client: Return { suggestions: [...] } (Rendered as chips)

    %% Real-time Socket Communication
    Client->>Socket: Connect (Secure JWT Cookie)
    Socket->>Socket: Map socket.id -> userId
    Socket-->>Client: Broadcast "getOnlineUsers" Event

    Client->>Socket: Emit "typing" ({ receiverId })
    Socket-->>Client: Forward "typing" to Receiver (3s Auto-Expiry)

    Client->>Express: POST /api/messages/send/:id (Message Content)
    Express->>DB: Store Message Document
    Express->>Socket: Dispatch Real-Time Message Event
    Socket-->>Client: Deliver Message via Socket to Receiver
```

---

## 📁 Repository Structure

```
nexus/
├── client/                     # React 19 + Vite Frontend Application
│   ├── src/
│   │   ├── components/         # Chat Sidebar, Message View, Smart Reply Chips, Navbar & Modals
│   │   ├── context/            # AuthContext, ChatContext (AI suggestions toggle state), SocketContext
│   │   ├── pages/              # Home, Login, Signup, Profile pages
│   │   ├── lib/                # Axios instance & socket setup
│   │   └── App.jsx             # Main router root
│   ├── package.json
│   └── vite.config.js
│
├── server/                     # Node.js + Express + Socket.IO Server
│   ├── controllers/            # Auth, Message & AI request handlers
│   ├── lib/                    # DB connection, Cloudinary & Token helpers
│   ├── middleware/             # Auth middleware, AI rate limiters & Zod validation
│   ├── models/                 # Mongoose User & Message schemas
│   ├── routes/                 # Express API router definitions (auth, messages, ai)
│   ├── services/               # Google Gemini aiService.js (Cascade fallback & JSON schema)
│   ├── socket/                 # Socket.io connection & auth logic
│   ├── server.js               # Express app initialization
│   └── package.json
│
├── docs/                       # Daily progress logs, AI architecture trace & AWS Cloud Masterclass
│   └── 05_INFRASTRUCTURE_AND_DEPLOYMENT/AWS_MASTERCLASS/ # 10-module Deep Dive
│
├── PROJECTREAD/                # Massive 17-part Architectural Documentation
│
└── interviewFinAL/             # ~230+ Deep Dive Technical Interview Questions
```

---

## 🚀 Getting Started

### Prerequisites

Make sure you have the following installed on your development machine:
- **Node.js** `>= 18.0.0`
- **npm** `>= 9.0.0`
- **MongoDB** instance (Local or MongoDB Atlas)
- **Cloudinary** account credentials

---

### Installation & Environment Setup

#### 1. Clone the repository
```bash
git clone https://github.com/HxWildE/NEXUS.git
cd NEXUS
```

#### 2. Configure Backend (`/server`)

Navigate to `server` and install dependencies:
```bash
cd server
npm install
```

Create a `.env` file inside the `server/` directory:
```env
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/nexus?retryWrites=true&w=majority
JWT_SECRET=your_super_secret_jwt_key_here
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
GEMINI_API_KEY=your_google_gemini_api_key_here
```

#### 3. Configure Frontend (`/client`)

Navigate to `client` and install dependencies:
```bash
cd ../client
npm install
```

---

### Running the Application

#### Start the Server (Backend)
```bash
cd server
npm run server
```
> Server runs on `http://localhost:5000`

#### Start the Client (Frontend)
```bash
cd client
npm run dev
```
> App will be accessible at `http://localhost:5173`

---

## 📡 API Documentation

### Auth Endpoints (`/api/auth`)

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :---: |
| `POST` | `/api/auth/signup` | Register a new user account (Zod validated) | ❌ |
| `POST` | `/api/auth/login` | Authenticate user, create session, and issue JWT | ❌ |
| `POST` | `/api/auth/logout` | Clear user session and revoke token | 🟢 |
| `GET` | `/api/auth/sessions` | List all active sessions & connected devices (with current device indicator) | 🟢 |
| `DELETE` | `/api/auth/sessions/:sessionId` | Revoke a specific session & forcibly terminate associated WebSockets | 🟢 |
| `POST` | `/api/auth/logout-all` | Global Logout: Invalidate all sessions across all devices & kick sockets | 🟢 |
| `PUT` | `/api/auth/update-profile` | Upload profile image to Cloudinary (Max 3.5MB, rate limited: 10/min) | 🟢 |
| `GET` | `/api/auth/check` | Verify existing authentication state and active session | 🟢 |

### Message Endpoints (`/api/messages`)

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :---: |
| `GET` | `/api/messages/users` | Fetch sidebar users for conversation list | 🟢 |
| `GET` | `/api/messages/:id` | Fetch conversation history with user `:id` | 🟢 |
| `POST` | `/api/messages/send/:id` | Send text/image message to user `:id` (Max 3.5MB image, rate limited: 10/min) | 🟢 |

### AI Endpoints (`/api/ai`)

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :---: |
| `GET` | `/api/ai/smart-replies/:friendId` | Generates 3 contextual smart replies via Gemini cascade (Rate limit: 30 req/min) | 🟢 |

---

## ⚡ Socket.IO Events Reference

| Event Name | Direction | Payload | Description |
| :--- | :--- | :--- | :--- |
| `connection` | Client ➔ Server | `Cookie: jwt=token` | Authenticates via `io.use()` and registers socket |
| `getOnlineUsers` | Server ➔ Client | `Array<string>` | Emits array of currently active user IDs |
| `typing` | Client ➔ Server ➔ Peer | `{ receiverId }` | Triggers active typing indicator on recipient's UI |
| `stopTyping` | Client ➔ Server ➔ Peer | `{ receiverId }` | Clears active typing indicator on recipient's UI |
| `newMessage` | Server ➔ Client | `MessageObject` | Real-time push of newly received message |
| `disconnect` | Client ➔ Server | - | Cleans up socket mapping & updates online users |

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome!  
Feel free to check out the [issues page](https://github.com/HxWildE/NEXUS/issues).

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'feat: add AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📝 License

Distributed under the ISC License. See `LICENSE` for more information.

<div align="center">
  <p>Crafted with ❤️ by <a href="https://github.com/HxWildE">HxWildE</a></p>
</div>

