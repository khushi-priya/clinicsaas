'use strict';

function clinicTimeZone(clinic = {}) {
  if (clinic.timeZone) return clinic.timeZone;
  return ['india', 'in'].includes(String(clinic.country || '').trim().toLowerCase()) ? 'Asia/Kolkata' : 'UTC';
}

function clinicDateTime(clinic = {}, now = new Date()) {
  const timeZone = clinicTimeZone(clinic);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const value = (type) => parts.find((part) => part.type === type)?.value;
  return { date: `${value('year')}-${value('month')}-${value('day')}`, clock: `${value('hour')}:${value('minute')}`, timeZone, timestamp: now.getTime() };
}

function minutesUntilClinicDateTime(date, time, nowParts) {
  const timeZone = nowParts.timeZone || 'UTC';
  const [year, month, day] = String(date).split('-').map(Number);
  const [hour, minute, second = 0] = String(time).split(':').map(Number);
  const wallClockAsUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  let timestamp = wallClockAsUtc;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(timestamp));
    const value = (type) => Number(parts.find((part) => part.type === type)?.value || 0);
    const representedAsUtc = Date.UTC(value('year'), value('month') - 1, value('day'), value('hour'), value('minute'), value('second'));
    timestamp += wallClockAsUtc - representedAsUtc;
  }
  return (timestamp - (nowParts.timestamp ?? Date.now())) / 60000;
}

module.exports = { clinicTimeZone, clinicDateTime, minutesUntilClinicDateTime };
