fetch('http://localhost:3000/api/uploadthing?actionType=upload&slug=opinionImageUploader', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    files: [{ name: 'test.jpg', size: 1024, type: 'image/jpeg' }]
  })
}).then(async res => {
  console.log('Status: ', res.status);
  const text = await res.text();
  console.log('Body: ', text);
});
