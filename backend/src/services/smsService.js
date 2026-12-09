/**
 * Fast2SMS Gateway Integration
 * 
 * Provides real cellular SMS delivery to Indian mobile devices (+91)
 * via the Fast2SMS OTP gateway API.
 */

/**
 * Extracts a standard 10-digit Indian mobile number from various inputs
 * e.g., "+91 98765 43210" -> "9876543210"
 * e.g., "09876543210" -> "9876543210"
 */
function cleanIndianMobileNumber(phone) {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.length === 10) {
    return digits;
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.substring(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.substring(1);
  }
  if (digits.length > 10) {
    return digits.slice(-10);
  }
  return digits;
}

/**
 * Dispatches a 6-digit OTP to the user's mobile phone via Fast2SMS.
 */
async function sendSmsViaFast2Sms(phone, otp) {
  const apiKey = process.env.FAST2SMS_API_KEY;

  if (!apiKey || apiKey.trim() === '') {
    return {
      success: false,
      simulated: true,
      message: 'FAST2SMS_API_KEY is not configured in backend/.env'
    };
  }

  const cleanPhone = cleanIndianMobileNumber(phone);
  if (cleanPhone.length !== 10) {
    return {
      success: false,
      error: 'Fast2SMS requires a valid 10-digit Indian mobile number.'
    };
  }

  try {
    const postData = JSON.stringify({
      route: 'otp',
      variables_values: String(otp),
      numbers: cleanPhone
    });

    const response = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        'authorization': apiKey.trim(),
        'Content-Type': 'application/json'
      },
      body: postData
    });

    const result = await response.json();

    if (result.return === true || result.status_code === 200) {
      console.log(`[Fast2SMS] Dispatched real SMS to +91 ******${cleanPhone.slice(-4)}`);
      return {
        success: true,
        deliveredVia: 'fast2sms',
        message: 'SMS sent to your mobile phone successfully!'
      };
    } else {
      console.warn('[Fast2SMS] Provider error:', result);
      const errMsg = Array.isArray(result.message) ? result.message[0] : (result.message || 'SMS delivery failed.');
      return {
        success: false,
        error: errMsg
      };
    }
  } catch (error) {
    console.error('[Fast2SMS] Network error:', error.message);
    return {
      success: false,
      error: `Fast2SMS connection error: ${error.message}`
    };
  }
}

module.exports = {
  cleanIndianMobileNumber,
  sendSmsViaFast2Sms
};
