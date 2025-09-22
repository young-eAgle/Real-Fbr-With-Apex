import axios from "axios";
import { executeQuery, executeTransaction } from "../db/oracle.js";
import https from 'https'
import dotenv from "dotenv";

dotenv.config();

class FbrService {
  constructor() {
    this.apiUrl = process.env.FBR_API_URL;
    this.apiKey = process.env.FBR_API_KEY;
    this.posid = process.env.FBR_POSID || "100000";
    this.useMockService =
      process.env.USE_MOCK_FBR === "true" ||
      (process.env.NODE_ENV !== "production" &&
        process.env.USE_MOCK_FBR !== "false");

    // Control SSL certificate validation
    // WARNING: This should be set to true in production
    this.validateCertificates =
      process.env.FBR_VALIDATE_CERTIFICATES !== "false";

    // Log configuration
    console.log(
      `FBR Service Configuration:\n` +
        `- API URL: ${this.apiUrl}\n` +
        `- Using Mock: ${this.useMockService}\n` +
        `- Validating Certificates: ${this.validateCertificates}`
    );
  }

  // Normalize Authorization header value; accept raw token or full header value
  getAuthorizationHeader() {
    if (!this.apiKey) return undefined;
    const trimmed = String(this.apiKey).trim();
    if (/^Bearer\s+/i.test(trimmed)) return trimmed;
    return `Bearer ${trimmed}`;
  }

  // Format JS Date to "YYYY-MM-DD HH:MM:SS" as required by FBR
  formatDateTimeForFbr(date) {
    const d = date instanceof Date ? date : new Date(date);
    const pad = (n) => String(n).padStart(2, '0');
    const yyyy = d.getFullYear();
    const MM = pad(d.getMonth() + 1);
    const dd = pad(d.getDate());
    const HH = pad(d.getHours());
    const mm = pad(d.getMinutes());
    const ss = pad(d.getSeconds());
    return `${yyyy}-${MM}-${dd} ${HH}:${mm}:${ss}`;
  }

  getAxiosInstance() {
    const httpsAgent = new https.Agent({
      rejectUnauthorized: this.validateCertificates
    });

    return axios.create({
      baseURL: this.apiUrl,
      headers: {
        "Content-Type": "application/json",
        Authorization: this.getAuthorizationHeader(),
      },
      httpsAgent
    });
  }

  formatSaleForFbr(sale) {
    const fbrItems = sale.items.map((item) => {
      // Calculate Tax amount if not provided
      const taxAmount =
        item.taxAmount || item.price * item.quantity * (item.taxRate / 100);
      const subtotal = item.subtotal || item.price * item.quantity + taxAmount;

      // Ensure PCTCode length <= 8 (trim) and not empty (default 00000000)
      const pctCodeRaw = item.product?.pctCode || "00000000";
      const pctCode = String(pctCodeRaw).slice(0, 8);

      return {
        ItemCode: (item.product?.sku || item.product?._id?.toString() || item.itemCode || "").toString(),
        ItemName: item.name || item.product?.name || "",
        PCTCode: pctCode,
        Quantity: Number(item.quantity || 0),
        TaxRate: Number(item.taxRate || item.product?.taxRate || 0),
        SaleValue: Number(item.price || 0) * Number(item.quantity || 0),
        Discount: Number(item.discount || 0),
        FurtherTax: Number(item.furtherTax || 0),
        TaxCharged: Number(taxAmount || 0),
        TotalAmount: Number(subtotal || 0),
        InvoiceType: Number(item.InvoiceType || 1), // 1: New
        RefUSIN: item.RefUSIN ?? null,
      };
    });

    const totalQuantity = fbrItems.reduce(
      (sum, item) => sum + Number(item.Quantity || 0),
      0
    );

    const fbrInvoice = {
      InvoiceNumber: sale.invoiceNumber || "",
      POSID: parseInt(this.posid) || 100000,
      USIN: sale.invoiceNumber || `SALE-${Date.now()}`,
      RefUSIN: sale.refUsin ?? null,
      DateTime: this.formatDateTimeForFbr(sale.createdAt || new Date()),
      BuyerName: sale.customer?.name || "",
      BuyerNTN: sale.customer?.ntn || "",
      BuyerCNIC: sale.customer?.cnic || "",
      BuyerPhoneNumber: sale.customer?.phone || "",
      TotalSaleValue: Number(sale.subtotal || 0), // Exclusive of tax
      TotalTaxCharged: Number(sale.taxTotal || 0),
      TotalQuantity: Number(totalQuantity || 0),
      Discount: Number(sale.discount || 0),
      FurtherTax: Number(sale.furtherTax || 0),
      TotalBillAmount: Number(sale.total || 0),
      PaymentMode: Number(this.mapPaymentMethod(sale.paymentMethod)),
      InvoiceType: Number(sale.InvoiceType || 1), // 1: New
      Items: fbrItems,
    };
    return fbrInvoice;
  }

