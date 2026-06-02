require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');

const MONGO_URI = process.env.MONGODB_URI;

async function seedDB() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB');

    // Check if user exists
    const existingUser = await User.findOne({ email: 'vikas@viky.com' });
    if (existingUser) {
      console.log('User already exists!');
      process.exit(0);
    }

    // Create user
    const user = await User.create({
      email: 'vikas@viky.com',
      password: 'Vikas@1234'
    });

    console.log('✓ User created successfully!');
    console.log('Email:', user.email);
    console.log('Password: Vikas@1234');
    
    process.exit(0);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
}

seedDB();
