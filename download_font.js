const fs = require('fs');
const https = require('https');
const path = require('path');

const dir = path.join(__dirname, 'public', 'fonts');
console.log('Creating dir:', dir);
if (!fs.existsSync(dir)) {
  fs.mkdirSync(dir, { recursive: true });
}

console.log('Downloading font...');
const file = fs.createWriteStream(path.join(dir, 'MonaSans.woff2'));

https.get('https://raw.githubusercontent.com/github/mona-sans/main/fonts/woff2/Mona-Sans.woff2', function(response) {
    if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        https.get(response.headers.location, (res) => {
            res.pipe(file);
            file.on('finish', () => {
                file.close();
                console.log('Downloaded successfully from redirect');
            });
        }).on('error', (e) => console.error(e));
    } else {
        response.pipe(file);
        file.on('finish', () => {
            file.close();
            console.log('Downloaded successfully');
        });
    }
}).on('error', (e) => {
    console.error('HTTPS error:', e);
});
