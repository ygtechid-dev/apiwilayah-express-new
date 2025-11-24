// Import express dan supabase client
const express = require('express');
const { createClient } = require('@supabase/supabase-js');
const { log } = require('console');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const axios = require('axios');
const CryptoJS = require('crypto-js');
const { google } = require("googleapis");
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require("@whiskeysockets/baileys");
const bodyParser = require("body-parser");
const qrcode = require("qrcode-terminal");
const { Boom } = require("@hapi/boom");
const XLSX = require('xlsx');
// Membuat instance Express
// const port = 8080;
const port = 8188;

const newRsvp = require('./routes/new-rsvp.js');
const kuponApi = require('./routes/voucher.js');



const produkLoffee = require('./routes/produk');
const trxLoffee = require('./routes/transaksi');
const jenisProduk = require('./routes/jenisproduk');
const inventory = require('./routes/inventory');
const fursan = require('./routes/furs');
const scheduleApi = require('./routes/schedule');

const birthdayTemplate = require('./routes/birthdayVoucherTemplate');




const CHATWOOT_API_URL = "https://omni.hi-guard.id/api/v1/accounts/2/conversations";
const CHATWOOT_BOT_TOKEN = "FyPdR6DJkHi6hQz6LyJb3wFP"; // Ganti dengan token Chatwoot
// Inisialisasi Supabase Client
const supabaseUrl = 'https://brxdwiefnwipsbgkfybi.supabase.co'; // Ganti dengan URL Supabase Anda
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJyeGR3aWVmbndpcHNiZ2tmeWJpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzYzMDY4NTEsImV4cCI6MjA1MTg4Mjg1MX0.Xwo_eR1USjBVVRMgiCxGvBL7vgGszuuy_Y94zatSY8U'; // Ganti dengan API Key Supabase Anda
const supabaseUrlTomas = 'https://nkiraaujewnrlurzmmio.supabase.co'; // Ganti dengan URL Supabase Anda
const supabaseKeyTomas = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5raXJhYXVqZXducmx1cnptbWlvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDE2NzI3NzcsImV4cCI6MjA1NzI0ODc3N30.AzLKUtfdPG2_5bZC7RE_tJa44HVaYaTenB8ZDKRJOu4'

const supabase = createClient(supabaseUrl, supabaseKey);
const supabaseTomas = createClient(supabaseUrlTomas, supabaseKeyTomas);

const supabaseUrls =  "https://dwnwkmnqykdkpojwrdko.supabase.co"
const supabaseKeys ="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImR3bndrbW5xeWtka3BvandyZGtvIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc0MDc5MzUyMSwiZXhwIjoyMDU2MzY5NTIxfQ.BQTJjwri43iFsOaG9eUKV7v5wIx8EhWb9Th14EzzBK0"
const supabaseTwo = createClient(supabaseUrls, supabaseKeys);



// Middleware untuk parsing JSON body
const app = express();
const corsOptions = {
  origin: '*', // Mengizinkan semua origin
  methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
};
app.use(cors(corsOptions));

app.use(express.json());
const SECRET_KEY = '3f8c94e6d17c43f81a02d9e5c12e0f27a9e8f7b1d2a8e4c6e3d91a0f36b87d2e'

app.use(bodyParser.json());

let sock;


app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*'); // Mengizinkan semua origin
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  next();
});

app.use('/api', produkLoffee);
app.use('/api', trxLoffee);
app.use('/api', jenisProduk);
app.use('/api', newRsvp);
app.use('/api', kuponApi);
app.use('/api', inventory);
app.use('/api', fursan);
app.use('/api', birthdayTemplate);
app.use('/api', scheduleApi);






// Path ke file kredensial
const CREDENTIALS_PATH = "credent.json";
const credentials = JSON.parse(fs.readFileSync(CREDENTIALS_PATH));

// Informasi spreadsheet
const SPREADSHEET_ID = "108qkdaBzgBV_LcGzejGMDWQ1aksSxaiSn6SdFHOQ6Cs";
const SCOPES = ["https://www.googleapis.com/auth/spreadsheets"];
const MIDTRANS_SERVER_KEY = "Mid-server-QvzOpNOLQzsX6uo8yxWt22pl"


// Buat direktori untuk menyimpan file jika belum ada
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Konfigurasi Multer untuk penyimpanan file
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir); // Gunakan path absolut
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
    }
});

const upload = multer({ storage: storage });

// Static file serving
app.use('/files', express.static(uploadDir));
// Fungsi autentikasi
const authenticate = async () => {
  const { client_email, private_key } = credentials;
  const auth = new google.auth.JWT(client_email, null, private_key, SCOPES);
  return auth;
};

// Fungsi untuk menambahkan data ke Google Sheets
const appendData = async (auth, data) => {
  const sheets = google.sheets({ version: "v4", auth });
  const range = "Sheet1!A1"; // Ganti dengan sheet dan range tujuan
  const resource = {
    values: data, // Data array 2 dimensi
  };

  await sheets.spreadsheets.values.append({
    spreadsheetId: SPREADSHEET_ID,
    range: range,
    valueInputOption: "USER_ENTERED",
    resource: resource,
  });
};


// Endpoint API untuk menyimpan data
app.post("/api/save-to-sheets", async (req, res) => {
  try {
    console.log("Request body:", JSON.stringify(req.body, null, 2)); // Debugging

    const { formData } = req.body; // Ambil array dari request body

    // Validasi apakah `formData` adalah array
    if (!Array.isArray(formData)) {
      return res.status(400).json({ message: "Data harus berupa array objek." });
    }

    // Transformasi data untuk Google Sheets
    const dataToSave = formData.map((item) => {
      const data = item.formData || {}; // Ambil objek `formData` di dalam item
      return [
        data.tanggalBertemu || "",
        data.jamBertemu || "",
        data.lokasiBertemu || "",
        data.namaLengkap || "",
        data.nik || "",
        data.pekerjaan || "",
        data.jenisKelamin || "",
        data.agama || "",
        data.tanggalLahir || "",
        data.punyaIstri || "",
        data.jumlahPutra || "",
        data.jumlahPutri || "",
        data.posAnak || "",
        data.alamatDomisili || "",
        data.alamatKTP || "",
        data.pendidikanTerakhir || "",
        data.statusPendidikan || "",
        data.statusPerkawinan || "",
        data.namaBapak || "",
        data.namaIbu || "",
      ];
    });

    const auth = await authenticate();
    await appendData(auth, dataToSave);

    res.status(200).json({ message: "Data berhasil disimpan ke Google Sheets." });
  } catch (error) {
    console.error("Error menyimpan data ke Google Sheets:", error);
    res.status(500).json({
      message: "Terjadi kesalahan saat menyimpan data.",
      error: error.message,
    });
  }
});

// Endpoint untuk mengunggah file
app.post('/upload', upload.single('photo'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'No file uploaded' });
        }

        const protocol = req.headers['x-forwarded-proto'] || req.protocol;
        const fileUrl = `${protocol}://${req.get('host')}/files/${req.file.filename}`;
        res.status(200).json({
            message: 'File uploaded successfully',
            fileUrl: fileUrl
        });
    } catch (error) {
        console.error('Error uploading file:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});



// Endpoint untuk mengambil data dari Supabase
app.get('/dataProvinsi', async (req, res) => {
  try {
    // Query data dari tabel 'users' misalnya
    const { data, error } = await supabase
      .from('info_province')  // Ganti dengan nama tabel Anda
      .select('name, id'); // Pilih semua kolom

    if (error) {
      throw error;
    }

    console.log('dataa', data);
    
    // Kirimkan data ke client
    res.json(data);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
});


app.post('/filterKabKot', async (req, res) => {
    try {
        const { province_id } = req.body; // Ambil province_id dari body request
      // Query data dari tabel 'users' misalnya
      const { data, error } = await supabase
        .from('info_kabupatenkota')  // Ganti dengan nama tabel Anda
        .select('name, id'); // Pilih semua kolom
  
      if (error) {
        throw error;
      }

      
      const filterdatas = data.filter((e) => e.id.toString().startsWith(province_id));
  
      console.log('dataPROVINC', filterdatas);
      
      // Kirimkan data ke client
      res.json(filterdatas);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: error.message });
    }
  });
  app.get('/kabupatenkota', async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('info_kabupatenkota')  // Nama tabel di Supabase
            .select('*'); // Ambil semua kolom

        if (error) throw error;

        res.json({ success: true, data });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: error.message });
    }
});



  app.post('/filterKecamatan', async (req, res) => {
    try {
      const { kabkot_id } = req.body; // Ambil kabkot_id dari body request
  
      // Query data dengan filter `ilike` langsung di Supabase
      const { data, error } = await supabase
        .from('info_kecamatan')  // Ganti dengan nama tabel Anda
        .select('name, id')      // Pilih kolom yang relevan
        .ilike('id', `${kabkot_id.trim()}%`); // Filter berdasarkan id yang diawali dengan kabkot_id
  
      if (error) {
        throw error;
      }
  
      // Kirimkan hasil data ke klien
      res.json(data);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: error.message });
    }
  });
  

  app.post('/filterKelurahan', async (req, res) => {
    try {
      const { kecamatan_id } = req.body; // Ambil kabkot_id dari body request
  
      // Query data dengan filter `ilike` langsung di Supabase
      const { data, error } = await supabase
        .from('info_kelurahan')  // Ganti dengan nama tabel Anda
        .select('name, id')      // Pilih kolom yang relevan
        .ilike('id', `${kecamatan_id.trim()}%`); // Filter berdasarkan id yang diawali dengan kabkot_id
  
      if (error) {
        throw error;
      }
  
      // Kirimkan hasil data ke klien
      res.json(data);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: error.message });
    }
  });
  
  
