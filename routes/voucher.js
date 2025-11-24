const express = require('express');
const supabase = require('../supabaseClient'); // Import Supabase Client
const router = express.Router();

// Helper function to generate voucher code
const generateVoucherCode = (membershipLevel, firebaseUid) => {
  const prefixMap = {
    'Bronze': 'BRZ',
    'Silver': 'SLV', 
    'Gold': 'GLD',
    'Platinum': 'PLT'
  };
  
  const prefix = prefixMap[membershipLevel] || 'VOC';
  const monthYear = new Date().toISOString().slice(2, 7).replace('-', ''); // YYMM format
  const randomSuffix = Math.floor(Math.random() * 1000000000).toString().padStart(9, '0');
  
  return `${prefix}${monthYear}${randomSuffix}`;
};

// Helper function to get voucher config by membership level
const getVoucherConfig = async (membershipLevel) => {
  const { data, error } = await supabase
    .from('membership_voucher_config')
    .select('*')
    .eq('membership_level', membershipLevel)
    .eq('is_active', true)
    .single();
    
  if (error) throw error;
  return data;
};

// ===================================
// VOUCHER CONFIGURATION ROUTES
// ===================================

// Get all voucher configurations
router.get('/config', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('membership_voucher_config')
      .select('*')
      .order('membership_level');
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Update voucher configuration
router.put('/config/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    updates.updated_at = new Date();
    
    const { data, error } = await supabase
      .from('membership_voucher_config')
      .update(updates)
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    if (data.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Configuration not found'
      });
    }
    
    res.status(200).json({
      success: true,
      data: data[0],
      message: 'Configuration updated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ===================================
// USER VOUCHER ROUTES
// ===================================

// Get all user vouchers
router.get('/vouchers', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('user_vouchers')
      .select('*')
      .order('issued_date', { ascending: false });
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Get vouchers by Firebase UID
router.get('/vouchers/user/:firebaseUid', async (req, res) => {
  try {
    const { firebaseUid } = req.params;
    const { status } = req.query; // Optional filter by status
    
    let query = supabase
      .from('user_vouchers')
      .select('*')
      .eq('firebase_uid', firebaseUid)
      .order('issued_date', { ascending: false });
    
    if (status) {
      query = query.eq('status', status);
    }
    
    const { data, error } = await query;
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Get active vouchers for a user
router.get('/vouchers/user/:firebaseUid/active', async (req, res) => {
  try {
    const { firebaseUid } = req.params;
    const today = new Date().toISOString().split('T')[0];
    
    const { data, error } = await supabase
      .from('user_vouchers')
      .select('*')
      .eq('firebase_uid', firebaseUid)
      .eq('status', 'unused')
      .gte('expired_date', today)
      .order('expired_date');
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Get voucher by voucher code
router.get('/vouchers/code/:voucherCode', async (req, res) => {
  try {
    const { voucherCode } = req.params;
    
    const { data, error } = await supabase
      .from('user_vouchers')
      .select('*')
      .eq('voucher_code', voucherCode)
      .single();
    
    if (error) throw error;
    
    if (!data) {
      return res.status(404).json({
        success: false,
        message: 'Voucher not found'
      });
    }
    
    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Issue voucher for user
router.post('/vouchers/issue', async (req, res) => {
  try {
    const { firebase_uid, user_email, membership_level } = req.body;
    
    if (!firebase_uid || !membership_level) {
      return res.status(400).json({
        success: false,
        message: 'firebase_uid and membership_level are required'
      });
    }
    
    // Get voucher config
    const config = await getVoucherConfig(membership_level);
    
    // Check monthly limit
    const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
    const { data: existingVouchers, error: countError } = await supabase
      .from('user_vouchers')
      .select('id')
      .eq('firebase_uid', firebase_uid)
      .eq('membership_level', membership_level)
      .eq('issued_month', currentMonth)
      .neq('status', 'cancelled');
    
    if (countError) throw countError;
    
    if (existingVouchers.length >= config.monthly_limit) {
      return res.status(400).json({
        success: false,
        message: 'Monthly voucher limit reached'
      });
    }
    
    // Generate voucher
    const voucherCode = generateVoucherCode(membership_level, firebase_uid);
    const expiredDate = new Date();
    expiredDate.setDate(expiredDate.getDate() + config.validity_days);
    
    const voucherData = {
      firebase_uid,
      user_email,
      membership_level,
      voucher_code: voucherCode,
      nominal: config.voucher_nominal,
      expired_date: expiredDate.toISOString().split('T')[0],
      issued_month: currentMonth,
      status: 'unused'
    };
    
    const { data, error } = await supabase
      .from('user_vouchers')
      .insert([voucherData])
      .select();
    
    if (error) throw error;
    
    // Log activity
    await supabase
      .from('voucher_activity_log')
      .insert([{
        voucher_id: data[0].id,
        firebase_uid,
        action: 'issued',
        new_status: 'unused',
        notes: `Auto-issued voucher for ${membership_level} member`
      }]);
    
    res.status(201).json({
      success: true,
      data: data[0],
      message: 'Voucher issued successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Use/Redeem voucher
router.post('/vouchers/use', async (req, res) => {
  try {
    const { voucher_code, firebase_uid, order_id } = req.body;
    
    if (!voucher_code || !firebase_uid) {
      return res.status(400).json({
        success: false,
        message: 'voucher_code and firebase_uid are required'
      });
    }
    
    // Get voucher
    const { data: voucher, error: voucherError } = await supabase
      .from('user_vouchers')
      .select('*')
      .eq('voucher_code', voucher_code)
      .eq('firebase_uid', firebase_uid)
      .eq('status', 'unused')
      .single();
    
    if (voucherError || !voucher) {
      return res.status(404).json({
        success: false,
        message: 'Voucher not found, already used, or not owned by user'
      });
    }
    
    // Check if expired
    const today = new Date().toISOString().split('T')[0];
    if (voucher.expired_date < today) {
      return res.status(400).json({
        success: false,
        message: 'Voucher has expired'
      });
    }
    
    // Update voucher status
    const { data, error } = await supabase
      .from('user_vouchers')
      .update({
        status: 'used',
        used_date: new Date().toISOString(),
        used_for_order_id: order_id,
        updated_at: new Date()
      })
      .eq('id', voucher.id)
      .select();
    
    if (error) throw error;
    
    // Log activity
    await supabase
      .from('voucher_activity_log')
      .insert([{
        voucher_id: voucher.id,
        firebase_uid,
        action: 'used',
        old_status: 'unused',
        new_status: 'used',
        notes: `Voucher used for order: ${order_id || 'N/A'}`
      }]);
    
    res.status(200).json({
      success: true,
      data: data[0],
      discount_amount: voucher.nominal,
      message: 'Voucher used successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Cancel voucher
router.post('/vouchers/cancel', async (req, res) => {
  try {
    const { voucher_code, firebase_uid, reason } = req.body;
    
    if (!voucher_code || !firebase_uid) {
      return res.status(400).json({
        success: false,
        message: 'voucher_code and firebase_uid are required'
      });
    }
    
    // Get voucher
    const { data: voucher, error: voucherError } = await supabase
      .from('user_vouchers')
      .select('*')
      .eq('voucher_code', voucher_code)
      .eq('firebase_uid', firebase_uid)
      .eq('status', 'unused')
      .single();
    
    if (voucherError || !voucher) {
      return res.status(404).json({
        success: false,
        message: 'Voucher not found or already used'
      });
    }
    
    // Update voucher status
    const { data, error } = await supabase
      .from('user_vouchers')
      .update({
        status: 'cancelled',
        updated_at: new Date()
      })
      .eq('id', voucher.id)
      .select();
    
    if (error) throw error;
    
    // Log activity
    await supabase
      .from('voucher_activity_log')
      .insert([{
        voucher_id: voucher.id,
        firebase_uid,
        action: 'cancelled',
        old_status: 'unused',
        new_status: 'cancelled',
        notes: `Voucher cancelled. Reason: ${reason || 'No reason provided'}`
      }]);
    
    res.status(200).json({
      success: true,
      data: data[0],
      message: 'Voucher cancelled successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ===================================
// USER REGISTRATION WITH AUTO VOUCHER
// ===================================

// Register user with auto Bronze voucher
router.post('/auth/register', async (req, res) => {
  try {
    const { 
      firebase_uid, 
      email, 
      namaLengkap, 
      handphone, 
      address,
      membership_status = 'Bronze' // Default to Bronze
    } = req.body;
    
    if (!firebase_uid || !email || !namaLengkap) {
      return res.status(400).json({
        success: false,
        message: 'firebase_uid, email, and namaLengkap are required'
      });
    }
    
    // Auto-issue voucher for Bronze members
    if (membership_status === 'Bronze') {
      try {
        const config = await getVoucherConfig('Bronze');
        const voucherCode = generateVoucherCode('Bronze', firebase_uid);
        const expiredDate = new Date();
        expiredDate.setDate(expiredDate.getDate() + config.validity_days);
        const currentMonth = new Date().toISOString().slice(0, 7);
        
        const voucherData = {
          firebase_uid,
          user_email: email,
          membership_level: 'Bronze',
          voucher_code: voucherCode,
          nominal: config.voucher_nominal,
          expired_date: expiredDate.toISOString().split('T')[0],
          issued_month: currentMonth,
          status: 'unused'
        };
        
        const { data: voucherResult, error: voucherError } = await supabase
          .from('user_vouchers')
          .insert([voucherData])
          .select();
        
        if (!voucherError && voucherResult.length > 0) {
          // Log voucher activity
          await supabase
            .from('voucher_activity_log')
            .insert([{
              voucher_id: voucherResult[0].id,
              firebase_uid,
              action: 'issued',
              new_status: 'unused',
              notes: 'Welcome voucher for new Bronze member'
            }]);
          
          res.status(201).json({
            success: true,
            message: 'User registered successfully with welcome voucher',
            voucher: {
              voucher_code: voucherCode,
              nominal: config.voucher_nominal,
              expired_date: expiredDate.toISOString().split('T')[0]
            }
          });
        } else {
          res.status(201).json({
            success: true,
            message: 'User registered successfully, but voucher issuance failed',
            voucher_error: voucherError?.message || 'Unknown error'
          });
        }
      } catch (voucherErr) {
        res.status(201).json({
          success: true,
          message: 'User registered successfully, but voucher issuance failed',
          voucher_error: voucherErr.message
        });
      }
    } else {
      res.status(201).json({
        success: true,
        message: 'User registered successfully'
      });
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ===================================
// VOUCHER ANALYTICS & REPORTS
// ===================================

// Get voucher summary by membership level
router.get('/analytics/summary', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('user_vouchers')
      .select('membership_level, status, nominal');
    
    if (error) throw error;
    
    const summary = {};
    
    data.forEach(voucher => {
      const level = voucher.membership_level;
      if (!summary[level]) {
        summary[level] = {
          total_vouchers: 0,
          unused_vouchers: 0,
          used_vouchers: 0,
          expired_vouchers: 0,
          cancelled_vouchers: 0,
          total_nominal: 0,
          unused_nominal: 0
        };
      }
      
      summary[level].total_vouchers++;
      summary[level].total_nominal += voucher.nominal;
      
      if (voucher.status === 'unused') {
        summary[level].unused_vouchers++;
        summary[level].unused_nominal += voucher.nominal;
      } else if (voucher.status === 'used') {
        summary[level].used_vouchers++;
      } else if (voucher.status === 'expired') {
        summary[level].expired_vouchers++;
      } else if (voucher.status === 'cancelled') {
        summary[level].cancelled_vouchers++;
      }
    });
    
    res.status(200).json({
      success: true,
      data: summary
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Get voucher activity log
router.get('/analytics/activity', async (req, res) => {
  try {
    const { firebase_uid, action, limit = 50 } = req.query;
    
    let query = supabase
      .from('voucher_activity_log')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(parseInt(limit));
    
    if (firebase_uid) {
      query = query.eq('firebase_uid', firebase_uid);
    }
    
    if (action) {
      query = query.eq('action', action);
    }
    
    const { data, error } = await query;
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Expire old vouchers (utility endpoint)
router.post('/admin/expire-vouchers', async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    
    // Get expired vouchers
    const { data: expiredVouchers, error: selectError } = await supabase
      .from('user_vouchers')
      .select('id, firebase_uid')
      .eq('status', 'unused')
      .lt('expired_date', today);
    
    if (selectError) throw selectError;
    
    if (expiredVouchers.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'No vouchers to expire',
        expired_count: 0
      });
    }
    
    // Update expired vouchers
    const { error: updateError } = await supabase
      .from('user_vouchers')
      .update({ 
        status: 'expired',
        updated_at: new Date()
      })
      .eq('status', 'unused')
      .lt('expired_date', today);
    
    if (updateError) throw updateError;
    
    // Log activities
    const logEntries = expiredVouchers.map(voucher => ({
      voucher_id: voucher.id,
      firebase_uid: voucher.firebase_uid,
      action: 'expired',
      old_status: 'unused',
      new_status: 'expired',
      notes: 'Auto-expired due to date'
    }));
    
    await supabase
      .from('voucher_activity_log')
      .insert(logEntries);
    
    res.status(200).json({
      success: true,
      message: `${expiredVouchers.length} vouchers expired successfully`,
      expired_count: expiredVouchers.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});


// ===================================
// VOUCHER SHOP API ROUTES
// ===================================
// Tambahkan ini ke voucher API yang sudah ada

// ===================================
// VOUCHER SHOP ROUTES
// ===================================

// Get all voucher shop items
router.get('/shop', async (req, res) => {
  try {
    const { category, is_flash_sale } = req.query;
    
    let query = supabase
      .from('voucher_shop') // Langsung dari tabel utama
      .select('*')
      .eq('is_active', true);
    
    if (category && category !== 'Semua') {
      query = query.eq('category', category);
    }
    
    if (is_flash_sale === 'true') {
      query = query.eq('is_flash_sale', true);
    }
    
    const { data, error } = await query.order('created_at', { ascending: false });
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});



// Purchase voucher with points
router.post('/shop/purchase', async (req, res) => {
  try {
    const { firebase_uid, user_email, voucher_shop_id, current_points } = req.body;
    
    console.log('====================================');
    console.log('reqbodyditerima', req.body);
    console.log('====================================');
    if (!firebase_uid || !voucher_shop_id || current_points === undefined) {
      return res.status(400).json({
        success: false,
        message: 'firebase_uid, voucher_shop_id, dan current_points diperlukan'
      });
    }
    

    console.log('diakesini', req.body);
    
     const { data, error } = await supabase.rpc('purchase_voucher_with_points', {
      p_firebase_uid: firebase_uid,
      p_user_email: user_email,
      p_voucher_shop_id: voucher_shop_id,
      p_current_points: current_points
    });
    
    if (error) throw error;
    

    const result = data[0];
    
    if (result.success) {
      res.status(201).json({
        success: true,
        message: result.message,
        data: {
          voucher_code: result.voucher_code,
          points_used: result.points_used,
          remaining_points: result.remaining_points
        }
      });
    } else {
      res.status(400).json({
        success: false,
        message: result.message
      });
    }
  } catch (error) {
    console.log('Purchase voucher error:', error);
    
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Get user's purchased vouchers
router.get('/shop/purchases/:firebaseUid', async (req, res) => {
  try {
    const { firebaseUid } = req.params;
    const { status } = req.query;
    
    let query = supabase
      .from('user_purchased_vouchers')
      .select('*')
      .eq('firebase_uid', firebaseUid);
    
    if (status) {
      query = query.eq('current_status', status);
    }
    
    const { data, error } = await query.order('purchase_date', { ascending: false });
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

router.get('/shop/purchases', async (req, res) => {
  try {
    
    let query = supabase
      .from('user_purchased_vouchers')
      .select('*')
    
  
    
    const { data, error } = await query.order('purchase_date', { ascending: false });
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Use purchased voucher
router.post('/shop/use', async (req, res) => {
  try {
    const { voucher_code, firebase_uid, order_id } = req.body;
    
    if (!voucher_code || !firebase_uid) {
      return res.status(400).json({
        success: false,
        message: 'voucher_code dan firebase_uid diperlukan'
      });
    }
    
    // Call PostgreSQL function
    const { data, error } = await supabase.rpc('use_purchased_voucher', {
      p_voucher_code: voucher_code,
      p_firebase_uid: firebase_uid,
      p_order_id: order_id
    });
    
    if (error) throw error;
    
    const result = data[0];
    
    if (result.success) {
      res.status(200).json({
        success: true,
        message: result.message,
        discount_amount: result.discount_amount
      });
    } else {
      res.status(400).json({
        success: false,
        message: result.message
      });
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});


// Get voucher shop item by ID
router.get('/shop/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabase
      .from('voucher_shop')
      .select('*')
      .eq('id', id)
      .eq('is_active', true)
      .single();
    
    if (error) throw error;
    
    if (!data) {
      return res.status(404).json({
        success: false,
        message: 'Voucher tidak ditemukan'
      });
    }
    
    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});



// Get user point transactions
router.get('/points/transactions/:firebaseUid', async (req, res) => {
  try {
    const { firebaseUid } = req.params;
    const { limit = 50, transaction_type } = req.query;
    
    let query = supabase
      .from('point_transactions')
      .select('*')
      .eq('firebase_uid', firebaseUid)
      .order('created_at', { ascending: false })
      .limit(parseInt(limit));
    
    if (transaction_type) {
      query = query.eq('transaction_type', transaction_type);
    }
    
    const { data, error } = await query;
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Update user points in Firebase (helper endpoint)
router.post('/points/update-firebase', async (req, res) => {
  try {
    const { firebase_uid, new_points } = req.body;
    
    if (!firebase_uid || new_points === undefined) {
      return res.status(400).json({
        success: false,
        message: 'firebase_uid dan new_points diperlukan'
      });
    }
    
    // Here you would update Firebase
    // This is just a placeholder - implement based on your Firebase setup
    
    res.status(200).json({
      success: true,
      message: 'Points updated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Get flash sale countdown
router.get('/shop/flash-sale/countdown', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('voucher_shop')
      .select('id, title, flash_sale_end')
      .eq('is_flash_sale', true)
      .eq('is_active', true)
      .gt('flash_sale_end', new Date().toISOString());
    
    if (error) throw error;
    
    const flashSaleItems = data.map(item => ({
      ...item,
      seconds_left: Math.floor((new Date(item.flash_sale_end) - new Date()) / 1000)
    }));
    
    res.status(200).json({
      success: true,
      data: flashSaleItems
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

router.post('/shop/flash-sale/disable-expired', async (req, res) => {
  try {
    const now = new Date().toISOString();
    
    // Step 1: Find all flash sales that should be expired
    const { data: expiredFlashSales, error: fetchError } = await supabase
      .from('voucher_shop') // Sesuaikan dengan nama tabel yang benar
      .select('id, title, flash_sale_end, is_flash_sale')
      .eq('is_flash_sale', true)
      .eq('is_active', true)
      .lt('flash_sale_end', now); // flash_sale_end < now
    
    if (fetchError) {
      console.error('Error fetching expired flash sales:', fetchError);
      throw fetchError;
    }
    
    if (!expiredFlashSales || expiredFlashSales.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'No expired flash sales found',
        disabled_items: []
      });
    }
    
    console.log(`Found ${expiredFlashSales.length} expired flash sales to disable`);
    
    // Step 2: Update expired flash sales - disable flash sale status
    const expiredIds = expiredFlashSales.map(item => item.id);
    
    const { data: updatedItems, error: updateError } = await supabase
      .from('voucher_shop')
      .update({
        is_flash_sale: false,
        updated_at: now
      })
      .in('id', expiredIds)
      .select('id, title, is_flash_sale, flash_sale_end');
    
    if (updateError) {
      console.error('Error updating expired flash sales:', updateError);
      throw updateError;
    }
    
    // Step 3: Log the disabled flash sales
    const disabledItems = expiredFlashSales.map(item => ({
      id: item.id,
      title: item.title,
      expired_at: item.flash_sale_end,
      disabled_at: now
    }));
    
    console.log('Disabled flash sales:', disabledItems);
    
    res.status(200).json({
      success: true,
      message: `Successfully disabled ${disabledItems.length} expired flash sales`,
      disabled_items: disabledItems,
      total_disabled: disabledItems.length
    });
    
  } catch (error) {
    console.error('Error disabling expired flash sales:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to disable expired flash sales',
      error: error.message
    });
  }
});

// GET - Get flash sale countdown with proper seconds calculation
router.get('/shop/flash-sale/countdown', async (req, res) => {
  try {
    const now = new Date();
    
    // Get all active flash sales
    const { data: flashSales, error } = await supabase
      .from('voucher_shop') // Sesuaikan dengan nama tabel yang benar
      .select('id, title, flash_sale_end, flash_sale_start, is_flash_sale')
      .eq('is_flash_sale', true)
      .eq('is_active', true)
      .not('flash_sale_end', 'is', null);
    
    if (error) {
      console.error('Error fetching flash sales:', error);
      throw error;
    }
    
    if (!flashSales || flashSales.length === 0) {
      return res.status(200).json({
        success: true,
        data: [],
        message: 'No active flash sales found'
      });
    }
    
    // Calculate seconds left for each flash sale
    const flashSaleCountdown = flashSales.map(item => {
      const endTime = new Date(item.flash_sale_end);
      const secondsLeft = Math.floor((endTime - now) / 1000);
      
      return {
        id: item.id,
        title: item.title,
        flash_sale_end: item.flash_sale_end,
        seconds_left: Math.max(0, secondsLeft) // Ensure non-negative
      };
    });
    
    // Filter out items that have already expired (seconds_left = 0)
    const activeFlashSales = flashSaleCountdown.filter(item => item.seconds_left > 0);
    
    // Auto-disable expired ones found during this request
    const expiredDuringRequest = flashSaleCountdown.filter(item => item.seconds_left <= 0);
    if (expiredDuringRequest.length > 0) {
      console.log(`Auto-disabling ${expiredDuringRequest.length} flash sales that expired during countdown request`);
      
      // Disable expired flash sales
      const expiredIds = expiredDuringRequest.map(item => item.id);
      await supabase
        .from('voucher_shop')
        .update({
          is_flash_sale: false,
          updated_at: new Date().toISOString()
        })
        .in('id', expiredIds);
    }
    
    res.status(200).json({
      success: true,
      data: activeFlashSales,
      total_active: activeFlashSales.length,
      auto_disabled: expiredDuringRequest.length
    });
    
  } catch (error) {
    console.error('Error getting flash sale countdown:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get flash sale countdown',
      error: error.message
    });
  }
});

// GET - Get all flash sales (active and inactive) for admin
router.get('/shop/flash-sale/admin/all', async (req, res) => {
  try {
    const { status, limit = 50, offset = 0 } = req.query;
    
    let query = supabase
      .from('voucher_shop')
      .select('id, title, is_flash_sale, flash_sale_start, flash_sale_end, is_active, point_price, original_point_price, created_at, updated_at')
      .range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1)
      .order('created_at', { ascending: false });
    
    if (status === 'active') {
      query = query.eq('is_flash_sale', true).eq('is_active', true);
    } else if (status === 'expired') {
      query = query.eq('is_flash_sale', false);
    } else if (status === 'inactive') {
      query = query.eq('is_active', false);
    }
    
    const { data, error } = await query;
    
    if (error) throw error;
    
    // Add countdown calculation for active flash sales
    const now = new Date();
    const enrichedData = data.map(item => {
      let secondsLeft = 0;
      let status = 'inactive';
      
      if (item.is_flash_sale && item.flash_sale_end) {
        const endTime = new Date(item.flash_sale_end);
        secondsLeft = Math.floor((endTime - now) / 1000);
        
        if (secondsLeft > 0) {
          status = 'active';
        } else {
          status = 'expired';
        }
      }
      
      return {
        ...item,
        seconds_left: Math.max(0, secondsLeft),
        status,
        formatted_end_time: item.flash_sale_end ? 
          new Date(item.flash_sale_end).toLocaleString('id-ID') : null
      };
    });
    
    res.status(200).json({
      success: true,
      data: enrichedData,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: data.length
      }
    });
    
  } catch (error) {
    console.error('Error getting all flash sales:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get flash sales',
      error: error.message
    });
  }
});

// POST - Manually disable specific flash sale
router.post('/shop/flash-sale/disable/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    
    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Flash sale ID is required'
      });
    }
    
    // Check if flash sale exists
    const { data: flashSale, error: fetchError } = await supabase
      .from('voucher_shop')
      .select('id, title, is_flash_sale')
      .eq('id', id)
      .eq('is_flash_sale', true)
      .single();
    
    if (fetchError || !flashSale) {
      return res.status(404).json({
        success: false,
        message: 'Flash sale not found or already disabled'
      });
    }
    
    // Disable the flash sale
    const { data: updatedItem, error: updateError } = await supabase
      .from('voucher_shop')
      .update({
        is_flash_sale: false,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();
    
    if (updateError) {
      console.error('Error disabling flash sale:', updateError);
      throw updateError;
    }
    
    // Optional: Log the manual disable action
    console.log(`Flash sale manually disabled: ${flashSale.title} (ID: ${id}). Reason: ${reason || 'No reason provided'}`);
    
    res.status(200).json({
      success: true,
      message: `Flash sale "${flashSale.title}" has been disabled`,
      data: {
        id: id,
        title: flashSale.title,
        disabled_at: new Date().toISOString(),
        reason: reason || 'Manually disabled'
      }
    });
    
  } catch (error) {
    console.error('Error manually disabling flash sale:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to disable flash sale',
      error: error.message
    });
  }
});

// POST - Re-enable flash sale (extend time)
router.post('/shop/flash-sale/extend/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { new_end_time, hours_to_extend } = req.body;
    
    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Flash sale ID is required'
      });
    }
    
    if (!new_end_time && !hours_to_extend) {
      return res.status(400).json({
        success: false,
        message: 'Either new_end_time or hours_to_extend is required'
      });
    }
    
    // Get current flash sale
    const { data: flashSale, error: fetchError } = await supabase
      .from('voucher_shop')
      .select('*')
      .eq('id', id)
      .single();
    
    if (fetchError || !flashSale) {
      return res.status(404).json({
        success: false,
        message: 'Flash sale not found'
      });
    }
    
    // Calculate new end time
    let newEndTime;
    if (new_end_time) {
      newEndTime = new_end_time;
    } else if (hours_to_extend) {
      const currentEndTime = flashSale.flash_sale_end ? 
        new Date(flashSale.flash_sale_end) : 
        new Date();
      currentEndTime.setHours(currentEndTime.getHours() + parseInt(hours_to_extend));
      newEndTime = currentEndTime.toISOString();
    }
    
    // Update flash sale
    const { data: updatedItem, error: updateError } = await supabase
      .from('voucher_shop')
      .update({
        is_flash_sale: true,
        flash_sale_end: newEndTime,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();
    
    if (updateError) {
      console.error('Error extending flash sale:', updateError);
      throw updateError;
    }
    
    const secondsLeft = Math.floor((new Date(newEndTime) - new Date()) / 1000);
    
    res.status(200).json({
      success: true,
      message: `Flash sale "${flashSale.title}" has been extended`,
      data: {
        id: id,
        title: flashSale.title,
        new_end_time: newEndTime,
        seconds_left: Math.max(0, secondsLeft),
        extended_at: new Date().toISOString()
      }
    });
    
  } catch (error) {
    console.error('Error extending flash sale:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to extend flash sale',
      error: error.message
    });
  }
});

// GET - Flash sale statistics
router.get('/shop/flash-sale/stats', async (req, res) => {
  try {
    const now = new Date().toISOString();
    
    // Get all voucher shop items
    const { data: allVouchers, error } = await supabase
      .from('voucher_shop')
      .select('id, is_flash_sale, flash_sale_end, is_active');
    
    if (error) throw error;
    
    const stats = {
      total_vouchers: allVouchers.length,
      active_flash_sales: 0,
      expired_flash_sales: 0,
      inactive_vouchers: 0,
      never_flash_sale: 0
    };
    
    allVouchers.forEach(voucher => {
      if (!voucher.is_active) {
        stats.inactive_vouchers++;
      } else if (voucher.is_flash_sale) {
        if (voucher.flash_sale_end && new Date(voucher.flash_sale_end) > new Date(now)) {
          stats.active_flash_sales++;
        } else {
          stats.expired_flash_sales++;
        }
      } else {
        stats.never_flash_sale++;
      }
    });
    
    res.status(200).json({
      success: true,
      data: stats
    });
    
  } catch (error) {
    console.error('Error getting flash sale stats:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get flash sale statistics',
      error: error.message
    });
  }
});

// ===================================
// SCHEDULED TASK UNTUK AUTO-DISABLE
// ===================================

// GET - Endpoint untuk scheduled task (bisa dipanggil oleh cron job)
router.get('/shop/flash-sale/auto-disable-check', async (req, res) => {
  try {
    // Panggil endpoint disable-expired
    const disableResponse = await axios.post(`${req.protocol}://${req.get('host')}/api/vouchers/shop/flash-sale/disable-expired`);
    
    res.status(200).json({
      success: true,
      message: 'Auto-disable check completed',
      result: disableResponse.data
    });
    
  } catch (error) {
    console.error('Error in auto-disable check:', error);
    res.status(500).json({
      success: false,
      message: 'Auto-disable check failed',
      error: error.message
    });
  }
});


// Admin: Create voucher shop item
router.post('/shop/admin/create', async (req, res) => {
  try {
    const {
      title,
      description,
      voucher_type = 'discount', // default value
      nominal,
      point_price,
      min_transaction = 0,
      category = 'Kupon',
      image_url,
      stock = 0, // sesuai dengan nama kolom di database
      validity_days = 30,
      is_flash_sale = false,
      flash_sale_end,
      original_point_price,
      is_active = true,
      terms_conditions,
      flash_sale_price, // sesuai dengan nama kolom di database
      flash_sale_start,
      stock_quantity,
      buy_once,
      membership_type,
      target_uid // mapping ke stock
    } = req.body;

    // Mapping field yang dikirim frontend ke database
    const voucherData = {
      title,
      description,
      voucher_type,
      nominal: parseFloat(nominal),
      point_price: parseFloat(point_price),
      min_transaction: parseFloat(min_transaction) || 0,
      category,
      image_url,
      stock: parseInt(stock_quantity) || parseInt(stock) || 0, // mapping stock_quantity ke stock
      validity_days: parseInt(validity_days) || 30,
      is_flash_sale: Boolean(is_flash_sale),
      flash_sale_end: is_flash_sale ? flash_sale_end : null,
      original_point_price: is_flash_sale ? parseFloat(original_point_price || point_price) : null,
      is_active: Boolean(is_active),
      terms_conditions,
      flash_sale_price: is_flash_sale ? parseFloat(flash_sale_price) : null, // sesuai kolom database
      flash_sale_start: is_flash_sale ? flash_sale_start : null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      buy_once,
      membership_type,
      target_uid
    };
    
    const { data, error } = await supabase
      .from('voucher_shop')
      .insert([voucherData])
      .select();
    
    if (error) throw error;
    
    res.status(201).json({
      success: true,
      data: data[0],
      message: 'Voucher shop item berhasil dibuat'
    });
  } catch (error) {
    console.error('Create voucher error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Admin: Update voucher shop item
router.put('/shop/admin/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      title,
      description,
      voucher_type,
      nominal,
      point_price,
      min_transaction,
      category,
      image_url,
      stock,
      validity_days,
      is_flash_sale,
      flash_sale_end,
      original_point_price,
      is_active,
      terms_conditions,
      flash_sale_price,
      flash_sale_start,
      stock_quantity,
membership_type,
buy_once // frontend mengirim stock_quantity
    } = req.body;

    // Mapping field yang dikirim frontend ke database
    const updates = {
      title,
      description,
      voucher_type: voucher_type || 'discount',
      nominal: nominal ? parseFloat(nominal) : undefined,
      point_price: point_price ? parseFloat(point_price) : undefined,
      min_transaction: min_transaction !== undefined ? parseFloat(min_transaction) : undefined,
      category,
      image_url,
      stock: stock_quantity !== undefined ? parseInt(stock_quantity) : (stock !== undefined ? parseInt(stock) : undefined),
      validity_days: validity_days ? parseInt(validity_days) : undefined,
      is_flash_sale: is_flash_sale !== undefined ? Boolean(is_flash_sale) : undefined,
      flash_sale_end: is_flash_sale ? flash_sale_end : null,
      original_point_price: is_flash_sale && original_point_price ? parseFloat(original_point_price) : null,
      is_active: is_active !== undefined ? Boolean(is_active) : undefined,
      terms_conditions,
      flash_sale_price: is_flash_sale && flash_sale_price ? parseFloat(flash_sale_price) : null,
      flash_sale_start: is_flash_sale ? flash_sale_start : null,
      updated_at: new Date().toISOString(),
membership_type,
buy_once
    };

console.log('upddd', updates)
    // Remove undefined values
    Object.keys(updates).forEach(key => updates[key] === undefined && delete updates[key]);
    
    const { data, error } = await supabase
      .from('voucher_shop')
      .update(updates)
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    if (data.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Voucher shop item tidak ditemukan'
      });
    }
    
    res.status(200).json({
      success: true,
      data: data[0],
      message: 'Voucher shop item berhasil diupdate'
    });
  } catch (error) {
    console.error('Update voucher error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Admin: Delete voucher shop item
router.delete('/shop/admin/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Soft delete: update status menjadi inactive/deleted
    const { data, error } = await supabase
      .from('voucher_shop')
      .update({ 
        is_active: false,
      })
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    if (data.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Voucher shop item tidak ditemukan'
      });
    }
    
    res.status(200).json({
      success: true,
      message: 'Voucher shop item berhasil dihapus'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});
// Admin: Get voucher shop analytics
router.get('/shop/admin/analytics', async (req, res) => {
  try {
    // Get purchase statistics
    const { data: purchases, error: purchaseError } = await supabase
      .from('voucher_purchases')
      .select('voucher_shop_id, points_used, status, purchase_date');
    
    if (purchaseError) throw purchaseError;
    
    // Get shop items
    const { data: shopItems, error: shopError } = await supabase
      .from('voucher_shop')
      .select('id, title, point_price, stock');
    
    if (shopError) throw shopError;
    
    // Calculate analytics
    const analytics = shopItems.map(item => {
      const itemPurchases = purchases.filter(p => p.voucher_shop_id === item.id);
      return {
        ...item,
        total_purchases: itemPurchases.length,
        total_points_earned: itemPurchases.reduce((sum, p) => sum + p.points_used, 0),
        unused_vouchers: itemPurchases.filter(p => p.status === 'unused').length,
        used_vouchers: itemPurchases.filter(p => p.status === 'used').length
      };
    });
    
    res.status(200).json({
      success: true,
      data: analytics
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});


// ===================================
// COMPANY CODE ROUTES
// ===================================

// Get all company codes
router.get('/company-codes', async (req, res) => {
  try {
    const { status, search, limit = 50, offset = 0 } = req.query;
    
    let query = supabase
      .from('company_codes_display')
      .select('*')
      .range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1)
      .order('created_at', { ascending: false });
    
    if (status) {
      query = query.eq('status', status);
    }
    
    if (search) {
      query = query.or(`nama_company.ilike.%${search}%,company_code.ilike.%${search}%`);
    }
    
    const { data, error } = await query;
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      data,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: data.length
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Get company code by ID
router.get('/company-codes/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabase
      .from('company_codes')
      .select('*')
      .eq('id', id)
      .single();
    
    if (error) throw error;
    
    if (!data) {
      return res.status(404).json({
        success: false,
        message: 'Company code tidak ditemukan'
      });
    }
    
    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Get company code by code
router.get('/company-codes/code/:code', async (req, res) => {
  try {
    const { code } = req.params;
    
    const { data, error } = await supabase
      .from('company_codes')
      .select('*')
      .eq('company_code', code)
      .single();
    
    if (error) throw error;
    
    if (!data) {
      return res.status(404).json({
        success: false,
        message: 'Company code tidak ditemukan'
      });
    }
    
    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Use company code
router.post('/company-codes/use', async (req, res) => {
  try {
    const { company_code, firebase_uid } = req.body;
    
    if (!company_code || !firebase_uid) {
      return res.status(400).json({
        success: false,
        message: 'company_code dan firebase_uid diperlukan'
      });
    }
    
    // Call PostgreSQL function
    const { data, error } = await supabase.rpc('use_company_code', {
      p_company_code: company_code,
      p_firebase_uid: firebase_uid
    });
    
    if (error) throw error;
    
    const result = data[0];
    
    if (result.success) {
      res.status(200).json({
        success: true,
        message: result.message,
        data: {
          company_name: result.company_name,
          company_code: company_code,
          used_by: firebase_uid
        }
      });
    } else {
    console.log('resss', result);
      
      res.status(400).json({
        success: false,
        message: result.message
      });
    }
  } catch (error) {
    console.log('errrrr', error);
    
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Get company codes used by specific user
router.get('/company-codes/user/:firebaseUid', async (req, res) => {
  try {
    const { firebaseUid } = req.params;
    
    const { data, error } = await supabase
      .from('company_codes')
      .select('*')
      .eq('user_used', firebaseUid)
      .order('used_date', { ascending: false });
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Validate company code (check if exists and unused)
router.post('/company-codes/validate', async (req, res) => {
  try {
    const { company_code } = req.body;
    
    if (!company_code) {
      return res.status(400).json({
        success: false,
        message: 'company_code diperlukan'
      });
    }
    
    const { data, error } = await supabase
      .from('company_codes')
      .select('*')
      .eq('company_code', company_code)
      .single();
    
    if (error) throw error;
    
    if (!data) {
      return res.status(404).json({
        success: false,
        message: 'Company code tidak ditemukan'
      });
    }
    
    if (data.status === 'used') {
      return res.status(400).json({
        success: false,
        message: 'Company code sudah digunakan',
        data: {
          used_by: data.user_used,
          used_date: data.used_date
        }
      });
    }
    
    res.status(200).json({
      success: true,
      message: 'Company code valid dan tersedia',
      data: {
        company_code: data.company_code,
        nama_company: data.nama_company,
        status: data.status
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Get company codes statistics
router.get('/company-codes/stats/summary', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('company_codes_stats')
      .select('*')
      .single();
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Search company codes
router.get('/company-codes/search/:query', async (req, res) => {
  try {
    const { query } = req.params;
    const { limit = 20 } = req.query;
    
    const { data, error } = await supabase
      .from('company_codes')
      .select('*')
      .or(`nama_company.ilike.%${query}%,company_code.ilike.%${query}%`)
      .limit(parseInt(limit))
      .order('nama_company');
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      data,
      query: query
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ===================================
// ADMIN ROUTES
// ===================================

// Create new company code
router.post('/company-codes/admin/create', async (req, res) => {
  try {
    const { nama_company, company_code } = req.body;
    
    if (!nama_company) {
      return res.status(400).json({
        success: false,
        message: 'nama_company diperlukan'
      });
    }
    
    let finalCompanyCode = company_code;
    
    // Generate company code if not provided
    if (!finalCompanyCode) {
      const { data: generatedCode, error: generateError } = await supabase.rpc('generate_company_code', {
        p_nama_company: nama_company
      });
      
      if (generateError) throw generateError;
      finalCompanyCode = generatedCode;
    }
    
    const { data, error } = await supabase
      .from('company_codes')
      .insert([{
        company_code: finalCompanyCode,
        nama_company: nama_company,
        status: 'unused'
      }])
      .select();
    
    if (error) {
      if (error.code === '23505') { // Unique constraint violation
        return res.status(400).json({
          success: false,
          message: 'Company code sudah ada'
        });
      }
      throw error;
    }
    
    res.status(201).json({
      success: true,
      data: data[0],
      message: 'Company code berhasil dibuat'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Bulk create company codes
router.post('/company-codes/admin/bulk-create', async (req, res) => {
  try {
    const { companies } = req.body; // Array of company names
    
    if (!companies || !Array.isArray(companies) || companies.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Array companies diperlukan'
      });
    }
    
    const results = [];
    const errors = [];
    
    for (const company of companies) {
      try {
        // Generate company code
        const { data: generatedCode, error: generateError } = await supabase.rpc('generate_company_code', {
          p_nama_company: company
        });
        
        if (generateError) throw generateError;
        
        // Insert company code
        const { data, error } = await supabase
          .from('company_codes')
          .insert([{
            company_code: generatedCode,
            nama_company: company,
            status: 'unused'
          }])
          .select();
        
        if (error) throw error;
        
        results.push(data[0]);
      } catch (error) {
        errors.push({
          company: company,
          error: error.message
        });
      }
    }
    
    res.status(201).json({
      success: true,
      data: {
        created: results,
        errors: errors,
        summary: {
          total_requested: companies.length,
          successful: results.length,
          failed: errors.length
        }
      },
      message: `${results.length} company codes berhasil dibuat dari ${companies.length} permintaan`
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Update company code
router.put('/company-codes/admin/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    // Don't allow updating status through this endpoint
    delete updates.status;
    delete updates.user_used;
    delete updates.used_date;
    
    updates.updated_at = new Date();
    
    const { data, error } = await supabase
      .from('company_codes')
      .update(updates)
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    if (data.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Company code tidak ditemukan'
      });
    }
    
    res.status(200).json({
      success: true,
      data: data[0],
      message: 'Company code berhasil diupdate'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Delete company code
router.delete('/company-codes/admin/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabase
      .from('company_codes')
      .delete()
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    if (data.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Company code tidak ditemukan'
      });
    }
    
    res.status(200).json({
      success: true,
      message: 'Company code berhasil dihapus'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Reset company code (make it unused again)
router.post('/company-codes/admin/reset/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabase
      .from('company_codes')
      .update({
        status: 'unused',
        user_used: null,
        used_date: null,
        updated_at: new Date()
      })
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    if (data.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Company code tidak ditemukan'
      });
    }
    
    res.status(200).json({
      success: true,
      data: data[0],
      message: 'Company code berhasil direset'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Get usage analytics
router.get('/company-codes/admin/analytics', async (req, res) => {
  try {
    // Get basic stats
    const { data: stats, error: statsError } = await supabase
      .from('company_codes_stats')
      .select('*')
      .single();
    
    if (statsError) throw statsError;
    
    // Get usage by month
    const { data: usageByMonth, error: usageError } = await supabase
      .from('company_codes')
      .select('used_date')
      .not('used_date', 'is', null)
      .order('used_date', { ascending: false });
    
    if (usageError) throw usageError;
    
    // Process monthly usage
    const monthlyUsage = {};
    usageByMonth.forEach(item => {
      const month = new Date(item.used_date).toISOString().slice(0, 7); // YYYY-MM
      monthlyUsage[month] = (monthlyUsage[month] || 0) + 1;
    });
    
    // Get top companies
    const { data: topCompanies, error: companiesError } = await supabase
      .from('company_codes')
      .select('nama_company, status')
      .eq('status', 'used')
      .order('used_date', { ascending: false })
      .limit(10);
    
    if (companiesError) throw companiesError;
    
    res.status(200).json({
      success: true,
      data: {
        overview: stats,
        monthly_usage: monthlyUsage,
        top_used_companies: topCompanies,
        recent_activity: usageByMonth.slice(0, 20)
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});



// POST - Use purchased voucher from purchased_vouchers table (bukan view)
router.post('/shop/purchases/use', async (req, res) => {
  try {
    const { voucher_code, firebase_uid, order_id } = req.body;
    
    if (!voucher_code || !firebase_uid) {
      return res.status(400).json({
        success: false,
        message: 'voucher_code dan firebase_uid diperlukan'
      });
    }

    // Cek voucher exists dan milik user di tabel purchased_vouchers (bukan view)
    const { data: voucher, error: fetchError } = await supabase
      .from('voucher_purchases')
      .select('*')
      .eq('voucher_code', voucher_code)
      .eq('firebase_uid', firebase_uid) // Note: menggunakan user_id bukan firebase_uid di tabel purchased_vouchers
      .single();

    if (fetchError || !voucher) {
      return res.status(404).json({
        success: false,
        message: 'Voucher tidak ditemukan atau bukan milik Anda'
      });
    }

    // Cek status voucher
    if (voucher.status === 'used') {
      return res.status(400).json({
        success: false,
        message: 'Voucher sudah digunakan'
      });
    }

    if (voucher.status === 'expired' || new Date(voucher.expired_date) < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Voucher sudah kadaluarsa'
      });
    }

    // Update status voucher menjadi used di tabel purchased_vouchers
    const { data: updatedVoucher, error: updateError } = await supabase
      .from('voucher_purchases')
      .update({
        status: 'used', // Field status di tabel purchased_vouchers
        used_date: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', voucher.id)
      .select()
      .single();

    if (updateError) {
      console.error('Error updating voucher:', updateError);
      return res.status(500).json({
        success: false,
        message: 'Gagal menggunakan voucher'
      });
    }

    // Log activity untuk tracking (optional)
    try {
      await supabase
        .from('voucher_activity_log')
        .insert([{
          voucher_id: voucher.id,
          firebase_uid: firebase_uid,
          action: 'used',
          old_status: voucher.status,
          new_status: 'used',
          notes: `Purchased voucher used for order: ${order_id || 'N/A'}`
        }]);
    } catch (logError) {
      console.error('Warning - Could not log voucher activity:', logError.message);
    }

    res.status(200).json({
      success: true,
      message: 'Voucher berhasil digunakan',
      data: {
        voucher_code: voucher.voucher_code,
        title: voucher.title,
        nominal: voucher.nominal,
        used_date: new Date().toISOString(),
        order_id: order_id,
        discount_amount: voucher.nominal
      }
    });

  } catch (error) {
    console.error('Error using purchased voucher:', error);
    res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan server',
      error: error.message
    });
  }
});

// GET - Get voucher by code for validation (menggunakan tabel purchased_vouchers)
router.get('/shop/purchases/code/:voucherCode', async (req, res) => {
  try {
    const { voucherCode } = req.params;
    
    const { data: voucher, error } = await supabase
      .from('purchased_vouchers')
      .select('*')
      .eq('voucher_code', voucherCode)
      .single();
    
    if (error || !voucher) {
      return res.status(404).json({
        success: false,
        message: 'Voucher tidak ditemukan'
      });
    }
    
    res.status(200).json({
      success: true,
      data: voucher
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// POST - Use voucher from user_vouchers table (untuk membership vouchers)
router.post('/vouchers/use-membership', async (req, res) => {
  try {
    const { voucher_code, firebase_uid, order_id } = req.body;
    
    if (!voucher_code || !firebase_uid) {
      return res.status(400).json({
        success: false,
        message: 'voucher_code dan firebase_uid diperlukan'
      });
    }

    // Get voucher from user_vouchers table
    const { data: voucher, error: voucherError } = await supabase
      .from('user_vouchers')
      .select('*')
      .eq('voucher_code', voucher_code)
      .eq('firebase_uid', firebase_uid)
      .eq('status', 'unused')
      .single();
    
    if (voucherError || !voucher) {
      return res.status(404).json({
        success: false,
        message: 'Voucher tidak ditemukan, sudah digunakan, atau bukan milik Anda'
      });
    }
    
    // Check if expired
    const today = new Date().toISOString().split('T')[0];
    if (voucher.expired_date < today) {
      return res.status(400).json({
        success: false,
        message: 'Voucher sudah kadaluarsa'
      });
    }
    
    // Update voucher status
    const { data: updatedVoucher, error: updateError } = await supabase
      .from('user_vouchers')
      .update({
        status: 'used',
        used_date: new Date().toISOString(),
        used_for_order_id: order_id,
        updated_at: new Date()
      })
      .eq('id', voucher.id)
      .select()
      .single();
    
    if (updateError) {
      console.error('Error updating membership voucher:', updateError);
      return res.status(500).json({
        success: false,
        message: 'Gagal menggunakan voucher'
      });
    }
    
    // Log activity
    try {
      await supabase
        .from('voucher_activity_log')
        .insert([{
          voucher_id: voucher.id,
          firebase_uid,
          action: 'used',
          old_status: 'unused',
          new_status: 'used',
          notes: `Membership voucher used for order: ${order_id || 'N/A'}`
        }]);
    } catch (logError) {
      console.error('Warning - Could not log voucher activity:', logError.message);
    }
    
    res.status(200).json({
      success: true,
      data: updatedVoucher,
      discount_amount: voucher.nominal,
      message: 'Voucher berhasil digunakan'
    });
  } catch (error) {
    console.error('Error using membership voucher:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ===================================
// VOUCHER SHOPS ROUTES - FIXED
// ===================================

// Get all voucher shops
router.get('/voucher-shops', async (req, res) => {
  try {
    const { category, is_flash_sale } = req.query;
    
    let query = supabase
      .from('voucher_shops')
      .select('*')
      .eq('is_active', true);
    
    if (category && category !== 'Semua') {
      query = query.eq('category', category);
    }
    
    if (is_flash_sale === 'true') {
      query = query.eq('is_flash_sale', true);
    }
    
    const { data, error } = await query.order('created_at', { ascending: false });
    
    if (error) throw error;
    
    // Format data untuk respons
    const formattedData = data.map(item => {
      const isFlashSale = item.is_flash_sale && 
        item.flash_sale_start && item.flash_sale_end &&
        new Date() >= new Date(item.flash_sale_start) &&
        new Date() <= new Date(item.flash_sale_end);
      
      return {
        ...item,
        is_flash_sale_active: isFlashSale,
        current_price: isFlashSale ? item.flash_sale_price : item.point_price,
        formatted: {
          nominal: formatToRupiah(item.nominal),
          point_price: item.point_price,
          flash_sale_price: item.flash_sale_price ? item.flash_sale_price : null,
          min_transaction: formatToRupiah(item.min_transaction)
        }
      };
    });
    
    res.status(200).json({
      status: 'success',
      count: data.length,
      data: formattedData
    });
  } catch (error) {
    console.error('Error fetching voucher shops:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengambil data voucher shop',
      error: error.message
    });
  }
});

// Get voucher shop by ID
router.get('/voucher-shops/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabase
      .from('voucher_shops')
      .select('*')
      .eq('id', id)
      .single();
    
    if (error) throw error;
    
    if (!data) {
      return res.status(404).json({
        status: 'error',
        message: 'Voucher tidak ditemukan'
      });
    }
    
    res.status(200).json({
      status: 'success',
      data
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

// Create voucher shop
router.post('/voucher-shops', async (req, res) => {
  try {
    const {
      title,
      description,
      category,
      nominal,
      point_price,
      price,
      min_transaction = 0,
      stock_quantity = 0,
      is_flash_sale = false,
      flash_sale_price,
      flash_sale_start,
      flash_sale_end,
      terms_conditions,
      image_url,
      is_active = true,
      membership_type,
      buy_once
    } = req.body;

    // Validasi input
    if (!title || !description || !nominal) {
      return res.status(400).json({
        status: 'error',
        message: 'Title, description, nominal, dan point_price wajib diisi'
      });
    }

    const voucherData = {
      title,
      description,
      category: category || 'Bakerzin',
      nominal: parseFloat(nominal),
      point_price: parseFloat(point_price),
      min_transaction: parseFloat(min_transaction) || 0,
      stock_quantity: parseInt(stock_quantity) || 0,
      is_flash_sale: Boolean(is_flash_sale),
      flash_sale_price: is_flash_sale ? parseFloat(flash_sale_price) : null,
      flash_sale_start: is_flash_sale ? flash_sale_start : null,
      flash_sale_end: is_flash_sale ? flash_sale_end : null,
      terms_conditions,
      image_url,
      price,
      is_active: Boolean(is_active),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      membership_type,
      buy_once

    };
    
    const { data, error } = await supabase
      .from('voucher_shops')
      .insert([voucherData])
      .select();
    
    if (error) throw error;
    
    res.status(201).json({
      status: 'success',
      message: 'Voucher berhasil dibuat',
      data: data[0]
    });
  } catch (error) {
    console.error('Create voucher error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal membuat voucher',
      error: error.message
    });
  }
});

// Update voucher shop
router.put('/voucher-shops/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      title,
      description,
      category,
      nominal,
      point_price,
      min_transaction,
      stock_quantity,
      is_flash_sale,
      flash_sale_price,
      flash_sale_start,
      flash_sale_end,
      terms_conditions,
      image_url,
      is_active,
membership_type,
buy_once
    } = req.body;

    const updates = {
      title,
      description,
      category,
      nominal: nominal ? parseFloat(nominal) : undefined,
      point_price: point_price ? parseFloat(point_price) : undefined,
      min_transaction: min_transaction !== undefined ? parseFloat(min_transaction) : undefined,
      stock_quantity: stock_quantity !== undefined ? parseInt(stock_quantity) : undefined,
      is_flash_sale: is_flash_sale !== undefined ? Boolean(is_flash_sale) : undefined,
      flash_sale_price: is_flash_sale && flash_sale_price ? parseFloat(flash_sale_price) : null,
      flash_sale_start: is_flash_sale ? flash_sale_start : null,
      flash_sale_end: is_flash_sale ? flash_sale_end : null,
      terms_conditions,
      image_url,
      is_active: is_active !== undefined ? Boolean(is_active) : undefined,
      updated_at: new Date().toISOString(),
membership_type,
buy_once
    };

    // Remove undefined values
    Object.keys(updates).forEach(key => updates[key] === undefined && delete updates[key]);
    
    const { data, error } = await supabase
      .from('voucher_shops')
      .update(updates)
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    if (data.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Voucher tidak ditemukan'
      });
    }
    
    res.status(200).json({
      status: 'success',
      message: 'Voucher berhasil diupdate',
      data: data[0]
    });
  } catch (error) {
    console.error('Update voucher error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengupdate voucher',
      error: error.message
    });
  }
});

// Delete voucher shop
router.delete('/voucher-shops/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabase
      .from('voucher_shops')
      .delete()
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    if (data.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Voucher tidak ditemukan'
      });
    }
    
    res.status(200).json({
      status: 'success',
      message: 'Voucher berhasil dihapus'
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'Gagal menghapus voucher',
      error: error.message
    });
  }
});

// Toggle voucher status
router.patch('/voucher-shops/:id/toggle-status', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Get current status
    const { data: currentData, error: fetchError } = await supabase
      .from('voucher_shops')
      .select('is_active')
      .eq('id', id)
      .single();
    
    if (fetchError) throw fetchError;
    
    if (!currentData) {
      return res.status(404).json({
        status: 'error',
        message: 'Voucher tidak ditemukan'
      });
    }
    
    // Toggle status
    const { data, error } = await supabase
      .from('voucher_shops')
      .update({
        is_active: !currentData.is_active,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    res.status(200).json({
      status: 'success',
      message: `Voucher berhasil ${currentData.is_active ? 'dinonaktifkan' : 'diaktifkan'}`,
      data: data[0]
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengubah status voucher',
      error: error.message
    });
  }
});

// Get voucher shops statistics
router.get('/voucher-shops/stats/summary', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('voucher_shops')
      .select('is_active, is_flash_sale, stock_quantity');
    
    if (error) throw error;
    
    const stats = {
      total: data.length,
      active: data.filter(v => v.is_active).length,
      inactive: data.filter(v => !v.is_active).length,
      flash_sale: data.filter(v => v.is_flash_sale).length,
      low_stock: data.filter(v => v.stock_quantity > 0 && v.stock_quantity < 10).length,
      unlimited_stock: data.filter(v => v.stock_quantity === 0).length
    };
    
    res.status(200).json({
      status: 'success',
      data: stats
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});



// POST: Complete voucher purchase with Midtrans
router.post('/voucher-purchase/complete-midtrans', async (req, res) => {
  try {
    const { midtrans_order_id, transaction_status, quantity = 1 } = req.body;
    
    console.log('Received midtrans_order_id:', midtrans_order_id);
    console.log('Received transaction_status:', transaction_status);
    
    if (!midtrans_order_id || !transaction_status) {
      return res.status(400).json({
        status: 'error',
        message: 'midtrans_order_id dan transaction_status diperlukan'
      });
    }

    // Validasi status transaksi Midtrans
    if (!['settlement', 'capture'].includes(transaction_status)) {
      return res.status(400).json({
        status: 'error',
        message: 'Status transaksi tidak valid untuk completion'
      });
    }
    
    // Step 1: Cari voucher purchase berdasarkan Midtrans order ID (tanpa join dulu)
    console.log('Searching for purchase with order_id:', midtrans_order_id);
    
    const { data: purchase, error: purchaseError } = await supabase
      .from('voucher_purchase')
      .select('*')
      .eq('midtrans_order_id', midtrans_order_id)
      .single();
    
    console.log('Purchase search result:', purchase);
    console.log('Purchase search error:', purchaseError);
    
    if (purchaseError || !purchase) {
      // Log untuk debugging
      console.log('Purchase not found. Checking all purchases:');
      const { data: allPurchases } = await supabase
        .from('voucher_purchase')
        .select('midtrans_order_id, id')
        .limit(10);
      console.log('Sample purchases:', allPurchases);
      
      return res.status(404).json({
        status: 'error',
        message: 'Purchase tidak ditemukan berdasarkan Midtrans order ID',
        debug: {
          searched_order_id: midtrans_order_id,
          error: purchaseError?.message
        }
      });
    }
    
    // Step 2: Get voucher shop info separately
    const { data: voucherShop, error: shopError } = await supabase
      .from('voucher_shops')
      .select('*')
      .eq('id', purchase.voucher_shop_id)
      .single();
    
    if (shopError || !voucherShop) {
      console.log('Voucher shop not found:', shopError);
      return res.status(404).json({
        status: 'error',
        message: 'Voucher shop tidak ditemukan'
      });
    }
    
    // Step 3: Cek apakah sudah diproses sebelumnya
    if (purchase.payment_status === 'completed') {
      return res.status(200).json({
        status: 'success',
        message: 'Purchase sudah diproses sebelumnya',
        data: {
          already_processed: true,
          purchase_id: purchase.id
        }
      });
    }
    
    // Step 4: Cek apakah voucher sudah dibuat sebelumnya
    const { data: existingVoucher } = await supabase
      .from('purchased_vouchers')
      .select('id')
      .eq('midtrans_order_id', midtrans_order_id)
      .single();

    if (existingVoucher) {
      return res.status(200).json({
        status: 'success',
        message: 'Voucher sudah dibuat sebelumnya',
        data: {
          already_processed: true,
          voucher_id: existingVoucher.id
        }
      });
    }
    
    // Step 5: Generate voucher untuk user
    const createdVouchers = [];
    
    for (let i = 0; i < quantity; i++) {
      let voucherCode;
      let isUnique = false;
      
      // Generate unique voucher code
      while (!isUnique) {
        voucherCode = generateVoucherCode();
        const { data: existingCode } = await supabase
          .from('purchased_vouchers')
          .select('id')
          .eq('voucher_code', voucherCode)
          .single();
        
        if (!existingCode) {
          isUnique = true;
        }
      }
      
      // Insert voucher ke purchased_vouchers (bukan user_voucher)
      const { data: newVoucher, error: voucherInsertError } = await supabase
        .from('purchased_vouchers')
        .insert({
          user_id: purchase.user_id,
          voucher_shop_id: purchase.voucher_shop_id,
          voucher_code: voucherCode,
          nominal: voucherShop.nominal,
          title: voucherShop.title,
          description: voucherShop.description,
          category: voucherShop.category,
          expired_date: getExpiredDate(),
          purchase_amount: purchase.amount, // Gunakan field 'amount' dari purchase
          payment_method: purchase.payment_type,
          midtrans_order_id: midtrans_order_id,
          midtrans_transaction_id: purchase.midtrans_transaction_id,
          terms_conditions: voucherShop.terms_conditions,
          min_transaction: voucherShop.min_transaction || 0,
          status: 'unused',
          purchase_date: new Date().toISOString(),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .select()
        .single();
      
      if (voucherInsertError) {
        console.error('Error inserting voucher:', voucherInsertError);
        throw voucherInsertError;
      }
      
      createdVouchers.push(newVoucher);
    }
    
    // Step 6: Update purchase status menjadi completed
    const { error: updatePurchaseError } = await supabase
      .from('voucher_purchase')
      .update({
        payment_status: 'completed',
        transaction_status: transaction_status,
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', purchase.id);
    
    if (updatePurchaseError) {
      console.error('Error updating purchase:', updatePurchaseError);
      throw updatePurchaseError;
    }
    
    // Step 7: Update stock voucher jika terbatas
    if (voucherShop.stock_quantity > 0) {
      const { error: stockError } = await supabase
        .from('voucher_shops')
        .update({
          stock_quantity: voucherShop.stock_quantity - quantity,
          updated_at: new Date().toISOString()
        })
        .eq('id', purchase.voucher_shop_id);
      
      if (stockError) {
        console.error('Error updating stock:', stockError);
        // Continue execution, stock update failure shouldn't block voucher creation
      }
    }

    // Step 8: Optional - Update payment transaction jika ada
    try {
      await supabase
        .from('payment_transactions')
        .update({
          status: 'Completed',
          transaction_status: transaction_status,
          updated_at: new Date().toISOString()
        })
        .eq('order_id', midtrans_order_id);
    } catch (paymentUpdateError) {
      console.error('Warning - Could not update payment transaction:', paymentUpdateError.message);
    }
    
    res.status(200).json({
      status: 'success',
      message: `${quantity} voucher berhasil dibuat dari pembayaran Midtrans`,
      data: {
        vouchers: createdVouchers,
        purchase_info: {
          purchase_id: purchase.id,
          total_amount: purchase.amount, // Gunakan field 'amount' bukan 'purchase_amount'
          voucher_title: voucherShop.title || 'Voucher',
          midtrans_order_id: midtrans_order_id,
          transaction_status: transaction_status
        },
        formatted: {
          total_amount: formatToRupiah(purchase.amount)
        }
      }
    });
    
  } catch (error) {
    console.error('Error completing voucher purchase with Midtrans:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal menyelesaikan pembelian voucher dengan Midtrans',
      error: error.message
    });
  }
});



// GET - Ambil purchased vouchers berdasarkan user_id
router.get('/purchased-vouchers/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;
    const { status } = req.query; // optional filter by status
    
    if (!user_id) {
      return res.status(400).json({
        status: 'error',
        message: 'user_id diperlukan'
      });
    }

    let query = supabase
      .from('purchased_vouchers')
      .select('*')
      .eq('user_id', user_id)
      .order('purchase_date', { ascending: false });

    if (status) {
      query = query.eq('status', status);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching purchased vouchers:', error);
      return res.status(500).json({
        status: 'error',
        message: 'Gagal mengambil data voucher',
        error: error.message
      });
    }

    // Update expired vouchers
    const now = new Date();
    const expiredVouchers = data.filter(voucher => 
      new Date(voucher.expired_date) < now && voucher.status === 'unused'
    );

    if (expiredVouchers.length > 0) {
      for (const voucher of expiredVouchers) {
        await supabase
          .from('purchased_vouchers')
          .update({ status: 'expired' })
          .eq('id', voucher.id);
        voucher.status = 'expired';
      }
    }

    res.status(200).json({
      status: 'success',
      message: 'Data voucher berhasil diambil',
      data: data,
      count: data.length
    });

  } catch (error) {
    console.error('Error in get purchased vouchers:', error);
    res.status(500).json({
      status: 'error',
      message: 'Terjadi kesalahan server',
      error: error.message
    });
  }
});

// POST - Use purchased voucher
router.post('/purchased-vouchers/use', async (req, res) => {
  try {
    const { voucher_code, user_id, order_id } = req.body;
    
    console.log('====================================');
    console.log('kiriman', req.body);
    console.log('====================================');
    if (!voucher_code || !user_id) {
      return res.status(400).json({
        status: 'error',
        message: 'voucher_code dan user_id diperlukan'
      });
    }

    // Cek voucher exists dan milik user
    const { data: voucher, error: fetchError } = await supabase
      .from('purchased_vouchers')
      .select('*')
      .eq('voucher_code', voucher_code)
      .eq('user_id', user_id)
      .single();

    if (fetchError || !voucher) {
      return res.status(404).json({
        status: 'error',
        message: 'Voucher tidak ditemukan atau bukan milik Anda'
      });
    }

    // Cek status voucher
    if (voucher.status === 'used') {
      return res.status(400).json({
        status: 'error',
        message: 'Voucher sudah digunakan'
      });
    }

    if (voucher.status === 'expired' || new Date(voucher.expired_date) < new Date()) {
      return res.status(400).json({
        status: 'error',
        message: 'Voucher sudah kadaluarsa'
      });
    }

    // Update status voucher menjadi used
    const { error: updateError } = await supabase
      .from('purchased_vouchers')
      .update({
        status: 'used',
        used_date: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', voucher.id);

    if (updateError) {
      console.error('Error updating voucher:', updateError);
      return res.status(500).json({
        status: 'error',
        message: 'Gagal menggunakan voucher'
      });
    }

    res.status(200).json({
      status: 'success',
      message: 'Voucher berhasil digunakan',
      data: {
        voucher_code: voucher.voucher_code,
        nominal: voucher.nominal,
        used_date: new Date().toISOString(),
        order_id: order_id
      }
    });

  } catch (error) {
    console.error('Error using purchased voucher:', error);
    res.status(500).json({
      status: 'error',
      message: 'Terjadi kesalahan server',
      error: error.message
    });
  }
});

// Update complete-midtrans endpoint untuk menggunakan tabel purchased_vouchers
router.post('/voucher-purchase/complete-midtrans', async (req, res) => {
  try {
    const { midtrans_order_id, transaction_status, quantity = 1 } = req.body;
    
    if (!midtrans_order_id || !transaction_status) {
      return res.status(400).json({
        status: 'error',
        message: 'midtrans_order_id dan transaction_status diperlukan'
      });
    }

    // Validasi status transaksi Midtrans
    if (!['settlement', 'capture'].includes(transaction_status)) {
      return res.status(400).json({
        status: 'error',
        message: 'Status transaksi tidak valid untuk completion'
      });
    }
    
    // Cari voucher purchase berdasarkan Midtrans order ID
    const { data: purchase, error: purchaseError } = await supabase
      .from('voucher_purchase')
      .select(`
        *,
        voucher_shops:voucher_shop_id (*)
      `)
      .eq('midtrans_order_id', midtrans_order_id)
      .single();
    
    if (purchaseError || !purchase) {
      return res.status(404).json({
        status: 'error',
        message: 'Purchase tidak ditemukan berdasarkan Midtrans order ID'
      });
    }
    
    // Cek apakah sudah diproses sebelumnya
    const { data: existingVoucher } = await supabase
      .from('purchased_vouchers')
      .select('id')
      .eq('midtrans_order_id', midtrans_order_id)
      .single();

    if (existingVoucher) {
      return res.status(200).json({
        status: 'success',
        message: 'Purchase sudah diproses sebelumnya',
        data: {
          already_processed: true,
          voucher_id: existingVoucher.id
        }
      });
    }
    
    // Generate voucher untuk user
    const createdVouchers = [];
    
    for (let i = 0; i < quantity; i++) {
      let voucherCode;
      let isUnique = false;
      
      // Generate unique voucher code
      while (!isUnique) {
        voucherCode = generateVoucherCode();
        const { data: existingCode } = await supabase
          .from('purchased_vouchers')
          .select('id')
          .eq('voucher_code', voucherCode)
          .single();
        
        if (!existingCode) {
          isUnique = true;
        }
      }
      
      // Insert voucher ke purchased_vouchers
      const { data: newVoucher, error: voucherInsertError } = await supabase
        .from('purchased_vouchers')
        .insert({
          user_id: purchase.user_id,
          voucher_shop_id: purchase.voucher_shop_id,
          voucher_code: voucherCode,
          nominal: purchase.voucher_shops.nominal,
          title: purchase.voucher_shops.title,
          description: purchase.voucher_shops.description,
          category: purchase.voucher_shops.category,
          expired_date: getExpiredDate(),
          purchase_amount: purchase.amount,
          payment_method: purchase.payment_type,
          midtrans_order_id: midtrans_order_id,
          midtrans_transaction_id: purchase.midtrans_transaction_id,
          terms_conditions: purchase.voucher_shops.terms_conditions,
          min_transaction: purchase.voucher_shops.min_transaction || 0,
          status: 'unused',
          purchase_date: new Date().toISOString()
        })
        .select()
        .single();
      
      if (voucherInsertError) {
        console.error('Error inserting voucher:', voucherInsertError);
        throw voucherInsertError;
      }
      
      createdVouchers.push(newVoucher);
    }
    
    // Update voucher_purchase status menjadi completed
    const { error: updatePurchaseError } = await supabase
      .from('voucher_purchase')
      .update({
        payment_status: 'completed',
        transaction_status: transaction_status,
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', purchase.id);
    
    if (updatePurchaseError) {
      console.error('Error updating purchase:', updatePurchaseError);
      throw updatePurchaseError;
    }
    
    // Update stock voucher jika terbatas
    if (purchase.voucher_shops && purchase.voucher_shops.stock_quantity > 0) {
      const { error: stockError } = await supabase
        .from('voucher_shops')
        .update({
          stock_quantity: purchase.voucher_shops.stock_quantity - quantity,
          updated_at: new Date().toISOString()
        })
        .eq('id', purchase.voucher_shop_id);
      
      if (stockError) {
        console.error('Error updating stock:', stockError);
        // Continue execution, stock update failure shouldn't block voucher creation
      }
    }
    
    res.status(200).json({
      status: 'success',
      message: `${quantity} voucher berhasil dibuat dari pembayaran Midtrans`,
      data: {
        vouchers: createdVouchers,
        purchase_info: {
          purchase_id: purchase.id,
          total_amount: purchase.amount,
          voucher_title: purchase.voucher_shops?.title || 'Voucher',
          midtrans_order_id: midtrans_order_id,
          transaction_status: transaction_status
        },
        formatted: {
          total_amount: formatToRupiah(purchase.amount)
        }
      }
    });
    
  } catch (error) {
    console.error('Error completing voucher purchase with Midtrans:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal menyelesaikan pembelian voucher dengan Midtrans',
      error: error.message
    });
  }
});

// GET - Get voucher purchases by user_id (untuk history pembelian)
router.get('/api/voucher-purchase/user/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;
    const { status, limit = 50, offset = 0 } = req.query;
    
    if (!user_id) {
      return res.status(400).json({
        status: 'error',
        message: 'user_id diperlukan'
      });
    }

    let query = supabase
      .from('voucher_purchase')
      .select(`
        *,
        voucher_shops:voucher_shop_id (*)
      `)
      .eq('user_id', user_id)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (status) {
      query = query.eq('payment_status', status);
    }

    const { data: purchases, error } = await query;

    if (error) {
      console.error('Error fetching user voucher purchases:', error);
      return res.status(500).json({
        status: 'error',
        message: 'Gagal mengambil data pembelian voucher',
        error: error.message
      });
    }

    // Transform data untuk kompatibilitas dengan frontend
    const transformedData = purchases.map(purchase => ({
      id: purchase.id,
      user_id: purchase.user_id,
      voucher_shop_id: purchase.voucher_shop_id,
      midtrans_order_id: purchase.midtrans_order_id,
      amount: purchase.amount,
      payment_status: purchase.payment_status,
      transaction_status: purchase.transaction_status,
      payment_type: purchase.payment_type,
      created_at: purchase.created_at,
      updated_at: purchase.updated_at,
      completed_at: purchase.completed_at,
      // Data dari voucher_shops
      title: purchase.voucher_shops?.title || 'Voucher',
      description: purchase.voucher_shops?.description || '',
      category: purchase.voucher_shops?.category || '',
      nominal: purchase.voucher_shops?.nominal || 0,
      terms_conditions: purchase.voucher_shops?.terms_conditions || '',
      min_transaction: purchase.voucher_shops?.min_transaction || 0,
      // Status untuk display
      status: purchase.payment_status === 'completed' ? 'purchased' : 'pending',
      type: 'purchase' // Identifier untuk membedakan dari purchased_vouchers
    }));

    res.status(200).json({
      status: 'success',
      message: 'Data pembelian voucher berhasil diambil',
      data: transformedData,
      count: transformedData.length
    });

  } catch (error) {
    console.error('Error in get user voucher purchases:', error);
    res.status(500).json({
      status: 'error',
      message: 'Terjadi kesalahan server',
      error: error.message
    });
  }
});

// GET - Get combined vouchers (purchased_vouchers + voucher_purchase) by user_id
router.get('/api/vouchers/combined/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;
    const { status } = req.query;
    
    if (!user_id) {
      return res.status(400).json({
        status: 'error',
        message: 'user_id diperlukan'
      });
    }

    // Get purchased vouchers (voucher yang sudah jadi setelah payment success)
    let purchasedQuery = supabase
      .from('purchased_vouchers')
      .select('*')
      .eq('user_id', user_id);

    if (status) {
      purchasedQuery = purchasedQuery.eq('status', status);
    }

    const { data: purchasedVouchers, error: purchasedError } = await purchasedQuery;

    if (purchasedError) {
      console.error('Error fetching purchased vouchers:', purchasedError);
      return res.status(500).json({
        status: 'error',
        message: 'Gagal mengambil data purchased vouchers',
        error: purchasedError.message
      });
    }

    // Get voucher purchases (history pembelian)
    const { data: voucherPurchases, error: purchaseError } = await supabase
      .from('voucher_purchase')
      .select(`
        *,
        voucher_shops:voucher_shop_id (*)
      `)
      .eq('user_id', user_id)
      .order('created_at', { ascending: false });

    if (purchaseError) {
      console.error('Error fetching voucher purchases:', purchaseError);
      // Don't fail if voucher_purchase fails, just return purchased vouchers
    }

    // Combine and transform data
    const combinedData = [];

    // Add purchased vouchers (voucher yang sudah bisa digunakan)
    if (purchasedVouchers) {
      purchasedVouchers.forEach(voucher => {
        // Update expired vouchers
        const now = new Date();
        const expired = new Date(voucher.expired_date);
        let voucherStatus = voucher.status;
        
        if (expired < now && voucher.status === 'unused') {
          voucherStatus = 'expired';
          // Update in database
          supabase
            .from('purchased_vouchers')
            .update({ 
              status: 'expired',
              updated_at: new Date().toISOString()
            })
            .eq('id', voucher.id)
            .then(() => {})
            .catch(err => console.error('Error updating expired voucher:', err));
        }

        combinedData.push({
          ...voucher,
          status: voucherStatus,
          type: 'voucher', // Ready-to-use voucher
          source: 'purchased_vouchers'
        });
      });
    }

    // Add voucher purchases (history pembelian untuk tracking)
    if (voucherPurchases) {
      voucherPurchases.forEach(purchase => {
        // Skip jika sudah ada voucher yang generated dari purchase ini
        const hasGeneratedVoucher = purchasedVouchers?.some(v => 
          v.midtrans_order_id === purchase.midtrans_order_id
        );

        if (!hasGeneratedVoucher) {
          combinedData.push({
            id: purchase.id,
            user_id: purchase.user_id,
            title: purchase.voucher_shops?.title || 'Voucher',
            description: purchase.voucher_shops?.description || '',
            category: purchase.voucher_shops?.category || '',
            nominal: purchase.voucher_shops?.nominal || 0,
            amount: purchase.amount,
            payment_status: purchase.payment_status,
            transaction_status: purchase.transaction_status,
            payment_type: purchase.payment_type,
            midtrans_order_id: purchase.midtrans_order_id,
            created_at: purchase.created_at,
            updated_at: purchase.updated_at,
            completed_at: purchase.completed_at,
            status: purchase.payment_status, // pending, completed, failed, cancelled
            type: 'purchase', // Purchase record
            source: 'voucher_purchase'
          });
        }
      });
    }

    // Sort by created_at (newest first)
    combinedData.sort((a, b) => {
      const dateA = new Date(a.created_at || a.purchase_date || 0);
      const dateB = new Date(b.created_at || b.purchase_date || 0);
      return dateB - dateA;
    });

    res.status(200).json({
      status: 'success',
      message: 'Data voucher gabungan berhasil diambil',
      data: combinedData,
      count: combinedData.length,
      breakdown: {
        purchased_vouchers: purchasedVouchers?.length || 0,
        voucher_purchases: voucherPurchases?.length || 0
      }
    });

  } catch (error) {
    console.error('Error in get combined vouchers:', error);
    res.status(500).json({
      status: 'error',
      message: 'Terjadi kesalahan server',
      error: error.message
    });
  }
});



// ============== VOUCHER PURCHASE MIDTRANS ENDPOINTS ==============

// POST - Create voucher purchase record with Midtrans
router.post('/voucher-purchase-midtrans', async (req, res) => {
  try {
    const { 
      user_id, 
      voucher_shop_id, 
      quantity = 1,
      midtrans_order_id,
      midtrans_transaction_id,
      amount,
      status,
      payment_type
    } = req.body;
    
    // Validasi input
    if (!user_id || !voucher_shop_id || !midtrans_order_id || !amount || !payment_type) {
      return res.status(400).json({
        status: 'error',
        message: 'user_id, voucher_shop_id, midtrans_order_id, amount, dan payment_type diperlukan'
      });
    }

    // Cek apakah voucher shop exists
    const { data: voucherShop, error: shopError } = await supabase
      .from('voucher_shops')
      .select('*')
      .eq('id', voucher_shop_id)
      .single();

    if (shopError || !voucherShop) {
      return res.status(404).json({
        status: 'error',
        message: 'Voucher shop tidak ditemukan'
      });
    }

    // Cek stock jika ada batasan
    if (voucherShop.stock_quantity > 0 && voucherShop.stock_quantity < quantity) {
      return res.status(400).json({
        status: 'error',
        message: 'Stock voucher tidak mencukupi'
      });
    }

    // Cek apakah order ID sudah ada (prevent duplicate)
    const { data: existingPurchase } = await supabase
      .from('voucher_purchase')
      .select('id')
      .eq('midtrans_order_id', midtrans_order_id)
      .single();

    if (existingPurchase) {
      return res.status(400).json({
        status: 'error',
        message: 'Order ID sudah ada, kemungkinan duplikasi transaksi'
      });
    }

    // Insert voucher purchase record
    const { data: newPurchase, error: insertError } = await supabase
      .from('voucher_purchase')
      .insert({
        user_id: user_id,
        voucher_shop_id: voucher_shop_id,
        quantity: quantity,
        midtrans_order_id: midtrans_order_id,
        midtrans_transaction_id: midtrans_transaction_id || null,
        amount: amount,
        payment_status: 'pending',
        transaction_status: status || 'pending',
        payment_type: payment_type,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .select()
      .single();

    if (insertError) {
      console.error('Error inserting voucher purchase:', insertError);
      return res.status(500).json({
        status: 'error',
        message: 'Gagal menyimpan data pembelian voucher',
        error: insertError.message
      });
    }

    // Optional: Create payment transaction record
    let paymentTransactionId = null;
    try {
      const { data: paymentTransaction } = await supabase
        .from('payment_transactions')
        .insert({
          user_id: user_id,
          order_id: midtrans_order_id,
          amount: amount,
          payment_method: payment_type,
          status: 'Pending',
          transaction_status: status || 'pending',
          external_transaction_id: midtrans_transaction_id,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .select()
        .single();

      if (paymentTransaction) {
        paymentTransactionId = paymentTransaction.id;
      }
    } catch (paymentError) {
      console.error('Warning - Could not create payment transaction:', paymentError.message);
    }

    res.status(201).json({
      status: 'success',
      message: 'Data pembelian voucher berhasil disimpan',
      data: {
        purchase_id: newPurchase.id,
        midtrans_order_id: midtrans_order_id,
        amount: amount,
        quantity: quantity,
        payment_type: payment_type,
        status: status || 'pending',
        payment_transaction_id: paymentTransactionId,
        voucher_shop: {
          id: voucherShop.id,
          title: voucherShop.title,
          nominal: voucherShop.nominal,
          category: voucherShop.category
        }
      }
    });

  } catch (error) {
    console.error('Error in voucher-purchase-midtrans:', error);
    res.status(500).json({
      status: 'error',
      message: 'Terjadi kesalahan server',
      error: error.message
    });
  }
});

// GET - Get voucher purchase by order ID
router.get('/voucher-purchase-midtrans/:order_id', async (req, res) => {
  try {
    const { order_id } = req.params;
    
    if (!order_id) {
      return res.status(400).json({
        status: 'error',
        message: 'order_id diperlukan'
      });
    }

    const { data: purchase, error } = await supabase
      .from('voucher_purchase')
      .select(`
        *,
        voucher_shops:voucher_shop_id (*)
      `)
      .eq('midtrans_order_id', order_id)
      .single();

    if (error || !purchase) {
      return res.status(404).json({
        status: 'error',
        message: 'Data pembelian voucher tidak ditemukan'
      });
    }

    res.status(200).json({
      status: 'success',
      message: 'Data pembelian voucher ditemukan',
      data: purchase
    });

  } catch (error) {
    console.error('Error getting voucher purchase:', error);
    res.status(500).json({
      status: 'error',
      message: 'Terjadi kesalahan server',
      error: error.message
    });
  }
});

// ============== VOUCHER PURCHASE COMPLETION ==============

// POST - Complete voucher purchase after successful Midtrans payment
router.post('/voucher-purchase/complete-midtrans', async (req, res) => {
  try {
    const { midtrans_order_id, transaction_status, quantity = 1 } = req.body;
    
    if (!midtrans_order_id || !transaction_status) {
      return res.status(400).json({
        status: 'error',
        message: 'midtrans_order_id dan transaction_status diperlukan'
      });
    }

    // Validasi status transaksi Midtrans
    if (!['settlement', 'capture'].includes(transaction_status)) {
      return res.status(400).json({
        status: 'error',
        message: 'Status transaksi tidak valid untuk completion'
      });
    }
    
    // Cari voucher purchase berdasarkan Midtrans order ID
    const { data: purchase, error: purchaseError } = await supabase
      .from('voucher_purchase')
      .select(`
        *,
        voucher_shops:voucher_shop_id (*)
      `)
      .eq('midtrans_order_id', midtrans_order_id)
      .single();
    
    if (purchaseError || !purchase) {
      return res.status(404).json({
        status: 'error',
        message: 'Purchase tidak ditemukan berdasarkan Midtrans order ID'
      });
    }
    
    // Cek apakah sudah diproses sebelumnya
    const { data: existingVoucher } = await supabase
      .from('purchased_vouchers')
      .select('id')
      .eq('midtrans_order_id', midtrans_order_id)
      .single();

    if (existingVoucher) {
      return res.status(200).json({
        status: 'success',
        message: 'Purchase sudah diproses sebelumnya',
        data: {
          already_processed: true,
          voucher_id: existingVoucher.id
        }
      });
    }
    
    // Generate voucher untuk user
    const createdVouchers = [];
    
    for (let i = 0; i < quantity; i++) {
      let voucherCode;
      let isUnique = false;
      
      // Generate unique voucher code
      while (!isUnique) {
        voucherCode = generateVoucherCode();
        const { data: existingCode } = await supabase
          .from('purchased_vouchers')
          .select('id')
          .eq('voucher_code', voucherCode)
          .single();
        
        if (!existingCode) {
          isUnique = true;
        }
      }
      
      // Insert voucher ke purchased_vouchers
      const { data: newVoucher, error: voucherInsertError } = await supabase
        .from('purchased_vouchers')
        .insert({
          user_id: purchase.user_id,
          voucher_shop_id: purchase.voucher_shop_id,
          voucher_code: voucherCode,
          nominal: purchase.voucher_shops.nominal,
          title: purchase.voucher_shops.title,
          description: purchase.voucher_shops.description,
          category: purchase.voucher_shops.category,
          expired_date: getExpiredDate(),
          purchase_amount: purchase.amount,
          payment_method: purchase.payment_type,
          midtrans_order_id: midtrans_order_id,
          midtrans_transaction_id: purchase.midtrans_transaction_id,
          terms_conditions: purchase.voucher_shops.terms_conditions,
          min_transaction: purchase.voucher_shops.min_transaction || 0,
          status: 'unused',
          purchase_date: new Date().toISOString(),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .select()
        .single();
      
      if (voucherInsertError) {
        console.error('Error inserting voucher:', voucherInsertError);
        throw voucherInsertError;
      }
      
      createdVouchers.push(newVoucher);
    }
    
    // Update voucher_purchase status menjadi completed
    const { error: updatePurchaseError } = await supabase
      .from('voucher_purchase')
      .update({
        payment_status: 'completed',
        transaction_status: transaction_status,
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', purchase.id);
    
    if (updatePurchaseError) {
      console.error('Error updating purchase:', updatePurchaseError);
      throw updatePurchaseError;
    }
    
    // Update stock voucher jika terbatas
    if (purchase.voucher_shops && purchase.voucher_shops.stock_quantity > 0) {
      const { error: stockError } = await supabase
        .from('voucher_shops')
        .update({
          stock_quantity: purchase.voucher_shops.stock_quantity - quantity,
          updated_at: new Date().toISOString()
        })
        .eq('id', purchase.voucher_shop_id);
      
      if (stockError) {
        console.error('Error updating stock:', stockError);
      }
    }
    
    res.status(200).json({
      status: 'success',
      message: `${quantity} voucher berhasil dibuat dari pembayaran Midtrans`,
      data: {
        vouchers: createdVouchers,
        purchase_info: {
          purchase_id: purchase.id,
          total_amount: purchase.amount,
          voucher_title: purchase.voucher_shops?.title || 'Voucher',
          midtrans_order_id: midtrans_order_id,
          transaction_status: transaction_status
        },
        formatted: {
          total_amount: formatToRupiah(purchase.amount)
        }
      }
    });
    
  } catch (error) {
    console.error('Error completing voucher purchase with Midtrans:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal menyelesaikan pembelian voucher dengan Midtrans',
      error: error.message
    });
  }
});

// ============== PURCHASED VOUCHERS MANAGEMENT ==============

// GET - Get purchased vouchers by user_id
router.get('/purchased-vouchers/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;
    const { status } = req.query;
    
    if (!user_id) {
      return res.status(400).json({
        status: 'error',
        message: 'user_id diperlukan'
      });
    }

    let query = supabase
      .from('purchased_vouchers')
      .select('*')
      .eq('user_id', user_id)
      .order('purchase_date', { ascending: false });

    if (status) {
      query = query.eq('status', status);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching purchased vouchers:', error);
      return res.status(500).json({
        status: 'error',
        message: 'Gagal mengambil data voucher',
        error: error.message
      });
    }

    // Update expired vouchers
    const now = new Date();
    const expiredVouchers = data.filter(voucher => 
      new Date(voucher.expired_date) < now && voucher.status === 'unused'
    );

    if (expiredVouchers.length > 0) {
      for (const voucher of expiredVouchers) {
        await supabase
          .from('purchased_vouchers')
          .update({ 
            status: 'expired',
            updated_at: new Date().toISOString()
          })
          .eq('id', voucher.id);
        voucher.status = 'expired';
      }
    }

    res.status(200).json({
      status: 'success',
      message: 'Data voucher berhasil diambil',
      data: data,
      count: data.length
    });

  } catch (error) {
    console.error('Error in get purchased vouchers:', error);
    res.status(500).json({
      status: 'error',
      message: 'Terjadi kesalahan server',
      error: error.message
    });
  }
});

router.get('/purchased-vouchers', async (req, res) => {
  try {

    const { status } = req.query;
    
   
    let query = supabase
      .from('purchased_vouchers')
      .select('*')

  
    const { data, error } = await query;

    if (error) {
      console.error('Error fetching purchased vouchers:', error);
      return res.status(500).json({
        status: 'error',
        message: 'Gagal mengambil data voucher',
        error: error.message
      });
    }

    // Update expired vouchers
    const now = new Date();
    const expiredVouchers = data.filter(voucher => 
      new Date(voucher.expired_date) < now && voucher.status === 'unused'
    );

    if (expiredVouchers.length > 0) {
      for (const voucher of expiredVouchers) {
        await supabase
          .from('purchased_vouchers')
          .update({ 
            status: 'expired',
            updated_at: new Date().toISOString()
          })
          .eq('id', voucher.id);
        voucher.status = 'expired';
      }
    }

    res.status(200).json({
      status: 'success',
      message: 'Data voucher berhasil diambil',
      data: data,
      count: data.length
    });

  } catch (error) {
    console.error('Error in get purchased vouchers:', error);
    res.status(500).json({
      status: 'error',
      message: 'Terjadi kesalahan server',
      error: error.message
    });
  }
});

// POST - Use purchased voucher
router.post('/purchased-vouchers/use', async (req, res) => {
  try {
    const { voucher_code, user_id, order_id } = req.body;
    
    if (!voucher_code || !user_id) {
      return res.status(400).json({
        status: 'error',
        message: 'voucher_code dan user_id diperlukan'
      });
    }

    // Cek voucher exists dan milik user
    const { data: voucher, error: fetchError } = await supabase
      .from('purchased_vouchers')
      .select('*')
      .eq('voucher_code', voucher_code)
      .eq('user_id', user_id)
      .single();

    if (fetchError || !voucher) {
      return res.status(404).json({
        status: 'error',
        message: 'Voucher tidak ditemukan atau bukan milik Anda'
      });
    }

    // Cek status voucher
    if (voucher.status === 'used') {
      return res.status(400).json({
        status: 'error',
        message: 'Voucher sudah digunakan'
      });
    }

    if (voucher.status === 'expired' || new Date(voucher.expired_date) < new Date()) {
      return res.status(400).json({
        status: 'error',
        message: 'Voucher sudah kadaluarsa'
      });
    }

    // Update status voucher menjadi used
    const { error: updateError } = await supabase
      .from('purchased_vouchers')
      .update({
        status: 'used',
        used_date: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', voucher.id);

    if (updateError) {
      console.error('Error updating voucher:', updateError);
      return res.status(500).json({
        status: 'error',
        message: 'Gagal menggunakan voucher'
      });
    }

    res.status(200).json({
      status: 'success',
      message: 'Voucher berhasil digunakan',
      data: {
        voucher_code: voucher.voucher_code,
        nominal: voucher.nominal,
        used_date: new Date().toISOString(),
        order_id: order_id
      }
    });

  } catch (error) {
    console.error('Error using purchased voucher:', error);
    res.status(500).json({
      status: 'error',
      message: 'Terjadi kesalahan server',
      error: error.message
    });
  }
});

// GET - Get voucher shops
router.get('/voucher-shops', async (req, res) => {
  try {
    const { category, active_only = true } = req.query;
    
    let query = supabase
      .from('voucher_shops')
      .select('*')
      .order('created_at', { ascending: false });

    if (category && category !== 'Semua') {
      query = query.eq('category', category);
    }

    if (active_only === 'true') {
      query = query.eq('is_active', true);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching voucher shops:', error);
      return res.status(500).json({
        status: 'error',
        message: 'Gagal mengambil data voucher shop',
        error: error.message
      });
    }

    res.status(200).json({
      status: 'success',
      message: 'Data voucher shop berhasil diambil',
      data: data,
      count: data.length
    });

  } catch (error) {
    console.error('Error in get voucher shops:', error);
    res.status(500).json({
      status: 'error',
      message: 'Terjadi kesalahan server',
      error: error.message
    });
  }
});

module.exports = router;
// Helper function untuk generate voucher code (jika belum ada)

// Helper function untuk expired date (jika belum ada)
const getExpiredDate = () => {
  const expiredDate = new Date();
  expiredDate.setDate(expiredDate.getDate() + 90); // 90 hari dari sekarang
  return expiredDate.toISOString();
};

// Helper function untuk format Rupiah (jika belum ada)
const formatToRupiah = (amount) => {
  const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0
  }).format(numAmount);
};

// Helper function untuk send notification (optional)
const sendVoucherNotification = async (userId, vouchers, voucherShop) => {
  try {
    const voucherCodes = vouchers.map(v => v.voucher_code).join(', ');
    
    // Send OneSignal notification jika tersedia
    await axios.post(`${process.env.BASE_URL || 'http://localhost:8080'}/send-onesignal-notification`, {
      title: 'Voucher Berhasil Dibeli!',
      message: `${vouchers.length} voucher ${voucherShop?.title || 'digital'} berhasil dibeli dan siap digunakan. Kode: ${voucherCodes}`,
      included_segments: [`user_${userId}`],
      additional_data: {
        type: 'voucher_purchase_success',
        voucher_codes: vouchers.map(v => v.voucher_code),
        voucher_count: vouchers.length
      }
    });
    
    console.log(`Voucher notification sent to user ${userId}`);
  } catch (error) {
    console.error('Error sending voucher notification:', error);
    // Don't throw error, let the main process continue
  }
};

// GET: Check Midtrans transaction status and process if needed
router.get('/voucher-purchase/check-midtrans/:order_id', async (req, res) => {
  try {
    const { order_id } = req.params;
    const MIDTRANS_SERVER_KEY = 'Mid-server-QvzOpNOLQzsX6uo8yxWt22pl';
    
    // Check status dengan Midtrans
    const midtransResponse = await axios.get(`https://api.midtrans.com/v2/${order_id}/status`, {
      headers: {
        Accept: 'routerlication/json',
        'Content-Type': 'routerlication/json',
        Authorization: `Basic ${Buffer.from(`${MIDTRANS_SERVER_KEY}:`).toString('base64')}`,
      },
    });
    
    const transactionStatus = midtransResponse.data.transaction_status;
    
    // Jika status settlement atau capture, complete purchase
    if (['settlement', 'capture'].includes(transactionStatus)) {
      try {
        const completeResponse = await axios.post(`${process.env.BASE_URL || 'http://localhost:8080'}/voucher-purchase/complete-midtrans`, {
          midtrans_order_id: order_id,
          transaction_status: transactionStatus
        });
        
        return res.status(200).json({
          status: 'success',
          transaction_status: transactionStatus,
          voucher_data: completeResponse.data,
          message: 'Pembayaran berhasil dan voucher sudah dibuat'
        });
      } catch (completeError) {
        console.error('Error completing purchase:', completeError);
        return res.status(500).json({
          status: 'error',
          transaction_status: transactionStatus,
          message: 'Pembayaran berhasil tapi gagal membuat voucher',
          error: completeError.response?.data || completeError.message
        });
      }
    }
    
    // Return status untuk kasus lain
    res.status(200).json({
      status: 'info',
      transaction_status: transactionStatus,
      message: getStatusMessage(transactionStatus)
    });
    
  } catch (error) {
    console.error('Error checking Midtrans status:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengecek status pembayaran Midtrans',
      error: error.response?.data || error.message
    });
  }
});

// Helper function untuk status message
const getStatusMessage = (status) => {
  const statusMessages = {
    'pending': 'Pembayaran pending, menunggu pembayaran',
    'settlement': 'Pembayaran berhasil',
    'capture': 'Pembayaran berhasil',
    'cancel': 'Pembayaran dibatalkan',
    'expire': 'Pembayaran kadaluarsa',
    'failure': 'Pembayaran gagal'
  };
  
  return statusMessages[status] || `Status: ${status}`;
};
module.exports = router;


module.exports = router;