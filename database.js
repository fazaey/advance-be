const { v4: uuidv4 } = require('uuid');
const nodemailer = require('nodemailer');
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');

const app = express();
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'upload/');
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});

const upload = multer({ storage: storage });
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: 'emailkamu@gmail.com',
    pass: 'passwordappkamu'
  }
});
const port = 3000;

app.use(cors());
app.use(express.json());
app.use('/upload', express.static('upload'));

const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'videobelajar_db'
});

db.connect((err) => {
  if (err) {
    console.error('Yah, database gagal connect 😢:', err);
  } else {
    console.log('Hore! Database videobelajar_db berhasil tersambung! 🥳');
  }
});

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ pesan: 'Akses ditolak. Token tidak ditemukan di header!' });
  }

  jwt.verify(token, 'rahasia_super_aman', (err, user) => {
    if (err) {
      return res.status(403).json({ pesan: 'Autentikasi gagal. Token tidak valid atau kadaluarsa.' });
    }
    req.user = user;
    next(); 
  });
};

app.get('/', (req, res) => {
  res.send('Halo! Server videobelajar berhasil menyala! 🚀');
});

app.post('/register', async (req, res) => {
  const { full_name, username, email, password } = req.body; 

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    
    const verificationToken = uuidv4();

    const sql = 'INSERT INTO user (full_name, username, email, password, handphone, role, verification_token) VALUES (?, ?, ?, ?, ?, ?, ?)';
    const values = [full_name, username, email, hashedPassword, '', 'user', verificationToken];
    
    db.query(sql, values, async (err, hasil) => {
      if (err) {
        console.error('Database Error:', err);
        return res.status(400).json({ error: 'Registrasi gagal. Username atau Email mungkin sudah terpakai.' });
      }

      const mailOptions = {
        from: '"EduCourse App" <admin@educourse.com>',
        to: email,
        subject: 'Verifikasi Akun EduCourse Anda',
        html: `<h3>Halo, ${full_name}</h3>
               <p>Terima kasih telah mendaftar di EduCourse. Silakan klik tautan di bawah ini untuk verifikasi akun Anda:</p>
               <a href="http://localhost:3000/verifikasi-email?token=${verificationToken}">Verifikasi Akun Sekarang</a>`
      };

      try {
        console.log(`Link Verifikasi untuk ${email}: http://localhost:3000/verifikasi-email?token=${verificationToken}`);
      } catch (mailErr) {
        console.log('Gagal kirim email, tapi user sudah terdaftar:', mailErr);
      }

      res.status(201).json({ 
        pesan: 'Hore! Registrasi berhasil. Silakan cek email untuk verifikasi.', 
        id_user: hasil.insertId,
        token_verifikasi: verificationToken
      });
    });
    
  } catch (error) {
    console.error('Bcrypt Error:', error);
    res.status(500).json({ error: 'Terjadi kesalahan pada server saat enkripsi' });
  }
});

app.post('/login', (req, res) => {
  const { email, password } = req.body;

  const sql = 'SELECT * FROM user WHERE email = ?';
  db.query(sql, [email], async (err, hasil) => {
    if (err) return res.status(500).json({ error: 'Terjadi kesalahan pada server' });

    if (hasil.length === 0) {
      return res.status(401).json({ pesan: 'Email atau password yang dimasukkan salah.' });
    }

    const user = hasil[0];
    try {
      const isMatch = await bcrypt.compare(password, user.password);

      if (!isMatch) {
        return res.status(401).json({ pesan: 'Email atau password yang dimasukkan salah.' });
      }

      const token = jwt.sign(
        { id_user: user.id_user, email: user.email, role: user.role }, 
        'rahasia_super_aman', 
        { expiresIn: '1h' }
      );

      res.json({ 
        pesan: 'Login berhasil!',
        token: token 
      });

    } catch (error) {
      console.error('Bcrypt Compare Error:', error);
      res.status(500).json({ error: 'Terjadi kesalahan saat verifikasi keamanan' });
    }
  });
});

