const path = require('path');
const axios = require('axios');
const moment = require('moment-timezone');
const admin = require('firebase-admin');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

console.log("Loaded FIREBASE_DATABASE_URL:", process.env.FIREBASE_DATABASE_URL);
// Inisialisasi Firebase Admin
const serviceAccount = require(path.resolve(__dirname, 'serviceAccountKey.json'));
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: process.env.FIREBASE_DATABASE_URL
});

const db = admin.database();

// Fungsi untuk mendapatkan template berdasarkan gender dan membership_status
async function getTemplateForUser(gender, membershipStatus) {
  try {
    // Coba ambil template berdasarkan membership_status user terlebih dahulu
    let templateSnapshot = await db.ref(`birthday_voucher_template/${gender}/${membershipStatus}`).once('value');
    let template = templateSnapshot.val();

    // Jika template untuk membership_status user tidak ada atau tidak aktif, coba fallback ke 'TemanLoffee'
    if (!template || !template.is_active) {
      console.log(`⚠️ Template untuk ${gender} ${membershipStatus} tidak ditemukan/tidak aktif, menggunakan template TemanLoffee...`);
      templateSnapshot = await db.ref(`birthday_voucher_template/${gender}/TemanLoffee`).once('value');
      template = templateSnapshot.val();
    }

    // Jika masih tidak ada template TemanLoffee yang aktif
    if (!template || !template.is_active) {
      console.log(`❌ Template untuk ${gender} TemanLoffee juga tidak ditemukan/tidak aktif`);
      return null;
    }

    return template;
  } catch (error) {
    console.error('Error getting template:', error);
    return null;
  }
}