// Endpoint untuk menambahkan data ke Supabase
app.post('/add', async (req, res) => {
  const { name, email } = req.body;

  try {
    const { data, error } = await supabase
      .from('users')  // Ganti dengan nama tabel Anda
      .insert([
        { name, email },
      ]);

    if (error) {
      throw error;
    }

    res.status(201).json({ message: 'Data added successfully', data });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
});


app.post('/add-pelanggan', async (req, res) => {
  try {
    const data = req.body.data;  // Expecting 'data' to be an array

    // Validate that data is an array and not empty
    if (!Array.isArray(data) || data.length === 0) {
      return res.status(400).json({ message: 'Invalid data format or empty array' });
    }

    // Insert each item in the array individually
    const { error } = await supabase
      .from('data_pelanggan')
      .upsert(data);  // Using 'upsert' to insert or update if necessary

    if (error) {
      console.error('Error inserting data:', error);
      return res.status(500).json({ message: 'Failed to insert data', error });
    }

    res.status(200).json({ message: 'Data inserted successfully' });
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

app.post('/add-pengguna', async (req, res) => {
  try {
    const data = req.body.data;  // Expecting 'data' to be an array

    // Validate that data is an array and not empty
    if (!Array.isArray(data) || data.length === 0) {
      return res.status(400).json({ message: 'Invalid data format or empty array' });
    }

    // Insert each item in the array individually
    const { error } = await supabase
      .from('pengguna')
      .upsert(data);  // Using 'upsert' to insert or update if necessary

    if (error) {
      console.error('Error inserting data:', error);
      return res.status(500).json({ message: 'Failed to insert data', error });
    }

    res.status(200).json({ message: 'Data inserted successfully' });
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

app.get('/get-pelanggan', async (req, res) => {
  try {
    // Query the data from the 'data_pelanggan' table
    const { data, error } = await supabase
      .from('data_pelanggan')
      .select('*'); // Select all columns, or specify specific columns if needed

    if (error) {
      console.error('Error fetching data:', error);
      return res.status(500).json({ message: 'Failed to fetch data', error });
    }

    // Respond with the fetched data
    res.status(200).json({ message: 'Data fetched successfully', data });
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});


app.post('/add-user-jaldin', async (req, res) => {
  try {
    const users = req.body; // Harus berupa array

    const resp = users.users.users
    console.log('xxx', resp.length);
    
    // Validasi apakah data yang dikirim berupa array dan tidak kosong
    if (!Array.isArray(resp) || resp === 0) {
      return res.status(400).json({ message: 'Data harus besssrupa array dan tidak boleh kosong' });
    }

    // Pisahkan data user_jaldin dan profile_jaldin
    const userRecords = resp.map(({ nama_lengkap, email, phone, password }) => ({
      nama_lengkap, email, phone, password
    }));

    // Insert multiple users ke user_jaldin
    const { data: insertedUsers, error: userError } = await supabase
      .from('user_jaldin')
      .insert(userRecords)
      .select('id');

    if (userError) {
      console.error('Error inserting users:', userError);
      return res.status(500).json({ message: 'Gagal menambahkan users', error: userError });
    }

    // Buat profile berdasarkan ID yang sudah dimasukkan
    const profileRecords = resp.map((user, index) => ({
      id_user: insertedUsers[index].id,
      ...user.profile
    }));

    // Insert multiple profiles ke profile_jaldin
    const { error: profileError } = await supabase
      .from('profile_jaldin')
      .insert(profileRecords);

    if (profileError) {
      console.error('Error inserting profiles:', profileError);
      return res.status(500).json({ message: 'Gagal menambahkan profiles', error: profileError });
    }

    res.status(200).json({ message: 'Users dan profiles berhasil ditambahkan' });

  } catch (err) {
    console.error('Server error:', err);
    res.status(500).json({ message: 'Terjadi kesalahan server', error: err.message });
  }
});


app.delete('/delete-pelanggan/:id', async (req, res) => {
  const { id } = req.params; // Ambil ID dari parameter URL

  try {
    // Hapus data dari tabel 'data_pelanggan' di Supabase berdasarkan ID
    const { data, error } = await supabase
      .from('data_pelanggan')
      .delete()
      .eq('id', id); // Gunakan kondisi WHERE untuk menghapus data dengan ID yang sesuai

    if (error) {
      console.error('Error deleting data:', error);
      return res.status(500).json({ message: 'Failed to delete data', error });
    }

    // Jika berhasil, kirim respons sukses
    res.status(200).json({
      message: 'Data pelanggan berhasil dihapus',
      data,
    });
  } catch (err) {
    console.error('Server Error:', err);
    res.status(500).json({
      message: 'Terjadi kesalahan server',
      error: err.message,
    });
  }
});

app.post("/pengguna", async (req, res) => {
  const { username, password, nama, longitude, latitude } = req.body;

  try {
    const { data, error } = await supabase
      .from("pengguna") // Nama tabel di Supabase
      .insert([
        {
          username,
          password,
          nama,
          longitude,
          latitude,
        },
      ]);

    if (error) {
      console.error("Error inserting data:", error);
      return res.status(500).json({ message: "Gagal menambahkan pengguna", error });
    }

    res.status(201).json({
      message: "Pengguna berhasil ditambahkan",
      data,
    });
  } catch (err) {
    console.error("Server Error:", err);
    res.status(500).json({
      message: "Terjadi kesalahan server",
      error: err.message,
    });
  }
});

app.post('/pengguna', async (req, res) => {
  try {
    const data = req.body.data;  // Expecting 'data' to be an array

    // Validate that data is an array and not empty
    if (!Array.isArray(data) || data.length === 0) {
      return res.status(400).json({ message: 'Invalid data format or empty array' });
    }

    // Insert each item in the array individually
    const { error } = await supabase
      .from('pengguna')
      .upsert(data);  // Using 'upsert' to insert or update if necessary

    if (error) {
      console.error('Error inserting data:', error);
      return res.status(500).json({ message: 'Failed to insert data', error });
    }

    res.status(200).json({ message: 'Data inserted successfully' });
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});
// GET API: Ambil semua pengguna
app.get("/pengguna", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("pengguna") // Nama tabel di Supabase
      .select("*");

    if (error) {
      console.error("Error fetching data:", error);
      return res.status(500).json({ message: "Gagal mengambil data pengguna", error });
    }

    res.status(200).json({
      message: "Data pengguna berhasil diambil",
      data,
    });
  } catch (err) {
    console.error("Server Error:", err);
    res.status(500).json({
      message: "Terjadi kesalahan server",
      error: err.message,
    });
  }
});

// Endpoint untuk update data pengguna berdasarkan ID
app.put('/pengguna/:id', async (req, res) => {
  const { id } = req.params;
  const { longitude, latitude } = req.body;

  try {
    const { data, error } = await supabase
      .from('pengguna')
      .update({ longitude, latitude })
      .eq('id', id);

    if (error) throw error;

    res.status(200).json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
})

app.put('/datapelanggan/:id', async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  try {
    const { data, error } = await supabase
      .from('data_pelanggan')
      .update({ status })
      .eq('id', id);

    if (error) throw error;

    res.status(200).json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete("/pengguna/:id", async (req, res) => {
  const { id } = req.params; // Ambil ID dari parameter URL

  try {
    // Hapus data dari tabel "pengguna" di Supabase berdasarkan ID
    const { data, error } = await supabase
      .from("pengguna")
      .delete()
      .eq("id", id); // Gunakan kondisi WHERE untuk menghapus data dengan ID yang sesuai

    if (error) {
      console.error("Error deleting data:", error);
      return res.status(500).json({ message: "Gagal menghapus data pengguna", error });
    }

    // Jika berhasil, kirim respons sukses
    res.status(200).json({
      message: "Data pengguna berhasil dihapus",
      data,
    });
  } catch (err) {
    console.error("Server Error:", err);
    res.status(500).json({
      message: "Terjadi kesalahan server",
      error: err.message,
    });
  }
});




// Endpoint: Get all forms
app.get('/forms', async (req, res) => {
  try {
    const { data, error } = await supabase.from('data_form_skrining').select('*');
    if (error) throw error;
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Endpoint: Get a single form by ID
app.get('/forms/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const { data, error } = await supabase.from('data_form_skrining').select('*').eq('id', id).single();
    if (error) throw error;
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Endpoint: Create a new form
app.post('/forms', async (req, res) => {
  const { nama_form, link, icon } = req.body;
  try {
    const { data, error } = await supabase
      .from('data_form_skrining')
      .insert([{ nama_form, link, icon }]);
    if (error) throw error;
    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Endpoint: Update a form
app.put('/forms/:id', async (req, res) => {
  const { id } = req.params;
  const { nama_form, link, icon } = req.body;
  try {
    const { data, error } = await supabase
      .from('data_form_skrining')
      .update({ nama_form, link, icon })
      .eq('id', id);
    if (error) throw error;
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Endpoint: Delete a form
app.delete('/forms/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const { data, error } = await supabase.from('data_form_skrining').delete().eq('id', id);
    if (error) throw error;
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});


// Endpoint: Get all information
app.get('/informasi', async (req, res) => {
  try {
    const { data, error } = await supabase.from('informasi').select('*').order('waktu', { ascending: false });
    if (error) throw error;
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Endpoint: Get a single information by ID
app.get('/informasi/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const { data, error } = await supabase.from('informasi').select('*').eq('id', id).single();
    if (error) throw error;
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Endpoint: Create a new information
app.post('/informasi', async (req, res) => {
  const { title, image, deskripsi, waktu } = req.body;
  try {
    const { data, error } = await supabase
      .from('informasi')
      .insert([{ title, image, deskripsi, waktu }]);
    if (error) throw error;
    res.status(201).json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Endpoint: Update information
app.put('/informasi/:id', async (req, res) => {
  const { id } = req.params;
  const { title, image, deskripsi, waktu } = req.body;
  try {
    const { data, error } = await supabase
      .from('informasi')
      .update({ title, image, deskripsi, waktu })
      .eq('id', id);
    if (error) throw error;
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Endpoint: Delete information
app.delete('/informasi/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const { data, error } = await supabase.from('informasi').delete().eq('id', id);
    if (error) throw error;
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});


app.get('/airports', async (req, res) => {
  try {
    const { data, error } = await supabase.from('data_airports').select('*').order('id', { ascending: false });
    if (error) throw error;
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});


// Get all flight transactions
app.get('/flights', async (req, res) => {
  try {
    const { data, error } = await supabase.from('trx_flight').select('*');
    if (error) throw error;
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get a single flight transaction by ID
app.get('/flights/:id_user', async (req, res) => {
  try {
    const { id_user } = req.params;

    // Ambil semua data transaksi berdasarkan id_user
    const { data, error } = await supabase
      .from('trx_flight')
      .select('*')
      .eq('id_user', id_user);

    if (error) throw error;

    res.json({ success: true, data }); // Data akan dalam bentuk array
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Create a new flight transaction

app.post('/flights', async (req, res) => {
  try {
    const {
      id_user,
      destination,
      airline,
      flight_class,
      flight_number,
      origin,
      departure_time,
      destination_airport,
      arrival_time,
      duration,
      total_price,
      passenger_name,
      total_passengers,
      contact_name,
      contact_phone,
      contact_email,
      status,
      nik,
      transit_airport,
      // New fields for multiple passengers
      additional_passengers
    } = req.body;

    // Format primary passenger data as JSONB
    const passenger_data = {
      name: passenger_name,
      nik: nik || '',
      gender: req.body.gender || '',
      nationality: req.body.nationality || 'Indonesia'
    };

    // Pastikan format data sesuai dengan PostgreSQL
    const formattedDuration = `${parseInt(duration)} minutes`; // Format INTERVAL PostgreSQL
    const formattedPrice = parseFloat(total_price); // Pastikan harga dalam format angka

    // Insert ke Supabase
    const { data, error } = await supabase.from('trx_flight').insert([
      {
        id_user,
        destination,
        airline,
        flight_class,
        flight_number,
        origin,
        departure_time,
        destination_airport,
        arrival_time,
        duration: formattedDuration,
        total_price: formattedPrice,
        passenger_name, // Keep for backward compatibility
        contact_name,
        contact_phone,
        contact_email,
        nik, // Keep for backward compatibility
        status: status || "Pending",
        // New fields
        transit_airport,
        total_passengers: parseInt(total_passengers) || 1,
        passenger_data, // JSONB field with structured passenger data
        additional_passengers: additional_passengers ? additional_passengers : null // JSONB array for multiple passengers
      }
    ]).select();

    if (error) throw error;
    res.status(201).json({ success: true, data });

  } catch (error) {
    console.error("Error processing flight booking:", error);
    res.status(500).json({ success: false, message: error.message });
  }
});

app.put('/flights/:id/status', async (req, res) => {
  try {
    const { id } = req.params; // Ambil id_user dari URL
    const { status } = req.body; // Ambil status dari body request

    // Validasi input
    if (!status) {
      return res.status(400).json({ success: false, message: "Status harus diisi" });
    }

    // Update status di tabel trx_flight
    const { data, error } = await supabase
      .from('trx_flight')
      .update({ status })
      .eq('id', id)
      .select();

    // Cek jika ada error dari Supabase
    if (error) throw error;

    // Jika tidak ada data yang diperbarui (id_user tidak ditemukan)
    if (!data.length) {
      return res.status(404).json({ success: false, message: "User tidak ditemukan atau tidak ada transaksi" });
    }

    res.status(200).json({ success: true, message: "Status berhasil diperbarui", data });

  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Route handler khusus untuk memperbarui harga beli (buy_price) pada transaksi
app.put('/flights/:id/buy-price', async (req, res) => {
  try {
    const { id } = req.params; // Ambil id dari URL
    const { buy_price } = req.body; // Ambil buy_price dari body request

    // Validasi input buy_price
    if (buy_price === undefined) {
      return res.status(400).json({ 
        success: false, 
        message: "Buy price harus diisi" 
      });
    }

    // Validasi nilai buy_price
    const buyPriceValue = parseFloat(buy_price);
    if (isNaN(buyPriceValue) || buyPriceValue < 0) {
      return res.status(400).json({ 
        success: false, 
        message: "Buy price tidak valid" 
      });
    }

    // Update buy_price di tabel trx_flight
    const { data, error } = await supabase
      .from('trx_flight')
      .update({ buy_price: buyPriceValue })
      .eq('id', id)
      .select();

    // Cek jika ada error dari Supabase
    if (error) throw error;

    // Jika tidak ada data yang diperbarui (id tidak ditemukan)
    if (!data.length) {
      return res.status(404).json({ 
        success: false, 
        message: "Data transaksi penerbangan tidak ditemukan" 
      });
    }

    // Hitung dan tambahkan profit dalam respons
    const profit = parseFloat(data[0].total_price) - buyPriceValue;

    // Kirim respons sukses
    res.status(200).json({ 
      success: true, 
      message: "Harga beli berhasil diperbarui", 
      data: data[0],
      profit: profit
    });

  } catch (error) {
    // Tangani error
    console.error("Error updating buy price:", error);
    res.status(500).json({ 
      success: false, 
      message: error.message || "Terjadi kesalahan saat memperbarui harga beli"
    });
  }
});

// Delete a flight transaction
app.delete('/flights/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { error } = await supabase.from('trx_flight').delete().eq('id', id);
    if (error) throw error;
    res.json({ success: true, message: 'Flight transaction deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ GET: Ambil semua pemesanan hotel
app.get('/hotels', async (req, res) => {
  const { data, error } = await supabase.from('trx_hotels').select('*');
  if (error) return res.status(400).json({ error: error.message });
  res.json(data);
});

// ✅ GET: Ambil satu pemesanan berdasarkan ID
app.get('/hotels/:id_user', async (req, res) => {
  try {
    const { id_user } = req.params;

    // Ambil semua data transaksi berdasarkan id_user
    const { data, error } = await supabase
      .from('trx_hotels')
      .select('*')
      .eq('id_user', id_user);

    if (error) throw error;

    res.json({ success: true, data }); // Data akan dalam bentuk array
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ POST: Tambah pemesanan hotel
app.post('/hotels', async (req, res) => {
  try {
    // 1. Log request body (untuk debugging)
    console.log('Request body:', JSON.stringify(req.body));
    
    // 2. Validasi input yang diperlukan
    const { 
      id_user, 
      nama_pemesan, 
      nama_hotel, 
      lokasi_hotel, 
      kamar,
      jumlah_tamu, 
      tanggal_checkin, 
      tanggal_checkout, 
      totalharga, 
      nik, 
      contact_phone,
      email,
      status
    } = req.body;
    
    const requiredFields = [
      'id_user', 
      'nama_pemesan', 
      'nama_hotel', 
      'lokasi_hotel', 
      'kamar',
      'tanggal_checkin', 
      'tanggal_checkout', 
      'nik', 
      'contact_phone',
      'email'
    ];
    
    const missingFields = requiredFields.filter(field => !req.body[field]);
    
    if (missingFields.length > 0) {
      console.error(`Missing required fields: ${missingFields.join(', ')}`);
      return res.status(400).json({
        success: false,
        message: `Missing required fields: ${missingFields.join(', ')}`
      });
    }
    
    // 3. Data preprocessing sebelum insert
    // Ubah totalharga dari string ke numerik jika perlu
    let processedTotalHarga = totalharga;
    if (typeof totalharga === 'string') {
      // Hapus format currency seperti "Rp" dan ribuan separator
      processedTotalHarga = totalharga.replace(/[^\d.-]/g, '');
    }
    
    // 4. Insert ke database dengan error handling yang lebih baik
    const { data, error } = await supabase.from('trx_hotels').insert([
      { 
        id_user, 
        nama_pemesan, 
        nama_hotel, 
        lokasi_hotel, 
        kamar,
        jumlah_tamu: jumlah_tamu || 1, // Default jika tidak ada
        tanggal_checkin, 
        tanggal_checkout, 
        totalharga: processedTotalHarga, 
        status_approval: status || 'Menunggu Persetujuan', 
        nik, 
        contact_phone,
        email,
        created_at: new Date().toISOString() // Tambahkan timestamp
      }
    ]).select();
    
    // 5. Detail error logging dan handling
    if (error) {
      console.error('Supabase error:', error);
      return res.status(400).json({ 
        success: false,
        message: 'Database error', 
        error: error.message,
        details: error.details, 
        hint: error.hint
      });
    }
    
    // 6. Success response yang lebih informatif
    return res.status(201).json({
      success: true,
      message: 'Hotel booking created successfully',
      data: data[0] || data
    });
    
  } catch (err) {
    // 7. Catch semua error yang tidak tertangkap
    console.error('Unexpected error:', err);
    return res.status(500).json({
      success: false,
      message: 'Server error',
      error: err.message
    });
  }
});
// ✅ PUT: Update status approval pemesanan
app.put('/hotels/:id/status', async (req, res) => {
  try {
    const { id } = req.params; // Ambil id_user dari URL
    const { status_approval } = req.body; // Ambil status_approval dari body request

    // Validasi input
    if (!status_approval) {
      return res.status(400).json({ success: false, message: "Status approval harus diisi" });
    }

    // Update status_approval di tabel trx_hotels
    const { data, error } = await supabase
      .from('trx_hotels')
      .update({ status_approval })
      .eq('id', id)
      .select();

    // Cek jika ada error dari Supabase
    if (error) throw error;

    // Jika tidak ada data yang diperbarui (id_user tidak ditemukan)
    if (!data.length) {
      return res.status(404).json({ success: false, message: "User tidak ditemukan atau tidak ada pemesanan hotel" });
    }

    res.status(200).json({ success: true, message: "Status approval berhasil diperbarui", data });

  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});


// Route handler khusus untuk memperbarui harga beli (buy_price) pada pemesanan hotel
app.put('/hotels/:id/buy-price', async (req, res) => {
  try {
    const { id } = req.params; // Ambil id dari URL
    const { buy_price } = req.body; // Ambil buy_price dari body request

    // Validasi input buy_price
    if (buy_price === undefined) {
      return res.status(400).json({ 
        success: false, 
        message: "Buy price harus diisi" 
      });
    }

    // Validasi nilai buy_price
    const buyPriceValue = parseFloat(buy_price);
    if (isNaN(buyPriceValue) || buyPriceValue < 0) {
      return res.status(400).json({ 
        success: false, 
        message: "Buy price tidak valid" 
      });
    }

    // Update buy_price di tabel trx_hotels
    const { data, error } = await supabase
      .from('trx_hotels')
      .update({ buy_price: buyPriceValue })
      .eq('id', id)
      .select();

    // Cek jika ada error dari Supabase
    if (error) throw error;

    // Jika tidak ada data yang diperbarui (id tidak ditemukan)
    if (!data.length) {
      return res.status(404).json({ 
        success: false, 
        message: "Data pemesanan hotel tidak ditemukan" 
      });
    }

    // Hitung dan tambahkan profit dalam respons
    // Asumsikan total_price adalah field yang berisi harga total pemesanan hotel
    const profit = parseFloat(data[0].total_price || data[0].price) - buyPriceValue;

    // Kirim respons sukses
    res.status(200).json({ 
      success: true, 
      message: "Harga beli berhasil diperbarui", 
      data: data[0],
      profit: profit
    });

  } catch (error) {
    // Tangani error
    console.error("Error updating buy price:", error);
    res.status(500).json({ 
      success: false, 
      message: error.message || "Terjadi kesalahan saat memperbarui harga beli"
    });
  }
});


// ✅ DELETE: Hapus pemesanan hotel
app.delete('/hotels/:id', async (req, res) => {
  const { id } = req.params;
  const { error } = await supabase.from('trx_hotels').delete().eq('id', id);
  if (error) return res.status(400).json({ error: error.message });
  res.json({ message: 'Data berhasil dihapus' });
});




// Endpoint Login
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;

  // Ambil user berdasarkan email
  const { data: user, error } = await supabase
    .from('user_jaldin')
    .select('id, email, password, nama_lengkap, phone')
    .eq('email', email)
    .single();

  if (!user) {
    return res.status(404).json({ message: 'User tidak ditemukan' });
  }

  // Bandingkan password secara langsung (karena masih plain text)
  if (password !== user.password) {
    return res.status(401).json({ message: 'Password salah' });
  }

  const token = jwt.sign(
    { id: user.id, email: user.email },
    SECRET_KEY,
    { expiresIn: '1d' }
  );

  // Kirim response lengkap
  res.json({
    message: 'Login berhasil',
    token,
    user, // Mengirim data user dalam response
  });
});

app.get('/profile_jaldin', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('user_jaldin')
      .select(`
        id, 
        nama_lengkap, 
        email, 
        phone,
        profile_jaldin(*)
      `);

    if (error) throw error;

    res.status(200).json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});



app.get('/profile/:id_user', async (req, res) => {
  const { id_user } = req.params;
  const { data, error } = await supabase
      .from('profile_jaldin')
      .select('*')
      .eq('id_user', id_user)
      .single();

  if (error) return res.status(400).json({ message: 'Gagal mengambil data', error });
  res.json(data);
});

// 🔹 GET Semua Profile (Opsional)
app.get('/profiles', async (req, res) => {
  const { data, error } = await supabase.from('profile_jaldin').select('*');

  if (error) return res.status(400).json({ message: 'Gagal mengambil data', error });
  res.json(data);
});

// 🔹 UPDATE Profile
app.put('/profile/:id_user', async (req, res) => {
  const { id_user } = req.params;
  const { nama_lengkap, jabatan, nik, tanggal_lahir, jenis_kelamin } = req.body;

  const { data, error } = await supabase
      .from('profile_jaldin')
      .update({ nama_lengkap, jabatan, nik, tanggal_lahir, jenis_kelamin })
      .eq('id_user', id_user);

  if (error) return res.status(400).json({ message: 'Gagal update data', error });
  res.json({ message: 'Profile berhasil diperbarui', data });
});


app.post("/webhook/tally", (req, res) => {
  console.log("Data dari Tally:", req.body);

  // Lakukan sesuatu dengan data (misalnya simpan ke database)
  res.status(200).json({ message: "Data diterima!" });
});



// Endpoint Webhook untuk menerima pesan dari Chatwoot
app.post("/webhook", async (req, res) => {
  const { contact, message } = req.body;

  if (!contact || !message) {
      return res.status(400).json({ error: "Data tidak valid" });
  }

  const recipient = contact.phone_number + "@s.whatsapp.net";

  console.log(`📤 Mengirim pesan ke ${recipient}: ${message}`);

  try {
      await sock.sendMessage(recipient, { text: message });
      res.json({ success: true, message: "Pesan terkirim ke WhatsApp" });
  } catch (err) {
      console.error("❌ Gagal mengirim pesan:", err);
      res.status(500).json({ error: "Gagal mengirim pesan" });
  }
});


app.get('/api/payment/:paymentId', async (req, res) => {
  try {
    const response = await axios.get(
      `https://api.midtrans.com/v2/${req.params.paymentId}/status`,
      {
        headers: {
          Authorization: `Basic ${Buffer.from(`${MIDTRANS_SERVER_KEY}:`).toString('base64')}`
        }
      }
    );
    res.json(response.data);
    console.log('respay', response.data);
    
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


//PROD
const IPAYMU_VA = '1179005183013667'; // Production VA
const IPAYMU_API_KEY = '4B37DA86-79D1-4FF3-9D8D-27B20AC2DC5C'; // Production API Key
const IPAYMU_BASE_URL = 'https://my.ipaymu.com/api/v2'; // Production URL


// const IPAYMU_VA = '0000005179921052'; // Production VA
// const IPAYMU_API_KEY = 'SANDBOX393D4EE2-3EAA-431B-9B00-488CF7FC188C'; // Production API Key
// const IPAYMU_BASE_URL = 'https://sandbox.ipaymu.com/api/v2'; // Production URL

//TOMASPROD

const IPAYMU_VA1 = '1179005179921052'; // Production VA
const IPAYMU_API_KEY1 = 'DBB33D5B-3080-415B-A16D-52AA5707B478'; // Production API Key
const IPAYMU_BASE_URL1 = 'https://my.ipaymu.com/api/v2'; // Production URL


//SANDBOX
const IPAYMU_VASB = '0000005179921052'; // Production VA
const IPAYMU_API_KEYSB = 'SANDBOX393D4EE2-3EAA-431B-9B00-488CF7FC188C'; // Production API Key
const IPAYMU_BASE_URLSB = 'https://sandbox.ipaymu.com/api/v2'; // Production URL



// Generate HMAC-SHA256 signature for iPaymu
const generateSignature = (body, method = 'POST') => {
  // Convert body to JSON string
  const bodyString = JSON.stringify(body);
  	
  // Create SHA256 hash of body
  const bodyHash = CryptoJS.SHA256(bodyString).toString(CryptoJS.enc.Hex).toLowerCase();
  
  // Create string to sign
  const stringToSign = `${method}:${IPAYMU_VA}:${bodyHash}:${IPAYMU_API_KEY}`;
  
  // Create HMAC-SHA256 signature
  const signature = CryptoJS.HmacSHA256(stringToSign, IPAYMU_API_KEY).toString(CryptoJS.enc.Hex);
  
  return signature;
};

const generateSignatureTomas = (body, method = 'POST') => {
  // Convert body to JSON string
  const bodyString = JSON.stringify(body);
  
  // Create SHA256 hash of body
  const bodyHash = CryptoJS.SHA256(bodyString).toString(CryptoJS.enc.Hex).toLowerCase();
  
  // Create string to sign
  const stringToSign = `${method}:${IPAYMU_VA1}:${bodyHash}:${IPAYMU_API_KEY1}`;
  
  // Create HMAC-SHA256 signature
  const signature = CryptoJS.HmacSHA256(stringToSign, IPAYMU_API_KEY1).toString(CryptoJS.enc.Hex);
  
  return signature;
};

const generateSignatureSB = (body, method = 'POST') => {
  // Convert body to JSON string
  const bodyString = JSON.stringify(body);
  
  // Create SHA256 hash of body
  const bodyHash = CryptoJS.SHA256(bodyString).toString(CryptoJS.enc.Hex).toLowerCase();
  
  // Create string to sign
  const stringToSign = `${method}:${IPAYMU_VASB}:${bodyHash}:${IPAYMU_API_KEYSB}`;
  
  // Create HMAC-SHA256 signature
  const signature = CryptoJS.HmacSHA256(stringToSign, IPAYMU_API_KEYSB).toString(CryptoJS.enc.Hex);
  
  return signature;
};

// Create QRIS transaction endpoint
app.post('/payment/create-qris', async (req, res) => {
  try {
    const {
      amount,
      name,
      email,
      phone,
      productName,
      orderId = `INV-${Date.now()}`,
      user_id
    } = req.body;

    console.log();
    
    // Validate required fields
    if (!amount || !name || !phone) {
      return res.status(400).json({
        status: 'error',
        message: 'Missing required fields: amount, name, and phone are required'
      });
    }

    // Prepare payload for iPaymu
    const payload = {
      account: IPAYMU_VA,
      name: name,
      email: email || `${phone}@email.com`, // Fallback if email not provided
      phone: phone,
      amount: parseFloat(amount),
      paymentMethod: 'qris',
      paymentChannel: 'qris', 
      orderNumber: orderId,
      notifyUrl: 'https://ygtechdev.my.id/api/ipaymu-callback',
      description: `Pembayaran untuk ${productName || 'Top Up Saldo'}`,
      expired: 24,
      referenceId: orderId
    };

    // Generate signature
    const signature = generateSignature(payload);
    const timestamp = new Date().toISOString();

    // Make request to iPaymu API
    const response = await axios.post(
      `${IPAYMU_BASE_URL}/payment/direct`,
      payload,
      {
        headers: {
          'Content-Type': 'application/json',
          'va': IPAYMU_VA,
          'signature': signature,
          'timestamp': timestamp
        }
      }
    );

    // Check if the request was successful
    if (response.data.Status === 200) {
      // Store transaction in your database
      const transactionData = {
        transaction_id: response.data.Data.TransactionId,
        amount: amount,
        order_id: orderId,
        product_name: productName || 'Top Up Saldo',
        buyer_name: name,
        buyer_email: email || '',
        buyer_phone: phone,
        type: 'topup',
        user_id: user_id,
        status: 'pending',
        payment_method: 'qris',
        qr_string: response.data.Data.QrString,
        expired_at: response.data.Data.Expired || null
      };

      // Here you would typically save the transaction to your database
      // const savedTransaction = await Transaction.create(transactionData);

      // Return success response with QRIS data
      return res.status(200).json({
        status: 'success',
        message: 'QRIS payment created successfully',
        data: {
          qrisData: response.data.Data,
          transaction: transactionData
        }
      });
    } else {
      return res.status(400).json({
        status: 'error',
        message: response.data.Message || 'Failed to create QRIS payment',
        data: response.data
      });
    }
  } catch (error) {
    console.error('Error creating QRIS payment:', error);
    
    return res.status(500).json({
      status: 'error',
      message: 'An error occurred while creating the QRIS payment',
      error: error.response ? error.response.data : error.message
    });
  }
});

// Check payment status endpoint
app.post('/payment/check-status', async (req, res) => {
  try {
    const { transactionId } = req.body;

    if (!transactionId) {
      return res.status(400).json({
        status: 'error',
        message: 'Transaction ID is required'
      });
    }

    const payload = {
      transactionId: transactionId
    };

    const signature = generateSignature(payload);
    const timestamp = new Date().toISOString();

    const response = await axios.post(
      `${IPAYMU_BASE_URL}/transaction`,
      payload,
      {
        headers: {
          'Content-Type': 'application/json',
          'va': IPAYMU_VA,
          'signature': signature,
          'timestamp': timestamp
        }
      }
    );

    if (response.data.Status === 200) {
      // Here you would typically update the transaction status in your database
      // const updatedTransaction = await Transaction.findOneAndUpdate(
      //   { transaction_id: transactionId },
      //   { status: response.data.Data },
      //   { new: true }
      // );

      return res.status(200).json({
        status: 'success',
        message: 'Payment status retrieved successfully',
        data: {
          paymentStatus: response.data.Data
        }
      });
    } else {
      return res.status(400).json({
        status: 'error',
        message: response.data.Message || 'Failed to retrieve payment status',
        data: response.data
      });
    }
  } catch (error) {
    console.error('Error checking payment status:', error.response);
    
    return res.status(500).json({
      status: 'error',
      message: 'An error occurred while checking the payment status',
      error: error.response ? error.response.data : error.message
    });
  }
});

// Create QRIS transaction endpoint
app.post('/payment/create-qris-sb', async (req, res) => {
  try {
    const {
      amount,
      name,
      email,
      phone,
      productName,
      orderId = `INV-${Date.now()}`,
      user_id
    } = req.body;

    console.log();
    
    // Validate required fields
    if (!amount || !name || !phone) {
      return res.status(400).json({
        status: 'error',
        message: 'Missing required fields: amount, name, and phone are required'
      });
    }

    // Prepare payload for iPaymu
    const payload = {
      account: IPAYMU_VASB,
      name: name,
      email: email || `${phone}@email.com`, // Fallback if email not provided
      phone: phone,
      amount: parseFloat(amount),
      paymentMethod: 'qris',
      paymentChannel: 'qris', 
      orderNumber: orderId,
      notifyUrl: 'https://ygtechdev.my.id/api/ipaymu-callback',
      description: `Pembayaran untuk ${productName || 'Top Up Saldo'}`,
      expired: 24,
      referenceId: orderId
    };

    // Generate signature
    const signature = generateSignatureSB(payload);
    const timestamp = new Date().toISOString();

    // Make request to iPaymu API
    const response = await axios.post(
      `${IPAYMU_BASE_URLSB}/payment/direct`,
      payload,
      {
        headers: {
          'Content-Type': 'application/json',
          'va': IPAYMU_VASB,
          'signature': signature,
          'timestamp': timestamp
        }
      }
    );

    // Check if the request was successful
    if (response.data.Status === 200) {
      // Store transaction in your database
      const transactionData = {
        transaction_id: response.data.Data.TransactionId,
        amount: amount,
        order_id: orderId,
        product_name: productName || 'Top Up Saldo',
        buyer_name: name,
        buyer_email: email || '',
        buyer_phone: phone,
        type: 'topup',
        user_id: user_id,
        status: 'pending',
        payment_method: 'qris',
        qr_string: response.data.Data.QrString,
        expired_at: response.data.Data.Expired || null
      };

      // Here you would typically save the transaction to your database
      // const savedTransaction = await Transaction.create(transactionData);

      // Return success response with QRIS data
      return res.status(200).json({
        status: 'success',
        message: 'QRIS payment created successfully',
        data: {
          qrisData: response.data.Data,
          transaction: transactionData
        }
      });
    } else {
      return res.status(400).json({
        status: 'error',
        message: response.data.Message || 'Failed to create QRIS payment',
        data: response.data
      });
    }
  } catch (error) {
    console.error('Error creating QRIS payment:', error);
    
    return res.status(500).json({
      status: 'error',
      message: 'An error occurred while creating the QRIS payment',
      error: error.response ? error.response.data : error.message
    });
  }
});

// Check payment status endpoint
app.post('/payment/check-status-sb', async (req, res) => {
  try {
    const { transactionId } = req.body;

    if (!transactionId) {
      return res.status(400).json({
        status: 'error',
        message: 'Transaction ID is required'
      });
    }

    const payload = {
      transactionId: transactionId
    };

    const signature = generateSignatureSB(payload);
    const timestamp = new Date().toISOString();

    const response = await axios.post(
      `${IPAYMU_BASE_URLSB}/transaction`,
      payload,
      {
        headers: {
          'Content-Type': 'application/json',
          'va': IPAYMU_VASB,
          'signature': signature,
          'timestamp': timestamp
        }
      }
    );

    if (response.data.Status === 200) {
      // Here you would typically update the transaction status in your database
      // const updatedTransaction = await Transaction.findOneAndUpdate(
      //   { transaction_id: transactionId },
      //   { status: response.data.Data },
      //   { new: true }
      // );

      return res.status(200).json({
        status: 'success',
        message: 'Payment status retrieved successfully',
        data: {
          paymentStatus: response.data.Data
        }
      });
    } else {
      return res.status(400).json({
        status: 'error',
        message: response.data.Message || 'Failed to retrieve payment status',
        data: response.data
      });
    }
  } catch (error) {
    console.error('Error checking payment status:', error.response);
    
    return res.status(500).json({
      status: 'error',
      message: 'An error occurred while checking the payment status',
      error: error.response ? error.response.data : error.message
    });
  }
});


// Endpoint untuk mengirim notifikasi OneSignal
app.post('/api/send-onesignal-notification', async (req, res) => {
  try {
    const { 
      title, 
      message, 
      included_segments = ['All'], 
      target_channel = 'push',
      additional_data = {} 
    } = req.body;

    // Validasi input
    if (!title || !message) {
      return res.status(400).json({
        status: 'error',
        message: 'Title and message are required'
      });
    }

    // Konfigurasi OneSignal
    const url = 'https://api.onesignal.com/notifications';
    const options = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Key os_v2_app_5ypbfev6mrfrzifryanv4vgheopewy3bcw3euyfrennpxsqdpyu37lhupryyc3kaloo4aavbnnj2pa25bapd2mcyjifxdvrqkv3ic3y'
      },
      body: JSON.stringify({
        app_id: 'ee1e1292-be64-4b1c-a0b1-c01b5e54c723',
        contents: {
          en: message,
          id: message
        },
        headings: {
          en: title,
          id: title
        },
        included_segments: included_segments,
        target_channel: target_channel,
        data: additional_data
      })
    };

    // Kirim request ke OneSignal
    const response = await fetch(url, options);
    const result = await response.json();

    // Log hasil
    console.log('OneSignal Notification Result:', result);

    // Cek apakah notifikasi berhasil dikirim
    if (result.recipients && result.recipients > 0) {
      res.status(200).json({
        status: 'success',
        message: 'Notification sent successfully',
        details: result
      });
    } else {
      res.status(400).json({
        status: 'error',
        message: 'Failed to send notification',
        details: result
      });
    }
  } catch (error) {
    console.error('Error sending OneSignal notification:', error);
    res.status(500).json({
      status: 'error',
      message: 'Internal server error while sending notification',
      error: error.message
    });
  }
});


app.post('/payment/create-qris-tomas', async (req, res) => {
  try {
    // MAINTENANCE MODE - Temporary disable iPaymu integration
    console.error('QRIS Payment Service - Currently under maintenance');
    console.log('Request received:', {
      amount: req.body.amount,
      name: req.body.name,
      phone: req.body.phone,
      user_id: req.body.user_id,
      timestamp: new Date().toISOString()
    });

    return res.status(503).json({
      status: 'maintenance',
      message: 'Layanan pembayaran QRIS sedang dalam pemeliharaan. Silakan coba beberapa saat lagi.',
      maintenance: true,
      estimated_completion: '2-3 jam kedepan'
    });

    /* ORIGINAL CODE - COMMENTED OUT FOR MAINTENANCE
    const {
      amount,
      name,
      email,
      phone,
      productName,
      orderId = `INV-${Date.now()}`,
      user_id
    } = req.body;

    // Validate required fields
    if (!amount || !name || !phone) {
      return res.status(400).json({
        status: 'error',
        message: 'Missing required fields: amount, name, and phone are required'
      });
    }

    // Prepare payload for iPaymu
    const payload = {
      account: IPAYMU_VA1,
      name: name,
      email: email || `${phone}@email.com`, // Fallback if email not provided
      phone: phone,
      amount: parseFloat(amount),
      paymentMethod: 'qris',
      paymentChannel: 'qris', 
      orderNumber: orderId,
      notifyUrl: 'https://ygtechdev.my.id/api/ipaymu-callback-tomas',
      description: `Pembayaran untuk ${productName || 'Top Up Saldo'}`,
      expired: 24,
      referenceId: orderId
    };

    // Generate signature
    const signature = generateSignatureTomas(payload);
    const timestamp = new Date().toISOString();

    // Make request to iPaymu API
    const response = await axios.post(
      `${IPAYMU_BASE_URL1}/payment/direct`,
      payload,
      {
        headers: {
          'Content-Type': 'application/json',
          'va': IPAYMU_VA1,
          'signature': signature,
          'timestamp': timestamp
        }
      }
    );

    // Check if the request was successful
    if (response.data.Status === 200) {
      // Store transaction in your database
      const transactionData = {
        transaction_id: response.data.Data.TransactionId,
        amount: amount,
        order_id: orderId,
        product_name: productName || 'Top Up Saldo',
        buyer_name: name,
        buyer_email: email || '',
        buyer_phone: phone,
        type: 'topup',
        user_id: user_id,
        status: 'pending',
        payment_method: 'qris',
        qr_string: response.data.Data.QrString,
        expired_at: response.data.Data.Expired || null
      };

      // Here you would typically save the transaction to your database
      // const savedTransaction = await Transaction.create(transactionData);

      // Return success response with QRIS data
      return res.status(200).json({
        status: 'success',
        message: 'QRIS payment created successfully',
        data: {
          qrisData: response.data.Data,
          transaction: transactionData
        }
      });
    } else {
      return res.status(400).json({
        status: 'error',
        message: response.data.Message || 'Failed to create QRIS payment',
        data: response.data
      });
    }
    */
  } catch (error) {
    console.error('Error in QRIS payment endpoint (maintenance mode):', error);
    
    return res.status(503).json({
      status: 'maintenance',
      message: 'Layanan pembayaran QRIS sedang dalam pemeliharaan. Silakan coba beberapa saat lagi.',
      maintenance: true,
      error: 'Service temporarily unavailable'
    });
  }
});

app.post('/payment/create-retail-payment', async (req, res) => {
  try {
    // MAINTENANCE MODE - Temporary disable iPaymu integration
    console.error('Retail Payment Service - Currently under maintenance');
    console.log('Request received:', {
      amount: req.body.amount,
      name: req.body.name,
      phone: req.body.phone,
      user_id: req.body.user_id,
      paymentChannel: req.body.paymentChannel,
      timestamp: new Date().toISOString()
    });

    return res.status(503).json({
      status: 'maintenance',
      message: 'Layanan pembayaran retail (Alfamart/Indomaret) sedang dalam pemeliharaan. Silakan coba beberapa saat lagi.',
      maintenance: true,
      estimated_completion: '2-3 jam kedepan'
    });

    /* ORIGINAL CODE - COMMENTED OUT FOR MAINTENANCE
    const {
      amount,
      name,
      email,
      phone,
      productName,
      orderId = `INV-${Date.now()}`,
      user_id,
      paymentChannel // 'alfamart', 'indomaret', etc.
    } = req.body;

    // Validate required fields
    if (!amount || !name || !phone || !paymentChannel) {
      return res.status(400).json({
        status: 'error',
        message: 'Missing required fields: amount, name, phone, and paymentChannel are required'
      });
    }

    // Validate payment channel
    const validChannels = ['alfamart', 'indomaret', 'alfa'];
    if (!validChannels.includes(paymentChannel.toLowerCase())) {
      return res.status(400).json({
        status: 'error',
        message: `Invalid payment channel. Supported channels: ${validChannels.join(', ')}`
      });
    }

    // Prepare payload for iPaymu
    const payload = {
      account: IPAYMU_VA1,
      name: name,
      email: email || `${phone}@email.com`, // Fallback if email not provided
      phone: phone,
      amount: parseFloat(amount),
      paymentMethod: 'cstore',
      paymentChannel: paymentChannel.toLowerCase(),
      orderNumber: orderId,
      notifyUrl: 'https://ygtechdev.my.id/api/ipaymu-callback-tomas',
      description: `Pembayaran untuk ${productName || 'Top Up Saldo'} via ${paymentChannel}`,
      expired: 24,
      referenceId: orderId
    };

    // Generate signature
    const signature = generateSignatureTomas(payload);
    const timestamp = new Date().toISOString();

    // Make request to iPaymu API
    const response = await axios.post(
      `${IPAYMU_BASE_URL1}/payment/direct`,
      payload,
      {
        headers: {
          'Content-Type': 'application/json',
          'va': IPAYMU_VA1,
          'signature': signature,
          'timestamp': timestamp
        }
      }
    );

    // Check if the request was successful
    if (response.data.Status === 200) {
      // Get payment code from response
      const paymentCode = response.data.Data.PaymentNo || response.data.Data.PaymentCode;
      
      // Store transaction in your database
      const transactionData = {
        transaction_id: response.data.Data.TransactionId,
        amount: amount,
        order_id: orderId,
        product_name: productName || 'Top Up Saldo',
        buyer_name: name,
        buyer_email: email || '',
        buyer_phone: phone,
        type: 'topup',
        user_id: user_id,
        status: 'pending',
        payment_method: 'cstore',
        payment_channel: paymentChannel,
        payment_code: paymentCode,
        expired_at: response.data.Data.Expired || null
      };

      // Here you would typically save the transaction to your database
      // const savedTransaction = await Transaction.create(transactionData);

      // Return success response with payment data
      return res.status(200).json({
        status: 'success',
        message: `${paymentChannel.toUpperCase()} payment created successfully`,
        data: {
          paymentData: {
            paymentCode: paymentCode,
            amount: amount,
            fee: response.data.Data.Fee || 0,
            total: response.data.Data.Total || amount,
            expired: response.data.Data.Expired,
            instructions: getPaymentInstructions(paymentChannel, paymentCode)
          },
          transaction: transactionData
        }
      });
    } else {
      return res.status(400).json({
        status: 'error',
        message: response.data.Message || `Failed to create ${paymentChannel} payment`,
        data: response.data
      });
    }
    */
  } catch (error) {
    console.error('Error in retail payment endpoint (maintenance mode):', error);
    
    return res.status(503).json({
      status: 'maintenance',
      message: 'Layanan pembayaran retail (Alfamart/Indomaret) sedang dalam pemeliharaan. Silakan coba beberapa saat lagi.',
      maintenance: true,
      error: 'Service temporarily unavailable'
    });
  }
});

// Helper function to provide payment instructions based on the payment channel
function getPaymentInstructions(channel, code) {
  const instructions = {
    alfamart: [
      "Kunjungi gerai Alfamart/Alfamidi/Dan+Dan terdekat",
      `Sampaikan ke kasir bahwa ingin melakukan pembayaran PLASAMAL dengan kode: ${code}`,
      "Bayar sesuai jumlah yang ditampilkan di layar kasir",
      "Simpan bukti pembayaran yang diberikan oleh kasir",
      "Pembayaran akan diverifikasi secara otomatis"
    ],
    alfa: [
      "Kunjungi gerai Alfamart/Alfamidi/Dan+Dan terdekat",
      `Sampaikan ke kasir bahwa ingin melakukan pembayaran PLASAMAL dengan kode: ${code}`,
      "Bayar sesuai jumlah yang ditampilkan di layar kasir",
      "Simpan bukti pembayaran yang diberikan oleh kasir",
      "Pembayaran akan diverifikasi secara otomatis"
    ],
    indomaret: [
      "Kunjungi gerai Indomaret terdekat",
      `Sampaikan ke kasir bahwa ingin melakukan pembayaran LINKITA dengan kode: ${code}`,
      "Bayar sesuai jumlah yang ditampilkan di layar kasir",
      "Simpan bukti pembayaran yang diberikan oleh kasir",
      "Pembayaran akan diverifikasi secara otomatis"
    ]
  };

  return instructions[channel.toLowerCase()] || [
    `Silakan bayar dengan kode: ${code} di gerai yang tersedia`,
    "Simpan bukti pembayaran dari kasir",
    "Pembayaran akan diproses dalam waktu 5-10 menit"
  ];
}
// Check payment status endpoint
app.post('/payment/check-status-tomas', async (req, res) => {
  try {
    const { transactionId } = req.body;

    if (!transactionId) {
      return res.status(400).json({
        status: 'error',
        message: 'Transaction ID is required'
      });
    }

    const payload = {
      transactionId: transactionId
    };

    const signature = generateSignatureTomas(payload);
    const timestamp = new Date().toISOString();

    const response = await axios.post(
      `${IPAYMU_BASE_URL1}/transaction`,
      payload,
      {
        headers: {
          'Content-Type': 'application/json',
          'va': IPAYMU_VA1,
          'signature': signature,
          'timestamp': timestamp
        }
      }
    );

    if (response.data.Status === 200) {
      // Here you would typically update the transaction status in your database
      // const updatedTransaction = await Transaction.findOneAndUpdate(
      //   { transaction_id: transactionId },
      //   { status: response.data.Data },
      //   { new: true }
      // );

      return res.status(200).json({
        status: 'success',
        message: 'Payment status retrieved successfully',
        data: {
          paymentStatus: response.data.Data
        }
      });
    } else {
      return res.status(400).json({
        status: 'error',
        message: response.data.Message || 'Failed to retrieve payment status',
        data: response.data
      });
    }
  } catch (error) {
    console.error('Error checking payment status:', error.response);
    
    return res.status(500).json({
      status: 'error',
      message: 'An error occurred while checking the payment status',
      error: error.response ? error.response.data : error.message
    });
  }
});

/**
 * API ENDPOINT UNTUK CALLBACK IPAYMU
 * 
 * Endpoint ini digunakan untuk menerima notifikasi callback dari iPAYMU
 * setelah pembayaran berhasil atau gagal.
 */

// Handler untuk callback iPAYMU
app.post('/api/ipaymu-callback', async (req, res) => {
  try {
    // 1. Log data callback yang diterima (untuk debugging)
    console.log('Callback iPaymu diterima:', req.body);
    
    // 2. Ambil data penting dari body
    const {
      trx_id,          // ID transaksi dari iPAYMU
      reference_id,    // ID referensi dari sistem Anda
      status,          // Status pembayaran (berhasil/gagal)
      status_code,     // Kode status
      amount,          // Jumlah pembayaran
      payment_method,  // Metode pembayaran
      payment_channel, // Channel pembayaran
      paid_at          // Waktu pembayaran
    } = req.body;
    
    // 3. Validasi data yang masuk
    if (!trx_id || !reference_id || !status) {
      console.error('Data callback iPAYMU tidak lengkap:', req.body);
      return res.status(400).json({
        status: 'error',
        message: 'Data callback tidak lengkap'
      });
    }

    // 4. Validasi signature (opsional, sangat direkomendasikan untuk keamanan)
    // Implementasi validasi signature sesuai dokumentasi iPAYMU
    // ...
    
    // 5. Cek apakah transaksi sudah ada di database
    const { data: existingTransaction, error: findError } = await supabase
      .from('payment_transactions')
      .select('id, status')
      .eq('reference_id', reference_id)
      .single();
    
    if (findError && findError.code !== 'PGRST116') { // PGRST116 = not found
      throw new Error(`Error saat memeriksa transaksi: ${findError.message}`);
    }
    
    // Konversi status iPAYMU ke status sistem kita
    const mappedStatus = mapIpaymuStatus(status, status_code);

    // 6. Jika transaksi sudah ada, update statusnya
    if (existingTransaction) {
      // Hindari update yang tidak perlu (jika status sudah final)
      if (existingTransaction.status === 'completed' || existingTransaction.status === 'failed') {
        console.log(`Transaksi ${reference_id} sudah memiliki status final: ${existingTransaction.status}`);
        return res.status(200).json({
          status: 'success',
          message: `Status transaksi sudah final: ${existingTransaction.status}`
        });
      }
      
      // Update status transaksi
      const { data: updatedTransaction, error: updateError } = await supabase
        .from('payment_transactions')
        .update({
          status: mappedStatus,
          ipaymu_trx_id: trx_id,
          payment_method: payment_method,
          payment_channel: payment_channel,
          paid_at: paid_at ? new Date(paid_at) : null,
          updated_at: new Date()
        })
        .eq('reference_id', reference_id)
        .select()
        .single();
      
      if (updateError) {
        throw new Error(`Error saat mengupdate transaksi: ${updateError.message}`);
      }

      // 7. Jika pembayaran berhasil, update saldo user
      if (mappedStatus === 'completed') {
        await updateUserBalance(updatedTransaction);
      }
      
      console.log(`Transaksi ${reference_id} berhasil diupdate ke status: ${mappedStatus}`);
    } else {
      // 8. Jika transaksi belum ada, buat transaksi baru (jarang terjadi)
      console.warn(`Transaksi dengan reference_id ${reference_id} tidak ditemukan di database.`);
      
      // Ambil user_id dari reference_id jika formatnya sesuai
      const user_id = extractUserIdFromReference(reference_id);
      
      if (!user_id) {
        return res.status(400).json({
          status: 'error',
          message: 'Format reference_id tidak valid'
        });
      }
      
      // Buat transaksi baru
      const { error: insertError } = await supabase
        .from('payment_transactions')
        .insert({
          user_id: user_id,
          reference_id: reference_id,
          ipaymu_trx_id: trx_id,
          amount: amount,
          status: mappedStatus,
          payment_method: payment_method,
          payment_channel: payment_channel,
          paid_at: paid_at ? new Date(paid_at) : null,
          created_at: new Date(),
          updated_at: new Date()
        });
      
      if (insertError) {
        throw new Error(`Error saat membuat transaksi baru: ${insertError.message}`);
      }
      
      console.log(`Transaksi baru dibuat untuk reference_id ${reference_id}`);
    }
    
    // 9. Kirim response success ke iPAYMU
    return res.status(200).json({
      status: 'success',
      message: 'Callback berhasil diproses'
    });
    
  } catch (error) {
    console.error('Error saat memproses callback iPAYMU:', error);
    
    // Tetap kirim status 200 agar iPAYMU tidak mengirim callback berulang kali
    return res.status(200).json({
      status: 'error',
      message: 'Terjadi kesalahan saat memproses callback',
      error: error.message
    });
  }
});

// WEBHOOK LENGKAP DENGAN PENYIMPANAN DATABASE
// Ganti webhook yang ada dengan ini:

// Middleware untuk capture raw body (tetap sama)
app.use('/api/ipaymu-callback-tomas', (req, res, next) => {
  let body = '';
  req.setEncoding('utf8');
  
  req.on('data', function(chunk) {
    body += chunk;
  });
  
  req.on('end', function() {
    req.rawBody = body;
    
    // Parse data berdasarkan Content-Type
    if (body) {
      try {
        // Coba JSON dulu
        const jsonData = JSON.parse(body);
        req.parsedBody = jsonData;
        req.dataFormat = 'json';
      } catch (e) {
        // Kalau gagal, parse sebagai form data
        try {
          const urlParams = new URLSearchParams(body);
          const formData = Object.fromEntries(urlParams);
          if (Object.keys(formData).length > 0) {
            req.parsedBody = formData;
            req.dataFormat = 'form';
          }
        } catch (e2) {
          console.error('Failed to parse body:', e2);
        }
      }
    }
    next();
  });
});

// Webhook handler dengan database
app.post('/api/ipaymu-callback-tomas', async (req, res) => {
  // LANGSUNG kirim response untuk mencegah timeout
  res.status(200).json({
    status: 'success',
    message: 'Webhook received and processed',
    timestamp: new Date().toISOString()
  });
  
  try {
    console.log('===== IPAYMU WEBHOOK PROCESSING =====');
    console.log('Timestamp:', new Date().toISOString());
    
    // Gunakan data yang sudah di-parse
    const data = req.parsedBody || req.body || {};
    
    console.log('Data format:', req.dataFormat);
    console.log('Processing data:', JSON.stringify(data, null, 2));
    
    // Extract data sesuai format iPAYMU
    const webhookData = {
      trx_id: data.trx_id,
      reference_id: data.reference_id || data.sid,
      status: data.status,
      status_code: data.status_code,
      amount: data.amount,
      sub_total: data.sub_total,
      total: data.total,
      fee: data.fee,
      paid_off: data.paid_off,
      payment_method: data.via || 'unknown',
      payment_channel: data.channel || data.via || 'unknown',
      paid_at: data.paid_at,
      created_at: data.created_at,
      expired_at: data.expired_at,
      buyer_name: data.buyer_name,
      buyer_email: data.buyer_email,
      buyer_phone: data.buyer_phone,
      settlement_status: data.settlement_status,
      transaction_status_code: data.transaction_status_code,
      system_notes: data.system_notes
    };
    
    console.log('Extracted webhook data:', webhookData);
    
    // Debug status analysis
    debugPaymentStatus(webhookData);
    
    // Validasi data wajib
    if (!webhookData.trx_id || !webhookData.reference_id) {
      console.error('❌ Missing required webhook data:', {
        trx_id: !webhookData.trx_id,
        reference_id: !webhookData.reference_id
      });
      return;
    }
    
    console.log('✅ Required data validation passed');
    
    // Proses database dengan timeout
    await processWebhookDatabase(webhookData);
    
    console.log('✅ Webhook processing completed successfully');
    console.log('=====================================');
    
  } catch (error) {
    console.error('===== WEBHOOK ERROR =====');
    console.error('Error:', error.message);
    console.error('Stack:', error.stack);
    console.error('========================');
  }
});

// Function untuk debug status iPAYMU
function debugPaymentStatus(webhookData) {
  console.log('🔍 DEBUG: Payment Status Analysis');
  console.log('=====================================');
  console.log('Raw status:', webhookData.status);
  console.log('Status code:', webhookData.status_code);
  console.log('Settlement status:', webhookData.settlement_status);
  console.log('Transaction status code:', webhookData.transaction_status_code);
  console.log('Paid off:', webhookData.paid_off);
  console.log('Amount:', webhookData.amount);
  console.log('=====================================');
  
  // Test mapping
  const mapped = mapPaymentStatus(
    webhookData.status, 
    webhookData.status_code, 
    webhookData.settlement_status
  );
  
  console.log('Final mapped status:', mapped);
  console.log('Will trigger success processing:', mapped === 'success');
}

// Function untuk proses database
async function processWebhookDatabase(webhookData) {
  try {
    console.log('🔄 Starting database processing...');
    
    // Timeout untuk operasi database
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Database operation timeout')), 15000);
    });
    
    // 1. Cek apakah transaksi sudah ada
    console.log('🔍 Checking existing transaction...');
    const findPromise = supabaseTomas
      .from('payment_transactions')
      .select('*')
      .eq('order_id', webhookData.reference_id)
      .single();
    
    let existingTransaction;
    try {
      const { data, error } = await Promise.race([findPromise, timeoutPromise]);
      if (error && error.code !== 'PGRST116') {
        throw error;
      }
      existingTransaction = data;
      console.log('Existing transaction found:', !!existingTransaction);
    } catch (findError) {
      console.error('Error finding transaction:', findError);
      throw findError;
    }
    
    // 2. Map status iPAYMU ke status internal dengan settlement_status
    const mappedStatus = mapPaymentStatus(
      webhookData.status, 
      webhookData.status_code, 
      webhookData.settlement_status
    );
    
    console.log('Status mapping:', {
      status: webhookData.status,
      statusCode: webhookData.status_code,
      settlementStatus: webhookData.settlement_status,
      mappedTo: mappedStatus
    });
    
    // 3. Prepare transaction data
    const transactionData = {
      transaction_id: webhookData.trx_id,
      order_id: webhookData.reference_id,
      amount: parseFloat(webhookData.amount || 0),
      sub_total: parseFloat(webhookData.sub_total || 0),
      total: parseFloat(webhookData.total || 0),
      fee: parseFloat(webhookData.fee || 0),
      paid_off: parseFloat(webhookData.paid_off || 0),
      status: mappedStatus,
      payment_method: webhookData.payment_method,
      payment_channel: webhookData.payment_channel,
      buyer_name: webhookData.buyer_name || '',
      buyer_email: webhookData.buyer_email || '',
      buyer_phone: webhookData.buyer_phone || '',
      ipaymu_status: webhookData.status,
      ipaymu_status_code: webhookData.status_code,
      settlement_status: webhookData.settlement_status,
      transaction_status_code: webhookData.transaction_status_code,
      system_notes: webhookData.system_notes,
      paid_at: webhookData.paid_at ? new Date(webhookData.paid_at) : null,
      webhook_received_at: new Date(),
      updated_at: new Date()
    };
    
    // Log detail status untuk debugging
    console.log('📊 Payment status details:', {
      originalStatus: webhookData.status,
      settlementStatus: webhookData.settlement_status,
      finalMappedStatus: mappedStatus,
      willProcessAsSuccess: mappedStatus === 'success'
    });
    
    if (!existingTransaction) {
      // 4a. Insert transaksi baru
      console.log('💾 Creating new transaction...');
      transactionData.created_at = new Date();
      
      const insertPromise = supabaseTomas
        .from('payment_transactions')
        .insert(transactionData)
        .select()
        .single();
      
      const { data: newTransaction, error: insertError } = await Promise.race([
        insertPromise,
        timeoutPromise
      ]);
      
      if (insertError) {
        console.error('Insert error:', insertError);
        throw insertError;
      }
      
      console.log('✅ New transaction created:', newTransaction.id);
      
      // Proses pembayaran sukses jika diperlukan
      if (mappedStatus === 'success') {
        console.log('🎉 Processing as successful payment...');
        await processSuccessfulPayment(webhookData.reference_id, webhookData.amount, webhookData.trx_id);
      } else {
        console.log('⏳ Payment not marked as success, status:', mappedStatus);
      }
      
    } else {
      // 4b. Update transaksi existing
      console.log('🔄 Updating existing transaction...');
      console.log('Previous status:', existingTransaction.status, '-> New status:', mappedStatus);
      
      const updatePromise = supabaseTomas
        .from('payment_transactions')
        .update(transactionData)
        .eq('id', existingTransaction.id)
        .select()
        .single();
      
      const { data: updatedTransaction, error: updateError } = await Promise.race([
        updatePromise,
        timeoutPromise
      ]);
      
      if (updateError) {
        console.error('Update error:', updateError);
        throw updateError;
      }
      
      console.log('✅ Transaction updated:', updatedTransaction.id);
      
      // FIXED: Selalu proses pembayaran jika status success, tidak peduli status sebelumnya
      if (mappedStatus === 'success') {
        console.log('🎉 Payment is successful, processing...');
        
        // Cek apakah saldo sudah diupdate dengan cara cek mitra_transactions
        const checkProcessed = await checkIfPaymentAlreadyProcessed(webhookData.reference_id, webhookData.trx_id);
        
        if (checkProcessed) {
          console.log('ℹ️ Payment already processed based on mitra_transactions check');
        } else {
          console.log('🎉 Processing payment for the first time or retry...');
          await processSuccessfulPayment(webhookData.reference_id, webhookData.amount, webhookData.trx_id);
        }
      } else {
        console.log('⏳ Payment status not success, current status:', mappedStatus);
      }
    }
    
  } catch (error) {
    console.error('❌ Database processing error:', error);
    throw error;
  }
}

// NEW: Function untuk cek apakah payment sudah diproses sebelumnya
async function checkIfPaymentAlreadyProcessed(orderId, transactionId) {
  try {
    console.log('🔍 Checking if payment already processed...');
    
    const { data, error } = await supabaseTomas
      .from('mitra_transactions')
      .select('id, payment_reference, description')
      .or(`payment_reference.eq.${transactionId},description.ilike.%${orderId}%`)
      .eq('transaction_type', 'deposit')
      .eq('status', 'completed');
    
    if (error) {
      console.error('Error checking processed payment:', error);
      return false; // Assume not processed if error
    }
    
    const isProcessed = data && data.length > 0;
    console.log('Payment processed check result:', {
      isProcessed,
      existingRecords: data?.length || 0,
      records: data
    });
    
    return isProcessed;
    
  } catch (error) {
    console.error('Error in checkIfPaymentAlreadyProcessed:', error);
    return false; // Assume not processed if error
  }
}

// Function untuk mapping status dengan perbaikan untuk settlement_status
function mapPaymentStatus(status, statusCode, settlementStatus = null) {
  try {
    console.log('Mapping status:', { status, statusCode, settlementStatus });
    
    // Prioritaskan settlement_status untuk menentukan status berhasil
    if (settlementStatus) {
      switch (settlementStatus.toLowerCase()) {
        case 'unsettle':
        case 'unsettled':
          console.log('✅ Payment successful based on settlement_status: unsettle');
          return 'success';
        case 'settle':
        case 'settled':
          console.log('✅ Payment settled based on settlement_status: settle');
          return 'success';
        case 'failed':
        case 'cancelled':
          return 'failed';
      }
    }
    
    // Fallback ke status utama jika settlement_status tidak ada atau tidak dikenali
    switch (status?.toLowerCase()) {
      case 'berhasil':
      case 'success':
      case 'settlement':
      case 'completed':
      case 'paid':
        return 'success';
      case 'gagal':
      case 'failed':
      case 'cancel':
      case 'cancelled':
        return 'failed';
      case 'pending':
      case 'waiting':
      case 'unpaid':
        return 'pending';
      case 'expired':
      case 'expire':
        return 'expired';
      default:
        console.warn('Unknown payment status:', status, statusCode, settlementStatus);
        return 'unknown';
    }
  } catch (error) {
    console.error('Error mapping payment status:', error);
    return 'unknown';
  }
}

// Enhanced processSuccessfulPayment dengan better error handling
async function processSuccessfulPayment(orderId, amount, transactionId) {
  try {
    console.log('🎉 Processing successful payment...');
    console.log('📊 Payment details:', { orderId, amount, transactionId });
    
    // Timeout untuk operasi ini
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Payment processing timeout')), 15000);
    });
    
    // 1. Cari user_id dari payment_transactions dengan logging detail
    console.log('🔍 Finding user for transaction...');
    const findUserPromise = supabaseTomas
      .from('payment_transactions')
      .select('user_id, buyer_phone, amount, status')
      .eq('order_id', orderId)
      .single();
    
    const { data: transaction, error: findError } = await Promise.race([
      findUserPromise,
      timeoutPromise
    ]);
    
    console.log('💾 Transaction lookup result:', {
      data: transaction,
      error: findError?.message
    });
    
    if (findError || !transaction) {
      console.error('❌ Transaction not found for successful payment:', orderId);
      console.error('❌ Find error:', findError);
      return;
    }
    
    console.log('✅ Found transaction:', {
      user_id: transaction.user_id,
      buyer_phone: transaction.buyer_phone,
      amount: transaction.amount,
      status: transaction.status
    });
    
    let finalUserId = transaction.user_id;
    
    // 2. Jika user_id tidak ada di payment_transactions, cari dari mitra_tomassage
    if (!finalUserId && transaction.buyer_phone) {
      console.log('🔍 No user_id in transaction, searching in mitra_tomassage...');
      console.log('🔍 Looking for buyer_phone:', transaction.buyer_phone);
      
      try {
        const findMitraPromise = supabaseTomas
          .from('mitra_tomassage')
          .select('id, nomor_wa, nama_lengkap')
          .eq('nomor_wa', transaction.buyer_phone)
          .single();
        
        const { data: mitraData, error: mitraError } = await Promise.race([
          findMitraPromise,
          timeoutPromise
        ]);
        
        console.log('💾 Mitra lookup result:', {
          data: mitraData,
          error: mitraError?.message,
          errorCode: mitraError?.code
        });
        
        if (mitraData && !mitraError) {
          finalUserId = mitraData.id;
          console.log('✅ Found mitra user:', {
            mitra_id: mitraData.id,
            name: mitraData.nama_lengkap,
            phone: mitraData.nomor_wa
          });
        } else {
          console.log('❌ Mitra not found with id:', transaction.buyer_phone);
          console.log('❌ Mitra error:', mitraError);
        }
        
      } catch (mitraError) {
        console.error('❌ Error searching mitra:', mitraError);
      }
    }
    
    // 3. Validate amount consistency
    const paymentAmount = parseFloat(amount || 0);
    const transactionAmount = parseFloat(transaction.amount || 0);
    
    console.log('💰 Amount validation:', {
      webhook_amount: paymentAmount,
      transaction_amount: transactionAmount,
      using_amount: paymentAmount || transactionAmount
    });
    
    const finalAmount = paymentAmount || transactionAmount;
    
    if (finalAmount <= 0) {
      console.error('❌ Invalid amount detected:', { paymentAmount, transactionAmount, finalAmount });
      return;
    }
    
    // 4. Update saldo mitra jika ada user_id
    if (finalUserId) {
      console.log('💰 Updating mitra balance for user:', finalUserId);
      console.log('💰 User source:', transaction.user_id ? 'payment_transactions' : 'mitra_tomassage');
      
      // Debug saldo before update
      await debugMitraSaldo(finalUserId);
      
      // Update saldo
      await updateMitraSaldo(finalUserId, finalAmount, orderId, transactionId);
      
      // Debug saldo after update
      console.log('🔍 POST-UPDATE: Checking saldo again...');
      await debugMitraSaldo(finalUserId);
      
    } else {
      console.error('⚠️ No user_id found in both payment_transactions and mitra_tomassage');
      console.error('⚠️ Cannot update balance - missing user identification');
      console.error('⚠️ Buyer phone:', transaction.buyer_phone);
    }
    
    // 5. Log successful processing
    console.log('✅ Successful payment processed for:', orderId);
    
  } catch (error) {
    console.error('❌ CRITICAL ERROR in processSuccessfulPayment:', error);
    console.error('❌ Error context:', { orderId, amount, transactionId });
  }
}

// NEW: Debug function untuk cek saldo mitra
async function debugMitraSaldo(mitraId) {
  try {
    console.log(`🔍 DEBUG: Checking saldo for mitra ${mitraId}`);
    
    const { data, error } = await supabaseTomas
      .from('mitra_saldo')
      .select('*')
      .eq('mitra_id', mitraId)
      .single();
    
    if (error) {
      console.log(`❌ Error checking saldo: ${error.message} (Code: ${error.code})`);
      if (error.code === 'PGRST116') {
        console.log('ℹ️ No saldo record found for this mitra');
      }
    } else {
      console.log('💰 Current saldo state:', {
        mitra_id: data.mitra_id,
        current_balance: data.current_balance,
        total_earned: data.total_earned,
        total_withdrawn: data.total_withdrawn,
        updated_at: data.updated_at
      });
    }
  } catch (error) {
    console.error('Error in debugMitraSaldo:', error);
  }
}

// Function untuk update saldo mitra - FIXED VERSION
async function updateMitraSaldo(mitraId, amount, orderId, transactionId) {
  try {
    const numAmount = parseFloat(amount || 0);
    if (numAmount <= 0) {
      console.error('❌ Invalid amount for saldo update:', amount, 'parsed:', numAmount);
      return;
    }
    
    console.log(`💰 Starting saldo update for mitra ${mitraId}`);
    console.log(`💰 Amount to add: ${numAmount} (original: ${amount})`);
    
    // Timeout untuk operasi saldo
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Saldo update timeout')), 10000);
    });
    
    // 1. Cek saldo existing dengan logging detail
    console.log('🔍 Checking existing saldo...');
    const findSaldoPromise = supabaseTomas
      .from('mitra_saldo')
      .select('*')
      .eq('mitra_id', mitraId)
      .single();
    
    const { data: existingSaldo, error: saldoError } = await Promise.race([
      findSaldoPromise,
      timeoutPromise
    ]);
    
    console.log('💾 Existing saldo query result:', {
      data: existingSaldo,
      error: saldoError?.message,
      errorCode: saldoError?.code
    });
    
    if (!existingSaldo && saldoError?.code === 'PGRST116') {
      // 2a. Buat saldo baru jika tidak ada
      console.log('💾 Creating new saldo for mitra:', mitraId);
      
      const newSaldoData = {
        mitra_id: mitraId,
        current_balance: numAmount,
        total_earned: numAmount,
        total_withdrawn: 0,
        is_withdrawal_enabled: true,
        minimum_withdrawal_amount: 50000,
        is_verified: false,
        verification_level: 1,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      
      console.log('💾 New saldo data to insert:', newSaldoData);
      
      const createSaldoPromise = supabaseTomas
        .from('mitra_saldo')
        .insert(newSaldoData)
        .select()
        .single();
      
      const { data: newSaldo, error: insertError } = await Promise.race([
        createSaldoPromise, 
        timeoutPromise
      ]);
      
      if (insertError) {
        console.error('❌ Error creating new saldo:', insertError);
        throw insertError;
      }
      
      console.log('✅ New saldo created successfully:', newSaldo);
      
    } else if (existingSaldo) {
      // 2b. Update saldo existing
      console.log('🔄 Existing saldo found, updating...');
      
      // Debug existing values
      const currentBalance = parseFloat(existingSaldo.current_balance || 0);
      const currentTotalEarned = parseFloat(existingSaldo.total_earned || 0);
      
      console.log('📊 Current saldo values:', {
        current_balance: existingSaldo.current_balance,
        parsed_current_balance: currentBalance,
        total_earned: existingSaldo.total_earned,
        parsed_total_earned: currentTotalEarned,
        amount_to_add: numAmount
      });
      
      // Calculate new values
      const newBalance = currentBalance + numAmount;
      const newTotalEarned = currentTotalEarned + numAmount;
      
      console.log('🔄 Calculating new values:');
      console.log(`   Current: ${currentBalance} + Add: ${numAmount} = New: ${newBalance}`);
      console.log(`   Total Earned: ${currentTotalEarned} + Add: ${numAmount} = New: ${newTotalEarned}`);
      
      // Prepare update data
      const updateData = {
        current_balance: newBalance,
        total_earned: newTotalEarned,
        updated_at: new Date().toISOString()
      };
      
      console.log('💾 Update data to send:', updateData);
      
      const updateSaldoPromise = supabaseTomas
        .from('mitra_saldo')
        .update(updateData)
        .eq('mitra_id', mitraId)
        .select()
        .single();
      
      const { data: updatedSaldo, error: updateError } = await Promise.race([
        updateSaldoPromise, 
        timeoutPromise
      ]);
      
      if (updateError) {
        console.error('❌ Error updating saldo:', updateError);
        throw updateError;
      }
      
      console.log('✅ Saldo updated successfully:', updatedSaldo);
      console.log('✅ Final balance:', updatedSaldo.current_balance);
      
    } else {
      // 2c. Error case
      console.error('❌ Unexpected error checking saldo:', saldoError);
      throw new Error(`Failed to check existing saldo: ${saldoError?.message}`);
    }
    
    // 3. Verify the update by re-fetching
    console.log('🔍 Verifying saldo update...');
    const verifyPromise = supabaseTomas
      .from('mitra_saldo')
      .select('current_balance, total_earned')
      .eq('mitra_id', mitraId)
      .single();
    
    const { data: verifiedSaldo, error: verifyError } = await Promise.race([
      verifyPromise,
      timeoutPromise
    ]);
    
    if (verifyError) {
      console.error('⚠️ Error verifying saldo update:', verifyError);
    } else {
      console.log('✅ VERIFIED - Final saldo state:', verifiedSaldo);
    }
    
    // 4. Buat record transaksi mitra untuk audit trail
    try {
      console.log('📝 Creating mitra transaction record...');
      
      const transactionData = {
        mitra_id: mitraId,
        amount: numAmount,
        transaction_type: 'deposit',
        status: 'completed',
        description: `Top up via ${orderId}`,
        payment_reference: transactionId,
        created_at: new Date().toISOString()
      };
      
      console.log('📝 Transaction record data:', transactionData);
      
      const createTransactionPromise = supabaseTomas
        .from('mitra_transactions')
        .insert(transactionData)
        .select()
        .single();
      
      const { data: newTransaction, error: transError } = await Promise.race([
        createTransactionPromise,
        timeoutPromise
      ]);
      
      if (transError) {
        console.error('⚠️ Error creating mitra transaction record:', transError);
      } else {
        console.log('✅ Mitra transaction record created:', newTransaction);
      }
      
    } catch (transError) {
      console.error('⚠️ Error in transaction record creation (non-critical):', transError);
    }
    
  } catch (error) {
    console.error('❌ CRITICAL ERROR in updateMitraSaldo:', error);
    console.error('❌ Error details:', {
      message: error.message,
      stack: error.stack,
      mitraId,
      amount,
      orderId,
      transactionId
    });
    throw error;
  }
}



// Health check
app.get('/api/webhook-status', (req, res) => {
  res.json({
    status: 'healthy',
    webhook_ready: true,
    database_connected: !!supabase,
    timestamp: new Date().toISOString()
  });
});

/**
 * Fungsi untuk mengupdate saldo user setelah pembayaran berhasil
 */
async function updateUserBalance(transaction) {
  try {
    // 1. Ambil data user
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, balance')
      .eq('id', transaction.user_id)
      .single();
    
    if (userError) {
      throw new Error(`Error saat mengambil data user: ${userError.message}`);
    }
    
    // 2. Hitung saldo baru
    const newBalance = (user.balance || 0) + transaction.amount;
    
    // 3. Update saldo user
    const { error: updateError } = await supabase
      .from('users')
      .update({ 
        balance: newBalance,
        updated_at: new Date()
      })
      .eq('id', transaction.user_id);
    
    if (updateError) {
      throw new Error(`Error saat mengupdate saldo user: ${updateError.message}`);
    }
    
    // 4. Buat log transaksi saldo (opsional)
    await supabase
      .from('balance_logs')
      .insert({
        user_id: transaction.user_id,
        transaction_id: transaction.id,
        amount: transaction.amount,
        type: 'topup',
        previous_balance: user.balance || 0,
        current_balance: newBalance,
        created_at: new Date()
      });
    
    console.log(`Saldo user ${transaction.user_id} berhasil diupdate: ${user.balance} -> ${newBalance}`);
    
  } catch (error) {
    console.error('Error saat mengupdate saldo user:', error);
    throw error;
  }
}

/**
 * Fungsi untuk mapping status dari iPAYMU ke status sistem kita
 */
function mapIpaymuStatus(ipaymuStatus, statusCode) {
  // Contoh mapping status
  switch (ipaymuStatus.toLowerCase()) {
    case 'success':
    case 'berhasil':
      return 'completed';
    case 'pending':
    case 'menunggu':
      return 'pending';
    case 'failed':
    case 'gagal':
      return 'failed';
    case 'expired':
    case 'kadaluarsa':
      return 'cancelled';
    default:
      // Default status berdasarkan status code jika ada
      if (statusCode) {
        if (statusCode === '1') return 'completed';
        if (statusCode === '0') return 'pending';
        if (statusCode === '-1') return 'failed';
        if (statusCode === '-2') return 'cancelled';
      }
      return 'pending'; // Default fallback
  }
}

/**
 * Fungsi untuk ekstrak user_id dari reference_id
 * Asumsi format reference_id: UID-{user_id}-{timestamp}
 */
function extractUserIdFromReference(referenceId) {
  try {
    // Contoh format reference_id: UID-123-1678234512
    const parts = referenceId.split('-');
    if (parts.length >= 2) {
      return parts[1];
    }
    return null;
  } catch (error) {
    console.error('Error saat ekstrak user_id dari reference_id:', error);
    return null;
  }
}

// Tambahkan middleware untuk verifikasi IP (opsional, untuk keamanan tambahan)
function verifyIpaymuIp(req, res, next) {
  // Daftar IP yang diizinkan (ganti dengan IP iPAYMU sesuai dokumentasi mereka)
  const allowedIps = [
    '127.0.0.1', // Untuk testing lokal
    '103.102.152.0/24', // Contoh IP iPAYMU (periksa dokumentasi iPAYMU untuk IP yang benar)
  ];
  
  const clientIp = req.ip || 
    req.connection.remoteAddress || 
    req.headers['x-forwarded-for']?.split(',')[0].trim();
  
  // Periksa apakah IP client ada dalam daftar yang diizinkan
  const isAllowed = allowedIps.some(ip => {
    if (ip.includes('/')) {
      // Untuk subnet mask
      // Implementasi check subnet (perlu library tambahan seperti 'ip' atau 'netmask')
      return true; // Sementara selalu true untuk subnet
    }
    return ip === clientIp;
  });
  
  if (!isAllowed) {
    console.warn(`Akses ditolak dari IP: ${clientIp}`);
    return res.status(403).json({
      status: 'error',
      message: 'Akses ditolak'
    });
  }
  
  next();
}
//===================/
// Configure multer for file uploads
const storages = multer.memoryStorage();
const uploads = multer({ 
  storages,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

// Upload handler for multiple files (KTP, selfie, and kartu pegawai)
const uploadFiles = upload.fields([
  { name: 'fotoKTP', maxCount: 1 },
  { name: 'fotoSelfie', maxCount: 1 },
  { name: 'kartuPegawai', maxCount: 1 }
]);



const formatDate = (dateString) => {
  if (!dateString) return null;
  return new Date(dateString).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
};

// Fungsi untuk format Rupiah
const formatRupiah = (angka) => {
  if (angka === null || angka === undefined) return "Rp 0";
  return `Rp ${parseInt(angka).toLocaleString('id-ID')}`;
};


// Helper function to handle file uploads to Supabase storage
async function uploadToSupabase(file, folder, fileName) {
  if (!file) return null;
  
  const fileExt = path.extname(file.originalname);
  const filePath = `${folder}/${fileName}${fileExt}`;
  
  const { data, error } = await supabaseTwo.storage
    .from('berka')
    .upload(filePath, file.buffer, {
      contentType: file.mimetype,
      upsert: true
    });
  
  if (error) throw error;
  
  // Get public URL
  const { data: { publicUrl } } = supabaseTwo.storage
    .from('berka')
    .getPublicUrl(filePath);
  
  return publicUrl;
}

// Routes
// GET all users
app.get('/api/kreditur', async (req, res) => {
  try {
    const { data, error } = await supabaseTwo
      .from('usrs_kreditur_berka')
      .select('*');
    
    if (error) throw error;
    
    res.status(200).json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET user by ID
app.get('/api/kreditur/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { data, error } = await supabaseTwo
      .from('usrs_kreditur_berka')
      .select('*')
      .eq('nomor_login', id)
      .single();
    
    if (error) throw error;
    
    if (!data) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.status(200).json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST create new user with file uploads

// POST create new user with file uploads
app.post('/api/kreditur', uploadFiles, async (req, res) => {
  try {
    const userData = req.body;
    
    console.log('userdt', userData);
    
    // Validasi duplikasi nomor_login
    if (userData.nomorLogin) {
      // Periksa apakah nomor_login sudah ada di database
      const { data: existingUser, error: checkError } = await supabase
        .from('usrs_kreditur_berka')
        .select('id, nomor_login')
        .eq('nomor_login', userData.nomorLogin)
        .maybeSingle();
      
      if (checkError) throw checkError;
      
      // Jika nomor_login sudah ada, kirim respons error
      if (existingUser) {
        return res.status(400).json({ 
          error: 'Duplikasi data', 
          message: `Nomor login '${userData.nomorLogin}' sudah terdaftar di sistem` 
        });
      }
    }
    
    // Handle file uploads
    const fileUrls = {};
    
    if (req.files) {
      if (req.files.fotoKTP) {
        fileUrls.foto_ktp = await uploadToSupabase(
          req.files.fotoKTP[0], 
          'ktp', 
          `ktp_${userData.nik || Date.now()}`
        );
      }
      
      if (req.files.fotoSelfie) {
        fileUrls.foto_selfie = await uploadToSupabase(
          req.files.fotoSelfie[0], 
          'selfie', 
          `selfie_${userData.nik || Date.now()}`
        );
      }
      
      if (req.files.kartuPegawai) {
        fileUrls.kartu_pegawai = await uploadToSupabase(
          req.files.kartuPegawai[0], 
          'kartu-pegawai', 
          `kp_${userData.nik || Date.now()}`
        );
      }
    }
    
    // Hash password if provided
    if (userData.password) {
      const saltRounds = 10;
      userData.password = await bcrypt.hash(userData.password, saltRounds);
    }
    
    // Transform data to match database column names (using snake_case)
    const transformedData = {
      nama_lengkap: userData.namaLengkap,
      bank: userData.bank,
      noRekening: userData.noRekening,
      password: userData.password,
      tempat_lahir: userData.tempatLahir,
      tanggal_lahir: userData.tanggalLahir,
      jenis_kelamin: userData.jenisKelamin,
      nik: userData.nIK,
      status_pernikahan: userData.statusPernikahan,
      nama_ibu: userData.namaIbu,
      pendidikan: userData.pendidikan,
      email: userData.email,
      nomor_wa: userData.nomorWA,
      nomor_hp_keluarga: userData.nomorHPKeluarga,
      hubungan_keluarga: userData.hubunganKeluarga,
      provinsi_ktp: userData.provinsiKTP,
      kota_ktp: userData.kotaKTP,
      kelurahan_ktp: userData.kelurahanKTP,
      kode_pos_ktp: userData.kodePosKTP,
      alamat_ktp: userData.alamatKTP,
      domisili_sesuai_ktp: userData.domisiliSesuaiKTP,
      provinsi_domisili: userData.provinsiDomisili,
      kota_domisili: userData.kotaDomisili,
      kelurahan_domisili: userData.kelurahanDomisili,
      kode_pos_domisili: userData.kodePosDomisili,
      gmaps_tempat_tinggal: userData.gmapsTempatTinggal,
      jenis_pekerjaan: userData.jenisPekerjaan,
      nama_instansi: userData.namaInstansi,
      alamat_kantor: userData.alamatKantor,
      lama_bekerja: userData.lamaBekerja,
      penghasilan: userData.penghasilan,
      memiliki_cicilan: userData.memilikiCicilan,
      instansi_cicilan: userData.instansiCicilan,
      cicilan_per_bulan: userData.cicilanPerBulan,
      sisa_cicilan: userData.sisaCicilan,
      tahu_berka_dari: userData.tahuBerkaDari,
      role: userData.role,
      nomor_login: userData.nomorLogin,
      status: "pending",
      ...fileUrls // Add file URLs
    };
    
    const { data, error } = await supabase
      .from('usrs_kreditur_berka')
      .insert([transformedData])
      .select();
    
    if (error) throw error;
    
    res.status(201).json(data[0]);
  } catch (error) {
    console.error('Error creating kreditur:', error);
    res.status(500).json({ error: error.message });
  }
});

// PUT update user
app.put('/api/kreditur/:id', uploadFiles, async (req, res) => {
  try {
    const { id } = req.params;
    const userData = req.body;
    
    // Handle file uploads if any
    const fileUrls = {};
    
    if (req.files) {
      if (req.files.fotoKTP) {
        fileUrls.foto_ktp = await uploadToSupabase(
          req.files.fotoKTP[0], 
          'ktp', 
          `ktp_${userData.nik || id}`
        );
      }
      
      if (req.files.fotoSelfie) {
        fileUrls.foto_selfie = await uploadToSupabase(
          req.files.fotoSelfie[0], 
          'selfie', 
          `selfie_${userData.nik || id}`
        );
      }
      
      if (req.files.kartuPegawai) {
        fileUrls.kartu_pegawai = await uploadToSupabase(
          req.files.kartuPegawai[0], 
          'kartu-pegawai', 
          `kp_${userData.nik || id}`
        );
      }
    }
    
    // Hash password if provided
    if (userData.password) {
      const saltRounds = 10;
      userData.password = await bcrypt.hash(userData.password, saltRounds);
    }
    
    // Transform data to match database column names (using snake_case)
    const transformedData = {
      ...(userData.namaLengkap !== undefined && { nama_lengkap: userData.namaLengkap }),
      ...(userData.password !== undefined && { password: userData.password }),
      ...(userData.tempatLahir !== undefined && { tempat_lahir: userData.tempatLahir }),
      ...(userData.tanggalLahir !== undefined && { tanggal_lahir: userData.tanggalLahir }),
      ...(userData.jenisKelamin !== undefined && { jenis_kelamin: userData.jenisKelamin }),
      ...(userData.NIK !== undefined && { nik: userData.NIK }),
      ...(userData.nik !== undefined && userData.NIK === undefined && { nik: userData.nik }),
      ...(userData.nIK !== undefined && userData.NIK === undefined && userData.nik === undefined && { nik: userData.nIK }),
      ...(userData.statusPernikahan !== undefined && { status_pernikahan: userData.statusPernikahan }),
      ...(userData.namaIbu !== undefined && { nama_ibu: userData.namaIbu }),
      ...(userData.pendidikan !== undefined && { pendidikan: userData.pendidikan }),
      ...(userData.email !== undefined && { email: userData.email }),
      ...(userData.nomorWA !== undefined && { nomor_wa: userData.nomorWA }),
      ...(userData.nomorHPKeluarga !== undefined && { nomor_hp_keluarga: userData.nomorHPKeluarga }),
      ...(userData.hubunganKeluarga !== undefined && { hubungan_keluarga: userData.hubunganKeluarga }),
      ...(userData.provinsiKTP !== undefined && { provinsi_ktp: userData.provinsiKTP }),
      ...(userData.kotaKTP !== undefined && { kota_ktp: userData.kotaKTP }),
      ...(userData.kelurahanKTP !== undefined && { kelurahan_ktp: userData.kelurahanKTP }),
      ...(userData.kodePosKTP !== undefined && { kode_pos_ktp: userData.kodePosKTP }),
      ...(userData.alamatKTP !== undefined && { alamat_ktp: userData.alamatKTP }),
      ...(userData.domisiliSesuaiKTP !== undefined && { domisili_sesuai_ktp: userData.domisiliSesuaiKTP }),
      ...(userData.provinsiDomisili !== undefined && { provinsi_domisili: userData.provinsiDomisili }),
      ...(userData.kotaDomisili !== undefined && { kota_domisili: userData.kotaDomisili }),
      ...(userData.kelurahanDomisili !== undefined && { kelurahan_domisili: userData.kelurahanDomisili }),
      ...(userData.kodePosDomisili !== undefined && { kode_pos_domisili: userData.kodePosDomisili }),
      ...(userData.gmapsTempatTinggal !== undefined && { gmaps_tempat_tinggal: userData.gmapsTempatTinggal }),
      ...(userData.jenisPekerjaan !== undefined && { jenis_pekerjaan: userData.jenisPekerjaan }),
      ...(userData.namaInstansi !== undefined && { nama_instansi: userData.namaInstansi }),
      ...(userData.alamatKantor !== undefined && { alamat_kantor: userData.alamatKantor }),
      ...(userData.lamaBekerja !== undefined && { lama_bekerja: userData.lamaBekerja }),
      ...(userData.penghasilan !== undefined && { penghasilan: userData.penghasilan }),
      ...(userData.memilikiCicilan !== undefined && { memiliki_cicilan: userData.memilikiCicilan }),
      ...(userData.instansiCicilan !== undefined && { instansi_cicilan: userData.instansiCicilan }),
      ...(userData.cicilanPerBulan !== undefined && { cicilan_per_bulan: userData.cicilanPerBulan }),
      ...(userData.sisaCicilan !== undefined && { sisa_cicilan: userData.sisaCicilan }),
      ...(userData.tahuBerkaDari !== undefined && { tahu_berka_dari: userData.tahuBerkaDari }),
      ...(userData.role !== undefined && { role: userData.role }),
      ...(userData.nomorLogin !== undefined && { nomor_login: userData.nomorLogin }),
      ...(userData.status !== undefined && { status: userData.status }),

      ...fileUrls // Add file URLs
    };
    
    const { data, error } = await supabase
      .from('usrs_kreditur_berka')
      .update(transformedData)
      .eq('id', id)
      .select();
    
    if (error) throw error;
    
    if (data.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.status(200).json(data[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE user
app.delete('/api/kreditur/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // First get the user to check for file URLs
    const { data: user, error: fetchError } = awaitsupabaseTwo
      .from('usrs_kreditur_berka')
      .select('foto_ktp, foto_selfie, kartu_pegawai')
      .eq('id', id)
      .single();
    
    if (fetchError) throw fetchError;
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Delete the associated files from storage if they exist
    const filesToDelete = [];
    
    if (user.foto_ktp) {
      const ktpPath = user.foto_ktp.split('/').pop();
      filesToDelete.push(`ktp/${ktpPath}`);
    }
    
    if (user.foto_selfie) {
      const selfiePath = user.foto_selfie.split('/').pop();
      filesToDelete.push(`selfie/${selfiePath}`);
    }
    
    if (user.kartu_pegawai) {
      const kpPath = user.kartu_pegawai.split('/').pop();
      filesToDelete.push(`kartu-pegawai/${kpPath}`);
    }
    
    if (filesToDelete.length > 0) {
      const { error: storageError } = await supabaseTwo.storage
        .from('berka')
        .remove(filesToDelete);
      
      if (storageError) {
        console.error('Error deleting files:', storageError);
        // Continue with user deletion even if file deletion fails
      }
    }
    
    // Delete the user
    const { error: deleteError } = await supabaseTwo
      .from('usrs_kreditur_berka')
      .delete()
      .eq('id', id);
    
    if (deleteError) throw deleteError;
    
    res.status(200).json({ message: 'User deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


// Add this route to your Express.js API file

// Add this route to your Express.js API file

// Login route - authentication with only nomor_login
app.post('/api/login', async (req, res) => {
  try {
    let { nomor_login } = req.body;
    
    if (!nomor_login) {
      return res.status(400).json({ error: 'Nomor login diperlukan' });
    }
    
    // Format nomor_login: if it starts with 0, replace with 62
    if (nomor_login.startsWith('0')) {
      nomor_login = '62' + nomor_login.substring(1);
    }
    
    // Find user by nomor_login
    const { data: user, error } = await supabaseTwo
      .from('usrs_kreditur_berka')
      .select('*')
      .eq('nomor_login', nomor_login)
      .single();
    
    if (error || !user) {
      return res.status(401).json({ error: 'Nomor login tidak ditemukan' });
    }
    
    // Return user data (excluding password for security)
    const { password: _, ...userData } = user;
    
    res.status(200).json({
      message: 'Login berhasil',
      user: userData
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


// PUT - Mengubah total_balance berdasarkan ID
app.put('/balances/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { total_balance } = req.body;
    
    if (total_balance === undefined) {
      return res.status(400).json({
        status: 'error',
        message: 'total_balance diperlukan'
      });
    }
    
    // Periksa apakah saldo ada
    const { data: existingBalance, error: checkError } = await supabaseTwo
      .from('user_balance')
      .select('id')
      .eq('id', id)
      .single();
      
    if (checkError || !existingBalance) {
      return res.status(404).json({
        status: 'error',
        message: 'Data saldo tidak ditemukan',
        error: checkError?.message
      });
    }
    
    // Update saldo
    const { data, error } = await supabase
      .from('user_balance')
      .update({ 
        total_balance,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select('*')
      .single();
    
    if (error) {
      throw error;
    }
    
    res.status(200).json({
      status: 'success',
      message: 'Saldo berhasil diperbarui',
      data
    });
  } catch (error) {
    console.error('Error memperbarui saldo:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal memperbarui saldo',
      error: error.message
    });
  }
});

// PATCH - Menambah atau mengurangi saldo pengguna
app.patch('/users/:userId/balance', async (req, res) => {
  try {
    const { userId } = req.params;
    const { amount, operation } = req.body;
    
    if (amount === undefined || !operation) {
      return res.status(400).json({
        status: 'error',
        message: 'amount dan operation (add/subtract) diperlukan'
      });
    }
    
    if (operation !== 'add' && operation !== 'subtract') {
      return res.status(400).json({
        status: 'error',
        message: 'operation harus berupa "add" atau "subtract"'
      });
    }
    
    // Ambil saldo saat ini
    const { data: currentBalance, error: fetchError } = await supabase
      .from('user_balance')
      .select('id, total_balance')
      .eq('user_id', userId)
      .single();
      
    if (fetchError) {
      if (fetchError.code === 'PGRST116') {
        return res.status(404).json({
          status: 'error',
          message: 'Data saldo tidak ditemukan untuk pengguna ini'
        });
      }
      throw fetchError;
    }
    
    // Hitung saldo baru
    let newBalance = currentBalance.total_balance;
    if (operation === 'add') {
      newBalance += parseFloat(amount);
    } else {
      newBalance -= parseFloat(amount);
      
      // Cek saldo minus (opsional, tergantung kebutuhan bisnis)
      if (newBalance < 0) {
        return res.status(400).json({
          status: 'error',
          message: 'Saldo tidak mencukupi untuk operasi ini'
        });
      }
    }
    
    // Update saldo
    const { data, error } = await supabase
      .from('user_balance')
      .update({ 
        total_balance: newBalance,
        updated_at: new Date().toISOString()
      })
      .eq('id', currentBalance.id)
      .select('*')
      .single();
    
    if (error) {
      throw error;
    }
    
    res.status(200).json({
      status: 'success',
      message: `Saldo berhasil ${operation === 'add' ? 'ditambahkan' : 'dikurangi'}`,
      data: {
        previous_balance: currentBalance.total_balance,
        amount: parseFloat(amount),
        operation,
        current_balance: data.total_balance
      }
    });
  } catch (error) {
    console.error('Error memperbarui saldo:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal memperbarui saldo',
      error: error.message
    });
  }
});


app.post('/balances', async (req, res) => {
  try {
    const { user_id, total_balance } = req.body;
    
    if (!user_id || total_balance === undefined) {
      return res.status(400).json({
        status: 'error',
        message: 'user_id dan total_balance diperlukan'
      });
    }
    
    // Periksa apakah pengguna ada
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('id', user_id)
      .single();
      
    if (userError || !user) {
      return res.status(404).json({
        status: 'error',
        message: 'Pengguna tidak ditemukan',
        error: userError?.message
      });
    }
    
    // Periksa apakah sudah ada saldo untuk pengguna ini
    const { data: existingBalance } = await supabase
      .from('user_balance')
      .select('id')
      .eq('user_id', user_id)
      .single();
      
    let result;
    
    if (existingBalance) {
      // Update saldo yang ada
      result = await supabase
        .from('user_balance')
        .update({ 
          total_balance,
          updated_at: new Date().toISOString()
        })
        .eq('user_id', user_id)
        .select('*')
        .single();
    } else {
      // Buat saldo baru
      result = await supabase
        .from('user_balance')
        .insert({
          user_id,
          total_balance
        })
        .select('*')
        .single();
    }
    
    const { data, error } = result;
    
    if (error) {
      throw error;
    }
    
    res.status(201).json({
      status: 'success',
      message: existingBalance ? 'Saldo berhasil diperbarui' : 'Saldo berhasil dibuat',
      data
    });
  } catch (error) {
    console.error('Error mengelola saldo:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengelola saldo',
      error: error.message
    });
  }
});

// GET - Mendapatkan semua data saldo
app.get('/balances', async (req, res) => {
  try {
    const { data, error, count } = await supabaseTwo
      .from('user_balance')
      .select(`
        *,
        users:user_id (
          id,
          nama_lengkap,
          email
        )
      `)
      .order('id', { ascending: true });
      
    if (error) {
      throw error;
    }
    
    res.status(200).json({
      status: 'success',
      count: data.length,
      data
    });
  } catch (error) {
    console.error('Error mengambil data saldo:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengambil data saldo',
      error: error.message
    });
  }
});

// GET - Mendapatkan saldo berdasarkan ID saldo
app.get('/balances/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabaseTwo
      .from('user_balance')
      .select(`
        *
      `)
      .eq('user_id', id)
      .single();
      
    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({
          status: 'error',
          message: 'Data saldo tidak ditemukan'
        });
      }
      throw error;
    }
    
    res.status(200).json({
      status: 'success',
      data
    });
  } catch (error) {
    console.error('Error mengambil data saldo:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengambil data saldo',
      error: error.message
    });
  }
});



// Get all users
app.get('/users', async (req, res) => {
  try {
    const { data, error } = await supabaseTwo
      .from('usrs_kreditur_berka')
      .select('*');
    
    if (error) throw error;
    
    res.status(200).json(data);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengambil data pengguna',
      error: error.message
    });
  }
});

// Get user by ID with balance information
app.get('/users/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Get user data
    const { data: userData, error: userError } = await supabaseTwo
      .from('usrs_kreditur_berka')
      .select('*')
      .eq('id', userId)
      .single();
    
    if (userError) {
      if (userError.code === 'PGRST116') {
        return res.status(404).json({
          status: 'error',
          message: 'Pengguna tidak ditemukan'
        });
      }
      throw userError;
    }
    
    // Get user balance data
    const { data: balanceData, error: balanceError } = await supabaseTwo
      .from('user_balance')
      .select('*')
      .eq('user_id', userId)
      .single();
    
    // If balance found, include it in the response
    if (!balanceError) {
      userData.balance = balanceData;
    }
    
    res.status(200).json(userData);
  } catch (error) {
    console.error('Error fetching user details:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengambil detail pengguna',
      error: error.message
    });
  }
});


// GET - Mendapatkan saldo berdasarkan ID pengguna
app.get('/users/:userId/balance', async (req, res) => {
  try {
    const { userId } = req.params;
    
    const { data, error } = await supabaseTwo
      .from('user_balance')
      .select(`
        *,
        users:user_id (
          id,
          name,
          email
        )
      `)
      .eq('user_id', userId)
      .single();
      
    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({
          status: 'error',
          message: 'Data saldo tidak ditemukan untuk pengguna ini'
        });
      }
      throw error;
    }
    
    res.status(200).json({
      status: 'success',
      data
    });
  } catch (error) {
    console.error('Error mengambil data saldo:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengambil data saldo',
      error: error.message
    });
  }
});


// Create a new user
app.post('/users', async (req, res) => {
  try {
    const { 
      nama_lengkap, 
      password,
      tempat_lahir,
      tanggal_lahir,
      jenis_kelamin,
      nik,
      status_pernikahan,
      nama_ibu,
      pendidikan,
      email,
      nomor_wa,
      nomor_hp_keluarga,
      hubungan_keluarga,
      provinsi_ktp,
      kota_ktp,
      kelurahan_ktp,
      kode_pos_ktp,
      alamat_ktp,
      domisili_sesuai_ktp,
      provinsi_domisili,
      kota_domisili,
      kelurahan_domisili,
      kode_pos_domisili,
      gmaps_tempat_tinggal,
      jenis_pekerjaan,
      nama_instansi,
      alamat_kantor,
      lama_bekerja,
      penghasilan,
      memiliki_cicilan,
      instansi_cicilan,
      cicilan_per_bulan,
      sisa_cicilan,
      tahu_berka_dari,
      role,
      nomor_login,
      foto_ktp,
      foto_selfie,
      kartu_pegawai,
      status,
      noRekening,
      bank
    } = req.body;
    
    // Validate required fields
    if (!nama_lengkap || !nomor_login || !role) {
      return res.status(400).json({
        status: 'error',
        message: 'Nama lengkap, nomor login, dan role wajib diisi'
      });
    }
    
    // Hash password if provided
    let hashedPassword = null;
    if (password) {
      hashedPassword = await bcrypt.hash(password, 10);
    }
    
    // Insert user with all available fields
    const { data, error } = await supabaseTwo
      .from('usrs_kreditur_berka')
      .insert([
        { 
          nama_lengkap, 
          password: hashedPassword,
          tempat_lahir,
          tanggal_lahir,
          jenis_kelamin,
          nik,
          status_pernikahan,
          nama_ibu,
          pendidikan,
          email,
          nomor_wa,
          nomor_hp_keluarga,
          hubungan_keluarga,
          provinsi_ktp,
          kota_ktp,
          kelurahan_ktp,
          kode_pos_ktp,
          alamat_ktp,
          domisili_sesuai_ktp,
          provinsi_domisili,
          kota_domisili,
          kelurahan_domisili,
          kode_pos_domisili,
          gmaps_tempat_tinggal,
          jenis_pekerjaan,
          nama_instansi,
          alamat_kantor,
          lama_bekerja,
          penghasilan,
          memiliki_cicilan,
          instansi_cicilan,
          cicilan_per_bulan,
          sisa_cicilan,
          tahu_berka_dari,
          role,
          nomor_login,
          foto_ktp,
          foto_selfie,
          kartu_pegawai,
          status: status || 'pending',
          noRekening,
          bank,
          created_at: new Date(),
          updated_at: new Date()
        }
      ])
      .select();
    
    if (error) throw error;
    
    // Create initial balance for the user
    if (data && data[0]) {
      await supabaseTwo
        .from('user_balance')
        .insert([
          { 
            user_id: data[0].id,
            total_balance: 0
          }
        ]);
    }
    
    res.status(201).json({
      status: 'success',
      message: 'Pengguna berhasil dibuat',
      data: data[0]
    });
  } catch (error) {
    console.error('Error creating user:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal membuat pengguna',
      error: error.message
    });
  }
});

// Update a user
app.put('/users/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { 
      nama_lengkap, 
      password,
      tempat_lahir,
      tanggal_lahir,
      jenis_kelamin,
      nik,
      status_pernikahan,
      nama_ibu,
      pendidikan,
      email,
      nomor_wa,
      nomor_hp_keluarga,
      hubungan_keluarga,
      provinsi_ktp,
      kota_ktp,
      kelurahan_ktp,
      kode_pos_ktp,
      alamat_ktp,
      domisili_sesuai_ktp,
      provinsi_domisili,
      kota_domisili,
      kelurahan_domisili,
      kode_pos_domisili,
      gmaps_tempat_tinggal,
      jenis_pekerjaan,
      nama_instansi,
      alamat_kantor,
      lama_bekerja,
      penghasilan,
      memiliki_cicilan,
      instansi_cicilan,
      cicilan_per_bulan,
      sisa_cicilan,
      tahu_berka_dari,
      role,
      nomor_login,
      foto_ktp,
      foto_selfie,
      kartu_pegawai,
      status,
      noRekening,
      bank
    } = req.body;
    
    // Prepare update data
    const updateData = {
      updated_at: new Date()
    };
    
    // Only add fields that are provided to the update data
    if (nama_lengkap !== undefined) updateData.nama_lengkap = nama_lengkap;
    if (tempat_lahir !== undefined) updateData.tempat_lahir = tempat_lahir;
    if (tanggal_lahir !== undefined) updateData.tanggal_lahir = tanggal_lahir;
    if (jenis_kelamin !== undefined) updateData.jenis_kelamin = jenis_kelamin;
    if (nik !== undefined) updateData.nik = nik;
    if (status_pernikahan !== undefined) updateData.status_pernikahan = status_pernikahan;
    if (nama_ibu !== undefined) updateData.nama_ibu = nama_ibu;
    if (pendidikan !== undefined) updateData.pendidikan = pendidikan;
    if (email !== undefined) updateData.email = email;
    if (nomor_wa !== undefined) updateData.nomor_wa = nomor_wa;
    if (nomor_hp_keluarga !== undefined) updateData.nomor_hp_keluarga = nomor_hp_keluarga;
    if (hubungan_keluarga !== undefined) updateData.hubungan_keluarga = hubungan_keluarga;
    if (provinsi_ktp !== undefined) updateData.provinsi_ktp = provinsi_ktp;
    if (kota_ktp !== undefined) updateData.kota_ktp = kota_ktp;
    if (kelurahan_ktp !== undefined) updateData.kelurahan_ktp = kelurahan_ktp;
    if (kode_pos_ktp !== undefined) updateData.kode_pos_ktp = kode_pos_ktp;
    if (alamat_ktp !== undefined) updateData.alamat_ktp = alamat_ktp;
    if (domisili_sesuai_ktp !== undefined) updateData.domisili_sesuai_ktp = domisili_sesuai_ktp;
    if (provinsi_domisili !== undefined) updateData.provinsi_domisili = provinsi_domisili;
    if (kota_domisili !== undefined) updateData.kota_domisili = kota_domisili;
    if (kelurahan_domisili !== undefined) updateData.kelurahan_domisili = kelurahan_domisili;
    if (kode_pos_domisili !== undefined) updateData.kode_pos_domisili = kode_pos_domisili;
    if (gmaps_tempat_tinggal !== undefined) updateData.gmaps_tempat_tinggal = gmaps_tempat_tinggal;
    if (jenis_pekerjaan !== undefined) updateData.jenis_pekerjaan = jenis_pekerjaan;
    if (nama_instansi !== undefined) updateData.nama_instansi = nama_instansi;
    if (alamat_kantor !== undefined) updateData.alamat_kantor = alamat_kantor;
    if (lama_bekerja !== undefined) updateData.lama_bekerja = lama_bekerja;
    if (penghasilan !== undefined) updateData.penghasilan = penghasilan;
    if (memiliki_cicilan !== undefined) updateData.memiliki_cicilan = memiliki_cicilan;
    if (instansi_cicilan !== undefined) updateData.instansi_cicilan = instansi_cicilan;
    if (cicilan_per_bulan !== undefined) updateData.cicilan_per_bulan = cicilan_per_bulan;
    if (sisa_cicilan !== undefined) updateData.sisa_cicilan = sisa_cicilan;
    if (tahu_berka_dari !== undefined) updateData.tahu_berka_dari = tahu_berka_dari;
    if (role !== undefined) updateData.role = role;
    if (nomor_login !== undefined) updateData.nomor_login = nomor_login;
    if (foto_ktp !== undefined) updateData.foto_ktp = foto_ktp;
    if (foto_selfie !== undefined) updateData.foto_selfie = foto_selfie;
    if (kartu_pegawai !== undefined) updateData.kartu_pegawai = kartu_pegawai;
    if (status !== undefined) updateData.status = status;
    if (noRekening !== undefined) updateData.noRekening = noRekening;
    if (bank !== undefined) updateData.bank = bank;
    
    // Hash password if provided
    if (password) {
      updateData.password = await bcrypt.hash(password, 10);
    }
    
    const { data, error } = await supabaseTwo
      .from('usrs_kreditur_berka')
      .update(updateData)
      .eq('id', userId)
      .select();
    
    if (error) throw error;
    
    if (!data || data.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Pengguna tidak ditemukan'
      });
    }
    
    res.status(200).json({
      status: 'success',
      message: 'Pengguna berhasil diperbarui',
      data: data[0]
    });
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal memperbarui pengguna',
      error: error.message
    });
  }
});

// Delete a user
app.delete('/users/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    
    // First delete the balance record (maintaining referential integrity)
    await supabaseTwo
      .from('user_balance')
      .delete()
      .eq('user_id', userId);
    
    // Then delete the user
    const { error } = await supabaseTwo
      .from('usrs_kreditur_berka')
      .delete()
      .eq('id', userId);
    
    if (error) throw error;
    
    res.status(200).json({
      status: 'success',
      message: 'Pengguna berhasil dihapus'
    });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal menghapus pengguna',
      error: error.message
    });
  }
});

// Bulk import users from Excel
app.post('/users/bulk-import', upload.single('file'), async (req, res) => {
  try {
    // Handle both file upload and direct JSON data
    let usersToImport = [];
    
    if (req.file) {
      // Process uploaded Excel file
      const workbook = XLSX.readFile(req.file.path, { cellDates: true }); // Tambahkan option cellDates: true
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      
      // Konversi ke JSON dengan parsing tanggal
      usersToImport = XLSX.utils.sheet_to_json(worksheet);
      
      // Delete the temp file
      fs.unlinkSync(req.file.path);
    } else if (req.body.users) {
      // Process JSON data
      usersToImport = req.body.users;
    } else {
      return res.status(400).json({
        status: 'error',
        message: 'No file or user data provided'
      });
    }
    
    if (!usersToImport.length) {
      return res.status(400).json({
        status: 'error',
        message: 'No users found in the provided data'
      });
    }
    
    // Process each user entry
    const formattedUsers = [];
    for (const user of usersToImport) {
      // Hash password if provided
      let hashedPassword = null;
      if (user.password) {
        hashedPassword = await bcrypt.hash(user.password, 10);
      }
      
      // Konversi tanggal lahir jika berbentuk nomor serial Excel
      let tanggal_lahir = null;
      if (user.tanggal_lahir) {
        if (typeof user.tanggal_lahir === 'number') {
          // Konversi nomor serial Excel ke tanggal
          const excelDate = new Date((user.tanggal_lahir - 25569) * 86400 * 1000);
          tanggal_lahir = excelDate.toISOString().split('T')[0]; // Format YYYY-MM-DD
        } else if (user.tanggal_lahir instanceof Date) {
          tanggal_lahir = user.tanggal_lahir.toISOString().split('T')[0]; // Format YYYY-MM-DD
        } else {
          tanggal_lahir = user.tanggal_lahir; // Gunakan string apa adanya
        }
      }
      
      console.log('USERDITERIMA', user);
      console.log('Tanggal lahir dikonversi:', tanggal_lahir);
      
      formattedUsers.push({
        nama_lengkap: user.nama_lengkap,
        password: hashedPassword,
        nomor_login: user.nomor_login,
        nomor_wa: user.nomor_wa,
        role: user.role || 'user', // Default role
        nik: user.nik || null,
        tempat_lahir: user.tempat_lahir || null,
        tanggal_lahir: tanggal_lahir,
        jenis_kelamin: user.jenis_kelamin || null,
        status_pernikahan: user.status_pernikahan || null,
        email: user.email || null,
        alamat_ktp: user.alamat_ktp || null,
        status: user.status || 'pending',
        created_at: new Date(),
        updated_at: new Date()
        // Add other fields as needed
      });
    }
    
    // Insert all users
    const { data, error } = await supabase
      .from('usrs_kreditur_berka')
      .insert(formattedUsers)
      .select();
    
    if (error) throw error;
    
    // Create balance records for all new users
    if (data && data.length > 0) {
      const balanceRecords = data.map(user => ({
        user_id: user.id,
        total_balance: 0
      }));
      
      await supabase
        .from('user_balance')
        .insert(balanceRecords);
    }
    
    res.status(201).json({
      status: 'success',
      message: `${data.length} pengguna berhasil diimpor`,
      data
    });
  } catch (error) {
    console.error('Error importing users:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengimpor pengguna',
      error: error.message
    });
  }
});

const formatToRupiah = (amount) => {
  const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0
  }).format(numAmount);
};

/**
 * 1. MENAMBAH DATA PROJECTS INVESTMENT
 */
app.post('/investment-projects', async (req, res) => {
  try {
    const { 
      project_name,
      description,
      total_price,
      down_payment,
      monthly_installment,
      installment_period,
      investor_profit_percentage,
      total_investment,
      status,
      url_foto_project,
      estimated_completion_months,
      project_manager_id,
      client_id
    } = req.body;
    
    // Validasi data wajib
    if (!project_name || !total_price || !down_payment || 
        !monthly_installment || !installment_period || 
        !investor_profit_percentage || !total_investment || !status) {
      return res.status(400).json({
        status: 'error',
        message: 'Semua field wajib diisi'
      });
    }
    
    // Validasi status
    const validStatuses = ['Pending', 'Process', 'Completed'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        status: 'error',
        message: 'Status harus berupa Pending, Process, atau Completed'
      });
    }
    
    // Validasi waktu penyelesaian
    if (estimated_completion_months && (estimated_completion_months < 1 || estimated_completion_months > 12)) {
      return res.status(400).json({
        status: 'error',
        message: 'Estimasi waktu penyelesaian harus antara 1 sampai 12 bulan'
      });
    }
    
    // Validasi URL foto
    if (url_foto_project) {
      try {
        new URL(url_foto_project);
      } catch (e) {
        return res.status(400).json({
          status: 'error',
          message: 'URL foto project tidak valid'
        });
      }
    }
    
    // Membuat project baru
    const { data, error } = await supabaseTwo
      .from('investment_projects')
      .insert({
        project_name,
        description,
        total_price,
        down_payment,
        monthly_installment,
        installment_period,
        investor_profit_percentage,
        total_investment,
        status,
        url_foto_project,
        estimated_completion_months,
        project_manager_id,
        client_id
      })
      .select()
      .single();
    
    if (error) {
      throw error;
    }
    
    // Format data untuk respons
    const formattedData = {
      ...data,
      formatted: {
        total_price: formatToRupiah(data.total_price),
        down_payment: formatToRupiah(data.down_payment),
        monthly_installment: formatToRupiah(data.monthly_installment),
        total_investment: formatToRupiah(data.total_investment)
      }
    };
    
    res.status(201).json({
      status: 'success',
      message: 'Project investasi berhasil dibuat',
      data: formattedData
    });
  } catch (error) {
    console.error('Error membuat project:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal membuat project investasi',
      error: error.message
    });
  }
});

/**
 * 2. MENGEDIT DATA PROJECTS INVESTMENT
 */
app.put('/investment-projects/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { 
      project_name,
      description,
      total_price,
      down_payment,
      monthly_installment,
      installment_period,
      investor_profit_percentage,
      total_investment,
      status,
      url_foto_project,
      estimated_completion_months,
      project_manager_id,
      client_id
    } = req.body;
    
    // Validasi status
    if (status) {
      const validStatuses = ['Pending', 'Process', 'Completed'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({
          status: 'error',
          message: 'Status harus berupa Pending, Process, atau Completed'
        });
      }
    }
    
    // Validasi waktu penyelesaian
    if (estimated_completion_months && (estimated_completion_months < 1 || estimated_completion_months > 12)) {
      return res.status(400).json({
        status: 'error',
        message: 'Estimasi waktu penyelesaian harus antara 1 sampai 12 bulan'
      });
    }
    
    // Validasi URL foto
    if (url_foto_project) {
      try {
        new URL(url_foto_project);
      } catch (e) {
        return res.status(400).json({
          status: 'error',
          message: 'URL foto project tidak valid'
        });
      }
    }
    
    // Cek apakah project ada
    const { data: existingProject, error: checkError } = await supabaseTwo
      .from('investment_projects')
      .select('id')
      .eq('id', id)
      .single();
      
    if (checkError || !existingProject) {
      return res.status(404).json({
        status: 'error',
        message: 'Project investasi tidak ditemukan'
      });
    }
    
    // Update project
    const { data, error } = await supabaseTwo
      .from('investment_projects')
      .update({
        project_name,
        description,
        total_price,
        down_payment,
        monthly_installment,
        installment_period,
        investor_profit_percentage,
        total_investment,
        status,
        url_foto_project,
        estimated_completion_months,
        project_manager_id,
        client_id,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();
    
    if (error) {
      throw error;
    }
    
    // Format data untuk respons
    const formattedData = {
      ...data,
      formatted: {
        total_price: formatToRupiah(data.total_price),
        down_payment: formatToRupiah(data.down_payment),
        monthly_installment: formatToRupiah(data.monthly_installment),
        total_investment: formatToRupiah(data.total_investment)
      }
    };
    
    res.status(200).json({
      status: 'success',
      message: 'Project investasi berhasil diperbarui',
      data: formattedData
    });
  } catch (error) {
    console.error('Error memperbarui project:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal memperbarui project investasi',
      error: error.message
    });
  }
});

/**
 * 3. MENAMBAHKAN INVESTOR KE DALAM SUATU PROJECT INVESTMENT
 */
app.post('/investment-projects/:projectId/investors', async (req, res) => {
  try {
    const { projectId } = req.params;
    const { user_id, investment_amount, profit_percentage, notes } = req.body;
    
    if (!user_id || !investment_amount) {
      return res.status(400).json({
        status: 'error',
        message: 'ID pengguna dan jumlah investasi diperlukan'
      });
    }
    
    // Periksa apakah proyek ada
    const { data: project, error: projectError } = await supabaseTwo
      .from('investment_projects')
      .select('id, total_investment')
      .eq('id', projectId)
      .single();
      
    if (projectError || !project) {
      return res.status(404).json({
        status: 'error',
        message: 'Proyek tidak ditemukan'
      });
    }
    
    // Periksa apakah pengguna ada
    const { data: user, error: userError } = await supabaseTwo
      .from('users')
      .select('id')
      .eq('id', user_id)
      .single();
      
    if (userError || !user) {
      return res.status(404).json({
        status: 'error',
        message: 'Pengguna tidak ditemukan'
      });
    }
    
    // Periksa apakah investor sudah ada untuk proyek ini
    const { data: existingInvestor, error: checkError } = await supabaseTwo
      .from('project_investors')
      .select('id')
      .eq('project_id', projectId)
      .eq('user_id', user_id)
      .single();
      
    if (existingInvestor) {
      return res.status(400).json({
        status: 'error',
        message: 'Pengguna sudah menjadi investor di proyek ini'
      });
    }
    
    // Tambahkan investor baru
    const { data, error } = await supabaseTwo
      .from('project_investors')
      .insert({
        project_id: projectId,
        user_id,
        investment_amount,
        profit_percentage,
        notes,
        status: 'Active'
      })
      .select('*, users:user_id(*)')
      .single();
    
    if (error) {
      throw error;
    }
    
    // Format data untuk respons
    const formattedData = {
      ...data,
      formatted: {
        investment_amount: formatToRupiah(data.investment_amount)
      }
    };
    
    res.status(201).json({
      status: 'success',
      message: 'Investor berhasil ditambahkan ke proyek',
      data: formattedData
    });
  } catch (error) {
    console.error('Error menambahkan investor:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal menambahkan investor',
      error: error.message
    });
  }
});

/**
 * 4. MENAMBAHKAN TOTAL INVESTMENT DARI INVESTOR KE PROJECT INVESTMENT
 */
app.post('/investment-projects/:projectId/update-investment', async (req, res) => {
  try {
    const { projectId } = req.params;
    const { amount, user_id } = req.body;
    
    if (!amount || !user_id) {
      return res.status(400).json({
        status: 'error',
        message: 'Jumlah investasi dan ID pengguna diperlukan'
      });
    }
    
    // Konversi amount ke number
    const investmentAmount = parseFloat(amount);
    if (isNaN(investmentAmount) || investmentAmount <= 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Jumlah investasi harus berupa angka positif'
      });
    }
    
    // 1. Mulai transaksi
    // Di supabaseTwo, kita tidak dapat menggunakan transaksi langsung melalui API,
    // jadi kita perlu menangani kasus kegagalan secara manual
    
    // 2. Periksa apakah proyek ada
    const { data: project, error: projectError } = await supabaseTwo
      .from('investment_projects')
      .select('id, total_investment')
      .eq('id', projectId)
      .single();
      
    if (projectError || !project) {
      return res.status(404).json({
        status: 'error',
        message: 'Proyek tidak ditemukan'
      });
    }
    
    // 3. Periksa apakah pengguna adalah investor proyek ini
    const { data: investor, error: investorError } = await supabaseTwo
      .from('project_investors')
      .select('id, investment_amount')
      .eq('project_id', projectId)
      .eq('user_id', user_id)
      .single();
    
    if (investorError || !investor) {
      return res.status(404).json({
        status: 'error',
        message: 'Pengguna bukan investor di proyek ini'
      });
    }
    
    // 4. Update total investasi investor
    const newInvestorAmount = investor.investment_amount + investmentAmount;
    const { error: updateInvestorError } = await supabaseTwo
      .from('project_investors')
      .update({ 
        investment_amount: newInvestorAmount,
        updated_at: new Date().toISOString()
      })
      .eq('id', investor.id);
    
    if (updateInvestorError) {
      throw updateInvestorError;
    }
    
    // 5. Update total investasi proyek
    const newProjectInvestment = project.total_investment + investmentAmount;
    const { data: updatedProject, error: updateProjectError } = await supabaseTwo
      .from('investment_projects')
      .update({ 
        total_investment: newProjectInvestment,
        updated_at: new Date().toISOString()
      })
      .eq('id', projectId)
      .select()
      .single();
    
    if (updateProjectError) {
      // Jika gagal, kita perlu mengembalikan perubahan pada investor (rollback manual)
      await supabaseTwo
        .from('project_investors')
        .update({ 
          investment_amount: investor.investment_amount,
          updated_at: new Date().toISOString()
        })
        .eq('id', investor.id);
        
      throw updateProjectError;
    }
    
    // Dapatkan data terbaru investor
    const { data: updatedInvestor } = await supabaseTwo
      .from('project_investors')
      .select('*, users:user_id(*)')
      .eq('id', investor.id)
      .single();
    
    // Format data untuk respons
    const formattedData = {
      project: {
        ...updatedProject,
        formatted: {
          total_investment: formatToRupiah(updatedProject.total_investment),
          previous_investment: formatToRupiah(project.total_investment)
        }
      },
      investor: {
        ...updatedInvestor,
        formatted: {
          investment_amount: formatToRupiah(updatedInvestor.investment_amount),
          previous_investment: formatToRupiah(investor.investment_amount),
          added_investment: formatToRupiah(investmentAmount)
        }
      }
    };
    
    res.status(200).json({
      status: 'success',
      message: 'Total investasi berhasil diperbarui',
      data: formattedData
    });
  } catch (error) {
    console.error('Error memperbarui total investasi:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal memperbarui total investasi',
      error: error.message
    });
  }
});

/**
 * ENDPOINT TAMBAHAN: GET PROJECT BY ID
 */
app.get('/investment-projects/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabaseTwo
      .from('investment_projects')
      .select('*')
      .eq('id', id)
      .single();
    
    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({
          status: 'error',
          message: 'Project investasi tidak ditemukan'
        });
      }
      throw error;
    }
    
    // Format data untuk respons
    const formattedData = {
      ...data,
      formatted: {
        total_price: formatToRupiah(data.total_price),
        down_payment: formatToRupiah(data.down_payment),
        monthly_installment: formatToRupiah(data.monthly_installment),
        total_investment: formatToRupiah(data.total_investment)
      }
    };
    
    res.status(200).json({
      status: 'success',
      data: formattedData
    });
  } catch (error) {
    console.error('Error mengambil data project:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengambil data project investasi',
      error: error.message
    });
  }
});

/**
 * ENDPOINT TAMBAHAN: GET ALL PROJECTS
 */
app.get('/investment-projects', async (req, res) => {
  try {
    // Mengambil parameter query untuk filtering
    const { status } = req.query;
    
    let query = supabaseTwo
      .from('investment_projects')
      .select('*')
      .order('created_at', { ascending: false });
    
    // Filter berdasarkan status jika ada
    if (status) {
      query = query.eq('status', status);
    }
    
    const { data, error } = await query;
    
    if (error) {
      throw error;
    }
    
    // Format data untuk respons
    const formattedData = data.map(project => ({
      ...project,
      formatted: {
        total_price: formatToRupiah(project.total_price),
        down_payment: formatToRupiah(project.down_payment),
        monthly_installment: formatToRupiah(project.monthly_installment),
        total_investment: formatToRupiah(project.total_investment)
      }
    }));
    
    res.status(200).json({
      status: 'success',
      count: data.length,
      data: formattedData
    });
  } catch (error) {
    console.error('Error mengambil data project:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengambil data project investasi',
      error: error.message
    });
  }
});

/**
 * ENDPOINT TAMBAHAN: GET PROJECT INVESTORS
 */
app.get('/investment-projects/:projectId/investors', async (req, res) => {
  try {
    const { projectId } = req.params;
    
    // Periksa apakah proyek ada
    const { data: project, error: projectError } = await supabaseTwo
      .from('investment_projects')
      .select('id')
      .eq('id', projectId)
      .single();
      
    if (projectError || !project) {
      return res.status(404).json({
        status: 'error',
        message: 'Proyek tidak ditemukan'
      });
    }
    
    // Ambil semua investor untuk proyek ini
    const { data, error } = await supabaseTwo
      .from('project_investors')
      .select(`
        *,
        users:user_id (
          id,
          name,
          email
        )
      `)
      .eq('project_id', projectId)
      .order('investment_amount', { ascending: false });
    
    if (error) {
      throw error;
    }
    
    // Hitung total investasi
    const totalInvestment = data.reduce((sum, investor) => sum + investor.investment_amount, 0);
    
    // Format data untuk respons
    const formattedData = data.map(investor => ({
      ...investor,
      formatted: {
        investment_amount: formatToRupiah(investor.investment_amount)
      }
    }));
    
    res.status(200).json({
      status: 'success',
      count: data.length,
      total_investment: formatToRupiah(totalInvestment),
      data: formattedData
    });
  } catch (error) {
    console.error('Error mengambil data investor:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengambil data investor',
      error: error.message
    });
  }
});



/**
 * ENDPOINT: GET TOTAL INVESTMENT BY INVESTOR ID
 * Description: Returns the total investment amount and all projects invested by a specific investor
 */
/**
 * ENDPOINT: GET TOTAL INVESTMENT BY INVESTOR ID
 * Description: Returns the total investment amount and all projects invested by a specific investor
 */
app.get('/investors/:userId/total-investment', async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Ambil total investasi dari investor ini
    const { data: investments, error: investmentsError } = await supabaseTwo
      .from('project_investors')
      .select('investment_amount')
      .eq('user_id', userId);
    
    if (investmentsError) {
      throw investmentsError;
    }
    
    // Hitung total investasi
    const totalInvestment = investments.reduce((sum, investment) => sum + investment.investment_amount, 0);
    
    // Return hasil
    res.status(200).json({
      status: 'success',
      data: {
        total_investment: totalInvestment,
        formatted_total: formatToRupiah(totalInvestment)
      }
    });
  } catch (error) {
    console.error('Error mengambil total investasi:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengambil total investasi',
      error: error.message
    });
  }
});

/**
 * ENDPOINT: GET INVESTMENTS BY INVESTOR ID WITH PROJECT DETAILS
 * Description: Returns all investments made by a specific investor with complete project details
 */
app.get('/investors/:userId/investments', async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Periksa apakah user ada
    const { data: user, error: userError } = await supabaseTwo
      .from('usrs_kreditur_berka')
      .select('id, nama_lengkap, nomor_login')
      .eq('id', userId)
      .single();
      
    if (userError || !user) {
      return res.status(404).json({
        status: 'error',
        message: 'Investor tidak ditemukan'
      });
    }
    
    // Ambil semua investasi dari investor ini
    const { data: investments, error: investmentsError } = await supabaseTwo
      .from('project_investors')
      .select(`
        *
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    
    if (investmentsError) {
      throw investmentsError;
    }
    
    // Ambil detail proyek untuk setiap investasi
    const projectDetails = [];
    
    // Promise.all untuk mengambil semua detail proyek secara parallel
    await Promise.all(investments.map(async (investment) => {
      try {
        // Ambil detail proyek dari API eksternal
        const projectResponse = await axios.get(`http://103.196.155.202:8088/investment-projects/${investment.project_id}`);
        
        if (projectResponse.data && projectResponse.data.status === 'success') {
          // Tambahkan detail proyek ke array
          projectDetails.push({
            investment_id: investment.id,
            project_data: projectResponse.data.data
          });
        }
      } catch (projectError) {
        console.error(`Error fetching project details for project ID ${investment.project_id}:`, projectError.message);
      }
    }));
    
    // Hitung total investasi dari semua proyek
    const totalInvestment = investments.reduce((sum, investment) => sum + investment.investment_amount, 0);
    
    // Format data untuk respons dengan menggabungkan detail proyek
    const formattedInvestments = investments.map(investment => {
      // Cari detail proyek yang sesuai dengan investasi ini
      const projectDetail = projectDetails.find(item => item.investment_id === investment.id);
      
      return {
        id: investment.id,
        project_id: investment.project_id,
        investment_amount: investment.investment_amount,
        investment_date: investment.created_at,
        status: investment.status,
        project: projectDetail ? projectDetail.project_data : null,
        formatted: {
          investment_amount: formatToRupiah(investment.investment_amount)
        }
      };
    });
    
    // Return hasil
    res.status(200).json({
      status: 'success',
      data: {
        investor: {
          id: user.id,
          name: user.nama_lengkap,
          phone: user.nomor_login
        },
        investment_summary: {
          total_amount: totalInvestment,
          total_projects: investments.length,
          formatted: {
            total_amount: formatToRupiah(totalInvestment)
          }
        },
        investments: formattedInvestments
      }
    });
  } catch (error) {
    console.error('Error mengambil data investasi:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengambil data investasi',
      error: error.message
    });
  }
});

/**
 * ENDPOINT: GET INVESTMENT STATISTICS BY INVESTOR ID
 * Description: Returns statistics about investor's investments (total, avg, latest, etc.)
 */
app.get('/investors/:userId/investment-stats', async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Periksa apakah user ada
    const { data: user, error: userError } = await supabaseTwo
      .from('users')
      .select('id')
      .eq('id', userId)
      .single();
      
    if (userError || !user) {
      return res.status(404).json({
        status: 'error',
        message: 'Investor tidak ditemukan'
      });
    }
    
    // Ambil semua investasi dari investor ini
    const { data: investments, error: investmentsError } = await supabaseTwo
      .from('project_investors')
      .select(`
        investment_amount,
        status,
        created_at,
        project:project_id (
          status
        )
      `)
      .eq('user_id', userId);
    
    if (investmentsError) {
      throw investmentsError;
    }
    
    // Kalkulasi statistik
    const totalInvestment = investments.reduce((sum, investment) => sum + investment.investment_amount, 0);
    const activeInvestments = investments.filter(inv => inv.project && inv.project.status === 'active');
    const completedInvestments = investments.filter(inv => inv.project && inv.project.status === 'completed');
    const pendingInvestments = investments.filter(inv => inv.project && inv.project.status === 'pending');
    
    const totalActiveInvestment = activeInvestments.reduce((sum, inv) => sum + inv.investment_amount, 0);
    const totalCompletedInvestment = completedInvestments.reduce((sum, inv) => sum + inv.investment_amount, 0);
    const totalPendingInvestment = pendingInvestments.reduce((sum, inv) => sum + inv.investment_amount, 0);
    
    const avgInvestmentAmount = investments.length > 0 ? totalInvestment / investments.length : 0;
    
    // Urutkan investasi berdasarkan tanggal dan ambil yang terbaru
    const sortedInvestments = [...investments].sort((a, b) => 
      new Date(b.created_at) - new Date(a.created_at)
    );
    const latestInvestment = sortedInvestments.length > 0 ? sortedInvestments[0] : null;
    
    // Return statistik
    res.status(200).json({
      status: 'success',
      data: {
        total_investment: totalInvestment,
        total_projects: investments.length,
        active_investments: {
          count: activeInvestments.length,
          amount: totalActiveInvestment,
        },
        completed_investments: {
          count: completedInvestments.length,
          amount: totalCompletedInvestment,
        },
        pending_investments: {
          count: pendingInvestments.length,
          amount: totalPendingInvestment,
        },
        average_investment: avgInvestmentAmount,
        latest_investment: latestInvestment ? {
          amount: latestInvestment.investment_amount,
          date: latestInvestment.created_at
        } : null,
        formatted: {
          total_investment: formatToRupiah(totalInvestment),
          active_investments_amount: formatToRupiah(totalActiveInvestment),
          completed_investments_amount: formatToRupiah(totalCompletedInvestment),
          pending_investments_amount: formatToRupiah(totalPendingInvestment),
          average_investment: formatToRupiah(avgInvestmentAmount),
          latest_investment_amount: latestInvestment ? formatToRupiah(latestInvestment.investment_amount) : null
        }
      }
    });
  } catch (error) {
    console.error('Error mengambil statistik investasi:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengambil statistik investasi',
      error: error.message
    });
  }
});


