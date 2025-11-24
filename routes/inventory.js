
const express = require('express');
const router = express.Router();
const supabase = require('../supabaseClient');

// ==========================================
// BAHAN BAKU ROUTES
// ==========================================

/**
 * GET /bahan-baku
 * Mendapatkan semua bahan baku dengan filter
 */
router.get('/bahan-baku', async (req, res) => {
  try {
    const { kategori, low_stock, search, page = 1, limit = 50 } = req.query;
    
    let query = supabase
      .from('bahan_baku')
      .select('*', { count: 'exact' })
      .eq('is_active', true)
      .order('nama_bahan');
    
    // Apply filters
    if (kategori) {
      query = query.eq('kategori', kategori);
    }
    
    if (search) {
      query = query.ilike('nama_bahan', `%${search}%`);
    }
    
    // Pagination
    const offset = (page - 1) * limit;
    query = query.range(offset, offset + limit - 1);
    
    const { data, error, count } = await query;
    if (error) throw error;
    
    let result = data;
    
    // Filter low stock jika diminta
    if (low_stock === 'true') {
      result = data.filter(item => item.stok_tersedia <= item.stok_minimum);
    }
    
    res.status(200).json({
      success: true,
      data: result,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching bahan baku:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /bahan-baku/:id
 * Mendapatkan detail bahan baku
 */
router.get('/bahan-baku/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabase
      .from('bahan_baku')
      .select('*')
      .eq('id', id)
      .eq('is_active', true)
      .single();
    
    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ success: false, error: 'Bahan baku tidak ditemukan' });
      }
      throw error;
    }
    
    res.status(200).json({
      success: true,
      data: data
    });
  } catch (error) {
    console.error('Error fetching bahan baku:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /bahan-baku
 * Menambah bahan baku baru
 */
router.post('/bahan-baku', async (req, res) => {
  try {
    const { 
      nama_bahan, satuan, stok_tersedia, stok_minimum, 
      harga_per_satuan, supplier, kategori, keterangan, tanggal_expired 
    } = req.body;
    
    // Validasi input
    if (!nama_bahan || !satuan || !kategori) {
      return res.status(400).json({
        success: false,
        error: 'Nama bahan, satuan, dan kategori wajib diisi'
      });
    }
    
    const { data, error } = await supabase
      .from('bahan_baku')
      .insert([{
        nama_bahan: nama_bahan.trim(),
        satuan: satuan.trim(),
        stok_tersedia: stok_tersedia || 0,
        stok_minimum: stok_minimum || 0,
        harga_per_satuan: harga_per_satuan || 0,
        supplier: supplier?.trim(),
        kategori: kategori.trim(),
        keterangan: keterangan?.trim(),
        tanggal_expired
      }])
      .select();
    
    if (error) throw error;
    
    res.status(201).json({
      success: true,
      message: 'Bahan baku berhasil ditambahkan',
      data: data[0]
    });
  } catch (error) {
    console.error('Error creating bahan baku:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * PUT /bahan-baku/:id
 * Update bahan baku
 */
router.put('/bahan-baku/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = { ...req.body };
    
    // Remove fields that shouldn't be updated directly
    delete updateData.id;
    delete updateData.created_at;
    
    updateData.updated_at = new Date().toISOString();
    
    const { data, error } = await supabase
      .from('bahan_baku')
      .update(updateData)
      .eq('id', id)
      .eq('is_active', true)
      .select();
    
    if (error) throw error;
    
    if (data.length === 0) {
      return res.status(404).json({ success: false, error: 'Bahan baku tidak ditemukan' });
    }
    
    res.status(200).json({
      success: true,
      message: 'Bahan baku berhasil diupdate',
      data: data[0]
    });
  } catch (error) {
    console.error('Error updating bahan baku:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * DELETE /bahan-baku/:id
 * Soft delete bahan baku
 */
router.delete('/bahan-baku/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabase
      .from('bahan_baku')
      .update({ 
        is_active: false, 
        updated_at: new Date().toISOString() 
      })
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    if (data.length === 0) {
      return res.status(404).json({ success: false, error: 'Bahan baku tidak ditemukan' });
    }
    
    res.status(200).json({
      success: true,
      message: 'Bahan baku berhasil dihapus'
    });
  } catch (error) {
    console.error('Error deleting bahan baku:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==========================================
// RESEP PRODUK ROUTES
// ==========================================

/**
 * GET /produk/:id/resep
 * Mendapatkan resep produk
 */
router.get('/produk/:id/resep', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabase
      .from('resep_produk')
      .select(`
        *,
        bahan_baku:id_bahan_baku (
          id,
          nama_bahan,
          satuan,
          stok_tersedia,
          stok_minimum,
          kategori,
          harga_per_satuan
        )
      `)
      .eq('id_produk', id);
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      data: data
    });
  } catch (error) {
    console.error('Error fetching resep:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /produk/:id/resep
 * Menambah bahan ke resep produk
 */
router.post('/produk/:id/resep', async (req, res) => {
  try {
    const { id } = req.params;
    const { id_bahan_baku, jumlah_dibutuhkan, satuan, keterangan } = req.body;
    
    // Validasi input
    if (!id_bahan_baku || !jumlah_dibutuhkan || !satuan) {
      return res.status(400).json({
        success: false,
        error: 'ID bahan baku, jumlah, dan satuan wajib diisi'
      });
    }
    
    const { data, error } = await supabase
      .from('resep_produk')
      .insert([{
        id_produk: parseInt(id),
        id_bahan_baku: parseInt(id_bahan_baku),
        jumlah_dibutuhkan: parseFloat(jumlah_dibutuhkan),
        satuan: satuan.trim(),
        keterangan: keterangan?.trim()
      }])
      .select();
    
    if (error) {
      if (error.code === '23505') { // Unique constraint violation
        return res.status(409).json({
          success: false,
          error: 'Bahan ini sudah ada dalam resep produk'
        });
      }
      throw error;
    }
    
    res.status(201).json({
      success: true,
      message: 'Bahan berhasil ditambahkan ke resep',
      data: data[0]
    });
  } catch (error) {
    console.error('Error adding ingredient to recipe:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * PUT /resep/:id
 * Update resep produk
 */
router.put('/resep/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { jumlah_dibutuhkan, satuan, keterangan } = req.body;
    
    const updateData = {
      updated_at: new Date().toISOString()
    };
    
    if (jumlah_dibutuhkan !== undefined) updateData.jumlah_dibutuhkan = parseFloat(jumlah_dibutuhkan);
    if (satuan) updateData.satuan = satuan.trim();
    if (keterangan !== undefined) updateData.keterangan = keterangan?.trim();
    
    const { data, error } = await supabase
      .from('resep_produk')
      .update(updateData)
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    if (data.length === 0) {
      return res.status(404).json({ success: false, error: 'Resep tidak ditemukan' });
    }
    
    res.status(200).json({
      success: true,
      message: 'Resep berhasil diupdate',
      data: data[0]
    });
  } catch (error) {
    console.error('Error updating recipe:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * DELETE /resep/:id
 * Hapus bahan dari resep
 */
router.delete('/resep/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabase
      .from('resep_produk')
      .delete()
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    if (data.length === 0) {
      return res.status(404).json({ success: false, error: 'Resep tidak ditemukan' });
    }
    
    res.status(200).json({
      success: true,
      message: 'Bahan berhasil dihapus dari resep'
    });
  } catch (error) {
    console.error('Error removing ingredient from recipe:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==========================================
// STOCK MANAGEMENT ROUTES
// ==========================================

/**
 * POST /bahan-baku/:id/stok
 * Update stok bahan baku
 */
router.post('/bahan-baku/:id/stok', async (req, res) => {
  try {
    const { id } = req.params;
    const { jenis_transaksi, jumlah, keterangan, created_by } = req.body;
    
    // Validasi input
    if (!jenis_transaksi || jumlah === undefined) {
      return res.status(400).json({
        success: false,
        error: 'Jenis transaksi dan jumlah wajib diisi'
      });
    }
    
    if (!['masuk', 'keluar', 'adjustment'].includes(jenis_transaksi)) {
      return res.status(400).json({
        success: false,
        error: 'Jenis transaksi harus: masuk, keluar, atau adjustment'
      });
    }
    
    // Get current stock
    const { data: currentData, error: currentError } = await supabase
      .from('bahan_baku')
      .select('stok_tersedia, nama_bahan')
      .eq('id', id)
      .eq('is_active', true)
      .single();
    
    if (currentError) {
      if (currentError.code === 'PGRST116') {
        return res.status(404).json({ success: false, error: 'Bahan baku tidak ditemukan' });
      }
      throw currentError;
    }
    
    const stok_sebelum = currentData.stok_tersedia;
    let stok_sesudah;
    let jumlah_perubahan = parseFloat(jumlah);
    
    // Calculate new stock
    switch(jenis_transaksi) {
      case 'masuk':
        stok_sesudah = stok_sebelum + jumlah_perubahan;
        break;
      case 'keluar':
        stok_sesudah = stok_sebelum - jumlah_perubahan;
        break;
      case 'adjustment':
        stok_sesudah = jumlah_perubahan; // jumlah = stok baru
        jumlah_perubahan = stok_sesudah - stok_sebelum;
        break;
    }
    
    if (stok_sesudah < 0) {
      return res.status(400).json({
        success: false,
        error: 'Stok tidak mencukupi untuk transaksi keluar'
      });
    }
    
    // Update stock in transaction
    const { error: updateError } = await supabase
      .from('bahan_baku')
      .update({ 
        stok_tersedia: stok_sesudah,
        updated_at: new Date().toISOString()
      })
      .eq('id', id);
    
    if (updateError) throw updateError;
    const { error: historyError } = await supabase
      .from('riwayat_stok')
      .insert([{
     id_bahan_baku: parseInt(id),
        jenis_transaksi,
        jumlah: Math.abs(jumlah_perubahan),
        stok_sebelum,
        stok_sesudah,
        referensi_tipe: 'manual',
        keterangan: keterangan || `${jenis_transaksi} manual`,
        created_by: created_by || 'admin'
      }]);
    
    if (historyError) throw historyError;
    
    res.status(200).json({
      success: true,
      message: 'Stok berhasil diupdate',
      data: {
        nama_bahan: currentData.nama_bahan,
        stok_sebelum,
        stok_sesudah,
        perubahan: jumlah_perubahan
      }
    });
  } catch (error) {
    console.error('Error updating stock:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /bahan-baku/:id/riwayat
 * Mendapatkan riwayat stok bahan baku
 */
router.get('/bahan-baku/:id/riwayat', async (req, res) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 20, jenis_transaksi } = req.query;
    
    let query = supabase
      .from('riwayat_stok')
      .select('*', { count: 'exact' })
      .eq('id_bahan_baku', id)
      .order('created_at', { ascending: false });
    
    if (jenis_transaksi) {
      query = query.eq('jenis_transaksi', jenis_transaksi);
    }
    
    const offset = (page - 1) * limit;
    const { data, error, count } = await query.range(offset, offset + limit - 1);
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      data: data,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching stock history:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==========================================
// INVENTORY MONITORING ROUTES
// ==========================================

/**
 * GET /inventory/alerts
 * Mendapatkan alert stok menipis
 */
router.get('/inventory/alerts', async (req, res) => {
  try {
    const { data, error } = await supabase
      .rpc('get_low_stock_items');
    
    if (error) {
      // Fallback jika function tidak ada
      const { data: fallbackData, error: fallbackError } = await supabase
        .from('bahan_baku')
        .select('*')
        .eq('is_active', true)
        .order('stok_tersedia');
      
      if (fallbackError) throw fallbackError;
      
      const lowStockItems = fallbackData.filter(item => item.stok_tersedia <= item.stok_minimum);
      
      return res.status(200).json({
        success: true,
        data: lowStockItems,
        alert_count: lowStockItems.length
      });
    }
    
    res.status(200).json({
      success: true,
      data: data,
      alert_count: data.length
    });
  } catch (error) {
    console.error('Error fetching alerts:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /inventory/summary
 * Mendapatkan ringkasan inventory
 */
router.get('/inventory/summary', async (req, res) => {
  try {
    const { data: allItems, error } = await supabase
      .from('bahan_baku')
      .select('*')
      .eq('is_active', true);
    
    if (error) throw error;
    
    const summary = {
      total_items: allItems.length,
      low_stock_items: allItems.filter(item => item.stok_tersedia <= item.stok_minimum).length,
      out_of_stock_items: allItems.filter(item => item.stok_tersedia === 0).length,
      total_value: allItems.reduce((sum, item) => sum + (item.stok_tersedia * item.harga_per_satuan), 0),
      categories: {}
    };
    
    // Group by category
    allItems.forEach(item => {
      if (!summary.categories[item.kategori]) {
        summary.categories[item.kategori] = {
          count: 0,
          value: 0,
          low_stock: 0
        };
      }
      summary.categories[item.kategori].count++;
      summary.categories[item.kategori].value += (item.stok_tersedia * item.harga_per_satuan);
      if (item.stok_tersedia <= item.stok_minimum) {
        summary.categories[item.kategori].low_stock++;
      }
    });
    
    res.status(200).json({
      success: true,
      data: summary
    });
  } catch (error) {
    console.error('Error fetching inventory summary:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /produk/:id/check-stock
 * Cek ketersediaan stok untuk produksi
 */
router.post('/produk/:id/check-stock', async (req, res) => {
  try {
    const { id } = req.params;
    const { quantity = 1 } = req.body;
    
    if (quantity <= 0) {
      return res.status(400).json({
        success: false,
        error: 'Quantity harus lebih dari 0'
      });
    }
    
    // Get recipe dengan join ke bahan baku
    const { data: recipe, error: recipeError } = await supabase
      .from('resep_produk')
      .select(`
        *,
        bahan_baku:id_bahan_baku (
          id,
          nama_bahan,
          stok_tersedia,
          satuan,
          stok_minimum
        )
      `)
      .eq('id_produk', id);
    
    if (recipeError) throw recipeError;
    
    if (recipe.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Resep produk tidak ditemukan'
      });
    }
    
    // Get product info
    const { data: product, error: productError } = await supabase
      .from('produk')
      .select('namaproduk')
      .eq('id', id)
      .single();
    
    if (productError) throw productError;
    
    const stockCheck = recipe.map(item => {
      const needed = item.jumlah_dibutuhkan * quantity;
      const available = item.bahan_baku.stok_tersedia;
      const sufficient = available >= needed;
      
      return {
        id_bahan: item.bahan_baku.id,
        bahan: item.bahan_baku.nama_bahan,
        needed: needed,
        available: available,
        sufficient: sufficient,
        satuan: item.satuan,
        kekurangan: sufficient ? 0 : needed - available
      };
    });
    
    const canMake = stockCheck.every(item => item.sufficient);
    const maxQuantity = recipe.length > 0 ? 
      Math.min(...recipe.map(item => 
        Math.floor(item.bahan_baku.stok_tersedia / item.jumlah_dibutuhkan)
      )) : 0;
    
    const insufficientItems = stockCheck.filter(item => !item.sufficient);
    
    res.status(200).json({
      success: true,
      data: {
        product_name: product.namaproduk,
        can_make: canMake,
        requested_quantity: quantity,
        max_quantity: maxQuantity,
        stock_check: stockCheck,
        insufficient_items: insufficientItems
      }
    });
  } catch (error) {
    console.error('Error checking stock:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==========================================
// PURCHASE ORDER ROUTES
// ==========================================

/**
 * GET /pembelian-bahan
 * Mendapatkan semua purchase orders
 */
router.get('/pembelian-bahan', async (req, res) => {
  try {
    const { status, supplier, page = 1, limit = 20 } = req.query;
    
    let query = supabase
      .from('pembelian_bahan')
      .select(`
        *,
        detail_pembelian (
          id,
          id_bahan_baku,
          jumlah,
          harga_satuan,
          subtotal,
          tanggal_expired,
          bahan_baku:id_bahan_baku (
            nama_bahan,
            satuan
          )
        )
      `, { count: 'exact' })
      .order('created_at', { ascending: false });
    
    if (status) {
      query = query.eq('status', status);
    }
    
    if (supplier) {
      query = query.ilike('supplier', `%${supplier}%`);
    }
    
    const offset = (page - 1) * limit;
    const { data, error, count } = await query.range(offset, offset + limit - 1);
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      data: data,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching purchase orders:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /pembelian-bahan/:id
 * Mendapatkan detail purchase order
 */
router.get('/pembelian-bahan/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabase
      .from('pembelian_bahan')
      .select(`
        *,
        detail_pembelian (
          *,
          bahan_baku:id_bahan_baku (
            nama_bahan,
            satuan,
            kategori
          )
        )
      `)
      .eq('id', id)
      .single();
    
    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ success: false, error: 'Purchase order tidak ditemukan' });
      }
      throw error;
    }
    
    res.status(200).json({
      success: true,
      data: data
    });
  } catch (error) {
    console.error('Error fetching purchase order:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /pembelian-bahan
 * Membuat purchase order baru
 */
router.post('/pembelian-bahan', async (req, res) => {
  try {
    const { supplier, tanggal_pembelian, items, keterangan, created_by } = req.body;
    
    // Validasi input
    if (!supplier || !tanggal_pembelian || !items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Supplier, tanggal pembelian, dan items wajib diisi'
      });
    }
    
    // Validasi items
    for (const item of items) {
      if (!item.id_bahan_baku || !item.jumlah || !item.harga_satuan) {
        return res.status(400).json({
          success: false,
          error: 'Setiap item harus memiliki id_bahan_baku, jumlah, dan harga_satuan'
        });
      }
    }
    
    // Generate PO number
    const today = new Date().toISOString().split('T')[0].replace(/-/g, '');
    const randomSuffix = Math.random().toString(36).substr(2, 4).toUpperCase();
    const poNumber = `PO-${today}-${randomSuffix}`;
    
    // Calculate total
    const totalHarga = items.reduce((sum, item) => sum + (parseFloat(item.jumlah) * parseFloat(item.harga_satuan)), 0);
    
    // Create purchase order
    const { data: po, error: poError } = await supabase
      .from('pembelian_bahan')
      .insert([{
        nomor_po: poNumber,
        supplier: supplier.trim(),
        tanggal_pembelian,
        total_harga: totalHarga,
        keterangan: keterangan?.trim(),
        created_by: created_by || 'admin'
      }])
      .select();
    
    if (poError) throw poError;
    
    // Create detail items
    const detailItems = items.map(item => ({
      id_pembelian: po[0].id,
      id_bahan_baku: parseInt(item.id_bahan_baku),
      jumlah: parseFloat(item.jumlah),
      harga_satuan: parseFloat(item.harga_satuan),
      subtotal: parseFloat(item.jumlah) * parseFloat(item.harga_satuan),
      tanggal_expired: item.tanggal_expired || null
    }));
    
    const { data: details, error: detailError } = await supabase
      .from('detail_pembelian')
      .insert(detailItems)
      .select();
    
    if (detailError) throw detailError;
    
    res.status(201).json({
      success: true,
      message: 'Purchase order berhasil dibuat',
      data: {
        ...po[0],
        items: details
      }
    });
  } catch (error) {
    console.error('Error creating purchase order:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * PUT /pembelian-bahan/:id/receive
 * Menerima barang dan update stok
 */
router.put('/pembelian-bahan/:id/receive', async (req, res) => {
  try {
    const { id } = req.params;
    const { received_by, catatan_penerimaan } = req.body;
    
    // Get purchase order details
    const { data: po, error: poError } = await supabase
      .from('pembelian_bahan')
      .select(`
        *,
        detail_pembelian (*)
      `)
      .eq('id', id)
      .single();
    
    if (poError) {
      if (poError.code === 'PGRST116') {
        return res.status(404).json({ success: false, error: 'Purchase order tidak ditemukan' });
      }
      throw poError;
    }
    
    if (po.status !== 'pending') {
      return res.status(400).json({
        success: false,
        error: `Purchase order sudah ${po.status}. Tidak bisa diproses lagi.`
      });
    }
    
    // Update stock for each item
    const stockUpdates = [];
    for (const item of po.detail_pembelian) {
      // Get current stock
      const { data: currentStock, error: stockError } = await supabase
        .from('bahan_baku')
        .select('stok_tersedia, nama_bahan')
        .eq('id', item.id_bahan_baku)
        .single();
      
      if (stockError) throw stockError;
      
      const newStock = currentStock.stok_tersedia + item.jumlah;
      
      // Update stock
      const { error: updateError } = await supabase
        .from('bahan_baku')
        .update({ 
          stok_tersedia: newStock,
          updated_at: new Date().toISOString()
        })
        .eq('id', item.id_bahan_baku);
      
      if (updateError) throw updateError;
      
      // Record history
      await supabase
        .from('riwayat_stok')
        .insert([{
          id_bahan_baku: item.id_bahan_baku,
          jenis_transaksi: 'masuk',
          jumlah: item.jumlah,
          stok_sebelum: currentStock.stok_tersedia,
          stok_sesudah: newStock,
          referensi_id: po.id,
          referensi_tipe: 'pembelian',
          keterangan: `Pembelian dari ${po.supplier} - PO: ${po.nomor_po}`,
          created_by: received_by || 'admin'
        }]);
      
      stockUpdates.push({
        nama_bahan: currentStock.nama_bahan,
        stok_sebelum: currentStock.stok_tersedia,
        stok_sesudah: newStock,
        jumlah_diterima: item.jumlah
      });
    }
    
    // Update PO status
    await supabase
      .from('pembelian_bahan')
      .update({ 
        status: 'received',
        keterangan: catatan_penerimaan ? `${po.keterangan || ''}\n\nCatatan Penerimaan: ${catatan_penerimaan}` : po.keterangan,
        updated_at: new Date().toISOString()
      })
      .eq('id', id);
    
    res.status(200).json({
      success: true,
      message: 'Purchase order berhasil diterima dan stok telah diupdate',
      data: {
        po_number: po.nomor_po,
        supplier: po.supplier,
        total_items: po.detail_pembelian.length,
        stock_updates: stockUpdates
      }
    });
  } catch (error) {
    console.error('Error receiving purchase order:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * PUT /pembelian-bahan/:id/cancel
 * Membatalkan purchase order
 */
router.put('/pembelian-bahan/:id/cancel', async (req, res) => {
  try {
    const { id } = req.params;
    const { alasan_pembatalan, cancelled_by } = req.body;
    
    const { data, error } = await supabase
      .from('pembelian_bahan')
      .update({ 
        status: 'cancelled',
        keterangan: alasan_pembatalan ? `Dibatalkan: ${alasan_pembatalan}` : 'Dibatalkan',
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .eq('status', 'pending') // Only allow cancelling pending orders
      .select();
    
    if (error) throw error;
    
    if (data.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Purchase order tidak dapat dibatalkan (mungkin sudah diproses)'
      });
    }
    
    res.status(200).json({
      success: true,
      message: 'Purchase order berhasil dibatalkan'
    });
  } catch (error) {
    console.error('Error cancelling purchase order:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==========================================
// REPORTING ROUTES
// ==========================================

/**
 * GET /inventory/report
 * Mendapatkan laporan inventory
 */
router.get('/inventory/report', async (req, res) => {
  try {
    const { start_date, end_date, kategori, format = 'json' } = req.query;
    
    // Get current stock levels
    let stockQuery = supabase
      .from('bahan_baku')
      .select('*')
      .eq('is_active', true);
    
    if (kategori) {
      stockQuery = stockQuery.eq('kategori', kategori);
    }
    
    const { data: currentStock, error: stockError } = await stockQuery;
    if (stockError) throw stockError;
    
    // Get stock movements in date range
    let movementQuery = supabase
      .from('riwayat_stok')
      .select(`
        *,
        bahan_baku:id_bahan_baku (
          nama_bahan,
          kategori,
          satuan
        )
      `)
      .order('created_at', { ascending: false });
    
    if (start_date && end_date) {
      movementQuery = movementQuery
        .gte('created_at', start_date)
        .lte('created_at', end_date);
    }
    
    const { data: movements, error: movementError } = await movementQuery;
    if (movementError) throw movementError;
    
    // Calculate summary
    const summary = {
      report_generated_at: new Date().toISOString(),
      date_range: { start_date, end_date },
      total_items: currentStock.length,
      low_stock_count: currentStock.filter(item => item.stok_tersedia <= item.stok_minimum).length,
      out_of_stock_count: currentStock.filter(item => item.stok_tersedia === 0).length,
      total_value: currentStock.reduce((sum, item) => sum + (item.stok_tersedia * item.harga_per_satuan), 0),
      movements_count: movements.length,
      categories: {}
    };
    
    // Group by category
    currentStock.forEach(item => {
      if (!summary.categories[item.kategori]) {
        summary.categories[item.kategori] = {
          items: 0,
          value: 0,
          low_stock: 0,
          out_of_stock: 0
        };
      }
      summary.categories[item.kategori].items++;
      summary.categories[item.kategori].value += (item.stok_tersedia * item.harga_per_satuan);
      if (item.stok_tersedia <= item.stok_minimum) {
        summary.categories[item.kategori].low_stock++;
      }
      if (item.stok_tersedia === 0) {
        summary.categories[item.kategori].out_of_stock++;
      }
    });
    
    const reportData = {
      summary,
      current_stock: currentStock,
      recent_movements: movements.slice(0, 100) // Last 100 movements
    };
    
    res.status(200).json({
      success: true,
      data: reportData
    });
  } catch (error) {
    console.error('Error generating inventory report:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==========================================
// HELPER FUNCTIONS FOR TRANSACTION INTEGRATION
// ==========================================

/**
 * Function untuk mengurangi stok saat ada penjualan
 */
async function reduceStockOnSale(transactionData) {
  const results = [];
  
  try {
    for (const item of transactionData.produk) {
      const { id_produk, qty, nama_produk } = item;
      
      // Get recipe for this product
      const { data: recipe, error: recipeError } = await supabase
        .from('resep_produk')
        .select(`
          *,
          bahan_baku:id_bahan_baku (
            nama_bahan,
            stok_tersedia
          )
        `)
        .eq('id_produk', id_produk);
      
      if (recipeError) throw recipeError;
      
      // Skip if no recipe found
      if (recipe.length === 0) {
        results.push({
          product: nama_produk,
          status: 'skipped',
          reason: 'Resep tidak ditemukan'
        });
        continue;
      }
      
      // Check stock availability first
      const stockCheck = recipe.map(ingredient => {
        const needed = ingredient.jumlah_dibutuhkan * qty;
        const available = ingredient.bahan_baku.stok_tersedia;
        return {
          ...ingredient,
          needed,
          available,
          sufficient: available >= needed
        };
      });
      
      const insufficientItems = stockCheck.filter(item => !item.sufficient);
      if (insufficientItems.length > 0) {
        throw new Error(`Stok tidak mencukupi untuk ${nama_produk}: ${insufficientItems.map(item => item.bahan_baku.nama_bahan).join(', ')}`);
      }
      
      // Reduce stock for each ingredient
      const stockReductions = [];
      for (const ingredient of recipe) {
        const totalNeeded = ingredient.jumlah_dibutuhkan * qty;
        
        // Get current stock
        const { data: currentStock, error: stockError } = await supabase
          .from('bahan_baku')
          .select('stok_tersedia')
          .eq('id', ingredient.id_bahan_baku)
          .single();
        
        if (stockError) throw stockError;
        
        const newStock = currentStock.stok_tersedia - totalNeeded;
        
        // Update stock
        const { error: updateError } = await supabase
          .from('bahan_baku')
          .update({ 
            stok_tersedia: newStock,
            updated_at: new Date().toISOString()
          })
          .eq('id', ingredient.id_bahan_baku);
        
        if (updateError) throw updateError;
        
        // Record history
        await supabase
          .from('riwayat_stok')
          .insert([{
            id_bahan_baku: ingredient.id_bahan_baku,
            jenis_transaksi: 'keluar',
            jumlah: totalNeeded,
            stok_sebelum: currentStock.stok_tersedia,
            stok_sesudah: newStock,
            referensi_id: transactionData.id,
            referensi_tipe: 'penjualan',
            keterangan: `Penjualan produk ${nama_produk} qty ${qty}`,
            created_by: 'system'
          }]);
        
        stockReductions.push({
          bahan: ingredient.bahan_baku.nama_bahan,
          jumlah_dikurangi: totalNeeded,
          stok_sebelum: currentStock.stok_tersedia,
          stok_sesudah: newStock
        });
      }
      
      results.push({
        product: nama_produk,
        quantity: qty,
        status: 'success',
        stock_reductions: stockReductions
      });
    }
    
    return { success: true, results };
  } catch (error) {
    console.error('Error reducing stock:', error);
    throw error;
  }
}

/**
 * Function untuk mengembalikan stok saat transaksi dibatalkan
 */
async function restoreStockOnCancel(transactionData) {
  const results = [];
  
  try {
    for (const item of transactionData.produk) {
      const { id_produk, qty, nama_produk } = item;
      
      // Get recipe for this product
      const { data: recipe, error: recipeError } = await supabase
        .from('resep_produk')
        .select(`
          *,
          bahan_baku:id_bahan_baku (
            nama_bahan
          )
        `)
        .eq('id_produk', id_produk);
      
      if (recipeError) throw recipeError;
      
      // Skip if no recipe found
      if (recipe.length === 0) {
        results.push({
          product: nama_produk,
          status: 'skipped',
          reason: 'Resep tidak ditemukan'
        });
        continue;
      }
      
      // Restore stock for each ingredient
      const stockRestorations = [];
      for (const ingredient of recipe) {
        const totalToRestore = ingredient.jumlah_dibutuhkan * qty;
        
        // Get current stock
        const { data: currentStock, error: stockError } = await supabase
          .from('bahan_baku')
          .select('stok_tersedia')
          .eq('id', ingredient.id_bahan_baku)
          .single();
        
        if (stockError) throw stockError;
        
        const newStock = currentStock.stok_tersedia + totalToRestore;
        
        // Update stock
        const { error: updateError } = await supabase
          .from('bahan_baku')
          .update({ 
            stok_tersedia: newStock,
            updated_at: new Date().toISOString()
          })
          .eq('id', ingredient.id_bahan_baku);
        
        if (updateError) throw updateError;
        
        // Record history
        await supabase
          .from('riwayat_stok')
          .insert([{
            id_bahan_baku: ingredient.id_bahan_baku,
            jenis_transaksi: 'masuk',
            jumlah: totalToRestore,
            stok_sebelum: currentStock.stok_tersedia,
            stok_sesudah: newStock,
            referensi_id: transactionData.id,
            referensi_tipe: 'pembatalan',
            keterangan: `Pembatalan penjualan produk ${nama_produk} qty ${qty}`,
            created_by: 'system'
          }]);
        
        stockRestorations.push({
          bahan: ingredient.bahan_baku.nama_bahan,
          jumlah_dikembalikan: totalToRestore,
          stok_sebelum: currentStock.stok_tersedia,
          stok_sesudah: newStock
        });
      }

    }
  }  catch (error) {
    // ... penanganan error ...
  }
}


module.exports = router;
