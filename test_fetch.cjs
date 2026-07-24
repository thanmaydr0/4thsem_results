const fs = require('fs');
const envText = fs.readFileSync('.env', 'utf8');
const lines = envText.split('\n');
let url = '', key = '';
for (const line of lines) {
  if (line.startsWith('VITE_SUPABASE_URL=')) url = line.split('=').slice(1).join('=').replace(/["']/g,'').trim();
  if (line.startsWith('VITE_SUPABASE_ANON_KEY=')) key = line.split('=').slice(1).join('=').replace(/["']/g,'').trim();
}
console.log('URL defined:', Boolean(url));
console.log('Key defined:', Boolean(key));

async function test() {
  const res = await fetch(url + '/functions/v1/vtu-result', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
    body: JSON.stringify({ usn: '1CR24AI001' })
  });
  const data = await res.json();
  console.log('Response ok:', data.ok);
  console.log('Student name:', data.summary && data.summary.name);
  console.log('Result:', data.summary && data.summary.result);
  console.log('Subjects count:', data.summary && data.summary.subjects && data.summary.subjects.length);
  if (data.summary && data.summary.subjects && data.summary.subjects[0]) {
    const s = data.summary.subjects[0];
    console.log('First subject:', s.code, s.name, 'Total:', s.total, 'Result:', s.result);
  }
  // Print all subject totals for manual SGPA verification
  if (data.summary && data.summary.subjects) {
    console.log('--- All subject totals ---');
    for (const s of data.summary.subjects) {
      console.log(s.code, '|', s.name, '| Total:', s.total, '| Result:', s.result, '| Passed:', s.passed);
    }
  }
}
test().catch(function(e) { console.error('FETCH ERROR:', e.message); });