app.get('/course', authenticateToken, (req, res) => {
  const { search, kategori, sort, order } = req.query;
  
  let sql = 'SELECT * FROM produk_kelas WHERE 1=1';
  const values = [];

  if (search) {
    sql += ' AND judul_kelas LIKE ?';
    values.push(`%${search}%`);
  }

  if (kategori) {
    sql += ' AND id_kategori = ?';
    values.push(kategori);
  }

  if (sort) {
    const validSortColumns = ['judul_kelas', 'harga', 'id_kategori'];
    
    const sortOrder = (order && order.toUpperCase() === 'DESC') ? 'DESC' : 'ASC';

    if (validSortColumns.includes(sort)) {
      sql += ` ORDER BY ${sort} ${sortOrder}`; 
    }
  }

  db.query(sql, values, (err, hasil) => {
    if (err) return res.status(500).json({ error: err });
    res.json(hasil);
  });
});

app.get('/course/:id', authenticateToken, (req, res) => {
  const { id } = req.params;
  const sql = 'SELECT * FROM produk_kelas WHERE id_kelas = ?'; 
  
  db.query(sql, [id], (err, hasil) => {
    if (err) return res.status(500).json({ error: err });
    if (hasil.length === 0) return res.status(404).json({ pesan: 'Course tidak ditemukan' });
    res.json(hasil[0]);
  });
});

app.post('/course', authenticateToken, (req, res) => {
  const { id_kategori, id_tutor, judul_kelas, deskripsi, harga } = req.body; 
  
  const sql = 'INSERT INTO produk_kelas (id_kategori, id_tutor, judul_kelas, deskripsi, harga) VALUES (?, ?, ?, ?, ?)';
  
  db.query(sql, [id_kategori, id_tutor, judul_kelas, deskripsi, harga], (err, hasil) => {
    if (err) return res.status(500).json({ error: err });
    res.json({ pesan: 'Berhasil menambah course!', id_kelas: hasil.insertId });
  });
});

app.patch('/course/:id', authenticateToken, (req, res) => {
  const { id } = req.params;
  const { judul_kelas, harga } = req.body;
  
  const sql = 'UPDATE produk_kelas SET judul_kelas = ?, harga = ? WHERE id_kelas = ?';

  db.query(sql, [judul_kelas, harga, id], (err, hasil) => {
    if (err) return res.status(500).json({ error: err });
    res.json({ pesan: 'Berhasil mengubah course!' });
  });
});

app.delete('/course/:id', authenticateToken, (req, res) => {
  const { id } = req.params;
  const sql = 'DELETE FROM produk_kelas WHERE id_kelas = ?';

  db.query(sql, [id], (err, hasil) => {
    if (err) return res.status(500).json({ error: err });
    res.json({ pesan: 'Berhasil menghapus course!' });
  });
});

app.get('/verifikasi-email', (req, res) => {
  const { token } = req.query;

  if (!token) {
    return res.status(400).json({ pesan: 'Token tidak ditemukan!' });
  }

  const sqlSelect = 'SELECT * FROM user WHERE verification_token = ?';
  db.query(sqlSelect, [token], (err, hasil) => {
    if (err) return res.status(500).json({ error: 'Terjadi kesalahan pada server' });

    if (hasil.length === 0) {
      return res.status(400).json({ pesan: 'Invalid Verification Token' });
    }

    const user = hasil[0];

    const sqlUpdate = 'UPDATE user SET verification_token = NULL WHERE id_user = ?';
    db.query(sqlUpdate, [user.id_user], (updateErr) => {
      if (updateErr) return res.status(500).json({ error: 'Gagal mengupdate status verifikasi' });

      res.status(200).json({ pesan: 'Email Verified Successfully' });
    });
  });
});

app.post('/upload', authenticateToken, upload.single('image'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ pesan: 'Tidak ada file yang diunggah!' });
    }

    res.status(200).json({
      pesan: 'Gambar berhasil diunggah!',
      nama_file: req.file.filename,
      ukuran_file: req.file.size,
      url_file: `http://localhost:3000/upload/${req.file.filename}`
    });
  } catch (error) {
    console.error('Upload Error:', error);
    res.status(500).json({ error: 'Terjadi kesalahan saat mengunggah gambar' });
  }
});

app.listen(port, () => {
  console.log(`Mesin sudah hidup! Cek di http://localhost:${port}`);
});