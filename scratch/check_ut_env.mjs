import { ourFileRouter } from './src/lib/uploadthing.js'

console.log('Checking UploadThing Config...')
console.log('UPLOADTHING_SECRET:', process.env.UPLOADTHING_SECRET ? 'PRESENT' : 'MISSING')
console.log('UPLOADTHING_APP_ID:', process.env.UPLOADTHING_APP_ID ? 'PRESENT' : 'MISSING')
