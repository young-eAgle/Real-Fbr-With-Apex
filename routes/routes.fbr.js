import express , {Router} from "express";
import fbrService from "../services/fbrService.js";


const router = Router();

/**
 * @route   GET /api/fbr/status
 * @desc    Check FBR service status
 * @access  Public
 */
router.get("/status", async(req, res)=>{

   try {
     const status = await fbrService.getStatus();
     res.status(200).json({
      success:true,
      data:status
     });
   } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
   }

});

/**
 * @route   POST /api/fbr/submit
 * @desc    Submit a sale to FBR
 * @access  Public
 */


router.post('/submit', async(req, res)=>{


    try {

        const saleData = req.body;


        // Validate required fields
        if(!saleData || !saleData.items || saleData.length ===0){
            return res.status(400).json({
                success:false,
                message:'Invalid sale data items are required.'
            })
        };
        console.log("Intial Data is received without any changes :", saleData)
         // Ensure we have valid data for FBR
     if (!saleData.total) {
        // Calculate total if not provided
        saleData.total = saleData.items.reduce((sum, item) => {
          const itemTotal = (item.price * item.quantity) + (item.taxAmount || 0);
          return sum + itemTotal;
        }, 0);
      }
  
      if (!saleData.subtotal) {
        // Calculate subtotal if not provided
        saleData.subtotal = saleData.items.reduce((sum, item) => {
          return sum + (item.price * item.quantity);
        }, 0);
      }
  
      if (!saleData.taxTotal) {
        // Calculate tax total if not provided
        saleData.taxTotal = saleData.items.reduce((sum, item) => {
          return sum + (item.taxAmount || 0);
        }, 0);
      }
      
      console.log("Sale Data after calculations in routes.fbr.js and this will be submitted to fbrService:",saleData)

      const fbrResponse = await fbrService.submitInvoice(saleData);



      if(fbrResponse.success){
        res.status(200).json({
            success:true,
            message:"Invoice Submitted Successfully",
            data: fbrResponse

        })
      }else{
        res.status(400).json({
            success:false,
            message:"Invoice Submission failed",
            error: fbrResponse.error
        })

      }
  
        
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
})

/**
 * @route   POST /api/fbr/verify/:invoiceNumber
 * @desc    Verify an invoice with FBR
 * @access  Public
 */
router.post('/verify/:invoiceNumber', async(req, res)=>{
    try {
        const { invoiceNumber } = req.params;
        
        if (!invoiceNumber) {
            return res.status(400).json({
                success: false,
                message: 'Invoice number is required'
            });
        }

        const verifyResponse = await fbrService.verifyInvoice(invoiceNumber);
        
        if (verifyResponse.success) {
            res.status(200).json({
                success: true,
                message: "Invoice verified successfully",
                data: verifyResponse
            });
        } else {
            res.status(400).json({
                success: false,
                message: "Invoice verification failed",
                error: verifyResponse.error
            });
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

router.get('/invoices', async(req, res)=>{
    try {
        const invoices = await fbrService.getAllInvoices();
        res.status(200).json({
            success:true,
            count:invoices.length,
            data:invoices
        });
        
    } catch (error) {
        console.error(error);
    res.status(500).json({
        success: false,
        message: 'Server error'
      });
        
    }
})


export default router;