  /**
   * Map our payment method to FBR's payment mode
   * @param {string|number} paymentMethod - Our internal payment method
   * @returns {number} - FBR payment mode
   */

  mapPaymentMethod(paymentMethod) {
    if (typeof paymentMethod === 'number') return paymentMethod;
    switch (paymentMethod?.toLowerCase()) {
      case "cash":
        return 1;
      case "card":
        return 2;
      case "gift":
      case "gift voucher":
        return 3;
      case "loyalty":
      case "loyalty card":
        return 4;
      case "mixed":
        return 5;
      case "cheque":
        return 6;
      default:
        return 1; // Default to cash
    }
  }

  // Oracle database methods
  async insertInvoiceToOracle(formattedData, saleData, status) {
    const statements = [
      {
        sql: `INSERT INTO FBR_INVOICE (
          INVOICE_NUMBER, POSID, USIN, REF_USIN, DATETIME, BUYER_NAME, BUYER_NTN, 
          BUYER_CNIC, BUYER_PHONE, TOTAL_SALE_VALUE, TOTAL_TAX_CHARGED, TOTAL_QUANTITY,
          DISCOUNT, FURTHER_TAX, TOTAL_BILL_AMOUNT, PAYMENT_MODE, INVOICE_TYPE, STATUS,
          CREATED_AT
        ) VALUES (
          :invoiceNumber, :posid, :usin, :refUsin, TO_TIMESTAMP(:dateTime, 'YYYY-MM-DD HH24:MI:SS'),
          :buyerName, :buyerNtn, :buyerCnic, :buyerPhone, :totalSaleValue, :totalTaxCharged,
          :totalQuantity, :discount, :furtherTax, :totalBillAmount, :paymentMode, :invoiceType,
          :status, SYSTIMESTAMP
        ) RETURNING ID INTO :id`,
        binds: {
          invoiceNumber: formattedData.InvoiceNumber || '',
          posid: formattedData.POSID,
          usin: formattedData.USIN,
          refUsin: formattedData.RefUSIN,
          dateTime: formattedData.DateTime,
          buyerName: formattedData.BuyerName || '',
          buyerNtn: formattedData.BuyerNTN || '',
          buyerCnic: formattedData.BuyerCNIC || '',
          buyerPhone: formattedData.BuyerPhoneNumber || '',
          totalSaleValue: formattedData.TotalSaleValue,
          totalTaxCharged: formattedData.TotalTaxCharged,
          totalQuantity: formattedData.TotalQuantity,
          discount: formattedData.Discount || 0,
          furtherTax: formattedData.FurtherTax || 0,
          totalBillAmount: formattedData.TotalBillAmount,
          paymentMode: formattedData.PaymentMode,
          invoiceType: formattedData.InvoiceType,
          status: status,
          id: { type: 'NUMBER', dir: 'OUT' }
        }
      }
    ];

    // Add item inserts
    for (const item of formattedData.Items) {
      statements.push({
        sql: `INSERT INTO FBR_INVOICE_ITEM (
          INVOICE_ID, ITEM_CODE, ITEM_NAME, PCT_CODE, QUANTITY, TAX_RATE,
          SALE_VALUE, DISCOUNT, FURTHER_TAX, TAX_CHARGED, TOTAL_AMOUNT,
          INVOICE_TYPE, REF_USIN
        ) VALUES (
          :invoiceId, :itemCode, :itemName, :pctCode, :quantity, :taxRate,
          :saleValue, :discount, :furtherTax, :taxCharged, :totalAmount,
          :invoiceType, :refUsin
        )`,
        binds: {
          invoiceId: { type: 'NUMBER', val: null }, // Will be set after first statement
          itemCode: item.ItemCode,
          itemName: item.ItemName,
          pctCode: item.PCTCode,
          quantity: item.Quantity,
          taxRate: item.TaxRate,
          saleValue: item.SaleValue,
          discount: item.Discount || 0,
          furtherTax: item.FurtherTax || 0,
          taxCharged: item.TaxCharged,
          totalAmount: item.TotalAmount,
          invoiceType: item.InvoiceType,
          refUsin: item.RefUSIN
        }
      });
    }

    const results = await executeTransaction(statements);
    const invoiceId = results[0].outBinds.id[0];
    
    // Execute item inserts with the invoice ID
    for (let i = 1; i < statements.length; i++) {
      statements[i].binds.invoiceId.val = invoiceId;
      await executeQuery(statements[i].sql, statements[i].binds);
    }
    
    return invoiceId;
  }

