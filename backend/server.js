require('dotenv').config();
const express  = require('express');
const mongoose = require('mongoose');
const cors     = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

app.use('/auth', require('./routes/auth'));
app.use('/expenses', require('./routes/expenses'));

mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log('Connected to Atlas — expensetracker');
    app.listen(process.env.PORT, () =>
      console.log(`Backend running on port ${process.env.PORT}`)
    );
  })
  .catch(err => console.error('DB connection error:', err));