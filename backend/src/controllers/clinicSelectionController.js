'use strict';

// Clinic selection lives in authController (listClinics / selectClinic) because it shares the session
// rotation logic with login. This module re-exports it under the name used by the folder structure.
const { listClinics, selectClinic } = require('./authController');

module.exports = { listClinics, selectClinic };
