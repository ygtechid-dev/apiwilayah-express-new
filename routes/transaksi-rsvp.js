const express = require('express');
const supabase = require('../supabaseClient'); // Import Supabase Client
const router = express.Router();


// Get all RSVP transactions
router.get('/transactions', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('transaksi_rsvp')
      .select('*');
    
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

// Get a specific RSVP transaction by ID
router.get('/transactions/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { data, error } = await supabase
      .from('transaksi_rsvp')
      .select('*')
      .eq('trx_id', id)
      .single();
    
    if (error) throw error;
    
    if (!data) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found'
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

// Create a new RSVP transaction
router.post('/transactions', async (req, res) => {
  try {
    const {
      trx_id,
      id_user,
      tanggal_transaksi,
      jam_transaksi,
      tanggal_book,
      jam_book_awal,
      jam_book_akhir,
      place,
      floor,
      seat,
      person,
      uang_rsvp,
      pay_type,
      payment_id,
      status
    } = req.body;
    
    // Validate required fields
    if (!trx_id || !id_user || !tanggal_transaksi) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields'
      });
    }
    
    const { data, error } = await supabase
      .from('transaksi_rsvp')
      .insert([{
        trx_id,
        id_user,
        tanggal_transaksi,
        jam_transaksi,
        tanggal_book,
        jam_book_awal,
        jam_book_akhir,
        place,
        floor,
        seat,
        person,
        uang_rsvp,
        pay_type,
        payment_id,
        status,
        updatedAt: new Date()
      }])
      .select();
    
    if (error) throw error;
    
    res.status(201).json({
      success: true,
      data: data[0],
      message: 'Transaction created successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Update an RSVP transaction
router.put('/transactions/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    // Add updatedAt timestamp
    updates.updatedAt = new Date();
    
    const { data, error } = await supabase
      .from('transaksi_rsvp')
      .update(updates)
      .eq('trx_id', id)
      .select();
    
    if (error) throw error;
    
    if (data.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found'
      });
    }
    
    res.status(200).json({
      success: true,
      data: data[0],
      message: 'Transaction updated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Delete an RSVP transaction
router.delete('/transactions/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabase
      .from('transaksi_rsvp')
      .delete()
      .eq('trx_id', id)
      .select();
    
    if (error) throw error;
    
    if (data.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found'
      });
    }
    
    res.status(200).json({
      success: true,
      message: 'Transaction deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Get transactions by status
router.get('/transactions/status/:status', async (req, res) => {
  try {
    const { status } = req.params;
    
    const { data, error } = await supabase
      .from('transaksi_rsvp')
      .select('*')
      .eq('status', status);
    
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

// Get transactions by user ID
router.get('/transactions/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    
    const { data, error } = await supabase
      .from('transaksi_rsvp')
      .select('*')
      .eq('id_user', userId);
    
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

// Register routes


module.exports = router;
