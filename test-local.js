const http = require('http');

const options = {
  hostname: '127.0.0.1',
  port: 5001,
  path: '/ai-translate/us-central1/api/test-mutation?shop=avada-4945.myshopify.com',
  method: 'GET'
};

const req = http.request(options, res => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => console.log('Response:', data));
});
req.on('error', e => console.error('Error:', e.message));
req.end();
