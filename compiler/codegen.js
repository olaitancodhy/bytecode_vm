// Same bytecode format as in vm.js:
//
// {
//   functions: [ { name, params, localsCount, code: Instruction[] }, ... ],
//   entry: number
// }
//
// Instruction examples:
//   { op: 'PUSH_CONST', arg: 1 }
//   { op: 'LOAD_LOCAL', arg: 0 }
//   { op: 'STORE_LOCAL', arg: 0 }
//   { op: 'JUMP', arg: 10 }
//   { op: 'CALL', fnIndex: 1, argCount: 2 }
//   { op: 'RETURN' }

function createFunction(name, params) {
  return {
    name,
    params: params.slice(),
    localsCount: params.length,
    code: [],
    // scope: stack of scope frames for this function
    scopes: [
      // initial scope: parameters
      params.map((paramName, index) => ({
        name: paramName,
        index,
        kind: 'param'
      }))
    ]
  };
}

function pushScope(fn) {
  fn.scopes.push([]);
}

function popScope(fn) {
  fn.scopes.pop();
}

function declareLocal(fn, name, kind) {
  const currentScope = fn.scopes[fn.scopes.length - 1];
  // optional: check for duplicates in current scope
  const existing = currentScope.find(s => s.name === name);
  if (existing) {
    throw new Error('Duplicate local ' + name);
  }

  const index = fn.localsCount++;
  const symbol = { name, index, kind };
  currentScope.push(symbol);
  return symbol;
}

function resolveLocal(fn, name) {
  for (let i = fn.scopes.length - 1; i >= 0; i--) {
    const scope = fn.scopes[i];
    const found = scope.find(s => s.name === name);
    if (found) return found;
  }
  throw new Error('Unknown identifier ' + name);
}

function emit(fn, instr) {
  fn.code.push(instr);
}

// ---- main entry point ----
// ast: Program node from parser
function generateProgram(ast) {
  const functions = [];
  const functionTable = Object.create(null); // name -> index

  // Create a synthetic main function wrapping top-level
  const mainFnIndex = functions.length;
  const mainFn = createFunction('main', []);
  functions.push(mainFn);

  // First pass: register user function declarations by name
  for (const stmt of ast.body) {
    if (stmt.type === 'FunctionDeclaration') {
      const index = functions.length;
      functionTable[stmt.name] = index;

      const fn = createFunction(stmt.name, stmt.params);
      functions.push(fn);
    }
  }

  // Second pass: generate bodies
  // 1. generate bodies for user functions
  for (let i = 0; i < functions.length; i++) {
    const fn = functions[i];

    if (fn.name === 'main') continue;

    const decl = ast.body.find(
      s => s.type === 'FunctionDeclaration' && s.name === fn.name
    );
    if (!decl) continue;

    generateFunctionBody(fn, decl.body, functionTable, functions);
  }

  // 2. generate body of main from all top-level statements
  generateFunctionBody(mainFn, { type: 'BlockStatement', body: ast.body }, functionTable, functions, {
    treatLastExprAsReturn: true
  });

  // ensure every function ends with RETURN
  for (const fn of functions) {
  const last = fn.code[fn.code.length - 1];
  if (!last || last.op !== 'RETURN') {
    if (fn.name === 'main') {
      // For main, we want to return the value of the final top-level expression,
      // which we already left on the stack (we did NOT POP it).
      emit(fn, { op: 'RETURN' });
    } else {
      // Other functions default to returning 0 if they fall off the end.
      emit(fn, { op: 'PUSH_CONST', arg: 0 });
      emit(fn, { op: 'RETURN' });
    }
  }
}


  return {
    functions: functions.map(fn => ({
      name: fn.name,
      params: fn.params,
      localsCount: fn.localsCount,
      code: fn.code
    })),
    entry: mainFnIndex
  };
}

function generateFunctionBody(fn, blockNode, functionTable, functions, options = {}) {
  pushScope(fn);

  const body = blockNode.body;
  const lastIndex = body.length - 1;

  body.forEach((stmt, index) => {
    const isLast = index === lastIndex && options.treatLastExprAsReturn;
    generateStatement(fn, stmt, { isLastTopLevelStmt: isLast }, functionTable, functions);
  });

  popScope(fn);
}

