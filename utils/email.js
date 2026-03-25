import nodemailer from "nodemailer";

export async function sendOtpEmail(to, code) {
  const { SMTP_HOST, SMTP_PORT, EMAIL_USER, EMAIL_APP_PASSWORD, SMTP_FROM } = process.env;
 console.log(EMAIL_USER, EMAIL_APP_PASSWORD);
  if ( EMAIL_USER && EMAIL_APP_PASSWORD) {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
    auth: {
      user: EMAIL_USER,
      pass: EMAIL_APP_PASSWORD,
    },
    });
    await transporter.sendMail({
      from: EMAIL_USER,
      to,
      subject: "Your H2O Express login code",
      text: `Your one-time code is: ${code}. It expires in 10 minutes.`,
    });
    return;
  }

  console.log(`[OTP email skipped — configure SMTP] ${to}: ${code}`);
}
