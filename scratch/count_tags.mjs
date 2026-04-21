import fs from 'fs';

const content = fs.readFileSync('c:/Users/hp/Desktop/NEBULA/nebula/src/components/active-team/TeamChat.tsx', 'utf8');

function count(pattern) {
  return (content.match(pattern) || []).length;
}

console.log('Opening div:', count(/<div/g));
console.log('Closing div:', count(/<\/div>/g));
console.log('Opening fragment:', count(/<>/g));
console.log('Closing fragment:', count(/<\/>/g));
console.log('Opening Dialog.Content:', count(/<Dialog.Content/g));
console.log('Closing Dialog.Content:', count(/<\/Dialog.Content>/g));
console.log('Opening Dialog.Portal:', count(/<Dialog.Portal/g));
console.log('Closing Dialog.Portal:', count(/<\/Dialog.Portal>/g));
console.log('Opening Dialog.Root:', count(/<Dialog.Root/g));
console.log('Closing Dialog.Root:', count(/<\/Dialog.Root>/g));