async function createVoucherForBirthdayUsers(testDate = null, dryRun = false) {
  const today = testDate ? moment(testDate).format('MM-DD') : moment().tz('Asia/Jakarta').format('MM-DD');
  const currentYear = moment().tz('Asia/Jakarta').year();
  
  console.log(`🔍 Checking birthday users for date: ${today}, year: ${currentYear}`);
  if (testDate) console.log(`🧪 Test mode dengan tanggal: ${testDate}`);
  if (dryRun) console.log(`🧪 Dry run mode - tidak ada data yang akan disimpan`);

  try {
    // 1. Ambil semua user
    const snapshot = await db.ref('userlogin').once('value');
    const users = snapshot.val();
    
    if (!users) {
      console.log('❌ Tidak ada user ditemukan');
      return;
    }

    let birthdayUsersCount = 0;
    let vouchersCreated = 0;
    let notificationsSent = 0;
    let notificationsFailed = 0;
    let templateNotFoundCount = 0;

    for (const uid in users) {
      const user = users[uid];
      
      // Skip jika tidak ada birth_date
      if (!user.birth_date) {
        continue;
      }

      console.log('====================================');
      console.log('INI USER DATA', {
        uid,
        name: user.namaLengkap,
        gender: user.gender,
        membership_status: user.membership_status || 'basic',
        birth_date: user.birth_date
      });
      console.log('====================================');

      // Cek apakah hari ini ulang tahun user
      const birthMoment = moment(user.birth_date, 'YYYY-MM-DD');
      if (birthMoment.format('MM-DD') === today) {
        birthdayUsersCount++;
        console.log(`🎉 ${user.namaLengkap || uid} hari ini ulang tahun!`);

        // 2. Ambil template berdasarkan gender dan membership_status
        const userGender = user.gender || 'Laki-laki'; // default gender
        const userMembershipStatus = user.membership_status || 'TemanLoffee'; // default membership
        
        console.log(`🔍 Mencari template untuk ${userGender} dengan membership ${userMembershipStatus}...`);
        
        const template = await getTemplateForUser(userGender, userMembershipStatus);

        if (!template) {
          console.log(`❌ Template voucher birthday tidak ditemukan untuk ${userGender} dengan membership apapun`);
          templateNotFoundCount++;
          continue;
        }

        console.log(`✅ Template ditemukan: ${template.title} (membership: ${template.membership_type})`);

        // 3. Cek apakah user sudah dapat voucher birthday tahun ini
        if (!dryRun) {
          const voucherCheckSnapshot = await db.ref(`user_birthday_vouchers/${uid}/${currentYear}`).once('value');
          
          if (voucherCheckSnapshot.exists()) {
            console.log(`⚠️ ${user.namaLengkap || uid} sudah mendapat voucher birthday tahun ${currentYear}`);
            continue;
          }
        }

        // 4. Siapkan data voucher berdasarkan gender dan membership
        const isMale = userGender === 'Laki-laki';
        const isFemale = userGender === 'Perempuan';

        let voucherTitle = template.title || 'kupon ulang tahun';
        let voucherDescription = template.description || 'Selamat ulang tahun! Nikmati voucher spesial dari kami 🎁';

        // Customize title dan description berdasarkan gender jika ada field khusus
        if (template.title_male && isMale) {
          voucherTitle = template.title_male;
        } else if (template.title_female && isFemale) {
          voucherTitle = template.title_female;
        }

        if (template.description_male && isMale) {
          voucherDescription = template.description_male;
        } else if (template.description_female && isFemale) {
          voucherDescription = template.description_female;
        }

        // Fallback untuk compatibility jika tidak ada field gender-specific
        if (!template.title_male && !template.title_female) {
          voucherTitle = isMale
            ? `${template.title} - Pria`
            : isFemale
            ? `${template.title} - Wanita`
            : template.title;
        }

        if (!template.description_male && !template.description_female) {
          voucherDescription = isMale
            ? 'Selamat ulang tahun, Bro! Nikmati voucher spesial ini 🎁'
            : isFemale
            ? 'Selamat ulang tahun, Sis! Ini hadiah spesial dari kami 💝'
            : template.description;
        }

        // 5. Buat voucher menggunakan template
        const voucherPayload = {
          title: voucherTitle,
          description: voucherDescription,
          voucher_type: template.voucher_type || 'discount',
          nominal: template.nominal || 25000,
          point_price: template.point_price || 0,
          min_transaction: template.min_transaction || 0,
          category: template.category || 'Ulang Tahun',
          image_url: template.image_url || 'https://example.com/happy-birthday.jpg',
          stock_quantity: 1,
          validity_days: template.validity_days || 7,
          target_uid: uid,
          is_active: true,
          special_type: 'birthday_voucher',
          created_from: 'birthday_cron',
          membership_type: template.membership_type || 'TemanLoffee'
        };

        let voucherId = 'unknown';
        
        if (dryRun) {
          console.log(`🧪 DRY RUN - Voucher yang akan dibuat:`, voucherPayload);
          vouchersCreated++;
          continue;
        }

        try {
          // 6. Create voucher via API
          const response = await axios.post('https://api.loffee.id/api/shop/admin/create', voucherPayload);
          console.log(`✅ Voucher untuk ${user.namaLengkap || uid} berhasil dibuat.`);
          vouchersCreated++;
          console.log('responnadmincreate', response.data);
          
          voucherId = response.data.data.id;

          // 7. Catat bahwa user sudah dapat voucher tahun ini
          await db.ref(`user_birthday_vouchers/${uid}/${currentYear}`).set({
            voucher_id: voucherId,
            created_at: new Date().toISOString(),
            user_name: user.namaLengkap || 'Unknown',
            template_used: template.title,
            voucher_nominal: template.nominal,
            membership_type: template.membership_type,
            user_membership_status: userMembershipStatus,
            gender: userGender
          })
          .then(async () => {
            // Setelah data berhasil disimpan di Realtime Database
            const purchaseResponse = await axios.post(`https://ygtechdev.my.id/api/shop/purchase`, {
              firebase_uid: uid,
              user_email: user.email,
              voucher_shop_id: voucherId,
              current_points: user.point_wallet,
            }); 

            console.log('Purchase response:', purchaseResponse.data);
          })
          .catch((error) => {
            console.error('Gagal menyimpan data ke Firebase:', error);
          });

        } catch (err) {
          console.error(`❌ Gagal buat voucher untuk ${uid}:`, err.message);
          continue; // Skip notifikasi jika voucher gagal dibuat
        }

        // 8. Kirim notifikasi via OneSignal menggunakan External User ID
        try {
          console.log(`📱 Mengirim notifikasi ke ${user.namaLengkap || uid}...`);
          console.log(`🔑 External User ID: ${uid}`);
          
          const voucherNominalText = `Rp ${template.nominal?.toLocaleString('id-ID') || '25.000'}`;
          
          // Customize notifikasi berdasarkan membership dan gender
          let notifContent;
          
          if (userMembershipStatus === 'Platinum') {
            notifContent = isMale
              ? `Halo ${user.namaLengkap || 'Bro'}! Sebagai member Platinum, kamu dapat kupon ulang tahun eksklusif yaitu ${template.title}. Selamat menikmati! 🎉💎`
              : isFemale
              ? `Halo ${user.namaLengkap || 'Sis'}! Sebagai member Platinum, kamu dapat kupon ulang tahun spesial yaitu ${template.title}. Jangan lupa dipakai ya! 💖💎👑`
              : `Halo ${user.namaLengkap || 'Loffee Lover'}! Sebagai member Platinum, kamu dapat kupon ulang tahun eksklusif yaitu ${template.title}. 🎂💎✨`;
          } else if (userMembershipStatus === 'Gold') {
            notifContent = isMale
              ? `Halo ${user.namaLengkap || 'Bro'}! Sebagai member Gold, kamu dapat kupon ulang tahun premium yaitu ${template.title}. Selamat menikmati! 🎉🏆`
              : isFemale
              ? `Halo ${user.namaLengkap || 'Sis'}! Sebagai member Gold, kamu dapat kupon ulang tahun premium yaitu ${template.title}. Jangan lupa dipakai ya! 💖🏆`
              : `Halo ${user.namaLengkap || 'Loffee Lover'}! Sebagai member Gold, kamu dapat kupon ulang tahun premium yaitu ${template.title}. 🎂🏆✨`;
          } else if (userMembershipStatus === 'Silver') {
            notifContent = isMale
              ? `Halo ${user.namaLengkap || 'Bro'}! Sebagai member Silver, kamu dapat kupon ulang tahun spesial yaitu ${template.title}. Selamat menikmati! 🎉🥈`
              : isFemale
              ? `Halo ${user.namaLengkap || 'Sis'}! Sebagai member Silver, kamu dapat kupon ulang tahun spesial yaitu ${template.title}. Jangan lupa dipakai ya! 💖🥈`
              : `Halo ${user.namaLengkap || 'Loffee Lover'}! Sebagai member Silver, kamu dapat kupon ulang tahun spesial yaitu ${template.title}. 🎂🥈✨`;
          } else {
            // TemanLoffee atau default
            notifContent = isMale
              ? `Halo ${user.namaLengkap || 'Bro'}! kupon ulang tahun yaitu ${template.title} sudah kamu terima. Selamat menikmati! 🎉☕`
              : isFemale
              ? `Halo ${user.namaLengkap || 'Sis'}! Kamu dapat kupon ulang tahun yaitu ${template.title}. Jangan lupa dipakai ya! 💖☕`
              : `Halo ${user.namaLengkap || 'Loffee Lover'}! Kamu dapat kupon ulang tahun yaitu ${template.title}. 🎂☕💝`;
          }

          const notificationPayload = {
            app_id: process.env.ONESIGNAL_APP_ID,
             include_aliases: {
            onesignal_id: [user.onesignal_id]
          },
            target_channel: 'push',
            headings: {
              en: "🎉 Selamat Ulang Tahun!",
              id: "🎉 Selamat Ulang Tahun!"
            },
            contents: {
              en: notifContent,
              id: notifContent
            },
            data: {
              type: 'birthday_voucher',
              voucher_id: voucherId,
              user_id: uid,
              action: 'open_voucher_page'
            },
            ios_badgeType: "Increase",
            ios_badgeCount: 1,
            priority: 10,
            ttl: 86400,
            delayed_option: "immediate",
            small_icon: "ic_notification",
            large_icon: template.image_url || "https://loffee.id/icon-192x192.png",
            big_picture: template.image_url || "https://loffee.id/birthday-voucher.jpg",
            android_sound: "notification",
            ios_sound: "notification.wav",
            buttons: [
              {
                id: "open_voucher",
                text: "Lihat Voucher",
                icon: "ic_menu_share"
              },
              {
                id: "close",
                text: "Tutup"
              }
            ]
          };

          const notifResponse = await axios.post('https://onesignal.com/api/v1/notifications', 
            notificationPayload,
            {
              headers: {
                'Content-Type': 'application/json',
                 Authorization: `Basic ${process.env.ONESIGNAL_API_KEY}`,
              }
            }
          );

          console.log(`✅ Notifikasi berhasil dikirim ke ${user.namaLengkap || uid}:`, notifResponse.data);
          notificationsSent++;

        } catch (notifError) {
          console.error(`❌ Gagal kirim notifikasi ke ${uid}:`, notifError.message);
          notificationsFailed++;
        }
      }
    }

    // Summary
    console.log('\n📊 RINGKASAN EKSEKUSI:');
    console.log('=====================================');
    console.log(`👥 Total user yang berulang tahun: ${birthdayUsersCount}`);
    console.log(`🎁 Voucher berhasil dibuat: ${vouchersCreated}`);
    console.log(`📱 Notifikasi berhasil dikirim: ${notificationsSent}`);
    console.log(`❌ Notifikasi gagal: ${notificationsFailed}`);
    console.log(`⚠️ Template tidak ditemukan: ${templateNotFoundCount}`);
    console.log('=====================================');

    // Log ke Firebase untuk monitoring
    if (!dryRun) {
      const executionLog = {
        execution_date: new Date().toISOString(),
        target_date: today,
        year: currentYear,
        birthday_users_count: birthdayUsersCount,
        vouchers_created: vouchersCreated,
        notifications_sent: notificationsSent,
        notifications_failed: notificationsFailed,
        template_not_found: templateNotFoundCount,
        is_test: !!testDate,
        execution_mode: 'production'
      };

      await db.ref(`birthday_voucher_logs/${currentYear}/${moment().format('MM-DD')}`).push(executionLog);
      console.log('📝 Log eksekusi disimpan ke Firebase');
    }

    return {
      birthdayUsersCount,
      vouchersCreated,
      notificationsSent,
      notificationsFailed,
      templateNotFoundCount
    };

  } catch (error) {
    console.error('❌ Error dalam createVoucherForBirthdayUsers:', error);
    
    // Log error ke Firebase
    if (!dryRun) {
      await db.ref(`birthday_voucher_errors/${moment().format('YYYY-MM-DD-HH-mm-ss')}`).set({
        error_message: error.message,
        error_stack: error.stack,
        timestamp: new Date().toISOString(),
        target_date: today
      });
    }
    
    throw error;
  }
}

