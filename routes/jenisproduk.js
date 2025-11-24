// jenisProductRouter.js
const express = require('express');
const router = express.Router();
const supabase = require('../supabaseClient'); // Import Supabase Client

// GET all jenis produk
router.get('/jenisproduk', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('jenisproduk')
      .select('*');
    
    if (error) throw error;
    
    res.status(200).json(data);
  } catch (error) {
    console.error('Error fetching jenis produk:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});





    
// GET jenis produk by ID
router.get('/jenisproduk/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabase
      .from('jenisproduk')
      .select('*')
      .eq('id', id)
      .single();
    
    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ error: 'Jenis produk not found' });
      }
      throw error;
    }
    
    res.status(200).json(data);
  } catch (error) {
    console.error('Error fetching jenis produk:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

// POST new jenis produk
router.post('/jenisproduk', async (req, res) => {
  try {
    const { namajenis } = req.body;
    
    const { data, error } = await supabase
      .from('jenisproduk')
      .insert([{ namajenis }])
      .select();
    
    if (error) throw error;
    
    res.status(201).json(data[0]);
  } catch (error) {
    console.error('Error creating jenis produk:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

// PUT (update) jenis produk
router.put('/jenisproduk/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { namajenis } = req.body;
    
    const { data, error } = await supabase
      .from('jenisproduk')
      .update({ namajenis })
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    if (data.length === 0) {
      return res.status(404).json({ error: 'Jenis produk not found' });
    }
    
    res.status(200).json(data[0]);
  } catch (error) {
    console.error('Error updating jenis produk:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

// DELETE jenis produk
router.delete('/jenisproduk/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabase
      .from('jenisproduk')
      .delete()
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    if (data.length === 0) {
      return res.status(404).json({ error: 'Jenis produk not found' });
    }
    
    res.status(200).json({ message: 'Jenis produk deleted successfully', data: data[0] });
  } catch (error) {
    console.error('Error deleting jenis produk:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

module.exports = router;