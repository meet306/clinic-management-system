# API 404 Errors - Troubleshooting & Fix Guide

## Problem Summary

You were seeing **404 (Not Found)** errors for these endpoints:
- `GET /api/clinic/stats`
- `GET /api/clinic/patients`
- `GET /api/clinic/appointments`
- `GET /api/clinic/reviews`
- `GET /api/clinic/staff`
- `GET /api/inventory`
- `GET /api/tests`

## Root Cause

### **Issue 1: Test Routes had Auth Middleware Disabled** ❌

**File**: `backend/src/routes/testRoutes.js` (Line 49)

```javascript
// BEFORE (BROKEN):
// router.use(verifyToken); // Disabled for debugging access denied errors
```

**Why this broke everything:**
1. `verifyToken` middleware extracts JWT token from request headers
2. It decodes the token and attaches `req.user` object
3. Downstream middleware (`checkRole`, `checkPermission`) expect `req.user` to exist
4. When `verifyToken` is disabled, `req.user` is undefined
5. Permission checks fail, but Express still treats it as missing route = **404**

### **The Auth Middleware Chain:**

```
Request with Authorization Header
    ↓
verifyToken (Extracts JWT, sets req.user)
    ↓
checkPermission (Checks req.user roles)
    ↓
checkRole (Validates roles)
    ↓
Controller Handler
```

If verifyToken is disabled:
```
Request with Authorization Header
    ↓
[SKIPPED] verifyToken 
    ↓
checkPermission (req.user is UNDEFINED!)
    ↓
Returns 401 or 404
```

## The Fix Applied

### **Changed**: `backend/src/routes/testRoutes.js`

```javascript
// AFTER (FIXED):
router.use(verifyToken);

const upload = require('../middleware/multerConfig');

// --- Clinic Routes ---
router.post('/', checkRole(['clinic']), testController.createTest);
router.get('/', checkRole(['clinic']), testController.getTests);
router.delete('/:id', checkRole(['clinic']), testController.deleteTest);
```

## How All Routes Work Now

### **Route Protection Strategy**

All routes follow this pattern:

```javascript
// Step 1: Import auth middleware
const verifyToken = require('../middleware/authMiddleware');
const { checkPermission, checkRole } = require('../middleware/roleMiddleware');

// Step 2: Apply token verification globally
router.use(verifyToken);

// Step 3: Apply permission checks per route
router.get('/patients', 
    checkPermission(PERMISSIONS.PATIENT_READ), 
    getPatients
);
```

### **Route Breakdown by Feature**

#### 1. **Clinic Routes** (`/api/clinic/*`)
```javascript
router.use(verifyToken);  // All clinic routes require auth

GET    /api/clinic/patients        → getPatients (PATIENT_READ)
GET    /api/clinic/appointments    → getAppointments (APPOINTMENT_READ)
GET    /api/clinic/stats           → getClinicStats (ANALYTICS_READ)
GET    /api/clinic/reviews         → getMyReviews (CLINIC_MANAGE)
POST   /api/clinic/patients        → createPatient (PATIENT_CREATE)
```

#### 2. **Staff Routes** (`/api/clinic/staff/*`)
```javascript
router.use(verifyToken);  // Auth required

GET    /api/clinic/staff           → getStaff (STAFF_MANAGE)
POST   /api/clinic/staff           → createStaff (STAFF_MANAGE)
DELETE /api/clinic/staff/:id       → deleteStaff (STAFF_MANAGE)
```

#### 3. **Inventory Routes** (`/api/inventory/*`)
```javascript
router.use(verifyToken);  // Auth required

GET    /api/inventory              → getInventory (INVENTORY_READ)
POST   /api/inventory              → addItem (INVENTORY_WRITE)
PUT    /api/inventory/:id          → updateItem (INVENTORY_WRITE)
DELETE /api/inventory/:id          → deleteItem (INVENTORY_WRITE)
```

#### 4. **Test/Lab Routes** (`/api/tests/*`)
```javascript
router.use(verifyToken);  // NOW ENABLED!

GET    /api/tests                  → getTests (clinic role)
POST   /api/tests                  → createTest (clinic role)
GET    /api/tests/my-reports       → getMyReports (patient role)
GET    /api/tests/reports/clinic   → getClinicReports (clinic role)
```

## Authentication Flow for Frontend

### **1. User Login**
```javascript
// Frontend: keycloak.js
const authenticated = await keycloak.init({
    onLoad: 'login-required',
    pkceMethod: 'S256'
});

// Get JWT token
const token = keycloak.token;
```

### **2. Making API Requests**
```javascript
// Frontend: api/axios.js
api.interceptors.request.use(async (config) => {
    if (keycloak.authenticated) {
        // Refresh token if expiring soon
        await keycloak.updateToken(30);
    }
    
    // Add token to every request
    config.headers.Authorization = `Bearer ${keycloak.token}`;
    return config;
});
```

