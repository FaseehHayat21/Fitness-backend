const mongoose = require('mongoose');

const ExerciseSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  description: String,
  category: {
    type: String,
    enum: ['Cardio', 'Strength', 'Flexibility', 'Balance', 'HIIT', 'Warmup', 'Cooldown'],
    default: 'Strength'
  },
  duration: {
    type: Number,
    min: 0,
    max: 180
  },
  sets: {
    type: Number,
    min: 0,
    max: 10
  },
  reps: {
    type: Number,
    min: 0,
    max: 100
  },
  restTime: {
    type: Number,
    min: 0,
    max: 300
  },
  equipment: [String],
  caloriesBurned: {
    type: Number,
    min: 0
  }
}, { timestamps: true });

const WorkoutDaySchema = new mongoose.Schema({
  dayNumber: {
    type: Number,
    required: true,
    min: 1,
    max: 7
  },
  dayName: {
    type: String,
    enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    required: true
  },
  focus: {
    type: String,
    enum: ['Full Body', 'Upper Body', 'Lower Body', 'Push', 'Pull', 'Legs', 'Cardio', 'Rest', 'Active Recovery'],
    default: 'Full Body'
  },
  exercises: [ExerciseSchema],
  notes: String
}, { timestamps: true });

const FitnessRoutineSchema = new mongoose.Schema({
  trainer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer',
    required: true
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  category: {
    type: String,
    enum: ['Weight Loss', 'Muscle Building', 'Endurance', 'General Fitness', 'Sports Specific', 'Rehabilitation'],
    required: true
  },
  difficulty: {
    type: String,
    enum: ['Beginner', 'Intermediate', 'Advanced', 'All Levels'],
    default: 'All Levels'
  },
  duration: {
    type: Number,
    required: true,
    min: 1,
    max: 52
  },
  frequency: {
    type: Number,
    required: true,
    min: 1,
    max: 7
  },
  workoutDays: [WorkoutDaySchema],
  targetAudience: [String],
  equipmentRequired: [String],
  goals: [String],
  tags: [String],
  isPublic: {
    type: Boolean,
    default: false
  },
  likes: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer'
  }],
  saves: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer'
  }],
  completions: {
    type: Number,
    default: 0
  },
  averageRating: {
    type: Number,
    default: 0
  }
}, { timestamps: true });

module.exports = mongoose.model('FitnessRoutine', FitnessRoutineSchema);