const express = require('express');
const router = express.Router();
const supabase = require('../supabaseClient');

// ===== EXISTING ENDPOINTS (unchanged) =====

// GET all products
router.get('/produk', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('produk')
      .select('*');
    
    if (error) throw error;
    
    res.status(200).json(data);
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

// GET product by ID
router.get('/produk/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabase
      .from('produk')
      .select('*')
      .eq('id', id)
      .single();
    
    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ error: 'Product not found' });
      }
      throw error;
    }
    
    res.status(200).json(data);
  } catch (error) {
    console.error('Error fetching product:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

// POST new product
router.post('/produk', async (req, res) => {
  try {
    const { namaproduk, hargaproduk, jmlstok, fotoproduk, jenis_produk, desc_produk } = req.body;
    
    const { data, error } = await supabase
      .from('produk')
      .insert([{ 
        namaproduk, 
        hargaproduk, 
        jmlstok, 
        fotoproduk, 
        jenis_produk,
        desc_produk 
      }])
      .select();
    
    if (error) throw error;
    
    res.status(201).json(data[0]);
  } catch (error) {
    console.error('Error creating product:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

// PUT (update) product
router.put('/produk/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { namaproduk, hargaproduk, jmlstok, fotoproduk, jenis_produk, desc_produk } = req.body;
    
    const { data, error } = await supabase
      .from('produk')
      .update({ 
        namaproduk, 
        hargaproduk, 
        jmlstok, 
        fotoproduk, 
        jenis_produk,
        desc_produk 
      })
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    if (data.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }
    
    res.status(200).json(data[0]);
  } catch (error) {
    console.error('Error updating product:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

// DELETE product
router.delete('/produk/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabase
      .from('produk')
      .delete()
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    if (data.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }
    
    res.status(200).json({ message: 'Product deleted successfully', data: data[0] });
  } catch (error) {
    console.error('Error deleting product:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

// ===== NEW ENDPOINTS FOR INVENTORY INTEGRATION =====

/**
 * GET /produk/:id/dapat-diproduksi
 * Cek berapa banyak produk yang bisa diproduksi berdasarkan stok bahan baku
 */
router.get('/produk/:id/dapat-diproduksi', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Get product info
    const { data: product, error: productError } = await supabase
      .from('produk')
      .select('namaproduk')
      .eq('id', id)
      .single();
    
    if (productError) {
      if (productError.code === 'PGRST116') {
        return res.status(404).json({ error: 'Product not found' });
      }
      throw productError;
    }
    
    // Get recipe with ingredients
    const { data: recipe, error: recipeError } = await supabase
      .from('resep_produk')
      .select(`
        *,
        bahan_baku:id_bahan_baku (
          nama_bahan,
          stok_tersedia,
          satuan
        )
      `)
      .eq('id_produk', id);
    
    if (recipeError) throw recipeError;
    
    if (recipe.length === 0) {
      return res.status(200).json({
        success: true,
        data: {
          product_name: product.namaproduk,
          can_produce: 0,
          message: 'Resep produk belum dibuat',
          ingredients: []
        }
      });
    }
    
    // Calculate how many can be produced
    const productionLimits = recipe.map(ingredient => {
      const available = ingredient.bahan_baku.stok_tersedia;
      const needed = ingredient.jumlah_dibutuhkan;
      const maxFromThisIngredient = Math.floor(available / needed);
      
      return {
        bahan: ingredient.bahan_baku.nama_bahan,
        tersedia: available,
        dibutuhkan_per_unit: needed,
        satuan: ingredient.satuan,
        max_produksi: maxFromThisIngredient
      };
    });
    
    const maxProduction = Math.min(...productionLimits.map(item => item.max_produksi));
    
    res.status(200).json({
      success: true,
      data: {
        product_name: product.namaproduk,
        can_produce: maxProduction,
        ingredients: productionLimits,
        limiting_factor: productionLimits.find(item => item.max_produksi === maxProduction)?.bahan || null
      }
    });
  } catch (error) {
    console.error('Error checking production capacity:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

/**
 * POST /produk/:id/produksi
 * Proses produksi - kurangi stok bahan baku, tambah stok produk
 */
router.post('/produk/:id/produksi', async (req, res) => {
  try {
    const { id } = req.params;
    const { quantity, produced_by = 'admin' } = req.body;
    
    if (!quantity || quantity <= 0) {
      return res.status(400).json({
        success: false,
        error: 'Quantity harus lebih dari 0'
      });
    }
    
    // Get product info
    const { data: product, error: productError } = await supabase
      .from('produk')
      .select('namaproduk, jmlstok')
      .eq('id', id)
      .single();
    
    if (productError) {
      if (productError.code === 'PGRST116') {
        return res.status(404).json({ error: 'Product not found' });
      }
      throw productError;
    }
    
    // Get recipe
    const { data: recipe, error: recipeError } = await supabase
      .from('resep_produk')
      .select(`
        *,
        bahan_baku:id_bahan_baku (
          nama_bahan,
          stok_tersedia,
          satuan
        )
      `)
      .eq('id_produk', id);
    
    if (recipeError) throw recipeError;
    
    if (recipe.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Resep produk belum dibuat'
      });
    }
    
    // Check if enough ingredients available
    const stockCheck = recipe.map(ingredient => {
      const needed = ingredient.jumlah_dibutuhkan * quantity;
      const available = ingredient.bahan_baku.stok_tersedia;
      
      return {
        id_bahan: ingredient.id_bahan_baku,
        bahan: ingredient.bahan_baku.nama_bahan,
        needed,
        available,
        sufficient: available >= needed
      };
    });
    
    const insufficientItems = stockCheck.filter(item => !item.sufficient);
    if (insufficientItems.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Stok bahan baku tidak mencukupi',
        insufficient_items: insufficientItems
      });
    }
    
    // Process production - reduce ingredient stock
    const productionResults = [];
    for (const ingredient of recipe) {
      const usedAmount = ingredient.jumlah_dibutuhkan * quantity;
      const currentStock = ingredient.bahan_baku.stok_tersedia;
      const newStock = currentStock - usedAmount;
      
      // Update ingredient stock
      const { error: updateError } = await supabase
        .from('bahan_baku')
        .update({ 
          stok_tersedia: newStock,
          updated_at: new Date().toISOString()
        })
        .eq('id', ingredient.id_bahan_baku);
      
      if (updateError) throw updateError;
      
      // Record stock history
      await supabase
        .from('riwayat_stok')
        .insert([{
          id_bahan_baku: ingredient.id_bahan_baku,
          jenis_transaksi: 'keluar',
          jumlah: usedAmount,
          stok_sebelum: currentStock,
          stok_sesudah: newStock,
          referensi_id: parseInt(id),
          referensi_tipe: 'produksi',
          keterangan: `Produksi ${product.namaproduk} sebanyak ${quantity} unit`,
          created_by: produced_by
        }]);
      
      productionResults.push({
        bahan: ingredient.bahan_baku.nama_bahan,
        digunakan: usedAmount,
        stok_sebelum: currentStock,
        stok_sesudah: newStock
      });
    }
    
    // Update product stock
    const newProductStock = product.jmlstok + quantity;
    const { error: productUpdateError } = await supabase
      .from('produk')
      .update({ jmlstok: newProductStock })
      .eq('id', id);
    
    if (productUpdateError) throw productUpdateError;
    
    res.status(200).json({
      success: true,
      message: `Berhasil memproduksi ${quantity} unit ${product.namaproduk}`,
      data: {
        product_name: product.namaproduk,
        quantity_produced: quantity,
        old_product_stock: product.jmlstok,
        new_product_stock: newProductStock,
        ingredients_used: productionResults
      }
    });
    
  } catch (error) {
    console.error('Error processing production:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

/**
 * GET /produk/:id/resep
 * Mendapatkan resep produk (alias untuk endpoint yang sudah ada di inventory)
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
    console.error('Error fetching recipe:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /produk/low-stock
 * Mendapatkan produk dengan stok menipis
 */
router.get('/produk/low-stock', async (req, res) => {
  try {
    const { threshold = 10 } = req.query;
    
    const { data, error } = await supabase
      .from('produk')
      .select('*')
      .lte('jmlstok', parseInt(threshold))
      .order('jmlstok');
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      data: data,
      threshold: parseInt(threshold),
      count: data.length
    });
  } catch (error) {
    console.error('Error fetching low stock products:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

module.exports = router;