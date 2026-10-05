// P2030 — one-off: consolidate every Firebase UID into the Google account's UID.
// TEMPORARY SCRIPT: delete it once the merge is done and verified.
//
// Copy this file INTO mcp-server/ (Node resolves firebase-admin from the
// script's own folder, and mcp-server/ also holds service-account-key.json):
//   cd mcp-server
//   node merge-uids.mjs            # dry run: backup + report, writes nothing
//   node merge-uids.mjs --apply    # copy the missing docs into the target UID
//
// What it does
// 1. Target = UID of paolo.demeo@gmail.com (looked up in Auth when the key
//    allows it, else TARGET_UID below).
// 2. Sources = every users/{uid} doc in Firestore (+ every Auth user when the
//    key allows it), so UIDs whose Auth record is gone are still read.
// 3. Writes a full JSON backup of every UID to ./p2030-backup-<date>.json
//    BEFORE anything else.
// 4. daily_logs: an entry is identified by goal + activity + duration + day
//    (Europe/Rome) for activities, and by amounts + day for finance. Entries
//    replicated across UIDs therefore count once. For each key the target
//    ends up with the HIGHEST count seen in any single UID, so two genuine
//    identical logs on the same day (in one UID) are kept, but six replicas
//    are not multiplied.
// 5. goals / weekly_snapshots / monthly_coaching / settings: a doc is copied
//    only if the target has no doc with that id.
// 6. Sources are read and written one UID at a time (never in parallel).
//    Nothing is ever deleted; the old UIDs stay as they are.

import admin from 'firebase-admin';
import fs from 'node:fs';

const TARGET_EMAIL = 'paolo.demeo@gmail.com';
// UID of that account as shown in Firebase Console → Authentication. Used
// when the service account has no Firebase Auth permission (Firestore only).
const TARGET_UID = 'bKQJQrvwNcZz5dmlKdJ8cqTsxXn2';
const APPLY = process.argv.includes('--apply');
const SUBCOLLECTIONS = ['goals', 'daily_logs', 'weekly_snapshots', 'monthly_coaching', 'settings'];

admin.initializeApp({ credential: admin.credential.cert(JSON.parse(fs.readFileSync('./service-account-key.json', 'utf8'))) });
const db = admin.firestore();

const day = (ts) => ts?.toDate ? ts.toDate().toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' }) : 'no-date';
function logKey(d) {
    if (d.type === 'finance') return `F|${d.activeIncome ?? 0}|${d.portfolioIncome ?? 0}|${day(d.timestamp)}`;
    return `A|${d.goalId}|${(d.activity || '').trim().toLowerCase()}|${d.duration}|${day(d.timestamp)}`;
}
const toJson = (v) => JSON.parse(JSON.stringify(v, (k, x) => (x && typeof x === 'object' && typeof x._seconds === 'number') ? { _ts: new Date(x._seconds * 1000 + Math.round(x._nanoseconds / 1e6)).toISOString() } : x));

async function readUid(uid) {
    const out = {};
    for (const sub of SUBCOLLECTIONS) {
        const snap = await db.collection(`users/${uid}/${sub}`).get();
        out[sub] = snap.docs.map(d => ({ id: d.id, data: d.data() }));
    }
    return out;
}

// Progress lines, so a slow network is not mistaken for a hang. If no step
// finishes within 90 s the script stops and says where it got stuck.
let step = '';
const say = (msg) => { step = msg; console.log(`… ${msg}`); };
let lastStepAt = Date.now(), lastStep = '';
setInterval(() => {
    if (step !== lastStep) { lastStep = step; lastStepAt = Date.now(); return; }
    if (Date.now() - lastStepAt > 90000) {
        console.error(`\nStopped: no answer from Google for 90 s during "${step}". Check the internet connection / VPN and retry.`);
        process.exit(1);
    }
}, 5000).unref();

