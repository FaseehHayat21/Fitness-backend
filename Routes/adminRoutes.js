const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const Customer = require('../models/Customer');
const FitnessRoutine = require('../models/FitnessRoutine');
const Feedback = require('../models/Feedback');
const DailyLog = require('../models/DailyLog');
const fetchuser = require('../middleware/fetchuser');
const JWT_SECRET = "track"; // Use same secret as other routes

// Middleware to check if user is admin
const isAdmin = async (req, res, next) => {
  try {
    const admin = await Admin.findById(req.user.id);
    if (!admin) {
      return res.status(403).json({ error: 'Access denied. Admins only.' });
    }
    if (!admin.isActive) {
      return res.status(403).json({ error: 'Account is deactivated' });
    }
    req.admin = admin;
    next();
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
};

// ==================== ADMIN AUTH ====================

// Admin Registration (First admin - should be created manually or via script)
router.post(
  '/admin/register',
  [
    body('firstname').notEmpty().withMessage('First name is required'),
    body('lastname').notEmpty().withMessage('Last name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('adminCode').equals('ADMIN_SECRET_2026').withMessage('Invalid admin code')
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      let admin = await Admin.findOne({ email: req.body.email });
      if (admin) {
        return res.status(400).json({ error: 'Admin already exists with this email' });
      }

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(req.body.password, salt);

      admin = new Admin({
        firstname: req.body.firstname,
        lastname: req.body.lastname,
        email: req.body.email,
        password: hashedPassword,
        phoneNumber: req.body.phoneNumber,
        role: req.body.role || 'admin'
      });

      await admin.save();

      const payload = {
        user: {
          id: admin.id,
          type: 'admin'
        }
      };

      const authToken = jwt.sign(payload, JWT_SECRET);
      res.json({ 
        success: true, 
        authToken,
        admin: {
          id: admin.id,
          firstname: admin.firstname,
          lastname: admin.lastname,
          email: admin.email,
          role: admin.role
        }
      });

    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

// Admin Login
router.post(
  '/admin/login',
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').exists().withMessage('Password is required')
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { email, password } = req.body;

      const admin = await Admin.findOne({ email });
      if (!admin) {
        return res.status(400).json({ error: 'Invalid credentials' });
      }

      if (!admin.isActive) {
        return res.status(403).json({ error: 'Account is deactivated' });
      }

      const isMatch = await bcrypt.compare(password, admin.password);
      if (!isMatch) {
        return res.status(400).json({ error: 'Invalid credentials' });
      }

      admin.lastLogin = new Date();
      await admin.save();

      const payload = {
        user: {
          id: admin.id,
          type: 'admin'
        }
      };

      const authToken = jwt.sign(payload, JWT_SECRET);

      res.json({
        success: true,
        authToken,
        userType: 'admin',
        userid: admin.id,
        admin: {
          id: admin.id,
          firstname: admin.firstname,
          lastname: admin.lastname,
          email: admin.email,
          role: admin.role
        }
      });

    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

// ==================== DASHBOARD STATS ====================

router.get('/admin/dashboard/stats', fetchuser, isAdmin, async (req, res) => {
  try {
    const [
      totalCustomers,
      totalTrainers,
      totalRoutines,
      totalFeedback,
      totalDailyLogs,
      recentUsers,
      recentRoutines,
      recentFeedback
    ] = await Promise.all([
      Customer.countDocuments({ userType: 'customer' }),
      Customer.countDocuments({ userType: 'trainer' }),
      FitnessRoutine.countDocuments(),
      Feedback.countDocuments(),
      DailyLog.countDocuments(),
      Customer.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .select('firstname lastname email userType createdAt'),
      FitnessRoutine.find()
        .populate('trainer', 'firstname lastname')
        .sort({ createdAt: -1 })
        .limit(5)
        .select('title category createdAt'),
      Feedback.find()
        .populate('user', 'firstname lastname')
        .populate('routine', 'title')
        .sort({ createdAt: -1 })
        .limit(5)
    ]);

    // Get counts by month for charts
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const userGrowth = await Customer.aggregate([
      { $match: { createdAt: { $gte: sixMonthsAgo } } },
      {
        $group: {
          _id: { 
            month: { $month: '$createdAt' },
            year: { $year: '$createdAt' }
          },
          customers: {
            $sum: { $cond: [{ $eq: ['$userType', 'customer'] }, 1, 0] }
          },
          trainers: {
            $sum: { $cond: [{ $eq: ['$userType', 'trainer'] }, 1, 0] }
          }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    const routineGrowth = await FitnessRoutine.aggregate([
      { $match: { createdAt: { $gte: sixMonthsAgo } } },
      {
        $group: {
          _id: { 
            month: { $month: '$createdAt' },
            year: { $year: '$createdAt' }
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    res.json({
      success: true,
      stats: {
        totalCustomers,
        totalTrainers,
        totalRoutines,
        totalFeedback,
        totalDailyLogs
      },
      recent: {
        users: recentUsers,
        routines: recentRoutines,
        feedback: recentFeedback
      },
      charts: {
        userGrowth,
        routineGrowth
      }
    });

  } catch (error) {
    console.error('Error fetching admin stats:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ==================== USER MANAGEMENT ====================

// Get all customers with pagination
router.get('/admin/customers', fetchuser, isAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, search = '', sortBy = 'createdAt', order = 'desc' } = req.query;
    
    const query = { userType: 'customer' };
    
    if (search) {
      query.$or = [
        { firstname: { $regex: search, $options: 'i' } },
        { lastname: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phoneNumber: { $regex: search, $options: 'i' } }
      ];
    }

    const total = await Customer.countDocuments(query);
    const customers = await Customer.find(query)
      .select('-password')
      .sort({ [sortBy]: order === 'desc' ? -1 : 1 })
      .skip((parseInt(page) - 1) * parseInt(limit))
      .limit(parseInt(limit));

    res.json({
      success: true,
      customers,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit))
      }
    });

  } catch (error) {
    console.error('Error fetching customers:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get all trainers with pagination
router.get('/admin/trainers', fetchuser, isAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, search = '', sortBy = 'createdAt', order = 'desc' } = req.query;
    
    const query = { userType: 'trainer' };
    
    if (search) {
      query.$or = [
        { firstname: { $regex: search, $options: 'i' } },
        { lastname: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { 'trainerProfile.specialization': { $regex: search, $options: 'i' } }
      ];
    }

    const total = await Customer.countDocuments(query);
    const trainers = await Customer.find(query)
      .select('-password')
      .sort({ [sortBy]: order === 'desc' ? -1 : 1 })
      .skip((parseInt(page) - 1) * parseInt(limit))
      .limit(parseInt(limit));

    res.json({
      success: true,
      trainers,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit))
      }
    });

  } catch (error) {
    console.error('Error fetching trainers:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get single user details (customer or trainer)
router.get('/admin/user/:id', fetchuser, isAdmin, async (req, res) => {
  try {
    const user = await Customer.findById(req.params.id).select('-password');
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Get additional stats based on user type
    let stats = {};
    
    if (user.userType === 'trainer') {
      const routines = await FitnessRoutine.find({ trainer: user._id });
      const totalFeedback = await Feedback.countDocuments({ trainer: user._id });
      stats = {
        totalRoutines: routines.length,
        totalFeedback,
        totalCompletions: routines.reduce((sum, r) => sum + (r.completions || 0), 0),
        averageRating: routines.reduce((sum, r) => sum + (r.averageRating || 0), 0) / routines.length || 0
      };
    } else {
      const dailyLogs = await DailyLog.find({ user: user._id });
      stats = {
        totalWorkouts: dailyLogs.reduce((sum, log) => sum + (log.workouts?.length || 0), 0),
        totalMeals: dailyLogs.reduce((sum, log) => sum + (log.meals?.length || 0), 0),
        streak: dailyLogs.length > 0 ? dailyLogs[0].currentStreak || 0 : 0
      };
    }

    res.json({
      success: true,
      user,
      stats
    });

  } catch (error) {
    console.error('Error fetching user:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update user (customer or trainer)
router.put('/admin/user/:id', fetchuser, isAdmin, async (req, res) => {
  try {
    const updates = { ...req.body };
    delete updates.password; // Prevent password update through this route
    delete updates._id;

    const user = await Customer.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      success: true,
      message: 'User updated successfully',
      user
    });

  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete user (customer or trainer)
router.delete('/admin/user/:id', fetchuser, isAdmin, async (req, res) => {
  try {
    const user = await Customer.findById(req.params.id);
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Delete all related data based on user type
    if (user.userType === 'trainer') {
      // Delete all routines by this trainer and their feedback
      const routines = await FitnessRoutine.find({ trainer: user._id });
      const routineIds = routines.map(r => r._id);
      
      await Promise.all([
        FitnessRoutine.deleteMany({ trainer: user._id }),
        Feedback.deleteMany({ routine: { $in: routineIds } }),
        Feedback.deleteMany({ trainer: user._id })
      ]);
    } else {
      // Delete customer's daily logs and feedback
      await Promise.all([
        DailyLog.deleteMany({ user: user._id }),
        Feedback.deleteMany({ user: user._id })
      ]);
    }

    // Delete the user
    await user.deleteOne();

    res.json({ 
      success: true, 
      message: `${user.userType} deleted successfully` 
    });

  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Toggle user status (activate/deactivate)
router.put('/admin/user/:id/toggle-status', fetchuser, isAdmin, async (req, res) => {
  try {
    const user = await Customer.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Add isActive field if it doesn't exist
    if (user.isActive === undefined) {
      user.isActive = true;
    }
    
    user.isActive = !user.isActive;
    await user.save();

    res.json({ 
      success: true, 
      message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully`,
      isActive: user.isActive 
    });

  } catch (error) {
    console.error('Error toggling user status:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ==================== ROUTINE MANAGEMENT ====================

// Get all routines with details
router.get('/admin/routines', fetchuser, isAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, search = '', category = '', difficulty = '' } = req.query;
    
    const query = {};
    
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }
    
    if (category) {
      query.category = category;
    }

    if (difficulty) {
      query.difficulty = difficulty;
    }

    const total = await FitnessRoutine.countDocuments(query);
    const routines = await FitnessRoutine.find(query)
      .populate('trainer', 'firstname lastname email')
      .sort({ createdAt: -1 })
      .skip((parseInt(page) - 1) * parseInt(limit))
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
    console.error('Error fetching routines:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get single routine details
router.get('/admin/routine/:id', fetchuser, isAdmin, async (req, res) => {
  try {
    const routine = await FitnessRoutine.findById(req.params.id)
      .populate('trainer', 'firstname lastname email');

    if (!routine) {
      return res.status(404).json({ error: 'Routine not found' });
    }

    // Get feedback for this routine
    const feedback = await Feedback.find({ routine: routine._id })
      .populate('user', 'firstname lastname email')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      routine,
      feedback
    });

  } catch (error) {
    console.error('Error fetching routine:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update routine (admin can edit any routine)
router.put('/admin/routine/:id', fetchuser, isAdmin, async (req, res) => {
  try {
    const routine = await FitnessRoutine.findById(req.params.id);
    
    if (!routine) {
      return res.status(404).json({ error: 'Routine not found' });
    }

    const updates = req.body;
    const allowedUpdates = [
      'title', 'description', 'category', 'difficulty', 'duration', 
      'frequency', 'workoutDays', 'targetAudience', 'equipmentRequired',
      'goals', 'tags', 'isPublic', 'isFeatured'
    ];

    allowedUpdates.forEach(field => {
      if (updates[field] !== undefined) {
        routine[field] = updates[field];
      }
    });

    routine.updatedAt = Date.now();
    await routine.save();
    
    await routine.populate('trainer', 'firstname lastname email');
    
    res.json({ success: true, routine });

  } catch (error) {
    console.error('Error updating routine:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete routine (admin can delete any routine)
router.delete('/admin/routine/:id', fetchuser, isAdmin, async (req, res) => {
  try {
    const routine = await FitnessRoutine.findById(req.params.id);
    
    if (!routine) {
      return res.status(404).json({ error: 'Routine not found' });
    }

    // Delete related feedback
    await Promise.all([
      Feedback.deleteMany({ routine: req.params.id }),
      routine.deleteOne()
    ]);

    res.json({ 
      success: true, 
      message: 'Routine and associated feedback deleted successfully' 
    });

  } catch (error) {
    console.error('Error deleting routine:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ==================== FEEDBACK MANAGEMENT ====================

// Get all feedback
router.get('/admin/feedback', fetchuser, isAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, status = 'all' } = req.query;
    
    const query = {};
    if (status === 'responded') {
      query['trainerResponse.text'] = { $exists: true, $ne: null };
    } else if (status === 'pending') {
      query['trainerResponse.text'] = { $exists: false };
    }

    const total = await Feedback.countDocuments(query);
    const feedback = await Feedback.find(query)
      .populate('user', 'firstname lastname email')
      .populate('trainer', 'firstname lastname email')
      .populate('routine', 'title category')
      .sort({ createdAt: -1 })
      .skip((parseInt(page) - 1) * parseInt(limit))
      .limit(parseInt(limit));

    res.json({
      success: true,
      feedback,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit))
      }
    });

  } catch (error) {
    console.error('Error fetching feedback:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete feedback
router.delete('/admin/feedback/:id', fetchuser, isAdmin, async (req, res) => {
  try {
    const feedback = await Feedback.findById(req.params.id);
    
    if (!feedback) {
      return res.status(404).json({ error: 'Feedback not found' });
    }

    await feedback.deleteOne();
    res.json({ 
      success: true, 
      message: 'Feedback deleted successfully' 
    });

  } catch (error) {
    console.error('Error deleting feedback:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ==================== ANALYTICS ====================

router.get('/admin/analytics', fetchuser, isAdmin, async (req, res) => {
  try {
    const { period = 'month' } = req.query;
    
    let startDate = new Date();
    if (period === 'week') {
      startDate.setDate(startDate.getDate() - 7);
    } else if (period === 'month') {
      startDate.setMonth(startDate.getMonth() - 1);
    } else if (period === 'year') {
      startDate.setFullYear(startDate.getFullYear() - 1);
    }

    const [
      userStats,
      routineStats,
      feedbackStats,
      popularCategories,
      topTrainers
    ] = await Promise.all([
      // User statistics
      Customer.aggregate([
        {
          $group: {
            _id: '$userType',
            count: { $sum: 1 }
          }
        }
      ]),
      
      // Routine statistics
      FitnessRoutine.aggregate([
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            public: { $sum: { $cond: ['$isPublic', 1, 0] } },
            private: { $sum: { $cond: ['$isPublic', 0, 1] } },
            avgRating: { $avg: '$averageRating' },
            totalCompletions: { $sum: '$completions' },
            totalViews: { $sum: '$views' }
          }
        }
      ]),
      
      // Feedback statistics
      Feedback.aggregate([
        { $match: { createdAt: { $gte: startDate } } },
        {
          $group: {
            _id: null,
            averageRating: { $avg: '$rating' },
            totalFeedback: { $sum: 1 },
            respondedCount: {
              $sum: { $cond: [{ $ifNull: ['$trainerResponse.text', false] }, 1, 0] }
            }
          }
        }
      ]),
      
      // Popular categories
      FitnessRoutine.aggregate([
        {
          $group: {
            _id: '$category',
            count: { $sum: 1 },
            totalCompletions: { $sum: '$completions' }
          }
        },
        { $sort: { count: -1 } },
        { $limit: 5 }
      ]),
      
      // Top trainers by routine completions
      FitnessRoutine.aggregate([
        {
          $group: {
            _id: '$trainer',
            totalCompletions: { $sum: '$completions' },
            routineCount: { $sum: 1 },
            avgRating: { $avg: '$averageRating' }
          }
        },
        { $sort: { totalCompletions: -1 } },
        { $limit: 5 },
        {
          $lookup: {
            from: 'customers',
            localField: '_id',
            foreignField: '_id',
            as: 'trainerInfo'
          }
        }
      ])
    ]);

    // Get user growth over time
    const userGrowth = await Customer.aggregate([
      { $match: { createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: { 
            date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            type: '$userType'
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id.date': 1 } }
    ]);

    res.json({
      success: true,
      analytics: {
        userStats,
        routineStats: routineStats[0] || {
          total: 0,
          public: 0,
          private: 0,
          avgRating: 0,
          totalCompletions: 0,
          totalViews: 0
        },
        feedbackStats: feedbackStats[0] || {
          averageRating: 0,
          totalFeedback: 0,
          respondedCount: 0
        },
        popularCategories,
        topTrainers,
        userGrowth
      }
    });

  } catch (error) {
    console.error('Error fetching analytics:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;