function generateStatement(fn, stmt, context, functionTable, functions) {
  switch (stmt.type) {
    case 'VariableDeclaration':
      for (const decl of stmt.declarations) {
        const symbol = declareLocal(fn, decl.id, stmt.kind); // let / const
        if (decl.init) {
          generateExpression(fn, decl.init, functionTable, functions);
          emit(fn, { op: 'STORE_LOCAL', arg: symbol.index });
          emit(fn, { op: 'POP' });
        } else {
          emit(fn, { op: 'PUSH_CONST', arg: 0 });
          emit(fn, { op: 'STORE_LOCAL', arg: symbol.index });
          emit(fn, { op: 'POP' });
        }
      }
      break;

    case 'FunctionDeclaration':
      // already handled in first pass, nothing to emit here
      break;

    case 'BlockStatement':
      pushScope(fn);
      stmt.body.forEach(inner =>
        generateStatement(fn, inner, context, functionTable, functions)
      );
      popScope(fn);
      break;

    case 'IfStatement': {
      generateExpression(fn, stmt.test, functionTable, functions);

      const jumpIfFalseIndex = fn.code.length;
      emit(fn, { op: 'JUMP_IF_FALSE', arg: -1 }); // patch later

      generateStatement(fn, stmt.consequent, context, functionTable, functions);

      let afterIfIndex = fn.code.length;

      if (stmt.alternate) {
        const jumpOverElseIndex = fn.code.length;
        emit(fn, { op: 'JUMP', arg: -1 }); // patch later

        const elseStart = fn.code.length;
        generateStatement(fn, stmt.alternate, context, functionTable, functions);
        const endOfElse = fn.code.length;

        // patch
        fn.code[jumpIfFalseIndex].arg = elseStart;
        fn.code[jumpOverElseIndex].arg = endOfElse;
        afterIfIndex = endOfElse;
      } else {
        const end = fn.code.length;
        fn.code[jumpIfFalseIndex].arg = end;
      }

      break;
    }

    case 'WhileStatement': {
      const loopStart = fn.code.length;

      generateExpression(fn, stmt.test, functionTable, functions);
      const jmpFalseIndex = fn.code.length;
      emit(fn, { op: 'JUMP_IF_FALSE', arg: -1 }); // patch later

      generateStatement(fn, stmt.body, context, functionTable, functions);
      emit(fn, { op: 'JUMP', arg: loopStart });

      const loopEnd = fn.code.length;
      fn.code[jmpFalseIndex].arg = loopEnd;
      break;
    }

    case 'ReturnStatement':
      if (stmt.argument) {
        generateExpression(fn, stmt.argument, functionTable, functions);
      } else {
        emit(fn, { op: 'PUSH_CONST', arg: 0 });
      }
      emit(fn, { op: 'RETURN' });
      break;

    case 'ExpressionStatement':
      generateExpression(fn, stmt.expression, functionTable, functions);
      if (context.isLastTopLevelStmt) {
        // main will return this via implicit RETURN later
      } else {
        emit(fn, { op: 'POP' });
      }
      break;

    default:
      throw new Error('Unknown statement type ' + stmt.type);
  }
}

function generateExpression(fn, expr, functionTable, functions) {
  switch (expr.type) {
    case 'Literal':
      emit(fn, { op: 'PUSH_CONST', arg: expr.value | 0 });
      break;

    case 'Identifier': {
      const symbol = resolveLocal(fn, expr.name);
      emit(fn, { op: 'LOAD_LOCAL', arg: symbol.index });
      break;
    }

    case 'BinaryExpression':
      generateExpression(fn, expr.left, functionTable, functions);
      generateExpression(fn, expr.right, functionTable, functions);
      emitBinaryOp(fn, expr.operator);
      break;

    case 'UnaryExpression':
      generateExpression(fn, expr.argument, functionTable, functions);
      emitUnaryOp(fn, expr.operator);
      break;

    case 'AssignmentExpression': {
      const symbol = resolveLocal(fn, expr.left.name);
      // TODO: if symbol.kind === 'const', throw on reassignment
      generateExpression(fn, expr.right, functionTable, functions);
      emit(fn, { op: 'STORE_LOCAL', arg: symbol.index });
      break;
    }

    case 'CallExpression': {
      const fnIndex = functionTable[expr.callee.name];
      if (fnIndex == null) {
        throw new Error('Unknown function ' + expr.callee.name);
      }
      for (const arg of expr.arguments) {
        generateExpression(fn, arg, functionTable, functions);
      }
      emit(fn, { op: 'CALL', fnIndex, argCount: expr.arguments.length });
      break;
    }

    default:
      throw new Error('Unknown expression type ' + expr.type);
  }
}

function emitBinaryOp(fn, op) {
  const map = {
    '+': 'ADD',
    '-': 'SUB',
    '*': 'MUL',
    '/': 'DIV',
    '%': 'MOD',
    '==': 'EQ',
    '!=': 'NE',
    '<': 'LT',
    '>': 'GT',
    '<=': 'LE',
    '>=': 'GE'
  };
  const opcode = map[op];
  if (!opcode) throw new Error('Unsupported binary op ' + op);
  emit(fn, { op: opcode });
}

function emitUnaryOp(fn, op) {
  if (op === '!') {
    emit(fn, { op: 'NOT' });
  } else if (op === '-') {
    emit(fn, { op: 'NEG' });
  } else {
    throw new Error('Unsupported unary op ' + op);
  }
}

module.exports = { generateProgram };