/**
 * CREATE NEW PAYMENT TRANSACTION
 * POST /api/payment-transactions
 */
app.post('/payment-transactions', async (req, res) => {
  try {
    const { 
      transaction_id, 
      amount, 
      order_id, 
      product_name, 
      buyer_name,
      buyer_email,
      buyer_phone,
      type,
      user_id
    } = req.body;
    
    // Validasi data wajib
    if (!transaction_id || !amount || !order_id || !buyer_name || !type) {
      return res.status(400).json({
        status: 'error',
        message: 'transaction_id, amount, order_id, buyer_name, dan type diperlukan'
      });
    }
    
    // Validasi type
    const validTypes = ['topup', 'payment', 'withdrawal', 'transfer'];
    if (!validTypes.includes(type)) {
      return res.status(400).json({
        status: 'error',
        message: `Type harus berupa salah satu dari: ${validTypes.join(', ')}`
      });
    }
    
    // Jika user_id disediakan, periksa apakah pengguna ada
    if (user_id) {
      const { data: user, error: userError } = await supabaseTwo
        .from('usrs_kreditur_berka')
        .select('id')
        .eq('id', user_id)
        .single();
        
      if (userError) {
        return res.status(404).json({
          status: 'error',
          message: 'Pengguna tidak ditemukan',
          error: userError.message
        });
      }
    }
    
    // Buat transaksi baru
    const { data, error } = await supabaseTwo
      .from('payment_transactions')
      .insert({
        transaction_id,
        amount,
        order_id,
        product_name: product_name || 'Top Up Saldo',
        buyer_name,
        buyer_email,
        buyer_phone,
        type,
        status: 'Pending', // Status awal selalu Pending
        user_id
      })
      .select()
      .single();
    
    if (error) {
      throw error;
    }
    
    // Format data untuk respons
    const formattedData = {
      ...data,
      formatted: {
        amount: formatToRupiah(data.amount)
      }
    };
    
    res.status(201).json({
      status: 'success',
      message: 'Transaksi pembayaran berhasil dibuat',
      data: formattedData
    });
  } catch (error) {
    console.error('Error membuat transaksi:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal membuat transaksi pembayaran',
      error: error.message
    });
  }
});

