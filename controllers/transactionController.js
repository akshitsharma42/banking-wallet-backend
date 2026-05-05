const User = require('../models/User');
const Transaction = require('../models/Transaction');
const { detectFraud } = require('../services/fraudDetection');
const { generateReceipt } = require('../services/pdfService');
const path = require('path');

/**
 * @route   POST /api/deposit
 * @desc    Deposit money into own wallet
 */
const deposit = async (req, res) => {
  const { amount } = req.body;

  if (!amount) {
    return res.status(400).json({ success: false, message: 'Amount is required' });
  }

  const depositAmount = Number(amount);
  if (isNaN(depositAmount) || depositAmount <= 0) {
    return res.status(400).json({ success: false, message: 'Amount must be a positive number' });
  }

  if (depositAmount > 100000) {
    return res.status(400).json({ success: false, message: 'Maximum deposit limit is ₹1,00,000 per transaction' });
  }

  try {
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $inc: { balance: depositAmount } },
      { new: true }
    );

    res.json({
      success: true,
      data: {
        newBalance: user.balance,
        deposited: depositAmount,
      },
      message: `₹${depositAmount.toLocaleString('en-IN')} deposited successfully`,
    });
  } catch (error) {
    console.error('Deposit error:', error);
    res.status(500).json({ success: false, message: 'Deposit failed' });
  }
};

/**
 * @route   POST /api/transfer
 * @desc    Transfer money to another user
 */
const transfer = async (req, res) => {
  const { receiverEmail, amount } = req.body;

  if (!receiverEmail || !amount) {
    return res.status(400).json({ success: false, message: 'Receiver email and amount are required' });
  }

  const transferAmount = Number(amount);
  if (isNaN(transferAmount) || transferAmount <= 0) {
    return res.status(400).json({ success: false, message: 'Amount must be a positive number' });
  }

  try {
    const sender = await User.findById(req.user._id);
    const receiver = await User.findOne({ email: receiverEmail });

    if (!receiver) {
      return res.status(404).json({ success: false, message: 'Receiver not found' });
    }

    if (sender._id.toString() === receiver._id.toString()) {
      return res.status(400).json({ success: false, message: 'Cannot transfer to yourself' });
    }

    if (sender.balance < transferAmount) {
      return res.status(400).json({ success: false, message: 'Insufficient balance' });
    }

    // Run fraud detection
    const fraudResult = await detectFraud(sender._id, transferAmount, receiver._id);

    // Deduct from sender
    await User.findByIdAndUpdate(sender._id, { $inc: { balance: -transferAmount } });

    // Credit receiver
    await User.findByIdAndUpdate(receiver._id, { $inc: { balance: transferAmount } });

    // Create transaction record
    const transaction = await Transaction.create({
      fromUserId: sender._id,
      toUserId: receiver._id,
      amount: transferAmount,
      status: fraudResult.status,
      fraudFlags: fraudResult.flags,
    });

    // Generate PDF receipt
    const receiptFileName = await generateReceipt(transaction, sender, receiver);
    transaction.receiptUrl = `/receipts/${receiptFileName}`;
    await transaction.save();

    // Refresh sender balance
    const updatedSender = await User.findById(sender._id);

    res.status(201).json({
      success: true,
      data: {
        transaction: {
          _id: transaction._id,
          fromUser: { name: sender.name, email: sender.email },
          toUser: { name: receiver.name, email: receiver.email },
          amount: transaction.amount,
          status: transaction.status,
          fraudFlags: transaction.fraudFlags,
          receiptUrl: transaction.receiptUrl,
          createdAt: transaction.createdAt,
        },
        newBalance: updatedSender.balance,
      },
    });
  } catch (error) {
    console.error('Transfer error:', error);
    res.status(500).json({ success: false, message: error.message || 'Transfer failed' });
  }
};

/**
 * @route   GET /api/transactions
 * @desc    Get user's transaction history
 */
const getTransactions = async (req, res) => {
  try {
    const userId = req.user._id;
    const transactions = await Transaction.find({
      $or: [{ fromUserId: userId }, { toUserId: userId }],
    })
      .populate('fromUserId', 'name email')
      .populate('toUserId', 'name email')
      .sort({ createdAt: -1 });

    res.json({ success: true, data: transactions });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch transactions' });
  }
};

/**
 * @route   GET /api/transactions/receipt/:id
 * @desc    Download receipt PDF
 */
const downloadReceipt = async (req, res) => {
  try {
    const transaction = await Transaction.findById(req.params.id);
    if (!transaction) {
      return res.status(404).json({ success: false, message: 'Transaction not found' });
    }

    const userId = req.user._id.toString();
    if (
      transaction.fromUserId.toString() !== userId &&
      transaction.toUserId.toString() !== userId
    ) {
      return res.status(403).json({ success: false, message: 'Not authorized to view this receipt' });
    }

    if (!transaction.receiptUrl) {
      return res.status(404).json({ success: false, message: 'Receipt not available' });
    }

    const fileName = path.basename(transaction.receiptUrl);
    const filePath = path.join(__dirname, '..', 'receipts', fileName);

    res.download(filePath, fileName);
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to download receipt' });
  }
};

module.exports = { deposit, transfer, getTransactions, downloadReceipt };
