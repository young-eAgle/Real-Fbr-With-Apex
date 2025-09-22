import mongoose from 'mongoose';

/**
 * FBR Invoice Item Schema - Exactly matching FBR's required format
 * Based on the FBR documentation Table No. 2
 */
const FbrInvoiceItemSchema = new mongoose.Schema({
  ItemCode: {
    type: String,
    required: true
  },
  ItemName: {
    type: String,
    required: true,
    maxlength: 150
  },
  PCTCode: {
    type: String,
    required: true,
    maxlength: 8
  },
  Quantity: {
    type: Number,
    required: true
  },
  TaxRate: {
    type: Number,
    required: true
  },
  SaleValue: {
    type: Number,
    required: true
  },
  Discount: {
    type: Number,
    default: 0
  },
  FurtherTax: {
    type: Number,
    default: 0
  },
  TaxCharged: {
    type: Number,
    required: true
  },
  TotalAmount: {
    type: Number,
    required: true
  },
  InvoiceType: {
    type: Number,
    required: true,
    enum: [1, 3, 11, 12] // 1: New, 3: Credit, 11: 3rd Schedule New, 12: 3rd Schedule Credit
  },
  RefUSIN: {
    type: String,
    default: ''
  }
});

/**
 * FBR Invoice Schema - Exactly matching FBR's required format
 * Based on the FBR documentation
 */
const FbrInvoiceFormatSchema = new mongoose.Schema({
  // Internal reference to original sale data (optional in simplified approach)
  saleId: {
    type: String,
    default: ''
  },

  // Original sale data as JSON (for simplified approach without Sale model)
  originalSaleData: {
    type: Object
  },

  // FBR required fields
  InvoiceNumber: {
    type: String,
    default: ''
  },
  POSID: {
    type: Number,
    required: true
  },
  USIN: {
    type: String,
    required: true
  },
  RefUSIN: {
    type: String,
    default: ''
  },
  DateTime: {
    type: Date,
    required: true,
    default: Date.now
  },
  BuyerName: {
    type: String,
    maxlength: 150,
    default: ''
  },
  BuyerNTN: {
    type: String,
    maxlength: 9,
    default: ''
  },
  BuyerCNIC: {
    type: String,
    maxlength: 13,
    default: ''
  },
  BuyerPhoneNumber: {
    type: String,
    maxlength: 20,
    default: ''
  },
  TotalSaleValue: {
    type: Number,
    required: true
  },
  TotalTaxCharged: {
    type: Number,
    required: true
  },
  TotalQuantity: {
    type: Number,
    required: true
  },
  Discount: {
    type: Number,
    default: 0
  },
  FurtherTax: {
    type: Number,
    default: 0
  },
  TotalBillAmount: {
    type: Number,
    required: true
  },
  PaymentMode: {
    type: Number,
    required: true,
    enum: [1, 2, 3, 4, 5, 6] // 1: Cash, 2: Card, 3: Gift Voucher, 4: Loyalty Card, 5: Mixed, 6: Cheque
  },
  InvoiceType: {
    type: Number,
    required: true,
    enum: [1, 2, 3] // 1: New, 2: Debit, 3: Credit
  },
  Items: [FbrInvoiceItemSchema],

  // Additional fields for tracking
  status: {
    type: String,
    enum: ['pending', 'submitted', 'failed', 'verified'],
    default: 'pending'
  },
  responseData: {
    type: Object
  },
  errorMessage: {
    type: String
  },
  submittedAt: {
    type: Date
  },
  verifiedAt: {
    type: Date
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// import mongoose from "mongoose";


// const FbrInvoiceSchema = new mongoose.Schema({


//     invoiceNumber:{type:String ,default:''},
//     fbrInvoiceNumber: {type:String},
//     posid:{type:String, required:true},
//     usin :{type:String, required:true},
//     refUsin:String,
//     dateTime: {type:Date, default:Date.now()},
//     buyerName:{type:String, default: 'Walk-in Customer'},
//     buyerNtn:{type:String,default: '1234567-8'},
//     buyerCnic:{type:String, default:'1111122222223'},
//     buyerPhoneNumber:{type:String, default:'923001234567'},
//     items:[
//         {
//             itemCode:{type:String, required:true } ,
//             itemName:{type:String, required:true},
//             pctCode: {type:String, required:true, default:"11001010"},
//             quantity:{type:Number, required:true},
//             taxRate:{type:Number,required:true},
//             saleValue:{type:Number,required:true},
//             discount:Number,
//             furtherTax:Number,
//             taxCharged:{type:Number,required:true},
//             totalAmount:{type:Number,required:true},
//             InvoiceType:{type:Number, default:1 , enum:[1,3,11,12]}, 
//             refUsin:{type:String, default:''},
//         }
//     ],
//     totalSaleValue:{type:Number, required:true},
//     totalTaxCharged:{type:Number,required:true},
//     totalQuantity: {type:Number,required:true},
//     discount:Number,
//     furtherTax:Number,
//     totalBillAmount:{type:Number, required:true},
//     paymentMode:{
//         type:String, enum:["Cash","Card","Gift Voucher","Loyalty Card","Mixed","Cheque"],
//         default:"Cash",
//         required:true,
//     },
//     InvoiceType: {
//       type:String, 
//       required:true,
//       enum:["New", "Debit", "Credit"],
//       default:'New'
//     },
//     status: {
//         type: String,
//         enum: ['pending', 'submitted', 'failed', 'verified'],
//         default: 'pending'
//       },
//       requestPayload: {
//         type: Object
//       },
//       responsePayload: {
//         type: Object
//       },
//       errorMessage: {
//         type: String
//       },
//       submittedAt: {
//         type: Date
//       },
//       verifiedAt: {
//         type: Date
//       },
//       createdAt: {
//         type: Date,
//         default: Date.now
//       }


// });

const FbrInvoice = mongoose.model('FbrInvoiceFormat', FbrInvoiceFormatSchema);
export default FbrInvoice;