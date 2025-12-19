import express from 'express';
import dotenv from 'dotenv';
import uploadRouter from './routes/upload';
import queryRouter from './routes/query';
import path from 'path';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// CORS middleware
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
  } else {
    next();
  }
});

const FILE_DIR = path.join(process.cwd(), "generated_files");
app.use("/files", express.static(FILE_DIR));

// Routes
app.use('/api', uploadRouter);
app.use('/api', queryRouter);

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
  console.log(`Upload endpoint: http://localhost:${PORT}/api/upload`);
  console.log(`Query endpoint: http://localhost:${PORT}/api/query`);
});

