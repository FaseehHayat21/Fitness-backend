const express = require("express");
const router = express.Router();
const { body, validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Customer = require('../models/Customer');
const fetchuser = require('../middleware/fetchuser');
const JWT_SECRET = "track";
const multer = require('multer');
const path = require('path');
const DailyLog = require('../models/DailyLog');

// Multer storage and file handling
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, './uploads/'); // Specify your upload directory
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + "_" + uniqueSuffix + path.extname(file.originalname));
  }
});

// File filter for multer, allowing only images
const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) {
    cb(null, true); // Accept the file
  } else {
    cb(new Error('Only image files are allowed!'), false); // Reject other files
  }
};

// Multer instance with storage, file filter, and file size limit
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 1024 * 1024 * 5 // Limit file size to 5MB
  }
});


router.post(
  '/customerregister',
  [
    body('firstname').notEmpty().withMessage('First name is required.'),
    body('lastname').notEmpty().withMessage('Last name is required.'),
    body('email')
      .isEmail().withMessage('Please enter a valid email address.'),
    body('password').isLength({ min: 3 }).withMessage('Password must be at least 3 characters long.'),
    body('phoneNumber')
      .isMobilePhone().withMessage('Please enter a valid phone number.')
      .matches(/^\d{10,15}$/).withMessage('Phone number must be 10 to 15 digits.'),
    body('location').notEmpty().withMessage('Location is required.'),
  ],
  async (req, res) => {
    let success = false;
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      // Check if the customer already exists
      let customer = await Customer.findOne({ email: req.body.email });
      if (customer) {
        return res.status(400).json({ error: 'Sorry, a user with this email already exists.' });
      }

      // Hash the password
      const salt = await bcrypt.genSalt(10);
      const secPass = await bcrypt.hash(req.body.password, salt);

      // Prepare customer data
      const customerData = {
        firstname: req.body.firstname,
        lastname: req.body.lastname,
        email: req.body.email,
        password: secPass,
        phoneNumber: req.body.phoneNumber,
        location: req.body.location,
        userType: req.body.userType || 'customer', // Default to customer
      };

      // Add trainer profile if user is a trainer
      if (req.body.userType === 'trainer' && req.body.trainerProfile) {
        customerData.trainerProfile = {
          specialization: req.body.trainerProfile.specialization || [],
          experience: req.body.trainerProfile.experience || 0,
          bio: req.body.trainerProfile.bio || '',
          rating: 0,
          totalClients: 0
        };
      }

      // Create the customer
      customer = await Customer.create(customerData);

      // Generate JWT token
      const data = {
        user: {
          id: customer.id,
        },
      };
      const authToken = jwt.sign(data, JWT_SECRET);
      success = true;
      res.json({ 
        success, 
        authToken,
        userType: customer.userType,
        userid: customer.id
      });
    } catch (error) {
      console.error(error.message);
      res.status(500).json({ error: 'Some error occurred.' });
    }
  }
);

router.post(
  '/customer/login',
  [
    body('email').isEmail().withMessage('Please enter a valid email address.'),
    body('password').exists().withMessage('Password is required.'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    try {
      let success = true;
      let customer = await Customer.findOne({ email });
      if (!customer) {
        success = false;
        return res.status(400).json({ error: 'Invalid credentials.' });
      }

      const isMatch = await bcrypt.compare(password, customer.password);
      if (!isMatch) {
        return res.status(400).json({ error: 'Invalid credentials.' });
      }

      const payload = {
        user: {
          id: customer.id,
        },
      };

      const authToken = jwt.sign(payload, JWT_SECRET);

      res.json({ authToken, userType: customer.userType, success, userid: customer.id });
    } catch (error) {
      console.error(error.message);
      res.status(500).send('Server Error');
    }
  }
);
// Fetch Customer Profile
router.get('/customerprofile', fetchuser, async (req, res) => {
  try {
    const customer = await Customer.findById(req.user.id).select('-password'); // Exclude password from the response
    if (!customer) {
      return res.status(404).json({ error: 'Profile not found' });
    }
    res.json(customer);
  } catch (error) {
    res.status(500).json({ error: 'Server Error' });
  }
});

router.put("/customer/profile/:id", fetchuser, async (req, res) => {
    
    
    const { ...updateData } = req.body;
    const { id } = req.params;
  console.log(id)
    try {
      
      
      const  user = await Customer.findByIdAndUpdate(id, updateData, { new: true });
      console.log(user);
  
      if (!user) return res.status(404).json({ error: "User not found" });
      res.json({ message: "User updated successfully", user });
    } catch (error) {
      res.status(500).json({ error: "Server error" });
    }
  });


router.post('/customer/addLaptop',fetchuser, upload.array('images', 5), async (req, res) => {
  try {
    const { title, description, price, phoneNumber } = req.body;
    const customer = await Customer.findById(req.user.id);
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
  }
    // Get the image file paths
    const imagePaths = req.files.map(file => file.path); 

    // Add New LapTop
    const newLaptop = new Laptop({
      user: req.user.id, 
      title,
      description,
      price,
      phoneNumber,
      images: imagePaths // Save image paths
    });

    const savedDeal = await newLaptop.save();
    res.json(savedDeal);
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ error: error.message });
  }
});


