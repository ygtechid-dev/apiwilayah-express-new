const express = require('express');
const router = express.Router();
const admin = require('firebase-admin');
require('dotenv').config();

// Inisialisasi Firebase Admin jika belum ada
if (!admin.apps.length) {
  const serviceAccount = require('../serviceAccountKey.json'); // Sesuaikan path
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: process.env.FIREBASE_DATABASE_URL
  });
}

const db = admin.database();

// GET - Ambil template voucher birthday yang aktif
router.get('/birthday-template', async (req, res) => {
  try {
    const snapshot = await db.ref('birthday_voucher_template').once('value');
    const template = snapshot.val();
    
    res.json({
      success: true,
      data: template || null
    });
  } catch (error) {
    console.error('Error getting birthday template:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// POST - Buat/Update template voucher birthday (Admin only)
router.post('/birthday-template', async (req, res) => {
  try {
    const {
      gender,
      membership_type, // Tambahan field baru
      title,
      description,
      voucher_type,
      nominal,
      point_price,
      min_transaction,
      category,
      image_url,
      validity_days,
      is_active,
      created_by // admin_id
    } = req.body;

    // Validasi input wajib
    if (!gender || !['Laki-laki', 'Perempuan'].includes(gender)) {
      return res.status(400).json({
        success: false,
        message: 'gender wajib diisi dan harus Laki-laki atau Perempuan'
      });
    }

    // Validasi membership_type
    if (!membership_type || !['Silver', 'Gold', 'Platinum', 'TemanLoffee'].includes(membership_type)) {
      return res.status(400).json({
        success: false,
        message: 'membership_type wajib diisi dan harus salah satu dari: Silver, Gold, Platinum, TemanLoffee'
      });
    }

    if (!title || !voucher_type || nominal === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Title, voucher_type, dan nominal wajib diisi'
      });
    }

    // Validasi voucher_type
    const validVoucherTypes = ['discount', 'cashback', 'free_item'];
    if (!validVoucherTypes.includes(voucher_type)) {
      return res.status(400).json({
        success: false,
        message: 'voucher_type harus salah satu dari: discount, cashback, free_item'
      });
    }

    const templateData = {
      title,
      description: description || 'Selamat ulang tahun! Nikmati voucher spesial dari kami 🎁',
      voucher_type,
      nominal: parseInt(nominal),
      point_price: parseInt(point_price) || 0,
      min_transaction: parseInt(min_transaction) || 0,
      category: category || 'Ulang Tahun',
      image_url: image_url || 'https://example.com/default-birthday.jpg',
      validity_days: parseInt(validity_days) || 7,
      membership_type, // Simpan membership_type
      is_active: is_active !== false,
      created_by: created_by || 'system',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    // Struktur path: birthday_voucher_template/{gender}/{membership_type}
    await db.ref(`birthday_voucher_template/${gender}/${membership_type}`).set(templateData);

    res.json({
      success: true,
      message: `Template voucher ulang tahun untuk ${gender} ${membership_type} berhasil disimpan`,
      data: templateData
    });
  } catch (error) {
    console.error('Error creating birthday template:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// PUT - Update template voucher birthday berdasarkan gender dan membership_type
router.put('/birthday-template/:gender/:membership_type', async (req, res) => {
  try {
    const { gender, membership_type } = req.params;
    
    // Validasi gender parameter
    if (!gender || !['Laki-laki', 'Perempuan'].includes(gender)) {
      return res.status(400).json({
        success: false,
        message: 'Gender parameter wajib dan harus Laki-laki atau Perempuan'
      });
    }

    // Validasi membership_type parameter
    if (!membership_type || !['Silver', 'Gold', 'Platinum', 'TemanLoffee'].includes(membership_type)) {
      return res.status(400).json({
        success: false,
        message: 'membership_type parameter wajib dan harus Silver, Gold, Platinum, atau TemanLoffee'
      });
    }

    // Cek apakah template untuk gender dan membership_type ini sudah ada
    const currentSnapshot = await db.ref(`birthday_voucher_template/${gender}/${membership_type}`).once('value');
    if (!currentSnapshot.exists()) {
      return res.status(404).json({
        success: false,
        message: `Template voucher birthday untuk ${gender} ${membership_type} tidak ditemukan. Gunakan POST untuk membuat template baru.`
      });
    }

    const currentData = currentSnapshot.val();
    
    // Prepare updates - hanya field yang dikirim yang akan diupdate
    const updates = {};
    
    // List field yang bisa diupdate
    const allowedFields = [
      'title', 'description', 'voucher_type', 'nominal', 'point_price', 
      'min_transaction', 'category', 'image_url', 'validity_days', 
      'is_active', 'updated_by'
    ];
    
    // Copy field yang ada di request body
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });
    
    // Validasi voucher_type jika diupdate
    if (updates.voucher_type) {
      const validVoucherTypes = ['discount', 'cashback', 'free_item'];
      if (!validVoucherTypes.includes(updates.voucher_type)) {
        return res.status(400).json({
          success: false,
          message: 'voucher_type harus salah satu dari: discount, cashback, free_item'
        });
      }
    }

    // Convert numeric fields jika ada
    if (updates.nominal !== undefined) {
      updates.nominal = parseInt(updates.nominal);
      if (isNaN(updates.nominal) || updates.nominal < 0) {
        return res.status(400).json({
          success: false,
          message: 'nominal harus berupa angka positif'
        });
      }
    }
    
    if (updates.point_price !== undefined) {
      updates.point_price = parseInt(updates.point_price);
      if (isNaN(updates.point_price) || updates.point_price < 0) {
        return res.status(400).json({
          success: false,
          message: 'point_price harus berupa angka positif'
        });
      }
    }
    
    if (updates.min_transaction !== undefined) {
      updates.min_transaction = parseInt(updates.min_transaction);
      if (isNaN(updates.min_transaction) || updates.min_transaction < 0) {
        return res.status(400).json({
          success: false,
          message: 'min_transaction harus berupa angka positif'
        });
      }
    }
    
    if (updates.validity_days !== undefined) {
      updates.validity_days = parseInt(updates.validity_days);
      if (isNaN(updates.validity_days) || updates.validity_days < 1) {
        return res.status(400).json({
          success: false,
          message: 'validity_days harus berupa angka minimal 1'
        });
      }
    }

    // Convert boolean fields
    if (updates.is_active !== undefined) {
      updates.is_active = Boolean(updates.is_active);
    }

    // Set timestamp
    updates.updated_at = new Date().toISOString();

    // Update hanya jika ada perubahan
    if (Object.keys(updates).length <= 1) { // hanya updated_at
      return res.status(400).json({
        success: false,
        message: 'Tidak ada data yang diupdate'
      });
    }

    // Lakukan update
    await db.ref(`birthday_voucher_template/${gender}/${membership_type}`).update(updates);

    // Ambil data terbaru untuk response
    const updatedSnapshot = await db.ref(`birthday_voucher_template/${gender}/${membership_type}`).once('value');
    const updatedData = updatedSnapshot.val();

    res.json({
      success: true,
      message: `Template voucher birthday untuk ${gender} ${membership_type} berhasil diupdate`,
      data: updatedData,
      updated_fields: Object.keys(updates).filter(key => key !== 'updated_at')
    });
  } catch (error) {
    console.error('Error updating birthday template:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// PUT - Update template untuk semua gender dan membership sekaligus
router.put('/birthday-template', async (req, res) => {
  try {
    const { templates } = req.body;
    
    if (!templates || typeof templates !== 'object') {
      return res.status(400).json({
        success: false,
        message: 'Request body harus berisi object templates dengan key gender dan membership_type'
      });
    }

    const validGenders = ['Laki-laki', 'Perempuan'];
    const validMembershipTypes = ['Silver', 'Gold', 'Platinum', 'TemanLoffee'];
    const results = {};
    const errors = {};

    // Process each gender and membership template
    for (const gender of validGenders) {
      if (!templates[gender]) continue;
      
      results[gender] = {};
      errors[gender] = {};
      
      for (const membershipType of validMembershipTypes) {
        if (!templates[gender][membershipType]) continue;
        
        const templateKey = `${gender}_${membershipType}`;
        
        try {
          // Cek apakah template exists
          const currentSnapshot = await db.ref(`birthday_voucher_template/${gender}/${membershipType}`).once('value');
          if (!currentSnapshot.exists()) {
            errors[gender][membershipType] = 'Template tidak ditemukan';
            continue;
          }

          const updates = { ...templates[gender][membershipType] };
          
          // Validasi dan konversi data seperti endpoint di atas
          if (updates.voucher_type) {
            const validVoucherTypes = ['discount', 'cashback', 'free_item'];
            if (!validVoucherTypes.includes(updates.voucher_type)) {
              errors[gender][membershipType] = 'voucher_type tidak valid';
              continue;
            }
          }

          // Convert numeric fields
          ['nominal', 'point_price', 'min_transaction', 'validity_days'].forEach(field => {
            if (updates[field] !== undefined) {
              updates[field] = parseInt(updates[field]);
              if (isNaN(updates[field]) || updates[field] < 0) {
                errors[gender][membershipType] = `${field} harus berupa angka positif`;
                return;
              }
            }
          });

          if (errors[gender][membershipType]) continue;

          // Set timestamp
          updates.updated_at = new Date().toISOString();

          // Update
          await db.ref(`birthday_voucher_template/${gender}/${membershipType}`).update(updates);
          
          // Get updated data
          const updatedSnapshot = await db.ref(`birthday_voucher_template/${gender}/${membershipType}`).once('value');
          results[gender][membershipType] = updatedSnapshot.val();
          
        } catch (error) {
          console.error(`Error updating ${gender} ${membershipType} template:`, error);
          errors[gender][membershipType] = error.message;
        }
      }
    }

    // Clean empty objects
    Object.keys(errors).forEach(gender => {
      if (Object.keys(errors[gender]).length === 0) {
        delete errors[gender];
      }
    });

    Object.keys(results).forEach(gender => {
      if (Object.keys(results[gender]).length === 0) {
        delete results[gender];
      }
    });

    // Response
    const hasErrors = Object.keys(errors).length > 0;
    const hasSuccess = Object.keys(results).length > 0;

    res.status(hasErrors && !hasSuccess ? 400 : 200).json({
      success: hasSuccess,
      message: hasSuccess 
        ? 'Template berhasil diupdate' 
        : 'Gagal mengupdate template',
      data: results,
      errors: hasErrors ? errors : undefined,
      updated_at: new Date().toISOString()
    });

  } catch (error) {
    console.error('Error updating birthday templates:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// DELETE - Hapus template (hanya set is_active: false)
router.delete('/birthday-template/:gender/:membership_type', async (req, res) => {
  try {
    const { gender, membership_type } = req.params;
    
    // Validasi parameter
    if (!gender || !['Laki-laki', 'Perempuan'].includes(gender)) {
      return res.status(400).json({
        success: false,
        message: 'Gender parameter wajib dan harus Laki-laki atau Perempuan'
      });
    }

    if (!membership_type || !['Silver', 'Gold', 'Platinum', 'TemanLoffee'].includes(membership_type)) {
      return res.status(400).json({
        success: false,
        message: 'membership_type parameter wajib dan harus Silver, Gold, Platinum, atau TemanLoffee'
      });
    }

    const snapshot = await db.ref(`birthday_voucher_template/${gender}/${membership_type}`).once('value');
    if (!snapshot.exists()) {
      return res.status(404).json({
        success: false,
        message: `Template voucher birthday untuk ${gender} ${membership_type} tidak ditemukan`
      });
    }

    await db.ref(`birthday_voucher_template/${gender}/${membership_type}`).update({
      is_active: false,
      updated_at: new Date().toISOString(),
      deactivated_by: req.body.admin_id || 'system'
    });

    res.json({
      success: true,
      message: `Template voucher birthday untuk ${gender} ${membership_type} berhasil dinonaktifkan`
    });
  } catch (error) {
    console.error('Error deactivating birthday template:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ============= WELCOME NEW USER VOUCHER ENDPOINTS (UPDATED) =============

// GET - Ambil template voucher welcome new user yang aktif
router.get('/welcome-template', async (req, res) => {
  try {
    const { membership_type } = req.query;
    
    if (membership_type) {
      // Ambil template untuk membership_type tertentu
      if (!['Silver', 'TemanLoffee'].includes(membership_type)) {
        return res.status(400).json({
          success: false,
          message: 'membership_type harus Silver atau TemanLoffee'
        });
      }
      
      const snapshot = await db.ref(`welcome_voucher_template/${membership_type}`).once('value');
      const template = snapshot.val();
      
      res.json({
        success: true,
        data: template || null
      });
    } else {
      // Ambil semua template welcome
      const snapshot = await db.ref('welcome_voucher_template').once('value');
      const templates = snapshot.val();
      
      res.json({
        success: true,
        data: templates || null
      });
    }
  } catch (error) {
    console.error('Error getting welcome template:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// POST - Buat/Update template voucher welcome new user (Admin only)
router.post('/welcome-template', async (req, res) => {
  try {
    const {
      membership_type, // WAJIB: Silver atau TemanLoffee
      title,
      description,
      voucher_type,
      nominal,
      point_price,
      min_transaction,
      category,
      image_url,
      validity_days,
      is_active,
      created_by
    } = req.body;

    // Validasi membership_type wajib
    if (!membership_type || !['Silver', 'TemanLoffee'].includes(membership_type)) {
      return res.status(400).json({
        success: false,
        message: 'membership_type wajib diisi dan harus Silver atau TemanLoffee'
      });
    }

    // Validasi input wajib
    if (!title || !voucher_type || nominal === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Title, voucher_type, dan nominal wajib diisi'
      });
    }

    // Validasi voucher_type
    const validVoucherTypes = ['discount', 'cashback', 'free_item'];
    if (!validVoucherTypes.includes(voucher_type)) {
      return res.status(400).json({
        success: false,
        message: 'voucher_type harus salah satu dari: discount, cashback, free_item'
      });
    }

    const templateData = {
      title,
      description: description || 'Selamat bergabung! Nikmati voucher selamat datang dari kami 🎉',
      voucher_type,
      nominal: parseInt(nominal),
      point_price: parseInt(point_price) || 0,
      min_transaction: parseInt(min_transaction) || 0,
      category: category || 'Welcome New User',
      image_url: image_url || 'https://example.com/default-welcome.jpg',
      validity_days: parseInt(validity_days) || 30,
      membership_type, // Simpan membership_type
      is_active: is_active !== false,
      created_by: created_by || 'system',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    // Struktur path: welcome_voucher_template/{membership_type}
    await db.ref(`welcome_voucher_template/${membership_type}`).set(templateData);

    res.json({
      success: true,
      message: `Template voucher welcome new user untuk ${membership_type} berhasil disimpan`,
      data: templateData
    });
  } catch (error) {
    console.error('Error creating welcome template:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

router.put('/welcome-template/:membership_type', async (req, res) => {
  try {
    const { membership_type } = req.params;
    
    console.log('====================================');
    console.log('membership_type:', membership_type);
    console.log('====================================');
    
    // Validasi membership_type parameter
    if (!membership_type || !['Silver', 'TemanLoffee'].includes(membership_type)) {
      return res.status(400).json({
        success: false,
        message: 'membership_type parameter wajib dan harus Silver atau TemanLoffee'
      });
    }

    // Mapping membership_type ke path di Firebase
    let memtype = '';
    if (membership_type === "Silver") {
      memtype = "Silver";
    } else {
      memtype = "TemanLoffee";
    }

    // Cek apakah template welcome untuk membership_type ini sudah ada
    const currentSnapshot = await db.ref(`welcome_voucher_template/${memtype}`).once('value');
    if (!currentSnapshot.exists()) {
      return res.status(404).json({
        success: false,
        message: `Template voucher welcome untuk ${membership_type} tidak ditemukan. Gunakan POST untuk membuat template baru.`
      });
    }

    const currentData = currentSnapshot.val();
    
    // Prepare updates - hanya field yang dikirim yang akan diupdate
    const updates = {};
    
    // List field yang bisa diupdate
    const allowedFields = [
      'title', 'description', 'voucher_type', 'nominal', 'point_price', 
      'min_transaction', 'category', 'image_url', 'validity_days', 
      'is_active', 'updated_by'
    ];
    
    // Copy field yang ada di request body
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });
    
    // Validasi voucher_type jika diupdate
    if (updates.voucher_type) {
      const validVoucherTypes = ['discount', 'cashback', 'free_item'];
      if (!validVoucherTypes.includes(updates.voucher_type)) {
        return res.status(400).json({
          success: false,
          message: 'voucher_type harus salah satu dari: discount, cashback, free_item'
        });
      }
    }

    // Convert numeric fields jika ada
    ['nominal', 'point_price', 'min_transaction', 'validity_days'].forEach(field => {
      if (updates[field] !== undefined) {
        const numValue = parseInt(updates[field]);
        if (isNaN(numValue) || numValue < 0) {
          return res.status(400).json({
            success: false,
            message: `${field} harus berupa angka positif`
          });
        }
        updates[field] = numValue;
      }
    });

    // Convert boolean fields
    if (updates.is_active !== undefined) {
      updates.is_active = Boolean(updates.is_active);
    }

    // Set timestamp
    updates.updated_at = new Date().toISOString();

    // Update hanya jika ada perubahan
    if (Object.keys(updates).length <= 1) { // hanya updated_at
      return res.status(400).json({
        success: false,
        message: 'Tidak ada data yang diupdate'
      });
    }

    // Lakukan update ke path yang benar
    await db.ref(`welcome_voucher_template/${memtype}`).update(updates);

    // Ambil data terbaru untuk response
    const updatedSnapshot = await db.ref(`welcome_voucher_template/${memtype}`).once('value');
    const updatedData = updatedSnapshot.val();

    res.json({
      success: true,
      message: `Template voucher welcome untuk ${membership_type} berhasil diupdate`,
      data: updatedData,
      updated_fields: Object.keys(updates).filter(key => key !== 'updated_at')
    });
  } catch (error) {
    console.error('Error updating welcome template:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});
// PUT - Update template welcome untuk semua membership sekaligus
router.put('/welcome-template', async (req, res) => {
  try {
    const { templates } = req.body;
    
    if (!templates || typeof templates !== 'object') {
      return res.status(400).json({
        success: false,
        message: 'Request body harus berisi object templates dengan key membership_type'
      });
    }

    const validMembershipTypes = ['Silver', 'TemanLoffee'];
    const results = {};
    const errors = {};

    // Process each membership template
    for (const membershipType of validMembershipTypes) {
      if (!templates[membershipType]) continue;
      
      try {
        // Cek apakah template exists
        const currentSnapshot = await db.ref(`welcome_voucher_template/${membershipType}`).once('value');
        if (!currentSnapshot.exists()) {
          errors[membershipType] = 'Template tidak ditemukan';
          continue;
        }

        const updates = { ...templates[membershipType] };
        
        // Validasi voucher_type
        if (updates.voucher_type) {
          const validVoucherTypes = ['discount', 'cashback', 'free_item'];
          if (!validVoucherTypes.includes(updates.voucher_type)) {
            errors[membershipType] = 'voucher_type tidak valid';
            continue;
          }
        }

        // Convert numeric fields
        ['nominal', 'point_price', 'min_transaction', 'validity_days'].forEach(field => {
          if (updates[field] !== undefined) {
            updates[field] = parseInt(updates[field]);
            if (isNaN(updates[field]) || updates[field] < 0) {
              errors[membershipType] = `${field} harus berupa angka positif`;
              return;
            }
          }
        });

        if (errors[membershipType]) continue;

        // Set timestamp
        updates.updated_at = new Date().toISOString();

        // Update
        await db.ref(`welcome_voucher_template/${membershipType}`).update(updates);
        
        // Get updated data
        const updatedSnapshot = await db.ref(`welcome_voucher_template/${membershipType}`).once('value');
        results[membershipType] = updatedSnapshot.val();
        
      } catch (error) {
        console.error(`Error updating ${membershipType} welcome template:`, error);
        errors[membershipType] = error.message;
      }
    }

    // Response
    const hasErrors = Object.keys(errors).length > 0;
    const hasSuccess = Object.keys(results).length > 0;

    res.status(hasErrors && !hasSuccess ? 400 : 200).json({
      success: hasSuccess,
      message: hasSuccess 
        ? 'Welcome template berhasil diupdate' 
        : 'Gagal mengupdate welcome template',
      data: results,
      errors: hasErrors ? errors : undefined,
      updated_at: new Date().toISOString()
    });

  } catch (error) {
    console.error('Error updating welcome templates:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// DELETE - Hapus template welcome (hanya set is_active: false)
router.delete('/welcome-template/:membership_type', async (req, res) => {
  try {
    const { membership_type } = req.params;
    
    // Validasi parameter
    if (!membership_type || !['Silver', 'TemanLoffee'].includes(membership_type)) {
      return res.status(400).json({
        success: false,
        message: 'membership_type parameter wajib dan harus Silver atau TemanLoffee'
      });
    }

    const snapshot = await db.ref(`welcome_voucher_template/${membership_type}`).once('value');
    if (!snapshot.exists()) {
      return res.status(404).json({
        success: false,
        message: `Template voucher welcome untuk ${membership_type} tidak ditemukan`
      });
    }

    await db.ref(`welcome_voucher_template/${membership_type}`).update({
      is_active: false,
      updated_at: new Date().toISOString(),
      deactivated_by: req.body.admin_id || 'system'
    });

    res.json({
      success: true,
      message: `Template voucher welcome untuk ${membership_type} berhasil dinonaktifkan`
    });
  } catch (error) {
    console.error('Error deactivating welcome template:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// GET - Ambil riwayat voucher welcome yang sudah diberikan
router.get('/welcome-voucher-logs', async (req, res) => {
  try {
    const { year = new Date().getFullYear(), page = 1, limit = 50, membership_type } = req.query;
    
    const snapshot = await db.ref('user_welcome_vouchers').once('value');
    const logs = snapshot.val() || {};
    
    let result = [];
    for (const uid in logs) {
      try {
        const userSnapshot = await db.ref(`userlogin/${uid}`).once('value');
        const userData = userSnapshot.val();
        
        // Filter berdasarkan tahun jika voucher ada
        const userWelcomeData = logs[uid];
        if (userWelcomeData && userWelcomeData.created_at) {
          const voucherYear = new Date(userWelcomeData.created_at).getFullYear();
          const userMembershipType = userData?.membership_status || 'Silver';
          
          // Filter berdasarkan tahun dan membership_type jika ada
          if (voucherYear == year && (!membership_type || userMembershipType === membership_type)) {
            result.push({
              uid,
              user_name: userData?.namaLengkap || 'Unknown',
              phone: userData?.handphone || '-',
              email: userData?.email || '-',
              gender: userData?.gender || '-',
              membership_status: userMembershipType,
              voucher_data: userWelcomeData,
              registration_date: userData?.created_at || '-'
            });
          }
        }
      } catch (userError) {
        console.error(`Error getting user data for ${uid}:`, userError);
      }
    }
    
    // Sort by created_at descending
    result.sort((a, b) => 
      new Date(b.voucher_data.created_at) - new Date(a.voucher_data.created_at)
    );
    
    // Simple pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedResult = result.slice(startIndex, endIndex);
    
    res.json({
      success: true,
      data: paginatedResult,
      pagination: {
        current_page: parseInt(page),
        total_items: result.length,
        items_per_page: parseInt(limit),
        total_pages: Math.ceil(result.length / limit)
      },
      summary: {
        total_vouchers_given: result.length,
        year: parseInt(year),
        filtered_by_membership: membership_type || 'all'
      }
    });
  } catch (error) {
    console.error('Error getting welcome voucher logs:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// POST - Manual trigger welcome voucher untuk user tertentu (untuk testing)
router.post('/trigger-welcome-voucher', async (req, res) => {
  try {
    const { uid, dry_run = false, force_membership_type } = req.body;
    
    if (!uid) {
      return res.status(400).json({
        success: false,
        message: 'UID user wajib diisi'
      });
    }

    // Cek apakah user ada
    const userSnapshot = await db.ref(`userlogin/${uid}`).once('value');
    if (!userSnapshot.exists()) {
      return res.status(404).json({
        success: false,
        message: 'User tidak ditemukan'
      });
    }

    const userData = userSnapshot.val();
    const userMembershipType = force_membership_type || userData?.membership_status || 'Silver';

    // Validasi membership_type
    if (!['Silver', 'TemanLoffee'].includes(userMembershipType)) {
      return res.status(400).json({
        success: false,
        message: `Membership type ${userMembershipType} tidak didukung untuk welcome voucher`
      });
    }

    // Cek apakah user sudah pernah mendapat welcome voucher
    const existingVoucherSnapshot = await db.ref(`user_welcome_vouchers/${uid}`).once('value');
    if (existingVoucherSnapshot.exists()) {
      return res.status(400).json({
        success: false,
        message: 'User sudah pernah mendapat welcome voucher'
      });
    }

    // Ambil template welcome voucher berdasarkan membership_type
    const templateSnapshot = await db.ref(`welcome_voucher_template/${userMembershipType}`).once('value');
    if (!templateSnapshot.exists()) {
      return res.status(404).json({
        success: false,
        message: `Template welcome voucher untuk ${userMembershipType} tidak ditemukan`
      });
    }

    const template = templateSnapshot.val();
    
    if (!template.is_active) {
      return res.status(400).json({
        success: false,
        message: `Template welcome voucher untuk ${userMembershipType} tidak aktif`
      });
    }

    if (dry_run) {
      return res.json({
        success: true,
        message: 'Dry run - voucher tidak dibuat',
        would_create_voucher: {
          uid,
          user_name: userData.namaLengkap || 'Unknown',
          membership_type: userMembershipType,
          template: template
        }
      });
    }

    // Generate voucher code
    const voucherCode = `WELCOME${Date.now()}${Math.random().toString(36).substr(2, 5).toUpperCase()}`;
    
    // Hitung tanggal expired
    const now = new Date();
    const expiredDate = new Date(now);
    expiredDate.setDate(expiredDate.getDate() + template.validity_days);

    // Buat voucher data
    const voucherData = {
      voucher_id: voucherCode,
      voucher_code: voucherCode,
      voucher_name: template.title,
      description: template.description,
      voucher_type: template.voucher_type,
      nominal: template.nominal,
      point_price: template.point_price,
      min_transaction: template.min_transaction,
      category: template.category,
      image_url: template.image_url,
      membership_type: userMembershipType,
      created_at: now.toISOString(),
      expired_date: expiredDate.toISOString(),
      is_used: false,
      status: 'active',
      source: 'welcome_new_user'
    };

    // Simpan voucher ke database
    const updates = {};
    updates[`user_vouchers/${uid}/${voucherCode}`] = voucherData;
    updates[`user_welcome_vouchers/${uid}`] = {
      ...voucherData,
      user_name: userData.namaLengkap || 'Unknown',
      user_email: userData.email || '-',
      user_phone: userData.handphone || '-',
      user_membership_type: userMembershipType
    };

    await db.ref().update(updates);

    console.log(`Welcome voucher created for user ${uid} (${userMembershipType}): ${voucherCode}`);

    res.json({
      success: true,
      message: 'Welcome voucher berhasil dibuat',
      data: {
        uid,
        user_name: userData.namaLengkap || 'Unknown',
        membership_type: userMembershipType,
        voucher_code: voucherCode,
        voucher_data: voucherData
      }
    });
  } catch (error) {
    console.error('Error creating welcome voucher:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ============= EXISTING BIRTHDAY ENDPOINTS =============

// GET - Ambil riwayat voucher birthday yang sudah diberikan
router.get('/birthday-voucher-logs', async (req, res) => {
  try {
    const { year = new Date().getFullYear(), page = 1, limit = 50 } = req.query;
    
    const snapshot = await db.ref('user_birthday_vouchers').once('value');
    const logs = snapshot.val() || {};
    
    let result = [];
    for (const uid in logs) {
      if (logs[uid][year]) {
        try {
          const userSnapshot = await db.ref(`userlogin/${uid}`).once('value');
          const userData = userSnapshot.val();
          
          result.push({
            uid,
            user_name: userData?.namaLengkap || 'Unknown',
            phone: userData?.handphone || '-',
            email: userData?.email || '-',
            gender: userData?.gender || '-',
            membership_status: userData?.membership_status || 'Silver',
            voucher_data: logs[uid][year],
            birth_date: userData?.birth_date || '-'
          });
        } catch (userError) {
          console.error(`Error getting user data for ${uid}:`, userError);
        }
      }
    }
    
    // Sort by created_at descending
    result.sort((a, b) => 
      new Date(b.voucher_data.created_at) - new Date(a.voucher_data.created_at)
    );
    
    // Simple pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedResult = result.slice(startIndex, endIndex);
    
    res.json({
      success: true,
      data: paginatedResult,
      pagination: {
        current_page: parseInt(page),
        total_items: result.length,
        items_per_page: parseInt(limit),
        total_pages: Math.ceil(result.length / limit)
      },
      summary: {
        total_vouchers_given: result.length,
        year: parseInt(year)
      }
    });
  } catch (error) {
    console.error('Error getting birthday voucher logs:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// POST - Manual trigger birthday voucher untuk testing
router.post('/trigger-birthday-voucher', async (req, res) => {
  try {
    const { test_date, dry_run = false } = req.body;
    
    // Import function dari cron job (pastikan path benar)
    let birthdayFunction;
    try {
      birthdayFunction = require('../birthdayVoucherCron');
    } catch (importError) {
      return res.status(500).json({
        success: false,
        message: 'Birthday cron function tidak ditemukan. Pastikan file birthdayVoucherCron.js ada.'
      });
    }
    
    console.log(`Manual trigger birthday voucher at ${new Date().toISOString()}`);
    if (test_date) {
      console.log(`Test date: ${test_date}`);
    }
    if (dry_run) {
      console.log(`Dry run mode: true`);
    }
    
    // Panggil function dengan parameter
    await birthdayFunction.createVoucherForBirthdayUsers(test_date, dry_run);
    
    res.json({
      success: true,
      message: 'Birthday voucher process triggered successfully',
      triggered_at: new Date().toISOString(),
      test_date: test_date || null,
      dry_run: dry_run
    });
  } catch (error) {
    console.error('Error triggering birthday voucher:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ============= COMBINED ENDPOINTS FOR BOTH VOUCHER TYPES =============

// GET - Ambil semua template voucher (birthday dan welcome)
router.get('/all-templates', async (req, res) => {
  try {
    const [birthdaySnapshot, welcomeSnapshot] = await Promise.all([
      db.ref('birthday_voucher_template').once('value'),
      db.ref('welcome_voucher_template').once('value')
    ]);
    
    const birthdayTemplates = birthdaySnapshot.val();
    const welcomeTemplates = welcomeSnapshot.val();
    
    res.json({
      success: true,
      data: {
        birthday_templates: birthdayTemplates || {},
        welcome_templates: welcomeTemplates || {}
      },
      summary: {
        total_birthday_templates: birthdayTemplates ? 
          Object.keys(birthdayTemplates).reduce((count, gender) => 
            count + Object.keys(birthdayTemplates[gender] || {}).length, 0) : 0,
        total_welcome_templates: welcomeTemplates ? Object.keys(welcomeTemplates).length : 0,
        welcome_templates_by_membership: welcomeTemplates ? 
          Object.keys(welcomeTemplates).reduce((acc, membershipType) => {
            acc[membershipType] = {
              active: welcomeTemplates[membershipType]?.is_active || false,
              title: welcomeTemplates[membershipType]?.title || '-'
            };
            return acc;
          }, {}) : {}
      }
    });
  } catch (error) {
    console.error('Error getting all templates:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// GET - Ambil statistik voucher lengkap
router.get('/voucher-stats', async (req, res) => {
  try {
    const { year = new Date().getFullYear() } = req.query;
    
    const [birthdaySnapshot, welcomeSnapshot] = await Promise.all([
      db.ref('user_birthday_vouchers').once('value'),
      db.ref('user_welcome_vouchers').once('value')
    ]);
    
    const birthdayLogs = birthdaySnapshot.val() || {};
    const welcomeLogs = welcomeSnapshot.val() || {};
    
    // Hitung birthday vouchers
    let birthdayCount = 0;
    let birthdayByGender = { 'Laki-laki': 0, 'Perempuan': 0, 'Unknown': 0 };
    let birthdayByMembership = { 'Silver': 0, 'Gold': 0, 'Platinum': 0, 'TemanLoffee': 0, 'Unknown': 0 };
    
    for (const uid in birthdayLogs) {
      if (birthdayLogs[uid][year]) {
        birthdayCount++;
        
        try {
          const userSnapshot = await db.ref(`userlogin/${uid}`).once('value');
          const userData = userSnapshot.val();
          const gender = userData?.gender || 'Unknown';
          const membership = userData?.membership_status || 'Unknown';
          
          birthdayByGender[gender] = (birthdayByGender[gender] || 0) + 1;
          birthdayByMembership[membership] = (birthdayByMembership[membership] || 0) + 1;
        } catch (userError) {
          console.error(`Error getting user data for birthday stats ${uid}:`, userError);
          birthdayByGender['Unknown']++;
          birthdayByMembership['Unknown']++;
        }
      }
    }
    
    // Hitung welcome vouchers
    let welcomeCount = 0;
    let welcomeByMembership = { 'Silver': 0, 'TemanLoffee': 0, 'Unknown': 0 };
    
    for (const uid in welcomeLogs) {
      const welcomeData = welcomeLogs[uid];
      if (welcomeData && welcomeData.created_at) {
        const voucherYear = new Date(welcomeData.created_at).getFullYear();
        if (voucherYear == year) {
          welcomeCount++;
          
          const membershipFromVoucher = welcomeData.membership_type || welcomeData.user_membership_type;
          if (membershipFromVoucher) {
            welcomeByMembership[membershipFromVoucher] = (welcomeByMembership[membershipFromVoucher] || 0) + 1;
          } else {
            try {
              const userSnapshot = await db.ref(`userlogin/${uid}`).once('value');
              const userData = userSnapshot.val();
              const membership = userData?.membership_status || 'Unknown';
              
              welcomeByMembership[membership] = (welcomeByMembership[membership] || 0) + 1;
            } catch (userError) {
              console.error(`Error getting user data for welcome stats ${uid}:`, userError);
              welcomeByMembership['Unknown']++;
            }
          }
        }
      }
    }
    
    res.json({
      success: true,
      data: {
        year: parseInt(year),
        birthday_vouchers: {
          total: birthdayCount,
          by_gender: birthdayByGender,
          by_membership: birthdayByMembership
        },
        welcome_vouchers: {
          total: welcomeCount,
          by_membership: welcomeByMembership
        },
        total_vouchers_given: birthdayCount + welcomeCount
      },
      generated_at: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error getting voucher stats:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// POST - Bulk create vouchers untuk testing
router.post('/bulk-create-vouchers', async (req, res) => {
  try {
    const { 
      type, // 'birthday' atau 'welcome' 
      uids = [], 
      test_date, // untuk birthday
      dry_run = false,
      force_membership_type // untuk welcome voucher testing
    } = req.body;
    
    if (!type || !['birthday', 'welcome'].includes(type)) {
      return res.status(400).json({
        success: false,
        message: 'type harus diisi dengan nilai birthday atau welcome'
      });
    }
    
    if (!Array.isArray(uids) || uids.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'uids harus berupa array yang tidak kosong'
      });
    }
    
    if (uids.length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Maksimal 100 user per bulk operation'
      });
    }
    
    const results = {
      success: [],
      failed: [],
      skipped: []
    };
    
    if (type === 'welcome') {
      // Validasi force_membership_type jika ada
      if (force_membership_type && !['Silver', 'TemanLoffee'].includes(force_membership_type)) {
        return res.status(400).json({
          success: false,
          message: 'force_membership_type harus Silver atau TemanLoffee'
        });
      }

      for (const uid of uids) {
        try {
          // Cek user exists
          const userSnapshot = await db.ref(`userlogin/${uid}`).once('value');
          if (!userSnapshot.exists()) {
            results.failed.push({ uid, reason: 'User tidak ditemukan' });
            continue;
          }
          
          const userData = userSnapshot.val();
          const userMembershipType = force_membership_type || userData?.membership_status || 'Silver';

          // Validasi membership_type
          if (!['Silver', 'TemanLoffee'].includes(userMembershipType)) {
            results.failed.push({ uid, reason: `Membership type ${userMembershipType} tidak didukung` });
            continue;
          }
          
          // Cek sudah dapat welcome voucher
          const existingVoucherSnapshot = await db.ref(`user_welcome_vouchers/${uid}`).once('value');
          if (existingVoucherSnapshot.exists()) {
            results.skipped.push({ uid, reason: 'Sudah pernah mendapat welcome voucher' });
            continue;
          }

          // Ambil template berdasarkan membership_type
          const templateSnapshot = await db.ref(`welcome_voucher_template/${userMembershipType}`).once('value');
          if (!templateSnapshot.exists()) {
            results.failed.push({ uid, reason: `Template untuk ${userMembershipType} tidak ditemukan` });
            continue;
          }

          const template = templateSnapshot.val();
          if (!template.is_active) {
            results.failed.push({ uid, reason: `Template untuk ${userMembershipType} tidak aktif` });
            continue;
          }
          
          if (dry_run) {
            results.success.push({ 
              uid, 
              action: 'would_create_welcome_voucher',
              membership_type: userMembershipType,
              user_name: userData.namaLengkap || 'Unknown'
            });
            continue;
          }
          
          // Create voucher
          const voucherCode = `WELCOME${Date.now()}${Math.random().toString(36).substr(2, 5).toUpperCase()}`;
          
          const now = new Date();
          const expiredDate = new Date(now);
          expiredDate.setDate(expiredDate.getDate() + template.validity_days);
          
          const voucherData = {
            voucher_id: voucherCode,
            voucher_code: voucherCode,
            voucher_name: template.title,
            description: template.description,
            voucher_type: template.voucher_type,
            nominal: template.nominal,
            point_price: template.point_price,
            min_transaction: template.min_transaction,
            category: template.category,
            image_url: template.image_url,
            membership_type: userMembershipType,
            created_at: now.toISOString(),
            expired_date: expiredDate.toISOString(),
            is_used: false,
            status: 'active',
            source: 'welcome_new_user_bulk'
          };
          
          const updates = {};
          updates[`user_vouchers/${uid}/${voucherCode}`] = voucherData;
          updates[`user_welcome_vouchers/${uid}`] = {
            ...voucherData,
            user_name: userData.namaLengkap || 'Unknown',
            user_email: userData.email || '-',
            user_phone: userData.handphone || '-',
            user_membership_type: userMembershipType
          };
          
          await db.ref().update(updates);
          
          results.success.push({ 
            uid, 
            voucher_code: voucherCode,
            user_name: userData.namaLengkap || 'Unknown',
            membership_type: userMembershipType
          });
          
        } catch (error) {
          console.error(`Error creating welcome voucher for ${uid}:`, error);
          results.failed.push({ uid, reason: error.message });
        }
      }
    } else if (type === 'birthday') {
      // Bulk trigger birthday vouchers - ini memerlukan import dari birthdayVoucherCron
      let birthdayFunction;
      try {
        birthdayFunction = require('../birthdayVoucherCron');
      } catch (importError) {
        return res.status(500).json({
          success: false,
          message: 'Birthday cron function tidak ditemukan'
        });
      }
      
      // Untuk birthday bulk, kita panggil function untuk setiap user
      for (const uid of uids) {
        try {
          // Logic untuk birthday bulk bisa disesuaikan dengan kebutuhan
          // Misalnya panggil birthdayFunction.createVoucherForSpecificUser(uid, test_date, dry_run)
          if (dry_run) {
            results.success.push({ uid, action: 'would_create_birthday_voucher' });
          } else {
            // Implementasi actual birthday voucher creation untuk specific user
            results.success.push({ uid, action: 'birthday_voucher_triggered' });
          }
        } catch (error) {
          results.failed.push({ uid, reason: error.message });
        }
      }
    }
    
    res.json({
      success: true,
      message: `Bulk ${type} voucher operation completed`,
      data: results,
      summary: {
        total_processed: uids.length,
        successful: results.success.length,
        failed: results.failed.length,
        skipped: results.skipped.length
      },
      dry_run: dry_run,
      processed_at: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('Error in bulk create vouchers:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

module.exports = router;