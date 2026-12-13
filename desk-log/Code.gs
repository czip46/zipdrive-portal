/**
 * ZIPDRIVE Desk Log — Google Apps Script
 *
 * Paste this into the Desk Log sheet: Extensions > Apps Script.
 * It does two jobs:
 *   1. Every 15 minutes, copies MoveTrack Live jobs into the "Moves" tab.
 *   2. Receives VCR reports from the VCR tool and adds them to "VCR Reports".
 *
 * Nothing here can read the sheet back out. The web address only accepts
 * new VCR rows, and only when the request carries the team key.
 * The team key lives in Script Properties, never in this code.
 */

var SUPABASE_URL = 'https://mdbswvpvehfuzfzgcqao.supabase.co';
var SUPABASE_KEY = 'sb_publishable_5MADbKLm6OKfHGn0AQOCfg_xpeZn4UN'; // same public key MoveTrack Live uses

var VCR_COLUMNS = ['reportId', 'submitted', 'driver', 'jobType', 'client', 'pickup', 'delivery',
  'year', 'make', 'model', 'color', 'plate', 'vin', 'milesIn', 'milesOut', 'milesDriven',
  'pickupTime', 'returnTime', 'flags', 'notes'];

/** Run once. Creates the team key and the 15-minute MoveTrack sync. */
function setup() {
  var props = PropertiesService.getScriptProperties();
  var key = props.getProperty('TEAM_KEY');
  if (!key) {
    key = Utilities.getUuid().replace(/-/g, '').slice(0, 20);
    props.setProperty('TEAM_KEY', key);
  }
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'syncMoveTrack') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('syncMoveTrack').timeBased().everyMinutes(15).create();
  syncMoveTrack();
  Logger.log('Team key for the VCR tool: ' + key);
}

/** Copies every MoveTrack Live job into the Moves tab (share links left out). */
function syncMoveTrack() {
  var res = UrlFetchApp.fetch(SUPABASE_URL + '/rest/v1/move_locations?select=*&order=updated_at.desc', {
    headers: { apikey: SUPABASE_KEY },
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) {
    Logger.log('MoveTrack sync failed: ' + res.getResponseCode() + ' ' + res.getContentText().slice(0, 200));
    return;
  }
  var jobs = JSON.parse(res.getContentText());
  var now = new Date();
  var rows = jobs.map(function (j) {
    return [j.job_id || '', j.status || '', j.driver_name || '', j.origin || '', j.destination || '',
      j.created_at ? new Date(j.created_at) : '', j.updated_at ? new Date(j.updated_at) : '', now];
  });
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Moves');
  var last = sh.getLastRow();
  if (last > 1) sh.getRange(2, 1, last - 1, 8).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, 8).setValues(rows);
}

/** Receives a VCR report. Body is JSON sent as text/plain: {key, report:{...}} */
function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    var key = PropertiesService.getScriptProperties().getProperty('TEAM_KEY');
    if (!key || body.key !== key) return reply({ ok: false, error: 'bad_key' });
    var r = body.report || {};
    if (!r.reportId) return reply({ ok: false, error: 'missing_report' });

    var lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('VCR Reports');
      var last = sh.getLastRow();
      if (last > 1) {
        var existing = sh.getRange(2, 1, last - 1, 3).getValues();
        for (var i = 0; i < existing.length; i++) {
          if (existing[i][0] === r.reportId && existing[i][2] === r.driver) {
            return reply({ ok: true, duplicate: true });
          }
        }
      }
      var row = VCR_COLUMNS.map(function (c) {
        var v = r[c] == null ? '' : r[c];
        if (c === 'submitted' && v) return new Date(v);
        return typeof v === 'string' ? v.slice(0, 2000) : v;
      });
      sh.appendRow(row);
    } finally {
      lock.releaseLock();
    }
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: 'server_error' });
  }
}

/** Opening the web address in a browser shows only this. */
function doGet() {
  return reply({ ok: true, service: 'ZIPDRIVE Desk Log' });
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