// router.get('/customer/Alllaptops', async (req, res) => {
//   try {
//     const laptop = await Laptop.find(); 
//     if (!laptop) {
//       return res.status(404).json({ error: 'Profile not found' });
//     }
//     res.json(laptop);
//   } catch (error) {
//     res.status(500).json({ error: 'Server Error' });
//   }
// });

router.get('/customer/Alllaptops', async (req, res) => {
  try {
    const laptops = await Laptop.find(); // Fetch all laptops
    
    if (!laptops || laptops.length === 0) {
      return res.status(404).json({ error: 'No laptops found' });
    }

    // For each laptop, we will fetch the associated ratings and calculate the average rating
    const laptopsWithRatings = await Promise.all(
      laptops.map(async (laptop) => {
        const laptopRatings = await Rating.find({ laptopId: laptop._id }); // Fetch ratings for the laptop
        const averageRating = laptopRatings.length
          ? laptopRatings.reduce((acc, rating) => acc + rating.value, 0) / laptopRatings.length
          : 0;

        // Add the rating to the laptop data
        return {
          ...laptop.toObject(),
          averageRating, // Add average rating to the laptop object
        };
      })
    );

    res.json(laptopsWithRatings); // Return the laptops with ratings included
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server Error' });
  }
});
router.get('/customer/userLaptop', fetchuser, async (req, res) => {
  try {
    const userId = req.user.id; // The `fetchuser` middleware should set `req.user` with the authenticated user's data
    console.log('User ID:', userId); // To verify the user ID is correct
    
    // Fetch deals for the authenticated user
    const customer = await Laptop.find({ user: userId }); 
    // Exclude password from the response
    if (!customer) {
      return res.status(404).json({ error: 'Profile not found' });
    }
    res.json(customer);
  } catch (error) {
    res.status(500).json({ error: 'Server Error' });
  }
});


