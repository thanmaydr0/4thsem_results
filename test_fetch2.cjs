const fs = require('fs');
const envText = fs.readFileSync('.env', 'utf8');
const lines = envText.split('\n');
let url = '', key = '';
for (const line of lines) {
  if (line.startsWith('VITE_SUPABASE_URL=')) url = line.split('=').slice(1).join('=').replace(/["']/g,'').trim();
  if (line.startsWith('VITE_SUPABASE_ANON_KEY=')) key = line.split('=').slice(1).join('=').replace(/["']/g,'').trim();
}

async function test() {
  const res = await fetch(url + '/functions/v1/vtu-result', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
    body: JSON.stringify({ usn: '1CR24AI001' })
  });
  const data = await res.json();
  // Print the full summary object keys
  console.log('Top-level keys:', Object.keys(data));
  console.log('summary keys:', data.summary ? Object.keys(data.summary) : 'NO SUMMARY');
  console.log('summary.usn:', data.summary && data.summary.usn);
  console.log('summary.name:', data.summary && data.summary.name);
  console.log('summary.studentName:', data.summary && data.summary.studentName);
  // Print the raw summary
  const summ = Object.assign({}, data.summary);
  delete summ.subjects;
  console.log('summary (without subjects):', JSON.stringify(summ, null, 2));
}
test().catch(function(e) { console.error('FETCH ERROR:', e.message); });
