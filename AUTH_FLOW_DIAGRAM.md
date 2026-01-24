# Authentication Flow Diagram

## Complete Request-Response Cycle

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           FRONTEND (React)                               │
│                     http://localhost:5173                                │
└──────────────────────────────────────────────────────────────────────────┘
                                    │
                    Step 1: User Not Authenticated
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                      KEYCLOAK (Auth Server)                              │
│                    http://localhost:8080                                 │
│                                                                          │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │                    Login Page                                     │  │
│  │                                                                   │  │
│  │  Email: [________________]                                        │  │
│  │  Password: [_____________]                                       │  │
│  │                                                                   │  │
│  │  [       Login       ]                                           │  │
│  └──────────────────────────────────────────────────────────────────┘  │
│                          ↑                   ↓                           │
│              User enters credentials  Keycloak validates                │
│              and clicks Login        against LDAP/Database              │
│                                                                          │
│                          Step 2: Auth Success                            │
│                                                                          │
│  Keycloak generates:                                                    │
│  - Access Token (JWT, valid 15 min)                                     │
│  - Refresh Token (valid 7 days)                                         │
│  - Id Token (User info)                                                 │
└──────────────────────────────────────────────────────────────────────────┘
                                    │
            Step 3: Redirect back to Frontend with token
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                           FRONTEND (React)                               │
│                     http://localhost:5173                                │
│                                                                          │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │ Welcome Dashboard!                                               │  │
│  │                                                                   │  │
│  │ Loading clinic stats...                                         │  │
│  │ Loading patients...                                             │  │
│  │ Loading appointments...                                         │  │
│  │                                                                   │  │
│  └──────────────────────────────────────────────────────────────────┘  │
│                                                                          │
│  (AuthContext stores JWT in Keycloak instance)                         │
│  keycloak.token = "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9..."             │
└──────────────────────────────────────────────────────────────────────────┘
                                    │
                    Step 4: API Request with Token
                    (Axios interceptor adds token to headers)
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                   BACKEND (Node.js/Express)                              │
│                    http://localhost:5000                                 │
│                                                                          │
│  Request Headers:                                                       │
│  ┌────────────────────────────────────────────────────────────────┐   │
│  │ GET /api/clinic/stats HTTP/1.1                                 │   │
│  │ Host: localhost:5000                                           │   │
│  │ Authorization: Bearer eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9... │   │
│  └────────────────────────────────────────────────────────────────┘   │
│                                    │                                    │
│                    Step 5: verifyToken Middleware                       │
│                                    │                                    │
│  ┌────────────────────────────────────────────────────────────────┐   │
│  │ 1. Extract JWT from Authorization header                      │   │
│  │ 2. Get Keycloak's public key (JWKS endpoint)                  │   │
│  │ 3. Verify JWT signature using RS256 algorithm                │   │
│  │ 4. Decode JWT and extract user claims                        │   │
│  │ 5. Attach user object to request: req.user = {              │   │
│  │    sub: "user-123",                                          │   │
│  │    email: "doctor@clinic.com",                               │   │
│  │    name: "Dr. John",                                         │   │
│  │    realm_access: { roles: ["clinic"] },                     │   │
│  │    ...                                                        │   │
│  │ }                                                             │   │
│  │ 6. Call next() to proceed                                    │   │
│  └────────────────────────────────────────────────────────────────┘   │
│                                    │                                    │
│                    Step 6: checkPermission Middleware                   │
│                                    │                                    │
│  ┌────────────────────────────────────────────────────────────────┐   │
│  │ 1. Check if req.user exists (YES - from verifyToken) ✓       │   │
│  │ 2. Extract user's roles: ["clinic"]                          │   │
│  │ 3. Check if role "clinic" has ANALYTICS_READ permission      │   │
│  │ 4. Look up ROLE_PERMISSIONS["clinic"]                        │   │
│  │    Result: [..., ANALYTICS_READ, ...]                        │   │
│  │ 5. Permission found! ✓                                        │   │
│  │ 6. Call next() to proceed to controller                      │   │
│  └────────────────────────────────────────────────────────────────┘   │
│                                    │                                    │
│                    Step 7: Route Handler (Controller)                   │
│                                    │                                    │
│  ┌────────────────────────────────────────────────────────────────┐   │
│  │ const getClinicStats = async (req, res) => {                 │   │
│  │   // req.user is now available!                              │   │
│  │   const clinicId = await getClinicId(req.user.sub);          │   │
│  │   const stats = await getClinicDashboardStats(clinicId);     │   │
│  │   res.json(stats);  // Send response                         │   │
│  │ }                                                             │   │
│  └────────────────────────────────────────────────────────────────┘   │
│                                    │                                    │
│                    Step 8: Database Query                               │
│                                    │                                    │
│        MongoDB (localhost:27017)   ▼                                    │
│        ┌─────────────────────────────────┐                             │
│        │ Clinic Collection               │                             │
│        │ Patient Collection              │                             │
│        │ Appointment Collection          │                             │
│        │ Payment Collection              │                             │
│        └─────────────────────────────────┘                             │
│                                    │                                    │
│              Database returns: { stats object }                         │
│                                    │                                    │
│                    Step 9: Response Sent                                │
│                                    │                                    │
│  Response (HTTP 200):                                                  │
│  ┌────────────────────────────────────────────────────────────────┐   │
│  │ HTTP/1.1 200 OK                                                │   │
│  │ Content-Type: application/json                                │   │
│  │                                                                │   │
│  │ {                                                              │   │
│  │   "clinicId": "60d5ec49c1234567890abc12",                    │   │
│  │   "totalPatients": 42,                                         │   │
│  │   "totalVisits": 156,                                          │   │
│  │   "totalRevenue": 45000,                                       │   │
│  │   "visitsByDay": [...],                                       │   │
│  │   "appointmentStatus": { "confirmed": 10, "pending": 5 }    │   │
│  │ }                                                              │   │
│  └────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                    Step 10: Frontend Receives Data
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                           FRONTEND (React)                               │
│                                                                          │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │ Dashboard                                                        │  │
│  │                                                                   │  │
│  │ Total Patients: 42                                              │  │
│  │ Total Visits: 156                                               │  │
│  │ Total Revenue: ₹45,000                                          │  │
│  │                                                                   │  │
│  │ [Chart showing visit trends]                                    │  │
│  │                                                                   │  │
│  └──────────────────────────────────────────────────────────────────┘  │
│                                                                          │
│  (Data displayed successfully!)                                        │
└─────────────────────────────────────────────────────────────────────────┘
```

## Error Cases

### Case 1: No Token Provided

```
Frontend Request:
GET /api/clinic/stats
(No Authorization header)
        │
        ▼
