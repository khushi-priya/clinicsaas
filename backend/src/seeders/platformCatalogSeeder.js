'use strict';

const { sequelize, SubscriptionPlan, PlatformModule, SubscriptionPlanModule } = require('../models');

const MODULES = [
  ['pharmacy', 'Pharmacy'], ['inventory', 'Inventory'], ['laboratory', 'Laboratory'], ['diagnostics', 'Diagnostics'],
  ['teleconsultation', 'Teleconsultation'], ['patient_portal', 'Patient Portal'], ['online_booking', 'Online Booking'],
  ['whatsapp_notifications', 'WhatsApp Notifications'], ['custom_branding', 'Custom Branding'], ['advanced_analytics', 'Advanced Analytics'],
];
const PLANS = [
  { code: 'BASIC', name: 'Basic', monthlyPrice: 499, annualPrice: 4990, trialDays: 14, graceDays: 7, maxDoctors: 3, maxEmployees: 10, maxBranches: 1, maxPatients: 1000, storageCapacityMb: 512, smsCredits: 100, whatsappCredits: 0, modules: ['online_booking', 'patient_portal'] },
  { code: 'STANDARD', name: 'Standard', monthlyPrice: 999, annualPrice: 9990, trialDays: 14, graceDays: 7, maxDoctors: 10, maxEmployees: 30, maxBranches: 3, maxPatients: 5000, storageCapacityMb: 2048, smsCredits: 500, whatsappCredits: 100, modules: ['online_booking', 'patient_portal', 'pharmacy', 'inventory', 'laboratory', 'diagnostics'] },
  { code: 'PREMIUM', name: 'Premium', monthlyPrice: 1999, annualPrice: 19990, trialDays: 14, graceDays: 10, maxDoctors: 50, maxEmployees: 100, maxBranches: 10, maxPatients: 25000, storageCapacityMb: 10240, smsCredits: 2000, whatsappCredits: 500, modules: MODULES.map(([code]) => code) },
  { code: 'ENTERPRISE', name: 'Enterprise', monthlyPrice: null, annualPrice: null, trialDays: 30, graceDays: 14, maxDoctors: null, maxEmployees: null, maxBranches: null, maxPatients: null, storageCapacityMb: null, smsCredits: null, whatsappCredits: null, modules: MODULES.map(([code]) => code) },
];

async function seedPlatformCatalog() {
  return sequelize.transaction(async (transaction) => {
    const moduleRows = new Map();
    for (const [code, name] of MODULES) {
      const [row] = await PlatformModule.findOrCreate({ where: { code }, defaults: { code, name, description: `${name} feature entitlement`, isAvailable: true }, transaction });
      moduleRows.set(code, row);
    }
    for (const plan of PLANS) {
      const { modules, ...defaults } = plan;
      const [row] = await SubscriptionPlan.findOrCreate({ where: { code: plan.code }, defaults: { ...defaults, status: 'active' }, transaction });
      for (const code of modules) {
        const module = moduleRows.get(code);
        await SubscriptionPlanModule.findOrCreate({ where: { planId: row.id, moduleId: module.id }, defaults: { planId: row.id, moduleId: module.id }, transaction });
      }
    }
    return { plans: PLANS.length, modules: MODULES.length };
  });
}

module.exports = { seedPlatformCatalog };
