const mongoose = require('mongoose');

const FeedbackSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer',
    required: true
  },
  trainer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer', // or 'Trainer' depending on your setup
    required: true
  },
  routine: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'FitnessRoutine',
    required: true
  },
  
  // Feedback Content
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5
  },
  comment: {
    type: String,
    required: true,
    maxLength: 1000
  },
  
  // Progress Updates
  weeksCompleted: {
    type: Number,
    default: 0
  },
  daysCompleted: {
    type: Number,
    default: 0
  },
  
  // User's Experience
  difficultyLevel: {
    type: String,
    enum: ['Too Easy', 'Just Right', 'Too Hard', 'Very Hard'],
    default: 'Just Right'
  },
  enjoyedWorkouts: [String],
  struggledWith: [String],
  
  // Results
  weightChange: Number,
  measurements: {
    chest: Number,
    waist: Number,
    hips: Number,
    arms: Number,
    thighs: Number
  },
  progressPhotos: [String],
  
  // Health Metrics
  energyLevel: {
    type: String,
    enum: ['Low', 'Moderate', 'High', 'Very High']
  },
  sleepQuality: {
    type: String,
    enum: ['Poor', 'Fair', 'Good', 'Excellent']
  },
  mood: {
    type: String,
    enum: ['Poor', 'Fair', 'Good', 'Excellent']
  },
  
  // Trainer's Response/Suggestions
  trainerResponse: {
    text: String,
    suggestions: [String], // Array of strings, not objects
    createdAt: Date
  },
  
  // Status
  isRead: {
    type: Boolean,
    default: false
  },
  isResolved: {
    type: Boolean,
    default: false
  },
  
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

FeedbackSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Feedback', FeedbackSchema);