say(`project ${JSON.parse(fs.readFileSync('./service-account-key.json', 'utf8')).project_id}: looking up ${TARGET_EMAIL}`);
// Firebase Auth is optional: the MCP service account may only have Firestore
// access. Then the target is TARGET_UID and the UIDs come from Firestore.
const uids = new Set();
let target = TARGET_UID;
try {
    target = (await admin.auth().getUserByEmail(TARGET_EMAIL)).uid;
    say('listing Auth users');
    let page;
    do {
        const res = await admin.auth().listUsers(1000, page);
        res.users.forEach(u => uids.add(u.uid));
        page = res.pageToken;
    } while (page);
} catch (e) {
    if (e?.code !== 'auth/insufficient-permission') throw e;
    console.log(`  (no Firebase Auth permission on this key — using target ${TARGET_UID} and the UIDs found in Firestore)`);
}
uids.add(target);
say('listing users/ in Firestore');
(await db.collection('users').listDocuments()).forEach(r => uids.add(r.id));

console.log(`Target UID (${TARGET_EMAIL}): ${target}`);
console.log(`UIDs found: ${uids.size}\n`);

// Read everything first, sequentially, and back it up.
const all = {};
for (const uid of uids) {
    say(`reading ${uid}`);
    all[uid] = await readUid(uid);
    const c = Object.fromEntries(SUBCOLLECTIONS.map(s => [s, all[uid][s].length]));
    console.log(`${uid}${uid === target ? '  ← target' : ''}  ${JSON.stringify(c)}`);
}
const backupFile = `./p2030-backup-${new Date().toISOString().slice(0, 10)}.json`;
fs.writeFileSync(backupFile, JSON.stringify(toJson(all), null, 1));
console.log(`\nBackup written: ${backupFile}\n`);

// daily_logs: highest per-UID count of each key.
const countIn = (uid) => {
    const m = new Map();
    all[uid].daily_logs.forEach(d => { const k = logKey(d.data); (m.get(k) || m.set(k, []).get(k)).push(d); });
    return m;
};
const targetCounts = countIn(target);
const best = new Map(); // key -> docs from the UID holding the most copies
for (const uid of uids) {
    for (const [k, docs] of countIn(uid)) if (!best.has(k) || docs.length > best.get(k).length) best.set(k, docs);
}
const toCopy = [];
for (const [k, docs] of best) {
    const have = targetCounts.get(k)?.length || 0;
    docs.slice(have).forEach(d => toCopy.push(d.data));
}
const dupInTarget = [...targetCounts.values()].filter(v => v.length > 1).length;

// Other subcollections: copy ids the target lacks.
const otherCopies = [];
for (const sub of SUBCOLLECTIONS.filter(s => s !== 'daily_logs')) {
    const have = new Set(all[target][sub].map(d => d.id));
    for (const uid of uids) {
        if (uid === target) continue;
        for (const d of all[uid][sub]) if (!have.has(d.id)) { have.add(d.id); otherCopies.push({ sub, id: d.id, data: d.data, from: uid }); }
    }
}

const minutes = toCopy.filter(d => d.type !== 'finance').reduce((s, d) => s + (Number(d.duration) || 0), 0);
console.log(`daily_logs in target now: ${all[target].daily_logs.length}`);
console.log(`daily_logs to copy into target: ${toCopy.length} (${(minutes / 60).toFixed(1)}h of activity)`);
console.log(`keys already repeated inside target (left untouched): ${dupInTarget}`);
console.log(`other docs to copy: ${otherCopies.map(o => `${o.sub}/${o.id}`).join(', ') || 'none'}`);
const byMonth = {};
toCopy.forEach(d => { const m = day(d.timestamp).slice(0, 7); byMonth[m] = (byMonth[m] || 0) + 1; });
console.log('to copy, by month:', byMonth);

if (!APPLY) { console.log('\nDry run — nothing written. Re-run with --apply to copy.'); process.exit(0); }
say('writing');

// Sequential batches of 400.
const writes = [
    ...toCopy.map(data => ({ ref: db.collection(`users/${target}/daily_logs`).doc(), data })),
    ...otherCopies.map(o => ({ ref: db.doc(`users/${target}/${o.sub}/${o.id}`), data: o.data })),
];
for (let i = 0; i < writes.length; i += 400) {
    const batch = db.batch();
    writes.slice(i, i + 400).forEach(w => batch.set(w.ref, w.data));
    await batch.commit();
    say(`committed ${Math.min(i + 400, writes.length)}/${writes.length}`);
}
say('counting');
console.log(`\nDone. Target ${target} now has ${(await db.collection(`users/${target}/daily_logs`).count().get()).data().count} daily_logs.`);