  async updateInvoiceStatus(invoiceId, status, responseData = null, errorMessage = null) {
    const sql = `UPDATE FBR_INVOICE SET 
      STATUS = :status,
      RESPONSE_DATA = :responseData,
      ERROR_MESSAGE = :errorMessage,
      SUBMITTED_AT = CASE WHEN :status = 'submitted' THEN SYSTIMESTAMP ELSE SUBMITTED_AT END,
      VERIFIED_AT = CASE WHEN :status = 'verified' THEN SYSTIMESTAMP ELSE VERIFIED_AT END
      WHERE ID = :invoiceId`;
    
    await executeQuery(sql, {
      status,
      responseData: responseData ? JSON.stringify(responseData) : null,
      errorMessage,
      invoiceId
    });
  }

  async findInvoiceByNumber(invoiceNumber) {
    const sql = `SELECT * FROM FBR_INVOICE WHERE INVOICE_NUMBER = :invoiceNumber`;
    const result = await executeQuery(sql, { invoiceNumber });
    return result.rows[0] || null;
  }

  async getAllInvoices() {
    const sql = `SELECT * FROM FBR_INVOICE ORDER BY CREATED_AT DESC FETCH FIRST 100 ROWS ONLY`;
    const result = await executeQuery(sql);
    return result.rows;
  }

  /**
   * Submit invoice to FBR
   * @param {Object} sale - Our internal sale object
   * @returns {Promise<Object>} - Response with success status and data
   */

  async submitInvoice(saleData) {
    try {
      const formattedData = this.formatSaleForFbr(saleData);

      console.log(
        "Data after Formating using function formatSaleForFbr:",
        formattedData
      );

      // Insert invoice into Oracle
      const invoiceId = await this.insertInvoiceToOracle(formattedData, saleData, "pending");

      // if using mock service, simulate FBR Response.

      if (this.useMockService) {
        return this.mockSubmitInvoice(invoiceId);
      }

      const api = this.getAxiosInstance();
      // Post to official FBR path
      const response = await api.post("/Live/PostData", formattedData);

      // Interpret standard success shape (Code === "100") if present
      const code = response.data?.Code ?? response.data?.code;
      if (code && String(code) !== "100") {
        throw new Error(response.data?.Response || response.data?.message || "FBR rejected invoice");
      }

      const fbrInvoiceNumber = response.data?.FBRInvoiceNumber || response.data?.invoiceNumber || "";
      await this.updateInvoiceStatus(invoiceId, "submitted", response.data);

      return {
        success: true,
        data: response.data,
        fbrInvoiceNumber: fbrInvoiceNumber,
        invoiceId: invoiceId,
      };
    } catch (error) {
      console.error("FBR API Error:", error.response?.data || error.message);

      // when we get error and we need to update that Record with Error.
      if (invoiceId) {
        try {
          await this.updateInvoiceStatus(invoiceId, "failed", null, error.response?.data?.message || error.message);
        } catch (dbError) {
          console.error("Error updating FBR record:", dbError);
        }
      }
      return {
        success: false,
        error: error.response?.data?.message || error.message,
      };
    }
  }

