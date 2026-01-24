const express = require('express');
const router = express.Router();
const staffController = require('../controllers/staffController');
const protect = require('../middleware/authMiddleware');
const { checkPermission } = require('../middleware/roleMiddleware');
const { PERMISSIONS } = require('../config/permissions');

// Base route: /api/clinic/staff
router.use(protect);
// Only Clinic Owners / Admins can manage staff
router.use(checkPermission(PERMISSIONS.STAFF_MANAGE));

router.post('/', staffController.createStaff);
router.get('/', staffController.getStaff);
router.delete('/:id', staffController.deleteStaff);

module.exports = router;
