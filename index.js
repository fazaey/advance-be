const express = require('express');
const cors = require('cors');
const mysql = require('mysql2');

const app = express();
const port = 3000;

app.use(cors());
app.use(express.json());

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

app.get('/', (req, res) => {
  res.send('Halo! Server videobelajar berhasil menyala! 🚀');
});

app.get('/course', (req, res) => {
  const sql = 'SELECT * FROM produk_kelas';
  db.query(sql, (err, hasil) => {
    if (err) return res.status(500).json({ error: err });
    res.json(hasil);
  });
});

app.get('/course/:id', (req, res) => {
  const { id } = req.params;
  const sql = 'SELECT * FROM produk_kelas WHERE id_kelas = ?'; 
  
  db.query(sql, [id], (err, hasil) => {
    if (err) return res.status(500).json({ error: err });
    if (hasil.length === 0) return res.status(404).json({ pesan: 'Course tidak ditemukan' });
    res.json(hasil[0]);
  });
});

app.post('/course', (req, res) => {
  const { id_kategori, id_tutor, judul_kelas, deskripsi, harga } = req.body; 
  
  const sql = 'INSERT INTO produk_kelas (id_kategori, id_tutor, judul_kelas, deskripsi, harga) VALUES (?, ?, ?, ?, ?)';
  
  db.query(sql, [id_kategori, id_tutor, judul_kelas, deskripsi, harga], (err, hasil) => {
    if (err) return res.status(500).json({ error: err });
    res.json({ pesan: 'Berhasil menambah course!', id_kelas: hasil.insertId });
  });
});

app.patch('/course/:id', (req, res) => {
  const { id } = req.params;
  const { judul_kelas, harga } = req.body;
  
  const sql = 'UPDATE produk_kelas SET judul_kelas = ?, harga = ? WHERE id_kelas = ?';

  db.query(sql, [judul_kelas, harga, id], (err, hasil) => {
    if (err) return res.status(500).json({ error: err });
    res.json({ pesan: 'Berhasil mengubah course!' });
  });
});

app.delete('/course/:id', (req, res) => {
  const { id } = req.params;
  const sql = 'DELETE FROM produk_kelas WHERE id_kelas = ?';

  db.query(sql, [id], (err, hasil) => {
    if (err) return res.status(500).json({ error: err });
    res.json({ pesan: 'Berhasil menghapus course!' });
  });
});

app.listen(port, () => {
  console.log(`Mesin sudah hidup! Cek di http://localhost:${port}`);
});