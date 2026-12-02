'use strict';

module.exports = {
  async up(queryInterface) {
    const [duplicates] = await queryInterface.sequelize.query(
      'SELECT clinicId, appointmentId, COUNT(*) AS rowCount FROM clinic_queue_entries GROUP BY clinicId, appointmentId HAVING COUNT(*) > 1'
    );
    if (duplicates.length) {
      const examples = duplicates.slice(0, 5).map((row) => `clinic ${row.clinicId}, appointment ${row.appointmentId} (${row.rowCount} rows)`).join('; ');
      throw new Error(`Cannot enforce one queue row per appointment until duplicate queue history is reconciled: ${examples}`);
    }
    await queryInterface.addIndex('clinic_queue_entries', ['clinicId', 'appointmentId'], {
      unique: true,
      name: 'clinic_queue_appointment_uq',
    });
  },
  async down(queryInterface) {
    await queryInterface.removeIndex('clinic_queue_entries', 'clinic_queue_appointment_uq');
  },
};
