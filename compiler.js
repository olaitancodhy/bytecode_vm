const { parse } = require('./compiler/parser');
const { generateProgram } = require('./compiler/codegen');

function compile(source) {
  const ast = parse(source);
  return generateProgram(ast);
}

module.exports = { compile };