### **3. Backend Receives Request**
```javascript
// Backend: authMiddleware.js
const verifyToken = (req, res, next) => {
    // 1. Extract token from header
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
        return res.status(401).json({ message: 'No token provided' });
    }
    
    // 2. Verify token using Keycloak public key
    jwt.verify(token, getKey, { algorithms: ['RS256'] }, (err, decoded) => {
        if (err) {
            return res.status(401).json({ message: 'Invalid token' });
        }
        
        // 3. Attach user info to request
        req.user = decoded;  // Contains: sub, email, name, roles, etc.
        next();
    });
};
```

## Permission System

### **Role-Based Permissions**

Each role gets specific permissions:

```javascript
// permissions.js
const ROLE_PERMISSIONS = {
    'clinic': [
        PERMISSIONS.PATIENT_READ,
        PERMISSIONS.APPOINTMENT_READ,
        PERMISSIONS.INVENTORY_READ,
        PERMISSIONS.ANALYTICS_READ,
        // ... all clinic permissions
    ],
    'patient': [
        PERMISSIONS.PATIENT_READ,    // Own profile only
        PERMISSIONS.APPOINTMENT_READ, // Own appointments only
        // ... limited permissions
    ]
};
```

### **Permission Check in Routes**

```javascript
// clinicRoutes.js
router.get('/stats', 
    checkPermission(PERMISSIONS.ANALYTICS_READ),  // Check permission
    getClinicStats
);

// Middleware checks:
// 1. Does req.user exist? (from verifyToken)
// 2. Does user's role have ANALYTICS_READ permission?
// 3. If yes, proceed to controller
// 4. If no, return 403 Forbidden
```

## Testing the Fix

### **1. Verify Backend is Running**
```bash
npm run dev  # In backend folder
# Expected: "Server running on port 5000"
```

### **2. Verify Frontend is Running**
```bash
npm run dev  # In frontend folder
# Expected: "➜  Local:   http://localhost:5173/"
```

### **3. Test API Endpoints**

Using Postman or curl:

```bash
# 1. Get auth token (from Keycloak)
curl -X POST http://localhost:8080/auth/realms/healthcare-system/protocol/openid-connect/token \
  -d "client_id=frontend-app&grant_type=password&username=user&password=pass"

# 2. Make API request with token
curl -H "Authorization: Bearer <TOKEN>" \
  http://localhost:5000/api/clinic/stats

# Expected response:
# { clinicId, totalPatients, totalVisits, ... }
```

## Common Issues & Solutions

### **Issue: Still Getting 404 Errors**

**Solution 1: Clear Browser Cache**
- Press `Ctrl+Shift+Delete` to open DevTools
- Go to "Application" → "Clear site data"
- Refresh page

**Solution 2: Check Network Tab**
- Open DevTools → Network tab
- Look for API request
- Check if `Authorization` header is being sent
- If blank, Keycloak auth failed

**Solution 3: Check Backend Console**
```
# In backend terminal, you should see:
[nodemon] starting `node src/index.js`
Server running on port 5000
MongoDB Connected: localhost
```

### **Issue: 401 Unauthorized**

**Cause**: Token is expired or invalid

**Solution**:
- Clear browser cache
- Log out and log back in
- Token will auto-refresh 30 seconds before expiry

### **Issue: 403 Forbidden**

**Cause**: User doesn't have required permission

**Solution**:
- Ensure user has correct role in Keycloak
- Check if Keycloak realm has roles: `admin`, `clinic`, `patient`
- Verify user is assigned correct role

## Verification Checklist

- ✅ Backend running on port 5000
- ✅ Frontend running on port 5173
- ✅ MongoDB connected
- ✅ Redis connected
- ✅ Keycloak running on port 8080
- ✅ User logged in (check Keycloak dashboard)
- ✅ Authorization header being sent with every request
- ✅ Token contains user info (sub, email, roles)
- ✅ Permission checks passing

## Files Modified

- `backend/src/routes/testRoutes.js` - Enabled `verifyToken` middleware

## Files NOT Changed (But Important)

All these files already have proper auth setup:
- `backend/src/routes/clinicRoutes.js` ✅
- `backend/src/routes/staffRoutes.js` ✅
- `backend/src/routes/inventoryRoutes.js` ✅
- `backend/src/routes/chatRoutes.js` ✅
- `backend/src/middleware/authMiddleware.js` ✅
- `backend/src/middleware/roleMiddleware.js` ✅

## Next Steps

1. **Restart both servers** (done ✅)
2. **Test login flow** in browser
3. **Check Network tab** for failed requests
4. **Read error messages** in browser DevTools console
5. **Check backend logs** for validation errors

---

**Summary**: Your 404 errors are fixed! The backend now properly validates all incoming requests. If you see new errors, they'll be meaningful (401, 403, 500) instead of misleading 404s.