router.delete('/customer/delLaptop/:id', async (req, res) => {
  try {
    const deal = await Laptop.findByIdAndDelete(req.params.id);
    if (!deal) {
      return res.status(404).json({ error: 'Laptop not found' });
    }
    res.json({ message: 'Laptop deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

router.put("/customer/uplaptop/:id", fetchuser, async (req, res) => {
    
    
  const { ...updateData } = req.body;
  const { id } = req.params;
    console.log(id)
  try {
    
    
    const  user = await Laptop.findByIdAndUpdate(id, updateData, { new: true });
    console.log(user);

    if (!user) return res.status(404).json({ error: "Laptop not found" });
    res.json({ message: "laptop updated successfully", user });
  } catch (error) {
    res.status(500).json({ error: "Server error" });
  }
});


router.post("/buyLaptop", fetchuser, async (req, res) => {
  const { sellerId, laptopId } = req.body;

    const buyerId =  req.user.id;
    
    if (!buyerId || !sellerId || !laptopId) {
      return res.status(400).json({ message: "Missing required fields" });
  }

  try {
      // Optional: Prevent duplicate purchases
      const existing = await Purchase.findOne({ buyerId, laptopId });
      if (existing) {
          return res.status(400).json({ message: "You have already bought this laptop" });
      }

      // Optional: Check laptop exists
      const laptop = await Laptop.findById(laptopId);
      if (!laptop) {
          return res.status(404).json({ message: "Laptop not found" });
      }

      // Save the purchase
      const newPurchase = new Purchase({ buyerId, sellerId, laptopId });
      await newPurchase.save();

      return res.status(201).json({ message: "Purchase successful", purchase: newPurchase });
  } catch (error) {
      console.error("Error processing purchase:", error.message);
      return res.status(500).json({ message: "Server error" });
  }
});


router.post("/feedback", async (req, res) => {
  try {
    const { rating, comments, name, email, date } = req.body;
    const newFeedback = new Feedback({
      rating,
      comments,
      name,
      email,
      date,
    });
    await newFeedback.save();
    res.status(200).json({ message: "Feedback submitted successfully" });
  } catch (error) {
    res.status(500).json({ message: error });
  }
});


router.get("/feedbacks", async (req, res) => {
  try {
    const feedbacks = await Feedback.find().sort({ createdAt: -1 }); // Most recent first
    res.status(200).json(feedbacks);
  } catch (error) {
    res.status(500).json({ message: "Error fetching feedbacks" });
  }
});
router.delete('/feedback/:id', async (req, res) => {
  try {
    const { id } = req.params;



    // Delete the feedback by ID
    const deletedFeedback = await Feedback.findByIdAndDelete(id);

    // Check if feedback exists and was deleted
    if (!deletedFeedback) {
      return res.status(404).json({ message: 'Feedback not found.' });
    }

    // Respond with success message
    res.status(200).json({ message: 'Feedback deleted successfully.' });
  } catch (error) {
    console.error('Error deleting feedback:', error);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

router.post('/complaint', upload.single('evidence'), async (req, res) => {
  try {
      const { complaintType, description, orderId, name, email } = req.body;
      
      const complaint = new Complaint({
          complaintType,
          description,
          orderId,
          name,
          email,
          evidencePath: req.file ? req.file.path : null,
          status: 'pending',
          submittedAt: new Date()
      });

      await complaint.save();
      
      // Here you might want to send an email notification to admin
      // sendComplaintNotificationToAdmin(complaint);

      res.status(201).json({ 
          message: 'Complaint submitted successfully',
          complaintId: complaint._id 
      });
  } catch (error) {
      console.error('Error submitting complaint:', error);
      res.status(500).json({ message: 'Error submitting complaint' });
  }
});
router.post("/rateSeller", fetchuser, async (req, res) => {
  const buyerId = req.user.id;
  const { sellerId, rating } = req.body;

  try {
      const newRating = new Rating({ buyerId, sellerId, rating });
      await newRating.save();
      res.status(200).json({ message: "Rating submitted!" });
  } catch (err) {
      res.status(500).json({ message: "Rating failed." });
  }
});

/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
/////////////////////////////////////// DAILY LOG ROUTES /////////////////////////////////////////////////////
/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// GET today's log or create new one
router.get('/daily-log', fetchuser, async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    let log = await DailyLog.findOne({
      user: req.user.id,
      date: { $gte: today, $lt: tomorrow }
    });

    if (!log) {
      // Create new log for today
      log = new DailyLog({
        user: req.user.id,
        date: today
      });
      await log.save();
    }

    res.json(log);
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server Error');
  }
});

// GET logs by date range
router.get('/daily-logs', fetchuser, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const query = { user: req.user.id };

    if (startDate && endDate) {
      query.date = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    const logs = await DailyLog.find(query).sort({ date: -1 });
    res.json(logs);
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server Error');
  }
});

// ADD workout
router.post('/add-workout', fetchuser, async (req, res) => {
  try {
    const { type, duration, intensity, caloriesBurned, notes } = req.body;
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    let log = await DailyLog.findOne({
      user: req.user.id,
      date: { $gte: today, $lt: tomorrow }
    });

    if (!log) {
      log = new DailyLog({
        user: req.user.id,
        date: today
      });
    }

    log.workouts.push({
      type,
      duration: parseInt(duration),
      intensity,
      caloriesBurned: parseInt(caloriesBurned) || 0,
      notes
    });

    await log.save();
    res.json(log);
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server Error');
  }
});

// ADD meal
router.post('/add-meal', fetchuser, async (req, res) => {
  try {
    const { mealType, foodItems, totalCalories, notes, time } = req.body;
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    let log = await DailyLog.findOne({
      user: req.user.id,
      date: { $gte: today, $lt: tomorrow }
    });

    if (!log) {
      log = new DailyLog({
        user: req.user.id,
        date: today
      });
    }

    log.meals.push({
      mealType,
      foodItems: Array.isArray(foodItems) ? foodItems : JSON.parse(foodItems),
      totalCalories: parseInt(totalCalories) || 0,
      notes,
      time: time || new Date().toLocaleTimeString()
    });

    await log.save();
    res.json(log);
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server Error');
  }
});

// ADD water intake
router.post('/add-water', fetchuser, async (req, res) => {
  try {
    const { amount } = req.body;
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    let log = await DailyLog.findOne({
      user: req.user.id,
      date: { $gte: today, $lt: tomorrow }
    });

    if (!log) {
      log = new DailyLog({
        user: req.user.id,
        date: today
      });
    }

    // Convert ml to liters
    const amountInLiters = parseFloat(amount) / 1000;
    
    log.waterIntake.entries.push({
      amount: parseInt(amount),
      time: new Date().toLocaleTimeString()
    });
    
    log.waterIntake.consumed = parseFloat((log.waterIntake.consumed + amountInLiters).toFixed(2));

    await log.save();
    res.json(log);
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server Error');
  }
});

// DELETE workout
router.delete('/workout/:id', fetchuser, async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const log = await DailyLog.findOne({
      user: req.user.id,
      date: { $gte: today, $lt: tomorrow }
    });

    if (!log) {
      return res.status(404).json({ msg: 'Log not found' });
    }

    log.workouts = log.workouts.filter(workout => workout._id.toString() !== req.params.id);
    await log.save();
    res.json(log);
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server Error');
  }
});

// DELETE meal
router.delete('/meal/:id', fetchuser, async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const log = await DailyLog.findOne({
      user: req.user.id,
      date: { $gte: today, $lt: tomorrow }
    });

    if (!log) {
      return res.status(404).json({ msg: 'Log not found' });
    }

    log.meals = log.meals.filter(meal => meal._id.toString() !== req.params.id);
    await log.save();
    res.json(log);
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server Error');
  }
});

// UPDATE water goal
router.put('/update-water-goal', fetchuser, async (req, res) => {
  try {
    const { goal } = req.body;
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    let log = await DailyLog.findOne({
      user: req.user.id,
      date: { $gte: today, $lt: tomorrow }
    });

    if (!log) {
      log = new DailyLog({
        user: req.user.id,
        date: today
      });
    }

    log.waterIntake.goal = parseFloat(goal);
    await log.save();
    res.json(log);
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server Error');
  }
});

// UPDATE mood and notes
router.put('/update-daily-summary', fetchuser, async (req, res) => {
  try {
    const { mood, notes } = req.body;
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    let log = await DailyLog.findOne({
      user: req.user.id,
      date: { $gte: today, $lt: tomorrow }
    });

    if (!log) {
      log = new DailyLog({
        user: req.user.id,
        date: today
      });
    }

    if (mood) log.mood = mood;
    if (notes !== undefined) log.notes = notes;

    await log.save();
    res.json(log);
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server Error');
  }
});








///////////////////////////////////////////////////////////////////////////////////////////////////////
///////////////////////////////////// FITNESS ROUTES /////////////////////////////////////////////////////
///////////////////////////////////////////////////////////////////////////////////////////////////////

const FitnessRoutine = require('../models/FitnessRoutine');

// Middleware to check if user is trainer
const isTrainer = async (req, res, next) => {
  try {
    const user = await Customer.findById(req.user.id);
    if (!user || user.userType !== 'trainer') {
      return res.status(403).json({ error: 'Access denied. Trainers only.' });
    }
    next();
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
};

// GET all routines (for trainers - their own, for users - public)
router.get('/fitness-routines', fetchuser, async (req, res) => {
  try {
    const { category, difficulty, duration, search } = req.query;
    const query = {};

    // Get user info
    const user = await Customer.findById(req.user.id);

    // For trainers - show all their routines + public ones
    if (user && user.userType === 'trainer') {
      query.$or = [
        { trainer: req.user.id },
        { isPublic: true }
      ];
    } else {
      // For regular users - only show public routines
      query.isPublic = true;
    }

    // Apply filters
    if (category) query.category = category;
    if (difficulty) query.difficulty = difficulty;
    if (duration) query.duration = parseInt(duration);

    // Apply search
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    const routines = await FitnessRoutine.find(query)
      .populate('trainer', 'firstname lastname email')
      .sort({ createdAt: -1 });

    res.json(routines);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server Error' });
  }
});
// GET all public routines (NO AUTHENTICATION REQUIRED)
router.get('/public-routines', async (req, res) => {
  try {
    const { category, difficulty, duration, search, limit = 20, page = 1 } = req.query;
    const query = { isPublic: true }; // Only show public routines

    // Apply filters
    if (category) {
      query.category = category;
    }

    if (difficulty) {
      query.difficulty = difficulty;
    }

    if (duration) {
      query.duration = parseInt(duration);
    }

    // Search in title and description
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { tags: { $regex: search, $options: 'i' } }
      ];
    }

    // Pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    // Get total count for pagination
    const total = await FitnessRoutine.countDocuments(query);

    const routines = await FitnessRoutine.find(query)
      .populate('trainer', 'firstname lastname email trainerProfile')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    res.json({
      success: true,
      routines,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Error fetching public routines:', error);
    res.status(500).json({ error: 'Server Error' });
  }
});

// GET featured public routines (for homepage)
router.get('/featured-routines', async (req, res) => {
  try {
    const routines = await FitnessRoutine.find({ 
      isPublic: true,
      isFeatured: true 
    })
      .populate('trainer', 'firstname lastname email')
      .sort({ averageRating: -1, completions: -1 })
      .limit(6);

    res.json(routines);
  } catch (error) {
    console.error('Error fetching featured routines:', error);
    res.status(500).json({ error: 'Server Error' });
  }
});

// GET popular public routines (by completions/rating)
router.get('/popular-routines', async (req, res) => {
  try {
    const routines = await FitnessRoutine.find({ isPublic: true })
      .populate('trainer', 'firstname lastname email')
      .sort({ completions: -1, averageRating: -1 })
      .limit(10);

    res.json(routines);
  } catch (error) {
    console.error('Error fetching popular routines:', error);
    res.status(500).json({ error: 'Server Error' });
  }
});

// GET single public routine (no auth required)
router.get('/public-routine/:id', async (req, res) => {
  try {
    const routine = await FitnessRoutine.findOne({
      _id: req.params.id,
      isPublic: true
    }).populate('trainer', 'firstname lastname email trainerProfile');

    if (!routine) {
      return res.status(404).json({ error: 'Routine not found' });
    }

    // Increment view count
    routine.views = (routine.views || 0) + 1;
    await routine.save();

    res.json(routine);
  } catch (error) {
    console.error('Error fetching public routine:', error);
    res.status(500).json({ error: 'Server Error' });
  }
});
// GET single routine
router.get('/fitness-routine/:id', fetchuser, async (req, res) => {
  try {
    const routine = await FitnessRoutine.findById(req.params.id)
      .populate('trainer', 'firstname lastname email');

    if (!routine) {
      return res.status(404).json({ error: 'Routine not found' });
    }

    // Check access
    const user = await Customer.findById(req.user.id);
    if (!routine.isPublic && 
        routine.trainer._id.toString() !== req.user.id && 
        (!user || user.userType !== 'trainer')) {
      return res.status(403).json({ error: 'Access denied' });
    }

    res.json(routine);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server Error' });
  }
});

// CREATE routine (Trainer only)
router.post('/create-routine', fetchuser, isTrainer, async (req, res) => {
  try {
    const {
      title,
      description,
      category,
      difficulty,
      duration,
      frequency,
      workoutDays,
      targetAudience,
      equipmentRequired,
      goals,
      tags,
      isPublic
    } = req.body;

    // Validate required fields
    if (!title || !description || !category || !duration || !frequency) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Validate workout days
    if (!workoutDays || !Array.isArray(workoutDays) || workoutDays.length === 0) {
      return res.status(400).json({ error: 'At least one workout day is required' });
    }

    // Create new routine
    const routine = new FitnessRoutine({
      trainer: req.user.id,
      title,
      description,
      category,
      difficulty: difficulty || 'All Levels',
      duration: parseInt(duration),
      frequency: parseInt(frequency),
      workoutDays,
      targetAudience: targetAudience || [],
      equipmentRequired: equipmentRequired || [],
      goals: goals || [],
      tags: tags || [],
      isPublic: isPublic || false
    });

    await routine.save();
    
    // Populate trainer info before sending response
    await routine.populate('trainer', 'firstname lastname email');
    
    res.status(201).json(routine);
  } catch (error) {
    console.error('Error creating routine:', error);
    res.status(500).json({ error: error.message || 'Server Error' });
  }
});

// UPDATE routine (Trainer only)
router.put('/update-routine/:id', fetchuser, isTrainer, async (req, res) => {
  try {
    const routine = await FitnessRoutine.findById(req.params.id);

    if (!routine) {
      return res.status(404).json({ error: 'Routine not found' });
    }

    // Check ownership
    if (routine.trainer.toString() !== req.user.id) {
      return res.status(403).json({ error: 'You can only update your own routines' });
    }

    // Update fields
    const updates = req.body;
    const allowedUpdates = [
      'title', 'description', 'category', 'difficulty', 'duration', 
      'frequency', 'workoutDays', 'targetAudience', 'equipmentRequired',
      'goals', 'tags', 'isPublic'
    ];

    allowedUpdates.forEach(field => {
      if (updates[field] !== undefined) {
        routine[field] = updates[field];
      }
    });

    routine.updatedAt = Date.now();
    await routine.save();
    
    await routine.populate('trainer', 'firstname lastname email');
    
    res.json(routine);
  } catch (error) {
    console.error('Error updating routine:', error);
    res.status(500).json({ error: error.message || 'Server Error' });
  }
});

// DELETE routine (Trainer only)
router.delete('/delete-routine/:id', fetchuser, isTrainer, async (req, res) => {
  try {
    const routine = await FitnessRoutine.findById(req.params.id);

    if (!routine) {
      return res.status(404).json({ error: 'Routine not found' });
    }

    // Check ownership
    if (routine.trainer.toString() !== req.user.id) {
      return res.status(403).json({ error: 'You can only delete your own routines' });
    }

    await routine.deleteOne();
    
    res.json({ success: true, message: 'Routine deleted successfully' });
  } catch (error) {
    console.error('Error deleting routine:', error);
    res.status(500).json({ error: error.message || 'Server Error' });
  }
});

// GET trainer's own routines
router.get('/my-routines', fetchuser, isTrainer, async (req, res) => {
  try {
    const routines = await FitnessRoutine.find({ trainer: req.user.id })
      .populate('trainer', 'firstname lastname email')
      .sort({ createdAt: -1 });

    res.json(routines);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server Error' });
  }
});

// TOGGLE like
router.post('/toggle-like/:id', fetchuser, async (req, res) => {
  try {
    const routine = await FitnessRoutine.findById(req.params.id);

    if (!routine) {
      return res.status(404).json({ error: 'Routine not found' });
    }

    const userId = req.user.id;
    const likeIndex = routine.likes.indexOf(userId);

    if (likeIndex === -1) {
      routine.likes.push(userId);
    } else {
      routine.likes.splice(likeIndex, 1);
    }

    await routine.save();
    res.json({ 
      liked: likeIndex === -1, 
      likesCount: routine.likes.length 
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server Error' });
  }
});

// TOGGLE save
router.post('/toggle-save/:id', fetchuser, async (req, res) => {
  try {
    const routine = await FitnessRoutine.findById(req.params.id);

    if (!routine) {
      return res.status(404).json({ error: 'Routine not found' });
    }

    const userId = req.user.id;
    const saveIndex = routine.saves.indexOf(userId);

    if (saveIndex === -1) {
      routine.saves.push(userId);
    } else {
      routine.saves.splice(saveIndex, 1);
    }

    await routine.save();
    res.json({ 
      saved: saveIndex === -1, 
      savesCount: routine.saves.length 
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server Error' });
  }
});


const Feedback = require('../models/Feedback');
const ProgressStats = require('../models/ProgressStats');

// ==================== FEEDBACK ROUTES ====================

// Submit feedback for a routine
router.post('/submit-feedback', fetchuser, async (req, res) => {
  try {
    const {
      routineId,
      rating,
      comment,
      weeksCompleted,
      daysCompleted,
      difficultyLevel,
      enjoyedWorkouts,
      struggledWith,
      weightChange,
      energyLevel,
      sleepQuality,
      mood
    } = req.body;

    // Get routine to find trainer
    const routine = await FitnessRoutine.findById(routineId);
    if (!routine) {
      return res.status(404).json({ error: 'Routine not found' });
    }

    const feedback = new Feedback({
      user: req.user.id,
      trainer: routine.trainer,
      routine: routineId,
      rating,
      comment,
      weeksCompleted,
      daysCompleted,
      difficultyLevel,
      enjoyedWorkouts,
      struggledWith,
      weightChange,
      energyLevel,
      sleepQuality,
      mood
    });

    await feedback.save();

    // Update routine's average rating
    const allFeedback = await Feedback.find({ routine: routineId });
    const avgRating = allFeedback.reduce((sum, f) => sum + f.rating, 0) / allFeedback.length;
    routine.averageRating = avgRating;
    await routine.save();

    res.json({ success: true, feedback });
  } catch (error) {
    console.error('Error submitting feedback:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get user's feedback history
router.get('/my-feedback', fetchuser, async (req, res) => {
  try {
    const feedback = await Feedback.find({ user: req.user.id })
      .populate('routine', 'title category difficulty')
      .populate('trainer', 'firstname lastname')
      .sort({ createdAt: -1 });

    res.json(feedback);
  } catch (error) {
    console.error('Error fetching feedback:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get suggestions from trainers (responses to feedback)
router.get('/my-suggestions', fetchuser, async (req, res) => {
  try {
    const feedback = await Feedback.find({
      user: req.user.id,
      'trainerResponse.text': { $exists: true, $ne: null }
    })
      .populate('routine', 'title')
      .populate('trainer', 'firstname lastname')
      .sort({ 'trainerResponse.createdAt': -1 });

    const suggestions = feedback.map(f => ({
      id: f._id,
      routineName: f.routine?.title,
      trainerName: `${f.trainer?.firstname} ${f.trainer?.lastname}`,
      userComment: f.comment,
      trainerResponse: f.trainerResponse.text,
      trainerSuggestions: f.trainerResponse.suggestions || [],
      date: f.trainerResponse.createdAt,
      isRead: f.isRead
    }));

    res.json(suggestions);
  } catch (error) {
    console.error('Error fetching suggestions:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Mark suggestion as read
router.put('/suggestion/:feedbackId/read', fetchuser, async (req, res) => {
  try {
    const feedback = await Feedback.findOne({
      _id: req.params.feedbackId,
      user: req.user.id
    });

    if (!feedback) {
      return res.status(404).json({ error: 'Suggestion not found' });
    }

    feedback.isRead = true;
    await feedback.save();

    res.json({ success: true });
  } catch (error) {
    console.error('Error marking suggestion as read:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ==================== PROGRESS STATISTICS ROUTES ====================

// Get or create user progress stats
router.get('/progress-stats', fetchuser, async (req, res) => {
  try {
    let stats = await ProgressStats.findOne({ user: req.user.id });

    if (!stats) {
      // Create new stats if doesn't exist
      stats = new ProgressStats({ user: req.user.id });
      await stats.save();
    }

    // Update stats with latest data from daily logs
    await updateProgressStats(req.user.id, stats);

    res.json(stats);
  } catch (error) {
    console.error('Error fetching progress stats:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Helper function to update progress stats
const updateProgressStats = async (userId, stats) => {
  try {
    // Get all daily logs for this user
    const logs = await DailyLog.find({ user: userId }).sort({ date: -1 });

    if (logs.length === 0) return;

    // Calculate totals
    let totalWorkouts = 0;
    let totalMinutes = 0;
    let totalCaloriesBurned = 0;
    let workoutDays = new Set();

    logs.forEach(log => {
      if (log.workouts && log.workouts.length > 0) {
        totalWorkouts += log.workouts.length;
        log.workouts.forEach(w => {
          totalMinutes += w.duration || 0;
          totalCaloriesBurned += w.caloriesBurned || 0;
        });
        workoutDays.add(log.date.toDateString());
      }
    });

    // Calculate streak
    let currentStreak = 0;
    let longestStreak = stats.longestStreak || 0;
    
    // Sort logs by date
    const sortedLogs = logs.sort((a, b) => b.date - a.date);
    const today = new Date().toDateString();
    
    for (let i = 0; i < sortedLogs.length; i++) {
      const logDate = new Date(sortedLogs[i].date).toDateString();
      const expectedDate = new Date();
      expectedDate.setDate(expectedDate.getDate() - i);
      
      if (logDate === expectedDate.toDateString()) {
        if (sortedLogs[i].workouts?.length > 0) {
          currentStreak++;
        }
      } else {
        break;
      }
    }

    if (currentStreak > longestStreak) {
      longestStreak = currentStreak;
    }

    // Calculate average calories and water
    const totalCalories = logs.reduce((sum, log) => sum + (log.totalCalories?.consumed || 0), 0);
    const avgCalories = logs.length > 0 ? totalCalories / logs.length : 0;

    const totalWater = logs.reduce((sum, log) => sum + (log.waterIntake?.consumed || 0), 0);
    const avgWater = logs.length > 0 ? totalWater / logs.length : 0;

    // Update stats
    stats.totalWorkouts = totalWorkouts;
    stats.totalMinutes = totalMinutes;
    stats.totalCaloriesBurned = totalCaloriesBurned;
    stats.totalWorkoutDays = workoutDays.size;
    stats.currentStreak = currentStreak;
    stats.longestStreak = longestStreak;
    stats.averageDailyCalories = Math.round(avgCalories);
    stats.totalMealsLogged = logs.reduce((sum, log) => sum + (log.meals?.length || 0), 0);
    stats.averageWaterIntake = parseFloat(avgWater.toFixed(1));
    stats.lastUpdated = new Date();

    await stats.save();
  } catch (error) {
    console.error('Error updating progress stats:', error);
  }
};

// Get weekly progress chart data
router.get('/weekly-progress', fetchuser, async (req, res) => {
  try {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 7);

    const logs = await DailyLog.find({
      user: req.user.id,
      date: { $gte: startDate, $lte: endDate }
    }).sort({ date: 1 });

    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const workoutData = [];
    const calorieData = [];
    const waterData = [];

    for (let i = 0; i < 7; i++) {
      const date = new Date();
      date.setDate(date.getDate() - (6 - i));
      const dayLog = logs.find(log => 
        new Date(log.date).toDateString() === date.toDateString()
      );

      workoutData.push({
        day: days[date.getDay()],
        value: dayLog?.workouts?.length || 0
      });

      calorieData.push({
        day: days[date.getDay()],
        value: dayLog?.totalCalories?.burned || 0
      });

      waterData.push({
        day: days[date.getDay()],
        value: dayLog?.waterIntake?.consumed || 0
      });
    }

    res.json({
      workouts: workoutData,
      calories: calorieData,
      water: waterData
    });
  } catch (error) {
    console.error('Error fetching weekly progress:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get monthly progress summary
router.get('/monthly-progress', fetchuser, async (req, res) => {
  try {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - 1);

    const logs = await DailyLog.find({
      user: req.user.id,
      date: { $gte: startDate, $lte: endDate }
    });

    const totalWorkouts = logs.reduce((sum, log) => sum + (log.workouts?.length || 0), 0);
    const totalMinutes = logs.reduce((sum, log) => {
      return sum + (log.workouts?.reduce((s, w) => s + (w.duration || 0), 0) || 0);
    }, 0);
    const totalCaloriesBurned = logs.reduce((sum, log) => {
      return sum + (log.workouts?.reduce((s, w) => s + (w.caloriesBurned || 0), 0) || 0);
    }, 0);
    const totalMeals = logs.reduce((sum, log) => sum + (log.meals?.length || 0), 0);
    const avgWater = logs.reduce((sum, log) => sum + (log.waterIntake?.consumed || 0), 0) / logs.length || 0;

    res.json({
      totalWorkouts,
      totalMinutes,
      totalCaloriesBurned,
      totalMeals,
      averageWaterIntake: avgWater.toFixed(1),
      activeDays: logs.length
    });
  } catch (error) {
    console.error('Error fetching monthly progress:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get user achievements
router.get('/achievements', fetchuser, async (req, res) => {
  try {
    const stats = await ProgressStats.findOne({ user: req.user.id });
    
    if (!stats) {
      return res.json([]);
    }

    // Define achievements based on stats
    const achievements = [];

    // Workout milestones
    if (stats.totalWorkouts >= 10) {
      achievements.push({
        name: 'Getting Started',
        description: 'Completed 10 workouts',
        earned: true,
        icon: '🏃'
      });
    }
    if (stats.totalWorkouts >= 50) {
      achievements.push({
        name: 'Workout Warrior',
        description: 'Completed 50 workouts',
        earned: true,
        icon: '💪'
      });
    }
    if (stats.totalWorkouts >= 100) {
      achievements.push({
        name: 'Fitness Legend',
        description: 'Completed 100 workouts',
        earned: true,
        icon: '🏆'
      });
    }

    // Streak achievements
    if (stats.currentStreak >= 7) {
      achievements.push({
        name: 'Consistency King',
        description: '7 day workout streak',
        earned: true,
        icon: '🔥'
      });
    }
    if (stats.currentStreak >= 30) {
      achievements.push({
        name: 'Unstoppable',
        description: '30 day workout streak',
        earned: true,
        icon: '⚡'
      });
    }

    // Water achievements
    if (stats.averageWaterIntake >= 2) {
      achievements.push({
        name: 'Hydration Hero',
        description: 'Average 2L water daily',
        earned: true,
        icon: '💧'
      });
    }

    res.json(achievements);
  } catch (error) {
    console.error('Error fetching achievements:', error);
    res.status(500).json({ error: 'Server error' });
  }
});







// ==================== FEEDBACK ROUTES FOR TRAINERS ====================

// GET all feedback for trainer
router.get('/trainer/feedback', fetchuser, async (req, res) => {
  try {
    console.log('Fetching feedback for user:', req.user.id, 'Type:', req.user.userType);
    

    // Import Feedback model
    const Feedback = require('../models/Feedback');
    const FitnessRoutine = require('../models/FitnessRoutine');

    // First get all routines created by this trainer
    const routines = await FitnessRoutine.find({ trainer: req.user.id }).select('_id');
    const routineIds = routines.map(r => r._id);

    if (routineIds.length === 0) {
      return res.json([]); // No routines, no feedback
    }

    // Get feedback for these routines
    const feedback = await Feedback.find({ routine: { $in: routineIds } })
      .populate('user', 'firstname lastname email')
      .populate('routine', 'title category difficulty')
      .sort({ createdAt: -1 });

    console.log(`Found ${feedback.length} feedback items`);
    res.json(feedback);
  } catch (error) {
    console.error('Error fetching feedback:', error);
    res.status(500).json({ error: 'Server Error' });
  }
});

// GET feedback for specific routine
router.get('/trainer/feedback/routine/:routineId', fetchuser, async (req, res) => {
  try {
    console.log('Fetching routine feedback for routine:', req.params.routineId);
    console.log('User:', req.user.id, 'Type:', req.user.userType);
    
    // Check if user is trainer
    

    const FitnessRoutine = require('../models/FitnessRoutine');
    const Feedback = require('../models/Feedback');

    // First check if the routine belongs to this trainer
    const routine = await FitnessRoutine.findOne({
      _id: req.params.routineId,
      trainer: req.user.id
    });

    if (!routine) {
      console.log('Routine not found or access denied');
      return res.status(404).json({ error: 'Routine not found or access denied' });
    }

    // Get feedback for this routine
    const feedback = await Feedback.find({ routine: req.params.routineId })
      .populate('user', 'firstname lastname email')
      .sort({ createdAt: -1 });

    console.log(`Found ${feedback.length} feedback items for routine`);
    res.json(feedback);
  } catch (error) {
    console.error('Error fetching routine feedback:', error);
    res.status(500).json({ error: 'Server Error' });
  }
});

// POST respond to feedback
// In your backend route for responding to feedback
router.post('/trainer/feedback/:feedbackId/respond', fetchuser, async (req, res) => {
  try {
    const { text, suggestions } = req.body;
    
    console.log('Received suggestions:', suggestions); // Debug log

    // Format suggestions properly - extract just the text strings
    const formattedSuggestions = suggestions ? suggestions.map(s => {
      // If s is an object with text property, extract just the text
      if (typeof s === 'object' && s.text) {
        return s.text;
      }
      // If s is already a string, use it directly
      return s;
    }) : [];

    console.log('Formatted suggestions:', formattedSuggestions); // Debug log

    // Update the feedback
    const feedback = await Feedback.findById(req.params.feedbackId);
    
    feedback.trainerResponse = {
      text: text,
      suggestions: formattedSuggestions, // Now it's an array of strings
      createdAt: new Date()
    };
    
    await feedback.save();
    
    res.json({ success: true, feedback });
  } catch (error) {
    console.error('Error responding to feedback:', error);
    res.status(500).json({ error: error.message });
  }
});
// PUT mark feedback as read
router.put('/trainer/feedback/:feedbackId/read', fetchuser, async (req, res) => {
  try {
    // Check if user is trainer
    if (!req.user.userType || req.user.userType.toLowerCase() !== 'trainer') {
      return res.status(403).json({ error: 'Access denied. Trainers only.' });
    }

    const Feedback = require('../models/Feedback');
    const FitnessRoutine = require('../models/FitnessRoutine');

    const feedback = await Feedback.findById(req.params.feedbackId);

    if (!feedback) {
      return res.status(404).json({ error: 'Feedback not found' });
    }

    // Verify ownership through routine
    const routine = await FitnessRoutine.findOne({
      _id: feedback.routine,
      trainer: req.user.id
    });

    if (!routine) {
      return res.status(403).json({ error: 'Access denied' });
    }

    feedback.isRead = true;
    await feedback.save();

    res.json({ success: true });
  } catch (error) {
    console.error('Error marking feedback as read:', error);
    res.status(500).json({ error: 'Server Error' });
  }
});










module.exports = router;