  /**
   * Mock FBR invoice submission for development/testing
   * @param {Object} fbrInvoiceRecord - Our FBR invoice record
   * @returns {Promise<Object>} - Simulated FBR response
   */

  async mockSubmitInvoice(invoiceId) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    if (Math.random() < 0.1) {
      await this.updateInvoiceStatus(invoiceId, "failed", null, "FBR Service temporarily unavailable");
      return {
        success: false,
        error: "FBR Service temporarily unavailable",
      };
    }

    // Generate a mock FBR invoice number
    const fbrInvoiceNumber = `FBR-${new Date().getFullYear()}-${Math.floor(
      Math.random() * 1000000
    )
      .toString()
      .padStart(6, "0")}`;
    
    const responseData = {
      FBRInvoiceNumber: fbrInvoiceNumber,
      Response: "Invoice received successfully",
      Code: "100",
      timestamp: new Date().toISOString(),
    };
    
    await this.updateInvoiceStatus(invoiceId, "submitted", responseData);

    return {
      success: true,
      data: responseData,
      fbrInvoiceNumber,
      invoiceId: invoiceId,
    };
  }

  async verifyInvoice(invoiceNumber) {
    try {
      // Find our record
      const invoice = await this.findInvoiceByNumber(invoiceNumber);

      if (!invoice) {
        return {
          success: false,
          error: "Invoice not found in our records",
        };
      }
      
      // If using mock Service, simulate verification
      if (this.useMockService) {
        return this.mockVerifyInvoice(invoice);
      }

      // Some deployments only return verification within submission response.
      // If a separate verify endpoint is available, integrate here. For now, mark verified locally.
      await this.updateInvoiceStatus(invoice.ID, "verified");

      return {
        success: true,
        data: invoice.RESPONSE_DATA ? JSON.parse(invoice.RESPONSE_DATA) : { invoiceNumber: invoice.INVOICE_NUMBER, status: "VERIFIED" },
        verified: true,
        invoice: invoice,
      };
    } catch (error) {
      console.error(
        `FBR Verification Error:`,
        error.response?.data || error.message
      );
      return {
        success: false,
        error: error.response?.data || error.message,
      };
    }
  }

  /**
   * Mock invoice verification for development/testing
   * @param {Object} fbrInvoiceRecord - Our FBR invoice record
   * @returns {Promise<Object>} - Simulated verification response
   */

  async mockVerifyInvoice(invoice) {
    await new Promise((resolve) => setTimeout(resolve, 300));

    // Update our record
    await this.updateInvoiceStatus(invoice.ID, "verified");

    return {
      success: true,
      data: {
        invoiceNumber: invoice.INVOICE_NUMBER,
        status: "VERIFIED",
        message: "Invoice verification successful",
        timestamp: new Date().toISOString(),
      },
      verified: true,
      invoice: invoice,
    };
  }

  /**
   * Get FBR service status
   * @returns {Promise<Object>} - Response with FBR service status
   */

  async getStatus() {
    try {
      // If using mock service , simulate status check

      if (this.useMockService) {
        return this.mockGetStatus();
      }

      // Some deployments may have a status endpoint; if not, return static online when API key/base is set
      const online = Boolean(this.apiUrl && this.getAuthorizationHeader());
      return {
        success: true,
        data: {
          status: online ? "ONLINE" : "OFFLINE",
          message: online ? "FBR services are operational (base configured)" : "FBR base URL or token not configured",
          timestamp: new Date().toISOString(),
        },
        online,
      };
    } catch (error) {
      console.error("FBR Status Error:", error.response?.data || error.message);

      return {
        success: false,
        error: error.response?.data?.message || error.message,
        online: false,
      };
    }
  }

  /**
   * Mock FBR status check for development/testing
   * @returns {Promise<Object>} - Simulated status response
   */

  async mockGetStatus() {
    // Simulate network delay

    await new Promise((resolve) => setTimeout(resolve, 300));

    return {
      success: true,
      data: {
        status: "ONLINE",
        message: "FBR services are operational",
        timestamp: new Date().toISOString(),
      },
      online: true,
    };
  }
}

export default new FbrService();
