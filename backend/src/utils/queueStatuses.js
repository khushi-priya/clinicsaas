'use strict';

const QUEUE_STATUS = Object.freeze({
  WAITING: 'waiting',
  CALLED: 'called',
  IN_CONSULTATION: 'in_consultation',
  COMPLETED: 'completed',
  SKIPPED: 'skipped',
  WAITING_FOR_NURSE: 'waiting_for_nurse',
  TRIAGE_IN_PROGRESS: 'triage_in_progress',
  READY_FOR_DOCTOR: 'ready_for_doctor',
  CANCELLED: 'cancelled',
  NO_SHOW: 'no_show',
  INACTIVE: 'inactive',
});

const QUEUE_STATUSES = Object.freeze(Object.values(QUEUE_STATUS));
const ACTIVE_QUEUE_STATUSES = Object.freeze([
  QUEUE_STATUS.WAITING, QUEUE_STATUS.CALLED, QUEUE_STATUS.IN_CONSULTATION,
  QUEUE_STATUS.WAITING_FOR_NURSE, QUEUE_STATUS.TRIAGE_IN_PROGRESS,
  QUEUE_STATUS.READY_FOR_DOCTOR,
]);

module.exports = { QUEUE_STATUS, QUEUE_STATUSES, ACTIVE_QUEUE_STATUSES };
