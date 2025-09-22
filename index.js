import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { initializeOracle } from './db/oracle.js';
import fbrRoutes from './routes/routes.fbr.js';

dotenv.config();

// Intialize Express app
const app = express();

// Middlewares
app.use(express.json());
// Restrict CORS to APEX origin
const allowedOrigins = [
  'http://localhost:8080'
];
app.use(cors({
  origin: function(origin, callback) {
    if (!origin) return callback(null, true); // allow same-origin/no-origin (like curl/postman)
    if (allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Not allowed by CORS'));
  },
  methods: ['GET','POST','PUT','DELETE','OPTIONS'],
  allowedHeaders: ['Content-Type','x-api-key','Authorization'],
  credentials: false
}));
app.options('*', cors());

// Routes
app.use('/api/fbr', fbrRoutes);

// Default Route
app.get("/", (req,res)=>{
    res.send("Real FBR Api is Working Fine");
})

// Initialize Oracle and start server
async function startServer() {
  try {
    await initializeOracle();
    
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, ()=>{
        console.log(`Server running on port http:localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Server startup error:", error.message);
    process.exit(1);
  }
}

startServer();





