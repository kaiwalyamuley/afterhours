/**
 * Wedding photo organiser: The Wedding Diaries | Piyush & Mitali
 *
 * HOW TO RUN (signed in as the folder's owner):
 *  1. Go to https://script.google.com and click New project. Paste this file in.
 *  2. Left sidebar: Services (+), pick "Drive API", and add it (v3).
 *  3. Choose `dryRun` in the function dropdown and click Run. Approve access.
 *     Check the log (View > Logs / Execution log) to see where each file would go.
 *  4. If it looks right, run `organise`. It moves files into event sub-folders.
 *     If it stops at the 6-minute limit, run `organise` again. It picks up where it left off.
 *
 * Photos use the camera capture time stored in the photo (EXIF).
 * Drive does not keep a capture time for videos (.MOV). Each video takes the time
 * of the nearest photo by IMG number (iPhone numbers go up in shooting order).
 */

const ROOT_FOLDER_ID = '19Zk8PHJrcnNogU4JfMiEhj89uGIsEeOV';

// [folder name, start, end]: local camera time, start inclusive, end exclusive
const EVENTS = [
  ['01 - Devbrahman (21 Nov)',          '2026-11-21 00:00', '2026-11-22 00:00'],
  ['02 - Mehendi (22 Nov)',             '2026-11-22 17:00', '2026-11-23 00:00'],
  ['03 - Get Ready ! (23 Nov)',         '2026-11-23 00:00', '2026-11-24 00:00'],
  ['04 - Way To Karad ! (24 Nov)',      '2026-11-24 03:00', '2026-11-24 17:31'],
  ['05 - Engagement ! (24 Nov)',        '2026-11-24 17:31', '2026-11-24 21:31'],
  ['06 - Sangeet Night (24-25 Nov)',    '2026-11-24 21:31', '2026-11-25 02:01'],
  ['07 - Wedding Day (25 Nov)',         '2026-11-25 02:01', '2026-11-25 18:01'],
  ['08 - Way Back Home! (25 Nov)',      '2026-11-25 18:01', '2026-11-26 00:00'],
  ['09 - Welcome Home Bride (26 Nov)',  '2026-11-26 00:00', '2026-11-27 00:00'],
];
const UNSORTED = '00 - Unsorted (outside timeline / no date)';

function dryRun()   { run_(false); }
function organise() { run_(true); }

function run_(move) {
  const files = listFiles_();
  assignTimes_(files);

  const folders = {};
  const getFolder = name => {
    if (!folders[name]) {
      const root = DriveApp.getFolderById(ROOT_FOLDER_ID);
      const it = root.getFoldersByName(name);
      folders[name] = it.hasNext() ? it.next() : root.createFolder(name);
    }
    return folders[name];
  };

  const counts = {};
  files.forEach(f => {
    const dest = eventFor_(f.time);
    counts[dest] = (counts[dest] || 0) + 1;
    Logger.log(`${f.name}\t${f.time || 'no time'}${f.inferred ? ' (from nearest photo)' : ''}\t-> ${dest}`);
    if (move) DriveApp.getFileById(f.id).moveTo(getFolder(dest));
  });
  Logger.log('SUMMARY:\n' + Object.keys(counts).sort().map(k => `${k}: ${counts[k]}`).join('\n'));
}

// Lists only the files directly in the main folder (already-sorted ones are left alone).
function listFiles_() {
  const out = [];
  let pageToken;
  do {
    const res = Drive.Files.list({
      q: `'${ROOT_FOLDER_ID}' in parents and trashed = false and mimeType != 'application/vnd.google-apps.folder'`,
      fields: 'nextPageToken, files(id, name, mimeType, imageMediaMetadata(time))',
      pageSize: 1000,
      pageToken,
    });
    (res.files || []).forEach(f => {
      const t = f.imageMediaMetadata && f.imageMediaMetadata.time; // "2026:11:24 18:05:12"
      out.push({
        id: f.id,
        name: f.name,
        num: parseInt((f.name.match(/(\d+)/) || [])[1], 10),
        time: t ? t.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3').slice(0, 16) : null,
        inferred: false,
      });
    });
    pageToken = res.nextPageToken;
  } while (pageToken);
  return out;
}

// Videos and photos with no date get the time of the closest dated file by IMG number.
function assignTimes_(files) {
  const dated = files.filter(f => f.time && !isNaN(f.num)).sort((a, b) => a.num - b.num);
  files.forEach(f => {
    if (f.time || isNaN(f.num) || !dated.length) return;
    let best = dated[0];
    dated.forEach(d => { if (Math.abs(d.num - f.num) < Math.abs(best.num - f.num)) best = d; });
    f.time = best.time;
    f.inferred = true;
  });
}

function eventFor_(time) {
  if (!time) return UNSORTED;
  const e = EVENTS.find(([, start, end]) => time >= start && time < end);
  return e ? e[0] : UNSORTED;
}