/**
 * GET ALL PAYMENT TRANSACTIONS
 * GET /api/payment-transactions
 * Query parameters: user_id, status, type
 */
app.get('/payment-transactions', async (req, res) => {
  try {
    const { user_id, status, type } = req.query;
    
    let query = supabaseTwo
      .from('payment_transactions')
      .select('*')
      .order('created_at', { ascending: false });
    
    // Filter berdasarkan user_id jika ada
    if (user_id) {
      query = query.eq('user_id', user_id);
    }
    
    // Filter berdasarkan status jika ada
    if (status) {
      query = query.eq('status', status);
    }
    
    // Filter berdasarkan type jika ada
    if (type) {
      query = query.eq('type', type);
    }
    
    const { data, error } = await query;
    
    if (error) {
      throw error;
    }
    
    // Format data untuk respons
    const formattedData = data.map(transaction => ({
      ...transaction,
      formatted: {
        amount: formatToRupiah(transaction.amount)
      }
    }));
    
    res.status(200).json({
      status: 'success',
      count: data.length,
      data: formattedData
    });
  } catch (error) {
    console.error('Error mengambil data transaksi:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengambil data transaksi',
      error: error.message
    });
  }
});

/**
 * GET TRANSACTION BY ID
 * GET /api/payment-transactions/:id
 */
