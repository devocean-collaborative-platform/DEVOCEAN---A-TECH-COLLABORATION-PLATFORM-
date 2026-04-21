import fs from 'fs';

const filePath = 'c:\\Users\\hp\\Desktop\\NEBULA\\nebula\\rls_policies.sql';
const content = fs.readFileSync(filePath, 'utf8');

// Pattern to match CREATE POLICY lines and capture name/table
// Matches "CREATE POLICY \"name\" ON table"
const regex = /CREATE POLICY\s+"([^"]+)"\s+ON\s+([^\s\n\r(]+)/g;

let matches;
let lastIndex = 0;
let newContent = '';

while ((matches = regex.exec(content)) !== null) {
  const policyName = matches[1];
  const tableName = matches[2];
  const fullMatch = matches[0];
  const matchIndex = matches.index;
  
  // Get text before match
  const beforeText = content.substring(lastIndex, matchIndex);
  
  // Check if DROP already exists right above (within 5 lines/200 chars roughly)
  const context = beforeText.slice(-200);
  const alreadyHasDrop = context.includes(`DROP POLICY IF EXISTS "${policyName}" ON ${tableName}`);
  
  newContent += beforeText;
  if (!alreadyHasDrop) {
    newContent += `DROP POLICY IF EXISTS "${policyName}" ON ${tableName};\n`;
  }
  newContent += fullMatch;
  
  lastIndex = regex.lastIndex;
}

newContent += content.substring(lastIndex);

fs.writeFileSync(filePath, newContent);
console.log('Successfully made the SQL script idempotent.');
