const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

const receiptsDir = path.join(__dirname, '..', 'receipts');
if (!fs.existsSync(receiptsDir)) {
  fs.mkdirSync(receiptsDir, { recursive: true });
}

const generateReceipt = (transaction, sender, receiver) => {
  return new Promise((resolve, reject) => {
    const fileName = `receipt-${transaction._id}.pdf`;
    const filePath = path.join(receiptsDir, fileName);
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    const primary = '#1e3a5f';
    const accent = transaction.status === 'SAFE' ? '#10b981' : '#ef4444';

    // Header
    doc.rect(0, 0, doc.page.width, 120).fill(primary);
    doc.font('Helvetica-Bold').fontSize(28).fillColor('#ffffff').text('SecureWallet', 50, 35);
    doc.font('Helvetica').fontSize(11).fillColor('#94a3b8').text('Digital Banking Receipt', 50, 70);

    // Status badge
    const bx = doc.page.width - 150;
    doc.roundedRect(bx, 40, 100, 30, 15).fill(accent);
    doc.font('Helvetica-Bold').fontSize(12).fillColor('#fff').text(transaction.status, bx, 48, { width: 100, align: 'center' });

    let y = 150;
    doc.rect(40, y, doc.page.width - 80, 40).fill('#f8fafc');
    doc.font('Helvetica-Bold').fontSize(14).fillColor(primary).text('Transaction Receipt', 60, y + 12);
    y += 60;

    const drawRow = (label, value, yp) => {
      doc.font('Helvetica').fontSize(11).fillColor('#64748b').text(label, 60, yp);
      doc.font('Helvetica-Bold').fontSize(11).fillColor('#1e293b').text(value, 250, yp);
      doc.moveTo(60, yp + 22).lineTo(doc.page.width - 60, yp + 22).strokeColor('#e2e8f0').lineWidth(0.5).stroke();
    };

    const txnDate = new Date(transaction.createdAt).toLocaleString('en-IN', { dateStyle: 'long', timeStyle: 'medium' });
    drawRow('Transaction ID', transaction._id.toString(), y); y += 35;
    drawRow('Date & Time', txnDate, y); y += 35;
    drawRow('Sender', `${sender.name} (${sender.email})`, y); y += 35;
    drawRow('Receiver', `${receiver.name} (${receiver.email})`, y); y += 35;

    // Amount box
    y += 10;
    doc.rect(40, y, doc.page.width - 80, 60).fill(primary);
    doc.font('Helvetica').fontSize(12).fillColor('#94a3b8').text('Amount Transferred', 60, y + 10);
    const amt = `₹${transaction.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
    doc.font('Helvetica-Bold').fontSize(24).fillColor('#ffffff').text(amt, 60, y + 28);
    y += 80;

    drawRow('Status', transaction.status, y); y += 35;

    if (transaction.fraudFlags && transaction.fraudFlags.length > 0) {
      doc.font('Helvetica-Bold').fontSize(11).fillColor('#ef4444').text('Fraud Flags:', 60, y);
      y += 18;
      transaction.fraudFlags.forEach((flag) => {
        doc.font('Helvetica').fontSize(10).fillColor('#64748b').text(`• ${flag}`, 75, y);
        y += 16;
      });
    }

    // Footer
    const fy = doc.page.height - 80;
    doc.moveTo(40, fy).lineTo(doc.page.width - 40, fy).strokeColor('#e2e8f0').lineWidth(1).stroke();
    doc.font('Helvetica').fontSize(9).fillColor('#94a3b8')
      .text('This is a computer-generated receipt. No signature required.', 50, fy + 15, { width: doc.page.width - 100, align: 'center' })
      .text('SecureWallet © 2024', 50, fy + 30, { width: doc.page.width - 100, align: 'center' });

    doc.end();
    stream.on('finish', () => resolve(fileName));
    stream.on('error', reject);
  });
};

module.exports = { generateReceipt };