app.get('/payment-transactions/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;
    
    console.log(`Fetching transactions for user_id: ${user_id}`);
    
    // Using .eq() without .single() to get all transactions for this user
    const { data, error } = await supabaseTwo
      .from('payment_transactions')
      .select('*')
      .eq('user_id', user_id);
    
    if (error) {
      throw error;
    }
    
    // Check if data is empty
    if (!data || data.length === 0) {
      return res.status(200).json({  // Using 200 instead of 404 to indicate successful request but empty results
        status: 'success',
        message: 'No transactions found for this user',
        data: []
      });
    }
    
    // Format each transaction
    const formattedData = data.map(transaction => ({
      ...transaction,
      formatted: {
        amount: formatToRupiah(transaction.amount)
      }
    }));
    
    res.status(200).json({
      status: 'success',
      message: `Found ${formattedData.length} transactions`,
      data: formattedData
    });
  } catch (error) {
    console.error('Error fetching transaction data:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch transaction data',
      error: error.message
    });
  }
});


/**
 * GET TRANSACTION BY TRANSACTION ID
 * GET /api/payment-transactions/transaction/:transactionId
 */
app.get('/payment-transactions/transaction/:transactionId', async (req, res) => {
  try {
    const { transactionId } = req.params;
    
    const { data, error } = await supabaseTwo
      .from('payment_transactions')
      .select('*')
      .eq('transaction_id', transactionId)
      .single();
    
    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({
          status: 'error',
          message: 'Transaksi tidak ditemukan'
        });
      }
      throw error;
    }
    
    // Format data untuk respons
    const formattedData = {
      ...data,
      formatted: {
        amount: formatToRupiah(data.amount)
      }
    };
    
    res.status(200).json({
      status: 'success',
      data: formattedData
    });
  } catch (error) {
    console.error('Error mengambil data transaksi:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengambil data transaksi',
      error: error.message
    });
  }
});

/**
 * UPDATE TRANSACTION STATUS
 * PATCH /api/payment-transactions/:id/status
 */
app.patch('/payment-transactions/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    
    if (!status) {
      return res.status(400).json({
        status: 'error',
        message: 'Status diperlukan'
      });
    }
    
    // Validasi status
    const validStatuses = ['Pending', 'Completed', 'Failed'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        status: 'error',
        message: 'Status harus berupa Pending, Completed, atau Failed'
      });
    }
    
    // Ambil data transaksi sebelum diupdate
    const { data: transaction, error: getError } = await supabaseTwo
      .from('payment_transactions')
      .select('id, user_id, amount, status, type')
      .eq('id', id)
      .single();
    
    if (getError || !transaction) {
      return res.status(404).json({
        status: 'error',
        message: 'Transaksi tidak ditemukan'
      });
    }
    
    // Cek apakah status sudah Completed, jika ya, tidak bisa diubah lagi
    if (transaction.status === 'Completed' && status !== 'Completed') {
      return res.status(400).json({
        status: 'error',
        message: 'Transaksi yang sudah Completed tidak dapat diubah statusnya'
      });
    }
    
    // Jika status berubah menjadi Completed dan tipe transaksi adalah topup, tambahkan saldo user
    let balanceUpdateResult = null;
    
    if (status === 'Completed' && transaction.status !== 'Completed' && 
        transaction.type === 'topup' && transaction.user_id) {
      
      // Cek apakah user sudah punya saldo
      const { data: userBalance, error: balanceError } = await supabaseTwo
        .from('user_balance')
        .select('id, total_balance')
        .eq('user_id', transaction.user_id)
        .single();
      
      if (balanceError && balanceError.code !== 'PGRST116') {
        throw balanceError;
      }
      
      // Jika user belum punya saldo, buat data saldo baru
      if (!userBalance) {
        const { data: newBalance, error: createError } = await supabaseTwo
          .from('user_balance')
          .insert({
            user_id: transaction.user_id,
            total_balance: transaction.amount
          })
          .select()
          .single();
        
        if (createError) {
          throw createError;
        }
        
        balanceUpdateResult = {
          previous_balance: 0,
          added_amount: transaction.amount,
          current_balance: transaction.amount
        };
      } else {
        // Jika user sudah punya saldo, update saldo dengan menambahkan amount
        const newBalance = userBalance.total_balance + transaction.amount;
        
        const { data: updatedBalance, error: updateError } = await supabaseTwo
          .from('user_balance')
          .update({ 
            total_balance: newBalance,
            updated_at: new Date().toISOString()
          })
          .eq('id', userBalance.id)
          .select()
          .single();
        
        if (updateError) {
          throw updateError;
        }
        
        balanceUpdateResult = {
          previous_balance: userBalance.total_balance,
          added_amount: transaction.amount,
          current_balance: newBalance
        };
      }
    }
    
    // Update status transaksi
    const { data, error } = await supabaseTwo
      .from('payment_transactions')
      .update({ 
        status,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();
    
    if (error) {
      throw error;
    }
    
    // Format data untuk respons
    const formattedData = {
      ...data,
      formatted: {
        amount: formatToRupiah(data.amount)
      }
    };
    
    // Jika ada update saldo, format data saldo
    if (balanceUpdateResult) {
      balanceUpdateResult = {
        ...balanceUpdateResult,
        formatted: {
          previous_balance: formatToRupiah(balanceUpdateResult.previous_balance),
          added_amount: formatToRupiah(balanceUpdateResult.added_amount),
          current_balance: formatToRupiah(balanceUpdateResult.current_balance)
        }
      };
    }
    
    res.status(200).json({
      status: 'success',
      message: `Status transaksi berhasil diubah menjadi ${status}`,
      data: formattedData,
      balance_update: balanceUpdateResult
    });
  } catch (error) {
    console.error('Error mengubah status transaksi:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengubah status transaksi',
      error: error.message
    });
  }
});

