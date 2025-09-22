import mongoose from "mongoose";


const ProductSchema = new mongoose.Schema({

    itemCode:{type:String},
    name: {type:String, required:true},
    description:{type:String, trim:true, maxlength:500},
    price:{type:Number, 
        required:[true, 'Please Provide a Price'],
        min:0
    },
    category:{
        type:String,
        required: [true, 'Please provide a category'],
        trim: true

    },
    sku: {
        type: String,
        trim: true,
        unique: true,
        sparse: true
      },
      barcode: {
        type: String,
        trim: true,
        unique: true,
        sparse: true
      },
      stock: {
        type: Number,
        default: 0,
        min: 0
      },
      taxRate: {
        type: Number,
        default: 0,
        min: 0,
        max: 100
      },
      isActive: {
        type: Boolean,
        default: true
      },
      createdAt: {
        type: Date,
        default: Date.now
      },
      updatedAt: {
        type: Date,
        default: Date.now
      }
});

// Update the updatedAt field before saving
ProductSchema.pre('save', function(next) {
    this.updatedAt = Date.now();
    next();
  });
  
  const Product = mongoose.model('Product', ProductSchema);
  export default Product;
  