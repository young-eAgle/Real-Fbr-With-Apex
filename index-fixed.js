import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { initializeOracle } from './db/oracle.js';

dotenv.config();

// Intialize Express app
const app = express();

// Middlewares
app.use(express.json());
// Restrict CORS to APEX origin
const allowedOrigins = [
  'http://localhost:8080','http://65.109.123.75:7003'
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

// Simple test routes first
app.get("/", (req,res)=>{
    res.send("Real FBR Api is Working Fine");
});

app.get("/api/fbr/status", (req, res) => {
    res.json({
        success: true,
        data: {
            status: "ONLINE",
            message: "FBR services are operational (base configured)",
            timestamp: new Date().toISOString()
        },
        online: true
    });
});

app.get("/api/fbr/invoices", (req, res) => {
    res.json({
        success: true,
        count: 0,
        data: []
    });
});

app.post("/api/fbr/submit", (req, res) => {
    console.log("Received submit request:", req.body);
    res.json({
        success: true,
        message: "Invoice Submitted Successfully (Mock Mode)",
        data: {
            FBRInvoiceNumber: "FBR-2025-123456",
            Response: "Invoice received successfully",
            Code: "100"
        }
    });
});

app.post("/api/fbr/verify/:invoiceNumber", (req, res) => {
    const { invoiceNumber } = req.params;
    console.log("Received verify request for:", invoiceNumber);
    res.json({
        success: true,
        message: "Invoice verified successfully",
        data: {
            invoiceNumber: invoiceNumber,
            status: "VERIFIED",
            message: "Invoice verification successful"
        }
    });
});

// Initialize Oracle and start server
async function startServer() {
  try {
    await initializeOracle();
    
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, ()=>{
        console.log(`Server running on port http:localhost:${PORT}`);
        console.log('Server started successfully with Oracle!');
    });
  } catch (error) {
    console.error("Server startup error:", error.message);
    process.exit(1);
  }
}

startServer();