/**
 * UPDATE TRANSACTION BY TRANSACTION ID
 * PATCH /api/payment-transactions/transaction/:transactionId/status
 */
app.patch('/payment-transactions/transaction/:transactionId/status', async (req, res) => {
  try {
    const { transactionId } = req.params;
    const { status } = req.body;
    
    if (!status) {
      return res.status(400).json({
        status: 'error',
        message: 'Status diperlukan'
      });
    }
    
    // Validasi status
    const validStatuses = ['Pending', 'Completed', 'Failed'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        status: 'error',
        message: 'Status harus berupa Pending, Completed, atau Failed'
      });
    }
    
    // Ambil data transaksi sebelum diupdate
    const { data: transaction, error: getError } = await supabaseTwo
      .from('payment_transactions')
      .select('id, user_id, amount, status, type')
      .eq('transaction_id', transactionId)
      .single();
    
    if (getError || !transaction) {
      return res.status(404).json({
        status: 'error',
        message: 'Transaksi tidak ditemukan'
      });
    }
    
    // Cek apakah status sudah Completed, jika ya, tidak bisa diubah lagi
    if (transaction.status === 'Completed' && status !== 'Completed') {
      return res.status(400).json({
        status: 'error',
        message: 'Transaksi yang sudah Completed tidak dapat diubah statusnya'
      });
    }
    
    // Jika status berubah menjadi Completed dan tipe transaksi adalah topup, tambahkan saldo user
    let balanceUpdateResult = null;
    
    if (status === 'Completed' && transaction.status !== 'Completed' && 
        transaction.type === 'topup' && transaction.user_id) {
      
      // Cek apakah user sudah punya saldo
      const { data: userBalance, error: balanceError } = await supabaseTwo
        .from('user_balance')
        .select('id, total_balance')
        .eq('user_id', transaction.user_id)
        .single();
      
      if (balanceError && balanceError.code !== 'PGRST116') {
        throw balanceError;
      }
      
      // Jika user belum punya saldo, buat data saldo baru
      if (!userBalance) {
        const { data: newBalance, error: createError } = await supabaseTwo
          .from('user_balance')
          .insert({
            user_id: transaction.user_id,
            total_balance: transaction.amount
          })
          .select()
          .single();
        
        if (createError) {
          throw createError;
        }
        
        balanceUpdateResult = {
          previous_balance: 0,
          added_amount: transaction.amount,
          current_balance: transaction.amount
        };
      } else {
        // Jika user sudah punya saldo, update saldo dengan menambahkan amount
        const newBalance = userBalance.total_balance + transaction.amount;
        
        const { data: updatedBalance, error: updateError } = await supabaseTwo
          .from('user_balance')
          .update({ 
            total_balance: newBalance,
            updated_at: new Date().toISOString()
          })
          .eq('id', userBalance.id)
          .select()
          .single();
        
        if (updateError) {
          throw updateError;
        }
        
        balanceUpdateResult = {
          previous_balance: userBalance.total_balance,
          added_amount: transaction.amount,
          current_balance: newBalance
        };
      }
    }
    
    // Update status transaksi
    const { data, error } = await supabaseTwo
      .from('payment_transactions')
      .update({ 
        status,
        updated_at: new Date().toISOString()
      })
      .eq('transaction_id', transactionId)
      .select()
      .single();
    
    if (error) {
      throw error;
    }
    
    // Format data untuk respons
    const formattedData = {
      ...data,
      formatted: {
        amount: formatToRupiah(data.amount)
      }
    };
    
    // Jika ada update saldo, format data saldo
    if (balanceUpdateResult) {
      balanceUpdateResult = {
        ...balanceUpdateResult,
        formatted: {
          previous_balance: formatToRupiah(balanceUpdateResult.previous_balance),
          added_amount: formatToRupiah(balanceUpdateResult.added_amount),
          current_balance: formatToRupiah(balanceUpdateResult.current_balance)
        }
      };
    }
    
    res.status(200).json({
      status: 'success',
      message: `Status transaksi berhasil diubah menjadi ${status}`,
      data: formattedData,
      balance_update: balanceUpdateResult
    });
  } catch (error) {
    console.error('Error mengubah status transaksi:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengubah status transaksi',
      error: error.message
    });
  }
});


// iPaymu Configuration PROD
// const IPAYMU_VA = '1179005183013667'; // Production VA
// const IPAYMU_API_KEY = '4B37DA86-79D1-4FF3-9D8D-27B20AC2DC5C'; // Production API Key
// const IPAYMU_BASE_URL = 'https://my.ipaymu.com/api/v2'; // Production URL


// 1. POST: Buat request withdraw baru
app.post('/withdraw-requests', async (req, res) => {
  try {
    const { user_id, amount_withdraw, account_number, bank_account, notes } = req.body;
    
    // Validasi input
    if (!user_id || !amount_withdraw || !account_number || !bank_account) {
      return res.status(400).json({
        status: 'error',
        message: 'user_id, amount_withdraw, account_number, dan bank_account wajib diisi'
      });
    }
    
    // Validasi jumlah withdraw
    if (parseFloat(amount_withdraw) <= 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Jumlah withdraw harus lebih dari 0'
      });
    }
    
    // Validasi saldo user
    const { data: userBalance, error: balanceError } = await supabaseTwo
      .from('user_balance')
      .select('total_balance')
      .eq('user_id', user_id)
      .single();
      
    if (balanceError) {
      return res.status(400).json({
        status: 'error',
        message: 'Gagal memverifikasi saldo pengguna',
        error: balanceError.message
      });
    }
    
    // Cek apakah saldo cukup
    if (userBalance.total_balance < parseFloat(amount_withdraw)) {
      return res.status(400).json({
        status: 'error',
        message: 'Saldo tidak mencukupi untuk melakukan penarikan',
        available_balance: userBalance.total_balance
      });
    }
    
    // Buat request withdraw
    const { data, error } = await supabase
      .from('request_withdraw')
      .insert({
        user_id,
        amount_withdraw: parseFloat(amount_withdraw),
        account_number,
        bank_account,
        notes,
        status: 'pending',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .select()
      .single();
      
    if (error) {
      throw error;
    }
    
    // Kurangi saldo user sementara (pending withdraw)
    const { error: updateError } = await supabase
      .from('user_balance')
      .update({ 
        total_balance: userBalance.total_balance - parseFloat(amount_withdraw),
        updated_at: new Date().toISOString()
      })
      .eq('user_id', user_id);
      
    if (updateError) {
      // Rollback: batalkan request withdraw jika gagal update saldo
      await supabase
        .from('request_withdraw')
        .delete()
        .eq('id', data.id);
        
      throw updateError;
    }
    
    // Format respons
    const formattedData = {
      ...data,
      formatted: {
        amount_withdraw: formatToRupiah(data.amount_withdraw)
      }
    };
    
    res.status(201).json({
      status: 'success',
      message: 'Request withdraw berhasil dibuat',
      data: formattedData
    });
  } catch (error) {
    console.error('Error membuat request withdraw:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal membuat request withdraw',
      error: error.message
    });
  }
});

// 2. GET: Ambil semua request withdraw (dengan filter dan pagination)
app.get('/withdraw-requests', async (req, res) => {
  try {
    const { user_id, status, limit = 10, page = 1 } = req.query;
    
    // Buat query dasar untuk withdraw requests
    let query = supabaseTwo
      .from('request_withdraw')
      .select('*', { count: 'exact' });
    
    // Tambahkan filter jika ada
    if (user_id) {
      query = query.eq('user_id', user_id);
    }
    
    if (status) {
      query = query.eq('status', status);
    }
    
    // Tambahkan pagination
    const from = (page - 1) * limit;
    const to = from + (limit - 1);
    
    query = query
      .order('created_at', { ascending: false })
      .range(from, to);
    
    // Eksekusi query
    const { data, error, count } = await query;
    
    if (error) {
      throw error;
    }
    
    // Jika tidak ada data, langsung return
    if (!data || data.length === 0) {
      return res.status(200).json({
        status: 'success',
        count: 0,
        page: parseInt(page),
        limit: parseInt(limit),
        total_pages: 0,
        data: []
      });
    }
    
    // Kumpulkan semua user_id yang unik
    const userIds = [...new Set(data.map(item => item.user_id))];
    
    // Query data user berdasarkan ID
    const { data: userData, error: userError } = await supabaseTwo
      .from('usrs_kreditur_berka')
      .select('id, nama_lengkap, email, nomor_wa')
      .in('id', userIds);
      
    if (userError) {
      console.warn('Error saat mengambil data user:', userError);
      // Lanjutkan meskipun ada error pada data user
    }
    
    // Buat mapping user untuk akses cepat
    const userMap = {};
    if (userData) {
      userData.forEach(user => {
        userMap[user.id] = user;
      });
    }
    
    // Format data untuk respons dan gabungkan dengan data user
    const formattedData = data.map(item => ({
      ...item,
      // Tambahkan data user jika tersedia
      user_name: userMap[item.user_id]?.nama_lengkap || 'Tidak Diketahui',
      user_email: userMap[item.user_id]?.email || '-',
      user_phone: userMap[item.user_id]?.no_telp || '-',
      formatted: {
        amount_withdraw: formatToRupiah(item.amount_withdraw),
        created_at: new Date(item.created_at).toLocaleDateString('id-ID'),
        updated_at: new Date(item.updated_at).toLocaleDateString('id-ID')
      }
    }));
    
    res.status(200).json({
      status: 'success',
      count,
      page: parseInt(page),
      limit: parseInt(limit),
      total_pages: Math.ceil(count / limit),
      data: formattedData
    });
  } catch (error) {
    console.error('Error mengambil data withdraw:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengambil data withdraw',
      error: error.message
    });
  }
});

// 3. GET: Ambil detail request withdraw berdasarkan ID
app.get('/withdraw-requests/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabaseTwo
      .from('request_withdraw')
      .select('*')
      .eq('id', id)
      .single();
    
    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({
          status: 'error',
          message: 'Request withdraw tidak ditemukan'
        });
      }
      throw error;
    }
    
    // Format data untuk respons
    const formattedData = {
      ...data,
      formatted: {
        amount_withdraw: formatToRupiah(data.amount_withdraw),
        created_at: new Date(data.created_at).toLocaleDateString('id-ID'),
        updated_at: new Date(data.updated_at).toLocaleDateString('id-ID'),
        completed_at: data.completed_at ? new Date(data.completed_at).toLocaleDateString('id-ID') : null,
        rejected_at: data.rejected_at ? new Date(data.rejected_at).toLocaleDateString('id-ID') : null
      }
    };
    
    res.status(200).json({
      status: 'success',
      data: formattedData
    });
  } catch (error) {
    console.error('Error mengambil detail withdraw:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengambil detail withdraw',
      error: error.message
    });
  }
});

// 4. PATCH: Update status request withdraw
app.patch('/withdraw-requests/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, rejected_reason } = req.body;
    
    // Validasi status
    if (!status) {
      return res.status(400).json({
        status: 'error',
        message: 'Status wajib diisi'
      });
    }
    
    if (!['pending', 'completed', 'rejected'].includes(status)) {
      return res.status(400).json({
        status: 'error',
        message: 'Status harus salah satu dari: pending, completed, atau rejected'
      });
    }
    
    // Validasi alasan penolakan jika status = rejected
    if (status === 'rejected' && !rejected_reason) {
      return res.status(400).json({
        status: 'error',
        message: 'Alasan penolakan (rejected_reason) wajib diisi jika status = rejected'
      });
    }
    
    // Ambil data withdraw sebelumnya
    const { data: previousData, error: fetchError } = await supabaseTwo
      .from('request_withdraw')
      .select('*')
      .eq('id', id)
      .single();
    
    if (fetchError) {
      if (fetchError.code === 'PGRST116') {
        return res.status(404).json({
          status: 'error',
          message: 'Request withdraw tidak ditemukan'
        });
      }
      throw fetchError;
    }
    
    // Jika status sama, tidak perlu update
    if (previousData.status === status) {
      return res.status(200).json({
        status: 'success',
        message: `Status sudah ${status}`,
        data: previousData
      });
    }
    
    // Siapkan data update
    const updateData = {
      status,
      updated_at: new Date().toISOString()
    };
    
    // Tambahkan field khusus berdasarkan status
    if (status === 'completed') {
      updateData.completed_at = new Date().toISOString();
    } else if (status === 'rejected') {
      updateData.rejected_at = new Date().toISOString();
      updateData.rejected_reason = rejected_reason;
      
      // Kembalikan dana ke saldo pengguna jika ditolak
      if (previousData.status === 'pending') {
        const { data: userBalance, error: balanceError } = await supabaseTwo
          .from('user_balance')
          .select('id, total_balance')
          .eq('user_id', previousData.user_id)
          .single();
          
        if (balanceError) {
          throw balanceError;
        }
        
        // Update saldo pengguna
        const { error: updateBalanceError } = await supabaseTwo
          .from('user_balance')
          .update({
            total_balance: userBalance.total_balance + parseFloat(previousData.amount_withdraw),
            updated_at: new Date().toISOString()
          })
          .eq('id', userBalance.id);
          
        if (updateBalanceError) {
          throw updateBalanceError;
        }
      }
    }
    
    // Update status withdraw
    const { data, error } = await supabaseTwo
      .from('request_withdraw')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();
    
    if (error) {
      throw error;
    }
    
    // Format data untuk respons
    const formattedData = {
      ...data,
      formatted: {
        amount_withdraw: formatToRupiah(data.amount_withdraw),
        created_at: new Date(data.created_at).toLocaleDateString('id-ID'),
        updated_at: new Date(data.updated_at).toLocaleDateString('id-ID'),
        completed_at: data.completed_at ? new Date(data.completed_at).toLocaleDateString('id-ID') : null,
        rejected_at: data.rejected_at ? new Date(data.rejected_at).toLocaleDateString('id-ID') : null
      }
    };
    
    res.status(200).json({
      status: 'success',
      message: `Status withdraw berhasil diubah menjadi ${status}`,
      data: formattedData
    });
  } catch (error) {
    console.error('Error mengubah status withdraw:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengubah status withdraw',
      error: error.message
    });
  }
});

// 5. GET: Summary withdraw by user ID
app.get('/users/:userId/withdraw-summary', async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Query untuk mendapatkan summary withdraw
    const { data: withdrawData, error } = await supabaseTwo
      .from('request_withdraw')
      .select('*')
      .eq('user_id', userId);
    
    if (error) {
      throw error;
    }
    
    // Hitung summary
    const totalWithdrawn = withdrawData
      .filter(item => item.status === 'completed')
      .reduce((sum, item) => sum + parseFloat(item.amount_withdraw), 0);
      
    const pendingWithdraw = withdrawData
      .filter(item => item.status === 'pending')
      .reduce((sum, item) => sum + parseFloat(item.amount_withdraw), 0);
      
    const rejectedWithdraw = withdrawData
      .filter(item => item.status === 'rejected')
      .reduce((sum, item) => sum + parseFloat(item.amount_withdraw), 0);
    
    const completedCount = withdrawData.filter(item => item.status === 'completed').length;
    const pendingCount = withdrawData.filter(item => item.status === 'pending').length;
    const rejectedCount = withdrawData.filter(item => item.status === 'rejected').length;
    
    // Tambahkan data saldo terkini
    const { data: balanceData, error: balanceError } = await supabaseTwo
      .from('user_balance')
      .select('total_balance')
      .eq('user_id', userId)
      .single();
      
    if (balanceError && balanceError.code !== 'PGRST116') {
      throw balanceError;
    }
    
    const currentBalance = balanceData ? balanceData.total_balance : 0;
    
    // Format respons
    const summary = {
      total_withdrawn: totalWithdrawn,
      pending_withdraw: pendingWithdraw,
      rejected_withdraw: rejectedWithdraw,
      current_balance: currentBalance,
      total_withdraw_count: withdrawData.length,
      completed_count: completedCount,
      pending_count: pendingCount,
      rejected_count: rejectedCount,
      formatted: {
        total_withdrawn: formatToRupiah(totalWithdrawn),
        pending_withdraw: formatToRupiah(pendingWithdraw),
        rejected_withdraw: formatToRupiah(rejectedWithdraw),
        current_balance: formatToRupiah(currentBalance)
      }
    };
    
    res.status(200).json({
      status: 'success',
      data: summary
    });
  } catch (error) {
    console.error('Error mengambil summary withdraw:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengambil summary withdraw',
      error: error.message
    });
  }
});



// GET: Daftar pengajuan cicilan (dengan filter)
app.get('/installments', async (req, res) => {
  try {
    const { user_id, status, limit = 10, page = 1 } = req.query;
    
    // Membangun query dasar
    let query = supabaseTwo
      .from('installment_applications')
      .select('*', { count: 'exact' });
    
    // Menambahkan filter jika ada
    if (user_id) {
      query = query.eq('user_id', user_id);
    }
    
    if (status) {
      query = query.eq('status', status);
    }
    
    // Pagination
    const from = (page - 1) * limit;
    const to = from + (limit - 1);
    
    query = query
      .order('tanggal_pengajuan', { ascending: false })
      .range(from, to);
    
    // Eksekusi query
    const { data, error, count } = await query;
    
    if (error) {
      throw error;
    }
    
    // Format data untuk respons
    const formattedData = data.map(item => ({
      ...item,
      formatted: {
        total_harga: formatRupiah(item.total_harga),
        cicilan_per_bulan: formatRupiah(item.cicilan_per_bulan),
        uang_muka: formatRupiah(item.uang_muka),
        tanggal_pengajuan: formatDate(item.tanggal_pengajuan),
        tanggal_persetujuan: formatDate(item.tanggal_persetujuan)
      }
    }));
    
    res.status(200).json({
      status: 'success',
      count,
      page: parseInt(page),
      limit: parseInt(limit),
      total_pages: Math.ceil(count / limit),
      data: formattedData
    });
  } catch (error) {
    console.error('Error fetching installments:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch installment data',
      error: error.message
    });
  }
});

app.put('/installments/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { 
      user_id,
      nama_barang,
      total_harga, 
      durasi_cicilan,
      cicilan_per_bulan, 
      uang_muka, 
      tanggal_pengajuan,
      tanggal_persetujuan,
      status,
      reason,
      tanggal_konfirmasi
    } = req.body;

    // Validate input
    if (!id) {
      return res.status(400).json({
        status: 'error',
        message: 'Installment ID is required'
      });
    }

    // Prepare update object with only provided fields
    const updateData = {};
    
    // Add fields to update only if they are provided
    if (user_id) updateData.user_id = user_id;
    if (nama_barang) updateData.nama_barang = nama_barang;
    if (total_harga) updateData.total_harga = total_harga;
    if (durasi_cicilan) updateData.durasi_cicilan = durasi_cicilan;
    if (cicilan_per_bulan) updateData.cicilan_per_bulan = cicilan_per_bulan;
    if (uang_muka) updateData.uang_muka = uang_muka;
    if (tanggal_pengajuan) updateData.tanggal_pengajuan = tanggal_pengajuan;
    if (tanggal_persetujuan) updateData.tanggal_persetujuan = tanggal_persetujuan;
    if (status) updateData.status = status;
    if (reason !== undefined) updateData.reason = reason;
    if (tanggal_konfirmasi) updateData.tanggal_konfirmasi = tanggal_konfirmasi;
    
    // Add updated_at timestamp
    updateData.updated_at = new Date().toISOString();

    // Perform the update
    const { data, error } = await supabaseTwo
      .from('installment_applications')
      .update(updateData)
      .eq('id', id)
      .select();

    // Check for errors
    if (error) {
      throw error;
    }

    // Check if any record was updated
    if (!data || data.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Installment not found'
      });
    }

    // Format the updated data for response
    const formattedData = {
      ...data[0],
      formatted: {
        total_harga: formatRupiah(data[0].total_harga),
        cicilan_per_bulan: formatRupiah(data[0].cicilan_per_bulan),
        uang_muka: formatRupiah(data[0].uang_muka),
        tanggal_pengajuan: formatDate(data[0].tanggal_pengajuan),
        tanggal_persetujuan: formatDate(data[0].tanggal_persetujuan)
      }
    };

    // Successful response
    res.status(200).json({
      status: 'success',
      message: 'Installment updated successfully',
      data: formattedData
    });

  } catch (error) {
    console.error('Error updating installment:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to update installment',
      error: error.message
    });
  }
});

// Helper functions (assumed to be defined elsewhere)




// GET: Detail pengajuan cicilan berdasarkan ID
app.get('/installments/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Dapatkan data cicilan
    const { data: installment, error: installmentError } = await supabaseTwo
      .from('installment_applications')
      .select('*')
      .eq('id', id)
      .single();
    
    if (installmentError) {
      return res.status(404).json({
        status: 'error',
        message: 'Installment application not found'
      });
    }
    
    // Dapatkan data pembayaran terkait jika cicilan sudah disetujui
    let payments = [];
    if (installment.status === 'approved') {
      const { data: paymentData, error: paymentError } = await supabaseTwo
        .from('installment_payments')
        .select('*')
        .eq('installment_id', id)
        .order('angsuran_ke', { ascending: true });
      
      if (!paymentError) {
        payments = paymentData;
      }
    }
    
    // Format data
    const formattedInstallment = {
      ...installment,
      formatted: {
        total_harga: formatRupiah(installment.total_harga),
        cicilan_per_bulan: formatRupiah(installment.cicilan_per_bulan),
        uang_muka: formatRupiah(installment.uang_muka),
        tanggal_pengajuan: formatDate(installment.tanggal_pengajuan),
        tanggal_persetujuan: formatDate(installment.tanggal_persetujuan)
      }
    };
    
    const formattedPayments = payments.map(payment => ({
      ...payment,
      formatted: {
        jumlah_pembayaran: formatRupiah(payment.jumlah_pembayaran),
        jatuh_tempo: formatDate(payment.jatuh_tempo),
        tanggal_pembayaran: formatDate(payment.tanggal_pembayaran)
      }
    }));
    
    res.status(200).json({
      status: 'success',
      data: {
        installment: formattedInstallment,
        payments: formattedPayments
      }
    });
  } catch (error) {
    console.error('Error fetching installment details:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch installment details',
      error: error.message
    });
  }
});

// POST: Buat pengajuan cicilan baru
app.post('/installments', async (req, res) => {
  try {
    const {
      user_id,
      nama_barang,
      total_harga,
      durasi_cicilan,
      cicilan_per_bulan,
      uang_muka = 0
    } = req.body;
    
    // Validasi input
    if (!user_id || !nama_barang || !total_harga || !durasi_cicilan) {
      return res.status(400).json({
        status: 'error',
        message: 'Missing required fields'
      });
    }
    
    // Hitung cicilan per bulan
    
    // Insert cicilan baru
    const { data, error } = await supabaseTwo
      .from('installment_applications')
      .insert({
        user_id,
        nama_barang,
        total_harga,
        durasi_cicilan,
        cicilan_per_bulan,
        uang_muka,
        tanggal_pengajuan: new Date().toISOString(),
        status: 'pending'
      })
      .select()
      .single();
    
    if (error) {
      throw error;
    }
    
    // Format data respons
    const formattedData = {
      ...data,
      formatted: {
        total_harga: formatRupiah(data.total_harga),
        cicilan_per_bulan: formatRupiah(data.cicilan_per_bulan),
        uang_muka: formatRupiah(data.uang_muka),
        tanggal_pengajuan: formatDate(data.tanggal_pengajuan)
      }
    };
    
    res.status(201).json({
      status: 'success',
      message: 'Installment application created successfully',
      data: formattedData
    });
  } catch (error) {
    console.error('Error creating installment application:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to create installment application',
      error: error.message
    });
  }
});

// PATCH: Update status pengajuan cicilan (untuk admin)
app.patch('/installments/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, reason } = req.body;
    
    // Validasi status
    if (!status || !['pending', 'confirmed', 'approved', 'rejected'].includes(status)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid status value'
      });
    }
    
    // Jika reject, harus ada alasan
    if (status === 'rejected' && !reason) {
      return res.status(400).json({
        status: 'error',
        message: 'Reason is required when rejecting an application'
      });
    }
    
    // Siapkan data update
    const updateData = {
      status,
      updated_at: new Date().toISOString()
    };
    
    // Tambahkan data tambahan berdasarkan status
    if (status === 'approved') {
      updateData.tanggal_persetujuan = new Date().toISOString();
      updateData.reason = null;
    } else if (status === 'rejected') {
      updateData.reason = reason;
    }
    
    // Update status
    const { data, error } = await supabaseTwo
      .from('installment_applications')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();
    
    if (error) {
      throw error;
    }
    
    // Format data untuk respons
    const formattedData = {
      ...data,
      formatted: {
        total_harga: formatRupiah(data.total_harga),
        cicilan_per_bulan: formatRupiah(data.cicilan_per_bulan),
        uang_muka: formatRupiah(data.uang_muka),
        tanggal_pengajuan: formatDate(data.tanggal_pengajuan),
        tanggal_persetujuan: formatDate(data.tanggal_persetujuan)
      }
    };
    
    res.status(200).json({
      status: 'success',
      message: `Installment application ${status} successfully`,
      data: formattedData
    });
  } catch (error) {
    console.error('Error updating installment status:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to update installment status',
      error: error.message
    });
  }
});


// Update Payment Status Endpoint (Supports Partial and Bulk Payments)
app.patch('/paymentscicilan/:paymentId', async (req, res) => {
  try {
    const { paymentId } = req.params;
    const { 
      status_pembayaran, 
      bukti_pembayaran, 
      keterangan,
      jumlah_dibayarkan, // Jumlah yang dibayarkan (untuk pembayaran sebagian)
      is_partial, // Flag untuk pembayaran sebagian
      bulk_payment_ids // Array ID pembayaran untuk pembayaran sekaligus
    } = req.body;
    
    // Validasi status
    if (!status_pembayaran || !['unpaid', 'paid', 'partial', 'late'].includes(status_pembayaran)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid payment status'
      });
    }
    
    // Jika ini adalah pembayaran sekaligus (bulk payment)
    if (bulk_payment_ids && Array.isArray(bulk_payment_ids) && bulk_payment_ids.length > 0) {
      // Siapkan data update untuk semua pembayaran
      const updateData = {
        status_pembayaran: 'paid',
        updated_at: new Date().toISOString(),
        tanggal_pembayaran: new Date().toISOString()
      };
      
      if (bukti_pembayaran) {
        updateData.bukti_pembayaran = bukti_pembayaran;
      }
      
      if (keterangan) {
        updateData.keterangan = keterangan;
      }
      
      // Update status semua pembayaran yang dipilih
      const { data, error } = await supabaseTwo
        .from('installment_payments')
        .update(updateData)
        .in('id', bulk_payment_ids)
        .select();
      
      if (error) {
        throw error;
      }
      
      // Format data respons
      const formattedData = data.map(item => ({
        ...item,
        formatted: {
          jumlah_pembayaran: formatRupiah(item.jumlah_pembayaran),
          jatuh_tempo: formatDate(item.jatuh_tempo),
          tanggal_pembayaran: formatDate(item.tanggal_pembayaran)
        }
      }));
      
      return res.status(200).json({
        status: 'success',
        message: `${bulk_payment_ids.length} payments updated to paid`,
        data: formattedData
      });
    }
    
    // Jika ini adalah pembayaran sebagian
    if (is_partial && jumlah_dibayarkan) {
      // Cari data pembayaran terlebih dahulu
      const { data: paymentData, error: fetchError } = await supabaseTwo
        .from('installment_payments')
        .select('*')
        .eq('id', paymentId)
        .single();
      
      if (fetchError) {
        throw fetchError;
      }
      
      // Validasi jumlah yang dibayarkan
      const amountToPay = parseFloat(jumlah_dibayarkan);
      const totalAmount = parseFloat(paymentData.jumlah_pembayaran);
      
      if (amountToPay <= 0 || amountToPay > totalAmount) {
        return res.status(400).json({
          status: 'error',
          message: 'Invalid payment amount'
        });
      }
      
      // Hitung sisa pembayaran
      const remainingAmount = totalAmount - amountToPay;
      
      // Siapkan data update untuk pembayaran sebagian
      const updateData = {
        status_pembayaran: remainingAmount > 0 ? 'partial' : 'paid',
        updated_at: new Date().toISOString(),
        jumlah_dibayarkan: amountToPay,
        sisa_pembayaran: remainingAmount,
      };
      
      // Tambahkan catatan pembayaran sebagian
      updateData.riwayat_pembayaran = paymentData.riwayat_pembayaran 
        ? [...paymentData.riwayat_pembayaran, { 
            tanggal: new Date().toISOString(), 
            jumlah: amountToPay,
            bukti: bukti_pembayaran || null,
            keterangan: keterangan || 'Pembayaran sebagian'
          }]
        : [{ 
            tanggal: new Date().toISOString(), 
            jumlah: amountToPay,
            bukti: bukti_pembayaran || null,
            keterangan: keterangan || 'Pembayaran sebagian'
          }];
      
      // Jika sudah lunas, tambahkan tanggal pembayaran
      if (remainingAmount <= 0) {
        updateData.tanggal_pembayaran = new Date().toISOString();
      }
      
      if (bukti_pembayaran) {
        updateData.bukti_pembayaran = bukti_pembayaran;
      }
      
      if (keterangan) {
        updateData.keterangan = keterangan;
      }
      
      // Update status pembayaran
      const { data, error } = await supabaseTwo
        .from('installment_payments')
        .update(updateData)
        .eq('id', paymentId)
        .select()
        .single();
      
      if (error) {
        throw error;
      }
      
      // Format data respons
      const formattedData = {
        ...data,
        formatted: {
          jumlah_pembayaran: formatRupiah(data.jumlah_pembayaran),
          jumlah_dibayarkan: formatRupiah(data.jumlah_dibayarkan || 0),
          sisa_pembayaran: formatRupiah(data.sisa_pembayaran || 0),
          jatuh_tempo: formatDate(data.jatuh_tempo),
          tanggal_pembayaran: formatDate(data.tanggal_pembayaran)
        }
      };
      
      return res.status(200).json({
        status: 'success',
        message: remainingAmount <= 0 ? 'Payment completed' : 'Partial payment processed',
        data: formattedData
      });
    }
    
    // Jika ini adalah pembayaran normal (non-partial, non-bulk)
    const updateData = {
      status_pembayaran,
      updated_at: new Date().toISOString()
    };
    
    // Tambahkan data lain jika ada
    if (status_pembayaran === 'paid') {
      updateData.tanggal_pembayaran = new Date().toISOString();
    }
    
    if (bukti_pembayaran) {
      updateData.bukti_pembayaran = bukti_pembayaran;
    }
    
    if (keterangan) {
      updateData.keterangan = keterangan;
    }
    
    // Update status
    const { data, error } = await supabaseTwo
      .from('installment_payments')
      .update(updateData)
      .eq('id', paymentId)
      .select()
      .single();
    
    if (error) {
      throw error;
    }
    
    // Format data respons
    const formattedData = {
      ...data,
      formatted: {
        jumlah_pembayaran: formatRupiah(data.jumlah_pembayaran),
        jatuh_tempo: formatDate(data.jatuh_tempo),
        tanggal_pembayaran: formatDate(data.tanggal_pembayaran)
      }
    };
    
    res.status(200).json({
      status: 'success',
      message: `Payment status updated to ${status_pembayaran}`,
      data: formattedData
    });
  } catch (error) {
    console.error('Error updating payment status:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to update payment status',
      error: error.message
    });
  }
});


