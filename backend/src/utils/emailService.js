const nodemailer = require('nodemailer');

// Log email configuration on startup
console.log('Email Service Configuration:');
console.log('EMAIL_USER:', process.env.EMAIL_USER ? process.env.EMAIL_USER.substring(0, 5) + '***' : 'NOT SET');
console.log('EMAIL_PASS:', process.env.EMAIL_PASS ? '***configured***' : 'NOT SET');

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

const sendEmail = async (to, subject, html, attachments = []) => {
    try {
        console.log('📧 Attempting to send email...');
        console.log('  To:', to);
        console.log('  Subject:', subject);
        console.log('  Attachments:', attachments.length);

        const mailOptions = {
            from: process.env.EMAIL_USER,
            to,
            subject,
            html,
            attachments
        };

        const result = await transporter.sendMail(mailOptions);
        console.log('✅ Email sent successfully!');
        console.log('  Message ID:', result.messageId);
        console.log('  Response:', result.response);
        return result;
    } catch (error) {
        console.error('❌ Email send error:');
        console.error('  Error message:', error.message);
        console.error('  Error code:', error.code);
        console.error('  Command:', error.command);

        // Provide helpful error messages
        if (error.code === 'EAUTH') {
            console.error('  ⚠️  Authentication failed. Check EMAIL_USER and EMAIL_PASS in .env');
            console.error('  ⚠️  Make sure you are using an App Password, not your regular Gmail password');
        }
        if (error.code === 'ECONNECTION') {
            console.error('  ⚠️  Connection failed. Check your internet connection');
        }

        // Don't throw to avoid breaking main flows if email fails
        return null;
    }
};

module.exports = { sendEmail };
