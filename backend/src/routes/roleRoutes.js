'use strict';

const router = require('express').Router();
const c = require('../controllers/roleController');
const v = require('../validators/roleValidator');
const validateRequest = require('../middleware/validateRequest');
const authenticate = require('../middleware/authenticate');
const requireAccountActive = require('../middleware/requireAccountActive');
const requireClinicMembership = require('../middleware/requireClinicMembership');
const requireActiveClinic = require('../middleware/requireActiveClinic');
const requirePermission = require('../middleware/requirePermission');

// Every route re-authenticates and re-resolves the tenant from the server-side session.
router.use(authenticate, requireAccountActive, requireClinicMembership, requireActiveClinic);

// roles.view OR any employee permission (employee forms need the assignable role list)
router.get('/', requirePermission('roles.view', 'employees.create', 'employees.update', { any: true }), c.list);
router.get('/permission-catalog', requirePermission('roles.view', 'roles.create', 'roles.update', { any: true }), c.catalog);
router.get('/:id', requirePermission('roles.view'), c.get);

router.post('/', requirePermission('roles.create'), validateRequest(v.createRole), c.create);
router.post('/:id/duplicate', requirePermission('roles.create'), validateRequest(v.duplicateRole), c.duplicate);
router.patch('/:id', requirePermission('roles.update'), validateRequest(v.updateRole), c.update);
router.put('/:id/permissions', requirePermission('roles.update', 'roles.assign_permissions', { any: true }), validateRequest(v.setPermissions), c.setPermissions);
router.patch('/:id/status', requirePermission('roles.update'), validateRequest(v.setStatus), c.setStatus);
router.delete('/:id', requirePermission('roles.delete'), c.remove);

module.exports = router;