// ============= API PEMBAYARAN CICILAN =============

// GET: Daftar pembayaran cicilan berdasarkan installment_id


app.get('/installment/payment', async (req, res) => {
  try {
    const { page = 1, limit = 10, status = 'approved' } = req.query;
    const offset = (page - 1) * limit;
    
    console.log('Query params:', { page, limit, status });
    
    // Pertama, periksa apakah tabel installment_payments ada data
    const { count: tableCheck, error: tableError } = await supabaseTwo
      .from('installment_payments')
      .select('id', { count: 'exact' })
      .limit(1);
    
    if (tableError) {
      console.error('Table check error:', tableError);
      return res.status(500).json({
        status: 'error',
        message: 'Database table access error',
        error: tableError.message
      });
    }
    
    if (tableCheck === 0) {
      return res.status(200).json({
        status: 'success',
        message: 'No payment records found',
        data: [],
        pagination: {
          current_page: parseInt(page),
          total_pages: 0,
          total_items: 0,
          items_per_page: parseInt(limit)
        }
      });
    }
    
    // Query untuk mendapatkan data pembayaran dengan relasi
    let query = supabaseTwo
      .from('installment_applications')
      .select(`
        id,
        user_id,
        nama_barang,
        total_harga,
        durasi_cicilan,
        cicilan_per_bulan,
        tanggal_pengajuan,
        status,
        users:user_id (
          id,
          nama_lengkap,
          email,
          nomor_wa,
          nomor_login
        ),
        installment_payments (
          id,
          angsuran_ke,
          jumlah_pembayaran,
          jatuh_tempo,
          tanggal_pembayaran,
          status_pembayaran
        )
      `)
      .eq('status', 'approved') // Filter selalu untuk status approved
      .order('id', { ascending: false });
    
    // Jika ada filter status tambahan dari query parameter
    if (status && status !== 'all' && status !== 'approved') {
      console.log('Ignoring additional status filter because we are only showing approved applications');
    }
    
    // Hitung total untuk pagination (hanya untuk status approved)
    const { count, error: countError } = await supabaseTwo
      .from('installment_applications')
      .select('id', { count: 'exact' })
      .eq('status', 'approved');
      
    if (countError) {
      console.error('Count error:', countError);
      return res.status(500).json({
        status: 'error',
        message: 'Error counting records',
        error: countError.message
      });
    }
    
    // Query dengan pagination
    const { data, error } = await query
      .range(offset, offset + limit - 1);
    
    if (error) {
      console.error('Full query error:', error);
      return res.status(500).json({
        status: 'error',
        message: 'Error fetching data with full query',
        error: error.message
      });
    }
    
    console.log('Data fetched:', data ? data.length : 0, 'approved records');
    
    // Format data
    const formattedData = data.map(installment => {
      if (!installment) return null;
      
      // Fungsi format (asumsi ada di codebase)
      const formatRupiah = (amount) => {
        return `Rp ${Number(amount).toLocaleString('id-ID')}`;
      };
      
      const formatDate = (dateString) => {
        if (!dateString) return null;
        const date = new Date(dateString);
        const options = { day: 'numeric', month: 'long', year: 'numeric' };
        return date.toLocaleDateString('id-ID', options);
      };
      
      // Filter pembayaran dengan status "paid"
      const paidPayments = (installment.installment_payments || []).filter(
        payment => payment.status_pembayaran === 'paid'
      );
      
      // Hitung total jumlah pembayaran yang sudah dibayar
      const totalPaid = paidPayments.reduce(
        (sum, payment) => sum + (payment.jumlah_pembayaran || 0), 
        0
      );
      
      // Tentukan angsuran saat ini dan cari jatuh tempo berikutnya
      let currentInstallment = 1;
      let nextDueDate = null;
      
      if (installment.installment_payments && installment.installment_payments.length > 0) {
        // Urutkan pembayaran berdasarkan angsuran_ke
        const sortedPayments = [...installment.installment_payments].sort(
          (a, b) => (a.angsuran_ke || 0) - (b.angsuran_ke || 0)
        );
        
        // Cari pembayaran yang belum lunas
        const unpaidPayments = sortedPayments.filter(
          payment => payment.status_pembayaran !== 'paid'
        );
        
        if (unpaidPayments.length > 0) {
          // Ambil jatuh tempo terdekat dari pembayaran yang belum lunas
          nextDueDate = unpaidPayments[0].jatuh_tempo;
          currentInstallment = unpaidPayments[0].angsuran_ke || 1;
        } else {
          // Jika semua pembayaran sudah lunas, ambil angsuran terakhir + 1
          const lastPayment = sortedPayments[sortedPayments.length - 1];
          currentInstallment = (lastPayment.angsuran_ke || 0) + 1;
          
          // Pastikan tidak melebihi durasi cicilan
          if (currentInstallment > (installment.durasi_cicilan || 0)) {
            currentInstallment = installment.durasi_cicilan || 0;
          }
        }
      }
      
      // Hitung progres pembayaran
      const totalAmount = installment.total_harga || 0;
      const progressPercentage = totalAmount > 0 
        ? Math.min((totalPaid / totalAmount) * 100, 100).toFixed(1) 
        : 0;
      
      // Tentukan status berdasarkan kondisi pembayaran
      let paymentStatus = 'ongoing'; // Default ongoing untuk yang approved
      if (paidPayments.length >= installment.durasi_cicilan) {
        paymentStatus = 'completed';
      } else if (totalPaid >= totalAmount) {
        paymentStatus = 'completed';
      }
      
      // User data atau default jika tidak ada
      const userData = installment.users || {
        id: installment.user_id,
        nama_lengkap: 'Unknown User',
        email: '-',
        nomor_telepon: '-',
        nomor_login: '-'
      };
      
      // Sorting payment history berdasarkan angsuran_ke
      const sortedPaymentHistory = [...(installment.installment_payments || [])].sort(
        (a, b) => (a.angsuran_ke || 0) - (b.angsuran_ke || 0)
      );
      
      return {
        id: installment.id,
        invoice_number: `INV-${installment.id.toString().padStart(6, '0')}`,
        user_id: installment.user_id,
        total_amount: totalAmount,
        paid_amount: totalPaid,
        remaining_amount: totalAmount - totalPaid,
        duration_months: installment.durasi_cicilan || 0,
        monthly_payment: installment.cicilan_per_bulan || 0,
        current_installment: currentInstallment,
        start_date: installment.tanggal_pengajuan,
        next_due_date: nextDueDate,
        status: paymentStatus, // Status pembayaran berdasarkan progress
        
        // Informasi user
        user: {
          id: userData.id,
          nama_lengkap: userData.nama_lengkap,
          email: userData.email,
          nomor_telepon: userData.nomor_wa,
          nomor_login: userData.nomor_login
        },
        
        // Informasi installment/cicilan
        installment: {
          id: installment.id,
          nama_barang: installment.nama_barang,
          total_harga: totalAmount,
          durasi_cicilan: installment.durasi_cicilan,
          cicilan_per_bulan: installment.cicilan_per_bulan,
          status: 'approved', // Status asli dari database
          formatted: {
            total_harga: formatRupiah(totalAmount),
            cicilan_per_bulan: formatRupiah(installment.cicilan_per_bulan || 0)
          }
        },
        
        // Riwayat pembayaran (diurutkan berdasarkan angsuran_ke)
        payment_history: sortedPaymentHistory.map(payment => {
          return {
            id: payment.id,
            installment_number: payment.angsuran_ke || 0,
            amount: payment.jumlah_pembayaran || 0,
            payment_date: payment.tanggal_pembayaran,
            due_date: payment.jatuh_tempo,
            status: payment.status_pembayaran || 'pending',
            formatted: {
              amount: formatRupiah(payment.jumlah_pembayaran || 0),
              payment_date: formatDate(payment.tanggal_pembayaran),
              due_date: formatDate(payment.jatuh_tempo)
            }
          };
        }),
        
        formatted: {
          total_amount: formatRupiah(totalAmount),
          paid_amount: formatRupiah(totalPaid),
          remaining_amount: formatRupiah(totalAmount - totalPaid),
          monthly_payment: formatRupiah(installment.cicilan_per_bulan || 0),
          start_date: formatDate(installment.tanggal_pengajuan),
          next_due_date: formatDate(nextDueDate)
        }
      };
    }).filter(Boolean);
    
    // Return dengan pagination info
    res.status(200).json({
      status: 'success',
      data: formattedData,
      pagination: {
        current_page: parseInt(page),
        total_pages: Math.ceil(count / limit),
        total_items: count,
        items_per_page: parseInt(limit)
      }
    });
    
  } catch (error) {
    console.error('Unexpected error:', error);
    res.status(500).json({
      status: 'error',
      message: 'An unexpected error occurred',
      error: error.message
    });
  }
});



app.get('/installments/:installmentId/payments', async (req, res) => {
  try {
    const { installmentId } = req.params;
    
    // Dapatkan data cicilan untuk verifikasi
    const { data: installment, error: installmentError } = await supabaseTwo
      .from('installment_applications')
      .select('*')
      .eq('id', installmentId)
      .single();
    
    if (installmentError) {
      return res.status(404).json({
        status: 'error',
        message: 'Installment application not found'
      });
    }
    
    // Dapatkan data pembayaran
    const { data: payments, error: paymentsError } = await supabaseTwo
      .from('installment_payments')
      .select('*')
      .eq('installment_id', installmentId)
      .order('angsuran_ke', { ascending: true });
    
    if (paymentsError) {
      throw paymentsError;
    }
    
    // Format data pembayaran
    const formattedPayments = payments.map(payment => ({
      ...payment,
      formatted: {
        jumlah_pembayaran: formatRupiah(payment.jumlah_pembayaran),
        jatuh_tempo: formatDate(payment.jatuh_tempo),
        tanggal_pembayaran: formatDate(payment.tanggal_pembayaran)
      }
    }));
    
    res.status(200).json({
      status: 'success',
      installment_info: {
        id: installment.id,
        nama_barang: installment.nama_barang,
        total_harga: formatRupiah(installment.total_harga),
        durasi_cicilan: installment.durasi_cicilan,
        cicilan_per_bulan: formatRupiah(installment.cicilan_per_bulan)
      },
      data: formattedPayments
    });
  } catch (error) {
    console.error('Error fetching payments:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch payment data',
      error: error.message
    });
  }
});



// Create QRIS transaction endpoint


// POST: Bulk import installment applications from Excel
app.post('/installments/bulk-import', async (req, res) => {
  try {
    const { installments } = req.body;
    
    if (!installments || !Array.isArray(installments) || installments.length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid or empty installments data'
      });
    }
    
    // Process each installment application
    const processedData = [];
    const errors = [];
    
    for (let i = 0; i < installments.length; i++) {
      const item = installments[i];
      
      // Validate required fields
      if (!item.user_id || !item.nama_barang || !item.total_harga || !item.durasi_cicilan) {
        errors.push({
          index: i,
          message: 'Missing required fields',
          data: item
        });
        continue;
      }
      
      // Calculate cicilan_per_bulan if not provided
      let cicilan_per_bulan = item.cicilan_per_bulan;
      if (!cicilan_per_bulan && item.total_harga && item.durasi_cicilan) {
        // Default uang_muka to 0 if not provided
        const uangMuka = item.uang_muka || 0;
        cicilan_per_bulan = Math.floor((Number(item.total_harga) - Number(uangMuka)) / Number(item.durasi_cicilan));
      }
      
      try {
        // Insert to database
        const { data, error } = await supabase
          .from('installment_applications')
          .insert({
            user_id: item.user_id,
            nama_barang: item.nama_barang,
            total_harga: Number(item.total_harga),
            durasi_cicilan: Number(item.durasi_cicilan),
            cicilan_per_bulan: Number(cicilan_per_bulan),
            tanggal_jatuhtempo: item.tanggal_jatuhtempo || null,
            uang_muka: item.uang_muka || 0,
            tanggal_pengajuan: new Date().toISOString(),
            status: 'pending'
          })
          .select()
          .single();
          
        if (error) {
          errors.push({
            index: i,
            message: error.message,
            data: item
          });
        } else {
          processedData.push(data);
        }
      } catch (insertError) {
        errors.push({
          index: i,
          message: insertError.message,
          data: item
        });
      }
    }
    
    // Return response with results
    res.status(201).json({
      status: 'success',
      message: `Imported ${processedData.length} installment applications successfully${errors.length > 0 ? ` with ${errors.length} errors` : ''}`,
      data: {
        successful: processedData,
        errors: errors
      }
    });
  } catch (error) {
    console.error('Error bulk importing installment applications:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to import installment applications',
      error: error.message
    });
  }
});



// ============= VOUCHER PAYMENT INTEGRATION =============

// Callback handler untuk iPAYMU voucher payment
app.post('/api/ipaymu-callback-voucher', async (req, res) => {
  try {
    console.log('Voucher Payment Callback received:', req.body);
    
    const {
      trx_id,          // ID transaksi dari iPAYMU
      reference_id,    // ID referensi dari sistem Anda
      status,          // Status pembayaran (berhasil/gagal)
      status_code,     // Kode status
      amount,          // Jumlah pembayaran
      payment_method,  // Metode pembayaran
      payment_channel, // Channel pembayaran
      paid_at          // Waktu pembayaran
    } = req.body;
    
    // Validasi data yang masuk
    if (!trx_id || !reference_id || !status) {
      console.error('Data callback iPAYMU voucher tidak lengkap:', req.body);
      return res.status(400).json({
        status: 'error',
        message: 'Data callback tidak lengkap'
      });
    }
    
    // Cari payment transaction berdasarkan reference_id
    const { data: paymentTransaction, error: findError } = await supabaseTwo
      .from('payment_transactions')
      .select('*')
      .eq('order_id', reference_id)
      .eq('type', 'voucher_purchase')
      .single();
    
    if (findError || !paymentTransaction) {
      console.error('Payment transaction untuk voucher tidak ditemukan:', reference_id);
      return res.status(404).json({
        status: 'error',
        message: 'Payment transaction tidak ditemukan'
      });
    }
    
    // Konversi status iPAYMU ke status sistem kita
    const mappedStatus = mapIpaymuStatus(status, status_code);
    
    // Update status payment transaction
    const { error: updatePaymentError } = await supabaseTwo
      .from('payment_transactions')
      .update({
        status: mappedStatus,
        ipaymu_trx_id: trx_id,
        payment_method: payment_method,
        payment_channel: payment_channel,
        paid_at: paid_at ? new Date(paid_at) : null,
        updated_at: new Date()
      })
      .eq('id', paymentTransaction.id);
    
    if (updatePaymentError) {
      throw updatePaymentError;
    }
    
    // Jika pembayaran berhasil, complete voucher purchase
    if (mappedStatus === 'Completed') {
      try {
        // Complete voucher purchase
        const completeResponse = await axios.post(`http://localhost:8080/api/voucher-purchase/complete`, {
          payment_transaction_id: paymentTransaction.id,
          quantity: 1
        });
        
        if (completeResponse.data.status === 'success') {
          console.log(`Voucher purchase completed for transaction ${paymentTransaction.id}`);
          
          // Optional: Send notification to user
          // await sendVoucherPurchaseNotification(paymentTransaction.user_id, completeResponse.data.data.vouchers);
        }
      } catch (completeError) {
        console.error('Error completing voucher purchase:', completeError);
        // Return success to iPAYMU even if completion fails to avoid retry
      }
    }
    
    // Kirim response success ke iPAYMU
    return res.status(200).json({
      status: 'success',
      message: 'Voucher payment callback berhasil diproses'
    });
    
  } catch (error) {
    console.error('Error saat memproses voucher payment callback:', error);
    
    // Tetap kirim status 200 agar iPAYMU tidak mengirim callback berulang kali
    return res.status(200).json({
      status: 'error',
      message: 'Terjadi kesalahan saat memproses callback',
      error: error.message
    });
  }
});

// Enhanced voucher purchase with payment gateway integration
app.post('/api/voucher-shops/purchase-with-payment', async (req, res) => {
  try {
    const { 
      user_id, 
      voucher_shop_id, 
      payment_method = 'qris', // qris, virtual_account, etc.
      quantity = 1,
      buyer_name,
      buyer_email,
      buyer_phone
    } = req.body;
    
    // Validasi input
    if (!user_id || !voucher_shop_id || !buyer_name || !buyer_phone) {
      return res.status(400).json({
        status: 'error',
        message: 'user_id, voucher_shop_id, buyer_name, dan buyer_phone diperlukan'
      });
    }
    
    // Cek voucher shop
    const { data: voucherShop, error: voucherError } = await supabaseTwo
      .from('voucher_shops')
      .select('*')
      .eq('id', voucher_shop_id)
      .eq('is_active', true)
      .single();
    
    if (voucherError || !voucherShop) {
      return res.status(404).json({
        status: 'error',
        message: 'Voucher tidak ditemukan atau tidak aktif'
      });
    }
    
    // Cek stok jika terbatas
    if (voucherShop.stock_quantity > 0) {
      if (quantity > voucherShop.stock_quantity) {
        return res.status(400).json({
          status: 'error',
          message: 'Stok voucher tidak mencukupi'
        });
      }
    }
    
    // Hitung harga berdasarkan flash sale
    const isFlashSale = voucherShop.is_flash_sale && 
      voucherShop.flash_sale_start && voucherShop.flash_sale_end &&
      new Date() >= new Date(voucherShop.flash_sale_start) &&
      new Date() <= new Date(voucherShop.flash_sale_end);
    
    const unitPrice = isFlashSale ? voucherShop.flash_sale_price : voucherShop.price;
    const totalAmount = unitPrice * quantity;
    
    // Generate order ID
    const orderId = `VOUCHER-${Date.now()}-${user_id}`;
    
    // Buat payment transaction
    const paymentData = {
      transaction_id: `TXN-${Date.now()}`,
      amount: totalAmount,
      order_id: orderId,
      product_name: `${voucherShop.title} (${quantity}x)`,
      buyer_name: buyer_name,
      buyer_email: buyer_email || `${buyer_phone}@email.com`,
      buyer_phone: buyer_phone,
      type: 'voucher_purchase',
      user_id: user_id,
      status: 'Pending'
    };
    
    const { data: paymentTransaction, error: paymentError } = await supabaseTwo
      .from('payment_transactions')
      .insert(paymentData)
      .select()
      .single();
    
    if (paymentError) throw paymentError;
    
    // Buat purchase record
    const purchaseData = {
      user_id,
      voucher_shop_id,
      payment_transaction_id: paymentTransaction.id,
      purchase_amount: totalAmount,
      payment_status: 'pending',
      payment_method: payment_method
    };
    
    const { data: purchase, error: purchaseError } = await supabaseTwo
      .from('voucher_purchase')
      .insert(purchaseData)
      .select()
      .single();
    
    if (purchaseError) throw purchaseError;
    
    // Buat payment gateway request berdasarkan metode pembayaran
    let paymentGatewayResponse = null;
    
    if (payment_method === 'qris') {
      // Gunakan endpoint QRIS yang sudah ada
      try {
        const qrisResponse = await axios.post('http://localhost:8080/payment/create-qris-tomas', {
          amount: totalAmount,
          name: buyer_name,
          email: buyer_email,
          phone: buyer_phone,
          productName: `${voucherShop.title} (${quantity}x)`,
          orderId: orderId,
          user_id: user_id
        });
        
        if (qrisResponse.data.status === 'success') {
          paymentGatewayResponse = qrisResponse.data.data;
        }
      } catch (gatewayError) {
        console.error('Error creating QRIS payment:', gatewayError);
      }
    } else if (payment_method === 'virtual_account') {
      // Implementasi untuk virtual account jika diperlukan
      // ...
    }
    
    res.status(201).json({
      status: 'success',
      message: 'Voucher purchase request berhasil dibuat',
      data: {
        purchase_id: purchase.id,
        payment_transaction: paymentTransaction,
        payment_gateway: paymentGatewayResponse,
        voucher_info: {
          title: voucherShop.title,
          nominal: voucherShop.nominal,
          quantity: quantity
        },
        total_amount: totalAmount,
        formatted: {
          total_amount: formatToRupiah(totalAmount),
          unit_price: formatToRupiah(unitPrice),
          voucher_nominal: formatToRupiah(voucherShop.nominal)
        }
      }
    });
  } catch (error) {
    console.error('Error creating voucher purchase with payment:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal membuat voucher purchase dengan payment',
      error: error.message
    });
  }
});

// Endpoint untuk cek status voucher purchase
app.get('/api/voucher-purchase/:purchase_id/status', async (req, res) => {
  try {
    const { purchase_id } = req.params;
    
    // Ambil data purchase
    const { data: purchase, error: purchaseError } = await supabaseTwo
      .from('voucher_purchase')
      .select(`
        *,
        voucher_shops:voucher_shop_id (*),
        payment_transactions:payment_transaction_id (*)
      `)
      .eq('id', purchase_id)
      .single();
    
    if (purchaseError || !purchase) {
      return res.status(404).json({
        status: 'error',
        message: 'Purchase tidak ditemukan'
      });
    }
    
    // Ambil voucher yang sudah dibuat jika purchase completed
    let vouchers = [];
    if (purchase.payment_status === 'completed') {
      const { data: voucherData, error: voucherError } = await supabaseTwo
        .from('user_voucher')
        .select('*')
        .eq('payment_transaction_id', purchase.payment_transaction_id);
      
      if (!voucherError) {
        vouchers = voucherData;
      }
    }
    
    res.status(200).json({
      status: 'success',
      data: {
        purchase: purchase,
        vouchers: vouchers,
        formatted: {
          purchase_amount: formatToRupiah(purchase.purchase_amount)
        }
      }
    });
  } catch (error) {
    console.error('Error checking voucher purchase status:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengecek status voucher purchase',
      error: error.message
    });
  }
});

// Endpoint untuk admin: lihat semua voucher purchases
app.get('/api/admin/voucher-purchases', async (req, res) => {
  try {
    const { status, payment_status, page = 1, limit = 20 } = req.query;
    
    let query = supabaseTwo
      .from('voucher_purchase')
      .select(`
        *,
        voucher_shops:voucher_shop_id (title, nominal),
        usrs_kreditur_berka:user_id (nama_lengkap, nomor_login)
      `)
      .order('created_at', { ascending: false });
    if (payment_status) {
      query = query.eq('payment_status', payment_status);
    }
    const from = (page - 1) * limit;
    const to = from + limit - 1;
    query = query.range(from, to);
    
    const { data, error } = await query;
    if (error) throw error;
    const formattedData = data.map(item => ({
      ...item,
      formatted: {
        purchase_amount: formatToRupiah(item.purchase_amount),
        created_at: formatDate(item.created_at)
      }
    }));
    res.status(200).json({
      status: 'success',
      count: data.length,
      data: formattedData
    });
  } catch (error) {
    console.error('Error fetching voucher purchases:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengambil data voucher purchases',
      error: error.message
    });
  }
});

// Helper function untuk send notification (optional)
async function sendVoucherPurchaseNotification(userId, vouchers) {
  try {
    // Implementasi notifikasi ke user
    // Bisa menggunakan OneSignal, Firebase, dll
    const voucherCodes = vouchers.map(v => v.voucher_code).join(', ');
    
    await axios.post('http://localhost:8080/api/send-onesignal-notification', {
      title: 'Voucher Berhasil Dibeli!',
      message: `Voucher Anda sudah siap digunakan. Kode: ${voucherCodes}`,
      included_segments: [`user_${userId}`],
      additional_data: {
        type: 'voucher_purchase',
        voucher_codes: vouchers.map(v => v.voucher_code)
      }
    });
    
    console.log(`Notification sent to user ${userId} for voucher purchase`);
  } catch (error) {
    console.error('Error sending voucher notification:', error);
  }
}

// Endpoint untuk resend voucher codes via email/SMS (optional)
app.post('/api/voucher-purchase/:purchase_id/resend-codes', async (req, res) => {
  try {
    const { purchase_id } = req.params;
    const { method = 'notification' } = req.body; // notification, email, sms
    
    // Ambil data purchase dan vouchers
    const { data: purchase, error: purchaseError } = await supabaseTwo
      .from('voucher_purchase')
      .select(`
        *,
        voucher_shops:voucher_shop_id (title),
        usrs_kreditur_berka:user_id (nama_lengkap, email, nomor_wa)
      `)
      .eq('id', purchase_id)
      .single();
    
    if (purchaseError || !purchase) {
      return res.status(404).json({
        status: 'error',
        message: 'Purchase tidak ditemukan'
      });
    }
    
    if (purchase.payment_status !== 'completed') {
      return res.status(400).json({
        status: 'error',
        message: 'Purchase belum completed'
      });
    }
    
    // Ambil voucher codes
    const { data: vouchers, error: voucherError } = await supabaseTwo
      .from('user_voucher')
      .select('voucher_code, expired_date')
      .eq('payment_transaction_id', purchase.payment_transaction_id);
    
    if (voucherError || !vouchers.length) {
      return res.status(404).json({
        status: 'error',
        message: 'Voucher tidak ditemukan'
      });
    }
    
    // Send codes based on method
    if (method === 'notification') {
      await sendVoucherPurchaseNotification(purchase.user_id, vouchers);
    }
    // Implementasi email/SMS bisa ditambahkan di sini
    
    res.status(200).json({
      status: 'success',
      message: `Voucher codes berhasil dikirim via ${method}`,
      data: {
        voucher_count: vouchers.length,
        codes: vouchers.map(v => v.voucher_code)
      }
    });
  } catch (error) {
    console.error('Error resending voucher codes:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengirim ulang voucher codes',
      error: error.message
    });
  }
});

// ============= VOUCHER API ROUTES =============

// Helper function untuk generate voucher code
const generateVoucherCode = () => {
  const randomNum = Math.floor(Math.random() * 100000000).toString().padStart(8, '0');
  const randomLetters = Array.from({length: 3}, () => 
    String.fromCharCode(65 + Math.floor(Math.random() * 26))
  ).join('');
  return `VCR${randomNum}${randomLetters}`;
};

// Helper function untuk format tanggal expired (90 hari dari sekarang)
const getExpiredDate = () => {
  const expiredDate = new Date();
  expiredDate.setDate(expiredDate.getDate() + 90); // 90 hari dari sekarang
  return expiredDate.toISOString();
};

// ============= VOUCHER SHOP ENDPOINTS =============

// GET: Semua voucher yang tersedia untuk dibeli


// GET: Detail voucher shop berdasarkan ID


// ============= VOUCHER PURCHASE ENDPOINTS =============

