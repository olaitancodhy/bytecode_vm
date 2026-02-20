function Program(body) {
  return { type: 'Program', body };
}

// function foo(params) { body }
function FunctionDeclaration(name, params, body) {
  return { type: 'FunctionDeclaration', name, params, body };
}

// let / const declaration
// declarations: [{ id: string, init: Expression|null }]
function VariableDeclaration(kind, id, init) {
  return {
    type: 'VariableDeclaration',
    kind,                 // 'let' | 'const'
    declarations: [{ id, init }]
  };
}

// if (test) consequent else alternate
function IfStatement(test, consequent, alternate) {
  return { type: 'IfStatement', test, consequent, alternate };
}

// while (test) body
function WhileStatement(test, body) {
  return { type: 'WhileStatement', test, body };
}

// return argument;
function ReturnStatement(argument) {
  return { type: 'ReturnStatement', argument };
}

// { body... }
function BlockStatement(body) {
  return { type: 'BlockStatement', body };
}

// expression;
function ExpressionStatement(expression) {
  return { type: 'ExpressionStatement', expression };
}

// left <op> right
function BinaryExpression(operator, left, right) {
  return { type: 'BinaryExpression', operator, left, right };
}

// <op> argument
function UnaryExpression(operator, argument) {
  return { type: 'UnaryExpression', operator, argument };
}

// left = right
function AssignmentExpression(operator, left, right) {
  return { type: 'AssignmentExpression', operator, left, right };
}

// callee(args...)
function CallExpression(callee, args) {
  return { type: 'CallExpression', callee, arguments: args };
}

// identifier
function Identifier(name) {
  return { type: 'Identifier', name };
}

// integer literal
function Literal(value) {
  return { type: 'Literal', value };
}

module.exports = {
  Program,
  FunctionDeclaration,
  VariableDeclaration,
  IfStatement,
  WhileStatement,
  ReturnStatement,
  BlockStatement,
  ExpressionStatement,
  BinaryExpression,
  UnaryExpression,
  AssignmentExpression,
  CallExpression,
  Identifier,
  Literal
};
