// Fonnte WhatsApp OTP
const FONNTE_TOKEN = 'BM7cZJ6jKR5jW3v6cQKX';
const OWNER_NUMBER = '60193081308';

function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

async function sendOTP(phone, otp) {
  const formData = new FormData();
  formData.append('target', phone);
  formData.append('message', `🔐 DRAVIL INDERA\n\nKod OTP kamu: *${otp}*\n\nSah selama 5 minit. Jangan kongsi kod ini.`);
  formData.append('countryCode', '60');

  const res = await fetch('https://api.fonnte.com/send', {
    method: 'POST',
    headers: { 'Authorization': FONNTE_TOKEN },
    body: formData
  });
  return res.json();
}

let otpStore = {}; // { phone: { otp, expires } }

async function requestOTP(phone) {
  const otp = generateOTP();
  otpStore[phone] = { otp, expires: Date.now() + 5 * 60 * 1000 };
  await sendOTP(phone, otp);
  return true;
}

function verifyOTP(phone, inputOtp) {
  const record = otpStore[phone];
  if (!record) return false;
  if (Date.now() > record.expires) { delete otpStore[phone]; return false; }
  if (record.otp !== inputOtp) return false;
  delete otpStore[phone];
  return true;
}

window.fonnte = { requestOTP, verifyOTP, OWNER_NUMBER };
