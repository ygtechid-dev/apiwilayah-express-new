const { createClient } = require('@supabase/supabase-js');

// Ganti dengan kredensial Supabase Anda
const supabaseUrl = 'https://rrmqnbwtnqbsyqqjwaxn.supabase.co'; // Ganti dengan URL Supabase Anda
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJybXFuYnd0bnFic3lxcWp3YXhuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Mzk4MDI0NjYsImV4cCI6MjA1NTM3ODQ2Nn0.6CE_gLzGOtK6b9m5E4rDf7LA_St_O2whmjPtbEJlZDs'; // Ganti dengan API Key Supabase Anda

const supabaseUrlTomas = 'https://nkiraaujewnrlurzmmio.supabase.co'; // Ganti dengan URL Supabase Anda
const supabaseKeyTomas = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5raXJhYXVqZXducmx1cnptbWlvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDE2NzI3NzcsImV4cCI6MjA1NzI0ODc3N30.AzLKUtfdPG2_5bZC7RE_tJa44HVaYaTenB8ZDKRJOu4'

const supabaseUrlJaco = 'https://unjjjmnmzoiempvfsxlv.supabase.co'; // Ganti dengan URL Supabase Anda
const supabaseKeyJaco = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVuampqbW5tem9pZW1wdmZzeGx2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTU0NDc0NDMsImV4cCI6MjA3MTAyMzQ0M30.INzO-Clt0iMDRlYjfkbVVgrmNSjRBTlgDVSRjhIVv8w'

const supabaseTomas = createClient(supabaseUrlTomas, supabaseKeyTomas);
const supabaseJaco = createClient(supabaseUrlJaco, supabaseKeyJaco);


// Inisialisasi Supabase Client
const supabase = createClient(supabaseUrl, supabaseKey);

module.exports = supabase;

