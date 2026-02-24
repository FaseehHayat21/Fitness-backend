const mongoose = require("mongoose");

const CustomerSchema = new mongoose.Schema({
  firstname: {
    type: String,
    required: true,
  },
  lastname: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
  },
  password: {
    type: String,
    required: true,
  },
  phoneNumber: {
    type: String,
    required: true,
    match: [/^\d{10,15}$/, 'Please enter a valid phone number'],
  },
  location: {
    type: String,
    required: true,
  },
  userType: {
    type: String,
    enum: ['customer', 'trainer'],
    default: 'customer'
  },
  
  // Trainer specific fields
  trainerProfile: {
    bio: String,
    specialization: [String],
    certifications: [{
      name: String,
      organization: String,
      year: Number
    }],
    experience: { // in years
      type: Number,
      default: 0
    },
    hourlyRate: Number,
    availability: {
      type: String,
      enum: ['Full-time', 'Part-time', 'Weekends', 'Evenings']
    },
    website: String,
    socialMedia: {
      instagram: String,
      facebook: String,
      youtube: String,
      linkedin: String
    },
    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5
    },
    totalClients: {
      type: Number,
      default: 0
    }
  },
  date: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("Customer", CustomerSchema);
