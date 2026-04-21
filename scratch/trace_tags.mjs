import fs from 'fs';

const content = fs.readFileSync('c:/Users/hp/Desktop/NEBULA/nebula/src/components/active-team/TeamChat.tsx', 'utf8');
const lines = content.split('\n');

let stack = [];
lines.forEach((line, index) => {
  const lineNum = index + 1;
  
  // Very crude tag parser for div only
  const matches = line.match(/<div|<\/div>/g);
  if (matches) {
    matches.forEach(tag => {
      if (tag === '<div') {
        stack.push(lineNum);
      } else {
        if (stack.length === 0) {
          console.log(`Extra closing div at line ${lineNum}`);
        } else {
          stack.pop();
        }
      }
    });
  }
});

console.log('Unclosed divs at end of file:', stack.length);
if (stack.length > 0) {
    console.log('Opening lines for unclosed divs:', stack.join(', '));
}
