import fetch from 'node-fetch';

async function test() {
  const res = await fetch('https://nebula-dusky-tau.vercel.app/api/onboarding', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      full_name: 'Test Client',
      username: 'testclient222',
      user_role: 'client',
      current_status: 'open',
      primary_domain: '',
      primary_profession: 'Manager',
      company_name: 'Acme',
      industry: 'Tech',
      tagline: ''
    })
  });
  
  const text = await res.text();
  console.log('Status:', res.status);
  console.log('Response:', text);
}
test();