// Fungsi untuk setup template default (untuk initial setup)
async function setupDefaultTemplates() {
  console.log('🔧 Setting up default birthday voucher templates...');
  
  const defaultTemplates = {
    'Laki-laki': {
      TemanLoffee: {
        title: 'kupon ulang tahun',
        title_male: 'kupon ulang tahun - Special Bro!',
        description: 'Selamat ulang tahun! Nikmati diskon spesial dari kami',
        description_male: 'Selamat ulang tahun, Bro! Nikmati diskon spesial ini 🎁☕',
        voucher_type: 'discount',
        nominal: 15,
        point_price: 0,
        min_transaction: 50000,
        category: 'Ulang Tahun',
        image_url: 'https://example.com/birthday-male-temanloffee.jpg',
        validity_days: 7,
        membership_type: 'TemanLoffee',
        is_active: true
      },
      Silver: {
        title: 'kupon ulang tahun Silver',
        title_male: 'kupon ulang tahun Silver - Special Bro!',
        description: 'Selamat ulang tahun! Nikmati diskon Silver eksklusif',
        description_male: 'Selamat ulang tahun, Bro! Voucher Silver spesial untukmu 🎉🥈',
        voucher_type: 'discount',
        nominal: 30000,
        point_price: 0,
        min_transaction: 75000,
        category: 'Ulang Tahun',
        image_url: 'https://example.com/birthday-male-silver.jpg',
        validity_days: 10,
        membership_type: 'Silver',
        is_active: true
      },
      Gold: {
        title: 'kupon ulang tahun Gold',
        title_male: 'kupon ulang tahun Gold - Premium Bro!',
        description: 'Selamat ulang tahun! Nikmati diskon Gold premium',
        description_male: 'Selamat ulang tahun, Bro! Voucher Gold premium untukmu 🎉🏆',
        voucher_type: 'discount',
        nominal: 50000,
        point_price: 0,
        min_transaction: 100000,
        category: 'Ulang Tahun',
        image_url: 'https://example.com/birthday-male-gold.jpg',
        validity_days: 14,
        membership_type: 'Gold',
        is_active: true
      },
      Platinum: {
        title: 'kupon ulang tahun Platinum',
        title_male: 'kupon ulang tahun Platinum - Ultimate Bro!',
        description: 'Selamat ulang tahun! Nikmati diskon Platinum terbaik',
        description_male: 'Selamat ulang tahun, Bro! Voucher Platinum ultimate untukmu 🎉💎',
        voucher_type: 'discount',
        nominal: 100000,
        point_price: 0,
        min_transaction: 150000,
        category: 'Ulang Tahun',
        image_url: 'https://example.com/birthday-male-platinum.jpg',
        validity_days: 30,
        membership_type: 'Platinum',
        is_active: true
      }
    },
    'Perempuan': {
      TemanLoffee: {
        title: 'kupon ulang tahun',
        title_female: 'kupon ulang tahun - Special Sis!',
        description: 'Selamat ulang tahun! Nikmati diskon spesial dari kami',
        description_female: 'Selamat ulang tahun, Sis! Ini hadiah spesial dari kami 💝☕',
        voucher_type: 'discount',
        nominal: 15000,
        point_price: 0,
        min_transaction: 50000,
        category: 'Ulang Tahun',
        image_url: 'https://example.com/birthday-female-temanloffee.jpg',
        validity_days: 7,
        membership_type: 'TemanLoffee',
        is_active: true
      },
      Silver: {
        title: 'kupon ulang tahun Silver',
        title_female: 'kupon ulang tahun Silver - Special Sis!',
        description: 'Selamat ulang tahun! Nikmati diskon Silver eksklusif',
        description_female: 'Selamat ulang tahun, Sis! Voucher Silver spesial untukmu 💖🥈',
        voucher_type: 'discount',
        nominal: 30000,
        point_price: 0,
        min_transaction: 75000,
        category: 'Ulang Tahun',
        image_url: 'https://example.com/birthday-female-silver.jpg',
        validity_days: 10,
        membership_type: 'Silver',
        is_active: true
      },
      Gold: {
        title: 'kupon ulang tahun Gold',
        title_female: 'kupon ulang tahun Gold - Premium Sis!',
        description: 'Selamat ulang tahun! Nikmati diskon Gold premium',
        description_female: 'Selamat ulang tahun, Sis! Voucher Gold premium untukmu 💖🏆',
        voucher_type: 'discount',
        nominal: 50000,
        point_price: 0,
        min_transaction: 100000,
        category: 'Ulang Tahun',
        image_url: 'https://example.com/birthday-female-gold.jpg',
        validity_days: 14,
        membership_type: 'Gold',
        is_active: true
      },
      Platinum: {
        title: 'kupon ulang tahun Platinum',
        title_female: 'kupon ulang tahun Platinum - Ultimate Sis!',
        description: 'Selamat ulang tahun! Nikmati diskon Platinum terbaik',
        description_female: 'Selamat ulang tahun, Sis! Voucher Platinum ultimate untukmu 💖💎👑',
        voucher_type: 'discount',
        nominal: 100000,
        point_price: 0,
        min_transaction: 150000,
        category: 'Ulang Tahun',
        image_url: 'https://example.com/birthday-female-platinum.jpg',
        validity_days: 30,
        membership_type: 'Platinum',
        is_active: true
      }
    }
  };

  try {
    await db.ref('birthday_voucher_template').set(defaultTemplates);
    console.log('✅ Default templates berhasil di-setup');
    return true;
  } catch (error) {
    console.error('❌ Gagal setup default templates:', error);
    return false;
  }
}

