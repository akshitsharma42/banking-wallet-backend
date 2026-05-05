const Transaction = require('../models/Transaction');
const User = require('../models/User');

/**
 * Fraud Detection Engine
 * Analyzes transaction risk based on multiple signals
 *
 * @param {string} userId - Sender's user ID
 * @param {number} amount - Transaction amount
 * @param {string} receiverId - Receiver's user ID
 * @returns {{ risk: number, flags: string[], status: 'SAFE' | 'FLAGGED' }}
 */
const detectFraud = async (userId, amount, receiverId) => {
  let risk = 0;
  const flags = [];

  // Rule 1: High amount (> ₹10,000)
  if (amount > 10000) {
    risk++;
    flags.push(`High amount: ₹${amount.toLocaleString('en-IN')} exceeds ₹10,000 threshold`);
  }

  // Rule 2: More than 3 transactions in the last 60 seconds
  const oneMinuteAgo = new Date(Date.now() - 60 * 1000);
  const recentTxnCount = await Transaction.countDocuments({
    fromUserId: userId,
    createdAt: { $gte: oneMinuteAgo },
  });

  if (recentTxnCount >= 3) {
    risk++;
    flags.push(`Rapid transactions: ${recentTxnCount} transactions in the last 60 seconds`);
  }

  // Rule 3: Account age less than 1 day
  const sender = await User.findById(userId);
  if (sender) {
    const accountAgeMs = Date.now() - new Date(sender.createdAt).getTime();
    const oneDayMs = 24 * 60 * 60 * 1000;
    if (accountAgeMs < oneDayMs) {
      risk++;
      const ageHours = Math.floor(accountAgeMs / (60 * 60 * 1000));
      flags.push(`New account: Account is only ${ageHours} hour(s) old`);
    }
  }

  // Rule 4: More than 3 transactions to the same receiver
  const sameReceiverCount = await Transaction.countDocuments({
    fromUserId: userId,
    toUserId: receiverId,
  });

  if (sameReceiverCount >= 3) {
    risk++;
    flags.push(`Repeated receiver: ${sameReceiverCount} previous transactions to the same user`);
  }

  // Determine status
  const status = risk >= 2 ? 'FLAGGED' : 'SAFE';

  return { risk, flags, status };
};

module.exports = { detectFraud };
