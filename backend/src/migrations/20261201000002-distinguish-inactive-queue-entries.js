'use strict';

const TABLE = 'clinic_queue_entries';
const FULL_ENUM = "ENUM('waiting','called','in_consultation','completed','skipped','waiting_for_nurse','triage_in_progress','ready_for_doctor','cancelled','no_show','inactive')";
const PREVIOUS_ENUM = "ENUM('waiting','called','in_consultation','completed','skipped','waiting_for_nurse','triage_in_progress','ready_for_doctor','cancelled','no_show')";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('clinic_appointments', 'preCheckInStatus', {
      type: Sequelize.ENUM('booked', 'confirmed'),
      allowNull: true,
    });
    await queryInterface.sequelize.query(`ALTER TABLE \`${TABLE}\` MODIFY COLUMN \`status\` ${FULL_ENUM} NOT NULL DEFAULT 'waiting_for_nurse'`);
    // Earlier versions represented Undo Premature Check-in as queue cancellation.
    // Reclassify only rows with the corresponding audit event and a still-booked appointment.
    await queryInterface.sequelize.query(`
      UPDATE \`${TABLE}\` q
      INNER JOIN clinic_appointments a ON a.id = q.appointmentId AND a.clinicId = q.clinicId
      SET q.status = 'inactive'
      WHERE q.status = 'cancelled'
        AND a.status IN ('booked', 'confirmed')
        AND EXISTS (
          SELECT 1 FROM audit_logs al
          WHERE al.clinicId = a.clinicId
            AND al.entityType = 'appointment'
            AND al.entityId = CAST(a.id AS CHAR)
            AND al.action = 'appointment.premature_check_in_reversed'
        )
    `);
  },
  async down(queryInterface) {
    const [rows] = await queryInterface.sequelize.query(`SELECT COUNT(*) AS total FROM \`${TABLE}\` WHERE status = 'inactive'`);
    if (Number(rows[0]?.total || 0) > 0) throw new Error('Cannot roll back inactive queue status while inactive queue entries exist. Resolve or export those entries first.');
    await queryInterface.sequelize.query(`ALTER TABLE \`${TABLE}\` MODIFY COLUMN \`status\` ${PREVIOUS_ENUM} NOT NULL DEFAULT 'waiting_for_nurse'`);
    await queryInterface.removeColumn('clinic_appointments', 'preCheckInStatus');
  },
};
