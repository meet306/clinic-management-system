const express = require('express');
const router = express.Router();
const inventoryController = require('../controllers/inventoryController');
const verifyToken = require('../middleware/authMiddleware');
const { checkPermission } = require('../middleware/roleMiddleware');
const { PERMISSIONS } = require('../config/permissions');

// Apply protection to all routes
router.use(verifyToken);

// Replace generic checkRole with granular permissions
router.get('/', checkPermission(PERMISSIONS.INVENTORY_READ), inventoryController.getInventory);
router.post('/', checkPermission(PERMISSIONS.INVENTORY_WRITE), inventoryController.addItem);
router.put('/:id', checkPermission(PERMISSIONS.INVENTORY_WRITE), inventoryController.updateItem);
router.delete('/:id', checkPermission(PERMISSIONS.INVENTORY_WRITE), inventoryController.deleteItem);
router.post('/:id/dispense', checkPermission(PERMISSIONS.INVENTORY_WRITE), inventoryController.dispenseItem);

module.exports = router;
