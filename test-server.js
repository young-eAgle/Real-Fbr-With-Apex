import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

const app = express();

// Middlewares
app.use(express.json());
app.use(cors());

// Simple test routes
app.get("/", (req, res) => {
    res.send("Test server is working");
});

app.get("/api/fbr/status", (req, res) => {
    res.json({
        success: true,
        data: {
            status: "ONLINE",
            message: "Test FBR service is operational",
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
        message: "Invoice Submitted Successfully (Test Mode)",
        data: {
            FBRInvoiceNumber: "TEST-2025-123456",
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
        message: "Invoice verified successfully (Test Mode)",
        data: {
            invoiceNumber: invoiceNumber,
            status: "VERIFIED",
            message: "Invoice verification successful"
        }
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Test server running on port http:localhost:${PORT}`);
});
