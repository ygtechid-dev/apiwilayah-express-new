// server.js
const express = require('express');
const supabase = require('../supabaseClient'); // Import Supabase Client
const router = express.Router();

// Load environment variables


/**
 * Get all outlets
 */
router.get('/outlets', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('outlets')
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

/**
 * Get floors by outlet ID
 */
router.get('/outlets/:id/floors', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabase
      .from('floors')
      .select('*')
      .eq('id_outlet', id);
    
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

/**
 * Get seats by floor ID
 */
router.get('/floors/:id/seats', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabase
      .from('seats')
      .select('*')
      .eq('floor_id', id);
    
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

/**
 * Get seat availability for a specific date and outlet
 */
router.get('/availability', async (req, res) => {
  try {
    const { date, outlet_id } = req.query;
    
    if (!date || !outlet_id) {
      return res.status(400).json({
        success: false,
        message: 'Date and outlet_id are required'
      });
    }
    
    // Format date if needed
    const formattedDate = new Date(date).toISOString().split('T')[0];
    
    // First get all floors for the outlet
    const { data: floors, error: floorsError } = await supabase
      .from('floors')
      .select('*')
      .eq('id_outlet', outlet_id);
    
    if (floorsError) throw floorsError;
    
    // Prepare response data
    const result = {
      date,
      floors: []
    };
    
    // For each floor, get all seats and their availability
    for (const floor of floors) {
      const floorData = {
        floor_id: floor.floor_id,
        id_outlet: floor.id_outlet,
        floor_name: floor.floor_name,
        id_lantai: floor.id_lantai,
        seats: []
      };
      
      // Get all seats for this floor
      const { data: seats, error: seatsError } = await supabase
        .from('seats')
        .select('*')
        .eq('floor_id', floor.floor_id);
      
      if (seatsError) throw seatsError;
      
      // Get availability for each seat
      for (const seat of seats) {
        // Get availability for all hours on the date
        const { data: availability, error: availabilityError } = await supabase
          .from('seat_availability')
          .select('*')
          .eq('seat_id', seat.seat_id)
          .eq('availability_date', formattedDate)
          .order('hour_slot', { ascending: true });
        
        if (availabilityError) throw availabilityError;
        
        // Create hour slots object
        const hourSlots = {};
        availability.forEach(slot => {
          hourSlots[slot.hour_slot] = slot.status;
        });
        
        // Add seat to floor data
        floorData.seats.push({
          seat_id: seat.seat_id,
          seat_name: seat.seat_name,
          hour_slots: hourSlots
        });
      }
      
      // Add floor to result
      result.floors.push(floorData);
    }
    
    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * Make a reservation
 */
router.post('/reservations', async (req, res) => {
    try {
      const { 
        seat_id, 
        date, 
        start_hour, 
        end_hour, 
        customer_name,
        customer_phone,
        customer_email,
        place,
        paymentId
      } = req.body;
      
      console.log('Request body:', req.body);
      
      if (!seat_id || !date || !start_hour || !end_hour) {
        return res.status(400).json({
          success: false,
          message: 'Missing required fields'
        });
      }
      
      // Format date and ensure proper data types
      const formattedDate = new Date(date).toISOString().split('T')[0];
      const parsedSeatId = parseInt(seat_id);
      const parsedStartHour = parseInt(start_hour);
      const parsedEndHour = parseInt(end_hour);
      
      console.log('parss', parsedSeatId);
      
      console.log('Formatted date:', formattedDate);
      console.log('Parsed data types:', {
        seat_id: parsedSeatId,
        start_hour: parsedStartHour,
        end_hour: parsedEndHour
      });
      
      // Check if seat exists
      const { data: seatData, error: seatError } = await supabase
        .from('seats')
        .select('seat_id')
        .eq('seat_id', parsedSeatId)
        .single();
      
      if (seatError) {
        console.error('Error checking seat:', seatError);
        return res.status(404).json({
          success: false,
          message: `Seat with ID ${parsedSeatId} not found`,
          error: seatError
        });
      }
      
      // Check if all requested slots are available
      let availabilityCheck;
      try {
        const { data, error: checkError } = await supabase
          .from('seat_availability')
          .select('*')
          .eq('seat_id', parsedSeatId)
          .eq('availability_date', formattedDate)
          .gte('hour_slot', parsedStartHour)
          .lt('hour_slot', parsedEndHour);
        
        availabilityCheck = data;
        console.log('Availability data:', availabilityCheck);
        
        if (checkError) {
          console.error('Error checking availability:', checkError);
          throw checkError;
        }
        
        // Check if we found any records
        if (!availabilityCheck || availabilityCheck.length === 0) {
          return res.status(404).json({
            success: false,
            message: `No availability records found for seat ${parsedSeatId} on ${formattedDate} between hours ${parsedStartHour} and ${parsedEndHour}`
          });
        }
        
        // Check if all slots are available
        const allAvailable = availabilityCheck.every(slot => slot.status === 'available');
        
        if (!allAvailable) {
          return res.status(400).json({
            success: false,
            message: 'One or more requested time slots are not available'
          });
        }
      } catch (error) {
        console.error('Error in availability check:', error);
        return res.status(500).json({
          success: false,
          message: 'Error checking availability',
          error: String(error)
        });
      }
      
      // Generate reservation ID
      const reservation_id = `RSV-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      
      // Prepare reservation data
      const reservationData = {
        reservation_id,
        seat_id: parsedSeatId,
        reservation_date: formattedDate,
        start_hour: parsedStartHour,
        end_hour: parsedEndHour,
        place: place,
        customer_name: customer_name || 'Guest',
        customer_phone: customer_phone || '-',
        customer_email: customer_email || '-',
        status: 'confirmed',
        payment_id: paymentId, 
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      
      console.log('Preparing to insert reservation:', reservationData);
      
      // Insert reservation without returning data first
      try {
        const { error: insertError } = await supabase
          .from('reservations')
          .insert([reservationData]);
        
        if (insertError) {
          console.error('Error creating reservation:', insertError);
          return res.status(500).json({
            success: false,
            message: 'Failed to create reservation',
            error: insertError
          });
        }
        
        console.log('Reservation inserted successfully');
      } catch (error) {
        console.error('Exception during reservation insert:', error);
        return res.status(500).json({
          success: false,
          message: 'Exception occurred during reservation creation',
          error: String(error)
        });
      }
      
      // Update seat availability status for all requested hours
      try {
        for (let hour = parsedStartHour; hour < parsedEndHour; hour++) {
          console.log(`Updating hour ${hour}`);
          
          const { error: updateError } = await supabase
            .from('seat_availability')
            .update({
              status: 'booked',
              reservation_id
            })
            .eq('seat_id', parsedSeatId)
            .eq('availability_date', formattedDate)
            .eq('hour_slot', hour);
          
          if (updateError) {
            console.error(`Error updating hour ${hour}:`, updateError);
            // Continue with other updates even if one fails
            console.warn(`Continuing with other hour updates despite error at hour ${hour}`);
          }
        }
      } catch (error) {
        console.error('Error in updating availability:', error);
        // Don't return here, continue to send success since reservation was created
        console.warn('Availability updates had errors, but reservation was created');
      }
      
      // Verify the reservation was created
      try {
        const { data: verificationData, error: verificationError } = await supabase
          .from('reservations')
          .select('*')
          .eq('reservation_id', reservation_id)
          .single();
          
        if (verificationError) {
          console.warn('Could not verify reservation was created:', verificationError);
        } else {
          console.log('Verified reservation exists:', verificationData);
        }
      } catch (error) {
        console.warn('Exception during verification:', error);
      }
      
      // Return success even if verification failed
      res.status(201).json({
        success: true,
        data: {
          reservation_id,
          message: 'Reservation created successfully'
        }
      });
    } catch (error) {
      console.error('Final error:', error);
      res.status(500).json({
        success: false,
        message: error.message || 'An unknown error occurred',
        detail: JSON.stringify(error, Object.getOwnPropertyNames(error))
      });
    }
  });

/**
 * Cancel reservation
 */
router.put('/reservations/:id/cancel', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Get reservation details
    const { data: reservation, error: getError } = await supabase
      .from('reservations')
      .select('*')
      .eq('reservation_id', id)
      .single();
    
    if (getError || !reservation) {
      return res.status(404).json({
        success: false,
        message: 'Reservation not found'
      });
    }
    
    // Update reservation status
    const { error: updateReservationError } = await supabase
      .from('reservations')
      .update({ status: 'cancelled' })
      .eq('reservation_id', id);
    
    if (updateReservationError) throw updateReservationError;
    
    // Reset seat availability status for all reserved hours
    const { error: updateAvailabilityError } = await supabase
      .from('seat_availability')
      .update({
        status: 'available',
        reservation_id: null
      })
      .eq('reservation_id', id);
    
    if (updateAvailabilityError) throw updateAvailabilityError;
    
    res.status(200).json({
      success: true,
      message: 'Reservation cancelled successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

router.put('/reservations/:reservation_id/status', async (req, res) => {
  try {
      // Log params dan body yang diterima
      console.log('Received Params:', req.params);
      console.log('Received Body:', req.body);

      const { reservation_id } = req.params;
      const { status, seatId, dateSelect, hour_slot } = req.body;

      // Validasi input
      if (!status) {
          console.log('Status is required');
          return res.status(400).json({
              success: false,
              message: 'Status is required'
          });
      }

      // Daftar status yang valid
      const validStatuses = ['confirmed', 'cancelled', 'completed', 'pending'];
      if (!validStatuses.includes(status)) {
          console.log('Invalid status:', status);
          return res.status(400).json({
              success: false,
              message: 'Invalid status. Allowed statuses are: ' + validStatuses.join(', ')
          });
      }

      // Cari reservasi terlebih dahulu
      console.log('Searching for reservation with ID:', reservation_id);
      const { data: existingReservation, error: findError } = await supabase
          .from('reservations')
          .select('*')
          .eq('reservation_id', reservation_id)
          .single();

      console.log('Existing Reservation:', existingReservation);
      console.log('Find Error:', findError);

      if (findError || !existingReservation) {
          console.log('Reservation not found');
          return res.status(404).json({
              success: false,
              message: 'Reservation not found',
              error: findError
          });
      }

      // Update status reservasi
      console.log('Updating reservation status to:', status);
      const { data, error } = await supabase
          .from('reservations')
          .update({ 
              status: status,
              updated_at: new Date().toISOString()
          })
          .eq('reservation_id', reservation_id)
          .select();

      console.log('Update Result:', data);
      console.log('Update Error:', error);

      if (error) {
          return res.status(500).json({
              success: false,
              message: 'Failed to update reservation status',
              error: error
          });
      }

      // Jika status dibatalkan, kembalikan ketersediaan seat
      if (status === 'cancelled') {
          try {
              console.log('Updating seat availability for cancelled reservation:', reservation_id);
              await supabase
                  .from('seat_availability')
                  .update({
                      status: 'available',
                      reservation_id: null
                  })
                  .eq('reservation_id', reservation_id);
          } catch (availabilityError) {
              console.warn('Error updating seat availability:', availabilityError);
          }
      }
      
      // Jika status completed, update status seat_availability menjadi booked
      if (status === 'completed') {
          try {
              console.log('Updating seat availability for completed reservation:', reservation_id);
              const { error: updateError } = await supabase
                  .from('seat_availability')
                  .update({
                      status: 'booked',
                      reservation_id: reservation_id
                  })
                  .eq('seat_id', parseInt(seatId))
                  .eq('availability_date',dateSelect)
                  .eq('hour_slot', parseInt(hour_slot));
              if (updateError) {
                  console.warn('Error updating seat availability for completed reservation:', updateError);
              }
          } catch (availabilityError) {
              console.warn('Error updating seat availability for completed reservation:', availabilityError);
          }
      }

      res.status(200).json({
          success: true,
          message: 'Reservation status updated successfully',
          data: data[0]
      });

  } catch (error) {
      console.error('Unexpected Error in reservation status update:', error);
      res.status(500).json({
          success: false,
          message: 'An unexpected error occurred',
          error: error.message
      });
  }
});
/**
 * Get all reservations
 */
router.get('/reservations', async (req, res) => {
  try {
    const { date, status } = req.query;
    
    let query = supabase.from('reservations').select('*');
    
    if (date) {
      query = query.eq('reservation_date', date);
    }
    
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

/**
 * Initialize seat availability for a date range
 */
router.post('/initialize-availability', async (req, res) => {
  try {
    const { start_date, end_date, start_hour, end_hour } = req.body;
    
    if (!start_date || !end_date || !start_hour || !end_hour) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields'
      });
    }
    
    // Call the PostgreSQL function using raw SQL
    const { data, error } = await supabase.rpc('initialize_seat_availability', {
      start_date,
      end_date,
      start_hour,
      end_hour
    });
    
    if (error) throw error;
    
    res.status(200).json({
      success: true,
      message: 'Availability initialized successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * Update seat availability status
 */
router.put('/availability/seat-status', async (req, res) => {
  try {
    const { 
      outlet_id, 
      date, 
      floor_id, 
      seat_id, 
      hour, 
      status 
    } = req.body;

    // Validate input
    if (!outlet_id || !date || !floor_id || !seat_id || !hour || !status) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields'
      });
    }

    // Validate status
    const validStatuses = ['available', 'booked'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed statuses are: ${validStatuses.join(', ')}`
      });
    }

    // Format date
    const formattedDate = new Date(date).toISOString().split('T')[0];

    // First, verify the seat exists and belongs to the correct floor and outlet
    const { data: seatData, error: seatError } = await supabase
      .from('seats')
      .select('*')
      .eq('seat_id', seat_id)
      .eq('floor_id', floor_id)
      .single();

    if (seatError || !seatData) {
      return res.status(404).json({
        success: false,
        message: 'Seat not found or does not belong to the specified floor'
      });
    }

    // Update seat availability
    const { data, error } = await supabase
      .from('seat_availability')
      .update({ 
        status: status,
        reservation_id: status === 'available' ? null : undefined
      })
      .eq('seat_id', seat_id)
      .eq('availability_date', formattedDate)
      .eq('hour_slot', hour);

    if (error) {
      console.error('Error updating seat availability:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to update seat status',
        error: error.message
      });
    }

    // If setting to available, remove any associated reservation for this specific hour
    if (status === 'available') {
      try {
        await supabase
          .from('reservations')
          .delete()
          .eq('seat_id', seat_id)
          .eq('reservation_date', formattedDate)
          .eq('start_hour', hour)
          .eq('end_hour', hour + 1);
      } catch (deleteError) {
        console.warn('Warning: Could not delete associated reservation', deleteError);
      }
    }

    res.status(200).json({
      success: true,
      message: 'Seat status updated successfully',
      data: {
        seat_id,
        date: formattedDate,
        hour,
        status
      }
    });

  } catch (error) {
    console.error('Unexpected error in seat status update:', error);
    res.status(500).json({
      success: false,
      message: 'An unexpected error occurred',
      error: error.message
    });
  }
});


module.exports = router;
