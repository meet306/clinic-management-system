const express = require('express');
const router = express.Router();
const { createOrder, verifyPayment, getInvoice, generateInvoicePdf } = require('../controllers/paymentController');
const verifyToken = require('../middleware/authMiddleware');

router.post('/create-order', verifyToken, createOrder);
router.post('/verify', verifyToken, verifyPayment);
router.get('/invoice/:id', verifyToken, getInvoice);
router.get('/invoice/:id/download', verifyToken, generateInvoicePdf); // Fixed param to match controller req.params.id

module.exports = router;
