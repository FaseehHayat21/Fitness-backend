
const mongoose = require('mongoose');

const ProgressStatsSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer',
    required: true,
    unique: true
  },
  
  // Personal Stats
  currentWeight: Number,
  targetWeight: Number,
  height: Number,
  age: Number,
  gender: String,
  
  // Activity Stats
  totalWorkouts: {
    type: Number,
    default: 0
  },
  totalMinutes: {
    type: Number,
    default: 0
  },
  totalCaloriesBurned: {
    type: Number,
    default: 0
  },
  totalWorkoutDays: {
    type: Number,
    default: 0
  },
  
  // Streak Stats
  currentStreak: {
    type: Number,
    default: 0
  },
  longestStreak: {
    type: Number,
    default: 0
  },
  lastWorkoutDate: Date,
  
  // Nutrition Stats
  averageDailyCalories: {
    type: Number,
    default: 0
  },
  totalMealsLogged: {
    type: Number,
    default: 0
  },
  averageWaterIntake: {
    type: Number,
    default: 0
  },
  
  // Progress Over Time
  weightHistory: [{
    date: Date,
    value: Number
  }],
  workoutHistory: [{
    date: Date,
    duration: Number,
    calories: Number,
    type: String
  }],
  
  // Goal Progress
  goals: [{
    type: {
      type: String,
      enum: ['weight', 'workouts', 'streak', 'custom']
    },
    target: Number,
    current: Number,
    startDate: Date,
    endDate: Date,
    completed: {
      type: Boolean,
      default: false
    }
  }],
  
  // Achievements
  achievements: [{
    name: String,
    description: String,
    earnedDate: Date,
    icon: String
  }],
  
  lastUpdated: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('ProgressStats', ProgressStatsSchema);