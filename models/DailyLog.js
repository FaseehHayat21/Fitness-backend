const mongoose = require('mongoose');

const DailyLogSchema = new mongoose.Schema({
  user: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Customer', 
    required: true 
  },
  date: { 
    type: Date, 
    required: true,
    default: Date.now
  },
  workouts: [{
    type: {
      type: String,
      enum: ['Cardio', 'Strength', 'Yoga', 'HIIT', 'Running', 'Cycling', 'Swimming', 'Other'],
      required: true
    },
    duration: { // in minutes
      type: Number,
      required: true,
      min: 1,
      max: 480
    },
    intensity: {
      type: String,
      enum: ['Low', 'Moderate', 'High'],
      default: 'Moderate'
    },
    caloriesBurned: {
      type: Number,
      min: 0
    },
    notes: String,
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  meals: [{
    mealType: {
      type: String,
      enum: ['Breakfast', 'Lunch', 'Dinner', 'Snack'],
      required: true
    },
    foodItems: [{
      name: String,
      quantity: String,
      calories: Number,
      protein: Number,
      carbs: Number,
      fat: Number
    }],
    totalCalories: {
      type: Number,
      min: 0
    },
    notes: String,
    time: String,
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  waterIntake: {
    goal: { // in liters
      type: Number,
      default: 2
    },
    consumed: { // in liters
      type: Number,
      default: 0,
      min: 0
    },
    entries: [{
      amount: { // in ml
        type: Number,
        required: true,
        min: 50,
        max: 1000
      },
      time: String,
      createdAt: {
        type: Date,
        default: Date.now
      }
    }]
  },
  totalCalories: {
    consumed: {
      type: Number,
      default: 0,
      min: 0
    },
    burned: {
      type: Number,
      default: 0,
      min: 0
    },
    net: {
      type: Number,
      default: 0
    }
  },
  notes: String,
  mood: {
    type: String,
    enum: ['Excellent', 'Good', 'Average', 'Poor', 'Terrible']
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

// Update totalCalories whenever workouts or meals are modified
DailyLogSchema.pre('save', function(next) {
  const workoutCalories = this.workouts.reduce((sum, workout) => sum + (workout.caloriesBurned || 0), 0);
  const mealCalories = this.meals.reduce((sum, meal) => sum + (meal.totalCalories || 0), 0);
  
  this.totalCalories.burned = workoutCalories;
  this.totalCalories.consumed = mealCalories;
  this.totalCalories.net = mealCalories - workoutCalories;
  
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('DailyLog', DailyLogSchema);