const { createLexer } = require('./lexer');
const AST = require('./ast');

function parse(source) {
  const lexer = createLexer(source);
  const state = { lexer };
  const program = parseProgram(state);
  expectToken(state, 'EOF');
  return program;
}

function current(state) {
  return state.lexer.peek();
}

function consume(state, type) {
  const tok = current(state);
  if (tok.type !== type) {
    throw new Error('Expected ' + type + ' but got ' + tok.type);
  }
  state.lexer.advance();
  return tok;
}

function match(state, type) {
  const tok = current(state);
  if (tok.type === type) {
    state.lexer.advance();
    return true;
  }
  return false;
}

// Program -> Statement* EOF
function parseProgram(state) {
  const body = [];
  while (current(state).type !== 'EOF') {
    body.push(parseStatement(state));
  }
  return AST.Program(body);
}

function parseStatement(state) {
  const tok = current(state);
  switch (tok.type) {
    case 'FUNCTION':
      return parseFunctionDeclaration(state);
    case 'LET':
    case 'CONST':
      return parseVariableDeclaration(state);
    case 'IF':
      return parseIfStatement(state);
    case 'WHILE':
      return parseWhileStatement(state);
    case 'RETURN':
      return parseReturnStatement(state);
    case 'LBRACE':
      return parseBlockStatement(state);
    default:
      return parseExpressionStatement(state);
  }
}

function parseFunctionDeclaration(state) {
  consume(state, 'FUNCTION');
  const nameTok = consume(state, 'IDENT');
  consume(state, 'LPAREN');
  const params = [];
  if (current(state).type !== 'RPAREN') {
    params.push(consume(state, 'IDENT').value);
    while (match(state, 'COMMA')) {
      params.push(consume(state, 'IDENT').value);
    }
  }
  consume(state, 'RPAREN');
  const body = parseBlockStatement(state);
  return AST.FunctionDeclaration(nameTok.value, params, body);
}

function parseVariableDeclaration(state) {
  const kindTok = current(state); // LET or CONST
  state.lexer.advance();          // consume LET/CONST

  const idTok = consume(state, 'IDENT');
  let init = null;

  // Optional initializer: '=' Expression
  if (current(state).type === 'OP' && current(state).value === '=') {
    consume(state, 'OP'); // '='
    init = parseExpression(state);
  }

  consume(state, 'SEMICOLON');

  const kind = kindTok.type === 'LET' ? 'let' : 'const';
  return AST.VariableDeclaration(kind, idTok.value, init);
}

function parseIfStatement(state) {
  consume(state, 'IF');
  consume(state, 'LPAREN');
  const test = parseExpression(state);
  consume(state, 'RPAREN');
  const consequent = parseStatement(state);
  let alternate = null;
  if (match(state, 'ELSE')) {
    alternate = parseStatement(state);
  }
  return AST.IfStatement(test, consequent, alternate);
}

function parseWhileStatement(state) {
  consume(state, 'WHILE');
  consume(state, 'LPAREN');
  const test = parseExpression(state);
  consume(state, 'RPAREN');
  const body = parseStatement(state);
  return AST.WhileStatement(test, body);
}

function parseReturnStatement(state) {
  consume(state, 'RETURN');
  let argument = null;
  if (current(state).type !== 'SEMICOLON') {
    argument = parseExpression(state);
  }
  consume(state, 'SEMICOLON');
  return AST.ReturnStatement(argument);
}

function parseBlockStatement(state) {
  consume(state, 'LBRACE');
  const body = [];
  while (current(state).type !== 'RBRACE') {
    body.push(parseStatement(state));
  }
  consume(state, 'RBRACE');
  return AST.BlockStatement(body);
}

function parseExpressionStatement(state) {
  const expression = parseExpression(state);
  consume(state, 'SEMICOLON');
  return AST.ExpressionStatement(expression);
}

// Expression -> Assignment
function parseExpression(state) {
  return parseAssignment(state);
}

// Assignment -> IDENT '=' Assignment | Equality
function parseAssignment(state) {
  const expr = parseEquality(state);
  if (current(state).type === 'OP' && current(state).value === '=') {
    consume(state, 'OP');
    if (expr.type !== 'Identifier') {
      throw new Error('Left side of assignment must be identifier');
    }
    const right = parseAssignment(state);
    return AST.AssignmentExpression('=', expr, right);
  }
  return expr;
}

// Equality -> Comparison ( (== | !=) Comparison )*
function parseEquality(state) {
  let expr = parseComparison(state);
  while (
    current(state).type === 'OP' &&
    (current(state).value === '==' || current(state).value === '!=')
  ) {
    const op = consume(state, 'OP').value;
    const right = parseComparison(state);
    expr = AST.BinaryExpression(op, expr, right);
  }
  return expr;
}

// Comparison -> Term ( (< | > | <= | >=) Term )*
function parseComparison(state) {
  let expr = parseTerm(state);
  while (
    current(state).type === 'OP' &&
    ['<', '>', '<=', '>='].includes(current(state).value)
  ) {
    const op = consume(state, 'OP').value;
    const right = parseTerm(state);
    expr = AST.BinaryExpression(op, expr, right);
  }
  return expr;
}

// Term -> Factor ( ('+' | '-') Factor )*
function parseTerm(state) {
  let expr = parseFactor(state);
  while (
    current(state).type === 'OP' &&
    (current(state).value === '+' || current(state).value === '-')
  ) {
    const op = consume(state, 'OP').value;
    const right = parseFactor(state);
    expr = AST.BinaryExpression(op, expr, right);
  }
  return expr;
}

// Factor -> Unary ( ('*' | '/' | '%') Unary )*
function parseFactor(state) {
  let expr = parseUnary(state);
  while (
    current(state).type === 'OP' &&
    ['*', '/', '%'].includes(current(state).value)
  ) {
    const op = consume(state, 'OP').value;
    const right = parseUnary(state);
    expr = AST.BinaryExpression(op, expr, right);
  }
  return expr;
}

// Unary -> ('!' | '-') Unary | CallOrPrimary
function parseUnary(state) {
  if (
    current(state).type === 'OP' &&
    (current(state).value === '!' || current(state).value === '-')
  ) {
    const op = consume(state, 'OP').value;
    const argument = parseUnary(state);
    return AST.UnaryExpression(op, argument);
  }
  return parseCallOrPrimary(state);
}

// CallOrPrimary -> Primary ( '(' ArgList? ')' )*
function parseCallOrPrimary(state) {
  let expr = parsePrimary(state);
  while (current(state).type === 'LPAREN') {
    consume(state, 'LPAREN');
    const args = [];
    if (current(state).type !== 'RPAREN') {
      args.push(parseExpression(state));
      while (match(state, 'COMMA')) {
        args.push(parseExpression(state));
      }
    }
    consume(state, 'RPAREN');
    expr = AST.CallExpression(expr, args);
  }
  return expr;
}

function parsePrimary(state) {
  const tok = current(state);
  switch (tok.type) {
    case 'NUMBER':
      consume(state, 'NUMBER');
      return AST.Literal(tok.value);
    case 'IDENT':
      consume(state, 'IDENT');
      return AST.Identifier(tok.value);
    case 'LPAREN':
      consume(state, 'LPAREN');
      const expr = parseExpression(state);
      consume(state, 'RPAREN');
      return expr;
    default:
      throw new Error('Unexpected token in primary: ' + tok.type);
  }
}

function expectToken(state, type) {
  const tok = current(state);
  if (tok.type !== type) {
    throw new Error('Expected ' + type + ' but got ' + tok.type);
  }
}

module.exports = { parse };
