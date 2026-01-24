
const PERMISSIONS = {
    // Patient Management
    PATIENT_READ: 'patient:read',
    PATIENT_CREATE: 'patient:create',
    PATIENT_UPDATE: 'patient:update',
    PATIENT_DELETE: 'patient:delete',

    // Appointment Management
    APPOINTMENT_READ: 'appointment:read',
    APPOINTMENT_MANAGE: 'appointment:manage', // Reschedule, Reject (Staff/Clinic)
    APPOINTMENT_CANCEL: 'appointment:cancel', // Cancel own (Patient) or any (Admin)

    // Clinical / Medical Records
    MEDICAL_RECORD_READ: 'medical_record:read',
    MEDICAL_RECORD_WRITE: 'medical_record:write', // Vitals, history
    RX_WRITE: 'prescription:write', // Generate prescriptions
    DIAGNOSIS_WRITE: 'diagnosis:write',

    // Inventory
    INVENTORY_READ: 'inventory:read',
    INVENTORY_WRITE: 'inventory:write', // Add stock, dispense

    // Admin / Staff Management
    STAFF_MANAGE: 'staff:manage',
    CLINIC_MANAGE: 'clinic:manage', // Update clinic settings
    ANALYTICS_READ: 'analytics:read'
};

const ROLE_PERMISSIONS = {
    // Clinic Owner / Admin
    'clinic': [
        PERMISSIONS.PATIENT_READ, PERMISSIONS.PATIENT_CREATE, PERMISSIONS.PATIENT_UPDATE, PERMISSIONS.PATIENT_DELETE,
        PERMISSIONS.APPOINTMENT_READ, PERMISSIONS.APPOINTMENT_MANAGE, PERMISSIONS.APPOINTMENT_CANCEL,
        PERMISSIONS.MEDICAL_RECORD_READ, PERMISSIONS.MEDICAL_RECORD_WRITE,
        PERMISSIONS.RX_WRITE, PERMISSIONS.DIAGNOSIS_WRITE,
        PERMISSIONS.INVENTORY_READ, PERMISSIONS.INVENTORY_WRITE,
        PERMISSIONS.STAFF_MANAGE, PERMISSIONS.CLINIC_MANAGE, PERMISSIONS.ANALYTICS_READ
    ],

    // Doctor
    'doctor': [
        PERMISSIONS.PATIENT_READ, PERMISSIONS.PATIENT_CREATE, PERMISSIONS.PATIENT_UPDATE,
        PERMISSIONS.APPOINTMENT_READ, PERMISSIONS.APPOINTMENT_MANAGE, PERMISSIONS.APPOINTMENT_CANCEL,
        PERMISSIONS.MEDICAL_RECORD_READ, PERMISSIONS.MEDICAL_RECORD_WRITE,
        PERMISSIONS.RX_WRITE, PERMISSIONS.DIAGNOSIS_WRITE,
        PERMISSIONS.INVENTORY_READ, // Can view stock
        PERMISSIONS.ANALYTICS_READ // Can view their own stats ideally, but for now allow generic
    ],

    // Nurse
    'nurse': [
        PERMISSIONS.PATIENT_READ, PERMISSIONS.PATIENT_CREATE, PERMISSIONS.PATIENT_UPDATE,
        PERMISSIONS.APPOINTMENT_READ, PERMISSIONS.APPOINTMENT_MANAGE, PERMISSIONS.APPOINTMENT_CANCEL,
        PERMISSIONS.MEDICAL_RECORD_READ, PERMISSIONS.MEDICAL_RECORD_WRITE, // Can take vitals
        PERMISSIONS.INVENTORY_READ, PERMISSIONS.INVENTORY_WRITE // Can dispense items
    ],

    // Receptionist
    'receptionist': [
        PERMISSIONS.PATIENT_READ, PERMISSIONS.PATIENT_CREATE, PERMISSIONS.PATIENT_UPDATE,
        PERMISSIONS.APPOINTMENT_READ, PERMISSIONS.APPOINTMENT_MANAGE, PERMISSIONS.APPOINTMENT_CANCEL,
        PERMISSIONS.INVENTORY_READ // Can check stock prices potentially
        // NO medical record access
    ],

    // Patient (New)
    'patient': [
        PERMISSIONS.PATIENT_READ, // Read own profile
        PERMISSIONS.PATIENT_UPDATE, // Update own profile
        PERMISSIONS.APPOINTMENT_READ, // Read own appointments
        PERMISSIONS.APPOINTMENT_CANCEL, // Cancel own appointments
        PERMISSIONS.INVENTORY_READ, // Maybe see items if we have a pharmacy view?
        PERMISSIONS.MEDICAL_RECORD_READ // Read own records
    ]
};

module.exports = {
    PERMISSIONS,
    ROLE_PERMISSIONS
};
