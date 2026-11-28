'use strict';

const router = require('express').Router();
const c = require('../controllers/publicWebsiteController');
router.get('/specialities', c.specialities);
router.get('/discover', c.discover);
router.get('/clinics/:slug', c.get);
module.exports = router;