Backend verifyToken:
if (!token) {
    return res.status(401).json({ 
        message: 'Access denied. No token provided.'
    });
}
        │
        ▼
Frontend receives: 401 Unauthorized
(User must log in)
```

### Case 2: Invalid/Expired Token

```
Frontend Request:
GET /api/clinic/stats
Authorization: Bearer expired_token_xxx
        │
        ▼
Backend verifyToken:
jwt.verify(token, publicKey) → ERROR
        │
        ▼
return res.status(401).json({ 
    message: 'Invalid token'
});
        │
        ▼
Frontend receives: 401 Unauthorized
(Token expired, need to refresh or re-login)
```

### Case 3: Missing Permission

```
Frontend Request:
GET /api/clinic/stats
Authorization: Bearer valid_patient_token
        │
        ▼
Backend verifyToken: ✓ Token valid
req.user.roles = ["patient"]
        │
        ▼
Backend checkPermission(ANALYTICS_READ):
- Patient role doesn't have ANALYTICS_READ
        │
        ▼
return res.status(403).json({ 
    message: 'Access denied. Insufficient permissions.'
});
        │
        ▼
Frontend receives: 403 Forbidden
(User needs clinic role, not patient)
```

### Case 4: Request Successful ✓

```
Frontend Request:
GET /api/clinic/stats
Authorization: Bearer valid_clinic_token
        │
        ▼
Backend verifyToken: ✓ Token valid
req.user.roles = ["clinic"]
        │
        ▼
Backend checkPermission(ANALYTICS_READ): ✓ Permission granted
        │
        ▼
Backend controller: ✓ Executes
        │
        ▼
Database query: ✓ Returns stats
        │
        ▼
Frontend receives: 200 OK with data ✓
```

## Before vs After Fix

### Before (BROKEN - Token Verification Disabled)

```
Request
  ↓
[SKIPPED] verifyToken ❌
  req.user = undefined
  ↓
checkPermission
  if (!req.user) return 401  BUT...
  req.user still undefined
  ↓
Express can't find route
  ↓
404 Not Found ❌ (WRONG ERROR)
```

### After (FIXED - Token Verification Enabled)

```
Request
  ↓
verifyToken ✓
  Extract JWT
  Verify signature
  req.user = {sub, email, roles, ...}
  ↓
checkPermission ✓
  req.user exists
  Check role permissions
  Grant or deny access
  ↓
Controller ✓
  Access req.user safely
  Execute business logic
  Return response
  ↓
200 OK or Proper Error Code ✓
```

## Key Differences

| Aspect | Before | After |
|--------|--------|-------|
| **Token Verification** | Disabled ❌ | Enabled ✅ |
| **req.user Available** | No ❌ | Yes ✅ |
| **Error on Failed Auth** | 404 ❌ | 401 ✅ |
| **Error on No Permission** | 404 ❌ | 403 ✅ |
| **Controller Can Access req.user** | No ❌ | Yes ✅ |
| **Security** | Weak ❌ | Strong ✅ |
| **Debugging** | Confusing ❌ | Clear ✅ |

---

This fix ensures that every API request goes through proper authentication and authorization checks before reaching your business logic!
