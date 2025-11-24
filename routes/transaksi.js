// Create new patient
const express = require('express');
const router = express.Router();
const supabase = require('../supabaseClient'); // Import Supabase Client

// GET all transactions
router.get('/transaksi', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('transaksi_loffee')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    res.status(200).json(data);
  } catch (error) {
    console.error('Error fetching transactions:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

// GET transaction by ID
router.get('/transaksi/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabase
      .from('transaksi_loffee')
      .select('*')
      .eq('id', id)
      .single();
    
    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ error: 'Transaction not found' });
      }
      throw error;
    }
    
    res.status(200).json(data);
  } catch (error) {
    console.error('Error fetching transaction:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});
  
// POST new transaction
router.post('/transaksi', async (req, res) => {
  try {
    const { produk_items, metodeserving, metodebayar, nomeja, id_pembayaran } = req.body;
    
    // Validasi produk items dan ambil data lengkap produk
    const productPromises = produk_items.map(async (item) => {
      const { id_produk, qty } = item;
      
      // Ambil informasi produk dari database
      const { data: product, error } = await supabase
        .from('produk')
        .select('*')
        .eq('id', id_produk)
        .single();
      
      if (error) {
        throw new Error(`Product with ID ${id_produk} not found`);
      }
      
      // Cek stok
      if (product.jmlstok < qty) {
        throw new Error(`Not enough stock for product ${product.namaproduk}`);
      }
      
      // Update stok
      const { error: updateError } = await supabase
        .from('produk')
        .update({ jmlstok: product.jmlstok - qty })
        .eq('id', id_produk);
      
      if (updateError) throw updateError;
      
      // Return produk dengan format yang sesuai
      return {
        id_produk,
        nama_produk: product.namaproduk,
        qty,
        hargaproduk: product.hargaproduk
      };
    });
    
    // Tunggu semua promise selesai
    const produkData = await Promise.all(productPromises);
    
    // Hitung total qty dan harga
    let total_qty_produk = 0;
    let totalharga = 0;
    
    produkData.forEach(item => {
      total_qty_produk += item.qty;
      totalharga += item.qty * item.hargaproduk;
    });
    
    // Simpan transaksi
    const { data: transaksi, error } = await supabase
      .from('transaksi_loffee')
      .insert([{
        produk: produkData,
        total_qty_produk,
        totalharga,
        metodeserving,
        metodebayar,
        nomeja,
        id_pembayaran
      }])
      .select();
    
    if (error) throw error;
    
    res.status(201).json(transaksi[0]);
  } catch (error) {
    console.error('Error creating transaction:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

// PUT (update) transaction
router.put('/transaksi/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { 
            statusbayar, 
            status_serving, 
            metodebayar, 
            nomeja, 
            id_pembayaran, 
            waktu_penyajian 
        } = req.body;
        
        const updates = {};
        
        if (statusbayar !== undefined) updates.statusbayar = statusbayar;
        if (status_serving !== undefined) updates.status_serving = status_serving;
        if (metodebayar !== undefined) updates.metodebayar = metodebayar;
        if (nomeja !== undefined) updates.nomeja = nomeja;
        if (id_pembayaran !== undefined) updates.id_pembayaran = id_pembayaran;
        if (waktu_penyajian !== undefined) updates.waktu_penyajian = waktu_penyajian;
        
        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ error: 'No updates provided' });
        }
        
        const { data, error } = await supabase
            .from('transaksi_loffee')
            .update(updates)
            .eq('id', id)
            .select();
        
        if (error) throw error;
        
        if (data.length === 0) {
            return res.status(404).json({ error: 'Transaction not found' });
        }
        
        res.status(200).json(data[0]);
    } catch (error) {
        console.error('Error updating transaction:', error);
        res.status(500).json({ error: error.message || 'Internal server error' });
    }
});

// DELETE transaction
router.delete('/transaksi/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Optional: mengembalikan stok produk jika transaksi dihapus
    const { data: transaction, error: selectError } = await supabase
      .from('transaksi_loffee')
      .select('produk')
      .eq('id', id)
      .single();
    
    if (selectError) {
      if (selectError.code === 'PGRST116') {
        return res.status(404).json({ error: 'Transaction not found' });
      }
      throw selectError;
    }
    
    // Kembalikan stok produk
    if (transaction && transaction.produk) {
      for (const item of transaction.produk) {
        await supabase
          .from('produk')
          .update({ jmlstok: supabase.rpc('increment', { x: item.qty }) })
          .eq('id', item.id_produk);
      }
    }
    
    // Hapus transaksi
    const { data, error } = await supabase
      .from('transaksi_loffee')
      .delete()
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    res.status(200).json({ message: 'Transaction deleted successfully', data: data[0] });
  } catch (error) {
    console.error('Error deleting transaction:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

module.exports = router;