// Fungsi untuk testing dengan tanggal tertentu
async function testBirthdayVoucher(testDate, dryRun = true) {
  console.log(`🧪 Testing birthday voucher untuk tanggal: ${testDate}`);
  console.log(`🔧 Dry run mode: ${dryRun ? 'ON' : 'OFF'}`);
  
  return await createVoucherForBirthdayUsers(testDate, dryRun);
}

// Fungsi untuk mendapatkan statistik birthday voucher
async function getBirthdayVoucherStats(year = null) {
  const targetYear = year || moment().year();
  console.log(`📊 Mengambil statistik birthday voucher tahun ${targetYear}...`);
  
  try {
    const logsSnapshot = await db.ref(`birthday_voucher_logs/${targetYear}`).once('value');
    const logs = logsSnapshot.val();
    
    if (!logs) {
      console.log(`📊 Tidak ada log ditemukan untuk tahun ${targetYear}`);
      return null;
    }

    let totalStats = {
      total_executions: 0,
      total_birthday_users: 0,
      total_vouchers_created: 0,
      total_notifications_sent: 0,
      total_notifications_failed: 0,
      total_template_not_found: 0
    };

    for (const date in logs) {
      for (const logId in logs[date]) {
        const log = logs[date][logId];
        totalStats.total_executions++;
        totalStats.total_birthday_users += log.birthday_users_count || 0;
        totalStats.total_vouchers_created += log.vouchers_created || 0;
        totalStats.total_notifications_sent += log.notifications_sent || 0;
        totalStats.total_notifications_failed += log.notifications_failed || 0;
        totalStats.total_template_not_found += log.template_not_found || 0;
      }
    }

    console.log(`📊 Statistik Birthday Voucher ${targetYear}:`);
    console.log('=========================================');
    console.log(`📅 Total eksekusi: ${totalStats.total_executions}`);
    console.log(`🎂 Total user ulang tahun: ${totalStats.total_birthday_users}`);
    console.log(`🎁 Total voucher dibuat: ${totalStats.total_vouchers_created}`);
    console.log(`📱 Total notif berhasil: ${totalStats.total_notifications_sent}`);
    console.log(`❌ Total notif gagal: ${totalStats.total_notifications_failed}`);
    console.log(`⚠️ Template tidak ditemukan: ${totalStats.total_template_not_found}`);
    console.log('=========================================');

    return totalStats;
  } catch (error) {
    console.error('❌ Error getting stats:', error);
    return null;
  }
}

// Export function untuk bisa diimpor dari file lain
module.exports = { createVoucherForBirthdayUsers };

// Jalankan function jika file ini dieksekusi langsung
if (require.main === module) {
  createVoucherForBirthdayUsers();
}