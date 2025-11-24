const { createClient } = require('@supabase/supabase-js');
const express = require('express');
const router = express.Router();
// ===== BASIC CRUD ENDPOINTS =====


const supabaseUrlJaco = 'https://unjjjmnmzoiempvfsxlv.supabase.co'; // Ganti dengan URL Supabase Anda
const supabaseKeyJaco = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVuampqbW5tem9pZW1wdmZzeGx2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTU0NDc0NDMsImV4cCI6MjA3MTAyMzQ0M30.INzO-Clt0iMDRlYjfkbVVgrmNSjRBTlgDVSRjhIVv8w'

const supabaseJaco = createClient(supabaseUrlJaco, supabaseKeyJaco);


// GET all schedules
router.get('/schedule', async (req, res) => {
  try {
    const { data, error } = await supabaseJaco
      .from('schedule')
      .select('*')
      .order('tipe', { ascending: true })
      .order('day', { ascending: true })
      .order('id', { ascending: true });
    
    if (error) throw error;
    
    res.status(200).json(data);
  } catch (error) {
    console.error('Error fetching schedules:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

// GET schedule by ID
router.get('/schedule/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabaseJaco
      .from('schedule')
      .select('*')
      .eq('id', id)
      .single();
    
    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ error: 'Schedule not found' });
      }
      throw error;
    }
    
    res.status(200).json(data);
  } catch (error) {
    console.error('Error fetching schedule:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

// POST new schedule
router.post('/schedule', async (req, res) => {
  try {
    const { tipe, day, venue, event, location } = req.body;
    
    // Validation
    if (!tipe || !day || !venue || !event || !location) {
      return res.status(400).json({ 
        error: 'Missing required fields: tipe, day, venue, event, location' 
      });
    }
    
    // Validate tipe
    const validTipe = ['jacoweek', 'teaculture', 'tarungtiga'];
    if (!validTipe.includes(tipe)) {
      return res.status(400).json({ 
        error: 'Invalid tipe. Must be one of: jacoweek, teaculture, tarungtiga' 
      });
    }
    
    // Validate day
    if (![1, 2, 3].includes(parseInt(day))) {
      return res.status(400).json({ 
        error: 'Invalid day. Must be 1, 2, or 3' 
      });
    }
    
    const { data, error } = await supabaseJaco
      .from('schedule')
      .insert([{ 
        tipe, 
        day: parseInt(day), 
        venue, 
        event, 
        location 
      }])
      .select();
    
    if (error) throw error;
    
    res.status(201).json(data[0]);
  } catch (error) {
    console.error('Error creating schedule:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

// PUT (update) schedule
router.put('/schedule/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { tipe, day, venue, event, location } = req.body;
    
    // Validate tipe if provided
    if (tipe) {
      const validTipe = ['jacoweek', 'teaculture', 'tarungtiga'];
      if (!validTipe.includes(tipe)) {
        return res.status(400).json({ 
          error: 'Invalid tipe. Must be one of: jacoweek, teaculture, tarungtiga' 
        });
      }
    }
    
    // Validate day if provided
    if (day && ![1, 2, 3].includes(parseInt(day))) {
      return res.status(400).json({ 
        error: 'Invalid day. Must be 1, 2, or 3' 
      });
    }
    
    const updateData = {};
    if (tipe !== undefined) updateData.tipe = tipe;
    if (day !== undefined) updateData.day = parseInt(day);
    if (venue !== undefined) updateData.venue = venue;
    if (event !== undefined) updateData.event = event;
    if (location !== undefined) updateData.location = location;
    
    const { data, error } = await supabaseJaco
      .from('schedule')
      .update(updateData)
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    if (data.length === 0) {
      return res.status(404).json({ error: 'Schedule not found' });
    }
    
    res.status(200).json(data[0]);
  } catch (error) {
    console.error('Error updating schedule:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

// DELETE schedule
router.delete('/schedule/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabaseJaco
      .from('schedule')
      .delete()
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    if (data.length === 0) {
      return res.status(404).json({ error: 'Schedule not found' });
    }
    
    res.status(200).json({ 
      message: 'Schedule deleted successfully', 
      data: data[0] 
    });
  } catch (error) {
    console.error('Error deleting schedule:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

// ===== FILTERED ENDPOINTS =====

/**
 * GET /schedule/by-tipe/:tipe
 * Get schedules by type (jacoweek/teaculture/tarungtiga)
 */
router.get('/schedule/by-tipe/:tipe', async (req, res) => {
  try {
    const { tipe } = req.params;
    
    // Validate tipe
    const validTipe = ['jacoweek', 'teaculture', 'tarungtiga'];
    if (!validTipe.includes(tipe)) {
      return res.status(400).json({ 
        error: 'Invalid tipe. Must be one of: jacoweek, teaculture, tarungtiga' 
      });
    }
    
    const { data, error } = await supabaseJaco
      .from('schedule')
      .select('*')
      .eq('tipe', tipe)
      .order('day', { ascending: true })
      .order('id', { ascending: true });
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      tipe: tipe,
      data: data,
      count: data.length
    });
  } catch (error) {
    console.error('Error fetching schedules by tipe:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

/**
 * GET /schedule/by-day/:day
 * Get schedules by day (1/2/3)
 */
router.get('/schedule/by-day/:day', async (req, res) => {
  try {
    const { day } = req.params;
    
    // Validate day
    if (![1, 2, 3].includes(parseInt(day))) {
      return res.status(400).json({ 
        error: 'Invalid day. Must be 1, 2, or 3' 
      });
    }
    
    const { data, error } = await supabaseJaco
      .from('schedule')
      .select('*')
      .eq('day', parseInt(day))
      .order('tipe', { ascending: true })
      .order('id', { ascending: true });
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      day: parseInt(day),
      data: data,
      count: data.length
    });
  } catch (error) {
    console.error('Error fetching schedules by day:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

/**
 * GET /schedule/by-venue
 * Get schedules by venue (with query parameter)
 */
router.get('/schedule/by-venue', async (req, res) => {
  try {
    const { venue } = req.query;
    
    if (!venue) {
      return res.status(400).json({ 
        error: 'Venue query parameter is required' 
      });
    }
    
    const { data, error } = await supabaseJaco
      .from('schedule')
      .select('*')
      .ilike('venue', `%${venue}%`)
      .order('tipe', { ascending: true })
      .order('day', { ascending: true });
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      venue_search: venue,
      data: data,
      count: data.length
    });
  } catch (error) {
    console.error('Error fetching schedules by venue:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

/**
 * GET /schedule/filter
 * Advanced filtering with multiple parameters
 */
router.get('/schedule/filter', async (req, res) => {
  try {
    const { tipe, day, venue, event, location } = req.query;
    
    let query = supabaseJaco.from('schedule').select('*');
    
    // Apply filters
    if (tipe) {
      const validTipe = ['jacoweek', 'teaculture', 'tarungtiga'];
      if (!validTipe.includes(tipe)) {
        return res.status(400).json({ 
          error: 'Invalid tipe. Must be one of: jacoweek, teaculture, tarungtiga' 
        });
      }
      query = query.eq('tipe', tipe);
    }
    
    if (day) {
      if (![1, 2, 3].includes(parseInt(day))) {
        return res.status(400).json({ 
          error: 'Invalid day. Must be 1, 2, or 3' 
        });
      }
      query = query.eq('day', parseInt(day));
    }
    
    if (venue) {
      query = query.ilike('venue', `%${venue}%`);
    }
    
    if (event) {
      query = query.ilike('event', `%${event}%`);
    }
    
    if (location) {
      query = query.ilike('location', `%${location}%`);
    }
    
    // Order results
    query = query.order('tipe', { ascending: true })
                 .order('day', { ascending: true })
                 .order('id', { ascending: true });
    
    const { data, error } = await query;
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      filters: { tipe, day, venue, event, location },
      data: data,
      count: data.length
    });
  } catch (error) {
    console.error('Error filtering schedules:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

/**
 * GET /schedule/summary
 * Get summary statistics of schedules
 */
router.get('/schedule/summary', async (req, res) => {
  try {
    // Get total counts
    const { data: allData, error: allError } = await supabaseJaco
      .from('schedule')
      .select('tipe, day');
    
    if (allError) throw allError;
    
    // Calculate summaries
    const summary = {
      total_events: allData.length,
      by_tipe: {},
      by_day: {},
      by_tipe_and_day: {}
    };
    
    // Group by tipe
    allData.forEach(item => {
      summary.by_tipe[item.tipe] = (summary.by_tipe[item.tipe] || 0) + 1;
    });
    
    // Group by day
    allData.forEach(item => {
      summary.by_day[item.day] = (summary.by_day[item.day] || 0) + 1;
    });
    
    // Group by tipe and day
    allData.forEach(item => {
      const key = `${item.tipe}_day_${item.day}`;
      summary.by_tipe_and_day[key] = (summary.by_tipe_and_day[key] || 0) + 1;
    });
    
    res.status(200).json({
      success: true,
      summary: summary
    });
  } catch (error) {
    console.error('Error fetching schedule summary:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

/**
 * GET /schedule/today
 * Get today's schedules (example: assuming current context day)
 * This would need modification based on actual event dates
 */
router.get('/schedule/today', async (req, res) => {
  try {
    // For demo purposes, let's assume "today" is day 1
    // In real implementation, you'd calculate based on event start date
    const currentDay = req.query.current_day || 1;
    
    const { data, error } = await supabaseJaco
      .from('schedule')
      .select('*')
      .eq('day', parseInt(currentDay))
      .order('tipe', { ascending: true })
      .order('id', { ascending: true });
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      current_day: parseInt(currentDay),
      message: `Schedule for day ${currentDay}`,
      data: data,
      count: data.length
    });
  } catch (error) {
    console.error('Error fetching today\'s schedules:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

/**
 * GET /schedule/search
 * Search schedules by event name or venue
 */
router.get('/schedule/search', async (req, res) => {
  try {
    const { q } = req.query;
    
    if (!q) {
      return res.status(400).json({ 
        error: 'Search query parameter "q" is required' 
      });
    }
    
    const { data, error } = await supabaseJaco
      .from('schedule')
      .select('*')
      .or(`event.ilike.%${q}%, venue.ilike.%${q}%, location.ilike.%${q}%`)
      .order('tipe', { ascending: true })
      .order('day', { ascending: true });
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      search_query: q,
      data: data,
      count: data.length
    });
  } catch (error) {
    console.error('Error searching schedules:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

/**
 * POST /schedule/bulk
 * Bulk insert schedules
 */
router.post('/schedule/bulk', async (req, res) => {
  try {
    const { schedules } = req.body;
    
    if (!Array.isArray(schedules) || schedules.length === 0) {
      return res.status(400).json({ 
        error: 'schedules array is required and must not be empty' 
      });
    }
    
    // Validate each schedule
    const validTipe = ['jacoweek', 'teaculture', 'tarungtiga'];
    const validDays = [1, 2, 3];
    
    for (let i = 0; i < schedules.length; i++) {
      const schedule = schedules[i];
      
      if (!schedule.tipe || !validTipe.includes(schedule.tipe)) {
        return res.status(400).json({ 
          error: `Invalid tipe at index ${i}. Must be one of: jacoweek, teaculture, tarungtiga` 
        });
      }
      
      if (!schedule.day || !validDays.includes(parseInt(schedule.day))) {
        return res.status(400).json({ 
          error: `Invalid day at index ${i}. Must be 1, 2, or 3` 
        });
      }
      
      if (!schedule.venue || !schedule.event || !schedule.location) {
        return res.status(400).json({ 
          error: `Missing required fields at index ${i}: venue, event, location` 
        });
      }
      
      // Ensure day is integer
      schedule.day = parseInt(schedule.day);
    }
    
    const { data, error } = await supabaseJaco
      .from('schedule')
      .insert(schedules)
      .select();
    
    if (error) throw error;
    
    res.status(201).json({
      success: true,
      message: `Successfully created ${data.length} schedules`,
      data: data
    });
  } catch (error) {
    console.error('Error bulk creating schedules:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

// ===== BRANDS CRUD ENDPOINTS =====

// GET all brands
router.get('/brands', async (req, res) => {
  try {
    const { data, error } = await supabaseJaco
      .from('brands')
      .select('*')
      .order('nama_brand', { ascending: true });
    
    if (error) throw error;
    
    res.status(200).json(data);
  } catch (error) {
    console.error('Error fetching brands:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

// GET brand by ID
router.get('/brands/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabaseJaco
      .from('brands')
      .select('*')
      .eq('id', id)
      .single();
    
    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ error: 'Brand not found' });
      }
      throw error;
    }
    
    res.status(200).json(data);
  } catch (error) {
    console.error('Error fetching brand:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

// POST new brand
router.post('/brands', async (req, res) => {
  try {
    const { nama_brand, instagram_website, nomor_booth, deskripsi_brand, logo_brand } = req.body;
    
    // Validation
    if (!nama_brand || !nomor_booth) {
      return res.status(400).json({ 
        error: 'Missing required fields: nama_brand, nomor_booth' 
      });
    }
    
    const { data, error } = await supabaseJaco
      .from('brands')
      .insert([{ 
        nama_brand,
        instagram_website,
        nomor_booth,
        deskripsi_brand,
        logo_brand
      }])
      .select();
    
    if (error) throw error;
    
    res.status(201).json(data[0]);
  } catch (error) {
    console.error('Error creating brand:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

// PUT (update) brand
router.put('/brands/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { nama_brand, instagram_website, nomor_booth, deskripsi_brand, logo_brand } = req.body;
    
    const updateData = {};
    if (nama_brand !== undefined) updateData.nama_brand = nama_brand;
    if (instagram_website !== undefined) updateData.instagram_website = instagram_website;
    if (nomor_booth !== undefined) updateData.nomor_booth = nomor_booth;
    if (deskripsi_brand !== undefined) updateData.deskripsi_brand = deskripsi_brand;
    if (logo_brand !== undefined) updateData.logo_brand = logo_brand;
    
    const { data, error } = await supabaseJaco
      .from('brands')
      .update(updateData)
      .eq('id', id)
      .select();
  
      console.log('====================================');
      console.log('ddadad', data);
      console.log('====================================');
    if (error) throw error;
    console.log('====================================');
    console.log('errrrr', error);
    console.log('====================================');
    if (data.length === 0) {
      return res.status(404).json({ error: 'Brand not found' });
    }
    
    res.status(200).json(data[0]);
  } catch (error) {
    console.error('Error updating brand:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

// DELETE brand
router.delete('/brands/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabaseJaco
      .from('brands')
      .delete()
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    if (data.length === 0) {
      return res.status(404).json({ error: 'Brand not found' });
    }
    
    res.status(200).json({ 
      message: 'Brand deleted successfully', 
      data: data[0] 
    });
  } catch (error) {
    console.error('Error deleting brand:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

// ===== BRANDS FILTERED ENDPOINTS =====

/**
 * GET /brands/by-booth/:booth
 * Get brand by booth number
 */
router.get('/brands/by-booth/:booth', async (req, res) => {
  try {
    const { booth } = req.params;
    
    const { data, error } = await supabaseJaco
      .from('brands')
      .select('*')
      .eq('nomor_booth', booth)
      .single();
    
    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ error: 'Brand not found for this booth number' });
      }
      throw error;
    }
    
    res.status(200).json({
      success: true,
      booth_number: booth,
      data: data
    });
  } catch (error) {
    console.error('Error fetching brand by booth:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

/**
 * GET /brands/search
 * Search brands by name or description
 */
router.get('/brands/search', async (req, res) => {
  try {
    const { q } = req.query;
    
    if (!q) {
      return res.status(400).json({ 
        error: 'Search query parameter "q" is required' 
      });
    }
    
    const { data, error } = await supabaseJaco
      .from('brands')
      .select('*')
      .or(`nama_brand.ilike.%${q}%, deskripsi_brand.ilike.%${q}%`)
      .order('nama_brand', { ascending: true });
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      search_query: q,
      data: data,
      count: data.length
    });
  } catch (error) {
    console.error('Error searching brands:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

/**
 * GET /brands/with-instagram
 * Get brands that have Instagram/website
 */
router.get('/brands/with-instagram', async (req, res) => {
  try {
    const { data, error } = await supabaseJaco
      .from('brands')
      .select('*')
      .not('instagram_website', 'is', null)
      .neq('instagram_website', '')
      .order('nama_brand', { ascending: true });
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      message: 'Brands with Instagram/Website',
      data: data,
      count: data.length
    });
  } catch (error) {
    console.error('Error fetching brands with Instagram:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

/**
 * GET /brands/with-logo
 * Get brands that have logo
 */
router.get('/brands/with-logo', async (req, res) => {
  try {
    const { data, error } = await supabaseJaco
      .from('brands')
      .select('*')
      .not('logo_brand', 'is', null)
      .neq('logo_brand', '')
      .order('nama_brand', { ascending: true });
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      message: 'Brands with logo',
      data: data,
      count: data.length
    });
  } catch (error) {
    console.error('Error fetching brands with logo:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

/**
 * GET /brands/summary
 * Get summary statistics of brands
 */
router.get('/brands/summary', async (req, res) => {
  try {
    const { data, error } = await supabaseJaco
      .from('brands')
      .select('nama_brand, instagram_website, logo_brand, deskripsi_brand');
    
    if (error) throw error;
    
    const summary = {
      total_brands: data.length,
      brands_with_instagram: data.filter(brand => 
        brand.instagram_website && brand.instagram_website.trim() !== ''
      ).length,
      brands_with_logo: data.filter(brand => 
        brand.logo_brand && brand.logo_brand.trim() !== ''
      ).length,
      brands_with_description: data.filter(brand => 
        brand.deskripsi_brand && brand.deskripsi_brand.trim() !== ''
      ).length
    };
    
    res.status(200).json({
      success: true,
      summary: summary
    });
  } catch (error) {
    console.error('Error fetching brands summary:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

/**
 * POST /brands/bulk
 * Bulk insert brands
 */
router.post('/brands/bulk', async (req, res) => {
  try {
    const { brands } = req.body;
    
    if (!Array.isArray(brands) || brands.length === 0) {
      return res.status(400).json({ 
        error: 'brands array is required and must not be empty' 
      });
    }
    
    // Validate each brand
    for (let i = 0; i < brands.length; i++) {
      const brand = brands[i];
      
      if (!brand.nama_brand || !brand.nomor_booth) {
        return res.status(400).json({ 
          error: `Missing required fields at index ${i}: nama_brand, nomor_booth` 
        });
      }
    }
    
    const { data, error } = await supabaseJaco
      .from('brands')
      .insert(brands)
      .select();
    
    if (error) throw error;
    
    res.status(201).json({
      success: true,
      message: `Successfully created ${data.length} brands`,
      data: data
    });
  } catch (error) {
    console.error('Error bulk creating brands:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});



module.exports = router;