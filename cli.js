const fs = require('fs');
const path = require('path');
const { compile } = require('./compiler');
const { run } = require('./vm');

function main() {
  const filename = process.argv[2];
  if (!filename) {
    console.error('Usage: node cli.js input.js');
    process.exit(1);
  }

  const fullPath = path.resolve(process.cwd(), filename);
  
  const source = fs.readFileSync(fullPath, 'utf8');
  
  const bytecode = compile(source);
  const result = run(bytecode);
  console.log(result);
}

if (require.main === module) {
  main();
}
