const express = require('express');
const router = express.Router();
const { deposit, transfer, getTransactions, downloadReceipt } = require('../controllers/transactionController');
const { protect } = require('../middleware/authMiddleware');

router.post('/deposit', protect, deposit);
router.post('/transfer', protect, transfer);
router.get('/transactions', protect, getTransactions);
router.get('/transactions/receipt/:id', protect, downloadReceipt);

module.exports = router;