// POST: Beli voucher
app.post('/api/voucher-shops/purchase', async (req, res) => {
  try {
    const { 
      user_id, 
      voucher_shop_id, 
      payment_method = 'wallet', 
      quantity = 1 
    } = req.body;
    
    // Validasi input
    if (!user_id || !voucher_shop_id) {
      return res.status(400).json({
        status: 'error',
        message: 'user_id dan voucher_shop_id diperlukan'
      });
    }
    
    // Cek voucher shop
    const { data: voucherShop, error: voucherError } = await supabaseTwo
      .from('voucher_shops')
      .select('*')
      .eq('id', voucher_shop_id)
      .eq('is_active', true)
      .single();
    
    if (voucherError || !voucherShop) {
      return res.status(404).json({
        status: 'error',
        message: 'Voucher tidak ditemukan atau tidak aktif'
      });
    }
    
    // Cek stok jika terbatas
    if (voucherShop.stock_quantity > 0) {
      if (quantity > voucherShop.stock_quantity) {
        return res.status(400).json({
          status: 'error',
          message: 'Stok voucher tidak mencukupi'
        });
      }
    }
    
    // Hitung harga berdasarkan flash sale
    const isFlashSale = voucherShop.is_flash_sale && 
      voucherShop.flash_sale_start && voucherShop.flash_sale_end &&
      new Date() >= new Date(voucherShop.flash_sale_start) &&
      new Date() <= new Date(voucherShop.flash_sale_end);
    
    const unitPrice = isFlashSale ? voucherShop.flash_sale_price : voucherShop.price;
    const totalAmount = unitPrice * quantity;
    
    // Generate order ID
    const orderId = `VOUCHER-${Date.now()}-${user_id}`;
    
    // Buat payment transaction
    const paymentData = {
      transaction_id: `TXN-${Date.now()}`,
      amount: totalAmount,
      order_id: orderId,
      product_name: `${voucherShop.title} (${quantity}x)`,
      buyer_name: `User ${user_id}`,
      buyer_email: '',
      buyer_phone: '',
      type: 'voucher_purchase',
      user_id: user_id,
      status: 'Pending'
    };
    
    const { data: paymentTransaction, error: paymentError } = await supabaseTwo
      .from('payment_transactions')
      .insert(paymentData)
      .select()
      .single();
    
    if (paymentError) throw paymentError;
    
    // Buat purchase record
    const purchaseData = {
      user_id,
      voucher_shop_id,
      payment_transaction_id: paymentTransaction.id,
      purchase_amount: totalAmount,
      payment_status: 'pending',
      payment_method
    };
    
    const { data: purchase, error: purchaseError } = await supabaseTwo
      .from('voucher_purchase')
      .insert(purchaseData)
      .select()
      .single();
    
    if (purchaseError) throw purchaseError;
    
    res.status(201).json({
      status: 'success',
      message: 'Purchase request berhasil dibuat',
      data: {
        purchase_id: purchase.id,
        payment_transaction: paymentTransaction,
        total_amount: totalAmount,
        quantity: quantity,
        formatted: {
          total_amount: formatToRupiah(totalAmount),
          unit_price: formatToRupiah(unitPrice)
        }
      }
    });
  } catch (error) {
    console.error('Error purchasing voucher:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal membeli voucher',
      error: error.message
    });
  }
});

// ============= USER VOUCHERS (VOUCHERKU) ENDPOINTS =============

// GET: Voucher milik user
app.get('/api/user-voucher/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;
    const { status, expired } = req.query;
    
    let query = supabaseTwo
      .from('user_voucher')
      .select(`
        *,
        voucher_shops:voucher_shop_id (
          title,
          description,
          category,
          min_transaction,
          terms_conditions
        )
      `)
      .eq('user_id', user_id)
      .order('created_at', { ascending: false });
    
    // Filter berdasarkan status
    if (status) {
      query = query.eq('status', status);
    }
    
    // Filter berdasarkan expired
    if (expired === 'true') {
      query = query.lt('expired_date', new Date().toISOString());
    } else if (expired === 'false') {
      query = query.gte('expired_date', new Date().toISOString());
    }
    
    const { data, error } = await query;
    
    if (error) throw error;
    
    // Format data untuk respons
    const formattedData = data.map(voucher => {
      const now = new Date();
      const expiredDate = new Date(voucher.expired_date);
      
      // Update status jika expired
      let currentStatus = voucher.status;
      if (currentStatus === 'unused' && expiredDate < now) {
        currentStatus = 'expired';
      }
      
      return {
        ...voucher,
        current_status: currentStatus,
        is_expired: expiredDate < now,
        days_until_expired: Math.ceil((expiredDate - now) / (1000 * 60 * 60 * 24)),
        voucher_shops: voucher.voucher_shops || {},
        formatted: {
          purchase_date: formatDate(voucher.purchase_date),
          expired_date: formatDate(voucher.expired_date),
          used_date: voucher.used_date ? formatDate(voucher.used_date) : null
        }
      };
    });
    
    res.status(200).json({
      status: 'success',
      count: data.length,
      data: formattedData
    });
  } catch (error) {
    console.error('Error fetching user vouchers:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengambil voucher user',
      error: error.message
    });
  }
});

// POST: Gunakan voucher
app.post('/api/user-voucher/use', async (req, res) => {
  try {
    const { voucher_code, user_id, order_id, transaction_amount } = req.body;
    
    if (!voucher_code || !user_id || !order_id) {
      return res.status(400).json({
        status: 'error',
        message: 'voucher_code, user_id, dan order_id diperlukan'
      });
    }
    
    // Cari voucher
    const { data: voucher, error: voucherError } = await supabaseTwo
      .from('user_voucher')
      .select(`
        *,
        voucher_shops:voucher_shop_id (
          nominal,
          min_transaction,
          terms_conditions
        )
      `)
      .eq('voucher_code', voucher_code)
      .eq('user_id', user_id)
      .single();
    
    if (voucherError || !voucher) {
      return res.status(404).json({
        status: 'error',
        message: 'Voucher tidak ditemukan'
      });
    }
    
    // Validasi status voucher
    if (voucher.status !== 'unused') {
      return res.status(400).json({
        status: 'error',
        message: 'Voucher sudah digunakan atau tidak valid'
      });
    }
    
    // Validasi expired
    if (new Date(voucher.expired_date) < new Date()) {
      return res.status(400).json({
        status: 'error',
        message: 'Voucher sudah kadaluarsa'
      });
    }
    
    // Validasi minimal transaksi
    if (transaction_amount && voucher.voucher_shops.min_transaction > 0) {
      if (transaction_amount < voucher.voucher_shops.min_transaction) {
        return res.status(400).json({
          status: 'error',
          message: `Minimal transaksi ${formatToRupiah(voucher.voucher_shops.min_transaction)}`
        });
      }
    }
    
    // Update status voucher menjadi used
    const { data: updatedVoucher, error: updateError } = await supabaseTwo
      .from('user_voucher')
      .update({
        status: 'used',
        used_date: new Date().toISOString(),
        used_order_id: order_id,
        updated_at: new Date().toISOString()
      })
      .eq('id', voucher.id)
      .select()
      .single();
    
    if (updateError) throw updateError;
    
    res.status(200).json({
      status: 'success',
      message: 'Voucher berhasil digunakan',
      data: {
        voucher: updatedVoucher,
        discount_amount: voucher.voucher_shops.nominal,
        formatted: {
          discount_amount: formatToRupiah(voucher.voucher_shops.nominal)
        }
      }
    });
  } catch (error) {
    console.error('Error using voucher:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal menggunakan voucher',
      error: error.message
    });
  }
});
    
  
 

// POST: Gunakan voucher
app.post('/api/user-vouchers/use', async (req, res) => {
  try {
    const { voucher_code, user_id, order_id, transaction_amount } = req.body;
    
    if (!voucher_code || !user_id || !order_id) {
      return res.status(400).json({
        status: 'error',
        message: 'voucher_code, user_id, dan order_id diperlukan'
      });
    }
    
    // Cari voucher
    const { data: voucher, error: voucherError } = await supabaseTwo
      .from('user_vouchers')
      .select(`
        *,
        voucher_shop:voucher_shop_id (
          nominal,
          min_transaction,
          terms_conditions
        )
      `)
      .eq('voucher_code', voucher_code)
      .eq('user_id', user_id)
      .single();
    
    if (voucherError || !voucher) {
      return res.status(404).json({
        status: 'error',
        message: 'Voucher tidak ditemukan'
      });
    }
    
    // Validasi status voucher
    if (voucher.status !== 'unused') {
      return res.status(400).json({
        status: 'error',
        message: 'Voucher sudah digunakan atau tidak valid'
      });
    }
    
    // Validasi expired
    if (new Date(voucher.expired_date) < new Date()) {
      return res.status(400).json({
        status: 'error',
        message: 'Voucher sudah kadaluarsa'
      });
    }
    
    // Validasi minimal transaksi
    if (transaction_amount && voucher.voucher_shop.min_transaction > 0) {
      if (transaction_amount < voucher.voucher_shop.min_transaction) {
        return res.status(400).json({
          status: 'error',
          message: `Minimal transaksi ${formatToRupiah(voucher.voucher_shop.min_transaction)}`
        });
      }
    }
    
    // Update status voucher menjadi used
    const { data: updatedVoucher, error: updateError } = await supabaseTwo
      .from('user_vouchers')
      .update({
        status: 'used',
        used_date: new Date().toISOString(),
        used_order_id: order_id,
        updated_at: new Date().toISOString()
      })
      .eq('id', voucher.id)
      .select()
      .single();
    
    if (updateError) throw updateError;
    
    res.status(200).json({
      status: 'success',
      message: 'Voucher berhasil digunakan',
      data: {
        voucher: updatedVoucher,
        discount_amount: voucher.voucher_shop.nominal,
        formatted: {
          discount_amount: formatToRupiah(voucher.voucher_shop.nominal)
        }
      }
    });
  } catch (error) {
    console.error('Error using voucher:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal menggunakan voucher',
      error: error.message
    });
  }
});

// ============= VOUCHER PURCHASE COMPLETION =============

// POST: Complete voucher purchase (called after payment success)
app.post('/api/voucher-purchase/complete', async (req, res) => {
  try {
    const { payment_transaction_id, quantity = 1 } = req.body;
    
    if (!payment_transaction_id) {
      return res.status(400).json({
        status: 'error',
        message: 'payment_transaction_id diperlukan'
      });
    }
    
    // Cari purchase berdasarkan payment transaction
    const { data: purchase, error: purchaseError } = await supabaseTwo
      .from('voucher_purchase')
      .select(`
        *,
        voucher_shops:voucher_shop_id (*)
      `)
      .eq('payment_transaction_id', payment_transaction_id)
      .single();
    
    if (purchaseError || !purchase) {
      return res.status(404).json({
        status: 'error',
        message: 'Purchase tidak ditemukan'
      });
    }
    
    // Cek apakah sudah diproses
    if (purchase.payment_status === 'completed') {
      return res.status(400).json({
        status: 'error',
        message: 'Purchase sudah diproses sebelumnya'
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
        const { data: existingVoucher } = await supabaseTwo
          .from('user_voucher')
          .select('id')
          .eq('voucher_code', voucherCode)
          .single();
        
        if (!existingVoucher) {
          isUnique = true;
        }
      }
      
      // Insert voucher ke user_voucher
      const { data: newVoucher, error: voucherInsertError } = await supabaseTwo
        .from('user_voucher')
        .insert({
          user_id: purchase.user_id,
          voucher_shop_id: purchase.voucher_shop_id,
          voucher_code: voucherCode,
          expired_date: getExpiredDate(),
          payment_transaction_id: payment_transaction_id,
          status: 'unused'
        })
        .select()
        .single();
      
      if (voucherInsertError) throw voucherInsertError;
      
      createdVouchers.push(newVoucher);
    }
    
    // Update purchase status
    const { error: updatePurchaseError } = await supabaseTwo
      .from('voucher_purchase')
      .update({
        payment_status: 'completed',
        updated_at: new Date().toISOString()
      })
      .eq('id', purchase.id);
    
    if (updatePurchaseError) throw updatePurchaseError;
    
    // Update stock jika terbatas
    if (purchase.voucher_shops.stock_quantity > 0) {
      const { error: stockError } = await supabaseTwo
        .from('voucher_shops')
        .update({
          stock_quantity: purchase.voucher_shops.stock_quantity - quantity,
          updated_at: new Date().toISOString()
        })
        .eq('id', purchase.voucher_shop_id);
      
      if (stockError) throw stockError;
    }
    
    res.status(200).json({
      status: 'success',
      message: `${quantity} voucher berhasil dibuat`,
      data: {
        vouchers: createdVouchers,
        purchase_info: {
          total_amount: purchase.purchase_amount,
          voucher_title: purchase.voucher_shops.title
        }
      }
    });
  } catch (error) {
    console.error('Error completing voucher purchase:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal menyelesaikan pembelian voucher',
      error: error.message
    });
  }
});

// ============= ADMIN ENDPOINTS =============

// POST: Buat voucher shop baru (Admin)
app.post('/api/admin/voucher-shops', async (req, res) => {
  try {
    const {
      title,
      description,
      nominal,
      price,
      category,
      min_transaction = 0,
      max_usage_per_user = 1,
      terms_conditions,
      valid_until,
      stock_quantity = -1,
      is_flash_sale = false,
      flash_sale_price,
      flash_sale_start,
      flash_sale_end
    } = req.body;
    
    // Validasi input
    if (!title || !nominal || !price) {
      return res.status(400).json({
        status: 'error',
        message: 'title, nominal, dan price diperlukan'
      });
    }
    
    const { data, error } = await supabaseTwo
      .from('voucher_shops')
      .insert({
        title,
        description,
        nominal,
        price,
        category,
        min_transaction,
        max_usage_per_user,
        terms_conditions,
        valid_until,
        stock_quantity,
        is_flash_sale,
        flash_sale_price,
        flash_sale_start,
        flash_sale_end
      })
      .select()
      .single();
    
    if (error) throw error;
    
    res.status(201).json({
      status: 'success',
      message: 'Voucher shop berhasil dibuat',
      data
    });
  } catch (error) {
    console.error('Error creating voucher shop:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal membuat voucher shop',
      error: error.message
    });
  }
});

// GET: Dashboard admin voucher
app.get('/api/admin/voucher-dashboard', async (req, res) => {
  try {
    // Total voucher shop aktif
    const { data: totalShop, error: shopError } = await supabaseTwo
      .from('voucher_shops')
      .select('id', { count: 'exact' })
      .eq('is_active', true);
    
    if (shopError) throw shopError;
    
    // Total voucher terjual
    const { data: totalSold, error: soldError } = await supabaseTwo
      .from('user_voucher')
      .select('id', { count: 'exact' });
    
    if (soldError) throw soldError;
    
    // Total revenue dari voucher
    const { data: revenue, error: revenueError } = await supabaseTwo
      .from('voucher_purchase')
      .select('purchase_amount')
      .eq('payment_status', 'completed');
    
    if (revenueError) throw revenueError;
    
    const totalRevenue = revenue.reduce((sum, item) => sum + parseFloat(item.purchase_amount), 0);
    
    // Voucher paling populer
    const { data: popular, error: popularError } = await supabaseTwo
      .from('user_voucher')
      .select(`
        voucher_shop_id,
        voucher_shops:voucher_shop_id (title)
      `);
    
    if (popularError) throw popularError;
    
    const popularityCount = {};
    popular.forEach(item => {
      const id = item.voucher_shop_id;
      popularityCount[id] = (popularityCount[id] || 0) + 1;
    });
    
    res.status(200).json({
      status: 'success',
      data: {
        total_active_vouchers: totalShop.length,
        total_sold_vouchers: totalSold.length,
        total_revenue: totalRevenue,
        formatted: {
          total_revenue: formatToRupiah(totalRevenue)
        }
      }
    });
  } catch (error) {
    console.error('Error fetching admin dashboard:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengambil data dashboard',
      error: error.message
    });
  }
});

// ============= COMPLETE VOUCHER SYSTEM INTEGRATION =============

// Modified callback handler yang terintegrasi dengan sistem payment yang sudah ada
app.post('/api/ipaymu-callback-voucher-complete', async (req, res) => {
  try {
    console.log('Complete Voucher Payment Callback received:', req.body);
    
    const {
      trx_id,          
      reference_id,    
      status,          
      status_code,     
      amount,          
      payment_method,  
      payment_channel, 
      paid_at          
    } = req.body;
    
    // Validasi data callback
    if (!trx_id || !reference_id || !status) {
      console.error('Data callback iPAYMU voucher tidak lengkap:', req.body);
      return res.status(400).json({
        status: 'error',
        message: 'Data callback tidak lengkap'
      });
    }
    
    // Cari payment transaction berdasarkan order_id (reference_id)
    const { data: paymentTransaction, error: findError } = await supabaseTwo
      .from('payment_transactions')
      .select('*')
      .eq('order_id', reference_id)
      .eq('type', 'voucher_purchase')
      .single();
    
    if (findError || !paymentTransaction) {
      console.error('Payment transaction voucher tidak ditemukan:', reference_id);
      return res.status(404).json({
        status: 'error',
        message: 'Payment transaction tidak ditemukan'
      });
    }
    
    // Konversi status iPAYMU ke status sistem
    const mappedStatus = mapIpaymuStatus(status, status_code);
    
    // Update payment transaction
    const { error: updatePaymentError } = await supabaseTwo
      .from('payment_transactions')
      .update({
        status: mappedStatus,
        ipaymu_trx_id: trx_id,
        payment_method: payment_method,
        payment_channel: payment_channel,
        paid_at: paid_at ? new Date(paid_at) : null,
        updated_at: new Date()
      })
      .eq('id', paymentTransaction.id);
    
    if (updatePaymentError) {
      throw updatePaymentError;
    }
    
    // Jika pembayaran berhasil, complete voucher purchase dan update saldo jika perlu
    if (mappedStatus === 'Completed') {
      try {
        // 1. Complete voucher purchase
        const completeResponse = await fetch(`http://localhost:8080/api/voucher-purchase/complete`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            payment_transaction_id: paymentTransaction.id,
            quantity: 1
          })
        });
        
        const completeData = await completeResponse.json();
        
        if (completeData.status === 'success') {
          console.log(`Voucher purchase completed for transaction ${paymentTransaction.id}`);
          
          // 2. Update user balance if payment was from balance deduction
          if (paymentTransaction.payment_method === 'balance') {
            await updateUserBalanceForVoucher(paymentTransaction.user_id, paymentTransaction.amount, 'subtract');
          }
          
          // 3. Send notification to user
          await sendVoucherPurchaseNotification(
            paymentTransaction.user_id, 
            completeData.data.vouchers,
            completeData.data.purchase_info
          );
          
          // 4. Log voucher creation for analytics
          await logVoucherPurchaseAnalytics(paymentTransaction, completeData.data.vouchers);
        }
      } catch (completeError) {
        console.error('Error completing voucher purchase:', completeError);
        // Still return success to iPAYMU to avoid retry
      }
    }
    
    return res.status(200).json({
      status: 'success',
      message: 'Voucher payment callback berhasil diproses'
    });
    
  } catch (error) {
    console.error('Error processing voucher payment callback:', error);
    return res.status(200).json({
      status: 'error',
      message: 'Terjadi kesalahan saat memproses callback',
      error: error.message
    });
  }
});

// Enhanced purchase endpoint with multiple payment methods
app.post('/api/voucher-shops/purchase-enhanced', async (req, res) => {
  try {
    const { 
      user_id, 
      voucher_shop_id, 
      payment_method = 'qris', // qris, balance, virtual_account, retail
      payment_channel, // untuk retail: alfamart, indomaret
      quantity = 1,
      buyer_name,
      buyer_email,
      buyer_phone
    } = req.body;
    
    // Validasi input
    if (!user_id || !voucher_shop_id || !buyer_name || !buyer_phone) {
      return res.status(400).json({
        status: 'error',
        message: 'user_id, voucher_shop_id, buyer_name, dan buyer_phone diperlukan'
      });
    }
    
    // Cek voucher shop
    const { data: voucherShop, error: voucherError } = await supabaseTwo
      .from('voucher_shops')
      .select('*')
      .eq('id', voucher_shop_id)
      .eq('is_active', true)
      .single();
    
    if (voucherError || !voucherShop) {
      return res.status(404).json({
        status: 'error',
        message: 'Voucher tidak ditemukan atau tidak aktif'
      });
    }
    
    // Validasi stok
    if (voucherShop.stock_quantity > 0 && quantity > voucherShop.stock_quantity) {
      return res.status(400).json({
        status: 'error',
        message: 'Stok voucher tidak mencukupi'
      });
    }
    
    // Hitung harga
    const isFlashSale = voucherShop.is_flash_sale && 
      voucherShop.flash_sale_start && voucherShop.flash_sale_end &&
      new Date() >= new Date(voucherShop.flash_sale_start) &&
      new Date() <= new Date(voucherShop.flash_sale_end);
    
    const unitPrice = isFlashSale ? voucherShop.flash_sale_price : voucherShop.price;
    const totalAmount = unitPrice * quantity;
    
    // Jika menggunakan balance, cek saldo user
    if (payment_method === 'balance') {
      const { data: userBalance, error: balanceError } = await supabaseTwo
        .from('user_balance')
        .select('total_balance')
        .eq('user_id', user_id)
        .single();
      
      if (balanceError || !userBalance) {
        return res.status(404).json({
          status: 'error',
          message: 'Data saldo pengguna tidak ditemukan'
        });
      }
      
      if (userBalance.total_balance < totalAmount) {
        return res.status(400).json({
          status: 'error',
          message: 'Saldo tidak mencukupi',
          required_amount: totalAmount,
          current_balance: userBalance.total_balance,
          formatted: {
            required_amount: formatToRupiah(totalAmount),
            current_balance: formatToRupiah(userBalance.total_balance)
          }
        });
      }
    }
    
    // Generate order ID
    const orderId = `VOUCHER-${Date.now()}-${user_id}`;
    
    // Buat payment transaction
    const paymentData = {
      transaction_id: `TXN-${Date.now()}`,
      amount: totalAmount,
      order_id: orderId,
      product_name: `${voucherShop.title} (${quantity}x)`,
      buyer_name: buyer_name,
      buyer_email: buyer_email || `${buyer_phone}@email.com`,
      buyer_phone: buyer_phone,
      type: 'voucher_purchase',
      user_id: user_id,
      status: 'Pending'
    };
    
    const { data: paymentTransaction, error: paymentError } = await supabaseTwo
      .from('payment_transactions')
      .insert(paymentData)
      .select()
      .single();
    
    if (paymentError) throw paymentError;
    
    // Buat purchase record
    const purchaseData = {
      user_id,
      voucher_shop_id,
      payment_transaction_id: paymentTransaction.id,
      purchase_amount: totalAmount,
      payment_status: 'pending',
      payment_method: payment_method
    };
    
    const { data: purchase, error: purchaseError } = await supabaseTwo
      .from('voucher_purchase')
      .insert(purchaseData)
      .select()
      .single();
    
    if (purchaseError) throw purchaseError;
    
    // Handle different payment methods
    let paymentGatewayResponse = null;
    
    switch (payment_method) {
      case 'balance':
        // Langsung complete jika menggunakan balance
        try {
          // 1. Update payment transaction status
          await supabaseTwo
            .from('payment_transactions')
            .update({ status: 'Completed' })
            .eq('id', paymentTransaction.id);
          
          // 2. Complete voucher purchase
          const completeResponse = await fetch(`http://localhost:8080/api/voucher-purchase/complete`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              payment_transaction_id: paymentTransaction.id,
              quantity: quantity
            })
          });
          
          const completeData = await completeResponse.json();
          
          if (completeData.status === 'success') {
            // 3. Deduct balance
            await updateUserBalanceForVoucher(user_id, totalAmount, 'subtract');
            
            return res.status(201).json({
              status: 'success',
              message: 'Voucher berhasil dibeli dengan saldo',
              data: {
                vouchers: completeData.data.vouchers,
                payment_method: 'balance',
                total_amount: totalAmount,
                formatted: {
                  total_amount: formatToRupiah(totalAmount)
                }
              }
            });
          }
        } catch (balanceError) {
          console.error('Error processing balance payment:', balanceError);
          return res.status(500).json({
            status: 'error',
            message: 'Gagal memproses pembayaran dengan saldo'
          });
        }
        break;
        
      case 'qris':
        try {
          const qrisResponse = await axios.post('http://localhost:8080/payment/create-qris-tomas', {
            amount: totalAmount,
            name: buyer_name,
            email: buyer_email,
            phone: buyer_phone,
            productName: `${voucherShop.title} (${quantity}x)`,
            orderId: orderId,
            user_id: user_id
          });
          
          if (qrisResponse.data.status === 'success') {
            paymentGatewayResponse = qrisResponse.data.data;
          }
        } catch (qrisError) {
          console.error('Error creating QRIS payment:', qrisError);
        }
        break;
        
      case 'retail':
        if (!payment_channel || !['alfamart', 'indomaret'].includes(payment_channel)) {
          return res.status(400).json({
            status: 'error',
            message: 'payment_channel diperlukan untuk retail payment (alfamart/indomaret)'
          });
        }
        
        try {
          const retailResponse = await axios.post('http://localhost:8080/payment/create-retail-payment', {
            amount: totalAmount,
            name: buyer_name,
            email: buyer_email,
            phone: buyer_phone,
            productName: `${voucherShop.title} (${quantity}x)`,
            orderId: orderId,
            user_id: user_id,
            paymentChannel: payment_channel
          });
          
          if (retailResponse.data.status === 'success') {
            paymentGatewayResponse = retailResponse.data.data;
          }
        } catch (retailError) {
          console.error('Error creating retail payment:', retailError);
        }
        break;
    }
    
    res.status(201).json({
      status: 'success',
      message: `Voucher purchase request berhasil dibuat dengan ${payment_method}`,
      data: {
        purchase_id: purchase.id,
        payment_transaction: paymentTransaction,
        payment_gateway: paymentGatewayResponse,
        voucher_info: {
          title: voucherShop.title,
          nominal: voucherShop.nominal,
          quantity: quantity,
          is_flash_sale: isFlashSale
        },
        total_amount: totalAmount,
        payment_method: payment_method,
        formatted: {
          total_amount: formatToRupiah(totalAmount),
          unit_price: formatToRupiah(unitPrice),
          voucher_nominal: formatToRupiah(voucherShop.nominal)
        }
      }
    });
  } catch (error) {
    console.error('Error creating enhanced voucher purchase:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal membuat voucher purchase',
      error: error.message
    });
  }
});

// Helper function untuk update user balance
async function updateUserBalanceForVoucher(userId, amount, operation = 'subtract') {
  try {
    const { data: userBalance, error: balanceError } = await supabaseTwo
      .from('user_balance')
      .select('id, total_balance')
      .eq('user_id', userId)
      .single();
    
    if (balanceError) {
      throw new Error(`Error getting user balance: ${balanceError.message}`);
    }
    
    const newBalance = operation === 'subtract' 
      ? userBalance.total_balance - amount 
      : userBalance.total_balance + amount;
    
    const { error: updateError } = await supabaseTwo
      .from('user_balance')
      .update({ 
        total_balance: newBalance,
        updated_at: new Date().toISOString()
      })
      .eq('id', userBalance.id);
    
    if (updateError) {
      throw new Error(`Error updating balance: ${updateError.message}`);
    }
    
    console.log(`User ${userId} balance updated: ${userBalance.total_balance} -> ${newBalance}`);
    return { previous_balance: userBalance.total_balance, new_balance: newBalance };
  } catch (error) {
    console.error('Error updating user balance for voucher:', error);
    throw error;
  }
}

// Helper function untuk send notification
async function sendVoucherPurchaseNotification(userId, vouchers, purchaseInfo) {
  try {
    const voucherCodes = vouchers.map(v => v.voucher_code).join(', ');
    
    await axios.post('http://localhost:8080/api/send-onesignal-notification', {
      title: 'Voucher Berhasil Dibeli!',
      message: `${vouchers.length} voucher ${purchaseInfo.voucher_title} berhasil dibeli. Kode: ${voucherCodes}`,
      included_segments: [`user_${userId}`],
      additional_data: {
        type: 'voucher_purchase_success',
        voucher_codes: vouchers.map(v => v.voucher_code),
        voucher_count: vouchers.length,
        total_amount: purchaseInfo.total_amount
      }
    });
    
    console.log(`Voucher purchase notification sent to user ${userId}`);
  } catch (error) {
    console.error('Error sending voucher purchase notification:', error);
  }
}

// Helper function untuk analytics logging
async function logVoucherPurchaseAnalytics(paymentTransaction, vouchers) {
  try {
    const analyticsData = {
      event_type: 'voucher_purchase',
      user_id: paymentTransaction.user_id,
      transaction_id: paymentTransaction.id,
      voucher_count: vouchers.length,
      total_amount: paymentTransaction.amount,
      payment_method: paymentTransaction.payment_method || 'unknown',
      timestamp: new Date().toISOString(),
      voucher_codes: vouchers.map(v => v.voucher_code)
    };
    
    // Log ke tabel analytics jika ada
    // await supabaseTwo.from('voucher_analytics').insert(analyticsData);
    
    console.log('Voucher purchase analytics logged:', analyticsData);
  } catch (error) {
    console.error('Error logging voucher analytics:', error);
  }
}

// Endpoint untuk check voucher validity (untuk validasi sebelum penggunaan)
app.post('/api/user-voucher/check-validity', async (req, res) => {
  try {
    const { voucher_code, user_id, transaction_amount } = req.body;
    
    if (!voucher_code || !user_id) {
      return res.status(400).json({
        status: 'error',
        message: 'voucher_code dan user_id diperlukan'
      });
    }
    
    // Cari voucher
    const { data: voucher, error: voucherError } = await supabaseTwo
      .from('user_voucher')
      .select(`
        *,
        voucher_shops:voucher_shop_id (
          title,
          nominal,
          min_transaction,
          terms_conditions,
          category
        )
      `)
      .eq('voucher_code', voucher_code)
      .eq('user_id', user_id)
      .single();
    
    if (voucherError || !voucher) {
      return res.status(404).json({
        status: 'error',
        message: 'Voucher tidak ditemukan',
        valid: false
      });
    }
    
    const now = new Date();
    const expiredDate = new Date(voucher.expired_date);
    const isExpired = expiredDate < now;
    const isUsed = voucher.status === 'used';
    const minTransactionMet = !transaction_amount || 
      !voucher.voucher_shops.min_transaction || 
      transaction_amount >= voucher.voucher_shops.min_transaction;
    
    const isValid = !isExpired && !isUsed && minTransactionMet;
    
    res.status(200).json({
      status: 'success',
      valid: isValid,
      data: {
        voucher_code: voucher.voucher_code,
        voucher_info: voucher.voucher_shops,
        status: voucher.status,
        expired_date: voucher.expired_date,
        is_expired: isExpired,
        is_used: isUsed,
        min_transaction_met: minTransactionMet,
        days_until_expired: Math.ceil((expiredDate - now) / (1000 * 60 * 60 * 24)),
        formatted: {
          nominal: formatToRupiah(voucher.voucher_shops.nominal),
          min_transaction: formatToRupiah(voucher.voucher_shops.min_transaction || 0),
          expired_date: formatDate(voucher.expired_date)
        }
      },
      validation_errors: [
        ...(isExpired ? ['Voucher sudah kadaluarsa'] : []),
        ...(isUsed ? ['Voucher sudah digunakan'] : []),
        ...(!minTransactionMet ? [`Minimal transaksi ${formatToRupiah(voucher.voucher_shops.min_transaction)}`] : [])
      ]
    });
  } catch (error) {
    console.error('Error checking voucher validity:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal memeriksa validitas voucher',
      error: error.message
    });
  }
});

// Menjalankan server
app.listen(port, () => {
  console.log(`Server berjalan di http://localhost:${port}`);
});