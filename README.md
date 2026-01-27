# Doctor-Patient Management System

A production-ready Full Stack Healthcare Management System built with the MERN stack and Keycloak for authentication.

## 🏗️ Architecture       

- **Frontend**: React + Vite (Port 5173)
- **Backend**: Node.js + Express (Port 5000)
- **Database**: MongoDB (Local Port 27017)
- **Auth Provider**: Keycloak (Local Port 8080)

## 🚀 How to Run Locally (Without Docker)

### 1. Install & Start Prerequisites

#### MongoDB
1.  Download and install [MongoDB Community Server](https://www.mongodb.com/try/download/community).
2.  Ensure the service is running (usually automatic on Windows).
3.  Verify connection string: `mongodb://localhost:27017/doctor_patient_db`.

#### Keycloak
1.  Ensure you have Java properly installed (`java -version`).
2.  Download Keycloak Server from [keycloak.org](https://www.keycloak.org/downloads).
3.  Extract the zip file.
4.  Open a terminal in the extracted folder and run:
    ```powershell
    bin/kc.bat start-dev
    ```
5.  Access Keycloak at [http://localhost:8080](http://localhost:8080).
6.  Create an Admin user when prompted (e.g., `admin`/`admin`).

### 2. Configure Keycloak
1.  **Create Realm**: Name it `healthcare-system`.
2.  **Create Client**:
    -   Client ID: `frontend-app`
    -   Client authentication: On/Off (Off for public client like React is fine, or On if using confidential, but for this React app use Public/Standard flow).
    -   Valid Redirect URIs: `http://localhost:5173/*`
    -   Web Origins: `*`
3.  **Create Roles**: `admin`, `clinic`, `patient`.
4.  **Create Users**: Create a test user for each role and assign the corresponding role.

### 3. Start Backend
```powershell
cd backend
npm install
npm run dev
```

### 4. Start Frontend
```powershell
cd frontend
npm install
npm run dev
```

## 📂 Folder Structure
```
/root
  /backend
    /src
      /config         # DB & Config
      /controllers    # Business Logic
      /middleware     # Auth & Role Middleware
      /models         # Mongoose Schemas
      /routes         # Express Routes
  /frontend
    /src
      /auth           # Keycloak Integration
      /components     # RequireAuth, Navbar
      /pages          # Dashboards
```
