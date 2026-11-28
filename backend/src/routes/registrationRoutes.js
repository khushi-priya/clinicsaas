'use strict';

const router = require('express').Router();
const c = require('../controllers/registrationController');
const v = require('../validators/registrationValidator');
const validateRequest = require('../middleware/validateRequest');
const limiter = require('../middleware/rateLimiter');

router.use(limiter.registrationLimiter);

// Clinic owner registration (steps 1-2 -> OTP -> step 4)
router.post('/clinic', validateRequest(v.clinicRegistration), c.initiateClinic);
router.post('/clinic/complete', c.completeClinic);

// Patient registration
router.post('/patient', validateRequest(v.patientRegistration), c.initiatePatient);
router.post('/patient/complete', c.completePatient);

module.exports = router;
