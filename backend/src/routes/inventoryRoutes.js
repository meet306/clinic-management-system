const express = require('express');
const router = express.Router();
const inventoryController = require('../controllers/inventoryController');
const verifyToken = require('../middleware/authMiddleware');
const checkRole = require('../middleware/roleMiddleware');

// Apply protection to all routes
// Assuming 'CLINIC' is the role name for clinics
router.use(verifyToken);
router.use(checkRole(['clinic']));

router.get('/', inventoryController.getInventory);
router.post('/', inventoryController.addItem);
router.put('/:id', inventoryController.updateItem);
router.delete('/:id', inventoryController.deleteItem);
router.post('/:id/dispense', inventoryController.dispenseItem);

module.exports = router;
