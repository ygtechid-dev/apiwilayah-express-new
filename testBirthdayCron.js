const { createVoucherForBirthdayUsers } = require('./birthdayVoucherService');

async function testCron() {
  console.log('🧪 Testing Birthday Cron Job...');
  console.log('📅 Current time:', new Date().toISOString());
  
  try {
    await createVoucherForBirthdayUsers();
    console.log('✅ Test completed successfully');
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testCron();